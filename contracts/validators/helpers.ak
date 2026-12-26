//// Builds whole transactions for the tests.

use aiken/collection/list
use aiken/collection/pairs
use aiken/crypto.{blake2b_256}
use aiken/builtin
use aiken/interval
use book.{
  AssetId, Batch, Buy, Cancel, Cell, Market, Order, Sell, Settle, Share, Side,
}
use cardano/address.{Address, Script, VerificationKey}
use cardano/assets
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}

pub type Row {
  side: Side,
  limit: Int,
  lots: Int,
  filled: Int,
}

pub const trader = #"11111111111111111111111111111111111111111111111111111111"

pub const thief = #"99999999999999999999999999999999999999999999999999999999"

pub const settle_hash =
  #"55555555555555555555555555555555555555555555555555555555"

pub const book_hash =
  #"66666666666666666666666666666666666666666666666666666666"

pub const token = AssetId {
    policy: #"22222222222222222222222222222222222222222222222222222222",
    name: "M",
  }

pub const dollar = AssetId {
    policy: #"44444444444444444444444444444444444444444444444444444444",
    name: "tUSD",
  }

pub const ada = AssetId { policy: "", name: "" }

pub const book_address =
  Address { payment_credential: Script(book_hash), stake_credential: None }

pub const home_address =
  Address {
    payment_credential: VerificationKey(trader),
    stake_credential: None,
  }

pub fn at(index: Int) -> OutputReference {
  OutputReference { transaction_id: #"aa", output_index: index }
}

pub fn market_cell(last: Int, batch: Int, not_before: Int) -> Cell {
  Market {
    base: ada,
    quote: dollar,
    lot: 1_000_000,
    tick: 100,
    last_price: last,
    batch,
    not_before,
    gap: 10_000,
  }
}

fn boxed(cell: Cell, value: assets.Value) -> Output {
  let data: Data = cell
  Output {
    address: book_address,
    value,
    datum: InlineDatum(data),
    reference_script: None,
  }
}

pub fn market_box(last: Int, batch: Int, not_before: Int) -> Output {
  boxed(
    market_cell(last, batch, not_before),
    assets.from_lovelace(3_000_000)
      |> assets.add(token.policy, token.name, 1),
  )
}

pub fn order_cell(row: Row, lots: Int, fee_left: Int) -> Cell {
  Order {
    owner: trader,
    payout: home_address,
    market: token,
    side: row.side,
    limit: row.limit,
    lots,
    fee_left,
  }
}

pub fn funds(row: Row) -> assets.Value {
  when row.side is {
    Buy ->
      assets.from_lovelace(3_000_000)
        |> assets.add(dollar.policy, dollar.name, row.limit * row.lots)
    Sell -> assets.from_lovelace(3_000_000 + row.lots * 1_000_000)
  }
}

pub fn order_box(row: Row) -> Output {
  boxed(order_cell(row, row.lots, 100_000), funds(row))
}

pub fn result(row: Row, index: Int, price: Int, each: Int) -> Output {
  let fee =
    if row.filled > 0 {
      each
    } else {
      0
    }
  let sign =
    when row.side is {
      Buy -> 1
      Sell -> -1
    }
  let value =
    funds(row)
      |> assets.add("", "", sign * row.filled * 1_000_000 - fee)
      |> assets.add(dollar.policy, dollar.name, -sign * row.filled * price)
  let left = row.lots - row.filled
  if left == 0 {
    let receipt: Data = at(index)
    Output {
      address: home_address,
      value,
      datum: InlineDatum(receipt),
      reference_script: None,
    }
  } else {
    boxed(order_cell(row, left, 100_000 - fee), value)
  }
}

pub fn purse(amount: Int) -> Output {
  Output {
    address: Address {
      payment_credential: VerificationKey(thief),
      stake_credential: None,
    },
    value: assets.from_lovelace(amount),
    datum: NoDatum,
    reference_script: None,
  }
}

/// A correct batch transaction: the market first, then each order, then the matcher's own ADA.
pub fn batch_tx(rows: List<Row>, last: Int, batch: Batch) -> Transaction {
  let inputs =
    list.indexed_map(
      rows,
      fn(i, row) { Input { output_reference: at(i + 1), output: order_box(row) } },
    )
  let outputs =
    list.indexed_map(
      rows,
      fn(i, row) { result(row, i + 1, batch.price, batch.fee) },
    )
  Transaction {
    ..placeholder,
    inputs: [
      Input { output_reference: at(0), output: market_box(last, 4, 50_000) },
      ..list.concat(
        inputs,
        [Input { output_reference: at(900), output: purse(50_000_000) }],
      )
    ],
    outputs: [
      market_box(batch.price, 5, 70_000),
      ..list.concat(outputs, [purse(49_900_000)])
    ],
    fee: 200_000,
    validity_range: interval.between(60_000, 9_000_000),
    withdrawals: [Pair(Script(settle_hash), 0)],
  }
}

pub fn check(batch: Batch, tx: Transaction) -> Bool {
  book.settle.withdraw(batch, Script(settle_hash), tx)
}

pub fn accepts(rows: List<Row>, last: Int, batch: Batch) -> Bool {
  check(batch, batch_tx(rows, last, batch))
}

/// The same work without the check, to measure what the check itself costs.
pub fn ready(rows: List<Row>, last: Int, batch: Batch) -> Bool {
  let tx = batch_tx(rows, last, batch)
  let data: Data = tx.outputs
  builtin.un_list_data(data) != []
}
