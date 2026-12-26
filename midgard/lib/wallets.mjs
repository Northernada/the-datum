// The paper's two money wallets: one for minting, one for adverts. The mint only
// needs their addresses. It never needs their keys.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { keysOf } from "../../lib/gallery.mjs";

export const walletsFile = fileURLToPath(new URL("../wallets.json", import.meta.url));
export const readWallets = async () => {
  const w = await readFile(walletsFile, "utf8").then(JSON.parse, () => null);
  if (!w) throw new Error("The money wallets are not set up. Run: npm run wallets");
  if (!keysOf(w.minting) || !keysOf(w.adverts)) throw new Error("midgard/wallets.json needs two Midgard addresses, called minting and adverts.");
  if (w.minting === w.adverts) throw new Error("midgard/wallets.json: use two different addresses.");
  return { minting: w.minting, adverts: w.adverts };
};
