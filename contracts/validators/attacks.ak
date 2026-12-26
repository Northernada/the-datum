//// Everything a dishonest matcher or trader might try.

use aiken/builtin
use aiken/collection/list
use aiken/crypto.{blake2b_256}
use aiken/interval
use book
use callover/helpers.{
  Row, accepts, at, batch_tx, book_address, book_hash, check, dollar,
  home_address, market_box, market_cell, order_box, order_cell, purse,
  settle_hash, thief, token, trader,
}
use callover/rules.{
  AssetId, Batch, Buy, Cancel, Cell, Market, Order, Sell, Settle, Share,
}
use cardano/address.{Address, Inline, Script, VerificationKey}
use cardano/assets
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}

const nobody = Share { traded: 0, asked: 0, spare: 0 }

/// Two sellers and a buyer. The buyer is part filled, so the price is theirs.
const rows =
  [
    Row { side: Sell, limit: 99_000, lots: 10, filled: 10 },
    Row { side: Buy, limit: 100_000, lots: 40, filled: 30 },
    Row { side: Sell, limit: 99_500, lots: 20, filled: 20 },
  ]

const batch =
  Batch {
    price: 100_000,
    fee: 1_000,
    market: 0,
    buys: Share { traded: 30, asked: 40, spare: 0 },
    sells: nobody,
  }

fn tx() -> Transaction {
  batch_tx(rows, 99_800, batch)
}

fn swap(items: List<a>, index: Int, with: fn(a) -> a) -> List<a> {
  list.indexed_map(
    items,
    fn(i, item) {
      if i == index {
        with(item)
      } else {
        item
      }
    },
  )
}

fn out(index: Int, with: fn(Output) -> Output) -> Bool {
  let t = tx()
  check(batch, Transaction { ..t, outputs: swap(t.outputs, index, with) })
}

fn into(index: Int, with: fn(Output) -> Output) -> Bool {
  let t = tx()
  check(
    batch,
    Transaction {
      ..t,
      inputs: swap(
        t.inputs,
        index,
        fn(i) { Input { ..i, output: with(i.output) } },
      ),
    },
  )
}

fn keep(cell: Cell) -> fn(Output) -> Output {
  fn(o) {
    let data: Data = cell
    Output { ..o, datum: InlineDatum(data) }
  }
}

test an_honest_batch_settles() {
  check(batch, tx())
}

// Taking money

test cannot_short_a_payout() fail {
  out(1, fn(o) { Output { ..o, value: assets.add(o.value, "", "", -1) } })
}

test cannot_short_dollars() fail {
  out(
    3,
    fn(o) {
      Output { ..o, value: assets.add(o.value, dollar.policy, dollar.name, -1) }
    },
  )
}

test cannot_pay_someone_else() fail {
  out(
    1,
    fn(o) {
      Output {
        ..o,
        address: Address {
          payment_credential: VerificationKey(thief),
          stake_credential: None,
        },
      }
    },
  )
}

test cannot_take_the_staking() fail {
  out(
    1,
    fn(o) {
      Output {
        ..o,
        address: Address {
          payment_credential: VerificationKey(trader),
          stake_credential: Some(Inline(VerificationKey(thief))),
        },
      }
    },
  )
}

test cannot_drop_the_receipt() fail {
  out(1, fn(o) { Output { ..o, datum: NoDatum } })
}

test cannot_use_one_payment_twice() fail {
  let t = tx()
  expect [market, first, second, _third, ..rest] = t.outputs
  check(
    batch,
    Transaction { ..t, outputs: [market, first, second, first, ..rest] },
  )
}

test cannot_swap_two_payouts() fail {
  let t = tx()
  expect [market, first, second, third, ..rest] = t.outputs
  check(
    batch,
    Transaction { ..t, outputs: [market, third, second, first, ..rest] },
  )
}

test cannot_skim_the_fee() fail {
  // Three orders at 1,000 each is more than this network fee.
  check(batch, Transaction { ..tx(), fee: 2_999 })
}

test can_share_the_exact_fee() {
  check(batch, Transaction { ..tx(), fee: 3_000 })
}

test cannot_charge_past_the_allowance() fail {
  let dear = Batch { ..batch, fee: 100_001 }
  check(dear, Transaction { ..batch_tx(rows, 99_800, dear), fee: 900_000 })
}

test cannot_pay_a_trader_to_trade() fail {
  let odd = Batch { ..batch, fee: -1 }
  check(odd, batch_tx(rows, 99_800, odd))
}

// Bending an order

test cannot_change_what_is_left() fail {
  expect Some(row) = list.at(rows, 1)
  out(2, keep(order_cell(row, 9, 99_000)))
}

