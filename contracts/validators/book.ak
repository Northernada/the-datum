//// Callover: an order book that settles in batches, at one price for everyone.
////
//// Three scripts work together:
////   settle  runs once per batch and checks the whole batch;
////   order   holds each trader's funds, and lets go only for the owner or a checked batch;
////   market  makes each market's token, once, in a correct starting state.
//// None of them has an administrator.

use aiken/builtin
use aiken/collection/list
use aiken/collection/pairs
use aiken/crypto.{ScriptHash, VerificationKeyHash, blake2b_256}
use aiken/interval.{Finite}
use cardano/address.{Address, Credential, Script, VerificationKey}
use cardano/assets.{AssetName, PolicyId, Value, quantity_of}
use cardano/transaction.{InlineDatum, Input, Output, OutputReference, Transaction}

pub type AssetId {
  policy: PolicyId,
  name: AssetName,
}

pub type Side {
  Buy
  Sell
}

pub type Cell {
  /// One per market, holding that market's token.
  Market {
    base: AssetId,
    quote: AssetId,
    /// Smallest units of the base in one lot.
    lot: Int,
    /// Smallest price step, in units of the quote per lot.
    tick: Int,
    last_price: Int,
    batch: Int,
    /// The next batch cannot start before this, in milliseconds.
    not_before: Int,
    gap: Int,
  }
  Order {
    owner: VerificationKeyHash,
    payout: Address,
    market: AssetId,
    side: Side,
    /// Units of the quote per lot.
    limit: Int,
    lots: Int,
    /// The most lovelace this order will still pay towards network fees.
    fee_left: Int,
  }
}

pub type Action {
  Cancel
  Settle
}

/// How the orders sitting exactly at the price share what is left for their side.
pub type Share {
  /// Lots traded by them.
  traded: Int,
  /// Lots they asked for.
  asked: Int,
  /// Orders that get one spare lot, taken in input order.
  spare: Int,
}

pub type Batch {
  price: Int,
  /// What each order pays towards the network fee.
  fee: Int,
  /// Which input holds the market.
  market: Int,
  buys: Share,
  sells: Share,
}

type Tally {
  bought: Int,
  sold: Int,
  low: Int,
  high: Int,
  buys: Share,
  sells: Share,
  buy_spare: Int,
  sell_spare: Int,
  orders: Int,
}

const no_limit = 1000000000000000000

const none = Share { traded: 0, asked: 0, spare: 0 }

fn max(a: Int, b: Int) -> Int {
  if a > b {
    a
  } else {
    b
  }
}

fn min(a: Int, b: Int) -> Int {
  if a < b {
    a
  } else {
    b
  }
}

fn add(value: Value, asset: AssetId, quantity: Int) -> Value {
  assets.add(value, asset.policy, asset.name, quantity)
}

/// A share is never negative and never more than was asked for, so no order can
/// be traded backwards or beyond its size.
fn fair(share: Share) -> Bool {
  and {
    share.traded >= 0,
    share.traded <= share.asked,
    share.spare >= 0,
  }
}

/// Lots for an order sitting exactly at the price.
fn at_the_price(share: Share, lots: Int, spare: Int) -> Int {
  if share.traded == share.asked {
    lots
  } else {
    let floor = share.traded * lots / share.asked
    if spare > 0 {
      floor + 1
    } else {
      floor
    }
  }
}

