// Breakout Rider — an original cbBTC trend bot for btc-race-24h-20261201-1800.
//
// Idea: BTC on 1-minute bars drifts in bursts. The bot waits for a genuine
// breakout — a close above the highest close of the previous 20 bars — and
// only takes it when the trend and the momentum agree: the fast EMA sits
// above the slow EMA and the last 20 bars are up at least 0.5%. One position at
// a time, full size, and every trade carries a take-profit, a stop-loss, a
// trailing pullback exit and a maximum hold, so no trade is ever left to
// drift. Entries stop well before the end of the window.
//
// Costs: a full-size round trip pays ~26 bps in fees, slippage and impact,
// so entries demand a breakout (a move already underway) plus trend and
// momentum filters, and exits demand at least ~0.5% of favourable move
// before the trailing stop can fire.
//
// Deterministic: pure function of the bars seen (float64 arithmetic only),
// no clock, no environment, no randomness. Two runs on the same data give
// byte-identical replies.

import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const FAST_SPAN = 12;
const SLOW_SPAN = 48;
const DONCHIAN_BARS = 20;
const MOMENTUM_BARS = 20;
/** Entry needs the last 20 bars up at least this much (fraction). */
const MOMENTUM_MIN = 0.005;
/** Take-profit: exit at +1.5% over the entry decision close. */
const TAKE_PROFIT = 0.015;
/** Stop-loss: exit at -0.8% under the entry decision close. */
const STOP_LOSS = 0.008;
/** Trailing exit: once 0.5% in profit, exit on a 0.6% pullback from the peak close. */
const TRAIL_ARM = 0.005;
const TRAIL_PULLBACK = 0.006;
/** Maximum bars to hold one position. */
const MAX_HOLD_BARS = 300;
/** Bars to wait after an exit before a new entry. */
const COOLDOWN_BARS = 30;
/** No new entries after this batch seq (leave room to exit). */
const LAST_ENTRY_SEQ = 1380;
/** Max slippage vs the latest close, in bps (1%). */
const MAX_SLIPPAGE_BPS = 100;

interface Ema {
  span: number;
  warm: number[];
  value: number | null;
}

function emaStep(e: Ema, close: number): void {
  if (e.value !== null) {
    e.value += (2 / (e.span + 1)) * (close - e.value);
    return;
  }
  e.warm.push(close);
  if (e.warm.length === e.span) {
    e.value = e.warm.reduce((a, x) => a + x, 0) / e.span;
  }
}

const closes: number[] = [];
const fast: Ema = { span: FAST_SPAN, warm: [], value: null };
const slow: Ema = { span: SLOW_SPAN, warm: [], value: null };

let entryClose: number | null = null;
let entrySeq = -1;
let peakClose = 0;
let lastExitSeq = -1_000_000;

function highestClose(n: number): number {
  let hi = -Infinity;
  const start = Math.max(0, closes.length - n);
  for (let i = start; i < closes.length; i++) {
    if (closes[i]! > hi) hi = closes[i]!;
  }
  return hi;
}

await runBars({
  onBatch(state: BarsState) {
    if (state.warmingUp) return [];
    const bar = state.latest.get(SYMBOL);
    if (bar === undefined) return [];

    const close = Number(bar.c);
    // Donchian high is over the closes BEFORE this bar.
    const prevHigh = closes.length >= DONCHIAN_BARS ? highestClose(DONCHIAN_BARS) : -Infinity;
    const prevClose20 = closes.length >= MOMENTUM_BARS ? closes[closes.length - MOMENTUM_BARS]! : null;

    closes.push(close);
    emaStep(fast, close);
    emaStep(slow, close);

    const held = state.positions.get(SYMBOL);
    const orders: (BuyInput | SellInput)[] = [];

    if (held !== undefined) {
      if (entryClose === null) {
        // Position exists but we have no entry record (should not happen);
        // treat the current close as the entry so exits still work.
        entryClose = close;
        entrySeq = state.seq;
        peakClose = close;
      }
      if (close > peakClose) peakClose = close;
      const gain = close / entryClose - 1;
      const trendDown = fast.value !== null && slow.value !== null && fast.value < slow.value;
      const hitTp = gain >= TAKE_PROFIT;
      const hitSl = gain <= -STOP_LOSS;
      const hitTrail = gain >= TRAIL_ARM && close <= peakClose * (1 - TRAIL_PULLBACK);
      const hitHold = state.seq - entrySeq >= MAX_HOLD_BARS;
      if (hitTp || hitSl || hitTrail || trendDown || hitHold) {
        orders.push({ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
        entryClose = null;
        lastExitSeq = state.seq;
      }
      return orders;
    }

    // Flat: look for a breakout entry.
    entryClose = null;
    if (state.seq > LAST_ENTRY_SEQ) return [];
    if (state.seq - lastExitSeq < COOLDOWN_BARS) return [];
    if (fast.value === null || slow.value === null) return [];
    if (prevClose20 === null || prevHigh === -Infinity) return [];
    const breakout = close > prevHigh;
    const trendUp = fast.value > slow.value;
    const momentum = close / prevClose20 - 1 >= MOMENTUM_MIN;
    if (!breakout || !trendUp || !momentum) return [];

    const cash = state.cash;
    const minNotional = BigInt(state.hello.fees.min_notional_quote_units);
    if (cash < minNotional) return [];
    // Full size: one position, up to 100% of equity.
    const room = state.weightRoom(SYMBOL);
    const notional = cash < room ? cash : room;
    if (notional < minNotional) return [];
    orders.push({ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS });
    entryClose = close;
    entrySeq = state.seq;
    peakClose = close;
    return orders;
  },
});
