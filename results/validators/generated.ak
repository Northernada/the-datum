//// Made by scripts/vectors.mjs. Do not edit.

use callover/helpers.{Row, accepts, ready}
use callover/rules.{Batch, Buy, Sell, Share}

test agrees_1() {
  accepts(
    [
      Row { side: Buy, limit: 100500, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100500, lots: 4, filled: 4 },
      Row { side: Sell, limit: 100500, lots: 8, filled: 4 },
      Row { side: Sell, limit: 100500, lots: 5, filled: 1 },
    ],
    100900,
    Batch {
      price: 100500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 5, asked: 5, spare: 0 },
      sells: Share { traded: 5, asked: 13, spare: 1 },
    },
  )
}

test refuses_1() fail {
  accepts(
    [
      Row { side: Buy, limit: 100500, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100500, lots: 4, filled: 4 },
      Row { side: Sell, limit: 100500, lots: 8, filled: 4 },
      Row { side: Sell, limit: 100500, lots: 5, filled: 1 },
    ],
    100900,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 5, asked: 5, spare: 0 },
      sells: Share { traded: 5, asked: 13, spare: 1 },
    },
  )
}

test agrees_2() {
  accepts(
    [
      Row { side: Sell, limit: 100800, lots: 6, filled: 3 },
      Row { side: Buy, limit: 100900, lots: 8, filled: 8 },
      Row { side: Sell, limit: 99300, lots: 1, filled: 1 },
      Row { side: Sell, limit: 100200, lots: 4, filled: 4 },
    ],
    101500,
    Batch {
      price: 100800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 6, spare: 0 },
    },
  )
}

test refuses_2() fail {
  accepts(
    [
      Row { side: Sell, limit: 100800, lots: 6, filled: 3 },
      Row { side: Buy, limit: 100900, lots: 8, filled: 7 },
      Row { side: Sell, limit: 99300, lots: 1, filled: 1 },
      Row { side: Sell, limit: 100200, lots: 4, filled: 4 },
    ],
    101500,
    Batch {
      price: 100800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 6, spare: 0 },
    },
  )
}

test agrees_3() {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100200, lots: 3, filled: 1 },
    ],
    99000,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 1, asked: 3, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_3() fail {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100200, lots: 3, filled: 1 },
    ],
    99000,
    Batch {
      price: 100100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 1, asked: 3, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_4() {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99800, lots: 7, filled: 5 },
      Row { side: Buy, limit: 100500, lots: 3, filled: 3 },
    ],
    100300,
    Batch {
      price: 99800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 5, asked: 7, spare: 0 },
    },
  )
}

test refuses_4() fail {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99800, lots: 7, filled: 5 },
      Row { side: Buy, limit: 100500, lots: 3, filled: 3 },
    ],
    100300,
    Batch {
      price: 99900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 5, asked: 7, spare: 0 },
    },
  )
}

test agrees_5() {
  accepts(
    [
      Row { side: Buy, limit: 99900, lots: 9, filled: 7 },
      Row { side: Buy, limit: 100700, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99600, lots: 9, filled: 9 },
    ],
    100300,
    Batch {
      price: 99900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_5() fail {
  accepts(
    [
      Row { side: Buy, limit: 99900, lots: 9, filled: 7 },
      Row { side: Buy, limit: 100700, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99600, lots: 9, filled: 8 },
    ],
    100300,
    Batch {
      price: 99900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_6() {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 7, filled: 7 },
      Row { side: Buy, limit: 100700, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99100, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99500, lots: 8, filled: 8 },
      Row { side: Sell, limit: 99700, lots: 7, filled: 0 },
      Row { side: Buy, limit: 100800, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99600, lots: 2, filled: 2 },
      Row { side: Buy, limit: 100900, lots: 3, filled: 3 },
    ],
    100200,
    Batch {
      price: 99700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 7, spare: 0 },
    },
  )
}

test refuses_6() fail {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 7, filled: 7 },
      Row { side: Buy, limit: 100700, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99100, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99500, lots: 8, filled: 8 },
      Row { side: Sell, limit: 99700, lots: 7, filled: 0 },
      Row { side: Buy, limit: 100800, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99600, lots: 2, filled: 2 },
      Row { side: Buy, limit: 100900, lots: 3, filled: 3 },
    ],
    100200,
    Batch {
      price: 99600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 7, spare: 0 },
    },
  )
}

test agrees_7() {
  accepts(
    [
      Row { side: Sell, limit: 99700, lots: 3, filled: 0 },
      Row { side: Sell, limit: 99500, lots: 5, filled: 5 },
      Row { side: Buy, limit: 100500, lots: 5, filled: 5 },
    ],
    100100,
    Batch {
      price: 99700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 3, spare: 0 },
    },
  )
}

test refuses_7() fail {
  accepts(
    [
      Row { side: Sell, limit: 99700, lots: 3, filled: 0 },
      Row { side: Sell, limit: 99500, lots: 5, filled: 4 },
      Row { side: Buy, limit: 100500, lots: 5, filled: 5 },
    ],
    100100,
    Batch {
      price: 99700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 3, spare: 0 },
    },
  )
}

