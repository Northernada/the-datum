#!/usr/bin/env bash
# Starts the mint now and whenever you log in to this Mac, and keeps the Mac awake for it.
set -euo pipefail
cd "$(dirname "$0")/../.."
[ "$(uname)" = Darwin ] || { echo "This script is for macOS. Elsewhere, keep 'node midgard/server.mjs' running."; exit 1; }
[[ "${PAPER_URL:-}" == https://* ]] || { echo "Set PAPER_URL first, for example: PAPER_URL=https://you.github.io/the-datum/ npm run mint:install"; exit 1; }
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 24 ] || { echo "Node 24 or newer is needed."; exit 1; }
[ -d midgard/vendor/midgard/demo/lucid-midgard/dist ] || { echo "Run 'npm run mint:setup' first."; exit 1; }
xml() { printf '%s' "$1" | sed 's/&/\&amp;/g;s/</\&lt;/g;s/>/\&gt;/g'; }
mkdir -p midgard/logs "$HOME/Library/LaunchAgents"
PLIST="$HOME/Library/LaunchAgents/org.thedatum.mint.plist"
cat > "$PLIST" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>org.thedatum.mint</string>
<key>ProgramArguments</key><array><string>/usr/bin/caffeinate</string><string>-is</string><string>$(xml "$(command -v node)")</string><string>$(xml "$PWD/midgard/server.mjs")</string></array>
<key>WorkingDirectory</key><string>$(xml "$PWD")</string>
<key>EnvironmentVariables</key><dict>
<key>PATH</key><string>$(xml "$PATH")</string>
<key>PAPER_URL</key><string>$(xml "$PAPER_URL")</string>
<key>MINT_PRICE</key><string>$(xml "${MINT_PRICE:-10}")</string>
<key>CLIENT_IP_HEADER</key><string>$(xml "${CLIENT_IP_HEADER:-}")</string>
</dict>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>30</integer>
<key>StandardOutPath</key><string>$(xml "$PWD/midgard/logs/mint.log")</string>
<key>StandardErrorPath</key><string>$(xml "$PWD/midgard/logs/mint.log")</string>
</dict></plist>
P
ME="gui/$(id -u)"
launchctl bootout "$ME/org.thedatum.mint" 2>/dev/null || true
# The old one takes a few seconds to finish, and the Mac refuses a new one until it has.
for _ in $(seq 30); do launchctl print "$ME/org.thedatum.mint" >/dev/null 2>&1 || break; sleep 1; done
for try in 1 2 3 4 5; do
  if launchctl bootstrap "$ME" "$PLIST" 2>/dev/null; then break; fi
  [ "$try" -lt 5 ] || { echo "The Mac would not start the mint. Wait a minute and run this again."; exit 1; }
  sleep 3
done
echo "Running at http://127.0.0.1:4180. Progress is in midgard/logs/mint.log"
