# zeee0404-btc-race-24h-20261201-1800

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/zeee0404/zeee0404-btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/zeee0404/zeee0404-btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

Breakout Rider is a long-only cbBTC trend bot that waits for a genuine breakout — a close above the highest close of the previous 20 minutes — and only takes it when the trend and momentum agree: the 12-bar EMA sits above the 48-bar EMA and the last 20 bars are up at least 0.5%. It trades one full-size position at a time and every trade carries a +1.5% take-profit, a −0.8% stop-loss, a trailing pullback exit once 0.5% in profit, and a 300-bar maximum hold, so no position is ever left to drift; entries stop well before the window ends. The bot is fully deterministic: a pure function of the bars it has seen, with no clock, no network and no randomness.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=zc1gf6fe&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
