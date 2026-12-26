//// A sale with nobody in the middle. The seller locks an NFT here with a price.
//// Anyone can take it by paying the seller in full in the same transaction, and
//// the seller can take it back at any time. The paper has no key and takes no cut.

use aiken/builtin
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/fuzz
use cardano/address.{Address, from_verification_key}
use cardano/assets.{from_asset, from_lovelace, lovelace_of, merge}
use cardano/transaction.{
  DatumHash, InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, find_input,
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

// Attacks. Each one is something a thief might try.

const full = 51_500_000

fn buys(outputs: List<Output>) -> Bool {
  spend(Buy(0), 0, sale([listed(0)], outputs))
}

test attack_split_the_payment_in_two() {
  let half = payment(seller_key, 25_750_000, 0)
  !buys([half, half]) && !spend(Buy(1), 0, sale([listed(0)], [half, half]))
}

test attack_pay_in_worthless_tokens() {
  let junk =
    from_asset(
      #"55555555555555555555555555555555555555555555555555555555",
      "ADA",
      full,
    )
  let paid = payment(seller_key, 1_500_000, 0)
  !buys([Output { ..paid, value: merge(paid.value, junk) }])
}

test attack_name_the_same_place_in_another_transaction() {
  let other: Data =
    OutputReference {
      transaction_id: #"bb00000000000000000000000000000000000000000000000000000000000000",
      output_index: 0,
    }
  !buys([Output { ..payment(seller_key, full, 0), datum: InlineDatum(other) }])
}

test attack_name_the_listing_only_by_a_hash() {
  !buys([Output { ..payment(seller_key, full, 0), datum: DatumHash(#"00") }])
}

test attack_name_the_listing_inside_a_list() {
  let wrapped: Data = [reference(0), reference(1)]
  !buys([Output { ..payment(seller_key, full, 0), datum: InlineDatum(wrapped) }])
}

/// The seller's own key with the thief's staking part: the thief would get the rewards.
test attack_change_the_sellers_staking() {
  let mixed =
    Address {
      payment_credential: address.VerificationKey(seller_key),
      stake_credential: Some(address.Inline(address.VerificationKey(buyer_key))),
    }
  !buys([Output { ..payment(seller_key, full, 0), address: mixed }])
}

test attack_pay_a_contract_with_the_sellers_number() {
  let same = address.from_script(seller_key)
  !buys([Output { ..payment(seller_key, full, 0), address: same }])
}

test attack_a_listing_with_a_negative_price() {
  !gallery.spend(
    Some(Listing { ..listing, price: -50_000_000 }),
    Buy(0),
    reference(0),
    sale([listed(0)], [payment(seller_key, 0, 0)]),
  )
}

test attack_point_before_the_first_payment() fail {
  spend(Buy(-1), 0, sale([listed(0)], [payment(seller_key, full, 0)]))
}

test attack_only_look_at_the_listing() fail {
  spend(
    Buy(0),
    0,
    Transaction {
      ..placeholder,
      reference_inputs: [listed(0)],
      outputs: [payment(seller_key, full, 0)],
    },
  )
}

/// Buying one cheap piece must not open a dear one beside it.
test attack_cheap_piece_opens_a_dear_one() {
  let dear = Listing { ..listing, price: 900_000_000 }
  let tx = sale([listed(0), listed(1)], [payment(seller_key, full, 0)])
  spend(Buy(0), 0, tx) && !gallery.spend(Some(dear), Buy(0), reference(1), tx)
}

/// A listing may name one person to be paid and another who can cancel.
test attack_the_paid_person_is_not_the_owner() {
  let other = Listing { ..listing, owner: buyer_key }
  let signed_by = fn(who) {
    gallery.spend(
      Some(other),
      Cancel,
      reference(0),
      Transaction {
        ..placeholder,
        inputs: [listed(0)],
        extra_signatories: [who],
      },
    )
  }
  signed_by(buyer_key) && !signed_by(seller_key)
}

test attack_cancel_with_no_signature() {
  !spend(Cancel, 0, sale([listed(0)], []))
}

/// Known and harmless to the money: a buyer can add unwanted tokens to the payment.
test known_unwanted_tokens_can_ride_along() {
  let paid = payment(seller_key, full, 0)
  let junk =
    from_asset(
      #"55555555555555555555555555555555555555555555555555555555",
      "Junk",
      1,
    )
  buys([Output { ..paid, value: merge(paid.value, junk) }])
}

// Random cases

test random_only_the_full_price_buys(
  sample via fuzz.tuple(
    fuzz.int_between(1, 1_000_000_000_000),
    fuzz.int_between(-1_500_000, 1_500_000),
  ),
) {
  let (price, over) = sample
  gallery.spend(
    Some(Listing { ..listing, price }),
    Buy(0),
    reference(0),
    sale([listed(0)], [payment(seller_key, price + 1_500_000 + over, 0)]),
  ) == ( over >= 0 )
}

test random_each_payment_settles_only_its_own_listing(
  count via fuzz.int_between(2, 12),
) {
  let all = list.range(0, count - 1)
  let tx =
    sale(list.map(all, listed), list.map(all, fn(i) { payment(seller_key, full, i) }))
  list.all(
    all,
    fn(i) { list.all(all, fn(j) { spend(Buy(j), i, tx) == ( i == j ) }) },
  )
}

test random_strangers_cannot_cancel(who via fuzz.bytearray_fixed(28)) {
  !spend(
    Cancel,
    0,
    Transaction {
      ..placeholder,
      inputs: [listed(0)],
      extra_signatories: [who, buyer_key],
    },
  )
}

test random_strangers_cannot_be_paid(who via fuzz.bytearray_fixed(28)) {
  !buys([payment(who, full, 0)])
}

test random_missing_payments_never_buy(at via fuzz.int_between(1, 100_000)) fail {
  spend(Buy(at), 0, sale([listed(0)], [payment(seller_key, full, 0)]))
}
