#!/usr/bin/env bash
# Every Hyperliquid BTC liquidation fill from yesterday (UTC), split into longs and shorts.
#
#   npm install -g @0xarchive/cli   # these scripts also use jq
#   export OXA_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
#   bash liquidations.sh
#
# Fuller project that finds liquidation cascades across four markets over 29 days:
# https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-liquidation-data
set -euo pipefail

SYMBOL=BTC

# Yesterday as one whole UTC day, so the window also works on a Free key.
END=$(( $(date +%s) / 86400 * 86400 * 1000 - 1 ))   # 23:59:59.999 UTC yesterday
START=$(( END + 1 - 86400000 ))

rows=$(mktemp)
trap 'rm -f "$rows"' EXIT
cursor=""
seen=""
while :; do
  page=$(oxa liquidations history --exchange hyperliquid --symbol "$SYMBOL" \
    --start "$START" --end "$END" --limit 1000 ${cursor:+--cursor "$cursor"})
  jq -c '.data[] | {side, timestamp, usd: ((.price | tonumber) * (.size | tonumber))}' <<<"$page" >> "$rows"
  more=$(jq -r '.has_more | if type == "boolean" then . else error("no has_more") end' <<<"$page")
  [ -n "$more" ] || { echo "The CLI returned no page; stopping." >&2; exit 1; }
  [ "$more" = true ] || break
  next=$(jq -r '.nextCursor // empty' <<<"$page")
  case " $seen " in *" $next "*) next="" ;; esac
  if [ -z "$next" ]; then echo "The API sent no new cursor; stopping." >&2; exit 1; fi
  seen="$seen $next"
  cursor=$next
done

# side "A" is a sell-side fill (a long was liquidated); "B" is a buy-side fill (a short).
jq -rs --arg symbol "$SYMBOL" --argjson start "$START" '
  def usd: round | tostring | "$" + .;
  "\($symbol) liquidation fills on \($start / 1000 | todate[0:10]) UTC: \(length)",
  "Longs liquidated:  \(map(select(.side == "A") | .usd) | add // 0 | usd)",
  "Shorts liquidated: \(map(select(.side == "B") | .usd) | add // 0 | usd)",
  (max_by(.usd) // empty
    | "Largest fill: \(.usd | usd) (\(if .side == "A" then "long" else "short" end)) at \(.timestamp[11:19]) UTC")
' "$rows"