test cannot_change_the_owner() fail {
  expect Some(row) = list.at(rows, 1)
  expect Order { payout, market, side, limit, .. } = order_cell(row, 10, 99_000)
  out(
    2,
    keep(
      Order {
        owner: thief,
        payout,
        market,
        side,
        limit,
        lots: 10,
        fee_left: 99_000,
      },
    ),
  )
}

test cannot_keep_the_fee_allowance_quiet() fail {
  expect Some(row) = list.at(rows, 1)
  out(2, keep(order_cell(row, 10, 100_000)))
}

test cannot_move_an_open_order() fail {
  out(2, fn(o) { Output { ..o, address: home_address } })
}

test cannot_weigh_down_an_open_order() fail {
  out(2, fn(o) { Output { ..o, reference_script: Some(book_hash) } })
}

test cannot_fill_an_order_that_cannot_pay() fail {
  into(
    2,
    fn(o) {
      Output {
        ..o,
        value: assets.add(o.value, dollar.policy, dollar.name, -4_000_000),
      }
    },
  )
}

// The price

test cannot_go_past_a_limit() fail {
  let high = Batch { ..batch, price: 100_100, buys: nobody }
  accepts(rows, 99_800, high)
}

test cannot_pick_a_kinder_price() fail {
  // Everyone is filled anywhere from 99,000 to 100,000. Only the last price will do.
  let pair = [
    Row { side: Sell, limit: 99_000, lots: 5, filled: 5 },
    Row { side: Buy, limit: 100_000, lots: 5, filled: 5 },
  ]
  accepts(
    pair,
    99_500,
    Batch { price: 99_600, fee: 0, market: 0, buys: nobody, sells: nobody },
  )
}

test the_last_price_holds_when_it_can() {
  let pair = [
    Row { side: Sell, limit: 99_000, lots: 5, filled: 5 },
    Row { side: Buy, limit: 100_000, lots: 5, filled: 5 },
  ]
  accepts(
    pair,
    99_500,
    Batch { price: 99_500, fee: 0, market: 0, buys: nobody, sells: nobody },
  )
}

test cannot_use_a_price_between_steps() fail {
  let pair = [
    Row { side: Sell, limit: 99_000, lots: 5, filled: 5 },
    Row { side: Buy, limit: 100_000, lots: 5, filled: 5 },
  ]
  accepts(
    pair,
    99_550,
    Batch { price: 99_550, fee: 0, market: 0, buys: nobody, sells: nobody },
  )
}

test cannot_trade_nothing() fail {
  accepts(
    [],
    100_000,
    Batch { price: 100_000, fee: 0, market: 0, buys: nobody, sells: nobody },
  )
}

// Shares at the price

const level =
  [
    Row { side: Sell, limit: 99_000, lots: 10, filled: 10 },
    Row { side: Buy, limit: 100_000, lots: 10, filled: 5 },
    Row { side: Buy, limit: 100_000, lots: 10, filled: 5 },
  ]

test equals_share_equally() {
  accepts(
    level,
    100_000,
    Batch { ..batch, buys: Share { traded: 10, asked: 20, spare: 0 } },
  )
}

test cannot_favour_one_of_two_equals() fail {
  accepts(
    [
      Row { side: Sell, limit: 99_000, lots: 10, filled: 10 },
      Row { side: Buy, limit: 100_000, lots: 10, filled: 10 },
      Row { side: Buy, limit: 100_000, lots: 10, filled: 0 },
    ],
    100_000,
    Batch { ..batch, buys: Share { traded: 10, asked: 20, spare: 0 } },
  )
}

test cannot_lie_about_how_much_was_asked() fail {
  accepts(
    [
      Row { side: Sell, limit: 99_000, lots: 10, filled: 10 },
      Row { side: Buy, limit: 100_000, lots: 20, filled: 10 },
    ],
    100_000,
    Batch { ..batch, buys: Share { traded: 5, asked: 10, spare: 0 } },
  )
}

test cannot_trade_an_order_backwards() fail {
  // A negative share would make a part-filled buyer sell back what it had bought.
  accepts(
    [
      Row { side: Buy, limit: 100_100, lots: 15, filled: 15 },
      Row { side: Buy, limit: 100_000, lots: 10, filled: -5 },
      Row { side: Sell, limit: 99_000, lots: 10, filled: 10 },
    ],
    100_000,
    Batch { ..batch, buys: Share { traded: -5, asked: 10, spare: 0 } },
  )
}

test cannot_fill_beyond_the_size() fail {
  accepts(
    [
      Row { side: Sell, limit: 99_000, lots: 20, filled: 20 },
      Row { side: Buy, limit: 100_000, lots: 10, filled: 20 },
    ],
    100_000,
    Batch { ..batch, buys: Share { traded: 20, asked: 10, spare: 0 } },
  )
}

