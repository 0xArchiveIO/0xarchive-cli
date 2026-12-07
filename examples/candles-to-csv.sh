#!/usr/bin/env bash
# Write Hyperliquid BTC hourly candles for the last 7 full UTC days to a CSV file.
#
#   npm install -g @0xarchive/cli   # these scripts also use jq
#   export OXA_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
#   bash candles-to-csv.sh
#
# Fuller project with a chart and a comparison against Hyperliquid's own API:
# https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-candles-to-csv
set -euo pipefail

SYMBOL=BTC
DAYS=7

# Whole UTC days that end before today, so the window also works on a Free key.
END=$(( $(date +%s) / 86400 * 86400 * 1000 - 1 ))   # 23:59:59.999 UTC yesterday
START=$(( END + 1 - DAYS * 86400000 ))
OUT="hyperliquid_${SYMBOL}_1h.csv"
[ ! -d "$OUT" ] || { echo "$OUT is a directory" >&2; exit 1; }

# Write to a temporary file and move it into place only after every page arrived.
TMP=$(mktemp "$OUT.XXXXXX")
trap 'rm -f "$TMP"' EXIT
echo "timestamp,open,high,low,close,volume,quote_volume,trade_count" > "$TMP"
cursor=""
seen=""
while :; do
  page=$(oxa candles history --exchange hyperliquid --symbol "$SYMBOL" --interval 1h \
    --start "$START" --end "$END" --limit 10000 ${cursor:+--cursor "$cursor"})
  jq -r '.data[] | [.timestamp, .open, .high, .low, .close, .volume, .quoteVolume, .tradeCount] | @csv' \
    <<<"$page" >> "$TMP"
  more=$(jq -r '.has_more | if type == "boolean" then . else error("no has_more") end' <<<"$page")
  [ -n "$more" ] || { echo "The CLI returned no page; stopping." >&2; exit 1; }
  [ "$more" = true ] || break
  next=$(jq -r '.nextCursor // empty' <<<"$page")
  case " $seen " in *" $next "*) next="" ;; esac
  if [ -z "$next" ]; then echo "The API sent no new cursor; stopping." >&2; exit 1; fi
  seen="$seen $next"
  cursor=$next
done

mv "$TMP" "$OUT"
echo "Wrote $(( $(wc -l < "$OUT") - 1 )) of $(( DAYS * 24 )) hourly $SYMBOL candles to $OUT"
jq -rn --argjson start "$START" --argjson end "$END" \
  '"Window: \($start / 1000 | todate[0:10]) 00:00 to \($end / 1000 | floor | todate[0:10]) 23:59:59 UTC"'