fn walk(
  inputs: List<Input>,
  outputs: List<Output>,
  book: Address,
  market: AssetId,
  base: AssetId,
  quote: AssetId,
  lot: Int,
  tick: Int,
  batch: Batch,
  market_ref: OutputReference,
  t: Tally,
) -> Tally {
  when inputs is {
    [] -> t
    [input, ..rest] ->
      when input.output.address.payment_credential is {
        // The matcher's own ADA, for the network fee.
        VerificationKey(_) ->
          walk(rest, outputs, book, market, base, quote, lot, tick, batch, market_ref, t)
        Script(_) -> {
          let Input { output_reference, output: held } = input
          if output_reference == market_ref {
            walk(rest, outputs, book, market, base, quote, lot, tick, batch, market_ref, t)
          } else {
            // Every other script input has to be an order for this market. Nothing can slip past unchecked.
            expect held.address == book
            expect InlineDatum(raw) = held.datum
            expect Order { owner, payout, market: wanted, side, limit, lots, fee_left } =
              raw
            expect [out, ..outputs_left] = outputs
            let price = batch.price
            expect and {
                wanted == market,
                lots > 0,
                limit % tick == 0,
                batch.fee <= fee_left,
              }
            let marginal = limit == price
            when side is {
              Buy -> {
                expect limit >= price
                let filled =
                  if marginal {
                    at_the_price(batch.buys, lots, t.buy_spare)
                  } else {
                    lots
                  }
                expect
                  settled(
                    held,
                    out,
                    output_reference,
                    book,
                    held.value
                      |> add(base, filled * lot)
                      |> add(quote, -(filled * price)),
                    if filled > 0 {
                      batch.fee
                    } else {
                      0
                    },
                    lots - filled,
                    fn(lots, fee_left) {
                      Order { owner, payout, market, side, limit, lots, fee_left }
                    },
                    payout,
                    fee_left,
                  )
                walk(
                  rest,
                  outputs_left,
                  book,
                  market,
                  base,
                  quote,
                  lot,
                  tick,
                  batch,
                  market_ref,
                  Tally {
                    ..t,
                    bought: t.bought + filled,
                    high: if filled > 0 {
                      min(t.high, limit)
                    } else {
                      t.high
                    },
                    low: if filled < lots {
                      max(t.low, limit)
                    } else {
                      t.low
                    },
                    buys: if marginal {
                      Share {
                        traded: t.buys.traded + filled,
                        asked: t.buys.asked + lots,
                        spare: batch.buys.spare,
                      }
                    } else {
                      t.buys
                    },
                    buy_spare: if marginal {
                      t.buy_spare - 1
                    } else {
                      t.buy_spare
                    },
                    orders: if filled > 0 {
                      t.orders + 1
                    } else {
                      t.orders
                    },
                  },
                )
              }
              Sell -> {
                expect limit <= price
                let filled =
                  if marginal {
                    at_the_price(batch.sells, lots, t.sell_spare)
                  } else {
                    lots
                  }
                expect
                  settled(
                    held,
                    out,
                    output_reference,
                    book,
                    held.value
                      |> add(base, -(filled * lot))
                      |> add(quote, filled * price),
                    if filled > 0 {
                      batch.fee
                    } else {
                      0
                    },
                    lots - filled,
                    fn(lots, fee_left) {
                      Order { owner, payout, market, side, limit, lots, fee_left }
                    },
                    payout,
                    fee_left,
                  )
                walk(
                  rest,
                  outputs_left,
                  book,
                  market,
                  base,
                  quote,
                  lot,
                  tick,
                  batch,
                  market_ref,
                  Tally {
                    ..t,
                    sold: t.sold + filled,
                    low: if filled > 0 {
                      max(t.low, limit)
                    } else {
                      t.low
                    },
                    high: if filled < lots {
                      min(t.high, limit)
                    } else {
                      t.high
                    },
                    sells: if marginal {
                      Share {
                        traded: t.sells.traded + filled,
                        asked: t.sells.asked + lots,
                        spare: batch.sells.spare,
                      }
                    } else {
                      t.sells
                    },
                    sell_spare: if marginal {
                      t.sell_spare - 1
                    } else {
                      t.sell_spare
                    },
                    orders: if filled > 0 {
                      t.orders + 1
                    } else {
                      t.orders
                    },
                  },
                )
              }
            }
          }
        }
      }
  }
}

/// A finished order pays out in full and names itself, so one payment never
/// counts twice. An unfinished one goes back into the book.
fn settled(
  held: Output,
  out: Output,
  reference: OutputReference,
  book: Address,
  value: Value,
  fee: Int,
  left: Int,
  again: fn(Int, Int) -> Cell,
  payout: Address,
  fee_left: Int,
) -> Bool {
  let due = assets.add(value, "", "", -fee)
  expect out.value == due
  expect held.reference_script == None
  if left == 0 {
    let receipt: Data = reference
    and {
      out.address == payout,
      out.datum == InlineDatum(receipt),
    }
  } else {
    let next: Data = again(left, fee_left - fee)
    and {
      out.address == book,
      out.datum == InlineDatum(next),
      out.reference_script == None,
    }
  }
}

