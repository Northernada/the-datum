import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const here = (p) => fileURLToPath(new URL(p, import.meta.url)), env = process.env;
export const connect = async ({ seedFile = env.SEED_FILE ?? here("./.test-wallet-seed"), mustExist = false } = {}) => {
  if (mustExist) await access(seedFile).catch(() => { throw new Error(`${seedFile} is not on this computer.`); });
  const { openMidgard } = await import("./lib/midgard-chain.mjs");
  return openMidgard({
    endpoint: env.MIDGARD_URL ?? "https://api.84-32-63-96.sslip.io",
    explorer: env.MIDGARD_EXPLORER ?? "https://explorer.84-32-63-96.sslip.io",
    deployment: env.MIDGARD_DEPLOYMENT ?? "f049a72f19b497b7d502953ba0de41e7eab7a165b36f9189183ce37a",
    sdkDir: env.MIDGARD_SDK ?? here("./vendor/midgard/demo/lucid-midgard"),
    seedFile,
  });
};
