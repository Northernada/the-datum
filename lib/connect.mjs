// Opens the exchange's connection to the real Midgard test network.
import { chmod, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { midgardChain } from "./midgard.mjs";

const env = process.env, here = (p) => fileURLToPath(new URL(p, import.meta.url));
export const kitAt = env.MIDGARD_SDK ?? join(homedir(), "the-datum/midgard/vendor/midgard/demo/lucid-midgard");
export const loadKit = async (dir = kitAt) => ({ kit: await import(pathToFileURL(resolve(dir, "dist/index.js")).href), lucid: createRequire(resolve(dir, "package.json"))("@lucid-evolution/lucid") });
/** A secret kept in a file only this user can read. Made on first use and never printed. */
export const secret = async (name, make) => { const file = here(`../.${name}`); try { await chmod(file, 0o600); return (await readFile(file, "utf8")).trim(); } catch (e) { if (e.code !== "ENOENT") throw e; } const s = await make(); await writeFile(file, `${s}\n`, { mode: 0o600, flag: "wx" }); return s; };
/** `watching` uses a throwaway wallet, for looking without touching. */
export const connect = async ({ watching = false } = {}) => {
  const { kit, lucid } = await loadKit(), provider = await kit.MidgardNodeProvider.create({ endpoint: env.MIDGARD_URL ?? "https://api.84-32-63-96.sslip.io" }), info = await provider.getProtocolInfo();
  if (info.network !== "Preprod") throw new Error(`Refusing to run on ${info.network}: this is for the Preprod test network only.`);
  const known = env.MIDGARD_DEPLOYMENT ?? "f049a72f19b497b7d502953ba0de41e7eab7a165b36f9189183ce37a"; if (info.hubOraclePolicyId !== known) throw new Error("This is a different Midgard network from the one in the settings. It may have been reset.");
  const fresh = () => kit.LucidMidgard.new(provider, { network: "Preprod", networkId: 0 }), midgard = await fresh();
  midgard.selectWallet.fromSeed(watching ? lucid.generateSeedPhrase() : await secret("exchange-wallet", () => lucid.generateSeedPhrase()));
  return midgardChain({ midgard, fresh, native: (hex) => lucid.CML.NativeScript.from_cbor_hex(hex).hash().to_hex(), explorer: env.MIDGARD_EXPLORER ?? "https://explorer.84-32-63-96.sslip.io" });
};
