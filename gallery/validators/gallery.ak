//// A sale with nobody in the middle. The seller locks an NFT here with a price.
//// Anyone can take it by paying the seller in full in the same transaction, and
//// the seller can take it back at any time. The paper has no key and takes no cut.

use aiken/builtin
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use cardano/address.{Address, from_verification_key}
use cardano/assets.{from_asset, from_lovelace, lovelace_of, merge}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, find_input,
  placeholder,
}

pub type Listing {
  /// Where the money goes.
  seller: Address,
  /// Who can cancel.
  owner: VerificationKeyHash,
  /// In lovelace. The seller also gets back the ADA locked with the NFT.
  price: Int,
}

pub type Action {
  /// `payment` is the position of the output that pays the seller.
  Buy { payment: Int }
  Cancel
}

validator gallery {
  spend(
    datum: Option<Listing>,
    action: Action,
    own: OutputReference,
    tx: Transaction,
  ) {
    expect Some(listing) = datum
    when action is {
      Cancel -> list.has(tx.extra_signatories, listing.owner)
      Buy { payment } -> {
        expect Some(input) = find_input(tx.inputs, own)
        expect Some(paid) = list.at(tx.outputs, payment)
        // The payment names the listing it settles, so one payment can never
        // be counted for two sales.
        let settles: Data = own
        and {
          listing.price > 0,
          paid.address == listing.seller,
          paid.datum == InlineDatum(settles),
          lovelace_of(paid.value) >= listing.price + lovelace_of(
            input.output.value,
          ),
        }
      }
    }
  }

  else(_) {
    fail
  }
}

// Tests

/// The website builds this same data by hand, so its exact bytes are pinned here.
test the_websites_data_matches() {
  let data: Data = Listing {
    seller: Address {
      payment_credential: address.VerificationKey(seller_key),
      stake_credential: Some(address.Inline(address.VerificationKey(buyer_key))),
    },
    owner: seller_key,
    price: 50_000_000,
  }
  let buy: Data = Buy(0)
  let cancel: Data = Cancel
  let own: Data = reference(1)
  and {
    builtin.serialise_data(data) == #"d8799fd8799fd8799f581c11111111111111111111111111111111111111111111111111111111ffd8799fd8799fd8799f581c22222222222222222222222222222222222222222222222222222222ffffffff581c111111111111111111111111111111111111111111111111111111111a02faf080ff",
    builtin.serialise_data(buy) == #"d8799f00ff",
    builtin.serialise_data(cancel) == #"d87a80",
    builtin.serialise_data(own) == #"d8799f5820aa0000000000000000000000000000000000000000000000000000000000000001ff",
  }
}

const seller_key = #"11111111111111111111111111111111111111111111111111111111"

const buyer_key = #"22222222222222222222222222222222222222222222222222222222"

const listing =
  Listing {
    seller: from_verification_key(seller_key),
    owner: seller_key,
    price: 50_000_000,
  }

fn reference(index: Int) -> OutputReference {
  OutputReference {
    transaction_id: #"aa00000000000000000000000000000000000000000000000000000000000000",
    output_index: index,
  }
}

fn listed(index: Int) -> Input {
  Input {
    output_reference: reference(index),
    output: Output {
      address: address.from_script(
        #"33333333333333333333333333333333333333333333333333333333",
      ),
      value: from_lovelace(1_500_000)
        |> merge(
            from_asset(
              #"44444444444444444444444444444444444444444444444444444444",
              "Art",
              1,
            ),
          ),
      datum: InlineDatum(listing),
      reference_script: None,
    },
  }
}

fn payment(to: VerificationKeyHash, amount: Int, index: Int) -> Output {
  let settles: Data = reference(index)
  Output {
    address: from_verification_key(to),
    value: from_lovelace(amount),
    datum: InlineDatum(settles),
    reference_script: None,
  }
}

fn sale(inputs: List<Input>, outputs: List<Output>) -> Transaction {
  Transaction { ..placeholder, inputs, outputs }
}

fn spend(action: Action, index: Int, tx: Transaction) -> Bool {
  gallery.spend(Some(listing), action, reference(index), tx)
}

test buying_at_the_full_price() {
  spend(Buy(0), 0, sale([listed(0)], [payment(seller_key, 51_500_000, 0)]))
}

test paying_more_is_allowed() {
  spend(Buy(0), 0, sale([listed(0)], [payment(seller_key, 60_000_000, 0)]))
}

test underpaying_fails() {
  !spend(Buy(0), 0, sale([listed(0)], [payment(seller_key, 51_499_999, 0)]))
}

test keeping_the_sellers_deposit_fails() {
  !spend(Buy(0), 0, sale([listed(0)], [payment(seller_key, 50_000_000, 0)]))
}

test paying_someone_else_fails() {
  !spend(Buy(0), 0, sale([listed(0)], [payment(buyer_key, 51_500_000, 0)]))
}

test paying_without_naming_the_listing_fails() {
  let unnamed = Output { ..payment(seller_key, 51_500_000, 0), datum: NoDatum }
  !spend(Buy(0), 0, sale([listed(0)], [unnamed]))
}

test one_payment_cannot_buy_two() {
  let tx = sale([listed(0), listed(1)], [payment(seller_key, 51_500_000, 0)])
  spend(Buy(0), 0, tx) && !spend(Buy(0), 1, tx)
}

test two_payments_buy_two() {
  let tx = sale(
    [listed(0), listed(1)],
    [payment(seller_key, 51_500_000, 0), payment(seller_key, 51_500_000, 1)],
  )
  spend(Buy(0), 0, tx) && spend(Buy(1), 1, tx)
}

test pointing_at_a_missing_payment_fails() fail {
  spend(Buy(3), 0, sale([listed(0)], [payment(seller_key, 51_500_000, 0)]))
}

test the_seller_can_cancel() {
  spend(
    Cancel,
    0,
    Transaction {
      ..placeholder,
      inputs: [listed(0)],
      extra_signatories: [seller_key],
    },
  )
}

test nobody_else_can_cancel() {
  !spend(
    Cancel,
    0,
    Transaction {
      ..placeholder,
      inputs: [listed(0)],
      extra_signatories: [buyer_key],
    },
  )
}

test a_free_listing_cannot_be_taken() {
  let free = Listing { ..listing, price: 0 }
  !gallery.spend(
    Some(free),
    Buy(0),
    reference(0),
    sale([listed(0)], [payment(seller_key, 1_500_000, 0)]),
  )
}

test a_listing_without_a_datum_is_stuck() fail {
  gallery.spend(None, Cancel, reference(0), sale([listed(0)], []))
}
