# The Datum

A Cardano newspaper that runs itself, out every Monday and Thursday. It has news, a governance section with the votes open now, The Cabal (people writing open-source tools, code, smart contracts and scaling systems), The Arts (a gallery where people buy and sell NFTs on Midgard), figures, guest features and small adverts.

| Job | Who does it |
| --- | --- |
| Figures: TVL, stablecoins and their liquidity, transactions, network fee revenue, treasury, open votes | Code, from Koios and DefiLlama. No AI touches them |
| Research and writing | Claude (`desk/writer.md`). Development news comes from Koios's Cardano Updates, GitHub, the core teams' updates, cardano.org, Intersect and the Cardano Forum |
| Fact-checking, by opening every source | A separate run of Claude (`desk/checker.md`) |
| Moderating guest features, projects and adverts | Another separate run (`desk/moderator.md`) |
| Taking payment for adverts | Code that watches the adverts wallet on Midgard |
| Section pictures | Code, from a random seed for each issue (`site/art-1.js`) |
| Checking what the gallery shows | Another run of Claude (`desk/curator.md`) |
| Publishing | GitHub Actions and GitHub Pages |
| Recording each issue on Midgard, and minting | `midgard/`, on a computer you own |

No person approves an issue or a submission. That is the design, and it has a cost: AI checks miss things, and a Midgard record cannot be undone. Whoever runs this is the publisher. Read it.

## Start your paper

1. Make this a **public** GitHub repository.
2. **Settings → Secrets and variables → Actions:** add `ANTHROPIC_API_KEY`, from the Claude Console. Set a monthly spending limit there too. It is optional: without it, a scheduled Claude task can write the issues and read submissions once a day on an ordinary Claude plan. See `lib/desk.mjs`.
3. **Settings → Pages:** choose *GitHub Actions* as the source.
4. **Settings → Actions → General:** allow *Read and write permissions* for workflows.
5. In `site/config.js`, set `repo` to your repository's address, so the page invites submissions.
6. **Actions → Publish → Run workflow** for the first issue. After that it runs itself.

Spending ceilings for each AI job are in `config.json`: $5 to write, $4 to check, $1 to moderate, and 20 reviews a day. An issue that has to be written twice can use double. These are limits, not estimates.

## X

The paper can read recent posts from a list of public accounts, using X's official paid service. It is optional: without a key, issues are written without X.

1. At `console.x.com`, make an app, buy a small amount of credit and **set a monthly spending limit**.
2. Copy the app's Bearer Token into this repository: **Settings → Secrets and variables → Actions → New repository secret**, named `X_BEARER_TOKEN`. Never put it in a file or a message.
3. Edit the accounts in `config.json` under `x.accounts`. Check each name: a wrong one is skipped and noted in the log.

Reading costs about $0.005 a post. With 11 accounts and up to 10 posts each, an issue costs at most about $0.55. Repeat attempts reuse the same posts. The writer can only link to posts that were really fetched, and a post alone never counts as proof of what it claims.

## Adverts

Adverts cost `ads.priceAda` in test ADA, paid on Midgard to the adverts wallet. They are closed to start with. To open them, set `ads.open` to `true` in `config.json` and `ads` to `true` in `site/config.js`, once `mint` is set there too.

**Read this first.** In the UK, promoting cryptoassets to the public without authorisation can be a criminal offence, and being paid to carry the promotion does not get you out of it. `ADVERTISING.md` turns those adverts away, but an AI moderator can be wrong, so take proper advice before you open adverts. Income from them may also be taxable.

## The money

Two ordinary Midgard wallets, kept apart. `npm run wallets` makes both and writes their addresses to `midgard/wallets.json`:

- **Minting** gets the price of every mint.
- **Adverts** gets every advert payment.

The mint only needs the addresses. To use wallets you already have, put their addresses in `midgard/wallets.json` yourself. A third, working wallet pays for issue records and starter ADA. Whoever has a wallet's secret words controls its money.

The back page shows both balances, live.

## The Datum token

Every mint comes with one Datum, a token with a D for its logo (`site/datum.svg`). Its name and logo are written to Midgard in the CIP-68 format, so other wallets can read them. It does nothing yet. It could be used later to vote on how the paper is run.

- The paper's working wallet can always make more, which it does with each mint. The number issued is on the back page.
- One token per paid mint means more money buys more say. Decide whether that is fair before giving it a vote.
- A token that can be traded is treated differently from NFTs in UK financial promotion rules. Take legal advice before it is used with real ADA, and never suggest it will be worth something.

## On Midgard

