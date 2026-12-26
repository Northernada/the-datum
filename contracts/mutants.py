# Breaks one rule at a time. Every break has to make a test fail.
import re, shutil, subprocess, sys
BREAKS = [
 ("shares can be negative", "share.traded >= 0,", "True,"),
 ("shares can exceed what was asked", "share.traded <= share.asked,", "True,"),
 ("other scripts' boxes allowed", "expect held.address == book\n", ""),
 ("any market will do", "wanted == market,", "True,"),
 ("fee allowance ignored", "batch.fee <= fee_left,", "True,"),
 ("buy limit ignored", "expect limit >= price\n", ""),
 ("sell limit ignored", "expect limit <= price\n", ""),
 ("value not checked", "expect out.value == due", "expect due == due"),
 ("payout goes anywhere", "out.address == payout,", "True,"),
 ("receipt not needed", "out.datum == InlineDatum(receipt),", "receipt == receipt,"),
 ("open orders can leave", "out.address == book,", "True,"),
 ("open orders can change", "out.datum == InlineDatum(next),", "next == next,"),
 ("open orders can carry scripts", "out.reference_script == None,", "True,"),
 ("market token count", "expect token.3rd == 1", "expect token.3rd >= 0"),
 ("too early", "expect start >= not_before", "expect start >= 0"),
 ("market can leave", "kept.address == book,", "True,"),
 ("market can be drained", "kept.value == home.output.value,", "True,"),
 ("market can change", "kept.datum == InlineDatum(next),", "next == next,"),
 ("price steps ignored", "batch.price % tick == 0,", "True,"),
 ("negative fee", "batch.fee >= 0,", "True,"),
 ("bought need not equal sold", "t.bought == t.sold,", "True,"),
 ("empty batches", "t.bought > 0,", "True,"),
 ("claimed shares not checked", "t.buys.traded == batch.buys.traded,", "True,"),
 ("claimed size not checked", "t.buys.asked == batch.buys.asked,", "True,"),
 ("any price that clears", "batch.price == min(max(last_price, t.low), t.high),", "True,"),
 ("fees can be skimmed", "batch.fee * t.orders <= fee,", "True,"),
 ("anyone can settle", "pairs.has_key(tx.withdrawals, Script(settle))", "pairs.has_key(tx.withdrawals, Script(settle)) || True"),
 ("anyone can cancel", "list.has(tx.extra_signatories, owner)", "list.has(tx.extra_signatories, owner) || True"),
 ("market can be opened twice", "list.any(tx.inputs, fn(i) { i.output_reference == seed }),", "True,"),
 ("two market tokens", "assets.flatten(tx.mint) == [(policy, name, 1)],", "True,"),
 ("market opens anywhere", "first.address == home,", "home == home,"),
 ("market opens part way", "batch == 0,", "True,"),
 ("market opens off the steps", "last_price % tick == 0,", "True,"),
]
FILES = ["lib/callover/rules.ak", "validators/book.ak"]; missed = 0
for name, a, b in BREAKS:
    path = next((f for f in FILES if a in open(f).read()), None)
    if not path: print(f"NOT FOUND  {name}"); missed += 1; continue
    shutil.rmtree("/tmp/m", ignore_errors=True); shutil.copytree(".", "/tmp/m")
    text = open(path).read(); open("/tmp/m/" + path, "w").write(text.replace(a, b, 1))
    r = subprocess.run(["aiken", "check", "--max-success", "20"], cwd="/tmp/m", capture_output=True, text=True); out = r.stdout + r.stderr
    compiled = '"summary"' in out or "tests" in out.lower(); caught = r.returncode != 0 and '"failed": 0' not in out
    print(f"{'caught' if caught and compiled else 'MISSED'}  {name}" + ("" if '"failed"' in out else "  (did not compile)")); missed += not (caught and compiled)
print(f"{len(BREAKS) - missed} of {len(BREAKS)} caught")
