#!/usr/bin/env bash
# Read the Hyperliquid BTC L4 order book at noon UTC yesterday and rank wallets near mid.
# Every resting order in an L4 snapshot carries the wallet address that placed it.
#
#
#   npm install -g @0xarchive/cli   # these scripts also use jq
#   export OXA_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
#   bash l4-order-book.sh
#
# Fuller project that tracks wallet concentration every 6 hours for 29 days:
# https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-l4-order-book
set -euo pipefail

SYMBOL=BTC
BAND_BPS=10

# Noon UTC yesterday: a past instant, so it also works on a Free key.
AT=$(( $(date +%s) / 86400 * 86400 * 1000 - 43200000 ))

oxa l4 get --exchange hyperliquid --symbol "$SYMBOL" --timestamp "$AT" |
  jq -r --arg symbol "$SYMBOL" --argjson bps "$BAND_BPS" '
    def r4: . * 10000 | round / 10000;
      "\($symbol) L4 book at \(.timestamp): \(.bids | length) bids, \(.asks | length) asks",
      if (.bids | length) == 0 or (.asks | length) == 0 then "No two-sided midpoint at this instant" else
        (((.bids | map(.price) | max) + (.asks | map(.price) | min)) / 2) as $mid
        | [(.bids + .asks)[] | select(.price >= $mid * (1 - $bps / 10000) and .price <= $mid * (1 + $bps / 10000))]
        | group_by(.userAddress)
        | map({wallet: .[0].userAddress, size: (map(.size) | add)})
        | sort_by(-.size) as $wallets
        | ($wallets | map(.size) | add // 0) as $total
        | "Mid \($mid); \($total | r4) \($symbol) resting within \($bps) bps from \($wallets | length) wallets",
          ($wallets[:5] | to_entries[]
            | "  \(.key + 1). \(.value.wallet[:6])...\(.value.wallet[-4:])  \(.value.size | r4) \($symbol)  \(.value.size / $total * 1000 | round / 10)%")
      end
  '
