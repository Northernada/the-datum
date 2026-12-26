#!/usr/bin/env bash
# Launches everything on-chain, one step at a time. Safe to run again: it carries
# on from wherever it stopped.
#   npm run launch                                        builds, makes wallets, waits for test ADA, rehearses
#   npm run launch -- https://you.github.io/the-datum/    then also starts the mint for readers
set -euo pipefail
cd "$(dirname "$0")/../.."
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
stop() { printf '\n%s\n' "$*"; exit 1; }
PAPER="${1:-${PAPER_URL:-}}" NEED=2000 DONE=midgard/.rehearsed FUNDED=midgard/.funded WAIT="${LAUNCH_WAIT:-30}"
[[ -z "$PAPER" || "$PAPER" == https://* ]] || stop "The paper's address must start with https://"

say "1 of 5  Checking this computer"
command -v node >/dev/null || stop "Node is missing. Install version 24 from https://nodejs.org, open a new Terminal window and run this again."
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 24 ] || stop "Node 24 or newer is needed and this is $(node -v). Install it from https://nodejs.org, open a new Terminal window and run this again."
git --version >/dev/null 2>&1 || stop "Git is missing. Run: xcode-select --install   Then run this again."
echo "Ready."

say "2 of 5  Building Midgard's kit"
if grep -qs preprod-public midgard/vendor/.kit; then echo "Already built."; else
  # The exact version Midgard asks for, kept inside this folder.
  export PATH="$PWD/midgard/vendor/tools/node_modules/.bin:$PATH"
  [ "$(pnpm --version 2>/dev/null || true)" = 11.18.0 ] || npm install --silent --no-save --prefix midgard/vendor/tools pnpm@11.18.0
  echo "This takes several minutes, once."
  bash midgard/scripts/setup.sh
fi

say "3 of 5  Wallets"
node midgard/wallets.mjs

say "4 of 5  Test ADA"
if [ -f "$DONE" ]; then echo "Already done."; else
  out="$(node midgard/server.mjs --address)" || stop "Midgard could not be used. The line above says why. Nothing was lost: copy it into the chat with Claude, or run this again later."
  address="$(sed -n 2p <<<"$out" | tr -d ' ')"
  balance() { sed -n 's/^Balance: \([0-9]*\).*/\1/p'; }
  have="$(balance <<<"$out")"
  [ ! -f "$FUNDED" ] || NEED=250 # a rehearsal has already spent some
  if [ "${have:-0}" -lt "$NEED" ]; then
    cat <<T
The paper's working wallet has ${have:-0} test ADA. It needs $NEED. A rehearsal
uses 250. The rest records issues and gives new readers starter ADA.

  1. Make a test wallet at https://wallet.84-32-63-96.sslip.io
  2. Get free test ADA for it at https://faucet.preprod.world.dev.cardano.org/basic-faucet
     (choose Preprod)
  3. In the wallet, move it to Midgard. That takes about 30 minutes.
  4. Then send $NEED on Midgard to the paper's working wallet:

  $address

Leave this window open and it will carry on by itself, or press Ctrl+C and run
it again later.
T
    while [ "${have:-0}" -lt "$NEED" ]; do sleep "$WAIT"; have="$(node midgard/server.mjs --address 2>/dev/null | balance || true)"; done
  fi
  : > "$FUNDED"
  echo "It has $have test ADA."
fi

say "5 of 5  Rehearsing every step on Midgard"
if [ -f "$DONE" ]; then echo "Passed on $(cat "$DONE")."; else
  node midgard/rehearse.mjs || stop "The rehearsal stopped, so nothing has been opened to readers. Copy the lines above into the chat with Claude."
  date '+%d %B %Y' > "$DONE"
fi

if [ -z "$PAPER" ]; then say "The on-chain side works."; echo "Next: npm run launch -- https://YOUR-GITHUB-NAME.github.io/the-datum/"; exit 0; fi
say "Starting the mint"
curl -fsS --max-time 20 "${PAPER%/}/issues/list.json" >/dev/null || stop "The paper is not online at $PAPER yet, so the mint has nothing to read. Publish it first, then run this again."
PAPER_URL="$PAPER" CLIENT_IP_HEADER="${CLIENT_IP_HEADER:-x-forwarded-for}" bash midgard/scripts/install.sh
echo "It records the newest issue on Midgard now, and every new one by itself."
