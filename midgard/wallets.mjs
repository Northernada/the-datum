// Makes the two money wallets on this computer, once:  npm run wallets
import { access, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { makeWallet } from "../site/wallet.js";
import { readWallets, walletsFile } from "./lib/wallets.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url)), there = (f) => access(f).then(() => true, () => false);
try {
  if (!await there(walletsFile)) {
    const made = {};
    for (const name of ["minting", "adverts"]) { const w = await makeWallet(); await writeFile(here(`./.${name}-wallet`), `${w.words.join(" ")}\n`, { mode: 0o600, flag: "wx" }); made[name] = w.address; }
    await writeFile(walletsFile, `${JSON.stringify(made, null, 1)}\n`);
  }
  const w = await readWallets();
  console.log(`Minting money goes to:\n  ${w.minting}\nAdvert money goes to:\n  ${w.adverts}`);
  if (await there(here("./.minting-wallet"))) console.log("\nTheir secret words are in midgard/.minting-wallet and midgard/.adverts-wallet.\nCopy both somewhere safe and never share them. They are for test ADA only.");
} catch (e) { console.error(e.code === "EEXIST" ? "Wallet files already exist but midgard/wallets.json is missing. Nothing was changed." : e.message); process.exit(1); }