// The market

test cannot_go_early() fail {
  check(
    batch,
    Transaction { ..tx(), validity_range: interval.between(49_999, 9_000_000) },
  )
}

test cannot_leave_the_start_open() fail {
  check(
    batch,
    Transaction { ..tx(), validity_range: interval.before(9_000_000) },
  )
}

test cannot_shorten_the_gap() fail {
  out(0, fn(_o) { market_box(100_000, 5, 69_999) })
}

test cannot_misreport_the_price() fail {
  out(0, fn(_o) { market_box(99_900, 5, 70_000) })
}

test cannot_skip_a_batch_number() fail {
  out(0, fn(_o) { market_box(100_000, 6, 70_000) })
}

test cannot_walk_off_with_the_market() fail {
  out(0, fn(o) { Output { ..o, address: home_address } })
}

test cannot_drain_the_market_box() fail {
  out(0, fn(o) { Output { ..o, value: assets.add(o.value, "", "", -1) } })
}

test cannot_swap_the_dollar_for_a_fake() fail {
  let fake: Cell = Market {
    base: helpers.ada,
    quote: AssetId { policy: thief, name: "tUSD" },
    lot: 1_000_000,
    tick: 100,
    last_price: 100_000,
    batch: 5,
    not_before: 70_000,
    gap: 10_000,
  }
  out(0, keep(fake))
}

/// A made-up market at the right address still cannot touch orders that name the real one.
test cannot_use_a_fake_market() fail {
  into(
    0,
    fn(o) {
      Output {
        ..o,
        value: assets.from_lovelace(3_000_000)
          |> assets.add(thief, "M", 1),
      }
    },
  )
}

/// Orders cannot be slipped past by running the check on a market somewhere else.
test cannot_settle_from_another_address() fail {
  let elsewhere = Address {
    payment_credential: Script(thief),
    stake_credential: None,
  }
  let t = tx()
  check(
    batch,
    Transaction {
      ..t,
      inputs: swap(
        t.inputs,
        0,
        fn(i) {
          Input { ..i, output: Output { ..i.output, address: elsewhere } }
        },
      ),
      outputs: swap(t.outputs, 0, fn(o) { Output { ..o, address: elsewhere } }),
    },
  )
}

test cannot_hide_an_extra_order() fail {
  let t = tx()
  let extra = Input {
    output_reference: at(400),
    output: order_box(Row { side: Sell, limit: 99_000, lots: 9, filled: 0 }),
  }
  check(
    batch,
    Transaction {
      ..t,
      inputs: list.concat(
        list.take(t.inputs, 4),
        [extra, ..list.drop(t.inputs, 4)],
      ),
    },
  )
}

test cannot_bring_another_contract() fail {
  let t = tx()
  let odd = purse(5_000_000)
  let extra = Input {
    output_reference: at(950),
    output: Output {
      ..odd,
      address: Address {
        payment_credential: Script(thief),
        stake_credential: None,
      },
    },
  }
  check(batch, Transaction { ..t, inputs: list.concat(t.inputs, [extra]) })
}

// Each order's own lock

fn lock(action, signers, withdrawals) -> Bool {
  let row = Row { side: Sell, limit: 99_000, lots: 9, filled: 0 }
  let data: Data = order_cell(row, 9, 0)
  book.order.spend(
    settle_hash,
    Some(data),
    action,
    at(1),
    Transaction { ..placeholder, extra_signatories: signers, withdrawals },
  )
}

test the_owner_can_cancel() {
  lock(Cancel, [trader], [])
}

test nobody_else_can_cancel() fail {
  lock(Cancel, [thief], [])
}

test cannot_cancel_unsigned() fail {
  lock(Cancel, [], [Pair(Script(settle_hash), 0)])
}

test cannot_settle_without_the_check() fail {
  lock(Settle, [trader], [])
}

test cannot_settle_with_another_check() fail {
  lock(Settle, [], [Pair(Script(thief), 0)])
}

test settles_with_the_check() {
  lock(Settle, [], [Pair(Script(settle_hash), 0)])
}

test the_market_cannot_be_cancelled() fail {
  let data: Data = market_cell(100_000, 0, 0)
  book.order.spend(
    settle_hash,
    Some(data),
    Cancel,
    at(0),
    Transaction { ..placeholder, extra_signatories: [trader, thief] },
  )
}

// Opening a market

const policy = #"77777777777777777777777777777777777777777777777777777777"

