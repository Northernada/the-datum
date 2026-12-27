# Where this comes from

`contracts/` is the source of SundaeSwap's v3 contracts, by Sundae Labs, copied unchanged from
https://github.com/SundaeSwap-finance/sundae-contracts at commit `be33466b7dbe0f8e6c0e0f46ff23737897f45835`.
Its `aiken.toml` gives the licence as Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0

Here it is compiled to Plutus V3, the only Plutus version Midgard runs. SundaeSwap's own v3 on Cardano is
compiled to Plutus V2 from an earlier version of this source, so the hashes differ from theirs, and
**their audits do not cover this build**. This is a separate deployment for a test network. It is not run,
endorsed or supported by Sundae Labs, and shares no pools, tokens or liquidity with SundaeSwap.
