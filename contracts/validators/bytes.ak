//// Made by scripts/vectors.mjs. Do not edit.

use aiken/builtin
use callover/rules.{
  AssetId, Batch, Buy, Cancel, Market, Order, Sell, Settle, Share,
}
use cardano/address.{Address, Inline, VerificationKey}
use cardano/transaction.{OutputReference}

fn same(data: Data, bytes: ByteArray) -> Bool {
  builtin.serialise_data(data) == bytes
}

test the_app_writes_the_same_bytes() {
  let order: Data = Order {
    owner: #"11111111111111111111111111111111111111111111111111111111",
    payout: Address {
      payment_credential: VerificationKey(
        #"11111111111111111111111111111111111111111111111111111111",
      ),
      stake_credential: Some(
        Inline(
          VerificationKey(
            #"33333333333333333333333333333333333333333333333333333333",
          ),
        ),
      ),
    },
    market: AssetId {
      policy: #"22222222222222222222222222222222222222222222222222222222",
      name: #"4d",
    },
    side: Sell,
    limit: 263000,
    lots: 400,
    fee_left: 500000,
  }
  let market: Data = Market {
    base: AssetId { policy: "", name: "" },
    quote: AssetId {
      policy: #"44444444444444444444444444444444444444444444444444444444",
      name: #"55",
    },
    lot: 1000000,
    tick: 100,
    last_price: 263000,
    batch: 3,
    not_before: 1798310000000,
    gap: 10000,
  }
  let batch: Data = Batch {
    price: 263000,
    fee: 1000,
    market: 2,
    buys: Share { traded: 1, asked: 2, spare: 0 },
    sells: Share { traded: 0, asked: 0, spare: 0 },
  }
  let cancel: Data = Cancel
  let settle: Data = Settle
  let buy: Data = Buy
  let own: Data = OutputReference { transaction_id: #"aa", output_index: 7 }
  and {
    same(
      order,
      #"d87a9f581c11111111111111111111111111111111111111111111111111111111d8799fd8799f581c11111111111111111111111111111111111111111111111111111111ffd8799fd8799fd8799f581c33333333333333333333333333333333333333333333333333333333ffffffffd8799f581c22222222222222222222222222222222222222222222222222222222414dffd87a801a000403581901901a0007a120ff",
    ),
    same(
      market,
      #"d8799fd8799f4040ffd8799f581c444444444444444444444444444444444444444444444444444444444155ff1a000f424018641a00040358031b000001a2b3a0f580192710ff",
    ),
    same(batch, #"d8799f1a000403581903e802d8799f010200ffd8799f000000ffff"),
    same(cancel, #"d87980"),
    same(settle, #"d87a80"),
    same(buy, #"d87980"),
    same(own, #"d8799f41aa07ff"),
  }
}