test agrees_8() {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99100, lots: 3, filled: 3 },
      Row { side: Buy, limit: 99600, lots: 5, filled: 5 },
    ],
    100800,
    Batch {
      price: 99600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 5, asked: 5, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_8() fail {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99100, lots: 3, filled: 3 },
      Row { side: Buy, limit: 99600, lots: 5, filled: 4 },
    ],
    100800,
    Batch {
      price: 99600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 5, asked: 5, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_9() {
  accepts(
    [
      Row { side: Buy, limit: 100400, lots: 9, filled: 2 },
      Row { side: Buy, limit: 100500, lots: 3, filled: 3 },
      Row { side: Sell, limit: 100000, lots: 5, filled: 5 },
    ],
    100100,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_9() fail {
  accepts(
    [
      Row { side: Buy, limit: 100400, lots: 9, filled: 2 },
      Row { side: Buy, limit: 100500, lots: 3, filled: 3 },
      Row { side: Sell, limit: 100000, lots: 5, filled: 5 },
    ],
    100100,
    Batch {
      price: 100300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_10() {
  accepts(
    [
      Row { side: Sell, limit: 100800, lots: 8, filled: 6 },
      Row { side: Buy, limit: 100800, lots: 6, filled: 6 },
    ],
    99500,
    Batch {
      price: 100800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 6, asked: 6, spare: 0 },
      sells: Share { traded: 6, asked: 8, spare: 0 },
    },
  )
}

test refuses_10() fail {
  accepts(
    [
      Row { side: Sell, limit: 100800, lots: 8, filled: 6 },
      Row { side: Buy, limit: 100800, lots: 6, filled: 5 },
    ],
    99500,
    Batch {
      price: 100800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 6, asked: 6, spare: 0 },
      sells: Share { traded: 6, asked: 8, spare: 0 },
    },
  )
}

test agrees_11() {
  accepts(
    [
      Row { side: Buy, limit: 99700, lots: 5, filled: 5 },
      Row { side: Sell, limit: 99100, lots: 4, filled: 0 },
      Row { side: Buy, limit: 100000, lots: 4, filled: 4 },
      Row { side: Sell, limit: 99000, lots: 9, filled: 9 },
    ],
    100700,
    Batch {
      price: 99100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 4, spare: 0 },
    },
  )
}

test refuses_11() fail {
  accepts(
    [
      Row { side: Buy, limit: 99700, lots: 5, filled: 5 },
      Row { side: Sell, limit: 99100, lots: 4, filled: 0 },
      Row { side: Buy, limit: 100000, lots: 4, filled: 4 },
      Row { side: Sell, limit: 99000, lots: 9, filled: 9 },
    ],
    100700,
    Batch {
      price: 99200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 4, spare: 0 },
    },
  )
}

test agrees_12() {
  accepts(
    [
      Row { side: Buy, limit: 100500, lots: 6, filled: 6 },
      Row { side: Buy, limit: 99700, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99100, lots: 8, filled: 8 },
      Row { side: Sell, limit: 99000, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99100, lots: 3, filled: 3 },
    ],
    100600,
    Batch {
      price: 99700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 7, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_12() fail {
  accepts(
    [
      Row { side: Buy, limit: 100500, lots: 6, filled: 6 },
      Row { side: Buy, limit: 99700, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99100, lots: 8, filled: 8 },
      Row { side: Sell, limit: 99000, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99100, lots: 3, filled: 3 },
    ],
    100600,
    Batch {
      price: 99800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 7, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_13() {
  accepts(
    [
      Row { side: Buy, limit: 100200, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100600, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99700, lots: 9, filled: 8 },
    ],
    98500,
    Batch {
      price: 99700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 8, asked: 9, spare: 0 },
    },
  )
}

test refuses_13() fail {
  accepts(
    [
      Row { side: Buy, limit: 100200, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100600, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99700, lots: 9, filled: 7 },
    ],
    98500,
    Batch {
      price: 99700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 8, asked: 9, spare: 0 },
    },
  )
}

test agrees_14() {
  accepts(
    [
      Row { side: Buy, limit: 100300, lots: 8, filled: 8 },
      Row { side: Sell, limit: 100300, lots: 5, filled: 5 },
      Row { side: Sell, limit: 100100, lots: 3, filled: 3 },
    ],
    101400,
    Batch {
      price: 100300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 8, asked: 8, spare: 0 },
      sells: Share { traded: 5, asked: 5, spare: 0 },
    },
  )
}

test refuses_14() fail {
  accepts(
    [
      Row { side: Buy, limit: 100300, lots: 8, filled: 8 },
      Row { side: Sell, limit: 100300, lots: 5, filled: 5 },
      Row { side: Sell, limit: 100100, lots: 3, filled: 2 },
    ],
    101400,
    Batch {
      price: 100300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 8, asked: 8, spare: 0 },
      sells: Share { traded: 5, asked: 5, spare: 0 },
    },
  )
}

test agrees_15() {
  accepts(
    [
      Row { side: Sell, limit: 100200, lots: 8, filled: 6 },
      Row { side: Sell, limit: 100200, lots: 1, filled: 0 },
      Row { side: Sell, limit: 99100, lots: 9, filled: 9 },
      Row { side: Buy, limit: 100800, lots: 9, filled: 9 },
      Row { side: Buy, limit: 100500, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99900, lots: 1, filled: 1 },
    ],
    101500,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 6, asked: 9, spare: 1 },
    },
  )
}

test agrees_16() {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100000, lots: 1, filled: 0 },
      Row { side: Buy, limit: 100900, lots: 1, filled: 1 },
    ],
    99800,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 1, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_15() fail {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100000, lots: 1, filled: 0 },
      Row { side: Buy, limit: 100900, lots: 1, filled: 0 },
    ],
    99800,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 1, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_17() {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 8, filled: 7 },
      Row { side: Sell, limit: 99000, lots: 7, filled: 7 },
    ],
    100700,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 8, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_16() fail {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 8, filled: 6 },
      Row { side: Sell, limit: 99000, lots: 7, filled: 7 },
    ],
    100700,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 8, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_18() {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99300, lots: 7, filled: 3 },
    ],
    99000,
    Batch {
      price: 99300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 7, spare: 0 },
    },
  )
}

