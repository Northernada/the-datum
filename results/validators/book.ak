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
use aiken/crypto.{ScriptHash, blake2b_256}
use callover/rules.{Action, Batch, Cancel, Market, Order, Settle, settles}
use cardano/address.{Address, Credential, Script}
use cardano/assets.{PolicyId, quantity_of}
use cardano/transaction.{InlineDatum, OutputReference, Transaction}

validator settle {
  withdraw(batch: Batch, _account: Credential, tx: Transaction) {
    settles(batch, tx)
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
    let home = Address {
      payment_credential: Script(book),
      stake_credential: None,
    }
    expect [first, ..] = tx.outputs
    expect InlineDatum(raw) = first.datum
    expect Market { base, quote, lot, tick, last_price, batch, not_before, gap }
      = raw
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
