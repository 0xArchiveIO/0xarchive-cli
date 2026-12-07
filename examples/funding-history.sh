#!/usr/bin/env bash
# Hourly Hyperliquid BTC funding for the last 7 full UTC days: average, range and sign.
#
#   npm install -g @0xarchive/cli   # these scripts also use jq
#   export OXA_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
#   bash funding-history.sh
#
# Fuller project that ranks 25 markets and charts funding against open interest:
# https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-funding-rate-history
set -euo pipefail

SYMBOL=BTC
DAYS=7

# Whole UTC days that end before today, so the window also works on a Free key.
END=$(( $(date +%s) / 86400 * 86400 * 1000 - 1 ))   # 23:59:59.999 UTC yesterday
START=$(( END + 1 - DAYS * 86400000 ))

rows=$(mktemp)
trap 'rm -f "$rows"' EXIT
cursor=""
seen=""
while :; do
  page=$(oxa funding history --exchange hyperliquid --symbol "$SYMBOL" --interval 1h \
    --start "$START" --end "$END" --limit 1000 ${cursor:+--cursor "$cursor"})
  jq -c '.data[]' <<<"$page" >> "$rows"
  more=$(jq -r '.has_more | if type == "boolean" then . else error("no has_more") end' <<<"$page")
  [ -n "$more" ] || { echo "The CLI returned no page; stopping." >&2; exit 1; }
  [ "$more" = true ] || break
  next=$(jq -r '.nextCursor // empty' <<<"$page")
  case " $seen " in *" $next "*) next="" ;; esac
  if [ -z "$next" ]; then echo "The API sent no new cursor; stopping." >&2; exit 1; fi
  seen="$seen $next"
  cursor=$next
done

jq -rs --arg symbol "$SYMBOL" --argjson start "$START" --argjson end "$END" '
  def day: . / 1000 | floor | todate[0:10];
  if length == 0 then "\($symbol) funding: 0 hourly rows, \($start | day) to \($end | day) UTC" else
  map(.rate = (.fundingRate | tonumber)) as $r
  | ($r | map(.rate) | add / length) as $mean
  | ($r | max_by(.rate)) as $hi
  | ($r | min_by(.rate)) as $lo
  | def pct: . * 10000000 | round / 100000 | tostring + "%";
    "\($symbol) funding, \($r | length) hourly rows, \($start | day) to \($end | day) UTC",
    "Average: \($mean | pct) per hour, \(if $mean >= 0 then "+" else "" end)\($mean * 24 * 365 * 10000 | round / 100)% annualized (x 24 x 365)",
    "Positive in \($r | map(select(.rate > 0)) | length) of \($r | length) hours",
    "Highest: \($hi.rate | pct) at \($hi.timestamp[0:16] | sub("T"; " ")) UTC",
    "Lowest:  \($lo.rate | pct) at \($lo.timestamp[0:16] | sub("T"; " ")) UTC"
  end
' "$rows"