test refuses_17() fail {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99300, lots: 7, filled: 3 },
    ],
    99000,
    Batch {
      price: 99200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 7, spare: 0 },
    },
  )
}

test agrees_19() {
  accepts(
    [
      Row { side: Buy, limit: 100600, lots: 9, filled: 7 },
      Row { side: Sell, limit: 100200, lots: 7, filled: 7 },
    ],
    98700,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_18() fail {
  accepts(
    [
      Row { side: Buy, limit: 100600, lots: 9, filled: 6 },
      Row { side: Sell, limit: 100200, lots: 7, filled: 7 },
    ],
    98700,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_20() {
  accepts(
    [
      Row { side: Buy, limit: 100800, lots: 9, filled: 1 },
      Row { side: Buy, limit: 101000, lots: 8, filled: 8 },
      Row { side: Sell, limit: 99500, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99500, lots: 7, filled: 7 },
    ],
    99600,
    Batch {
      price: 100800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 1, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_19() fail {
  accepts(
    [
      Row { side: Buy, limit: 100800, lots: 9, filled: 1 },
      Row { side: Buy, limit: 101000, lots: 8, filled: 8 },
      Row { side: Sell, limit: 99500, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99500, lots: 7, filled: 6 },
    ],
    99600,
    Batch {
      price: 100800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 1, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_21() {
  accepts(
    [
      Row { side: Sell, limit: 100000, lots: 7, filled: 7 },
      Row { side: Buy, limit: 101000, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99300, lots: 6, filled: 6 },
      Row { side: Buy, limit: 100600, lots: 7, filled: 7 },
      Row { side: Buy, limit: 100100, lots: 3, filled: 1 },
      Row { side: Buy, limit: 100700, lots: 3, filled: 3 },
    ],
    100600,
    Batch {
      price: 100100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 1, asked: 3, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_20() fail {
  accepts(
    [
      Row { side: Sell, limit: 100000, lots: 7, filled: 7 },
      Row { side: Buy, limit: 101000, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99300, lots: 6, filled: 5 },
      Row { side: Buy, limit: 100600, lots: 7, filled: 7 },
      Row { side: Buy, limit: 100100, lots: 3, filled: 1 },
      Row { side: Buy, limit: 100700, lots: 3, filled: 3 },
    ],
    100600,
    Batch {
      price: 100100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 1, asked: 3, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_22() {
  accepts(
    [
      Row { side: Buy, limit: 99800, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99800, lots: 6, filled: 6 },
      Row { side: Buy, limit: 101000, lots: 9, filled: 9 },
      Row { side: Sell, limit: 99800, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99500, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100300, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99200, lots: 6, filled: 6 },
    ],
    99900,
    Batch {
      price: 99800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 6, asked: 6, spare: 0 },
      sells: Share { traded: 12, asked: 12, spare: 0 },
    },
  )
}

test refuses_21() fail {
  accepts(
    [
      Row { side: Buy, limit: 99800, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99800, lots: 6, filled: 6 },
      Row { side: Buy, limit: 101000, lots: 9, filled: 9 },
      Row { side: Sell, limit: 99800, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99500, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100300, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99200, lots: 6, filled: 6 },
    ],
    99900,
    Batch {
      price: 99900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 6, asked: 6, spare: 0 },
      sells: Share { traded: 12, asked: 12, spare: 0 },
    },
  )
}

test agrees_23() {
  accepts(
    [
      Row { side: Buy, limit: 100900, lots: 9, filled: 2 },
      Row { side: Sell, limit: 100400, lots: 2, filled: 2 },
    ],
    101300,
    Batch {
      price: 100900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_22() fail {
  accepts(
    [
      Row { side: Buy, limit: 100900, lots: 9, filled: 2 },
      Row { side: Sell, limit: 100400, lots: 2, filled: 1 },
    ],
    101300,
    Batch {
      price: 100900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_24() {
  accepts(
    [
      Row { side: Buy, limit: 100900, lots: 8, filled: 7 },
      Row { side: Sell, limit: 100400, lots: 7, filled: 7 },
    ],
    98600,
    Batch {
      price: 100900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 8, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_23() fail {
  accepts(
    [
      Row { side: Buy, limit: 100900, lots: 8, filled: 7 },
      Row { side: Sell, limit: 100400, lots: 7, filled: 6 },
    ],
    98600,
    Batch {
      price: 100900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 7, asked: 8, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_25() {
  accepts(
    [
      Row { side: Buy, limit: 100700, lots: 8, filled: 2 },
      Row { side: Sell, limit: 99800, lots: 2, filled: 2 },
    ],
    101200,
    Batch {
      price: 100700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 8, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_24() fail {
  accepts(
    [
      Row { side: Buy, limit: 100700, lots: 8, filled: 1 },
      Row { side: Sell, limit: 99800, lots: 2, filled: 2 },
    ],
    101200,
    Batch {
      price: 100700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 8, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_26() {
  accepts(
    [
      Row { side: Buy, limit: 101000, lots: 4, filled: 4 },
      Row { side: Sell, limit: 99300, lots: 8, filled: 4 },
    ],
    100300,
    Batch {
      price: 99300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 4, asked: 8, spare: 0 },
    },
  )
}

test refuses_25() fail {
  accepts(
    [
      Row { side: Buy, limit: 101000, lots: 4, filled: 4 },
      Row { side: Sell, limit: 99300, lots: 8, filled: 4 },
    ],
    100300,
    Batch {
      price: 99400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 4, asked: 8, spare: 0 },
    },
  )
}

test agrees_27() {
  accepts(
    [
      Row { side: Sell, limit: 100400, lots: 4, filled: 4 },
      Row { side: Sell, limit: 99400, lots: 2, filled: 2 },
      Row { side: Buy, limit: 100800, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100400, lots: 4, filled: 3 },
    ],
    99700,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 3, asked: 4, spare: 0 },
      sells: Share { traded: 4, asked: 4, spare: 0 },
    },
  )
}

test refuses_26() fail {
  accepts(
    [
      Row { side: Sell, limit: 100400, lots: 4, filled: 3 },
      Row { side: Sell, limit: 99400, lots: 2, filled: 2 },
      Row { side: Buy, limit: 100800, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100400, lots: 4, filled: 3 },
    ],
    99700,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 3, asked: 4, spare: 0 },
      sells: Share { traded: 4, asked: 4, spare: 0 },
    },
  )
}

test agrees_28() {
  accepts(
    [
      Row { side: Sell, limit: 99000, lots: 2, filled: 2 },
      Row { side: Buy, limit: 100400, lots: 7, filled: 4 },
      Row { side: Sell, limit: 100200, lots: 2, filled: 2 },
    ],
    100200,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 4, asked: 7, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_27() fail {
  accepts(
    [
      Row { side: Sell, limit: 99000, lots: 2, filled: 1 },
      Row { side: Buy, limit: 100400, lots: 7, filled: 4 },
      Row { side: Sell, limit: 100200, lots: 2, filled: 2 },
    ],
    100200,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 4, asked: 7, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_29() {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 1, filled: 1 },
      Row { side: Sell, limit: 100000, lots: 6, filled: 6 },
      Row { side: Buy, limit: 100200, lots: 8, filled: 8 },
      Row { side: Sell, limit: 99300, lots: 7, filled: 7 },
      Row { side: Buy, limit: 100200, lots: 7, filled: 6 },
    ],
    100000,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 14, asked: 15, spare: 1 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_28() fail {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 1, filled: 1 },
      Row { side: Sell, limit: 100000, lots: 6, filled: 6 },
      Row { side: Buy, limit: 100200, lots: 8, filled: 7 },
      Row { side: Sell, limit: 99300, lots: 7, filled: 7 },
      Row { side: Buy, limit: 100200, lots: 7, filled: 6 },
    ],
    100000,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 14, asked: 15, spare: 1 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_30() {
  accepts(
    [
      Row { side: Buy, limit: 100700, lots: 3, filled: 3 },
      Row { side: Sell, limit: 100200, lots: 9, filled: 1 },
      Row { side: Sell, limit: 99100, lots: 2, filled: 2 },
    ],
    99600,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 9, spare: 0 },
    },
  )
}

test refuses_29() fail {
  accepts(
    [
      Row { side: Buy, limit: 100700, lots: 3, filled: 3 },
      Row { side: Sell, limit: 100200, lots: 9, filled: 0 },
      Row { side: Sell, limit: 99100, lots: 2, filled: 2 },
    ],
    99600,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 9, spare: 0 },
    },
  )
}

test agrees_31() {
  accepts(
    [
      Row { side: Buy, limit: 100700, lots: 9, filled: 9 },
      Row { side: Sell, limit: 99700, lots: 5, filled: 5 },
      Row { side: Sell, limit: 99700, lots: 4, filled: 4 },
      Row { side: Buy, limit: 100600, lots: 1, filled: 1 },
      Row { side: Sell, limit: 100200, lots: 8, filled: 1 },
    ],
    101100,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 8, spare: 0 },
    },
  )
}

test refuses_30() fail {
  accepts(
    [
      Row { side: Buy, limit: 100700, lots: 9, filled: 9 },
      Row { side: Sell, limit: 99700, lots: 5, filled: 5 },
      Row { side: Sell, limit: 99700, lots: 4, filled: 4 },
      Row { side: Buy, limit: 100600, lots: 1, filled: 1 },
      Row { side: Sell, limit: 100200, lots: 8, filled: 1 },
    ],
    101100,
    Batch {
      price: 100300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 8, spare: 0 },
    },
  )
}

test agrees_32() {
  accepts(
    [
      Row { side: Sell, limit: 100200, lots: 9, filled: 5 },
      Row { side: Sell, limit: 99400, lots: 4, filled: 4 },
      Row { side: Buy, limit: 100600, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100900, lots: 8, filled: 8 },
    ],
    98500,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 5, asked: 9, spare: 0 },
    },
  )
}

test refuses_31() fail {
  accepts(
    [
      Row { side: Sell, limit: 100200, lots: 9, filled: 5 },
      Row { side: Sell, limit: 99400, lots: 4, filled: 3 },
      Row { side: Buy, limit: 100600, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100900, lots: 8, filled: 8 },
    ],
    98500,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 5, asked: 9, spare: 0 },
    },
  )
}

test agrees_33() {
  accepts(
    [
      Row { side: Sell, limit: 99400, lots: 1, filled: 1 },
      Row { side: Buy, limit: 101000, lots: 4, filled: 1 },
    ],
    98600,
    Batch {
      price: 101000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 1, asked: 4, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_32() fail {
  accepts(
    [
      Row { side: Sell, limit: 99400, lots: 1, filled: 1 },
      Row { side: Buy, limit: 101000, lots: 4, filled: 1 },
    ],
    98600,
    Batch {
      price: 101100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 1, asked: 4, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_34() {
  accepts(
    [
      Row { side: Sell, limit: 99300, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100500, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100600, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99900, lots: 4, filled: 0 },
      Row { side: Sell, limit: 99700, lots: 9, filled: 9 },
      Row { side: Buy, limit: 100100, lots: 4, filled: 4 },
      Row { side: Sell, limit: 99800, lots: 4, filled: 4 },
    ],
    101500,
    Batch {
      price: 99900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 4, spare: 0 },
    },
  )
}

test refuses_33() fail {
  accepts(
    [
      Row { side: Sell, limit: 99300, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100500, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100600, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99900, lots: 4, filled: 0 },
      Row { side: Sell, limit: 99700, lots: 9, filled: 9 },
      Row { side: Buy, limit: 100100, lots: 4, filled: 4 },
      Row { side: Sell, limit: 99800, lots: 4, filled: 4 },
    ],
    101500,
    Batch {
      price: 99800,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 4, spare: 0 },
    },
  )
}

test agrees_35() {
  accepts(
    [
      Row { side: Buy, limit: 99700, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99200, lots: 9, filled: 9 },
      Row { side: Buy, limit: 99800, lots: 5, filled: 5 },
      Row { side: Buy, limit: 99300, lots: 2, filled: 2 },
    ],
    100200,
    Batch {
      price: 99300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 2, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_34() fail {
  accepts(
    [
      Row { side: Buy, limit: 99700, lots: 2, filled: 2 },
      Row { side: Sell, limit: 99200, lots: 9, filled: 8 },
      Row { side: Buy, limit: 99800, lots: 5, filled: 5 },
      Row { side: Buy, limit: 99300, lots: 2, filled: 2 },
    ],
    100200,
    Batch {
      price: 99300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 2, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_36() {
  accepts(
    [
      Row { side: Sell, limit: 100100, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99900, lots: 8, filled: 8 },
      Row { side: Buy, limit: 100600, lots: 4, filled: 2 },
      Row { side: Buy, limit: 101000, lots: 7, filled: 7 },
    ],
    101200,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 4, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_35() fail {
  accepts(
    [
      Row { side: Sell, limit: 100100, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99900, lots: 8, filled: 8 },
      Row { side: Buy, limit: 100600, lots: 4, filled: 1 },
      Row { side: Buy, limit: 101000, lots: 7, filled: 7 },
    ],
    101200,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 2, asked: 4, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_37() {
  accepts(
    [
      Row { side: Sell, limit: 100300, lots: 8, filled: 8 },
      Row { side: Buy, limit: 100400, lots: 8, filled: 8 },
    ],
    100700,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 8, asked: 8, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_36() fail {
  accepts(
    [
      Row { side: Sell, limit: 100300, lots: 8, filled: 8 },
      Row { side: Buy, limit: 100400, lots: 8, filled: 8 },
    ],
    100700,
    Batch {
      price: 100500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 8, asked: 8, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_38() {
  accepts(
    [
      Row { side: Buy, limit: 100900, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99400, lots: 2, filled: 1 },
    ],
    101500,
    Batch {
      price: 99400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 2, spare: 0 },
    },
  )
}

test refuses_37() fail {
  accepts(
    [
      Row { side: Buy, limit: 100900, lots: 1, filled: 0 },
      Row { side: Sell, limit: 99400, lots: 2, filled: 1 },
    ],
    101500,
    Batch {
      price: 99400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 2, spare: 0 },
    },
  )
}

test agrees_39() {
  accepts(
    [
      Row { side: Buy, limit: 99800, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99300, lots: 6, filled: 1 },
    ],
    101100,
    Batch {
      price: 99300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 6, spare: 0 },
    },
  )
}

test refuses_38() fail {
  accepts(
    [
      Row { side: Buy, limit: 99800, lots: 1, filled: 0 },
      Row { side: Sell, limit: 99300, lots: 6, filled: 1 },
    ],
    101100,
    Batch {
      price: 99300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 6, spare: 0 },
    },
  )
}

test agrees_40() {
  accepts(
    [
      Row { side: Buy, limit: 100600, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100900, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99800, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100900, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100400, lots: 8, filled: 5 },
    ],
    101500,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 5, asked: 8, spare: 0 },
    },
  )
}

test refuses_39() fail {
  accepts(
    [
      Row { side: Buy, limit: 100600, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100900, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99800, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100900, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100400, lots: 8, filled: 4 },
    ],
    101500,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 5, asked: 8, spare: 0 },
    },
  )
}

test agrees_41() {
  accepts(
    [
      Row { side: Sell, limit: 100000, lots: 7, filled: 7 },
      Row { side: Buy, limit: 100700, lots: 5, filled: 5 },
      Row { side: Buy, limit: 100600, lots: 4, filled: 4 },
      Row { side: Sell, limit: 100600, lots: 5, filled: 2 },
    ],
    100600,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 4, asked: 4, spare: 0 },
      sells: Share { traded: 2, asked: 5, spare: 0 },
    },
  )
}

test refuses_40() fail {
  accepts(
    [
      Row { side: Sell, limit: 100000, lots: 7, filled: 7 },
      Row { side: Buy, limit: 100700, lots: 5, filled: 4 },
      Row { side: Buy, limit: 100600, lots: 4, filled: 4 },
      Row { side: Sell, limit: 100600, lots: 5, filled: 2 },
    ],
    100600,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 4, asked: 4, spare: 0 },
      sells: Share { traded: 2, asked: 5, spare: 0 },
    },
  )
}

test agrees_42() {
  accepts(
    [
      Row { side: Buy, limit: 100800, lots: 3, filled: 3 },
      Row { side: Sell, limit: 100700, lots: 7, filled: 3 },
    ],
    100500,
    Batch {
      price: 100700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 7, spare: 0 },
    },
  )
}

test refuses_41() fail {
  accepts(
    [
      Row { side: Buy, limit: 100800, lots: 3, filled: 2 },
      Row { side: Sell, limit: 100700, lots: 7, filled: 3 },
    ],
    100500,
    Batch {
      price: 100700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 7, spare: 0 },
    },
  )
}

test agrees_43() {
  accepts(
    [
      Row { side: Buy, limit: 100300, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100600, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99500, lots: 4, filled: 1 },
      Row { side: Sell, limit: 99200, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100300, lots: 2, filled: 2 },
    ],
    100100,
    Batch {
      price: 99500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 4, spare: 0 },
    },
  )
}

test refuses_42() fail {
  accepts(
    [
      Row { side: Buy, limit: 100300, lots: 1, filled: 1 },
      Row { side: Buy, limit: 100600, lots: 1, filled: 0 },
      Row { side: Sell, limit: 99500, lots: 4, filled: 1 },
      Row { side: Sell, limit: 99200, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100300, lots: 2, filled: 2 },
    ],
    100100,
    Batch {
      price: 99500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 4, spare: 0 },
    },
  )
}

test agrees_44() {
  accepts(
    [
      Row { side: Sell, limit: 100200, lots: 8, filled: 1 },
      Row { side: Sell, limit: 99600, lots: 6, filled: 6 },
      Row { side: Buy, limit: 100900, lots: 7, filled: 7 },
    ],
    100100,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 8, spare: 0 },
    },
  )
}

test refuses_43() fail {
  accepts(
    [
      Row { side: Sell, limit: 100200, lots: 8, filled: 0 },
      Row { side: Sell, limit: 99600, lots: 6, filled: 6 },
      Row { side: Buy, limit: 100900, lots: 7, filled: 7 },
    ],
    100100,
    Batch {
      price: 100200,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 1, asked: 8, spare: 0 },
    },
  )
}

test agrees_45() {
  accepts(
    [
      Row { side: Sell, limit: 99200, lots: 1, filled: 1 },
      Row { side: Buy, limit: 99900, lots: 8, filled: 8 },
      Row { side: Buy, limit: 99400, lots: 5, filled: 3 },
      Row { side: Sell, limit: 99200, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99300, lots: 7, filled: 7 },
    ],
    101100,
    Batch {
      price: 99400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 3, asked: 5, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_44() fail {
  accepts(
    [
      Row { side: Sell, limit: 99200, lots: 1, filled: 1 },
      Row { side: Buy, limit: 99900, lots: 8, filled: 8 },
      Row { side: Buy, limit: 99400, lots: 5, filled: 3 },
      Row { side: Sell, limit: 99200, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99300, lots: 7, filled: 6 },
    ],
    101100,
    Batch {
      price: 99400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 3, asked: 5, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_46() {
  accepts(
    [
      Row { side: Buy, limit: 101000, lots: 9, filled: 9 },
      Row { side: Sell, limit: 100700, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99200, lots: 3, filled: 3 },
    ],
    98800,
    Batch {
      price: 100700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 6, asked: 6, spare: 0 },
    },
  )
}

test refuses_45() fail {
  accepts(
    [
      Row { side: Buy, limit: 101000, lots: 9, filled: 9 },
      Row { side: Sell, limit: 100700, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99200, lots: 3, filled: 3 },
    ],
    98800,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 6, asked: 6, spare: 0 },
    },
  )
}

test agrees_47() {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99700, lots: 3, filled: 3 },
    ],
    101200,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 3, asked: 3, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_46() fail {
  accepts(
    [
      Row { side: Buy, limit: 100000, lots: 3, filled: 3 },
      Row { side: Sell, limit: 99700, lots: 3, filled: 3 },
    ],
    101200,
    Batch {
      price: 100100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 3, asked: 3, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_48() {
  accepts(
    [
      Row { side: Sell, limit: 99100, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100000, lots: 6, filled: 6 },
      Row { side: Buy, limit: 100200, lots: 5, filled: 5 },
      Row { side: Buy, limit: 100000, lots: 9, filled: 5 },
      Row { side: Sell, limit: 99200, lots: 2, filled: 2 },
    ],
    99600,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 5, asked: 9, spare: 0 },
      sells: Share { traded: 6, asked: 6, spare: 0 },
    },
  )
}

test refuses_47() fail {
  accepts(
    [
      Row { side: Sell, limit: 99100, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100000, lots: 6, filled: 6 },
      Row { side: Buy, limit: 100200, lots: 5, filled: 5 },
      Row { side: Buy, limit: 100000, lots: 9, filled: 5 },
      Row { side: Sell, limit: 99200, lots: 2, filled: 1 },
    ],
    99600,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 5, asked: 9, spare: 0 },
      sells: Share { traded: 6, asked: 6, spare: 0 },
    },
  )
}

test agrees_49() {
  accepts(
    [
      Row { side: Sell, limit: 99400, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100600, lots: 3, filled: 3 },
    ],
    101000,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 3, asked: 3, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_48() fail {
  accepts(
    [
      Row { side: Sell, limit: 99400, lots: 3, filled: 2 },
      Row { side: Buy, limit: 100600, lots: 3, filled: 3 },
    ],
    101000,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 3, asked: 3, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_50() {
  accepts(
    [
      Row { side: Buy, limit: 100600, lots: 5, filled: 5 },
      Row { side: Sell, limit: 100500, lots: 7, filled: 5 },
    ],
    100000,
    Batch {
      price: 100500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 5, asked: 7, spare: 0 },
    },
  )
}

test refuses_49() fail {
  accepts(
    [
      Row { side: Buy, limit: 100600, lots: 5, filled: 5 },
      Row { side: Sell, limit: 100500, lots: 7, filled: 5 },
    ],
    100000,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 5, asked: 7, spare: 0 },
    },
  )
}

test agrees_51() {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 1, filled: 1 },
      Row { side: Buy, limit: 99900, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99700, lots: 8, filled: 0 },
    ],
    99800,
    Batch {
      price: 99700,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 8, spare: 0 },
    },
  )
}

test refuses_50() fail {
  accepts(
    [
      Row { side: Sell, limit: 99500, lots: 1, filled: 1 },
      Row { side: Buy, limit: 99900, lots: 1, filled: 1 },
      Row { side: Sell, limit: 99700, lots: 8, filled: 0 },
    ],
    99800,
    Batch {
      price: 99600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 0, asked: 8, spare: 0 },
    },
  )
}

test agrees_52() {
  accepts(
    [
      Row { side: Buy, limit: 100500, lots: 7, filled: 2 },
      Row { side: Sell, limit: 100100, lots: 3, filled: 3 },
      Row { side: Buy, limit: 100500, lots: 6, filled: 1 },
      Row { side: Buy, limit: 100500, lots: 6, filled: 1 },
      Row { side: Sell, limit: 100500, lots: 1, filled: 1 },
    ],
    99900,
    Batch {
      price: 100500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 4, asked: 19, spare: 1 },
      sells: Share { traded: 1, asked: 1, spare: 0 },
    },
  )
}

test refuses_51() fail {
  accepts(
    [
      Row { side: Buy, limit: 100500, lots: 7, filled: 2 },
      Row { side: Sell, limit: 100100, lots: 3, filled: 2 },
      Row { side: Buy, limit: 100500, lots: 6, filled: 1 },
      Row { side: Buy, limit: 100500, lots: 6, filled: 1 },
      Row { side: Sell, limit: 100500, lots: 1, filled: 1 },
    ],
    99900,
    Batch {
      price: 100500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 4, asked: 19, spare: 1 },
      sells: Share { traded: 1, asked: 1, spare: 0 },
    },
  )
}

test agrees_53() {
  accepts(
    [
      Row { side: Sell, limit: 100300, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100500, lots: 8, filled: 2 },
      Row { side: Buy, limit: 101000, lots: 5, filled: 5 },
      Row { side: Sell, limit: 100500, lots: 7, filled: 1 },
      Row { side: Sell, limit: 100200, lots: 8, filled: 8 },
      Row { side: Sell, limit: 100500, lots: 2, filled: 0 },
      Row { side: Buy, limit: 101000, lots: 8, filled: 8 },
    ],
    100400,
    Batch {
      price: 100500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 17, spare: 1 },
    },
  )
}

test refuses_52() fail {
  accepts(
    [
      Row { side: Sell, limit: 100300, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100500, lots: 8, filled: 2 },
      Row { side: Buy, limit: 101000, lots: 5, filled: 5 },
      Row { side: Sell, limit: 100500, lots: 7, filled: 1 },
      Row { side: Sell, limit: 100200, lots: 8, filled: 8 },
      Row { side: Sell, limit: 100500, lots: 2, filled: 0 },
      Row { side: Buy, limit: 101000, lots: 8, filled: 8 },
    ],
    100400,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 17, spare: 1 },
    },
  )
}

test agrees_54() {
  accepts(
    [
      Row { side: Sell, limit: 99300, lots: 9, filled: 9 },
      Row { side: Buy, limit: 100600, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99600, lots: 2, filled: 2 },
      Row { side: Buy, limit: 100500, lots: 4, filled: 0 },
      Row { side: Buy, limit: 101000, lots: 4, filled: 4 },
    ],
    99100,
    Batch {
      price: 100500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 4, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_53() fail {
  accepts(
    [
      Row { side: Sell, limit: 99300, lots: 9, filled: 9 },
      Row { side: Buy, limit: 100600, lots: 7, filled: 6 },
      Row { side: Sell, limit: 99600, lots: 2, filled: 2 },
      Row { side: Buy, limit: 100500, lots: 4, filled: 0 },
      Row { side: Buy, limit: 101000, lots: 4, filled: 4 },
    ],
    99100,
    Batch {
      price: 100500,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 4, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_55() {
  accepts(
    [
      Row { side: Sell, limit: 100000, lots: 9, filled: 3 },
      Row { side: Buy, limit: 100700, lots: 7, filled: 7 },
      Row { side: Sell, limit: 99900, lots: 4, filled: 4 },
    ],
    101400,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 9, spare: 0 },
    },
  )
}

test refuses_54() fail {
  accepts(
    [
      Row { side: Sell, limit: 100000, lots: 9, filled: 3 },
      Row { side: Buy, limit: 100700, lots: 7, filled: 6 },
      Row { side: Sell, limit: 99900, lots: 4, filled: 4 },
    ],
    101400,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 3, asked: 9, spare: 0 },
    },
  )
}

test agrees_56() {
  accepts(
    [
      Row { side: Buy, limit: 101000, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99600, lots: 6, filled: 6 },
    ],
    101500,
    Batch {
      price: 101000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 6, asked: 6, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_55() fail {
  accepts(
    [
      Row { side: Buy, limit: 101000, lots: 6, filled: 6 },
      Row { side: Sell, limit: 99600, lots: 6, filled: 6 },
    ],
    101500,
    Batch {
      price: 101100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 6, asked: 6, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_57() {
  accepts(
    [
      Row { side: Buy, limit: 100900, lots: 9, filled: 5 },
      Row { side: Sell, limit: 100400, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100200, lots: 3, filled: 3 },
    ],
    101200,
    Batch {
      price: 100900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 5, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test refuses_56() fail {
  accepts(
    [
      Row { side: Buy, limit: 100900, lots: 9, filled: 5 },
      Row { side: Sell, limit: 100400, lots: 2, filled: 1 },
      Row { side: Sell, limit: 100200, lots: 3, filled: 3 },
    ],
    101200,
    Batch {
      price: 100900,
      fee: 1000,
      market: 0,
      buys: Share { traded: 5, asked: 9, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test agrees_58() {
  accepts(
    [
      Row { side: Buy, limit: 101000, lots: 6, filled: 6 },
      Row { side: Sell, limit: 100600, lots: 8, filled: 4 },
      Row { side: Sell, limit: 100000, lots: 2, filled: 2 },
    ],
    99300,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 4, asked: 8, spare: 0 },
    },
  )
}

test refuses_57() fail {
  accepts(
    [
      Row { side: Buy, limit: 101000, lots: 6, filled: 6 },
      Row { side: Sell, limit: 100600, lots: 8, filled: 4 },
      Row { side: Sell, limit: 100000, lots: 2, filled: 1 },
    ],
    99300,
    Batch {
      price: 100600,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 4, asked: 8, spare: 0 },
    },
  )
}

test agrees_59() {
  accepts(
    [
      Row { side: Sell, limit: 99100, lots: 9, filled: 6 },
      Row { side: Buy, limit: 101000, lots: 3, filled: 3 },
      Row { side: Buy, limit: 99400, lots: 2, filled: 2 },
      Row { side: Buy, limit: 99600, lots: 5, filled: 5 },
      Row { side: Sell, limit: 99100, lots: 7, filled: 4 },
    ],
    98700,
    Batch {
      price: 99100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 10, asked: 16, spare: 1 },
    },
  )
}

test refuses_58() fail {
  accepts(
    [
      Row { side: Sell, limit: 99100, lots: 9, filled: 5 },
      Row { side: Buy, limit: 101000, lots: 3, filled: 3 },
      Row { side: Buy, limit: 99400, lots: 2, filled: 2 },
      Row { side: Buy, limit: 99600, lots: 5, filled: 5 },
      Row { side: Sell, limit: 99100, lots: 7, filled: 4 },
    ],
    98700,
    Batch {
      price: 99100,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 10, asked: 16, spare: 1 },
    },
  )
}

test agrees_60() {
  accepts(
    [
      Row { side: Sell, limit: 100300, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100300, lots: 8, filled: 6 },
      Row { side: Buy, limit: 101000, lots: 8, filled: 8 },
    ],
    99700,
    Batch {
      price: 100300,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 8, asked: 10, spare: 1 },
    },
  )
}

test refuses_59() fail {
  accepts(
    [
      Row { side: Sell, limit: 100300, lots: 2, filled: 2 },
      Row { side: Sell, limit: 100300, lots: 8, filled: 6 },
      Row { side: Buy, limit: 101000, lots: 8, filled: 8 },
    ],
    99700,
    Batch {
      price: 100400,
      fee: 1000,
      market: 0,
      buys: Share { traded: 0, asked: 0, spare: 0 },
      sells: Share { traded: 8, asked: 10, spare: 1 },
    },
  )
}

test size_10_setup() {
  ready(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 50 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 50, asked: 100, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_10_checked() {
  accepts(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 50 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 50, asked: 100, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_20_setup() {
  ready(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 50 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 50, asked: 100, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_20_checked() {
  accepts(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 50 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 50, asked: 100, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_30_setup() {
  ready(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 75 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 75 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 150, asked: 200, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_30_checked() {
  accepts(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 75 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 75 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 150, asked: 200, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_40_setup() {
  ready(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 84 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 83 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 83 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 250, asked: 300, spare: 1 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_40_checked() {
  accepts(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 84 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 83 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 83 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 250, asked: 300, spare: 1 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_50_setup() {
  ready(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 88 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 88 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 87 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 87 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 350, asked: 400, spare: 2 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_50_checked() {
  accepts(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 88 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 88 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 87 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 87 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 350, asked: 400, spare: 2 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_60_setup() {
  ready(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 88 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 88 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 87 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 87 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 350, asked: 400, spare: 2 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}

test size_60_checked() {
  accepts(
    [
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 150, filled: 150 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 88 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 88 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 87 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99500, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100500, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99300, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100000, lots: 100, filled: 87 },
      Row { side: Sell, limit: 99800, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100200, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99600, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100400, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99400, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100600, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99900, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100100, lots: 100, filled: 100 },
      Row { side: Sell, limit: 99700, lots: 100, filled: 100 },
      Row { side: Buy, limit: 100300, lots: 100, filled: 100 },
    ],
    100000,
    Batch {
      price: 100000,
      fee: 1000,
      market: 0,
      buys: Share { traded: 350, asked: 400, spare: 2 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    },
  )
}
