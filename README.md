<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/0xArchiveIO/0xarchive-cli/HEAD/assets/readme/hero-dark.svg">
  <img alt="oxa, the 0xArchive CLI: market data from your shell. A terminal listing the five largest open BTC longs on Hyperliquid." src="https://raw.githubusercontent.com/0xArchiveIO/0xarchive-cli/HEAD/assets/readme/hero-light.svg" width="800">
</picture>

<a href="https://www.npmjs.com/package/@0xarchive/cli"><img alt="npm: @0xarchive/cli" src="https://img.shields.io/npm/v/%400xarchive%2Fcli?style=flat-square&label=npm&labelColor=3a3a37&color=21C55E"></a> <img alt="node: 18+" src="https://img.shields.io/badge/node-18+-21C55E?style=flat-square&labelColor=3a3a37"> <img alt="output: JSON" src="https://img.shields.io/badge/output-JSON-21C55E?style=flat-square&labelColor=3a3a37"> <img alt="license: MIT" src="https://img.shields.io/badge/license-MIT-21C55E?style=flat-square&labelColor=3a3a37"> <img alt="data: Hyperliquid · Lighter" src="https://img.shields.io/badge/data-Hyperliquid_·_Lighter-21C55E?style=flat-square&labelColor=3a3a37">

[Install](#install) · [First request](#first-request) · [Commands](#commands) · [For AI agents](#for-ai-agents) · [Docs](https://docs.0xarchive.io/cli)

</div>

Query Hyperliquid and Lighter market data from a terminal, a script, CI, cron or a coding agent's shell. One command per question, JSON on stdout, errors as one line of JSON on stderr.

```bash
npx @0xarchive/cli positions market --exchange hyperliquid --symbol BTC --side long --limit 5 --format pretty
```

## Highlights

- **One grammar.** `oxa <datatype> <verb> --exchange <venue>`, with `get`, `current`, `history` and `list`. Venues are `hyperliquid`, `hip3`, `hip4`, `spot`, `lighter` and `rh-lighter`; Lighter has two deployments: mainnet and Robinhood Chain.
- **Built for agents and scripts.** JSON by default, stable `error_code` values on failure, documented exit codes, and `--out` to write a file.
- **Every dataset.** Order books, trades, candles, funding, open interest, liquidations and their levels, L4 and L3 books, order flow, CVD, breadth, account positions and wallet classification, sports odds matched across venues, plus trade intent, USDC flows, breadth above the n-day moving average, positioning and the momentum factor on the Build plan and above.
- **Streams and replay.** `oxa stream` subscribes to live WebSocket channels and replays history.
- **Webhooks.** Create, dry-run and manage alert rules from the shell.
- **Knows the coverage.** `oxa capabilities` says what each venue serves, over REST and WebSocket, and from when, with no key needed.

## Install

Install it globally so the `oxa` command is on your `PATH`:

```bash
npm install -g @0xarchive/cli
oxa --version
```

Or run it without installing:

```bash
npx @0xarchive/cli auth test --exchange hyperliquid --symbol BTC
```

The CLI needs Node.js 18 or later, including for the WebSocket commands (`oxa stream ...`).

## Try a row without a key

```bash
0xarchive sample
oxa sample lighter trades --format json
```

`sample [hyperliquid|lighter] [candles|trades]` reads the first row from the
[public Hugging Face sample](https://huggingface.co/datasets/0xArchive/hyperliquid-lighter-market-data-sample).
The default is a Hyperliquid one-minute candle. This is a fixed historical sample,
not a live quote. A trade row is a fill, not necessarily a distinct trade.

The command prints CLI, Python and REST queries for yesterday's data on the same
market. It doesn't run them or send an API key to Hugging Face. To run them,
[get a key](https://0xarchive.io/signup?utm_source=sample&utm_medium=devtool&utm_campaign=devtools-2026-12)
and set `OXA_API_KEY` for the CLI or `OXARCHIVE_API_KEY` for Python and REST.

## First Request

```bash
# Create a free account, then copy an API key:
# https://www.0xarchive.io/signup
export OXA_API_KEY="0xa_your_api_key"

# Verify your key works
oxa auth test

# What each venue serves, over REST and WebSocket, and from when (no key needed)
oxa capabilities --exchange hip3 --format pretty

# Time windows used by the examples in this README, in Unix milliseconds,
# relative to now so they stay inside Free's 30-day history window. From
# November 23, 2026, after an account's first 30 days, Free data runs through
# yesterday (UTC): on such an account, use the second NOW line, which ends the
# windows before today, and see Plans and Data Access for the commands that
# always read now.
NOW=$(( $(date +%s) * 1000 ))
# NOW=$(( $(date +%s) / 86400 * 86400 * 1000 - 1 ))   # Free after the first 30 days
HOUR_AGO=$(( NOW - 3600000 ))
DAY_AGO=$(( NOW - 86400000 ))
WEEK_AGO=$(( NOW - 604800000 ))
LAST_HOUR=$(( NOW / 3600000 * 3600000 - 3600000 ))   # the last whole UTC hour

# Fetch the current Hyperliquid BTC order book
oxa orderbook get --exchange hyperliquid --symbol BTC --format pretty

# Fetch recent Lighter trades, and only the sells on a HIP-3 market
oxa trades history --exchange lighter --symbol BTC --limit 50
oxa trades history --exchange hip3 --symbol xyz:TSLA --side sell --limit 50

# Fetch the Lighter on Robinhood Chain order book for a tokenized stock (USDG-quoted)
oxa orderbook get --exchange rh-lighter --symbol AAPL-USDG --format pretty

# The largest open BTC longs on Hyperliquid right now
oxa positions market --exchange hyperliquid --symbol BTC --side long --limit 10 --format pretty

# Hourly HIP-3 builder-perp candles for the last day
oxa candles history --exchange hip3 --symbol xyz:TSLA --start $DAY_AGO --end $NOW --interval 1h --format pretty

# HIP-4 outcome markets settle, and new ones are listed, every day. List the open ones:
oxa hip4 outcomes list --settled false --limit 20 --format pretty

# Then use an outcome id. Here jq picks today's BTC price outcome from the
# instrument list and keeps the coin of its Yes side (10 x outcome id + side):
COIN=$(oxa hip4 instruments | jq -r '[.[] | select(.isSettled == false and .recurringUnderlying == "BTC" and .side == 0)][0].symbol | ltrimstr("#")')
oxa hip4 outcomes get $(( COIN / 10 )) --format pretty
oxa hip4 orderbook get "$COIN" --format pretty
oxa candles history --exchange hip4 --symbol "$COIN" --start $HOUR_AGO --end $NOW --interval 5m --format pretty

# List Hyperliquid Spot pairs and inspect one
oxa spot pairs
oxa spot pairs get HYPE-USDC

# Share of HIP-3 markets trading above their session VWAP
oxa breadth current --exchange hip3 --format pretty

# Hourly cumulative volume delta for BTC over the last day
oxa cvd history --exchange hyperliquid --symbol BTC --start $DAY_AGO --end $NOW

# Every symbol with its coverage dates, for one venue
oxa symbols list --exchange hip3 --format pretty

# Sports odds: upcoming NFL games, then each venue's moneyline prices for one of them
oxa sports events --league nfl --status scheduled --format pretty
oxa sports odds <event_id> --market moneyline --format pretty

# Stream live Hyperliquid liquidations for a minute
oxa stream liquidations BTC --duration-ms 60000

# Stream live Lighter order books for 10 seconds (at most one full top-20 book per second by default)
oxa stream orderbook BTC --exchange lighter --duration-ms 10000
```

The examples in the rest of this README use `NOW`, `HOUR_AGO`, `DAY_AGO`, `WEEK_AGO`, `LAST_HOUR`, and `COIN` as set above; `--start` and `--end` also accept ISO 8601 times.

## Choose Your Next Path

- First authenticated route: [Quick Start](https://docs.0xarchive.io/quickstart)
- Full CLI guide: [CLI docs](https://docs.0xarchive.io/cli)
- Claude Code, ChatGPT Codex, and coding-agent workflows: [AI Clients](https://docs.0xarchive.io/ai-clients)
- Runnable scripts (candles to CSV, funding history, the L4 order book, liquidations): [examples/](https://github.com/0xArchiveIO/0xarchive-cli/tree/master/examples)
- File-based pulls: [Data Catalog](https://www.0xarchive.io/data)
- Plans and limits: [Pricing](https://www.0xarchive.io/pricing)
- Machine-readable docs: [llms.txt](https://www.0xarchive.io/llms.txt) and [OpenAPI](https://www.0xarchive.io/openapi.json)

## Venue Scopes

| Scope | Flag | Symbols |
| --- | --- | --- |
| Hyperliquid | `--exchange hyperliquid` | `BTC`, `ETH`, `SOL`, etc. |
| Lighter (mainnet) | `--exchange lighter` | `BTC`, `ETH`, etc. |
| Lighter on Robinhood Chain | `--exchange rh-lighter` | USDG-quoted. Perps are uppercase (`BTC`, `ETH`); spot markets are dashed (`AAPL-USDG`); `oxa instruments list --exchange rh-lighter` returns the current set. Trades and liquidations from 2026-06-26 20:10:26 UTC (venue launch); candles from 2026-06-26 20:10 UTC; order book, OI, and funding from 2026-08-22 18:43 UTC. No L3. |
| Hyperliquid HIP-3 | `--exchange hip3` | `xyz:TSLA`, `xyz:XYZ100`, etc. Case-sensitive. |
| Hyperliquid HIP-4 | `--exchange hip4` or `oxa hip4 ...` | Side coins as bare numerics: 10 times the outcome id plus the side, e.g. `82260` for outcome 8226, Yes. The `#82260` / `%2382260` forms still work. `mark_price` is implied probability (0..1), not USD. Trades and candles from 2026-05-02 08:00 UTC; order book, per-side OI (about every 10 seconds), and prices from 2026-05-02 16:51 UTC. No funding or liquidations. |
| Hyperliquid Spot | `--exchange spot` or `oxa spot ...` | Dashed canonical: `HYPE-USDC`, `PURR-USDC`; `oxa spot pairs` lists the current set. Spot candles from 2025-03-22 10:50 UTC at `1m`/`5m`/`15m`/`30m`/`1h`/`4h`/`1d`/`1w`, max 1000 rows; trades from 2025-03-22 10:50:22 UTC; TWAP statuses (REST only) from 2026-05-05 13:05 UTC; order book from 2026-05-05 19:56 UTC; L4 from 2026-05-05 22:57 UTC. No funding, OI, or liquidations. |

## Command Grammar

Commands follow one grammar. A datatype that more than one venue serves is `oxa <datatype> <verb> --exchange <venue>`, with four verbs: `get` for a point-in-time read, `current` for the latest value, `history` for a paged series, and `list` for a catalog:

```bash
oxa trades history --exchange spot --symbol HYPE-USDC --start $HOUR_AGO --end $NOW
oxa orderbook history --exchange hip4 --symbol "$COIN" --start $HOUR_AGO --end $NOW --depth 5
oxa instruments list --exchange rh-lighter
```

A datatype that only one venue serves sits under that venue: `oxa hip4 outcomes`, `oxa hip4 questions`, `oxa spot pairs`, `oxa spot twap`, `oxa hip3 oracle`, `oxa hip3 filings`, `oxa lighter l3`, and `oxa lighter accounts`. USDC flows and the momentum factor, which only Hyperliquid serves, keep the shared form, `oxa usdc-flows history|volume` and `oxa factors momentum get|current|returns`, with `--exchange hyperliquid` as the default.

The earlier forms keep working and run the same commands: `oxa trades fetch` (`oxa trades history`), `oxa candles`, `oxa prices`, and `oxa cvd <symbol>` (their `history`), `oxa summary` and `oxa freshness` (their `get`), `oxa instruments` and `oxa symbols` (their `list`), `oxa l3 ...` and `oxa accounts by-l1` (under `oxa lighter`), `oxa outcomes ...` (under `oxa hip4`), `oxa spot pair <symbol>` (`oxa spot pairs get`), and the Spot and HIP-4 market-data commands under `oxa spot` and `oxa hip4`.

Sports odds sit under `oxa sports`: `leagues`, `venues`, `coverage` and `events` list, `event <event_id>` reads one event, `odds <event_id>` reads each venue's prices, and `history <event_id>` pages every recorded price change. Their venues are the sports venues in `oxa sports venues`, chosen with `--venue` or `--venues`, not `--exchange`.

SEC EDGAR data sits under `oxa sec` in the same form, `oxa sec <datatype> <verb>`: `oxa sec filings list|get`, `oxa sec documents list|get` (a filing's documents, and one document's text), `oxa sec facts history` and `oxa sec companies list`. It belongs to no venue, so it takes no `--exchange`. The filings of companies with a HIP-3 market, with what each perp did after them, are a HIP-3 datatype: `oxa hip3 filings list`.

Which venue serves which datatype, over REST and WebSocket, and from when, is `oxa capabilities`.

## Plans and Data Access

Every command below works on every plan, including Free, with these exceptions:

- The live `mempool` stream (`oxa stream subscribe mempool`) is included with the Pro, Scale and Enterprise plans.
- The momentum factor (`oxa factors momentum`) is included with the Build, Pro, Scale and Enterprise plans. On Free, the API answers `forbidden` and the CLI exits with code 3, with the same error line as the four datasets below.
- Four datasets are included with the Build, Pro, Scale and Enterprise plans: trade intent (`oxa trade-intent`), USDC flows (`oxa usdc-flows`), breadth above the n-day moving average (`oxa breadth above-ma`), and positioning (`oxa positioning`). On Free, the API answers `forbidden` and the CLI exits with code 3; the error line names the `datatype`, the `required_plans` and the `upgrade_url`.
- SEC EDGAR filings, filing text and financial facts (`oxa sec`, `oxa hip3 filings`) are included with the Build, Pro, Scale and Enterprise plans, with the same `forbidden` answer and exit code 3 on Free.
- From November 23, 2026, after an account's first 30 days (counted from sign-up), Free data runs through yesterday (UTC): today's data and live streams need Build, and replays of past days stay on Free. In its first 30 days an account keeps today's data.
  - A command whose window reaches into today is answered with `forbidden` before it is charged, and the CLI exits with code 3. That is an `--end` or `--timestamp` at or after today's 00:00 UTC, a range without `--end` (it ends now), and every command that reads now: `orderbook get` without `--timestamp`, `funding current`, `oi current`, `summary`, recent trades, and positions without a time. The message names the last day Free serves (the latest instant is 23:59:59.999 UTC on that day), and the error line names the `required_plans` and the `upgrade_url`.
  - `oxa stream subscribe` is refused with `forbidden` (exit code 3), and so is an `oxa stream replay` whose `--end` is at or after today's 00:00 UTC.
  - Instrument and pair lists, HIP-4 outcomes and questions, `freshness`, `auth test` and the sports odds commands (`oxa sports`) are never refused this way.
- Sports odds (`oxa sports`) work on every plan, Free included, within Free's monthly credits and 30 days of history.

Apart from these, Free includes every market, route, schema, and served depth, with history limited to the most recent rolling 30 days and a maximum 30-day span per request or replay. Build and above keep the full retained archive. See [Pricing](https://www.0xarchive.io/pricing) for plan capacity.

## Commands

### `oxa check-trades <file>`

Check a CSV or Parquet file locally. No key, upload or file changes. The file must fit in memory.

```bash
0xarchive check-trades trades.csv
oxa check-trades trades.parquet --format json
```

`0xarchive` and `oxa` run the same CLI. This check defaults to `pretty`. A FAIL report
on stdout exits with code 2. Invalid input exits with code 2 and an error on stderr.

Use one market per file so volume has one unit. Header case and separators don't matter.
Include a trade ID (`trade_id`, `tid`, `id`), timestamp (`time`, `ts`), price (`px`),
size (`sz`, `qty`, `amount`) and side (`buy`/`sell`, `B`/`A`). Use positive sizes.
The check groups by ID **and** time, price and size, plus available market, event,
transaction and participant identifiers. It compares buyer/seller and maker/taker
addresses or TIDs, `aggressor_side`, `taker_side` and `is_buyer_maker` where present.

Before counts each row's base size and stated side. After counts each trade once by
taker side. With `crossed` or `is_taker`, side refers to the fill: one maker and
one taker with opposite sides form a pair, not a duplicate or flip. An unpaired fill
counts once; its counterpart is unknown. A repeated leg or trade is a duplicate.
A flip counts once per trade with conflicting sides after that adjustment. Independent
aggressor evidence takes precedence; unresolved volume goes to `unknown_after`.
Volumes are decimal strings in JSON. PASS means no duplicates or flips were found.
It cannot prove completeness, distinguish trades identical in every key field, or
catch a consistently inverted tape without independent direction evidence.

[Get a key for more trade history](https://0xarchive.io/signup?utm_source=check-trades&utm_medium=devtool&utm_campaign=devtools-2026-12).

### `oxa auth test`

Verify your API key is valid by making a lightweight API call.

```bash
oxa auth test [--api-key <key>] [--exchange <exchange>] [--symbol <symbol>] [--format <format>]
```

| Option | Default | Description |
|--------|---------|-------------|
| `--api-key` | `OXA_API_KEY` env | Your API key |
| `--exchange` | `hyperliquid` | Exchange to check against |
| `--symbol` | `BTC` | Symbol to use for the check |
| `--format` | `json` | Output format: `json` or `pretty` |

### `oxa capabilities`

What each venue serves: one row per venue and datatype, with the REST routes, the WebSocket channels and whether they stream live and replay, the first served instant (`availableFrom`), cadence, page limit, accepted intervals, and notes. This is the same table the stream and replay commands follow. The route is public, so no API key is needed.

```bash
oxa capabilities --format pretty
oxa capabilities --exchange spot --format pretty
oxa capabilities --exchange hip3 --datatype l4_diffs --format pretty
oxa capabilities | jq '[.[] | select(.replay) | .wsChannels[]]'
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | No | Keep one venue: `hyperliquid`, `hip3`, `hip4`, `spot`, `lighter`, or `rh-lighter` |
| `--datatype` | No | Keep one datatype, e.g. `trades`, `l4_diffs`, `oi`. An unknown datatype exits with code 2 and names the ones the venue serves. |
| `--api-key` | No | API key (or `OXA_API_KEY`); not required |
| `--format` | No | `json` (default, an array of rows) or `pretty` (a table, or every field of a single row) |

### `oxa orderbook get`

Get an orderbook snapshot for a symbol. `--exchange spot` reads the Hyperliquid Spot book.

```bash
oxa orderbook get --exchange <exchange> --symbol <symbol> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Coin symbol |
| `--depth` | No | Number of price levels per side |
| `--timestamp` | No | Historical timestamp (Unix ms) |
| `--format` | No | `json` (default) or `pretty` |

### `oxa orderbook history`

Get historical orderbook snapshots over a time range, on every venue including `--exchange spot`. `--depth` caps the price levels per side on every venue.

```bash
oxa orderbook history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Coin symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--depth` | No | Number of price levels per side |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa trades history` (also `oxa trades fetch`)

Fetch trade history for a symbol, on every venue including `--exchange spot`. `oxa trades fetch` is the same command.

```bash
oxa trades history --exchange <exchange> --symbol <symbol> [options]
oxa trades history --exchange hyperliquid --symbol BTC --start $HOUR_AGO --end $NOW --side buy
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid`, `hip3`, `hip4`, `spot`, `lighter`, or `rh-lighter` |
| `--symbol` | Yes | Coin symbol |
| `--start` | Conditional | Start time (ISO 8601 or Unix ms) |
| `--end` | Conditional | End time (ISO 8601 or Unix ms) |
| `--side` | No | `buy` or `sell`: keep one taker side. The API applies the filter, so a full page holds `--limit` matching trades and the cursor pages the filtered tape. |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor from previous response |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

**Note:** Hyperliquid trades always require `--start` and `--end`. Every other venue (HIP-3, HIP-4, Spot, and both Lighter deployments) fetches its most recent trades without a range, and `--side` filters those too.

On both Lighter deployments, a ranged request returns canonical trades only, up to a finalization watermark that runs about a day behind: the end of the range is clamped to it, and the JSON output carries `meta.finalizedThrough` (and `meta.clampedTo` when the range was clamped) when the SDK returns them. Without a range, the command returns the recent tier, which is preliminary until the watermark passes it.

### `oxa candles history` (also `oxa candles`)

Get OHLCV candle data. `oxa candles --exchange ...` runs the same command.

```bash
oxa candles history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid`, `hip3`, `hip4`, `spot`, `lighter`, or `rh-lighter` |
| `--symbol` | Yes | Coin symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--interval` | No | `1m`, `5m`, `15m`, `30m`, `1h` (default), `4h`, `1d`, `1w` |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

HIP-4 candles use `/v1/hyperliquid/hip4/candles/{coin}` with the same candle intervals. Hyperliquid Spot candles (`--exchange spot`, or `oxa spot candles <symbol>`) use the `/v1/hyperliquid/spot/candles/{symbol}` route, with at most 1000 rows per page. Candles for Lighter on Robinhood Chain (`--exchange rh-lighter`) start at 2026-06-26 20:10 UTC.

### `oxa breadth current` and `oxa breadth history`

Market breadth: the percentage of eligible instruments whose price is above their current UTC-session VWAP, on Hyperliquid (`--exchange hyperliquid`) and HIP-3 (`--exchange hip3`). The session resets at 00:00 UTC. Instruments with no session volume, or whose last completed candle is stale, are excluded and counted in `counts`; `coverageRatio` is eligible over candidates. When no instrument is eligible, `valuePct` is `null`, never 0: the JSON output keeps it `null` and pretty output prints `null`. HIP-3 snapshots also carry per-builder counts in `namespaces`. History begins 2026-08-24 on Hyperliquid and 2026-08-28 on HIP-3.

```bash
oxa breadth current --exchange hyperliquid
oxa breadth history --exchange hip3 --start $DAY_AGO --end $NOW --interval 1h
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid` or `hip3` |
| `--start` | No (`history`) | Start time (ISO 8601 or Unix ms); defaults to the route window |
| `--end` | No (`history`) | End time (ISO 8601 or Unix ms); defaults to now |
| `--interval` | No (`history`) | Downsampling: `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d`. Each bucket keeps its last snapshot; percentages are never averaged. |
| `--limit` | No (`history`) | Snapshots per page, 1 to 1,000 |
| `--cursor` | No (`history`) | Pagination cursor from the previous response |
| `--out` | No (`history`) | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa cvd history` (also `oxa cvd <symbol>`)

Cumulative volume delta for one market on Hyperliquid or HIP-3: taker buy and sell notional per bucket (`buyVolume`, `sellVolume`), their difference (`delta`), and a running total (`cumulativeDelta`). Buckets are labelled by their open time in UTC (`timestamp`, an RFC 3339 string, with the same instant in Unix ms as `timestampMs`) and are omitted when they hold no trades. `oxa cvd <symbol> --exchange ...` runs the same command.

```bash
oxa cvd history --exchange <exchange> --symbol <symbol> [options]
oxa cvd history --exchange hyperliquid --symbol BTC --start $DAY_AGO --end $NOW --interval 5m
oxa cvd xyz:SP500 --exchange hip3
```

| Option | Required | Description |
|--------|----------|-------------|
| `--symbol` | Yes | Market symbol (HIP-3 symbols keep their prefix and case, e.g. `xyz:SP500`), or the first argument |
| `--exchange` | Yes | `hyperliquid` or `hip3` |
| `--start` | No | Start time (ISO 8601 or Unix ms). Without it, the response is the newest buckets of the 24 hours before `--end`, with no cursor. |
| `--end` | No | End time (ISO 8601 or Unix ms); defaults to now |
| `--interval` | No | `1m`, `5m`, `15m`, `30m`, `1h` (default), `4h`, `1d`, `1w` |
| `--limit` | No | Buckets per page, 1 to 10,000 (default 500) |
| `--cursor` | No | Pagination cursor (`nextCursor` from the previous response) |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

While `has_more` is true, run the command again with `--cursor <nextCursor>` and the same `--start`, `--end`, and `--interval`. Below `1h` a page can hold fewer than `--limit` buckets and still have more after it, so stop on `has_more`, not on a short page. `cumulativeDelta` restarts on every page: rebuild it from `delta` when joining pages. A response that is one page of several says so in `meta.notice`.

### `oxa breadth above-ma current` and `oxa breadth above-ma history`

Breadth above the n-day moving average: the share of perps trading above their 5, 20, 50 or 200-day moving average, with the quartiles of how far above or below (`distance.p25`, `distance.median`, `distance.p75`, as price / average - 1), on Hyperliquid (`--exchange hyperliquid`) and HIP-3 (`--exchange hip3`). Included with the Build, Pro, Scale and Enterprise plans. `oxa breadth current` and `oxa breadth history` stay breadth above the UTC-session VWAP.

`--n` is required: each length answers a different question and starts on its own date. Hyperliquid: n = 5 from 2025-03-27, n = 20 from 2025-04-11, n = 50 from 2025-05-11, n = 200 from 2025-10-08. HIP-3: n = 5 from 2025-12-27, n = 20 from 2026-01-11, n = 50 from 2026-02-10, n = 200 from 2026-07-10 (all 00:00 UTC). A window that ends before its length's first reading is empty, with `meta.coverageFrom` and `meta.notice`.

```bash
oxa breadth above-ma current --exchange hyperliquid --n 50
oxa breadth above-ma history --exchange hip3 --n 200 --start $WEEK_AGO --end $NOW --interval 1d
```

Each bucket carries its last reading, as of its end (`calculatedAt`); the bucket still forming is as of about 4 minutes before now. Percentages are never averaged across buckets. Candidates are every perp the venue ever listed, from its first one-minute bar: a delisted perp stays a candidate, counted in `counts.excludedStalePrice` from 24 hours after its last trade, and a perp younger than n days counts in `counts.excludedShortHistory`. So `coverageRatio` depends on n, is not a data-quality ratio, and is not comparable with breadth above the session VWAP. `valuePct` and `distance` are `null`, never 0, when no perp is eligible. `current` is the newest one-minute reading.

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid` or `hip3` |
| `--n` | Yes | Moving-average length in days: `5`, `20`, `50` or `200` |
| `--start` | No (`history`) | Start time (ISO 8601 or Unix ms); defaults to 24 hours before `--end` |
| `--end` | No (`history`) | End time (ISO 8601 or Unix ms); defaults to now |
| `--interval` | No (`history`) | `1m` (default), `5m`, `15m`, `30m`, `1h`, `4h`, `1d` |
| `--limit` | No (`history`) | Buckets per page, 1 to 1,000 (default 100) |
| `--cursor` | No (`history`) | Pagination cursor from the previous response, with the same `--n`, `--start`, `--end`, and `--interval` |
| `--out` | No (`history`) | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa trade-intent history`

Why one Hyperliquid or HIP-3 market traded, bucket by bucket: the USD volume of new longs and shorts (`openLong`, `openShort`), profit taken (`tpLong`, `tpShort`), stopped out (`stopLong`, `stopShort`: closes at a loss, liquidations, auto-deleveraging), and flips through zero (`flipLs`, `flipSl`). Both sides of every trade count; market makers' legs are in `mmUsd` only. Each bucket also carries the market's trailing-72h winners and losers as aggregates (`winnersNet`, `winnersGross`, `winnersCount`, `winnersFlow` and the `losers*` twins); no wallet is named. Included with the Build, Pro, Scale and Enterprise plans.

```bash
oxa trade-intent history --exchange hyperliquid --symbol BTC --start $DAY_AGO --end $NOW --interval 1h
oxa trade-intent history xyz:XYZ100 --exchange hip3 --interval 1d --start $WEEK_AGO --end $NOW
```

Coverage: hourly intervals (`1h`, `4h`, `1d`) from 2025-05-25 15:00 UTC on Hyperliquid and from 2025-10-13 12:00 UTC on HIP-3; minute intervals from 2026-07-14 00:00 UTC; second intervals for the last 3 days. A market idle for more than 7 days has no buckets there: a gap, not zero. Second buckets carry no `close`, `priceSource`, or cohort net, gross and counts; a second without a bucket had no trades, up to `meta.builtThrough`.

`isFinal` says a bucket will not change. `preliminary` buckets hold the open hour and are replaced as final data lands; `preliminaryFrom` says where inside the bucket that begins, and `meta.preliminaryRowCount` counts them. `quality` is `ok`, `partial`, or `quarantined` (its winners' and losers' figures are null). JSON output keeps `meta.builtThrough`, `meta.preliminaryRowCount`, `meta.coverageFrom`, and `meta.notice` when the API sets them.

| Option | Required | Description |
|--------|----------|-------------|
| `--symbol` | Yes | Market symbol (HIP-3 symbols keep their prefix and case, e.g. `xyz:XYZ100`), or the first argument |
| `--exchange` | Yes | `hyperliquid` or `hip3` |
| `--start` | No | Start time (ISO 8601 or Unix ms); defaults to 24 hours before `--end` |
| `--end` | No | End time (ISO 8601 or Unix ms); defaults to now |
| `--interval` | No | `1s`, `5s`, `15s`, `1m`, `5m`, `15m`, `1h` (default), `4h`, `1d` |
| `--limit` | No | Buckets per page, 1 to 2,000 (default 500) |
| `--cursor` | No | Pagination cursor from the previous response |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

Set `--start` and `--end` when paging: without them each request takes the 24 hours before now, so a walk through pages can slide. A page can hold fewer than `--limit` buckets, or none, and still have more after it: stop on `has_more`.

### `oxa usdc-flows history` and `oxa usdc-flows volume`

USDC entering and leaving HyperCore: Arbitrum bridge deposits and withdrawals (`deposit`, `withdraw`) and transfers to and from HyperEVM (`evm_in`, `evm_out`; HyperEVM also carries CCTP). Hyperliquid only, from 2025-09-27 09:33 UTC; `--exchange` defaults to `hyperliquid`. Included with the Build, Pro, Scale and Enterprise plans.

```bash
oxa usdc-flows history --start $DAY_AGO --end $NOW --min-usd 1000000
oxa usdc-flows volume --exchange hyperliquid --start $WEEK_AGO --end $NOW --interval 1d
```

`history` returns every flow event, oldest first in execution order: `id`, `timestamp`, `kind`, `amountUsd`, `feeUsd`, `user` (the HyperCore account), `txHash`, `blockNumber`, and `eventIndex`. `id` (`block:index`) is the event's identity: dedupe and join pages on it, since one bridge batch can carry several withdrawals under one hash and time. Events in the last 3 hours can still be added after you read them: read that span again and dedupe on `id`. With a high `--min-usd` a page reads at most 31 days, so it can be empty and still have `has_more: true`: stop on `has_more`, never on an empty page.

`volume` returns one bucket per interval, zeros included: the USD and count of each kind and `netUsd` (deposits plus HyperEVM inflows, less withdrawals and HyperEVM outflows). Totals count every flow, so `volume` takes no `--kind` or `--min-usd`. It never returns the bucket still filling or one before the first flow's bucket.

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | No | `hyperliquid` (the default and only venue) |
| `--start` | No | Start time (ISO 8601 or Unix ms); defaults to 24 hours before `--end` |
| `--end` | No | End time (ISO 8601 or Unix ms); defaults to now |
| `--kind` | No (`history`) | `deposit`, `withdraw`, `evm_in`, or `evm_out` |
| `--min-usd` | No (`history`) | Keep flows of at least this many USD, 0 to 1,000,000,000,000 |
| `--interval` | No (`volume`) | `1m`, `5m`, `15m`, `30m`, `1h` (default), `4h`, `1d` |
| `--limit` | No | Events or buckets per page, 1 to 1,000 (default 100) |
| `--cursor` | No | Pagination cursor from the previous response, with the same window and filters |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa positioning current`

The positioning cross-section: every listed perp on Hyperliquid (`--exchange hyperliquid`) or HIP-3 (`--exchange hip3`) over the current trailing window (`--window 1h`, `4h`, or `24h`), sorted by symbol, in one unpaged response. Included with the Build, Pro, Scale and Enterprise plans.

```bash
oxa positioning current --exchange hyperliquid --window 4h
oxa positioning current --exchange hip3 --window 24h | jq '.data[] | select(.liqLongUsd > 0) | .symbol'
```

The window ends at the newest 5-minute close, about 4 minutes behind now, given as `meta.asOf` and each record's `windowEnd`. Each record carries open interest at the start and end of the window (`oiStart`, `oiEnd`, in contracts) and marks (`markStart`, `markEnd`), `null` when that 5-minute bucket has no reading, never 0; taker buy and sell notional (`buyUsd`, `sellUsd`); liquidations (`liqLongUsd`, `liqShortUsd`, `liqLongCount`, `liqShortCount`); and the market's typical move over windows of the same length over about the last 6.9 days (`typicalPrice`, `typicalOi`, `typicalFlow`), `null` under 288 counted windows (`typicalWindows`). Only the current window is served; there is no history.

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid` or `hip3` |
| `--window` | Yes | `1h`, `4h`, or `24h` |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa factors momentum get`, `current` and `returns`

The momentum factor on Hyperliquid perps (method `momentum/1`): every eligible perp's momentum score at an hour, and the return of the long-short momentum factor built from those scores. Hyperliquid only; `--exchange` defaults to `hyperliquid`. Included with the Build, Pro, Scale and Enterprise plans.

`--lookback` is required on every command: `7d` or `14d`, the window the return is measured over. There is no default.

```bash
oxa factors momentum current --lookback 7d --format pretty
oxa factors momentum get --lookback 14d --at $DAY_AGO
oxa factors momentum returns --lookback 7d --start $WEEK_AGO --end $NOW
oxa factors momentum returns --lookback 14d --universe top50 --interval 1h --start $DAY_AGO --end $NOW --holdings
```

`get` is one reading, as of the close of the hour at or before `--at` (default now; the newest reading is the last settled hour): every perp with 60 days of history and dollar volume in the 30 days before the universe pick in force, strongest first. Each record carries `ret` (the close-to-close return over the lookback), `vol` (hourly volatility over the last 30 days, not annualised), `score` (`ret` over `vol`, what the perps are ranked on), `pctRank` among them (ties averaged), `quintile` (5 is the long leg's cut, 1 the short leg's), and `inTop25` and `inTop50`, whether the perp is in the top-25 and top-50 universes. `current` is the newest reading and takes `--lookback` only.

`returns` is the factor's return per bucket of `--interval` (`1d`, the default, or `1h`, on UTC boundaries), oldest first. The universe is the top 25 (`--universe top25`, the default) or top 50 (`top50`) perps by 30-day dollar volume, re-picked every 30 days, with delisted perps included while they traded. The factor is long the top fifth by score and short the bottom fifth, inverse-volatility weighted, and rebalanced every 168 hours (Saturdays 00:00 UTC, earning from 01:00). A bucket's `ret` is the sum of the factor's hourly returns over the `hours` it holds (simple, not compounded): `longRet` minus `shortRet`, where `shortRet` is what the short leg's perps did. `longs` and `shorts` are the legs' sizes in force at the bucket's last hour, and `calculatedAt` is that hour's close; the bucket still forming holds fewer `hours`. `--holdings` adds that rebalance's `holdings`: each perp and its `weight`, positive long and negative short, each leg summing to 1 in size. Returns are gross of fees and funding.

Both start at 2025-05-24 01:00 UTC. A window that ends before then is empty, with `meta.coverageFrom` and `meta.notice`. `isFinal` says a record will not change: every hourly bar it is built from is final, so readings and buckets from about the last day are not final yet. While the API prepares the factor it can briefly answer a retryable 503 (`The momentum factor is still being prepared`), exit code 4: retry after a few seconds.

While `has_more` is true, run `returns` again with `--cursor <nextCursor>` and the same `--lookback`, `--universe`, `--start`, `--end`, and `--interval`. Set `--end` when paging: without it the window ends now and can slide.

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | No | `hyperliquid` (the default and only venue) |
| `--lookback` | Yes | `7d` or `14d` |
| `--at` | No (`get`) | Time of the reading (ISO 8601 or Unix ms); defaults to now |
| `--universe` | No (`returns`) | `top25` (default) or `top50` |
| `--start` | No (`returns`) | Start time (ISO 8601 or Unix ms); defaults to 30 days before `--end` |
| `--end` | No (`returns`) | End time (ISO 8601 or Unix ms); defaults to now |
| `--interval` | No (`returns`) | `1d` (default) or `1h` |
| `--limit` | No (`returns`) | Buckets per page, 1 to 1,000 (default 100) |
| `--cursor` | No (`returns`) | Pagination cursor from the previous response, with the same flags |
| `--holdings` | No (`returns`) | Add each bucket's holdings and weights |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa funding current`

Get the current funding rate.

```bash
oxa funding current --exchange <exchange> --symbol <symbol> [--format <format>]
```

Cadence guidance: core Hyperliquid funding is approximately 1 minute; Lighter (both deployments) and HIP-3 funding are approximately 10 seconds. HIP-4 has no funding endpoint. On Lighter on Robinhood Chain, funding and open interest cover perps only.

### `oxa funding history`

Get funding rate history over a time range.

```bash
oxa funding history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Coin symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--interval` | No | Aggregation: `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d` |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--format` | No | `json` (default) or `pretty` |

### `oxa oi current`

Get current open interest.

```bash
oxa oi current --exchange <exchange> --symbol <symbol> [--format <format>]
```

HIP-4 per-side open interest is available from 2026-05-02 16:51 UTC at approximately 10-second cadence. Lighter open interest is also approximately 10 seconds; cadence is data-type specific rather than a generic venue-wide promise.

### `oxa oi history`

Get open interest history over a time range.

```bash
oxa oi history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Coin symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--interval` | No | Aggregation: `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d` |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--format` | No | `json` (default) or `pretty` |

### `oxa instruments list` (also `oxa instruments`)

List all available instruments on a venue. `--exchange spot` lists the Spot pairs, as `oxa spot pairs` does.

```bash
oxa instruments list --exchange <exchange> [--format <format>]
```

### `oxa symbols list` (also `oxa symbols`)

List the public symbol universe across every venue: each entry's venue family (`exchange`: `hyperliquid`, `hip3`, `hip4`, `spot`, `lighter`, or `rh-lighter`), coverage start and end, data types, the earliest coverage per data type (`coverageByType`), and the estimated size per day per data type (`sizePerDay`). HIP-4 entries also carry the slug, outcome pair, display title, and settlement state. Without `--exchange` the API returns the whole list in one response, which is large because every HIP-4 outcome side is an entry. `--exchange` takes one venue family or several, comma-separated, and the API then returns only those venues; the CLI applies the same filter to the response. `--symbol` filters locally.

```bash
oxa symbols list --exchange hyperliquid --symbol BTC
oxa symbols list --exchange lighter,rh-lighter --format pretty
oxa symbols list --exchange hip4 --out hip4-symbols.json
oxa symbols list | jq '[.[] | select(.exchange == "spot")] | length'
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | No | Only these venue families: `hyperliquid`, `hip3`, `hip4`, `spot`, `lighter`, or `rh-lighter`. One, or several comma-separated (`hip3,spot`) |
| `--symbol` | No | Keep one symbol, matched exactly (`xyz:SP500`, `HYPE-USDC`); a bare HIP-4 number such as `82260` also matches `#82260` |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa liquidations history`

Get liquidation history for Hyperliquid, HIP-3, and both Lighter deployments. Lighter mainnet liquidations are served from 2026-06-10 and Lighter on Robinhood Chain liquidations from 2026-06-26 20:10:26 UTC, the venue's first trade. A Robinhood Chain range before the first liquidation (2026-06-27 23:14 UTC) returns no rows rather than an error.

```bash
oxa liquidations history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid`, `hip3`, `lighter`, or `rh-lighter` |
| `--symbol` | Yes | Coin symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--format` | No | `json` (default) or `pretty` |

Lighter liquidation rows keep the trade's raw fields rather than a single liquidated user: `liquidationType`, `price`, `size`, `usdAmount`, the ask and bid accounts and order ids, each side's position before the trade, `txHash`, and `rawJson`, the untouched trade object. Robinhood Chain rows from before live capture (2026-06-27 to 2026-08-22) were backfilled from the venue's finalized export: they carry `source` `bucket` and an empty `rawJson`. Live-captured rows carry `source` `ws` and the venue's raw JSON in `rawJson`.

### `oxa liquidations volume`

Get pre-aggregated liquidation volume in time-bucketed intervals. Hyperliquid and HIP-3 buckets carry total, long, and short USD volume; Lighter buckets (both deployments) carry the total USD volume and a count, with no long/short split.

```bash
oxa liquidations volume --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid`, `hip3`, `lighter`, or `rh-lighter` |
| `--symbol` | Yes | Coin symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--interval` | No | Aggregation: `1m`, `5m`, `15m`, `30m`, `1h` (default), `4h`, `1d` |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa liquidations user`

Get liquidations for a specific user address (Hyperliquid only).

```bash
oxa liquidations user --exchange hyperliquid --user <address> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Must be `hyperliquid` |
| `--user` | Yes | User wallet address (e.g. 0x1234...) |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--coin` | No | Filter by coin symbol |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa liquidations levels` and `oxa liquidations levels-history`

Projected forced-liquidation levels on Hyperliquid and HIP-3: the long and short notional (and position counts) that would be liquidated in each price bucket around the mark price, computed from clearinghouse positions and margin state. Snapshots refresh about every five minutes and are kept from 2026-07-27. Each snapshot also carries the total long and short notional at risk and `flaggedNotional`, exposure computed approximately or not bucketed (HIP-3 cross-margin positions). These are projected forced liquidations, not pending trigger orders; see `oxa orders trigger-levels` for those.

```bash
oxa liquidations levels --exchange hyperliquid --symbol BTC --range-pct 5 --buckets 50
oxa liquidations levels --exchange hip3 --symbol xyz:TSLA --at $HOUR_AGO
oxa liquidations levels-history --exchange hyperliquid --symbol BTC \
  --start $DAY_AGO --end $NOW --summary
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid` or `hip3` |
| `--symbol` | Yes | Market symbol |
| `--range-pct` | No | Percentage range around the mark price, 1 to 50 (default 10) |
| `--buckets` | No | Number of price buckets, 10 to 200 (default 50) |
| `--side` | No | Keep one side: `bid`, `buy`, or `B` (longs); `ask`, `sell`, or `A` (shorts). The other side reads zero. |
| `--at` | No (`levels`) | Point-in-time read (ISO 8601 or Unix ms): the newest snapshot at or before it |
| `--start` | No (`levels-history`) | Start time; defaults to 24 hours before `--end` |
| `--end` | No (`levels-history`) | End time; defaults to now |
| `--summary` | No (`levels-history`) | List snapshots without their price buckets |
| `--limit` | No (`levels-history`) | Snapshots per page, 1 to 100 (default 24) |
| `--cursor` | No (`levels-history`) | Pagination cursor from the previous response |
| `--out` | No (`levels-history`) | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa summary get` (also `oxa summary`)

Get a combined market summary in one call: mark price, oracle price, open interest, 24h volume, and any available funding or liquidation fields.

```bash
oxa summary get --exchange <exchange> --symbol <symbol> [--format <format>]
```

### `oxa prices history` (also `oxa prices`)

Get mark/oracle/mid price history over a time range.

```bash
oxa prices history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Coin symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--interval` | No | Aggregation: `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d` |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--format` | No | `json` (default) or `pretty` |

### `oxa freshness get` (also `oxa freshness`)

Check data freshness across all data types for a symbol, on every venue including `--exchange spot`.

```bash
oxa freshness get --exchange <exchange> --symbol <symbol> [--format <format>]
```

### `oxa data-quality ...`

Platform status, coverage, incidents, latency, and SLA compliance, and the freshness of the account positions data.

```bash
oxa data-quality status --format pretty
oxa data-quality coverage
oxa data-quality coverage --exchange hip3
oxa data-quality coverage --exchange hyperliquid --symbol BTC --from $WEEK_AGO --to $NOW
oxa data-quality incidents --status resolved --exchange lighter --limit 20
oxa data-quality incident <incident_id>
oxa data-quality latency --format pretty
oxa data-quality sla --year 2026 --month 8
oxa data-quality positions-freshness --format pretty
```

| Subcommand | Description |
|---|---|
| `oxa data-quality status` | Overall status (`operational`, `degraded`, `outage`, or `maintenance`), each venue's status, last data time, and latency, each data type's 24-hour completeness, and the number of active incidents. |
| `oxa data-quality coverage` | Earliest and latest data, record counts, symbol counts, and completeness per data type for every venue. `--exchange` narrows it to one venue (`hyperliquid`, `hip3`, `hip4`, `spot`, `lighter`, or `rh-lighter`). With `--exchange` and `--symbol`, one symbol's coverage per data type with its gaps, cadence (median and p95 interval), and hour-level historical coverage; `--from` and `--to` bound the gap search (default the last 30 days). Symbols are named as the venue names them: `BTC`, `xyz:SP500`, `HYPE-USDC`, `#82260`. |
| `oxa data-quality incidents` | Data incidents, newest first. Filters: `--status` (`open`, `investigating`, `identified`, `monitoring`, `resolved`), `--exchange`, and `--since`. Page with `--limit` (1 to 100, default 20) and `--offset` against `pagination.total`. |
| `oxa data-quality incident <incident_id>` | One incident with its affected data types and symbols, duration, root cause, resolution, and records affected and recovered. |
| `oxa data-quality latency` | Current WebSocket and REST latency per venue, with the lag of order book, fills, funding, and open interest data. |
| `oxa data-quality sla` | SLA targets against actual uptime, data completeness, and p99 API latency for one month, with incidents and downtime. `--year` and `--month` pick the month (default the current one). |
| `oxa data-quality positions-freshness` | One row per positions venue (Hyperliquid, HIP-3, and both Lighter deployments): the latest live snapshot and its age and quality, whether it is stale, the latest hourly snapshot, and `builtThrough` and `finalizedThrough`. |

### `oxa sports ...` (sports odds)

Main game lines (moneyline, spread and total) on HIP-4, Kalshi, Polymarket and Polymarket US, matched across venues, one canonical event per game. Each price is the venue's own number (`priceNative` in `priceFormat`) with its implied probability (`prob`), decimal and American odds, the best bid where the venue quotes one (`bidProb`), and the fee-inclusive price with its basis (`feeAdjusted`). `time` is the venue's (or the chain's) time of a price, null when the venue sends none; `observedAt` is when it was received. Each venue's coverage begins at its `availableFrom` in `oxa sports venues`.

HIP-4 and Polymarket prices are recorded on every venue update; Kalshi and Polymarket US are polled, about every minute near game time and otherwise every 10 minutes, so their history holds the prices seen at each poll.

Prices come from each venue's public market data. 0xArchive is not affiliated with or endorsed by Kalshi, Polymarket, Polymarket US or Hyperliquid; their names and marks belong to their owners. Odds are recorded market data, not betting or investment advice.

```bash
oxa sports leagues --format pretty
oxa sports venues --format pretty
oxa sports coverage --venues kalshi,polymarket
oxa sports events --league nfl --status scheduled --format pretty
oxa sports event <event_id> --format pretty
oxa sports odds <event_id> --market moneyline --format pretty
oxa sports odds <event_id> --market spread --lines all --timestamp $HOUR_AGO
oxa sports history <event_id> --venues kalshi --start $HOUR_AGO --end $NOW --limit 1000
```

| Subcommand | Description |
|---|---|
| `oxa sports leagues` | The leagues at least one venue lists, with those venues. The `league` id is what `--league` takes. |
| `oxa sports venues` | The venues served: kind, price format, clock, whether they quote a bid, the fee schedule in force, and the first served instant (`availableFrom`). The `venue` slug is what `--venue` and `--venues` take. |
| `oxa sports coverage` | Each venue's first served instant and its coverage gaps in a window: `not_collected` (no prices for that time) or `incomplete` (some changes were lost). `--venues` (default every venue), `--start` and `--end` (default the last 30 days). |
| `oxa sports events` | Canonical events (games) by scheduled start, each with the venue listings matched to it. Filters: `--league`, `--status` (`scheduled`, `live`, `final`, `postponed`, `cancelled`), `--venue` (one venue slug). `--start` defaults to 24 hours ago and `--end` to 8 days after `--start`; `--limit` 1 to 1,000 (default 100). A page can be short, or empty, and still have more: follow `nextCursor` with `--cursor` and the same filters; `--start` and `--end` can be left out, because the cursor carries the window. |
| `oxa sports event <event_id>` | One event: its teams, scheduled start and status, each venue listing (title, participants, the venue's own start and status, match method and confidence), and the current main line of every market on every venue. `meta.asOf` is the instant the prices describe. |
| `oxa sports odds <event_id>` | Each venue's prices now, or at `--timestamp`. `--market` (`moneyline`, `spread` or `total`), `--venues`, `--lines` (`main`, the default, or `all`, each line marked `main` or not) and `--outcomes` (`canonical`, the default, or `all`, which adds the outcomes off the canonical lines in `otherOutcomes`). A venue that was not collecting has `collected: false` and no prices, and `meta.notice` says why. Spread lines are keyed by the home team's handicap. |
| `oxa sports history <event_id>` | Every recorded change of an outcome's price, status or line over a window, across venues, in time order; each row is the outcome's full state after the change (`kind` is `new`, `change` or `removed`). `--market`, `--venues`, `--outcomes`; `--end` defaults to now and `--start` to 24 hours before `--end`; `--limit` 1 to 5,000 (default 1,000). Follow `nextCursor` with `--cursor` and the same filters; `--start` and `--end` can be left out, because the cursor carries the window. Coverage gaps in the window are named in `meta.notice`. |

Credits: `leagues`, `venues`, `coverage`, `events` (per page), `event` and `odds` use 1 credit per call, every venue included; `history` uses 1 credit per 1,000 rows, with a minimum of 1 per call. An event id that does not exist is answered with `not_found` (exit code 2); for an event merged into another, the message names the event to use. A venue that is not served is answered with `invalid_parameter`, and the error line lists the venues served in `valid_values`.

### `oxa sec ...` (SEC EDGAR filings, filing text and financial facts)

SEC EDGAR filings from 1980, each with its acceptance time to the second (`acceptedAt`, UTC); the text of filings' documents; each company's reported XBRL values as known at any past time; and companies with their Hyperliquid markets. Source: SEC EDGAR. 0xArchive is not affiliated with the SEC, and the SEC does not endorse it. For information only; not investment advice.

Most filings accepted before 2002-04-29 carry SEC's placeholder acceptance time, midnight Eastern, instead of the time EDGAR accepted them. `observedAt` is when 0xArchive first held the filing; it is null for filings loaded from SEC's archive, where that time was not recorded (pretty output shows it as not recorded). Filings the live poll catches, usually within a minute of acceptance, and filings the nightly refresh adds carry their real time.

```bash
oxa sec filings list --ticker NVDA --form 8-K --items 2.02 --limit 5 --format pretty
oxa sec filings list --market xyz:NVDA --start 2026-01-01T00:00:00Z
oxa sec filings get 0001045810-26-000088 --format pretty
oxa sec documents list 0001045810-26-000088 --format pretty
oxa sec documents get 0001045810-26-000088 2 --all > nvda-q3fy27-press-release.txt
oxa sec documents get 0001045810-26-000088 2 --as original --limit 100000
oxa sec facts history --ticker NVDA --concept NetIncomeLoss --unit USD --start 2016-05-01 --end 2016-05-01 --as-of 2016-11-22T21:00:00Z
oxa sec companies list nvidia --format pretty
oxa sec companies list --format pretty
oxa hip3 filings list --symbol xyz:NVDA --items 2.02 --format pretty
```

| Subcommand | Description |
|---|---|
| `oxa sec filings list` | Filings, newest first by acceptance time, one per filing with all its filers, its 8-K items with SEC's titles and the sec.gov links. One company: `--cik`, `--ticker` (resolved to its CIK through SEC's ticker list) or `--market` (a Hyperliquid market such as `xyz:NVDA`, resolved through a curated company map, so `xyz:CL`, crude oil, is not Colgate). `--form` (`8-K,10-Q`) and `--items` (Form 8-K item codes, `2.02` for results), each up to 20, comma-separated. `--end` defaults to now; `--start` defaults to 30 days before `--end`; with a company and no `--start`, newest first, paged back to 1980-01-02 through `nextCursor` (one window of up to 1,460 days per page). `--limit` 1 to 200 (default 50). Follow `nextCursor` with `--cursor` and the same filters and window until `has_more` is false: a page can hold fewer filings than `--limit`, or none, while `has_more` is true. An explicit `--start` more than 1,460 days before `--end` is answered with `historical_range_exceeded` (exit code 3), and its message says how to page. |
| `oxa sec filings get <accession>` | One filing by accession number (`0001045810-26-000088`), with all its filers. |
| `oxa sec documents list <accession>` | Every document of the filing by sequence (1 is the filing itself, then its exhibits and attachments): type, file name, description, `markup`, whether its text is held (`textAvailable`) and its length in characters (`textLength`), and SEC's own copy (`url`). Images, PDFs, spreadsheets and archives (`attachment`), raw XBRL (`xbrl`; the values are in `oxa sec facts history`), asset-level data and scripts (`data`) and empty documents (`empty`) are listed with `textOmitted` saying why. A filing whose text is not held yet is an empty list with `meta.notice` (and `meta.coverageFrom` when it is older than the text held); filing text is being loaded from SEC's daily feed archive (1995-09-15 onward), and coverage grows daily until complete. |
| `oxa sec documents get <accession> <seq>` | A document's text with the markup taken out (the default: HTML as lines with table cells separated by tabs, XML such as ownership forms as `path: value` lines), or the document as filed with `--as original`. `--as` names the text's form because `--format` already picks the output (`json` or `pretty`). Up to `--limit` characters a page (1,000 to 1,000,000, default 1,000,000); follow `nextCursor` with `--cursor` and the same `--as` and `--limit`, or pass `--all` to read every page and write the text itself to stdout, or to `--out` with a JSON summary (characters, pages, SEC's copy) on stdout. A document without text is answered with `not_found`, naming SEC's copy. |
| `oxa sec facts history` | One reported value per period of one XBRL concept: `--cik` or `--ticker`, `--concept` (`NetIncomeLoss`, or `us-gaap:Revenues` with its taxonomy), `--unit` (`USD`, `USD/shares`, `shares`). `--start` and `--end` bound the period end. With `--as-of`, only filings accepted by then count, the latest per period: a later filing can restate or revise a value, and before it you get the first-reported value, after it the new one; `firstValue`, `firstAccession` and `reports` show whether a period was reported again with a different value, and JSON output keeps `meta.asOf`. More than 20,000 reports in one call is answered with `invalid_parameter`: add `--unit`, or narrow `--start` and `--end`. |
| `oxa sec companies list [query]` | Companies by CIK, ticker or part of the name (the argument, or `--q`), with their tickers, exchanges, SIC and Hyperliquid markets. Without a query, the companies that have a Hyperliquid market. `--limit` 1 to 100 (default 20). |
| `oxa hip3 filings list` | Filings of companies with a HIP-3 market, each market with its `reaction`: the order book's mid at acceptance (`at`) and at `5m`, `1h`, `24h` and `nextOpen` (the next regular US equity open, 09:30 ET), each with `movePct`, the move from the mid at acceptance in percent. A mid is the latest book at or before its point, no older than 15 minutes, else null (never 0); `reaction` is null until the filing has been measured, and `status` is `measuring` until every point has passed, then `final`. `--symbol` (`xyz:NVDA`) keeps one market. From the first HIP-3 order book, 2026-02-16 16:57 UTC: with `--symbol` and no `--start`, paged back to it the same way (until `has_more` is false); an earlier `--start` sets `meta.coverageFrom` and `meta.notice`. Other flags as `oxa sec filings list`. |

Coverage: filings from 1980-01-02 05:00 UTC, the earliest acceptance time in SEC's archive; financial facts reported in filings from 2009-04-15 (the values cover earlier periods too); HIP-3 filings from 2026-02-16 16:57 UTC. Filing text is being loaded from SEC's daily feed archive (1995-09-15 onward), and coverage grows daily until complete: the oldest day held without a gap is `availableFrom` in `oxa capabilities --datatype sec_documents`, and it moves back as loading continues. That archive has some filings back to 1992-07-28 and no files for 1996-04-01 to 1996-09-30. The text of a new filing is usually readable within a minute of acceptance.

Plans and credits: Build, Pro, Scale and Enterprise; on Free the API answers `forbidden` (exit code 3). Each call uses 1 credit. A filing that is not held, a ticker no SEC company has, or a market that is not a company is answered with `not_found`; a malformed value with `invalid_parameter`, naming it in `param`. Each page of a document's text uses 1 credit too. Values the CLI can check (one company flag, CIKs, item codes, accession numbers, document sequence numbers, `--as`, page sizes) exit with code 2 before any request.

### `oxa positions ...` (account positions)

Open positions, their history, and every change to them, on Hyperliquid, HIP-3, and both Lighter deployments. Hyperliquid and HIP-3 positions are keyed by wallet address (`--address 0x...`); Lighter positions are keyed by integer account index (`--account <index>`). Positions cover perpetual markets; spot and HIP-4 markets have none.

```bash
# Current positions (and account summary) of a wallet or account
oxa positions get --exchange hyperliquid --address 0xYourWallet
oxa positions get --exchange hip3 --address 0xYourWallet --dex xyz
oxa positions get --exchange lighter --account 281474976710654
oxa positions get --exchange rh-lighter --account 42

# Positions as of a past time: state after every event before it
oxa positions get --exchange hyperliquid --address 0xYourWallet --timestamp $HOUR_AGO

# Hourly snapshots and the change log over a range
oxa positions history --exchange lighter --account 42 --start $DAY_AGO --end $NOW
oxa positions changes --exchange hyperliquid --address 0xYourWallet --start $DAY_AGO --end $NOW --symbol BTC

# Funding a wallet paid or received (Hyperliquid and HIP-3, at most 31 days per request)
oxa positions funding-payments --exchange hyperliquid --address 0xYourWallet --start $DAY_AGO --end $NOW --symbol BTC
oxa positions funding-payments --exchange hip3 --address 0xYourWallet --dex xyz --start $DAY_AGO --end $NOW

# Every open position in one market, largest first, with totals on the first page
oxa positions market --exchange hyperliquid --symbol BTC --side long --min-value 1000000
oxa positions market --exchange lighter --symbol ETH --hour $LAST_HOUR

# Long/short positioning summary: now, or an hourly series
oxa positions summary --exchange hip3 --symbol xyz:TSLA
oxa positions summary --exchange hyperliquid --symbol BTC --start $DAY_AGO --end $NOW

# Every open position across all markets at one hour (bulk, paginated)
oxa positions all --exchange rh-lighter --hour $LAST_HOUR --limit 2000 --out positions.json

# Account summaries (Hyperliquid and HIP-3)
oxa positions account --exchange hyperliquid --address 0xYourWallet
oxa positions account-history --exchange hyperliquid --address 0xYourWallet --start $DAY_AGO --end $NOW
```

| Subcommand | Venues | Description |
|---|---|---|
| `oxa positions get` | all four | Open positions at the latest snapshot or as of `--timestamp`, plus the account summary on the first page of a snapshot read: on Hyperliquid always, on HIP-3 with `--dex` (or a dex-prefixed `--symbol`), and on Lighter the account's position totals when no `--symbol` is set. Filters: `--symbol`, `--dex` (HIP-3). |
| `oxa positions history` | all four | Hourly position snapshots in `[--start, --end)`. Filters: `--symbol`, `--dex` (HIP-3); `--limit`, `--cursor`. |
| `oxa positions changes` | all four | Change log: every fill leg on the position, with the size before and after, the entry price after, realized PnL, and fees, in `[--start, --end)`. On Lighter, a leg that leaves the size unchanged is included too, with `eventType` `settlement` (the settled side of a market settlement) or `unchanged`. |
| `oxa positions funding-payments` | `hyperliquid`, `hip3` | The funding one wallet paid or received: one row per position per hourly settlement, in `[--start, --end)`. `fundingAmount` is positive when the wallet received funding and negative when it paid. At most 31 days per request; page through a longer history one window at a time, and follow `nextCursor` with unchanged flags. Filters: `--symbol` (HIP-3: `dex:COIN`), `--dex` (HIP-3); `--limit` (default 500, max 5,000), `--cursor`. Lighter has no wallet funding payments. Billed at one credit per 1,000 rows, with a minimum of one credit per request. |
| `oxa positions market` | all four | Every open position in one `--symbol`, sorted by position value, at the latest snapshot or at `--hour`. Filters: `--side long` or `--side short`, `--min-value <usd>`, `--include-system` (Lighter). |
| `oxa positions summary` | all four | Long and short counts, sizes, values, average entries, and top-10 share for one `--symbol`: the latest snapshot, or hourly over `--start`/`--end`. |
| `oxa positions all` | all four | Every open position across markets at one `--hour` (an exact UTC hour). |
| `oxa positions account` | `hyperliquid`, `hip3` | Account value, margin, position value, and PnL for one wallet (`--dex` on HIP-3). |
| `oxa positions account-history` | `hyperliquid`, `hip3` | Hourly account summaries in `[--start, --end)`. |

Coverage:

| Venue | Change log from | Hourly snapshots from | Live snapshot |
|---|---|---|---|
| Hyperliquid (`hyperliquid`) | 2025-05-25 | 2026-06-07 | every 5 minutes |
| HIP-3 (`hip3`) | 2025-10-13 | 2026-06-07 | every 5 minutes |
| Lighter mainnet (`lighter`) | 2025-01-17 | 2025-01-17 | every 2 minutes |
| Lighter on Robinhood Chain (`rh-lighter`) | 2026-06-26 | 2026-06-26 | every 2 minutes |

Wallet funding payments start at 2025-09-27 10:00 UTC on Hyperliquid and 2025-10-13 13:00 UTC on HIP-3. A window that ends before that returns no rows, with `meta.coverageFrom` and `meta.notice`.

How to read the results:

- The JSON output is `{ "data": ..., "nextCursor": ..., "has_more": ..., "meta": ... }`. `meta` states what the page describes: `asOf`, `snapshotTs`, `source` (`snapshot` for hourly and live snapshots, `reconstructed` for an as-of time between snapshots, `changes` for the change log), `quality`, `stale`, `builtThrough`, `finalizedThrough`, `requestedEnd` / `clampedTo` when a read was clamped, `totals` (market listings, first page only), and `notice` / `coverageFrom` when a request reaches before coverage. Before coverage, `--timestamp` reads and `--start`/`--end` ranges still succeed with an empty list; `get`, `changes`, and Lighter `history` add the notice. An `--hour` with no committed snapshot, including any hour before coverage, is an API error on `market` and `all` (`error_code` `not_found`, exit code 2).
- `--timestamp` on `oxa positions get` returns the committed snapshot when it names a snapshot hour, and otherwise a reconstruction: size, entry, and open time are exact, mark fields are taken at that time, and snapshot-only fields are null. A `--timestamp`, or a change-log `--end`, later than `meta.builtThrough` is clamped to it (`meta.requestedEnd`, `meta.clampedTo`).
- Every row carries its own `quality` (`complete`, `partial`, or `degraded`; Lighter rows can also read `preliminary`, `unreconciled`, or `incomplete`), and `meta.quality` is the snapshot's. A `partial` row is missing some fields, such as the mark, the entry, or the leverage, which read null or `unknown`. `meta.stale` is `true`, with a notice, when the latest snapshot is more than 12 minutes old.
- Hyperliquid and HIP-3 snapshots normally read `complete`; hourly snapshots before 2026-09-26 19:00 UTC can read `degraded` on every row.
- On both Lighter deployments, a snapshot of the most recent, not yet reconciled day can read `degraded` in `meta.quality` while its rows read `preliminary`. Those rows read `complete` once the venue's daily reconcile has covered them, which `meta.finalizedThrough` tracks.
- `data.accountSeen` on `oxa positions get` is `flat`, `never_seen`, or `outside_coverage`. `never_seen` means no recorded activity in the covered history, not proof that the account never traded.
- `meta.finalizedThrough` means what it means on Lighter trades: nothing before it will be re-derived. Rows after it can still change.
- Lighter settlement, insurance, and other system accounts are left out of `oxa positions market` and `oxa positions all` unless you pass `--include-system`, and are labelled by `accountKind` everywhere.
- Market and bulk listings are pinned to one snapshot through the cursor. If that snapshot is replaced while you page, the API answers `409` with `snapshot_advanced`; start again without `--cursor`.
- Page sizes: wallet and account routes default to 500 rows (maximum 5,000); market listings default to 100 (maximum 2,000); summary series return at most 168 hours per page; `oxa positions all` returns at most 2,000 rows per page.
- Billing matches trades: one credit per 1,000 rows returned, with a minimum of one credit per request. Account summaries and the Lighter L1 lookup cost one credit per request.

### `oxa lighter accounts by-l1` (Lighter mainnet; also `oxa accounts by-l1`)

List the Lighter account indices owned by an L1 (Ethereum) address, with the total count. Use the indices with `oxa positions ... --exchange lighter --account <index>`. The lookup is available for Lighter mainnet only.

```bash
oxa lighter accounts by-l1 --l1-address 0xYourL1Address [--limit <n>] [--cursor <cursor>] [--format <format>]
```

### `oxa wallets classify`

Precomputed daily behavioral metrics for active wallets on Hyperliquid or HIP-3: order and fill counts, cancel, fill, and maker ratios, order sizes, volume, fees, realized PnL, liquidation count, and TWAP, client order id, builder, and priority-gas usage. Each response covers one daily snapshot (`date`, yesterday by default) with the number of matching wallets (`total`); page with `--offset` and `--limit`. The JSON output is the response as returned: `{ "wallets": [...], "total": ..., "date": ... }`, each wallet with its `address`, `metrics`, and `period`.

```bash
oxa wallets classify --exchange hyperliquid --sort total_volume_usd --min-orders 1000 --max-cancel-rate 0.5 --limit 100
oxa wallets classify --exchange hip3 --uses-twap true
oxa wallets classify --exchange hyperliquid --limit 100 --offset 100
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | `hyperliquid` or `hip3` |
| `--min-orders` | No | Minimum order count (default 100) |
| `--min-volume-usd` | No | Minimum fill volume in USD (default 0) |
| `--sort` | No | Metric to sort by (default `total_orders`): `total_orders`, `total_fills`, `total_volume`, `total_volume_usd`, `cancel_rate`, `fill_rate`, `maker_ratio`, `avg_order_size_usd`, `avg_order_notional`, `max_order_size_usd`, `max_order_notional`, `active_hours`, `unique_coins`, `total_fees`, `total_fees_usd`, `realized_pnl`, `realized_pnl_usd`, `median_cancel_speed_ms`, `twap_fills`, `total_priority_gas`, `total_priority_gas_paid`, `total_builder_fees`, `total_builder_fees_paid` |
| `--order` | No | `asc` or `desc` (default) |
| `--uses-twap` | No | `true` or `false`: only wallets that do, or do not, use TWAP orders |
| `--uses-priority-gas` | No | `true` or `false`: only wallets that do, or do not, pay priority gas |
| `--min-cancel-rate` | No | Minimum cancel rate, 0 to 1 |
| `--max-cancel-rate` | No | Maximum cancel rate, 0 to 1 |
| `--date` | No | Snapshot date in UTC, `YYYY-MM-DD` (defaults to yesterday) |
| `--limit` | No | Wallets per page, 1 to 1,000 (default 100) |
| `--offset` | No | Page offset, 0 to 100,000 (default 0) |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa outcomes list` (HIP-4 only)

List HIP-4 outcome markets (binary outcome metadata). The same commands sit under the venue as `oxa hip4 outcomes list`, `oxa hip4 outcomes get`, and `oxa hip4 outcomes by-slug`.

```bash
oxa outcomes list [--settled true|false|all] [--limit <n>] [--cursor <cursor>] [--format <format>]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--settled` | No | Filter: `true`, `false`, or `all` (default) |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor from previous response |
| `--format` | No | `json` (default) or `pretty` |

### `oxa outcomes get` (HIP-4 only)

Get a single HIP-4 outcome market detail. The response includes `aggregated_oi` (latest both-sides OI snapshot).

```bash
oxa outcomes get <outcome_id> [--format <format>]
```

| Option | Required | Description |
|--------|----------|-------------|
| `outcome_id` | Yes | Numeric outcome id (e.g. `8226`; `oxa hip4 outcomes list` lists them) |
| `--format` | No | `json` (default) or `pretty` |

### `oxa outcomes by-slug` (HIP-4 only)

Get a HIP-4 outcome market by slug: the outcome's own slug (`btc-above-78213-may-03-0600`) or either side's (`btc-above-78213-yes-may-03-0600`). The response is the outcome aggregate, as with `oxa outcomes get`: it includes `aggregatedOi`, and `sideSpecs` lists each side's coin and slug. Also available as `oxa hip4 outcomes by-slug`. Quote a slug that contains spaces.

```bash
oxa outcomes by-slug <slug> [--format <format>]
```

### `oxa orders history`

Get order history with user attribution. The `oxa orders`, `oxa l4`, and `oxa l2` commands cover Hyperliquid routes (`hyperliquid`, `hip3`, and `hip4` where noted, and `spot` on `oxa orders history` and `oxa l4`); `--exchange lighter` and `--exchange rh-lighter` are rejected before any request.

```bash
oxa orders history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--user` | No | Filter by user wallet address |
| `--status` | No | Filter by status: `open`, `filled`, `cancelled`, `expired` |
| `--order-type` | No | Filter by type: `limit`, `market`, `trigger`, `tpsl` |
| `--triggered` | No | `true` keeps only trigger events; `false` leaves them out |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

The filters apply on Hyperliquid, HIP-3, and HIP-4. Spot order history (`--exchange spot`, or `oxa spot orders <symbol>`) takes the time range and cursor only, and refuses the filters before any request.

### `oxa orders flow`

Get order flow aggregation.

```bash
oxa orders flow --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--interval` | No | Bucket width: `1m`, `5m`, `15m`, `1h` (default) |
| `--limit` | No | Buckets per page (default 1000, max 10000) |
| `--cursor` | No | Pagination cursor (`nextCursor` from the previous response) |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

A page holds the oldest `--limit` buckets of the window. While the response carries `nextCursor` (and `has_more` is true), run the command again with `--cursor <nextCursor>` and the same `--start`, `--end`, and `--interval`; stop when it is `null`. Buckets are labelled by their open time in UTC, and buckets with no events are omitted.

### `oxa orders tpsl`

Get TP/SL (take-profit / stop-loss) order history.

```bash
oxa orders tpsl --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--user` | No | Filter by user wallet address |
| `--triggered` | No | Filter by triggered status: `true` or `false` |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa orders trigger-levels` and `oxa orders trigger-levels-history`

The pending trigger-order map on Hyperliquid and HIP-3: currently open stop-loss and take-profit trigger orders grouped into price buckets near the mid price, with the order count and size on each side of every bucket. `asOf` is the time the pending state was read. History is kept at a 15-minute cadence from 2026-07-27. These are voluntary trigger orders, not projected forced liquidations; see `oxa liquidations levels` for those. HIP-4 and Spot have no trigger levels.

```bash
oxa orders trigger-levels --exchange hyperliquid --symbol BTC --range-pct 5
oxa orders trigger-levels-history --exchange hip3 --symbol xyz:TSLA \
  --start $DAY_AGO --end $NOW --limit 100
```

The options are those of `oxa liquidations levels` and `levels-history` above, except `--at`: `--exchange`, `--symbol`, `--range-pct`, `--buckets`, and `--side` on both, and `--start`, `--end`, `--summary`, `--limit`, `--cursor`, and `--out` on the history.

### `oxa l4 get`

Get an L4 order-level orderbook reconstruction at a point in time, on `hyperliquid`, `hip3`, `hip4`, or `spot`.

```bash
oxa l4 get --exchange <exchange> --symbol <symbol> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--timestamp` | No | Historical timestamp (Unix ms or ISO 8601) |
| `--depth` | No | Number of price levels per side |
| `--format` | No | `json` (default) or `pretty` |

### `oxa l4 diffs`

Get L4 orderbook diffs (individual order-level changes) over a time range.

```bash
oxa l4 diffs --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa l4 history`

Get L4 orderbook checkpoints (full snapshots at periodic intervals) over a time range.

```bash
oxa l4 history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa l2 get`

Get an L2 all-level orderbook snapshot derived from L4 data on supported Hyperliquid routes.

```bash
oxa l2 get --exchange <exchange> --symbol <symbol> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--timestamp` | No | Historical timestamp (Unix ms or ISO 8601) |
| `--depth` | No | Number of price levels per side |
| `--format` | No | `json` (default) or `pretty` |

### `oxa l2 history`

Get L2 all-level orderbook history over a time range on supported Hyperliquid routes. Every checkpoint carries the full book unless `--depth` caps the price levels per side.

```bash
oxa l2 history --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--depth` | No | Number of price levels per side |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa l2 diffs`

Get L2 tick-level diffs over a time range.

```bash
oxa l2 diffs --exchange <exchange> --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--exchange` | Yes | Exchange name |
| `--symbol` | Yes | Trading symbol |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

### `oxa lighter l3 get` (also `oxa l3 get`)

Get a Lighter L3 order-level orderbook snapshot (maximum 250 orders per side). Lighter mainnet only; Lighter on Robinhood Chain has no L3. L3 is a Lighter-only datatype, so it sits under `oxa lighter`; `oxa l3 get` is the same command.

```bash
oxa lighter l3 get --symbol <symbol> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--symbol` | Yes | Trading symbol (e.g. BTC, ETH) |
| `--timestamp` | No | Historical snapshot time (ISO 8601 or Unix ms); latest when omitted |
| `--depth` | No | Maximum orders per side (Lighter cap: 250) |
| `--account` | No | Only the orders owned by this Lighter account index |
| `--format` | No | `json` (default) or `pretty` |

**Note:** L3 commands are Lighter-only and do not accept an `--exchange` flag.

### `oxa hip4 ...` (HIP-4 outcome markets)

Explicit HIP-4 command surface. Each outcome trades as two side coins, written as bare numerics: 10 times the outcome id plus the side (`82260` is outcome 8226, Yes). Outcomes settle and new ones are listed every day, so look up a current coin first (see [First Request](#first-request), which sets `COIN`); a settled outcome no longer has a live book. HIP-4 trades and candles are served from 2026-05-02 08:00 UTC, and the order book, per-side OI (about every 10 seconds), and prices from 2026-05-02 16:51 UTC. HIP-4 has no funding or liquidations. Outcomes and questions are HIP-4 only and live here. The market-data commands below are the same as `--exchange hip4` on the shared datatypes (`oxa orderbook get --exchange hip4 --symbol "$COIN"`, `oxa trades history --exchange hip4 --symbol "$COIN"`), which is the one grammar every venue shares.

```bash
# Discovery
oxa hip4 instruments
oxa hip4 outcomes list --settled false
oxa hip4 outcomes get $(( COIN / 10 ))
oxa hip4 outcomes by-slug btc-above-78213-may-03-0600   # a settled outcome, looked up by its slug

# Questions: binary outcomes grouped under one ballot
oxa hip4 questions list --limit 100
oxa hip4 questions get 1

# Market data
oxa hip4 orderbook get "$COIN" --depth 10
oxa hip4 orderbook history "$COIN" --start $HOUR_AGO --end $NOW
oxa hip4 trades "$COIN" --recent --limit 50
oxa hip4 trades "$COIN" --start $HOUR_AGO --end $NOW --side buy
oxa hip4 candles "$COIN" --start $HOUR_AGO --end $NOW --interval 5m
oxa hip4 oi current "$COIN"
oxa hip4 oi history "$COIN" --start $HOUR_AGO --end $NOW --interval 5m
oxa hip4 prices "$COIN" --start $HOUR_AGO --end $NOW --interval 5m
oxa hip4 summary "$COIN"
oxa hip4 freshness "$COIN"

# Order-level
oxa hip4 orders history "$COIN" --start $HOUR_AGO --end $NOW --triggered true
oxa hip4 orders flow    "$COIN" --start $HOUR_AGO --end $NOW --interval 5m
oxa hip4 orders tpsl    "$COIN" --start $HOUR_AGO --end $NOW
oxa hip4 l4 get      "$COIN"
oxa hip4 l4 diffs    "$COIN" --start $HOUR_AGO --end $NOW
oxa hip4 l4 history  "$COIN" --start $HOUR_AGO --end $NOW
```

A question groups binary outcomes under one ballot: one named outcome per choice (`namedOutcomeIds`) plus a fallback outcome (`fallbackOutcomeId`) that resolves Yes when no named choice does. `settledNamedOutcomes` lists the named outcomes that have settled, and outcome ids match `oxa hip4 outcomes`. `oxa hip4 questions list` pages with `--limit` (1 to 1,000, default 100) and `--cursor`.

### `oxa hip3 oracle ...` (HIP-3 oracle)

Oracle reads for a HIP-3 builder market. Symbols keep their builder prefix and case (`xyz:SP500`).

```bash
oxa hip3 oracle external-price xyz:SP500
oxa hip3 oracle discovery-bounds xyz:SP500 --format pretty
```

| Subcommand | Description |
|---|---|
| `oxa hip3 oracle external-price <symbol>` | The latest deployer-pushed external reference price (`externalPrice`) with the mark price (`markPrice`); either can be `null` when not available. |
| `oxa hip3 oracle discovery-bounds <symbol>` | The instantaneous discovery bounds (`lowerBound`, `upperBound`) around the reference price: the external price when available, otherwise the mark price, named in `referenceSource`. Also `maxLeverage` and the fraction applied on each side (`boundFraction`). The full ratcheted range can be wider when deployer-specific reset configuration applies. |

Both carry the source `blockNumber`, and `timestamp` as an RFC 3339 string with the same instant in Unix ms as `timestampMs`.

### `oxa spot ...` (Hyperliquid Spot)

Explicit Spot command surface. Symbols are dashed canonical (`HYPE-USDC`, `PURR-USDC`); the server resolves the dashed form to Hyperliquid's wire formats (`PURR/USDC`, `@107`) internally. Spot has no funding, open interest, or liquidations; candles are served through the dedicated Spot route. Pairs and TWAP statuses are Spot only and live here. The Spot market data is also served by the shared datatypes with `--exchange spot`: `oxa orderbook get|history`, `oxa trades history`, `oxa candles history`, `oxa l4 get|diffs|history`, `oxa orders history`, `oxa freshness get`, and `oxa instruments list`.

Coverage (`oxa capabilities --exchange spot`): candles from 2025-03-22 10:50 UTC, with `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d`, and `1w` intervals and a maximum limit of 1000; trades from 2025-03-22 10:50:22 UTC; TWAP statuses from 2026-05-05 13:05 UTC; order book from 2026-05-05 19:56 UTC; L4 checkpoints from 2026-05-05 22:57 UTC (PURR-USDC from 2026-03-11 01:03 UTC); order history and L4 diffs from 2026-03-10 22:00 UTC. `oxa spot pairs` lists the current pairs. Every Spot route is available on every plan, including Free; on Free, history is limited to the most recent rolling 30 days and, from November 23, 2026, after an account's first 30 days, runs through yesterday (UTC) (see [Plans and Data Access](#plans-and-data-access)).

```bash
# Discovery
oxa spot pairs
oxa spot pairs get HYPE-USDC

# Market data
oxa spot orderbook HYPE-USDC --depth 10
oxa orderbook history --exchange spot --symbol HYPE-USDC --start $HOUR_AGO --end $NOW --depth 10
oxa spot trades HYPE-USDC --start $HOUR_AGO --end $NOW --side sell
oxa spot candles HYPE-USDC --start $HOUR_AGO --end $NOW --interval 1m --limit 1000

# L4 / order lifecycle
oxa spot l4 HYPE-USDC
oxa spot l4-diffs HYPE-USDC --start $HOUR_AGO --end $(( HOUR_AGO + 300000 ))
oxa spot l4-history HYPE-USDC --start $DAY_AGO --end $NOW
oxa spot orders HYPE-USDC --start $HOUR_AGO --end $NOW

# TWAP statuses (REST only; there is no live TWAP stream)
oxa spot twap history HYPE-USDC --start $DAY_AGO --end $NOW
oxa spot twap-user 0xYourWallet --start $DAY_AGO --end $NOW

# Per-symbol freshness across orderbook, trades, L4, TWAP
oxa spot freshness HYPE-USDC
```

| Subcommand | Description |
|---|---|
| `oxa spot pairs` | List the active spot pairs; also `oxa spot pairs list` |
| `oxa spot pairs get <symbol>` | Get a single spot pair; also `oxa spot pair <symbol>` |
| `oxa spot candles <symbol>` | Spot OHLCV candles from 2025-03-22 10:50 UTC; intervals `1m` through `1w`, max 1000 rows |
| `oxa spot orderbook <symbol>` | Current spot L2 orderbook (history from 2026-05-05 19:56 UTC) |
| `oxa spot trades <symbol>` | Spot trade history (from 2025-03-22 10:50:22 UTC). Requires `--start`/`--end`; `--side buy` or `--side sell` keeps one taker side. Without a range, `oxa trades history --exchange spot` returns the most recent trades. |
| `oxa spot l4 <symbol>` | Spot L4 orderbook reconstruction |
| `oxa spot l4-diffs <symbol>` | Spot L4 orderbook diffs over `--start` / `--end`, cursor paged (`--limit`, `--cursor`, `--out`) |
| `oxa spot l4-history <symbol>` | Spot L4 orderbook checkpoints over `--start` / `--end`, cursor paged (`--limit`, `--cursor`, `--out`) |
| `oxa spot orders <symbol>` | Spot order lifecycle history with user attribution. Takes the time range and cursor only; Spot order history has no user, status, or order-type filters. |
| `oxa spot twap history <symbol>` | TWAP statuses for a single pair; also `oxa spot twap <symbol>`. TWAP statuses are served over REST only. |
| `oxa spot twap-user <user>` | TWAP statuses for a single user wallet across pairs |
| `oxa spot freshness <symbol>` | Per-symbol freshness across orderbook, trades, L4, TWAP |

For realtime spot streams, use `oxa stream subscribe <channel> <symbol>` with one of `spot_orderbook`, `spot_trades`, `spot_l4_diffs`, `spot_l4_orders`. Spot trades and books are also available through `oxa stream trades` and `oxa stream orderbook` with `--exchange spot`. The `spot_twap` channel does not stream; read TWAP statuses with `oxa spot twap history`. Example:

```bash
oxa stream subscribe spot_trades HYPE-USDC --duration-ms 60000
oxa stream trades HYPE-USDC --exchange spot --duration-ms 60000
```

### `oxa stream ...` (realtime WebSocket)

Stream live market data over a single WebSocket subscription, or replay stored data with `oxa stream replay` (see [Replay](#replay)). Output is NDJSON on stdout (one JSON record per line) by default; `--format pretty` adds a one-line summary per event. WebSocket streaming is available on every plan, including Free; the `mempool` channel is included with the Pro, Scale and Enterprise plans. From November 23, 2026, after an account's first 30 days, Free live streams need Build, and a Free replay must end before today's 00:00 UTC. Connection counts, subscription caps, and replay speed scale with plan; on Free, replay is limited to the most recent rolling 30 days with a maximum 30-day span per replay (see [Plans and Data Access](#plans-and-data-access)). Each `oxa stream` process opens one WebSocket connection, which counts toward your plan's connection limit; the default endpoint is `wss://api.0xarchive.io/ws`, and `mempool` connects to `wss://stream.0xarchive.io/ws`, the only endpoint that serves it. Live streams and replays run on the SDK's WebSocket client, which connects with the `ws` package in Node.js. They work on Node.js 18 or later, and large messages, such as the L4 snapshot of a deep book, arrive intact.

```bash
# Realtime liquidations (Hyperliquid; pass `--exchange hip3` for HIP-3 builder perps)
oxa stream liquidations BTC
oxa stream liquidations xyz:SP500 --exchange hip3

# Realtime trades (channel data is the same fill row used by historical /trades, with `is_liquidation: true` on liquidation fills)
oxa stream trades BTC
oxa stream trades xyz:SP500 --exchange hip3

# Realtime orderbook
oxa stream orderbook BTC --duration-ms 60000
oxa stream orderbook HYPE-USDC --exchange spot --duration-ms 60000

# Lighter (see "Lighter live channels" below)
oxa stream orderbook BTC --exchange lighter                    # at most one full top-20 book per second
oxa stream orderbook BTC --exchange lighter --interval-ms 250  # at most one book every 250 ms
oxa stream trades BTC --exchange lighter
oxa stream subscribe lighter_funding BTC
oxa stream subscribe lighter_open_interest BTC

# Lighter on Robinhood Chain (same message shapes as Lighter mainnet)
oxa stream orderbook AAPL-USDG --exchange rh-lighter --interval-ms 500
oxa stream trades BTC --exchange rh-lighter
oxa stream subscribe rh_lighter_funding BTC

# Full-depth L2 books: every price level, then level changes
oxa stream subscribe orderbook_full BTC
oxa stream subscribe hip3_orderbook_full xyz:SP500

# HIP-4 outcome markets (bare numeric side coins; COIN is set in First Request)
oxa stream subscribe hip4_trades "$COIN"
oxa stream subscribe hip4_l4_diffs "$COIN"

# Pending Hyperliquid transactions, before they are in a block (Pro, Scale and Enterprise plans)
oxa stream subscribe mempool BTC --duration-ms 10000
oxa stream subscribe mempool --duration-ms 10000   # every pending transaction our Hyperliquid node receives

# Replay ten minutes of stored trades at 10x real time (one minute), then exit
oxa stream replay trades BTC --start $HOUR_AGO --end $(( HOUR_AGO + 600000 )) --speed 10

# Replay five minutes of HIP-3 L4 diffs in bulk
oxa stream replay hip3_l4_diffs xyz:TSLA --start $HOUR_AGO --end $(( HOUR_AGO + 300000 ))
```

| Option | Applies to | Description |
|--------|------------|-------------|
| `--exchange` | `trades` | `hyperliquid` (default), `hip3`, `hip4`, `spot`, `lighter`, or `rh-lighter` |
| `--exchange` | `orderbook` | `hyperliquid` (default), `hip3`, `spot`, `lighter`, or `rh-lighter`. HIP-4 books replay only (`oxa stream replay hip4_orderbook <coin>`). |
| `--exchange` | `liquidations` | `hyperliquid` (default) or `hip3` |
| `--interval-ms` | `orderbook --exchange lighter` or `rh-lighter`, `subscribe lighter_orderbook` or `rh_lighter_orderbook` | Milliseconds between Lighter books, 100 to 5000. Default 1000. Rejected on every other channel. |
| `--duration-ms` | All | Close the stream after N milliseconds and exit with code 0 |
| `--url` | All | Override the WebSocket URL (or set `OXA_WS_URL`) |
| `--format` | All | `json` (NDJSON, default) or `pretty` |

`oxa stream subscribe` accepts every channel that `oxa capabilities` lists as live. The CLI reads that list from the SDK's channel table, which mirrors `/v1/capabilities`: `orderbook`, `trades`, `liquidations`, `open_interest`, `funding`, `ticker`, `all_tickers`, `l4_diffs`, `l4_orders`, `orderbook_full` (Hyperliquid); `hip3_orderbook`, `hip3_trades`, `hip3_open_interest`, `hip3_funding`, `hip3_liquidations`, `hip3_l4_diffs`, `hip3_l4_orders`, `hip3_orderbook_full` (HIP-3); `hip4_trades`, `hip4_l4_diffs`, `hip4_l4_orders` (HIP-4); `spot_orderbook`, `spot_trades`, `spot_l4_diffs`, `spot_l4_orders` (Spot); the four live channels of each Lighter deployment; and `mempool` (pending transactions on every Hyperliquid product, see [Pending transactions (mempool)](#pending-transactions-mempool)). `mempool` takes an optional symbol, `all_tickers` takes none, and every other channel needs one. The replay-only channels (`candles`, `hip3_candles`, `hip4_orderbook`, `hip4_open_interest`, `lighter_candles`, `lighter_l3_orderbook`, `rh_lighter_candles`) are refused before a socket opens, with a pointer to the command that serves their data, and so is `spot_twap`, whose TWAP statuses are served over REST only (`oxa spot twap history`).

Each `liquidations` / `hip3_liquidations` event is delivered as a fill row with `is_liquidation: true`. To stop early, send SIGINT (Ctrl-C) or pass `--duration-ms`; both exit with code 0. An error message from the server is written to stderr with its `error_code`, and the CLI exits with the code for that class (see [Exit Codes](#exit-codes)): an unknown symbol (`invalid_symbol`) exits with code 2, and a connection that fell behind (`slow_consumer`) exits with code 4, so a supervising script can restart the stream. The one exception is a Lighter drop notice, which the CLI reports as a warning while the stream continues (see [Lighter live channels](#lighter-live-channels)). Every connection selects API version `2026-10-01` (`version=2026-10-01` on the URL).

#### Lighter live channels

Live subscriptions are available for four Lighter channels on each deployment:

| Lighter mainnet | Lighter on Robinhood Chain |
|---|---|
| `lighter_orderbook` | `rh_lighter_orderbook` |
| `lighter_trades` | `rh_lighter_trades` |
| `lighter_open_interest` | `rh_lighter_open_interest` |
| `lighter_funding` | `rh_lighter_funding` |

`lighter_candles`, `lighter_l3_orderbook`, and `rh_lighter_candles` support historical replay only; the CLI rejects them before opening a socket and points to `oxa candles history --exchange lighter|rh-lighter` and `oxa lighter l3 get` / `oxa lighter l3 history`. Robinhood Chain has no L3 channel.

Lighter live data, for both deployments, is served on `wss://api.0xarchive.io/ws`, the CLI default. It is available on every plan (from November 23, 2026, after an account's first 30 days, Free live streams need Build), and every live Lighter message is metered per message, the same as Hyperliquid live data. `stream.0xarchive.io` carries a subset of Hyperliquid live channels and no Lighter channels; a Lighter subscribe there returns an error pointing to `wss://api.0xarchive.io/ws`.

The `rh_lighter_*` channels send exactly the same message shapes as the matching `lighter_*` channels below, with Robinhood Chain symbols and USDG-quoted prices. Everything in this section applies to both deployments, including `--interval-ms` on the book channel and drop notices.

Symbols are the same as `oxa instruments --exchange lighter` (or `--exchange rh-lighter`). They are case-insensitive on subscribe and echoed uppercase. Messages use the same envelope as Hyperliquid live data. Example messages (the book is cut to one level per side here; the trade is one trade, two fills):

```json
{"type":"data","channel":"lighter_orderbook","coin":"BTC","symbol":"BTC","data":{"coin":"BTC","time":1790294171459,"levels":[[{"px":"84368.7","sz":"0.00020","n":1}],[{"px":"84368.8","sz":"0.05720","n":1}]]}}
{"type":"data","channel":"lighter_trades","coin":"BTC","symbol":"BTC","data":[{"coin":"BTC","side":"A","px":"84367.9","sz":"0.00003","time":1790294182211,"hash":"0000001dc8774b28000001a0d5d94943000000000000000000000000000000000000000000000000","tid":31944180930,"oid":562953419896990,"crossed":false,"dir":null,"fee":null,"fee_token":null,"closed_pnl":null,"start_position":"109.79011","users":["281474976623827"]},{"coin":"BTC","side":"B","px":"84367.9","sz":"0.00003","time":1790294182211,"hash":"0000001dc8774b28000001a0d5d94943000000000000000000000000000000000000000000000000","tid":31944180930,"oid":844421425107071,"crossed":true,"dir":null,"fee":null,"fee_token":null,"closed_pnl":null,"start_position":"0.03940","users":["713845"]}]}
{"type":"data","channel":"lighter_funding","coin":"BTC","symbol":"BTC","data":{"coin":"BTC","ctx":{"openInterest":"172706178.266310","funding":"0.000012","premium":"-0.000327","markPx":"84363.5","oraclePx":"84397.0","midPx":"84368.8","dayNtlVlm":"908611371.550746","dayBaseVlm":"10808.97087","prevDayPx":"84285.9","impactPxs":null}}}
```

- **`lighter_orderbook`**: every message is a full book of up to 20 levels per side, not a diff. `levels[0]` holds bids, best (highest) first, and `levels[1]` holds asks, best (lowest) first. `px` and `sz` are decimal strings exactly as Lighter publishes them, and `n` is always `1` because Lighter does not publish per-level order counts. `time` is Lighter's book update time in milliseconds. The server sends the newest book at most once per interval: once a second by default, or every `--interval-ms` (100 to 5000). Each book sent is one metered message. On subscribe, the current book is sent immediately when one is available; illiquid markets can go minutes without a change. A slow reader receives fewer books, never an older book in place of a newer one.
- **`lighter_trades`**: `data` is an array of fills with two fills per trade, one per side, sharing a `tid`. `side` is `A` (ask side) or `B` (bid side), `crossed: true` marks the taker leg, `users` holds the Lighter account index as a string, `oid` is that side's order id, `start_position` is that account's signed position before the trade, `hash` is the Lighter transaction hash, and `time` is in milliseconds. `fee`, `fee_token`, `closed_pnl`, and `dir` are always `null` in live messages because Lighter's live stream does not carry them. Count trades by distinct `tid`, not by array length, and compute volume from one leg per `tid`. Live trades are delivered as they happen and are preliminary. The finalized record, including fees, comes from `oxa trades history --exchange lighter --symbol BTC --start ... --end ...`, which returns reconciled trades only; without a range, `oxa trades history --exchange lighter --symbol BTC` returns the preliminary recent tier.
- **`lighter_open_interest`** and **`lighter_funding`** carry the same message, a `ctx` object of market stats, so one subscription is enough; subscribing to both delivers, and meters, every update twice. `openInterest` is Lighter's reported open interest, the same quantity `oxa oi current --exchange lighter --symbol BTC` returns. `funding` is Lighter's current funding rate as a fraction (Lighter publishes percent; the value is divided by 100), in the same units as `oxa funding current --exchange lighter --symbol BTC`, and `premium` is also a fraction. `markPx` is the mark price, `oraclePx` is Lighter's index price, `midPx` is the mid price, `dayNtlVlm` and `dayBaseVlm` are 24h quote and base volume, `prevDayPx` is derived from the last trade price and Lighter's 24h percent change, and `impactPxs` is always `null` (Lighter has no impact prices). Updates arrive as Lighter publishes them, about once per second per market, and the latest values are sent on subscribe when available.

If your connection falls behind `lighter_trades` or the stats channels, the server sends an error notice (for example `Dropped ~N live lighter_trades messages for BTC: your connection fell behind the Lighter stream, and those trades were not delivered.`) and keeps the subscription running. The CLI writes that notice to stderr as a warning line (`{"warning":"stream warning: Dropped ~N ...","type":"lag"}`, with the notice's `error_code` when it carries one) and keeps streaming; missed trades are not resent. If the lag persists, the server stops the subscription (`Stopped the lighter_trades stream for BTC: your connection is too slow to keep up. Re-subscribe to resume.`) and the CLI exits, as on any other server error.

WebSocket replay of all six Lighter mainnet channels, and of the five Robinhood Chain channels, delivers `historical_data` rows in the same shapes as the live messages above: a book in the live book shape, a trade as an array of one fill, and the `ctx` stats object. Start one with `oxa stream replay` (see [Replay](#replay)).

#### Full-depth books and HIP-4 channels

`orderbook_full` (Hyperliquid) and `hip3_orderbook_full` (HIP-3) stream the full-depth L2 book, every price level rather than the top levels. A subscription starts with one `l4_snapshot` message holding the whole aggregated book (`bids`, `asks`, `bid_count`, `ask_count`, `mid_price`, `spread`, `spread_bps`), followed by `l4_batch` messages whose `data` is an array of level changes. Both channels also replay in bulk (see [Replay](#replay)); REST full-depth history is `oxa l2 history` and `oxa l2 diffs`.

HIP-4 streams live on `hip4_trades`, `hip4_l4_diffs`, and `hip4_l4_orders`. `hip4_orderbook` and `hip4_open_interest` replay stored data but do not stream live, so `oxa stream subscribe` refuses them; read the current book and open interest with `oxa hip4 orderbook get` and `oxa hip4 oi current`. Pass HIP-4 coins as bare numerics (`82260`); the CLI sends them to the WebSocket API in its `#82260` form. `hip4_l4_diffs` starts with an L4 snapshot of the book.

#### Pending transactions (mempool)

`mempool` streams signed Hyperliquid transactions (orders, cancels, modifies, TWAPs, leverage changes, transfers, and every other action type) as our Hyperliquid node receives them from its peers, before they are included in a block. It covers every Hyperliquid product: perps, HIP-3, HIP-4, and spot.

- Live only: there is no replay, no history, and no REST route. Pending transactions are not stored, and `oxa stream replay mempool` is refused before connecting.
- Pending is not executed: a transaction seen here can still be rejected, expire, or never land.
- The same signed action can occasionally arrive twice; deduplicate on `signature` if needed.
- Served on `wss://stream.0xarchive.io/ws` only, with the same API key. The CLI connects there unless `--url` or `OXA_WS_URL` is set; pointing either at `wss://api.0xarchive.io/ws` exits with code 2 before connecting.
- Included with the Pro, Scale and Enterprise plans. On other plans the server answers `forbidden`, and the CLI exits with code 3. Each data message counts like any other WebSocket data message.

```bash
oxa stream subscribe mempool BTC          # actions that reference BTC
oxa stream subscribe mempool xyz:TSLA     # HIP-3
oxa stream subscribe mempool HYPE-USDC    # spot
oxa stream subscribe mempool "$COIN"      # HIP-4, bare numeric coin
oxa stream subscribe mempool              # every pending transaction our Hyperliquid node receives
```

Leave the symbol out for every pending transaction our Hyperliquid node receives. The unfiltered stream is several megabytes per second before compression, and unfiltered subscriptions share a server-wide capacity limit, which does not apply to symbol subscriptions: when that capacity is reached, the server answers `rate_limited` and the CLI exits with code 4; subscribe with a symbol, or try again later. A symbol subscription receives every action whose asset ids include that market, whole, so an order batch touching BTC and ETH reaches both BTC and ETH subscribers. An unknown symbol gets `invalid_symbol` (exit code 2).

Each mempool data message is written as one NDJSON line holding the signed actions of one batch our node received from a peer. `coin` and `symbol` are the subscription's symbol, or `null` on the unfiltered stream. Example message (one item, signature shortened):

```json
{"type":"data","channel":"mempool","coin":"BTC","symbol":"BTC","data":[{"received_at":"2026-10-08T01:57:23.548737209Z","received_at_ms":1791424643548,"symbols":["BTC"],"action":{"type":"order","orders":[{"a":0,"b":true,"p":"83276","s":"0.40011","r":false,"t":{"limit":{"tif":"Alo"}},"c":"0x7849acc2c6c2f6f0fe4bc80ef13d1504"}],"grouping":"na"},"nonce":1791424643400,"vault_address":null,"expires_after_ms":null,"signature":{"r":"0x5afc...","s":"0x57e2...","v":28}}]}
```

- **`received_at`**, **`received_at_ms`**: when our node received the transaction, as RFC 3339 UTC with nanosecond precision and as Unix milliseconds. Not a block time.
- **`symbols`**: the markets the action's asset ids reference, in canonical spelling and first-seen order, without repeats. Empty for actions with no market, such as transfers.
- **`action`**: the action exactly as signed, in Hyperliquid's exchange-action format: asset ids (`a`, `asset`), not symbols, and prices and sizes as strings. `action.type` names it (`order`, `cancel`, `modify`, `twapOrder`, `updateLeverage`, `usdSend`, and others); Hyperliquid adds types over time.
- **`nonce`**: the action's nonce. **`vault_address`**: the vault or subaccount it acts for, or `null`. **`expires_after_ms`**: the action's `expiresAfter` in Unix milliseconds, or `null`.
- **`signature`**: `{r, s, v}`. The signer can be recovered from it and `action`; the signer's address is not included.

#### Replay

`oxa stream replay <channel> <symbol> --start <time> --end <time>` replays stored data over one WebSocket connection through the SDK's replay client. Every server message (`replay_started`, the `historical_data` rows, `l4_snapshot` and `l4_batch` pages on the bulk channels, `gap_detected`, and `replay_completed`) is written to stdout as one JSON record per line, and the command exits with code 0 when the replay completes. A server error is written to stderr with its `error_code` and exits with the code for its class (see [Exit Codes](#exit-codes)). In pretty format, bulk pages are summarized (`l4_batch 5000 events`, `l4_snapshot block=... bids=... asks=...`) rather than printed.

```bash
oxa stream replay trades BTC --start $HOUR_AGO --end $(( HOUR_AGO + 600000 )) --speed 10
oxa stream replay hip3_candles xyz:SP500 --start $HOUR_AGO --end $(( HOUR_AGO + 600000 )) --interval 1m --speed 10
oxa stream replay l4_diffs BTC --start $HOUR_AGO --end $(( HOUR_AGO + 300000 ))
oxa stream replay spot_l4_orders HYPE-USDC --start $HOUR_AGO --end $(( HOUR_AGO + 300000 ))
oxa stream replay orderbook_full BTC --start $HOUR_AGO --end $(( HOUR_AGO + 300000 ))
oxa stream replay lighter_orderbook ETH --start $HOUR_AGO --end $(( HOUR_AGO + 600000 )) --speed 10
```

| Option | Required | Description |
|--------|----------|-------------|
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--speed` | No | Playback speed multiplier for timed channels (default 1, real time). Your plan sets the maximum. Bulk channels ignore it. |
| `--interval` | No | Candle channels only (`candles`, `hip3_candles`, `lighter_candles`, `rh_lighter_candles`): `1m` to `1w` |
| `--url` | No | Override the WebSocket URL (or set `OXA_WS_URL`) |
| `--format` | No | `json` (NDJSON, default) or `pretty` |

Replayable channels are the ones `oxa capabilities` lists with replay; the CLI reads them from the SDK's channel table, which mirrors `/v1/capabilities`. Timed channels keep their original timing, scaled by `--speed`: `orderbook`, `trades`, `candles`, `liquidations`, `open_interest`, `funding` (Hyperliquid); `hip3_orderbook`, `hip3_trades`, `hip3_candles`, `hip3_open_interest`, `hip3_funding`, `hip3_liquidations` (HIP-3); `hip4_orderbook`, `hip4_trades`, `hip4_open_interest` (HIP-4); the six `lighter_*` and five `rh_lighter_*` channels. Bulk channels replay as fast as they are read, with `--speed` ignored: every L4 channel on every venue (`l4_diffs`, `l4_orders`, `hip3_l4_diffs`, `hip3_l4_orders`, `hip4_l4_diffs`, `hip4_l4_orders`, `spot_l4_diffs`, `spot_l4_orders`) and the full-depth books (`orderbook_full`, `hip3_orderbook_full`). A bulk replay starts with an `l4_snapshot` from the nearest checkpoint at or before `--start` and sends `l4_batch` pages in block order until `--end`. The live-only channels (`ticker`, `all_tickers`, `spot_orderbook`, `spot_trades`, `mempool`) and the REST-only `spot_twap` are refused before a socket is opened, with a pointer to the REST commands that serve their history where there is one. On Free, replay covers the most recent rolling 30 days with a maximum 30-day span; from November 23, 2026, after an account's first 30 days, a Free replay must end before today's 00:00 UTC.

### `oxa bench` (measure Stream from your machine)

Measure 0xArchive Stream against Hyperliquid's own public WebSocket from your own machine. `oxa bench` opens both feeds side by side in one process, subscribes them to the same Hyperliquid perp coins, and matches every trade on coin and trade id. Both receipt times come from the same clock, so the head start needs no clock sync.

```bash
oxa bench                                   # BTC, ETH, SOL and HYPE for 120 s, readable summary
oxa bench --duration 600                    # 10 minutes
oxa bench --coins BTC,ETH --book            # add the L4 book check after the race
oxa bench --json > bench.json               # one JSON document with every figure
```

What it reports:

- **Matched trades** and how often **Stream arrived first**, with the head start at p10, p50, p90 and p99 (Hyperliquid's receipt time minus Stream's; positive means Stream was first).
- **Identical payloads**: matched trades whose price, size, trade time and transaction hash agree on both feeds.
- **Seen on one feed only**: trades the other feed did not deliver within 10 seconds. **Arrived late** counts those whose copy came later, within 2 minutes. A trade that goes missing while a feed is down, or in the first 15 seconds after it connects, is listed as not counted instead of being counted against that feed.
- **Block to arrival** on both feeds: receipt time minus Hyperliquid's trade time. This reads your machine's clock, so the summary shows the clock's error bound when chrony or systemd-timesyncd reports one.
- **Reconnects** and the share of the run each connection was open.

It also times Stream's L4 order book diffs from block to arrival (`--no-l4` skips this). `--book` then rebuilds Stream's L4 book from its snapshot and diffs, one coin at a time for `--book-seconds` (default 60), and compares it with Hyperliquid's own `l2Book`: price, total size and order count on each of the top 20 levels per side. A match shows the rebuilt book agrees with the venue at the level detail the venue publishes; Hyperliquid publishes no per-order book to compare individual orders with.

Connections and access:

- The race holds two Stream connections at once, one for trades and one for L4 diffs (one with `--no-l4`), and the book check then uses one. They count toward your plan's connection limit. Before the race starts, `oxa bench` checks that your account can open them; when the limit is already taken by other sessions, it exits with code 4 and names the limit.
- Your API key goes only to the Stream endpoint and is never printed. A refused key exits with code 3 before the race starts.
- Stream serves live data only. On Free, from November 23, 2026, after an account's first 30 days, live data needs Build: Stream refuses the connection and `oxa bench` exits with code 3 with the reason.
- Hyperliquid's feed is `wss://api.hyperliquid.xyz/ws` and Stream is `wss://stream.0xarchive.io/ws`. Override them with `--hl-url` and `--stream-url`.
- `oxa bench` needs Node.js 22 or newer for its built-in WebSocket client.

### `oxa webhooks ...`

Webhooks push events to a URL of yours instead of being polled: liquidations, fills and transfers on wallets you watch, oracle moves, settlements, export jobs finishing, and the rest of the catalog. Deliveries are signed, retried, and logged. Three objects make a working integration: an **endpoint** (your URL plus the signing secret deliveries are signed with), a **subscription** (one event type and configuration, delivered to one endpoint), and a **watched wallet** (an address in scope for address-scoped events such as `account.fill`).

```bash
# What can be subscribed to, and what the plan allows
oxa webhooks event-types --format pretty
oxa webhooks limits --format pretty

# Size a rule against real history before creating it (every plan, including Free)
oxa webhooks estimate --event-type market.liquidation \
  --config '{"venue":"hyperliquid","conditions":[{"metric":"notional_usd","op":">=","value":250000}]}' --lookback-days 7
oxa webhooks dry-run --event-type market.liquidation --config '{"venue":"hyperliquid"}' --lookback-s 86400

# Create an endpoint (the signing secret is shown once), subscribe, and send a test delivery
oxa webhooks endpoints create --url https://example.com/webhooks/0xarchive --description "trading desk"
oxa webhooks subscriptions create --endpoint <endpoint_id> --event-type market.liquidation \
  --filters '{"venue":"hyperliquid","conditions":[{"metric":"notional_usd","op":">=","value":250000}]}'
oxa webhooks endpoints test <endpoint_id>

# Watch a wallet for address-scoped events
oxa webhooks addresses add --address 0xYourWallet --label desk
oxa webhooks subscriptions create --endpoint <endpoint_id> --event-type account.fill --filters '{"min_notional_usd":25000}'

# Deliveries, repeat deliveries, pauses
oxa webhooks endpoints deliveries <endpoint_id> --limit 20
oxa webhooks redeliver <delivery_id>
oxa webhooks subscriptions resume-all
```

| Command | Description |
|---|---|
| `oxa webhooks event-types` | Every event type with the filters, parameters, metrics, and operators it accepts. This is the authority on what a configuration may say. |
| `oxa webhooks limits` | What the plan allows (endpoints, subscriptions, watched wallets, deliveries per day), what is in use, and how many subscriptions are paused. |
| `oxa webhooks endpoints list` | Your endpoints, oldest first. Secrets are never listed. |
| `oxa webhooks endpoints create --url <url> [--description <text>]` | Create an endpoint. The response carries its signing secret, shown only this once. |
| `oxa webhooks endpoints delete <endpoint_id>` | Delete an endpoint and every subscription that points at it. Asks for confirmation. |
| `oxa webhooks endpoints enable <endpoint_id>` | Put an endpoint back into service after it was switched off. Events missed while it was off are not replayed. |
| `oxa webhooks endpoints rotate-secret <endpoint_id>` | Issue a new signing secret, shown once. The previous one keeps verifying for 24 hours, and deliveries in that window carry both signatures. Asks for confirmation. |
| `oxa webhooks endpoints test <endpoint_id>` | Queue a signed `webhook.test` delivery. It counts against today's delivery budget. |
| `oxa webhooks endpoints deliveries <endpoint_id> [--limit <n>]` | The delivery log, newest first (1 to 200, default 50), with state, attempts, last status code, error, latency, and the payload as signed. |
| `oxa webhooks redeliver <delivery_id>` | Queue a past delivery again with the same event id. It counts against today's delivery budget. |
| `oxa webhooks subscriptions list` | Your subscriptions with their configuration and pause state. |
| `oxa webhooks subscriptions create --endpoint <id> --event-type <type> [--filters <json>]` | Create a subscription. The configuration is validated against the catalog; an unknown key or an out-of-range value is refused. |
| `oxa webhooks subscriptions update <subscription_id> [--filters <json>] [--enabled true\|false]` | Replace the configuration, switch the subscription on or off, or both. |
| `oxa webhooks subscriptions delete <subscription_id>` | Delete one subscription. Asks for confirmation. |
| `oxa webhooks subscriptions resume <subscription_id>` | Put a paused subscription back into service. The result carries the missed window (`gap.replayWindow`); nothing is buffered while paused. |
| `oxa webhooks subscriptions resume-all` | Resume every paused subscription in one call. |
| `oxa webhooks estimate --event-type <type> [--config <json>] [--lookback-days <n>]` | How often a rule would have fired over 1 to 30 days (default 7): a per-day series, the median and busiest day, and the daily rate at other thresholds. |
| `oxa webhooks dry-run --event-type <type> [--config <json>] [--lookback-s <n>] [--limit <n>]` | The occurrences a rule would have delivered over the last 60 to 86,400 seconds (default 3,600), newest first (1 to 200, default 100). |
| `oxa webhooks addresses list` | Your watched wallets and how many the plan allows. |
| `oxa webhooks addresses add --address <0x...> [--label <text>]` | Watch a wallet (label up to 64 characters). Adding one you already watch returns the existing entry. |
| `oxa webhooks addresses delete <address_id>` | Stop watching a wallet. Subscriptions that name it keep their stored filters. Asks for confirmation. |
| `oxa webhooks verify --signature <value> --secret <secret> [--body-file <path>]` | Verify a delivery's signature (see below). |

Configurations are wire-shaped JSON objects, passed to the API exactly as written: use `min_notional_usd`, `params.max_age_s`, and `conditions[].metric`, not camelCase spellings. Pass them inline (`--filters`, `--config`) or from a file (`--filters-file`, `--config-file`). The estimate and the dry run validate a configuration exactly as a create does, and share a budget of six calls a minute. Free has no webhook delivery (no endpoints, subscriptions, or watched wallets); the estimate and the dry run are available on every plan.

Deleting an endpoint, a subscription, or a watched wallet, and rotating a secret, ask for confirmation in an interactive terminal. Pass `--yes` to skip the prompt in scripts; without a terminal and without `--yes`, the command changes nothing and exits with code 2.

#### Verifying a delivery

`oxa webhooks verify` checks a delivery's `0xa-signature` header against the raw request body with the SDK's verifier, so you can confirm a receiver's secret and capture pipeline from a terminal. It needs no API key and never prints the secret.

```bash
# Body saved byte for byte from the request, header value copied from 0xa-signature
oxa webhooks verify --body-file delivery.json --signature 't=1758240000,v1=027f40e9...' --secret "$WEBHOOK_SECRET"

# Or pipe the body on stdin; during a rotation pass both secrets
cat delivery.json | oxa webhooks verify --signature "$SIG" --secret "$NEW_SECRET" --secret "$OLD_SECRET"

# A stored delivery is older than the replay window; skip that check deliberately
oxa webhooks verify --body-file delivery.json --signature "$SIG" --ignore-timestamp
```

| Option | Required | Description |
|--------|----------|-------------|
| `--signature` | Yes | The `0xa-signature` header value (`t=<seconds>,v1=<hex>`, with a second `v1` during a rotation). A pasted `0xa-signature:` prefix is ignored. |
| `--secret` | Yes, or `OXA_WEBHOOK_SECRET` | The endpoint's signing secret, the whole `whsec_...` string. Repeat it to accept either of two secrets. |
| `--body-file` | No | File holding the raw body; without it the body is read from stdin |
| `--tolerance` | No | Replay window in seconds around the signing time (default 300) |
| `--ignore-timestamp` | No | Skip the replay window, for a stored delivery or a test vector |
| `--format` | No | `json` (default) or `pretty` |

On success the command prints `{"valid": true, "eventId": ..., "eventType": ..., "signedAt": ..., "event": {...}}` and exits with code 0. A delivery that does not verify exits with code 2 and names the check that failed: `missing_signature_header`, `malformed_signature_header`, `timestamp_out_of_tolerance`, `no_matching_signature`, or `invalid_payload`. Verify the raw bytes: a body that was parsed and re-serialised, or saved with a trailing newline, does not match its signature.

### `oxa lighter l3 history` (also `oxa l3 history`)

Get historical Lighter L3 orderbook snapshots over a time range. Lighter only. Each snapshot holds up to 250 resting orders per side, so the command takes no `--depth`.

```bash
oxa lighter l3 history --symbol <symbol> --start <time> --end <time> [options]
```

| Option | Required | Description |
|--------|----------|-------------|
| `--symbol` | Yes | Trading symbol (e.g. BTC, ETH) |
| `--start` | Yes | Start time (ISO 8601 or Unix ms) |
| `--end` | Yes | End time (ISO 8601 or Unix ms) |
| `--account` | No | Only the orders owned by this Lighter account index |
| `--limit` | No | Maximum records to return |
| `--cursor` | No | Pagination cursor |
| `--out` | No | Write JSON output to file |
| `--format` | No | `json` (default) or `pretty` |

## API Key

Authenticated commands require an API key. You can provide it in two ways:

1. **Environment variable** (recommended): `export OXA_API_KEY="0xa_your_key"`
2. **Flag**: `--api-key 0xa_your_key`

The `--api-key` flag takes precedence over the environment variable.

Get a free API key at [0xarchive.io](https://0xarchive.io).

## Output Formats

- **`json`** (default): Machine-readable JSON on stdout. Ideal for piping to `jq` or consuming in scripts/agents.
- **`pretty`**: Human-readable colored output with tables.

Errors always go to stderr as one line of structured JSON, never stdout, in every output format. `code` is the exit code and `type` its class. A failure the API answered adds what the API sent: the stable `error_code`, the `request_id` to quote to support, the HTTP `status`, and, when the API names them, the refused `param` and its `valid_values`:

```json
{"error":"The symbol 'NOPE' does not exist. Please see /v1/hyperliquid/instruments for available symbols.","code":2,"type":"validation","error_code":"invalid_symbol","request_id":"7f3c2a9e-1b4d-4c8e-9a61-2d5e8f0b3c17","status":400,"param":"symbol"}
```

A request for a dataset the key's plan does not include (`forbidden`, exit code 3) also names the `datatype`, the `required_plans` and the `upgrade_url`:

```json
{"error":"Trade intent is included with the Build, Pro, Scale and Enterprise plans. Upgrade at https://0xarchive.io/pricing.","code":3,"type":"auth","error_code":"forbidden","request_id":"7f3d0700-d5dc-4d00-85e5-a02137e71a4c","status":403,"datatype":"trade_intent","required_plans":["build","pro","scale","enterprise"],"upgrade_url":"https://0xarchive.io/pricing"}
```

From November 23, 2026, a Free account past its first 30 days that asks for today's data gets the same kind of line, without a `datatype`; the message names the last day Free serves (see [Plans and Data Access](#plans-and-data-access)):

```json
{"error":"Free data runs through yesterday: the latest instant Free serves is 2026-11-22T23:59:59.999Z. Today's data and live streams need Build. Upgrade at https://0xarchive.io/pricing.","code":3,"type":"auth","error_code":"forbidden","request_id":"5b0e6c2a-8f41-4d7e-b3a9-0c6d2e1f4a58","status":403,"required_plans":["build","pro","scale","enterprise"],"upgrade_url":"https://0xarchive.io/pricing"}
```

Branch on `error_code`, not on the message text. WebSocket errors from `oxa stream` carry `error_code` the same way.

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `2` | Validation error: bad arguments or an unknown command, or a request the API refused as invalid |
| `3` | Authentication or access error: a missing or invalid key, or a plan limit |
| `4` | Network or API error: the API could not be reached, or it failed or asked to retry later |
| `5` | Internal error |

API failures exit by their `error_code`:

| Exit code | `error_code` |
|------|---------|
| `2` | `invalid_parameter`, `invalid_symbol`, `invalid_interval`, `invalid_cursor`, `invalid_time_range`, `range_before_coverage`, `unsupported_for_venue`, `route_not_found`, `not_found` |
| `3` | `unauthorized`, `forbidden`, `insufficient_scope`, `account_disabled`, `oauth_not_permitted`, `historical_range_exceeded`, `historical_depth_exceeded`, `insufficient_credits`, `api_key_limit_reached`, `wallet_requires_plan`, `wallet_account_required`, `wallet_free_signup_retired` |
| `4` | `rate_limited`, `conflict`, `upstream_unavailable`, `internal_error`, `slow_consumer`, and any other code |

A failure without an `error_code` exits with `3` for HTTP 401 and 403, and `4` otherwise.

## Pagination

Commands that return paginated data include `has_more` and `nextCursor` in the JSON response. While `has_more` is `true`, pass `nextCursor` back with `--cursor`, and the same time range and filters, to fetch the next page. On the last page `has_more` is `false` and `nextCursor` is `null`; that page can be empty when the page before it was exactly full. `--out` summaries report both, and pretty output prints the cursor to pass back. Cursors are opaque strings: pass them back unchanged.

```bash
# First page
oxa trades history --exchange hyperliquid --symbol BTC \
  --start $DAY_AGO --end $NOW --limit 100

# Next page (use nextCursor from previous response)
oxa trades history --exchange hyperliquid --symbol BTC \
  --start $DAY_AGO --end $NOW --limit 100 \
  --cursor "eyJ0IjoxNzA..."

# Every page into one NDJSON file, until has_more is false
args=(trades history --exchange hyperliquid --symbol BTC --start $(( NOW - 600000 )) --end $NOW --limit 1000)
page=$(oxa "${args[@]}")
echo "$page" | jq -c '.data[]' > trades.ndjson
while [ "$(echo "$page" | jq -r .has_more)" = "true" ]; do
  page=$(oxa "${args[@]}" --cursor "$(echo "$page" | jq -r .nextCursor)")
  echo "$page" | jq -c '.data[]' >> trades.ndjson
done
```

## For AI Agents

The CLI is designed for Claude Code, ChatGPT Codex, CI, cron, notebook setup, and other coding-agent pipelines. For richer typed context inside the agent, pair the CLI with the [0xArchive skill](https://github.com/0xArchiveIO/0xarchive-quant), which installs into `.claude/skills/0xarchive` (Claude Code) or `.agents/skills/0xarchive` (ChatGPT Codex). If you manage skills through OpenClaw, `openclaw install 0xarchive` is the optional helper. With the skill loaded, an agent can run `oxa auth test` to verify access and then issue any market-data command below:

```bash
# Verify API access
oxa auth test 2>/dev/null && echo "ready"

# Get multi-signal snapshot
oxa summary get --exchange hyperliquid --symbol BTC | jq '{price: .markPrice, funding: .fundingRate, oi: .openInterest}'

# Scan all coins
oxa instruments list --exchange hyperliquid | jq '.[].name'

# Fetch candles for backtesting
oxa candles history --exchange hyperliquid --symbol ETH \
  --start $WEEK_AGO --end $NOW \
  --interval 4h --out candles.json

# Check funding across exchanges
oxa funding current --exchange hyperliquid --symbol BTC
oxa funding current --exchange lighter --symbol BTC

# Gate on data freshness before acting
oxa freshness get --exchange hyperliquid --symbol BTC | jq '.orderbook.lagMs < 5000'

# Branch on the stable error code of a failure
oxa trades history --exchange hyperliquid --symbol NOPE --start $HOUR_AGO --end $NOW \
  2> error.json || jq -r '.error_code' error.json

# Get L4 order-level book reconstruction
oxa l4 get --exchange hyperliquid --symbol BTC --format pretty

# Stream L4 diffs for microstructure analysis
oxa l4 diffs --exchange hyperliquid --symbol BTC \
  --start $HOUR_AGO --end $(( HOUR_AGO + 300000 )) --out l4_diffs.json

# Query order flow aggregation
oxa orders flow --exchange hyperliquid --symbol ETH \
  --start $DAY_AGO --end $NOW --interval 1h

# Get L2 full-depth orderbook
oxa l2 get --exchange hyperliquid --symbol BTC --format pretty

# Get Lighter L3 orderbook snapshot
oxa lighter l3 get --symbol BTC --format pretty

# Stream live liquidations (NDJSON to stdout) for 60s, then exit
oxa stream liquidations BTC --duration-ms 60000

# Stream live Lighter trades for 60s, then count distinct trades (two fills per trade)
oxa stream trades BTC --exchange lighter --duration-ms 60000 \
  | jq -s '[.[].data[].tid] | unique | length'

# Lighter on Robinhood Chain: tokenized-stock book and funding
oxa orderbook get --exchange rh-lighter --symbol AAPL-USDG
oxa funding current --exchange rh-lighter --symbol BTC

# Positions: a wallet's open positions, and the largest BTC longs right now
oxa positions get --exchange hyperliquid --address 0xYourWallet | jq '.data.positions[] | {symbol, size, unrealizedPnl}'
oxa positions market --exchange hyperliquid --symbol BTC --side long --limit 10

# Lighter: find a wallet's account indices, then read one account's positions
oxa lighter accounts by-l1 --l1-address 0xYourL1Address | jq '.data.accounts[].accountIndex'
oxa positions get --exchange lighter --account 42

# HIP-4 outcome markets (bare numeric side coins; COIN is set in First Request)
oxa hip4 outcomes list --settled false
oxa hip4 orderbook get "$COIN" --depth 10
oxa hip4 trades "$COIN" --recent --limit 50

# Breadth, CVD, and liquidation levels for a quick market read
oxa breadth current --exchange hyperliquid | jq '.valuePct'
oxa cvd history --exchange hyperliquid --symbol BTC --interval 1h --limit 24 | jq '[.data[].delta] | add'
oxa liquidations levels --exchange hyperliquid --symbol BTC --range-pct 5 | jq '{totalLong, totalShort}'

# Build plan and above: who traded, money in and out, trend breadth, and positioning
oxa trade-intent history --exchange hyperliquid --symbol BTC --start $DAY_AGO --end $NOW \
  | jq '.data[] | {timestamp, newLongs: .openLong, newShorts: .openShort, stoppedLongs: .stopLong}'
oxa usdc-flows volume --start $DAY_AGO --end $NOW --interval 1d | jq '.data[].netUsd'
oxa breadth above-ma current --exchange hyperliquid --n 200 | jq '{valuePct, eligible: .counts.eligible}'
oxa positioning current --exchange hyperliquid --window 4h \
  | jq '[.data[] | select(.oiStart != null and .oiEnd != null) | {symbol, oiChange: (.oiEnd - .oiStart)}] | sort_by(.oiChange) | .[-5:]'

# Replay ten minutes of trades as NDJSON
oxa stream replay trades BTC --start $HOUR_AGO --end $(( HOUR_AGO + 600000 )) --speed 10 \
  | jq -c 'select(.type == "historical_data") | .data'

# Hyperliquid Spot (dashed canonical symbols)
oxa spot pairs | jq '.[].symbol' | head
oxa spot pairs get HYPE-USDC | jq '{symbol, baseTokenName, quoteTokenName}'
oxa spot orderbook HYPE-USDC --depth 5
oxa spot trades HYPE-USDC --start $HOUR_AGO --end $NOW --out hype_trades.json
```

## Data Catalog

For large-scale data exports (route-specific order books, fill-level trade history, and other retained datasets), use the [Data Catalog](https://www.0xarchive.io/data). It lets you choose markets, datasets, and date ranges, see a live quote, and export zstd-compressed Parquet. The CLI is best for point queries and moderate datasets; the Data Catalog is the file-export path.

## Links

- [API Docs](https://docs.0xarchive.io)
- [Python SDK](https://pypi.org/project/oxarchive/)
- [TypeScript SDK](https://npmjs.com/package/@0xarchive/sdk)
- [Rust SDK](https://crates.io/crates/oxarchive)
- [MCP Server](https://docs.0xarchive.io/mcp-server)
- [0xArchive agent skills](https://github.com/0xArchiveIO/0xarchive-quant)
- [Examples](https://github.com/0xArchiveIO/examples)

## License

MIT
