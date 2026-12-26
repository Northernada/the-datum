# Breaks one rule at a time. Every break has to make a test fail.
import os, re, shutil, subprocess
BREAKS = [
 ("shares can be negative", "share.traded >= 0,", "True,"),
 ("shares can exceed what was asked", "share.traded <= share.asked,", "True,"),
 ("other scripts' boxes allowed", "expect held.address == book\n", ""),
 ("any market will do", "wanted == market,", "True,"),
 ("fee allowance ignored", "batch.fee <= fee_left,", "True,"),
 ("buy limit ignored, with the price rule gone too", [("expect limit >= price\n", ""), ("batch.price == min(max(last_price, t.low), t.high),", "True,")], None),
 ("sell limit ignored, with the price rule gone too", [("expect limit <= price\n", ""), ("batch.price == min(max(last_price, t.low), t.high),", "True,")], None),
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
FILES = ["lib/callover/rules.ak", "validators/book.ak"]
from concurrent.futures import ThreadPoolExecutor
def attempt(job):
    n, (name, a, b) = job; swaps = a if b is None else [(a, b)]; a = swaps[0][0]; path = next((f for f in FILES if a in open(f).read()), None)
    if not path: return f"MISSED  {name}  (not found)"
    d = f"/tmp/m{n}"; shutil.rmtree(d, ignore_errors=True); shutil.copytree(".", d); text = open(path).read()
    for x, y in swaps: assert x in text, name; text = text.replace(x, y, 1)
    open(f"{d}/{path}", "w").write(text)
    os.remove(f"{d}/validators/generated.ak") if os.path.exists(f"{d}/validators/generated.ak") else None
    r = subprocess.run(["aiken", "check", "--max-success", "5"], cwd=d, capture_output=True, text=True); out = r.stdout + r.stderr; m = re.search(r'"failed":\s*(\d+)', out)
    names = re.findall(r'"title":\s*"([^"]+)",\s*"status":\s*"fail"', out); shutil.rmtree(d, ignore_errors=True)
    return f"caught  {name}: {', '.join(names)}" if m and int(m[1]) else f"MISSED  {name}" + ("" if m else "  (did not compile) " + out[-300:].replace("\n", " "))
with ThreadPoolExecutor(4) as pool: results = list(pool.map(attempt, enumerate(BREAKS)))
print("\n".join(results)); print(f"{sum(r.startswith('caught') for r in results)} of {len(BREAKS)} caught")
