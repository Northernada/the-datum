// Addresses from cardano-multiplatform-lib's own tests, the library Midgard's kit uses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addressFrom, makeWallet, phraseFrom } from "../site/wallet.js";
const hex = (h) => Uint8Array.from(Buffer.from(h, "hex"));

test("known recovery phrases give the known addresses", async () => {
  const e = hex("df9ed25ed146bf43336a5d7cf7395994");
  assert.equal((await phraseFrom(e)).join(" "), "test walk nut penalty hip pave soap entry language right filter choice");
  assert.equal(await addressFrom(e), "addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3jcu5d8ps7zex2k2xt3uqxgjqnnj83ws8lhrn648jjxtwq2ytjqp");
  assert.equal(await addressFrom(hex("0ccb74f36b7da1649a8144675522d4d8097c6412")), "addr_test1qpu5vlrf4xkxv2qpwngf6cjhtw542ayty80v8dyr49rf5ewvxwdrt70qlcpeeagscasafhffqsxy36t90ldv06wqrk2qum8x5w");
  assert.equal(await addressFrom(hex("4e828f9a67ddcff0e6391ad4f26ddb7579f59ba14b6dd4baf63dcfdb9d2420da")), "addr_test1qqy6nhfyks7wdu3dudslys37v252w2nwhv0fw2nfawemmn8k8ttq8f3gag0h89aepvx3xf69g0l9pf80tqv7cve0l33sw96paj");
});
test("every new wallet is different and has 24 words", async () => {
  const [a, b] = [await makeWallet(), await makeWallet()];
  assert.equal(a.words.length, 24);
  assert.notEqual(a.address, b.address);
  assert.match(a.address, /^addr_test1q[02-9ac-hj-np-z]{97}$/);
});
