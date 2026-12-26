#!/usr/bin/env bash
# Downloads Midgard at the commit this app was written against, then builds its
# developer kit (lucid-midgard) inside ./vendor.
set -euo pipefail
cd "$(dirname "$0")/.."
COMMIT=f2021c4da10a3a446e623141eb8856b93aa3662e
major=$(node -p 'process.versions.node.split(".")[0]')
[ "$major" -ge 24 ] || { echo "Node 24 or newer is needed (found $(node -v))."; exit 1; }
command -v pnpm >/dev/null || { echo "pnpm is needed: corepack enable && corepack prepare pnpm@11.18.0 --activate"; exit 1; }
mkdir -p vendor/midgard
cd vendor/midgard
[ -d .git ] || { git init -q; git remote add origin https://github.com/Anastasia-Labs/midgard; }
git fetch --depth 1 origin "$COMMIT"
git checkout -q --detach "$COMMIT"
pnpm --dir demo install --frozen-lockfile
# The public network runs this profile. The kit is set to a testing one until told otherwise.
node demo/scripts/deployment-profiles.mjs generate preprod-public
node scripts/contrib.mjs build --package @al-ft/lucid-midgard
echo "$COMMIT preprod-public" > ../.kit
echo "Ready. Next: npm run mint:address"
