# Changelog

## Unreleased

- A missing key now prints how to continue: use your existing key or get a free key without a card, with signup and docs links. When the API reports `missing_credentials`, error output includes `reason`, `signup_url` and `docs_url`.

## 1.20.0 - 2026-12-21

### Added

- `oxa check-trades <file>`: checks a local CSV or Parquet file for duplicate trades and side flips, with no API key, no upload and no change to the file. `--format pretty` (the default) or `json`, where volumes are decimal strings. A FAIL report exits with code 2, and so does invalid input, with an error on stderr. PASS means no duplicates or flips were found, not that the file is complete.
- `oxa sample [hyperliquid|lighter] [candles|trades]`: reads the first row of the public Hugging Face sample dataset without an API key (a Hyperliquid one-minute candle by default), then prints CLI, Python and REST queries for yesterday's data on the same market. It runs none of them and sends no key to Hugging Face. The printed Python needs `oxarchive` 1.24.0 or later and says so on its first line.
- `0xarchive` is installed as a second name for the `oxa` command.

## 1.19.0 - 2026-12-19

### Added

- `oxa sec documents list <accession>`: every document of a filing by sequence, with its type, file name, description, whether its text is held (`textAvailable`; `textOmitted` says why not: `attachment`, `xbrl`, `data` or `empty`), its length in characters and SEC's own copy. A filing whose text is not held yet is an empty list with `meta.notice`, kept in JSON output. Filing text is being loaded from SEC's daily feed archive (1995-09-15 onward), and coverage grows daily until complete: the oldest day held is `availableFrom` in `oxa capabilities --datatype sec_documents`.
- `oxa sec documents get <accession> <seq>`: a document's text with the markup taken out, or as filed with `--as original`, up to `--limit` characters a page (1,000 to 1,000,000, default 1,000,000), paged with `--cursor`. `--all` reads every page and writes the text itself to stdout, or to `--out` with a JSON summary. The text's form is `--as`, not `--format`, which keeps choosing the output (`json` or `pretty`).
- Document sequence numbers, `--as`, `--limit` and `--all` with `--cursor` exit with code 2 before any request.

### Changed

- Requires `@0xarchive/sdk` 1.23.0 or newer, the release with `client.sec.filings.documents` and `document`.

## 1.18.0 - 2026-12-19

### Added

- `oxa sec`: SEC EDGAR filings and financial facts. Source: SEC EDGAR. Build, Pro, Scale and Enterprise plans, 1 credit per call.
  - `oxa sec filings list --cik|--ticker|--market --form --items --start --end --limit --cursor`: filings newest first by acceptance time, one per filing with all its filers, its 8-K items and the sec.gov links, with `acceptedAt` (UTC, to the second; most filings accepted before 2002-04-29 carry SEC's placeholder, midnight Eastern) and `observedAt` (when 0xArchive first held the filing; null for filings loaded from SEC's archive, where that time was not recorded, and shown as not recorded in pretty output).
  - `oxa sec filings get <accession>`: one filing.
  - `oxa sec facts history --cik|--ticker --concept --unit --start --end --as-of`: one reported XBRL value per period, as known at `--as-of`: the first-reported value before a later filing restates or revises it, the new value after, with `firstValue`, `firstAccession` and `reports`. JSON output keeps `meta.asOf`.
  - `oxa sec companies list [query]` (or `--q`): companies by CIK, ticker or name with their Hyperliquid markets; without a query, the companies that have one.
- `oxa hip3 filings list --symbol --form --items --start --end --limit --cursor`: filings of companies with a HIP-3 market from 2026-02-16 16:57 UTC, each market with what the perp did after: the mid at acceptance and at `5m`, `1h`, `24h` and the next 09:30 ET open (`nextOpen`), with `movePct`; null, never 0, where the book had no mid within 15 minutes. JSON output keeps `meta.coverageFrom` and `meta.notice`.
- One company flag at a time, CIKs, Form 8-K item codes, accession numbers, `--form`/`--items` (up to 20 values) and page sizes exit with code 2 before any request.

### Changed

- Requires `@0xarchive/sdk` 1.22.0 or newer, the release with `client.sec` and `client.hyperliquid.hip3.filings`.

## 1.17.0 - 2026-12-19

Sports odds are available through the API, so `oxa sports`, removed in 1.16.0, is back with the commands of 1.15.0.

### Added

- `oxa sports`: sports odds, main game lines (moneyline, spread and total) on HIP-4, Kalshi, Polymarket and Polymarket US, matched across venues into one canonical event per game. Every plan, Free included, within Free's monthly credits and 30 days of history.
  - `oxa sports leagues` and `oxa sports venues`: the leagues and venues served, each venue with its kind, price format, clock, fee schedule and first served instant (`availableFrom`).
  - `oxa sports coverage --venues <slugs> --start <time> --end <time>`: each venue's coverage gaps in a window (`not_collected` or `incomplete`).
  - `oxa sports events --league <league> --status <status> --venue <venue>`: canonical events by scheduled start with the venue listings matched to each, paged with `--cursor`, `--limit` up to 1,000.
  - `oxa sports event <event_id>`: one event with each venue's listing and the current main line of every market on every venue.
  - `oxa sports odds <event_id>`: each venue's prices now, or at `--timestamp`, with the implied probability, decimal and American odds, the best bid and the fee-inclusive price. Filters: `--market`, `--venues`, `--lines main|all`, `--outcomes canonical|all`.
  - `oxa sports history <event_id>`: every recorded price change over a window, paged with `--cursor`, `--limit` up to 5,000. HIP-4 and Polymarket prices are recorded on every venue update; Kalshi and Polymarket US are polled, about every minute near game time and otherwise every 10 minutes, so their history holds the prices seen at each poll.
  - `leagues`, `venues`, `coverage`, `events`, `event` and `odds` use 1 credit per call; `history` uses 1 credit per 1,000 rows, with a minimum of 1 per call.
  - JSON output keeps `meta.eventId`, `meta.asOf`, `meta.notice` and `meta.coverageFrom` when the API sets them. To page, pass `nextCursor` as `--cursor` with the same filters; `--start` and `--end` can be left out, because the cursor carries the window, and a different window sent with a cursor is refused with `invalid_cursor`. Values the routes enumerate and page sizes exit with code 2 before any request.

