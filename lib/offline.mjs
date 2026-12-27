// A Midgard node in memory, for tests. It runs Midgard's own validation, contracts and all, with no network and no money.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { kitAt, loadKit } from "./connect.mjs";
import { midgardChain, slotAt } from "./midgard.mjs";

export const offline = async ({ lovelace = 5_000_000_000n } = {}) => {
  const { kit, lucid } = await loadKit(), from = createRequire(resolve(kitAt, "package.json")), get = (n) => import(pathToFileURL(from.resolve(n)).href);
  const core = await get("@al-ft/midgard-core/codec"), profile = await get("@al-ft/midgard-core/consensus-profile"), clock = await get("@al-ft/midgard-core/l1-slot-config"), phase = await get("@al-ft/midgard-validation/phase-b"), { Effect } = await get("effect");
  const l1SlotConfig = clock.NAMED_NETWORK_L1_SLOT_CONFIGS.Preprod, state = new Map(), done = new Map(), spent = []; let session;
  const slot = async () => BigInt(slotAt(Date.now())), read = (outRef, out) => { const r = lucid.CML.TransactionInput.from_cbor_hex(outRef), ref = { txHash: r.transaction_id().to_hex(), outputIndex: Number(r.index()) }; return kit.decodeMidgardUtxo({ outRef: ref, outRefCbor: Buffer.from(outRef, "hex"), outputCbor: out }); };
  const limits = profile.MIDGARD_CONSENSUS_PROFILE.limits, info = async () => ({ apiVersion: 1, network: "Preprod", midgardNativeTxVersion: 1, currentSlot: await slot(), consensusProfile: profile.MIDGARD_CONSENSUS_PROFILE, supportedScriptLanguages: core.MIDGARD_SUPPORTED_SCRIPT_LANGUAGES, protocolFeeParameters: { minFeeA: 10n, minFeeB: 10n }, submissionLimits: { maxSubmitTxCborBytes: 32_768 }, validation: { strictnessProfile: "production", localValidationIsAuthoritative: false } });
  const provider = {
    getUtxos: async (a) => [...state].map(([r, o]) => read(r, o)).filter((u) => u.output.address === a), getUtxoByOutRef: async (r) => [...state].map(([k, o]) => read(k, o)).find((u) => u.txHash === r.txHash && u.outputIndex === r.outputIndex),
    getProtocolInfo: info, getProtocolParameters: async () => ({ ...(await info()), minFeeA: 10n, minFeeB: 10n, networkId: 0n, maxSubmitTxCborBytes: 32_768, strictnessProfile: "production" }), getCurrentSlot: slot,
    getTxStatus: async (txId) => ({ kind: done.has(txId) ? "accepted" : "not_found", txId }), diagnostics: () => ({ endpoint: "memory://callover", protocolInfoSource: "node" }),
    evaluateTx: async (hex) => { const r = await Effect.runPromise(phase.evaluateMidgardTxRedeemers({ txCbor: Buffer.from(hex, "hex"), readState: () => Effect.succeed(state), expectedNetworkId: 0n, limits: profile.MIDGARD_CONSENSUS_LIMITS, config: { l1SlotConfig } })); if (r.kind !== "evaluated") throw new Error(`refused: ${r.detail ?? r.kind}`); return r.redeemers; },
    submitTx: async (hex) => {
      const cbor = typeof hex === "string" ? hex : Buffer.from(hex).toString("hex"); if (cbor.length / 2 > 32_768) throw new Error("too big to send"); const looks = Buffer.from(core.decodeMidgardNativeTxFullFromCanonicalCbor(Buffer.from(cbor, "hex")).body.referenceInputsPreimageCbor).toString("hex"), seen = [...state].filter(([k]) => looks.includes(k)).map(([k, o]) => read(k, o)), t = session.fromTx(Buffer.from(cbor, "hex"), { allowUnknownExpectedWitnesses: true, ...(seen.length && { resolvedReferenceInputs: seen }) }), r = await t.validate("phase-b", { localPreState: state, l1SlotConfig, nowCardanoSlotNo: await slot(), enforceScriptBudget: true });
      if (r.rejected.length) throw new Error(`refused: ${r.rejected[0].code} ${r.rejected[0].detail ?? ""}`); if (!r.statePatch) throw new Error("nothing changed");
      for (const k of r.statePatch.deletedOutRefs) state.delete(k); for (const [k, o] of r.statePatch.upsertedOutRefs) state.set(k, Buffer.from(o, "hex"));
      const units = core.decodeMidgardRedeemerWitnessFieldPreimage(core.decodeMidgardNativeTxFullFromCanonicalCbor(Buffer.from(cbor, "hex")).witnessSet.redeemerTxWitsPreimageCbor); spent.push({ bytes: cbor.length / 2, memory: units.reduce((n, u) => n + Number(u.executionUnits.memory), 0), steps: units.reduce((n, u) => n + Number(u.executionUnits.steps), 0) });
      done.set(t.txIdHex, true); return { txId: t.txIdHex, status: "queued", httpStatus: 202, duplicate: false };
    },
  };
  const fresh = () => kit.LucidMidgard.new(provider, { network: "Preprod", networkId: 0 }); session = await fresh(); const midgard = await fresh(); midgard.selectWallet.fromSeed(lucid.generateSeedPhrase());
  const a = await midgard.wallet().address(), seedCoin = (n, amount, to = a) => { const ref = { txHash: n.toString(16).padStart(64, "0"), outputIndex: 0 }; state.set(Buffer.from(kit.outRefToCbor(ref)).toString("hex"), Buffer.from(kit.encodeMidgardTxOutput(to, { lovelace: amount }))); }; seedCoin(1, lovelace);
  return { chain: await midgardChain({ midgard, fresh, native: (hex) => lucid.CML.NativeScript.from_cbor_hex(hex).hash().to_hex(), explorer: "" }), lucid, spent, limits };
};
