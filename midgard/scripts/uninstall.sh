#!/usr/bin/env bash
set -euo pipefail
launchctl bootout "gui/$(id -u)/org.thedatum.mint" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/org.thedatum.mint.plist"
echo "Stopped. Your wallet is untouched."