### Changed

- Requires `@0xarchive/sdk` 1.21.0 or newer, the release that brings back `client.sports` (1.20.x does not have it).
- The package still ships without a source map.

## 1.16.0 - 2026-12-10

Sports odds are not available yet, so `oxa sports`, added in 1.15.0, is removed.

### Removed

- `oxa sports` and its subcommands: `leagues`, `venues`, `coverage`, `events`, `event`, `odds` and `history`. The API does not serve the sports routes, so these commands could only exit with an error. `oxa sports` is now an unknown command.

### Changed

- Requires `@0xarchive/sdk` 1.15.0 or newer again, as in 1.14.0, since nothing in the CLI needs `client.sports`.
- The package no longer includes a source map (`dist/cli.js.map`). The bundled CLI is not minified, so stack traces stay readable.

## 1.15.0 - 2026-12-07

### Added

- `oxa sports`: sports odds, main game lines (moneyline, spread and total) matched across venues, one canonical event per game. Every plan, Free included, within Free's monthly credits and 30 days of history.
  - `oxa sports leagues` and `oxa sports venues`: the leagues and venues served, each venue with its kind, price format, clock, fee schedule and first served instant (`availableFrom`).
  - `oxa sports coverage --venues <slugs> --start <time> --end <time>`: each venue's coverage gaps in a window (`not_collected` or `incomplete`).
  - `oxa sports events --league <league> --status <status> --venue <venue>`: canonical events by scheduled start with the venue listings matched to each, paged with `--cursor`, `--limit` up to 1,000.
  - `oxa sports event <event_id>`: one event with each venue's listing and the current main line of every market on every venue.
  - `oxa sports odds <event_id>`: each venue's prices now, or at `--timestamp`, with the implied probability, decimal and American odds, the best bid and the fee-inclusive price. Filters: `--market`, `--venues`, `--lines main|all`, `--outcomes canonical|all`.
  - `oxa sports history <event_id>`: every price change over a window, paged with `--cursor`, `--limit` up to 5,000.
  - `leagues`, `venues`, `coverage`, `events`, `event` and `odds` use 1 credit per call; `history` uses 1 credit per 1,000 rows, with a minimum of 1 per call.
  - JSON output keeps `meta.eventId`, `meta.asOf`, `meta.notice` and `meta.coverageFrom` when the API sets them. To page, pass `nextCursor` as `--cursor` with the same filters; `--start` and `--end` can be left out, because the cursor carries the window, and a different window sent with a cursor is refused with `invalid_cursor`. Values the routes enumerate and page sizes exit with code 2 before any request.

### Changed

- Requires `@0xarchive/sdk` 1.19.0 or newer, the release with `client.sports`.

## 1.14.0 - 2026-12-04

### Changed

- `oxa symbols list --exchange` asks the API for the requested venue families only, instead of downloading the whole symbol list and filtering it locally. The CLI still applies the same filter to the response, so the output is unchanged. With `@0xarchive/sdk` older than 1.18.0, or an API that does not filter yet, the whole list is downloaded as before.
- `--exchange` on `oxa symbols list` accepts several venue families, comma-separated (`--exchange hip3,spot`). Each value must be `hyperliquid`, `hip3`, `hip4`, `spot`, `lighter`, or `rh-lighter`; any other value exits with code 2 before any request. Repeated values count once. With several venues, the `--out` summary's `exchange` lists them comma-separated.

## 1.13.0 - 2026-11-30

### Added

