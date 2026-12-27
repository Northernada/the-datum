#!/usr/bin/env bash
# Puts the exchange on Midgard's test network, one step at a time. Safe to run again: it carries on from where it stopped.
set -euo pipefail
cd "$(dirname "$0")/.."
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
stop() { printf '\n%s\n' "$*"; exit 1; }
NEED="${NEED:-1500}" WAIT="${LAUNCH_WAIT:-20}" PORT="${PORT:-4190}" LABEL=org.callover.exchange

say "1 of 4  Checking this computer"
command -v node >/dev/null || stop "Node is missing. Install version 24 from https://nodejs.org, open a new Terminal window and run this again."
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 24 ] || stop "Node 24 or newer is needed and this is $(node -v). Install it from https://nodejs.org, open a new Terminal window and run this again."
export MIDGARD_SDK="${MIDGARD_SDK:-$HOME/the-datum/midgard/vendor/midgard/demo/lucid-midgard}"
[ -d "$MIDGARD_SDK/dist" ] || stop "Midgard's kit was not found. The Datum builds it: run 'npm run mint:setup' in its folder, then run this again."
echo "Ready, using the Midgard kit that The Datum already built."

say "2 of 4  Test ADA"
if [ -f .rehearsed ]; then echo "Already done."; else
  told=""
  until out="$(node server.mjs --address 2>/dev/null)"; do
    case "$out" in *"different Midgard"*|*"Refusing"*|*"Cannot find"*) stop "$out";; esac
    [ -n "$told" ] || { echo "Midgard is not answering at the moment. Leave this window open: it checks every minute and carries on when Midgard is back."; told=1; }
    sleep "${MIDGARD_WAIT:-60}"
  done
  address="$(sed -n 2p <<<"$out" | tr -d ' ')"
  balance() { sed -n 's/^Balance: \([0-9]*\).*/\1/p'; }
  have="$(balance <<<"$out")"; [ ! -f .funded ] || NEED=900 # a rehearsal has already spent some
  if [ "${have:-0}" -lt "$NEED" ]; then
    cat <<T
The exchange has its own new wallet, with ${have:-0} test ADA in it. It needs $NEED:
about 250 for a rehearsal, 400 for its own trader, 460 to open the swap pool, and the rest to give to visitors.

Send $NEED test ADA on Midgard to:

  $address

Leave this window open and it carries on by itself, or press Ctrl+C and run it again later.
T
    while [ "${have:-0}" -lt "$NEED" ]; do sleep "$WAIT"; have="$(node server.mjs --address 2>/dev/null | balance || true)"; done
  fi
  : > .funded; echo "It has $have test ADA."
fi

say "3 of 4  Rehearsing every step on Midgard"
if [ -f .rehearsed ]; then echo "Passed on $(cat .rehearsed)."; else
  node scripts/rehearse.mjs || stop "The rehearsal stopped, so nothing has been opened. Copy the lines above into the chat with Claude."
  date '+%d %B %Y' > .rehearsed
fi

say "4 of 4  Opening the exchange"
[ "$(uname)" = Darwin ] || { echo "Start it with: MIDGARD_SDK=$MIDGARD_SDK node server.mjs"; exit 0; }
xml() { printf '%s' "$1" | sed 's/&/\&amp;/g;s/</\&lt;/g;s/>/\&gt;/g'; }
mkdir -p logs "$HOME/Library/LaunchAgents"; PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"; ME="gui/$(id -u)"
cat > "$PLIST" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$LABEL</string>
<key>ProgramArguments</key><array><string>/usr/bin/caffeinate</string><string>-is</string><string>$(xml "$(command -v node)")</string><string>$(xml "$PWD/server.mjs")</string></array>
<key>WorkingDirectory</key><string>$(xml "$PWD")</string>
<key>EnvironmentVariables</key><dict>
<key>PATH</key><string>$(xml "$PATH")</string>
<key>PORT</key><string>$(xml "$PORT")</string>
<key>MIDGARD_SDK</key><string>$(xml "$MIDGARD_SDK")</string>
<key>CLIENT_IP_HEADER</key><string>x-forwarded-for</string>
</dict>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>30</integer>
<key>StandardOutPath</key><string>$(xml "$PWD/logs/exchange.log")</string>
<key>StandardErrorPath</key><string>$(xml "$PWD/logs/exchange.log")</string>
</dict></plist>
P
launchctl bootout "$ME/$LABEL" 2>/dev/null || true
for _ in $(seq 30); do launchctl print "$ME/$LABEL" >/dev/null 2>&1 || break; sleep 1; done
for try in 1 2 3 4 5; do
  if launchctl bootstrap "$ME" "$PLIST" 2>/dev/null; then break; fi
  [ "$try" -lt 5 ] || stop "The Mac would not start the exchange. Wait a minute and run this again."
  sleep 3
done
for _ in $(seq 60); do curl -fsS --max-time 5 "http://127.0.0.1:$PORT/api/state" 2>/dev/null | grep -q '"ready":true' && OPEN=1 && break; sleep 2; done
[ -n "${OPEN:-}" ] || stop "It started but has not opened a market yet. Copy the end of logs/exchange.log into the chat with Claude."
echo "Open at http://127.0.0.1:$PORT on this Mac. It starts by itself when you log in."
echo "The swap pool opens by itself a minute or so later. Its progress is in logs/exchange.log."
echo "To let anyone use it, run:  tailscale funnel --bg --https=8443 $PORT"