fn opening(with: fn(Output) -> Output, seeds: List<Int>, count: Int) -> Bool {
  let seed: OutputReference = at(3)
  let name = blake2b_256(builtin.serialise_data(seed))
  let data: Data = market_cell(100_000, 0, 0)
  let first = Output {
    address: book_address,
    value: assets.from_lovelace(3_000_000)
      |> assets.add(policy, name, 1),
    datum: InlineDatum(data),
    reference_script: None,
  }
  book.market.mint(
    book_hash,
    seed,
    policy,
    Transaction {
      ..placeholder,
      inputs: list.map(
        seeds,
        fn(i) { Input { output_reference: at(i), output: purse(9_000_000) } },
      ),
      outputs: [with(first)],
      mint: assets.from_asset(policy, name, count),
    },
  )
}

test a_market_can_open() {
  opening(fn(o) { o }, [3], 1)
}

test cannot_open_the_same_market_again() fail {
  opening(fn(o) { o }, [4], 1)
}

test cannot_make_two_market_tokens() fail {
  opening(fn(o) { o }, [3], 2)
}

test cannot_open_away_from_the_book() fail {
  opening(fn(o) { Output { ..o, address: home_address } }, [3], 1)
}

test cannot_open_part_way_through() fail {
  opening(keep(market_cell(100_000, 7, 0)), [3], 1)
}

test cannot_open_off_the_price_steps() fail {
  opening(keep(market_cell(100_050, 0, 0)), [3], 1)
}

// Each of these breaks exactly one rule, with everything else made to look right

test cannot_settle_an_order_kept_elsewhere() fail {
  into(
    1,
    fn(o) {
      Output {
        ..o,
        address: Address {
          payment_credential: Script(thief),
          stake_credential: None,
        },
      }
    },
  )
}

test cannot_settle_an_order_for_another_market() fail {
  expect Order { owner, payout, side, limit, lots, fee_left, .. } =
    order_cell(Row { side: Sell, limit: 99_000, lots: 10, filled: 10 }, 10, 100_000)
  into(
    1,
    keep(
      Order {
        owner,
        payout,
        market: AssetId { policy: thief, name: "M" },
        side,
        limit,
        lots,
        fee_left,
      },
    ),
  )
}

test cannot_charge_a_buyer_more_than_its_limit() fail {
  accepts(
    [
      Row { side: Sell, limit: 99_000, lots: 5, filled: 5 },
      Row { side: Buy, limit: 99_900, lots: 5, filled: 5 },
    ],
    100_000,
    Batch { price: 100_000, fee: 0, market: 0, buys: nobody, sells: nobody },
  )
}

test cannot_pay_a_seller_less_than_its_limit() fail {
  accepts(
    [
      Row { side: Sell, limit: 100_100, lots: 5, filled: 5 },
      Row { side: Buy, limit: 101_000, lots: 5, filled: 5 },
    ],
    100_000,
    Batch { price: 100_000, fee: 0, market: 0, buys: nobody, sells: nobody },
  )
}

test cannot_use_a_market_with_two_tokens() fail {
  let t = tx()
  let more =
    fn(o: Output) {
      Output { ..o, value: assets.add(o.value, token.policy, token.name, 1) }
    }
  check(
    batch,
    Transaction {
      ..t,
      inputs: swap(
        t.inputs,
        0,
        fn(i) { Input { ..i, output: more(i.output) } },
      ),
      outputs: swap(t.outputs, 0, more),
    },
  )
}

test cannot_go_early_and_say_so() fail {
  let t = tx()
  check(
    batch,
    Transaction {
      ..t,
      validity_range: interval.between(49_999, 9_000_000),
      outputs: swap(t.outputs, 0, fn(_o) { market_box(100_000, 5, 59_999) }),
    },
  )
}

test cannot_buy_more_than_is_sold() fail {
  accepts(
    [
      Row { side: Sell, limit: 99_000, lots: 5, filled: 5 },
      Row { side: Buy, limit: 101_000, lots: 9, filled: 9 },
    ],
    100_000,
    Batch { price: 100_000, fee: 0, market: 0, buys: nobody, sells: nobody },
  )
}

test cannot_slip_in_a_spare_lot() fail {
  accepts(
    [
      Row { side: Sell, limit: 99_000, lots: 6, filled: 6 },
      Row { side: Buy, limit: 100_000, lots: 10, filled: 6 },
    ],
    100_000,
    Batch { ..batch, buys: Share { traded: 5, asked: 10, spare: 1 } },
  )
}

test cannot_inflate_what_was_asked() fail {
  accepts(
    [
      Row { side: Sell, limit: 99_000, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100_000, lots: 3, filled: 1 },
      Row { side: Buy, limit: 100_000, lots: 3, filled: 0 },
    ],
    100_000,
    Batch { ..batch, buys: Share { traded: 1, asked: 100, spare: 1 } },
  )
}