- A `forbidden` error line for today's data on Free names the `reason` (`today_needs_build`) and `data_ends_on`, the last day Free serves (`YYYY-MM-DD`, UTC), beside the `required_plans` and the `upgrade_url`. From November 23, 2026, after an account's first 30 days, Free data runs through yesterday (UTC), and a request that reaches into today is refused this way before it is charged.
- `oxa positions funding-payments --exchange hyperliquid|hip3 --address <wallet> --start <time> --end <time>`: the funding one wallet paid or received, one row per position per hourly settlement, with the position size, the funding rate, and `fundingAmount` (positive when received, negative when paid). At most 31 days per request; follow `nextCursor` with `--cursor` and unchanged flags. Filters: `--symbol` (HIP-3: `dex:COIN`) and `--dex` (HIP-3); `--limit` defaults to 500, up to 5,000. Served from 2025-09-27 10:00 UTC on Hyperliquid and from 2025-10-13 13:00 UTC on HIP-3. Billed at one credit per 1,000 rows, with a minimum of one credit per request. `--exchange lighter` and `rh-lighter` exit with code 2 before any request: Lighter has no wallet funding payments.
- `oxa bench`: measure 0xArchive Stream against Hyperliquid's own public WebSocket from your own machine. It races the two feeds for the same trades, matches every trade on coin and trade id, and reports how often Stream arrived first and by how much (p10 to p99), whether both copies carry the same price, size, time and hash, trades only one feed delivered within 10 seconds and copies that arrived later, reconnects and the share of the run each connection was open, and block-to-arrival times on both feeds with this machine's clock error bound when chrony or systemd-timesyncd reports one. It also times Stream's L4 order book diffs from block to arrival (`--no-l4` skips it), and `--book` rebuilds Stream's L4 book from its snapshot and diffs and compares it with Hyperliquid's own top 20 price levels. `--coins` (Hyperliquid perps, default `BTC,ETH,SOL,HYPE`), `--duration` (10 to 3600 seconds, default 120), `--format pretty` (default) or `--json`. The race holds two Stream connections at once (one with `--no-l4`); before it starts, `oxa bench` checks that the account can open them and exits with code 4 when the connection limit is taken, and with code 3 when Stream refuses the key or the plan. The key goes only to the Stream endpoint and is never printed. Needs Node.js 22 or newer for its built-in WebSocket client.
- `oxa factors momentum get|current|returns --lookback 7d|14d`: the momentum factor on Hyperliquid perps, included with the Build, Pro, Scale and Enterprise plans. `get` (as of `--at`, default now) and `current` (the newest reading) list every eligible perp at the close of an hour, strongest first, with its lookback return, 30-day hourly volatility, `score` (return over volatility), `pctRank`, `quintile`, and whether it is in the top-25 and top-50 universes. `returns` is the long-short factor's return per `--interval` bucket (`1d`, the default, or `1h`), oldest first, on the top 25 or top 50 perps by 30-day dollar volume (`--universe top25|top50`): long the top fifth by score, short the bottom fifth, inverse-volatility weighted, rebalanced every 168 hours, gross of fees and funding. `--holdings` adds each bucket's holdings and weights. `--start` defaults to 30 days before `--end`; `--limit` defaults to 100, up to 1,000; follow `nextCursor` with `--cursor` and unchanged flags. `--lookback` is required and takes `7d` or `14d`. Served from 2025-05-24 01:00 UTC; a window that ends before then returns no rows with `meta.coverageFrom` and `meta.notice`. Hyperliquid only: `--exchange` defaults to `hyperliquid`, and any other venue exits with code 2 before any request.

### Changed

- The package's homepage link points at https://0xarchive.io/github-cli directly instead of going through www.0xarchive.io.

### Fixed

