# Callover

A stablecoin order book on Midgard's Preprod test network. Orders collect for two seconds, then settle together at the one price where the most ADA changes hands. Test money only.

    npm run practice    # pretend traders, nothing to set up: http://127.0.0.1:4190
    npm test            # the matching rules
    npm run launch      # the real thing, on Midgard's test network (macOS, Node 24)

Next to the order book is a swap pool. It runs SundaeSwap v3's open-source contracts, unmodified, compiled for
Midgard. It is a separate test deployment, not run or endorsed by Sundae Labs: see `sundae/NOTICE.md`.

    node scripts/pool.mjs --offline    # everything the pool does, under Midgard's own validation

Unlike the order book, only this exchange may settle the pool's batches, which is how v3 prevents front-running.

## Who can do what

| | |
|---|---|
| A trader | Places orders and can cancel any that are not yet filled, with their own key |
| The matcher | Chooses which orders go in a batch, and pays for it. It cannot take funds, break a limit, or give two orders in a batch different prices |
| The contract | Refuses any batch that breaks a rule, whoever sends it |
| The checker | Anyone's: `node scripts/check.mjs <market id>` holds each batch up against the whole book and says who was passed over |

The contract cannot see orders that a matcher leaves out. The checker can. Anyone may run a matcher, because the contract does not care who sends a batch.

## What is where

- `contracts/`: the rules in Aiken, attack tests, and `mutants.py`, which breaks each rule in turn to prove a test notices
- `site/`: the app. Orders can go in the next batch, wait at a price, or be spread over up to ten prices
- `site/core/`: matching, checking, the exchange and the practice chain. The same code runs in the browser and on the server
- `lib/`: the connection to Midgard, and an in-memory Midgard node for tests that runs its real validation
- `scripts/rehearse.mjs`: every action, for real. Add `--offline` to use the in-memory node
- `scripts/walk.mjs`: a new visitor's first five minutes, in a real browser

## Before any real money

This has had no independent audit. It would need one, along with legal advice and a Midgard mainnet. The dollars here are test tokens that the exchange makes for free. Its wallet key is in `.exchange-wallet` and its trader's is in `.house-wallet`; neither leaves the computer.