Everything on-chain runs on Midgard's Preprod test network, with test ADA:

- **The record.** Each issue's full text is written to Midgard.
- **The NFTs.** A reader mints an issue and gets two: the front page, and one of the six section pictures picked at random by the mint. It costs 10 test ADA, set by `MINT_PRICE`, and is open for 72 hours with no limit on copies. The payment and the NFTs are one transaction, signed by the reader and the paper, and the money goes to the minting wallet.
- **Early and final.** Midgard says yes to a transaction in about a second, then puts it in a block about every 15 minutes. Until then it can still be dropped, along with everything built on it. The mint keeps checking, records an issue again if its record is dropped, and lets a reader mint or claim starter ADA again.
- **The gallery.** Readers buy pieces in The Arts and list them at `sell.html`, which the paper doesn't link to. A contract (`gallery/validators/gallery.ak`) holds each piece until someone pays the seller in full or the seller takes it back. The paper takes no fee and cannot touch a listing.
- **The Datum token.** One comes with every mint.
- **The Wire.** Short updates between issues: new votes, results, releases, epochs and gallery sales. Every sentence is a fixed one with facts filled in, so no AI writes them. One token, `TheDatum-Wire`, carries the latest twelve; the format is at the top of `midgard/lib/wire.mjs`. Set `WIRE=off` to stop it.
- **The wallet.** The page makes a Midgard wallet in the reader's browser. Its key stays there. The mint prepares each transaction and the browser signs it, so readers trust the mint to prepare what the page says. That is fine for test ADA and not for real money.
- **Starter ADA.** A new wallet can claim 30 test ADA once, up to 40 wallets a day. That covers one mint: 10 for the paper, and about 13 that stays with the copy because the front page is stored inside it. Change this with `STARTER_ADA` and `STARTERS_PER_DAY`.

The paper's own pieces show in the gallery at once. Any other NFT waits until an AI curator has looked at it, which happens once a day. Moving pictures are not shown.

It needs a computer that stays on, Node 24 and git. One command does it all in order, waits for the test ADA, and carries on from where it stopped if you run it again:

    npm run launch                                       # builds, makes wallets, rehearses
    npm run launch -- https://you.github.io/the-datum/   # then starts the mint

The same steps one at a time (these need pnpm 11.18):

    npm run mint:demo        # tries everything with no network and no ADA
    npm run mint:setup       # builds Midgard's kit, once
    npm run mint:address     # shows the mint's address and balance
    npm run wallets          # makes the minting and adverts wallets, once
    npm run mint:rehearse    # runs every step on the real network, with test ADA
    PAPER_URL=https://you.github.io/the-datum/ npm run mint:install

Get test ADA from Cardano's Preprod faucet and move it to the mint's address with Midgard's own app. The rehearsal needs 250. Then allow about 30 for each issue's record and 30 for each new wallet. For the first month with 60 readers, about 2,100 is plenty.

To open it to readers, put a tunnel in front of port 4180. Tailscale Funnel gives one computer a fixed address: `tailscale funnel --bg 4180`. `npm run launch` reads visitors' addresses from `x-forwarded-for`; for Cloudflare, set `CLIENT_IP_HEADER=cf-connecting-ip` first. Then put the public address in `site/config.js` as `mint`. That one setting opens the minting, the wallet and the gallery together. **Don't set it until the rehearsal says everything works.** Never share `midgard/.test-wallet-seed`, `midgard/.minting-wallet` or `midgard/.adverts-wallet`.

Midgard Preprod can be reset. The issues in `site/issues` are the lasting copy. The contract has tests but no audit, so never use it with real ADA as it stands.

## Checks

`npm test`. Pull requests are reviewed by this repository's own code, never theirs. Only one new text file in `features/`, `cabal/` or `ads/` can ever be merged automatically, at exactly the version that was reviewed. A person reviews code.

Code: MIT. Words: Creative Commons Attribution 4.0. Typefaces: SIL Open Font Licence, in `site/fonts/LICENCES.txt`. Independent, and not affiliated with Midgard, Anastasia Labs, Intersect, the Cardano Foundation or Input Output.

Never change `site/art-1.js` once an issue has been minted, because it is what redraws the pictures. Make `art-2.js` instead.

## Following and watching

- **Feed and share card.** `scripts/share.mjs` runs each time the site goes online. It writes `feed.xml` and draws the picture shown when someone shares the address.
- **Alerts.** `Watch` checks the site and the mint once an hour from GitHub. If an issue is late or the mint stops answering, it opens a GitHub issue that names the owner, and closes it once things work again.