- A plan refusal (`forbidden`) from the HIP-4 commands, `oxa spot candles` and `oxa positions funding-payments` names the `required_plans` and the `upgrade_url` (and, for today's data on Free, the `reason` and `data_ends_on`) on the stderr JSON line, as every other command does.
- The example ranges in usage messages (for example after `oxa trades history --exchange hyperliquid` without a range) end at 23:59:59 UTC yesterday instead of 00:00 UTC today, so they stay inside Free's data, which from November 23, 2026 runs through yesterday after an account's first 30 days.

## 1.12.1 - 2026-11-14

### Changed

- Requires `@0xarchive/sdk` 1.15.0 or newer. With 1.15.0 a time the API does not know (a market summary's `timestamp`, trigger levels' `asOf`, a current order book's `timestamp`, an L4 snapshot's `timestamp`) reads as missing instead of failing to parse. Output is unchanged: the pretty view leaves a missing time out, and `--format json` passes it through as `null`.

## 1.12.0 - 2026-11-05

### Added

- Four datasets included with the Build, Pro, Scale and Enterprise plans, on Hyperliquid (`--exchange hyperliquid`) and, except USDC flows, HIP-3 (`--exchange hip3`):
  - `oxa trade-intent history --symbol <symbol>` (or `oxa trade-intent history <symbol>`): why a market traded, per bucket. USD volume of new longs and shorts, profit taken, stopped out (closes at a loss, liquidations, auto-deleveraging) and flips through zero, both sides of every trade, with market makers' legs apart in `mmUsd`, and the market's trailing-72h winners and losers as aggregates (no wallet is named). `--interval` from `1s` to `1d` (default `1h`), `--limit` up to 2,000. Hourly intervals from 2025-05-25 15:00 UTC on Hyperliquid and from 2025-10-13 12:00 UTC on HIP-3, minute intervals from 2026-07-14 00:00 UTC, second intervals for the last 3 days. JSON output keeps `meta.builtThrough`, `meta.preliminaryRowCount`, `meta.coverageFrom` and `meta.notice` when the API sets them.
  - `oxa usdc-flows history` and `oxa usdc-flows volume`: USDC entering and leaving HyperCore through the Arbitrum bridge (`deposit`, `withdraw`) and HyperEVM (`evm_in`, `evm_out`), Hyperliquid only, from 2025-09-27 09:33 UTC. `history` lists every flow event with the HyperCore account and the event `id` to dedupe on, filtered by `--kind` and `--min-usd`; `volume` totals every flow per `--interval` with `netUsd`. `--exchange` defaults to `hyperliquid`.
  - `oxa breadth above-ma current --n <5|20|50|200>` and `oxa breadth above-ma history --n ...`: the share of perps above their n-day moving average, with the quartiles of how far above or below. Each length starts on its own date: on Hyperliquid n = 5 from 2025-03-27, 20 from 2025-04-11, 50 from 2025-05-11 and 200 from 2025-10-08; on HIP-3 n = 5 from 2025-12-27, 20 from 2026-01-11, 50 from 2026-02-10 and 200 from 2026-07-10. `oxa breadth current` and `oxa breadth history` are unchanged (breadth above the UTC-session VWAP).
  - `oxa positioning current --window <1h|4h|24h>`: every listed perp over the current trailing window, with its open interest at the start and end, taker buy and sell notional, liquidations, and typical move over windows of that length. Unpaged; `meta.asOf` is the 5-minute close the window ends at. Only the current window is served.
- A `forbidden` error for a dataset the plan does not include names the `datatype`, the `required_plans` and the `upgrade_url` on the stderr JSON line, and exits with code 3 as before.

### Changed

- Requires `@0xarchive/sdk` 1.14.0 or newer, the release with these four datasets.

## 1.11.0 - 2026-10-08

### Added

- `oxa stream subscribe mempool [symbol]`: pending Hyperliquid transactions (orders, cancels, modifies, TWAPs, leverage changes, transfers, and every other action type) as our Hyperliquid node receives them from its peers, before they are included in a block, on every Hyperliquid product (perps, HIP-3, HIP-4, and spot). Leave the symbol out for every pending transaction our Hyperliquid node receives, or pass one (`BTC`, `xyz:TSLA`, `HYPE-USDC`, or a bare numeric HIP-4 coin) for only the actions that reference that market. Each mempool data message is written as one NDJSON line holding the signed actions of one batch our node received. A pending transaction can still be rejected, expire, or never land. The channel is live only, and `oxa stream replay mempool` is refused before connecting because pending transactions are not stored. It is included with the Pro, Scale and Enterprise plans; on other plans the server answers `forbidden` and the CLI exits with code 3. When the unfiltered stream is at capacity the server answers `rate_limited` (exit code 4); subscribe with a symbol instead.
- `oxa capabilities --format pretty` prints a row's WebSocket endpoint and plans when the row sets them, as the `mempool` row does. JSON output includes them as `wsEndpoint` and `plans`.

### Changed

- `oxa stream subscribe <channel> [symbol]`: `mempool` takes an optional symbol, `all_tickers` takes none, and every other channel needs one; the CLI says so before connecting. The server sends `all_tickers` data only to a subscription without a symbol, so a symbol given for it is now refused instead of opening a stream that receives nothing.
- A channel served on one WebSocket endpoint only connects there by default: `mempool` connects to `wss://stream.0xarchive.io/ws`. The CLI reads the endpoint from the SDK's channel table. `--url` and `OXA_WS_URL` still take precedence; pointing them at `wss://api.0xarchive.io/ws` for `mempool` exits with code 2 before connecting. Every other channel keeps `wss://api.0xarchive.io/ws` as its default.
- Requires `@0xarchive/sdk` 1.13.0 or newer, the release with the `mempool` channel and the endpoint and plans in its channel table.

## 1.10.0 - 2026-10-05

This release adopts the 0xArchive API contract `2026-10-01`. Every request selects that API version (the `0xArchive-Version: 2026-10-01` header on REST, `version=2026-10-01` on WebSocket connections), and the CLI reads the response shapes of that version. The changes this brings are listed under Added and Changed.

### Added

- `oxa capabilities [--exchange <venue>] [--datatype <datatype>]`: what each venue serves, one row per venue and datatype, with the REST routes, the WebSocket channels and whether they stream live and replay, the first served instant (`availableFrom`), cadence, page limit, accepted intervals, and notes. JSON by default; `--format pretty` prints a table, or every field of a single row. The route is public, so no API key is needed. An unknown `--datatype` exits with code 2 and names the datatypes the venue serves.
- Error codes on every failure. When the API answers a request with an error, the stderr JSON line adds the stable `error_code`, the `request_id`, the HTTP `status`, and the refused `param` and its `valid_values` when the API names them, in every output format. WebSocket errors from `oxa stream` and `oxa stream replay` carry the message's `error_code` too, and so does a Lighter drop-notice warning.
- `has_more` on every paged JSON response, next to `nextCursor`: `true` while another page follows, `false` on the last page (which can be empty when the page before it was exactly full). `--out` summaries report it as before, and pretty output prints the cursor to pass back with `--cursor`.
- `--side buy|sell` on trade history: `oxa trades history` (every venue, ranged and recent), `oxa hip4 trades`, and `oxa spot trades`. The API applies the filter, so a full page holds `--limit` matching trades and the cursor pages the filtered tape.
- `--triggered true|false` on `oxa orders history` (Hyperliquid, HIP-3, and HIP-4) and `oxa hip4 orders history`: `true` keeps only trigger events and `false` leaves them out.
- `--exchange spot` on the shared datatypes Hyperliquid Spot serves: `oxa orderbook get` and `oxa orderbook history` (Spot order book history is new), `oxa trades history` (a range, or the most recent trades without one), `oxa candles history`, `oxa l4 get`, `oxa l4 diffs`, `oxa l4 history`, `oxa orders history` (time range and cursor only), `oxa freshness get`, and `oxa instruments list` (the Spot pairs). The other shared commands refuse `--exchange spot` before any request.
- One command grammar: a datatype that more than one venue serves is `oxa <datatype> <verb> --exchange <venue>`, and a datatype that only one venue serves sits under the venue. New forms: `oxa trades history`, `oxa candles history`, `oxa cvd history --symbol <symbol>`, `oxa instruments list`, `oxa symbols list`, `oxa summary get`, `oxa prices history`, `oxa freshness get`, `oxa lighter l3 get` and `oxa lighter l3 history`, `oxa lighter accounts by-l1`, `oxa spot pairs list` and `oxa spot pairs get <symbol>`, and `oxa spot twap history <symbol>`. The earlier forms (`oxa trades fetch`, `oxa candles`, `oxa cvd <symbol>`, `oxa instruments`, `oxa symbols`, `oxa summary`, `oxa prices`, `oxa freshness`, `oxa l3 ...`, `oxa accounts by-l1`, `oxa spot pair <symbol>`, and `oxa spot twap <symbol>`) keep working and run the same commands.
- WebSocket replay of every L4 channel on HIP-3, HIP-4, and Spot (`hip3_l4_diffs`, `hip3_l4_orders`, `hip4_l4_diffs`, `hip4_l4_orders`, `spot_l4_diffs`, `spot_l4_orders`) and of the full-depth books (`orderbook_full`, `hip3_orderbook_full`) with `oxa stream replay`. Like Hyperliquid L4 replay, these are bulk replays: an `l4_snapshot` anchored at the nearest checkpoint at or before `--start`, then `l4_batch` pages in block order until `--end`, with `--speed` ignored. Pretty output summarizes each page (`l4_batch 5000 events`) instead of printing it.
- `oxa stream trades <symbol> --exchange hip4` (`hip4_trades`).
- Lighter on Robinhood Chain, the second Lighter deployment, as `--exchange rh-lighter` on every shared market-data command that Lighter mainnet supports: instruments, order book and order book history, trades (canonical range and preliminary recent tier), candles, funding, open interest, liquidations, prices, summary, freshness, and `auth test`. It is USDG-quoted; perps are uppercase (`BTC`) and spot markets are dashed (`AAPL-USDG`), and `oxa instruments list --exchange rh-lighter` lists the current markets. Trades and liquidations are served from 2026-06-26 20:10:26 UTC, the venue's first trade; order book, open interest, and funding from 2026-08-22 18:43 UTC; candles from 2026-06-26 20:10 UTC. It has no L3.
- Live Robinhood Chain streams: `oxa stream orderbook <symbol> --exchange rh-lighter` and `oxa stream trades <symbol> --exchange rh-lighter`, and `oxa stream subscribe` accepts `rh_lighter_orderbook`, `rh_lighter_trades`, `rh_lighter_open_interest`, and `rh_lighter_funding`. Messages have the same shapes as the `lighter_*` live channels, `--interval-ms` (100 to 5000) works on `rh_lighter_orderbook`, and drop notices on `rh_lighter_*` channels are warnings, as on Lighter mainnet. They are served on `wss://api.0xarchive.io/ws`, the CLI default. `rh_lighter_candles` is replay-only and is rejected before a socket opens.
- Account positions, `oxa positions ...`, on `hyperliquid`, `hip3`, `lighter`, and `rh-lighter`: `get` (latest snapshot, or as of `--timestamp`), `history` (hourly snapshots), `changes` (the change log), `market` (every open position in one market, with `--side`, `--min-value`, and `--include-system` on Lighter), `summary` (long/short positioning now or hourly), and `all` (every open position at one hour). Hyperliquid and HIP-3 add `account` and `account-history`. Hyperliquid and HIP-3 are keyed by `--address`; Lighter by `--account <index>`. JSON output includes the response `meta` (as-of time, snapshot, source, quality, staleness, and finalization fields).
- `oxa lighter accounts by-l1 --l1-address 0x...` (also `oxa accounts by-l1`) lists the Lighter mainnet account indices owned by an L1 address.
- `--cursor` on `oxa orders flow` and `oxa hip4 orders flow`. Order flow is paged: a page holds the oldest `--limit` buckets of the window, and `nextCursor` is set while more may follow. Run the command again with `--cursor <nextCursor>` and the same `--start`, `--end`, and `--interval` until it is `null`. The JSON output and the `--out` summary report `has_more` and `nextCursor`, as `oxa orders history` does.
- `oxa breadth current` and `oxa breadth history` (`--exchange hyperliquid` or `hip3`): the share of eligible instruments above their current UTC-session VWAP, with the counts behind it. `valuePct` stays `null` when no instrument is eligible, in JSON and in pretty output. History begins 2026-08-24 on Hyperliquid and 2026-08-28 on HIP-3; `--interval` keeps the last snapshot in each bucket.
- `oxa cvd <symbol>` (`--exchange hyperliquid` or `hip3`): cumulative volume delta, taker buy and sell notional per bucket (`1m` to `1w`, default `1h`) with the delta and a running total, cursor paged. The running total restarts on every page, and `meta.notice` says so.
- `oxa liquidations levels` and `oxa liquidations levels-history` (Hyperliquid and HIP-3): projected forced-liquidation levels in price buckets around the mark price, current or at `--at`, with history from 2026-07-27. `oxa orders trigger-levels` and `oxa orders trigger-levels-history`: the pending stop-loss and take-profit trigger map, with history at a 15-minute cadence. `--range-pct`, `--buckets`, and `--side` on all four; `--summary` lists history snapshots without their buckets.
- `oxa hip3 oracle external-price <symbol>` and `oxa hip3 oracle discovery-bounds <symbol>`: the deployer-pushed external price with the mark price, and the instantaneous discovery bounds around the reference price.
- `oxa hip4 questions list` and `oxa hip4 questions get <question_id>`: HIP-4 questions, binary outcomes grouped under one ballot with a fallback outcome.
- `oxa wallets classify` (`--exchange hyperliquid` or `hip3`): precomputed daily behavioral metrics per wallet, with `--min-orders`, `--min-volume-usd`, `--sort`, `--order`, `--uses-twap`, `--uses-priority-gas`, `--min-cancel-rate`, `--max-cancel-rate`, `--date`, and `--limit` / `--offset` paging.
- `oxa symbols`: the public symbol universe across every venue, with coverage dates, data types, and coverage and estimated size per data type. `--exchange` and `--symbol` filter the list locally.
- `oxa webhooks ...`: the event catalog (`event-types`) and plan limits (`limits`); endpoints (`endpoints list|create|delete|enable|rotate-secret|test|deliveries`) and `redeliver`; subscriptions (`subscriptions list|create|update|delete|resume|resume-all`) with wire-shaped JSON filters inline or from a file; the `estimate` and `dry-run` previews; and watched wallets (`addresses list|add|delete`). Deleting and rotating ask for confirmation in a terminal, or take `--yes`.
- `oxa webhooks verify`: checks a delivery's `0xa-signature` against the raw body (`--body-file` or stdin) with the SDK verifier, accepting either of two secrets during a rotation and enforcing the 300-second replay window unless `--tolerance` or `--ignore-timestamp` says otherwise. It needs no API key and never prints the secret.
- `oxa stream replay <channel> <symbol> --start --end [--speed] [--interval]`: WebSocket replay through the SDK client, written as NDJSON until the replay completes. The channels it replays are the ones the SDK's channel table marks replayable, a table that mirrors `/v1/capabilities`; live-only channels (`ticker`, `all_tickers`, `spot_orderbook`, `spot_trades`) and the REST-only `spot_twap` are refused before a socket opens, with a pointer to the REST commands that serve their history.
- `oxa stream subscribe` accepts `orderbook_full` and `hip3_orderbook_full` (the full-depth L2 book: an `l4_snapshot` with every level, then `l4_batch` level changes) and the HIP-4 channels that stream live: `hip4_trades`, `hip4_l4_diffs`, and `hip4_l4_orders`. HIP-4 coins are given as bare numerics and sent in the `#<n>` form the WebSocket API expects. The channels it accepts are the ones the SDK's channel table marks live, and the dedicated `oxa stream trades|orderbook|liquidations` verbs check the channel they resolve to against the same table. Replay-only channels (`candles`, `hip3_candles`, `hip4_orderbook`, `hip4_open_interest`, `lighter_candles`, `lighter_l3_orderbook`, `rh_lighter_candles`) are refused before a socket opens, with a pointer to the command that serves their data; so is `spot_twap`, whose TWAP statuses are served over REST only (`oxa spot twap history`). `oxa stream orderbook --exchange hip4` is refused the same way and points to `oxa stream replay hip4_orderbook` and `oxa hip4 orderbook get`.
- `--account <index>` on `oxa l3 get` and `oxa l3 history`: only the orders owned by one Lighter account index. `--timestamp` on `oxa l3 get` reads a historical snapshot.
- `oxa data-quality ...`: `status`, `coverage` (every venue, one venue with `--exchange`, or one symbol with `--exchange` and `--symbol`, including gaps and cadence, with `--from` and `--to` bounding the gap search), `incidents` (filtered by `--status`, `--exchange`, and `--since`, offset paged), `incident <incident_id>`, `latency`, `sla` (`--year`, `--month`), and `positions-freshness`.
- `oxa spot l4-diffs <symbol>` and `oxa spot l4-history <symbol>`: Spot L4 orderbook diffs and checkpoints over a time range, cursor paged.
- `oxa hip4 outcomes by-slug <slug>` and `oxa outcomes by-slug <slug>`: a HIP-4 outcome market by its outcome or side slug.
- A package-contents check (`npm run check:pack`) and a CI workflow that runs the typecheck, tests, build, and that check.

### Changed

- `oxa liquidations history` and `oxa liquidations volume` accept `--exchange lighter` and `--exchange rh-lighter`; they were previously refused. Lighter rows keep the trade's raw fields (`liquidationType`, `usdAmount`, both accounts, `rawJson`); Robinhood Chain rows from before live capture (2026-08-22) were backfilled from the venue's finalized export and carry `source` `bucket` with an empty `rawJson`. Lighter volume buckets carry a total and a count with no long/short split. `oxa liquidations user` stays Hyperliquid only.
- On Lighter ranges (both deployments), `oxa trades history` (`oxa trades fetch`) passes the response `meta` through, including the finalization fields (`meta.finalizedThrough`, and `meta.clampedTo` when the range was clamped to the watermark). Hyperliquid and HIP-3 trades output is unchanged.
- `oxa orders ...`, `oxa l4 ...`, and `oxa l2 ...` reject `--exchange lighter` and `--exchange rh-lighter` with a clear message before any request, instead of failing inside the command.
- `--interval 1m` works on `oxa funding history`, `oxa oi history`, `oxa prices`, `oxa liquidations volume`, and the HIP-4 open interest and price commands. The API now serves 1-minute buckets on those routes. Funding, open interest, and prices used to refuse `1m` before sending the request.
- `oxa orders flow` and `oxa hip4 orders flow` describe `--interval` as the bucket widths the API serves: `1m`, `5m`, `15m`, `1h` (default `1h`). The help used to list `30m`, `4h`, and `1d`, which the API refuses.
- The HIP-4 funding and liquidations refusals now list every exchange that serves those routes.
- API failures exit by their `error_code`. Request errors (`invalid_parameter`, `invalid_symbol`, `invalid_interval`, `invalid_cursor`, `invalid_time_range`, `range_before_coverage`, `unsupported_for_venue`, `route_not_found`, `not_found`) exit with code 2, like the CLI's own argument checks; they used to exit with code 4. Key and plan errors (`unauthorized`, `forbidden`, `historical_range_exceeded`, `historical_depth_exceeded`, `insufficient_credits`, and the other access codes) exit with code 3. Rate limits, conflicts, upstream and internal errors, WebSocket `slow_consumer`, and any other code exit with code 4. A failure without a code keeps the previous rule: 3 for HTTP 401 and 403, 4 otherwise. The exit codes themselves are unchanged.
- `--depth` on `oxa l2 history` caps the price levels per side of each full-depth checkpoint (the API applies it now), and `--depth` on `oxa orderbook history` now takes effect on HIP-3, HIP-4, and Spot as well.
- JSON output follows the response shapes of API version `2026-10-01`. Record times that were integer milliseconds are RFC 3339 UTC strings, with the integer in a field ending `Ms`: `timestamp` and `timestampMs` on CVD buckets, the HIP-3 oracle reads, Lighter liquidations and liquidation volume (both deployments), and the resting orders of an L4 snapshot; `snapshotTs` and `snapshotTsMs` on liquidation and trigger levels. Lighter and Robinhood Chain replay rows from `oxa stream replay` use the live message shapes.
- Pretty output names the cursor to pass back when another page follows (`More data available: rerun with --cursor <cursor>`).
- Pretty output uses plain punctuation: headers read `BTC Candles (hyperliquid): 24 records`, and a table cell with no value shows `-`.
- The usage examples in error messages (for a missing `--start` or `--end`) use a window from yesterday, so they run on every plan, including Free's 30-day history window.
- `oxa stream` and `oxa stream replay` run on Node.js 18 and 20 as well. They needed Node.js 22 or later, for its built-in `WebSocket`, and exited with code 5 on earlier releases.
- A WebSocket connection error, such as a refused connection or a rejected API key, prints `websocket error: WebSocket connection error` on every Node.js release; the text after `websocket error:` came from the Node.js runtime and differed between releases. The exit code, 4, is unchanged.
- Requires `@0xarchive/sdk` 1.12.0 or newer, the release with the Robinhood Chain client, the positions resources, Lighter liquidations, webhooks, CVD, Hyperliquid and HIP-3 breadth, the HIP-3 oracle, HIP-4 questions, wallet classification, the symbol list, positions freshness, `capabilities()`, the WebSocket channel table, the WebSocket client that connects with the `ws` package in Node.js, error codes, `hasMore`, and the `side`, `triggered`, and `depth` parameters.

### Removed

- Flags the API ignores, so they returned the same rows with or without them: `--depth` on `oxa l3 history` (every snapshot holds up to 250 orders per side), `--user`, `--status`, and `--order-type` on `oxa spot orders` (Spot order history takes the time range and cursor only), and `--user` on `oxa spot trades`. Hyperliquid, HIP-3, and HIP-4 order history keep their filters. Passing a removed flag is now an unknown-option error.
- No command calls a route the API does not serve: HIP-4 has no full-depth L2 or trigger-level routes, Spot has no order flow, TP/SL, or trigger-level routes, and liquidations by user are Hyperliquid only. The CLI refuses these combinations before any request.

### Fixed

- On Node.js 24.15, live streams with large messages failed with `websocket error` and exit code 4: the built-in `WebSocket` closed the connection when a compressed message was larger than about 4 MB once decompressed, which the L4 snapshot of a deep book is (`oxa stream subscribe l4_diffs BTC`). Live streams now run on the SDK's WebSocket client, as `oxa stream replay` does, and it connects with the `ws` package in Node.js. The NDJSON and pretty output, flags, and exit codes are the same as on Node.js 22.
- `--format pretty` failed with a `padEnd is not a function` error whenever a table cell held a number, which included `oxa candles history` on every venue. The table printer now writes every cell as text: numbers keep all their digits without exponent notation, missing values show as `-`, and objects are written as JSON.
- JSON output larger than the pipe buffer (64 KiB) was cut off when piped to another program, for example `oxa trades fetch ... | jq`, because the process exited before stdout drained. Output is now written in full before the process exits.
- A reader that closes the pipe early (`oxa stream ... | head`) no longer ends the CLI with an EPIPE stack trace; it exits quietly with code 0.
- The pretty order history table shows each order's limit price and user, which it left blank.
- A non-JSON error body on the HIP-4 and Spot candle commands keeps its HTTP status instead of surfacing as a parse error.

### Documentation

- Documentation links point at docs.0xarchive.io.
- The README documents order-flow paging with `--cursor` and `nextCursor`, every new command above, and WebSocket replay through `oxa stream replay` in place of the note that the CLI did not start replays.
- README sections for the command grammar, `oxa capabilities`, the error line and the exit code of each `error_code`, paging with `has_more`, and bulk WebSocket replay. Examples use the `oxa <datatype> <verb> --exchange <venue>` forms.
- The install step is `npm install -g @0xarchive/cli`, so `oxa` is on the `PATH`.
- README examples use time windows relative to now (`NOW`, `HOUR_AGO`, `DAY_AGO`, `WEEK_AGO`, `LAST_HOUR`, set once in First Request), so they run on every plan, including Free's 30-day history window. HIP-4 examples look up a current outcome and its side coin before reading market data, since outcomes settle every day.
- Coverage in the venue table and the Spot section gives each dataset's first served instant from `oxa capabilities`; market counts for Spot and Robinhood Chain are no longer pinned, and the listing commands return the current set. Spot TWAP statuses are documented as REST only, and `hip4_orderbook` and `hip4_open_interest` as replay only.

### Development

- vitest 3.2 (was 2.x), the patched line that installs cleanly on the npm bundled with Node 20 and 22.

## 1.9.0 - 2026-09-25

### Added

- Live Lighter streams. `oxa stream orderbook <symbol> --exchange lighter` and `oxa stream trades <symbol> --exchange lighter` subscribe to `lighter_orderbook` and `lighter_trades`, and `oxa stream subscribe` accepts `lighter_orderbook`, `lighter_trades`, `lighter_open_interest`, and `lighter_funding`. Lighter live data is served on `wss://api.0xarchive.io/ws`, the CLI default. The README describes each live message shape and how it differs from replay rows.
- `--interval-ms` on `oxa stream orderbook --exchange lighter` and `oxa stream subscribe lighter_orderbook`: milliseconds between full books, 100 to 5000 (default 1000). It is validated before connecting and rejected on every other channel.
- A Lighter drop notice (`Dropped ~N live <channel> messages ...`) is written to stderr as a warning and the stream continues, because the server keeps the subscription running. The server's `Stopped the <channel> stream ...` notice, and every other server error, still exits with code 4.

### Changed

- `oxa stream subscribe lighter_candles` and `oxa stream subscribe lighter_l3_orderbook` now fail before opening a socket, because both channels are replay-only, and point to `oxa candles --exchange lighter` and `oxa l3 get` / `oxa l3 history`.
- `oxa stream trades`, `oxa stream orderbook`, and `oxa stream liquidations` reject an `--exchange` value they do not support instead of ignoring it.

### Fixed

- `--exchange lighter` and `--exchange hip3` on `oxa stream trades` and `oxa stream orderbook` were ignored, so the command streamed the Hyperliquid channel instead. They now subscribe to the Lighter and HIP-3 channels.
- Stream output in JSON mode is now one JSON record per line (NDJSON), as documented. It was previously pretty-printed across several lines.
- Stopping a stream with `--duration-ms` or Ctrl-C now exits with code 0. It previously exited with code 4 and an empty `websocket error` when the server ended the session without a close handshake.
- The `--format pretty` summary line now shows the event time for live books and fills, not only for replay rows.

## 1.8.1 - 2026-08-31

### Changed

- Documented the open catalog and the Free plan history window in one pass. Every command works on every plan, including Free: every market, route, schema, and served depth. On Free, history is limited to the most recent rolling 30 days with a maximum 30-day span per request or replay; Build and above keep the full retained archive. Plans gate capacity and Free's 30-day history window, not route families, schemas, or served depth.
- Removed the per-subcommand "Check plan" column and the "plan-dependent access" hedges from the Spot and stream sections; route access does not vary by plan.

## 1.8.0 - 2026-08-22

### Added

- HIP-4 candle history via `oxa hip4 candles`, served from 2026-05-02. OHLC values represent implied probabilities.
- Hyperliquid Spot candle history via `oxa spot candles <symbol>`, served from 2025-03-22T10:50:22Z at `1m` through `1w` intervals with a maximum page size of 1000 and opaque cursors.

### Changed

- Coverage guidance now distinguishes route-specific history, raw cadence, and depth.
- Lighter L3 is documented as an order-level feed capped at 250 orders per side from 2026-03-05.
- Lighter trade history is documented as per-fill maker/taker context from 2025-08-27, with market-specific starts.
- Hosted MCP guidance uses OAuth and does not ask for an API key.

## 1.7.0

### Added

- **Hyperliquid Spot support** (`oxa spot ...`). 326 spot pairs covered. Symbols are dashed canonical (`HYPE-USDC`, `PURR-USDC`); the server resolves dashed to wire format internally.
  - `oxa spot pairs` lists every active spot pair.
  - `oxa spot pair <symbol>` returns one pair.
  - `oxa spot orderbook <symbol>` returns the current L2 spot orderbook (live from 2026-05-05).
  - `oxa spot trades <symbol> --start ... --end ...` returns spot trade history (S3 backfill from 2025-03-22). Supports `--user` for server-side wallet filtering.
  - `oxa spot l4 <symbol>` returns the spot L4 orderbook reconstruction (Pro+; live from 2026-05-05).
  - `oxa spot orders <symbol> --start ... --end ...` returns spot order lifecycle history with user attribution (Pro+; live from 2026-05-05).
  - `oxa spot twap <symbol> --start ... --end ...` returns TWAP statuses for one pair (Build+).
  - `oxa spot twap-user <user> --start ... --end ...` returns TWAP statuses for one user wallet across all pairs (Build+).
  - `oxa spot freshness <symbol>` returns per-symbol freshness across orderbook, trades, L4, and TWAP.
- **Realtime spot WebSocket channels** via `oxa stream subscribe <channel> <symbol>`. Supported spot channels: `spot_orderbook`, `spot_trades`, `spot_l4_diffs`, `spot_l4_orders`, `spot_twap`.
- New generic `oxa stream subscribe <channel> <symbol>` verb that forwards any allow-listed channel name to the server. Useful for spot and any future channel not covered by a dedicated `oxa stream <verb>` shortcut.

### Constraints

- Spot has no funding, open interest, or liquidations; candles are served through the dedicated Spot route.
- Spot trades are backfilled from Hyperliquid S3 to 2025-03-22 (the earliest published date). Pre-March 2025 spot history is unrecoverable from any free public archive.
- Spot orderbook, L4, and TWAP are live-only because Hyperliquid does not publish historical orderbook data.

### Other

- Bumped `@0xarchive/sdk` floor to `^1.7.0` to pick up the new `client.spot.*` resources.
- Description updated to mention spot in `package.json` and the README header.

## 1.6.0

- HIP-4 outcome markets command surface (`oxa hip4 ...`).
- WebSocket streaming verbs (`oxa stream liquidations|trades|orderbook`).
- Lighter L3 orderbook (`oxa l3 ...`).