validator settle {
  withdraw(batch: Batch, _account: Credential, tx: Transaction) {
    let Transaction { inputs, outputs, fee, validity_range, .. } = tx
    expect Some(home) = list.at(inputs, batch.market)
    let book = home.output.address
    expect Script(_) = book.payment_credential
    expect InlineDatum(raw) = home.output.datum
    expect Market { base, quote, lot, tick, last_price, batch: count, not_before, gap } =
      raw
    expect [kept, ..paid] = outputs

    // The market is named by the one token it holds.
    expect [token] = assets.flatten(assets.without_lovelace(home.output.value))
    let market = AssetId { policy: token.1st, name: token.2nd }
    expect token.3rd == 1

    // Batches keep their distance, so nobody can chop one into many.
    expect Finite(start) = validity_range.lower_bound.bound_type
    expect start >= not_before
    let next: Data =
      Market {
        base,
        quote,
        lot,
        tick,
        last_price: batch.price,
        batch: count + 1,
        not_before: start + gap,
        gap,
      }
    expect and {
        kept.address == book,
        kept.value == home.output.value,
        kept.datum == InlineDatum(next),
        kept.reference_script == None,
        batch.price > 0,
        batch.price % tick == 0,
        batch.fee >= 0,
        fair(batch.buys),
        fair(batch.sells),
      }

    let t =
      walk(
        inputs,
        paid,
        book,
        market,
        base,
        quote,
        lot,
        tick,
        batch,
        home.output_reference,
        Tally {
          bought: 0,
          sold: 0,
          low: 0,
          high: no_limit,
          buys: none,
          sells: none,
          buy_spare: batch.buys.spare,
          sell_spare: batch.sells.spare,
          orders: 0,
        },
      )
    and {
      // What is bought is what is sold, and something is.
      t.bought == t.sold,
      t.bought > 0,
      // The claimed shares are the real ones.
      t.buys.traded == batch.buys.traded,
      t.buys.asked == batch.buys.asked,
      t.sells.traded == batch.sells.traded,
      t.sells.asked == batch.sells.asked,
      // The only allowed price: the last one, moved no further than it must be.
      t.low <= t.high,
      batch.price == min(max(last_price, t.low), t.high),
      // Traders share the network fee and nothing more.
      batch.fee * t.orders <= fee,
    }
  }

  else(_) {
    fail
  }
}

validator order(settle: ScriptHash) {
  spend(
    datum: Option<Data>,
    action: Action,
    _own: OutputReference,
    tx: Transaction,
  ) {
    when action is {
      Settle -> pairs.has_key(tx.withdrawals, Script(settle))
      Cancel -> {
        expect Some(raw) = datum
        expect Order { owner, .. } = raw
        list.has(tx.extra_signatories, owner)
      }
    }
  }

  else(_) {
    fail
  }
}

validator market(book: ScriptHash) {
  mint(seed: OutputReference, policy: PolicyId, tx: Transaction) {
    let name = blake2b_256(builtin.serialise_data(seed))
    let home =
      Address { payment_credential: Script(book), stake_credential: None }
    expect [first, ..] = tx.outputs
    expect InlineDatum(raw) = first.datum
    expect Market { base, quote, lot, tick, last_price, batch, not_before, gap } =
      raw
    and {
      list.any(tx.inputs, fn(i) { i.output_reference == seed }),
      assets.flatten(tx.mint) == [(policy, name, 1)],
      first.address == home,
      quantity_of(first.value, policy, name) == 1,
      list.length(assets.flatten(assets.without_lovelace(first.value))) == 1,
      first.reference_script == None,
      base != quote,
      lot > 0,
      tick > 0,
      last_price > 0,
      last_price % tick == 0,
      batch == 0,
      not_before >= 0,
      gap >= 0,
    }
  }

  else(_) {
    fail
  }
}
