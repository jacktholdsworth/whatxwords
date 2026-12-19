"""Exhaustive conformance & mathematical verification suite for WhatFive (Python + JS)."""

import itertools
import json
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import whatfive  # noqa: E402


LANDMARKS = [
    ("Tower Bridge, London", 51.505476, -0.075405),
    ("Statue of Liberty, NYC", 40.689247, -74.044502),
    ("Taj Mahal, Agra", 27.175145, 78.042142),
    ("Sydney Opera House", -33.856784, 151.215297),
    ("Mount Everest Summit", 27.988121, 86.924975),
    ("Point Nemo (South Pacific)", -48.876667, -123.393333),
    ("North Pole", 90.0, 0.0),
    ("South Pole", -90.0, 0.0),
    ("Antimeridian East", 0.0, 180.0),
    ("Antimeridian West", 0.0, -180.0),
    ("Null Island", 0.0, 0.0),
    ("Shibuya Crossing, Tokyo", 35.659482, 139.700560),
    ("Machu Picchu, Peru", -13.163141, -72.544963),
]


def main() -> None:
    codec = whatfive.load_default()
    rng = random.Random(20261219)

    print("=== 1. Reference Landmarks ===")
    vectors = []
    for name, lat, lng in LANDMARKS:
        r5 = codec.encode(lat, lng)
        rs = codec.encode_scene(lat, lng)
        r2g = codec.encode_two_global(lat, lng)
        assert r5 and rs and r2g
        assert codec.decode(r5["words"])["plus"] == r5["plus"]
        assert codec.decode_any(r5["words"])["version"] == "w5"
        assert codec.decode_scene(rs["words"])["plus"] == rs["plus"]
        assert codec.decode_any(rs["words"])["version"] == "w5s"
        assert codec.read_fragment(r5["fragment"])["checked"] is True
        assert codec.read_fragment(rs["fragment"])["checked"] is True
        assert codec.from_plus(r5["plus"])["words"] == r5["words"]
        assert codec.decode_two_global(r2g["words"])["row"] == r2g["row"]
        assert codec.decode_two_global(r2g["words"])["col"] == r2g["col"]
        vectors.append((name, lat, lng, r5["words"], rs["words"], r5["plus"], r2g["words"]))
        print(f"  {name:28s} | w5: {r5['words']:40s} | w5s: {rs['words']}")

    print("\n=== 2. 10,000 Random Coordinates Round-Trip (w5, w5s, w2g) ===")
    for _ in range(10_000):
        lat = rng.uniform(-90.0, 90.0)
        lng = rng.uniform(-180.0, 180.0)
        r5 = codec.encode(lat, lng)
        rs = codec.encode_scene(lat, lng)
        r2g = codec.encode_two_global(lat, lng)
        assert r5 and rs and r2g
        d5 = codec.decode_any(r5["words"])
        ds = codec.decode_any(rs["words"])
        d2 = codec.decode_two_global(r2g["words"])
        assert d5 and d5["row"] == r5["row"] and d5["col"] == r5["col"]
        assert ds and ds["row"] == rs["row"] and ds["col"] == rs["col"]
        assert d2 and d2["row"] == r2g["row"] and d2["col"] == r2g["col"]
    print("  PASS: 10,000 random global coordinates round-tripped cleanly across w5, w5s, w2g!")

    print("\n=== 3. w5 Mathematical Guarantees (Single-Word Error, Swaps, Erasure Recovery) ===")
    sub_tests = 0
    sub_caught = 0
    swap_tests = 0
    swap_caught = 0
    erasure_tests = 0
    erasure_recovered = 0
    typo_tests = 0
    typo_healed = 0

    for _ in range(500):
        lat = rng.uniform(-89.9, 89.9)
        lng = rng.uniform(-179.9, 179.9)
        r5 = codec.encode(lat, lng)
        tokens = r5["tokens"]

        # 3a. Single-word substitution across all 5 positions (10 random wrong words each = 25,000 trials)
        for pos in range(5):
            for _ in range(10):
                wrong = codec.words[rng.randrange(whatfive.P)]
                if wrong == tokens[pos]:
                    continue
                corrupted = list(tokens)
                corrupted[pos] = wrong
                sub_tests += 1
                if codec.decode(".".join(corrupted)) is None:
                    sub_caught += 1

        # 3b. Every single swap of 2 distinct words (all C(5,2)=10 pairs)
        for i in range(5):
            for j in range(i + 1, 5):
                if tokens[i] == tokens[j]:
                    continue
                swapped = list(tokens)
                swapped[i], swapped[j] = swapped[j], swapped[i]
                swap_tests += 1
                if codec.decode(".".join(swapped)) is None:
                    swap_caught += 1

        # 3c. Single-word erasure recovery across ALL 5 positions
        for pos in range(5):
            erased = list(tokens)
            erased[pos] = "?"
            erasure_tests += 1
            rec = codec.recover(".".join(erased))
            if rec and rec["status"] == "recovered_erasure" and rec["result"]["words"] == r5["words"]:
                erasure_recovered += 1

        # 3d. Single-letter typo -> auto-healed to exact original address!
        pos = rng.randrange(5)
        w = tokens[pos]
        ci = rng.randrange(len(w))
        alt_ch = "z" if w[ci] != "z" else "a"
        typo_w = w[:ci] + alt_ch + w[ci + 1 :]
        corrupted = list(tokens)
        corrupted[pos] = typo_w
        typo_tests += 1
        diag = codec.diagnose(".".join(corrupted))
        if diag["status"] == "recovered_erasure" and diag["result"]["words"] == r5["words"]:
            typo_healed += 1

    assert sub_caught == sub_tests, f"Sub detection failed: {sub_caught}/{sub_tests}"
    assert swap_caught == swap_tests, f"Swap detection failed: {swap_caught}/{swap_tests}"
    assert erasure_recovered == erasure_tests, f"Erasure recovery failed: {erasure_recovered}/{erasure_tests}"
    assert typo_healed == typo_tests, f"Typo auto-heal failed: {typo_healed}/{typo_tests}"
    print(f"  PASS: Single-word substitution detection: {sub_caught}/{sub_tests} (100.00%)")
    print(f"  PASS: Single-swap detection:              {swap_caught}/{swap_tests} (100.00%)")
    print(f"  PASS: Single-word erasure recovery:       {erasure_recovered}/{erasure_tests} (100.00%)")
    print(f"  PASS: Single-letter typo auto-healing:    {typo_healed}/{typo_tests} (100.00%)")

    print("\n=== 4. w5 Random Garbage Rejection Rate (50,000 random 5-word phrases) ===")
    accepted = 0
    trials = 50_000
    for _ in range(trials):
        phrase = ".".join(codec.words[rng.randrange(whatfive.P)] for _ in range(5))
        if codec.decode(phrase) is not None:
            accepted += 1
    rej_pct = 100.0 * (1.0 - accepted / trials)
    print(f"  PASS: Random 5-word phrases accepted: {accepted}/{trials} ({rej_pct:.3f}% rejected; theoretical ~99.970%)")
    assert rej_pct > 99.90

    print("\n=== 5. w5s All 119 Non-Identity Permutations Rejected + Checksum Verification ===")
    perm_tests = 0
    perm_rejected = 0
    s_sub_tests = 0
    s_sub_caught = 0
    for _, lat, lng in LANDMARKS[:6]:
        rs = codec.encode_scene(lat, lng)
        toks = rs["tokens"]
        for perm in itertools.permutations(range(5)):
            if perm == (0, 1, 2, 3, 4):
                continue
            perm_tests += 1
            reordered = ".".join(toks[i] for i in perm)
            if codec.decode_any(reordered) is None:
                perm_rejected += 1
    assert perm_rejected == perm_tests
    print(f"  PASS: w5s non-identity permutations rejected: {perm_rejected}/{perm_tests} (100.00%)")

    for _ in range(400):
        lat = rng.uniform(-89.9, 89.9)
        lng = rng.uniform(-179.9, 179.9)
        rs = codec.encode_scene(lat, lng)
        toks = rs["tokens"]
        # Replace actor (slot 1) with random other actor
        alt_a = codec.actors[rng.randrange(len(codec.actors))]
        if alt_a != toks[1]:
            s_sub_tests += 1
            cand = [toks[0], alt_a, toks[2], toks[3], toks[4]]
            if codec.decode_scene(".".join(cand)) is None:
                s_sub_caught += 1
    print(f"  PASS: w5s single-word substitution caught: {s_sub_caught}/{s_sub_tests} ({100*s_sub_caught/s_sub_tests:.1f}%; theoretical ~75.7%)")
    assert s_sub_caught / s_sub_tests > 0.65

    print("\n=== 6. w2local City-Anchored 3m WhatTwo Round-Trip ===")
    london = (51.5074, -0.1278)  # Trafalgar Square
    big_ben = (51.500729, -0.124625)  # ~0.78 km away (inside ±3.3 km E-W window)
    tb = (51.505476, -0.075405)  # ~3.63 km east (ALREADY exceeds 3,079-word ±3.3 km London E-W window!)
    assert codec.encode_two_local(tb[0], tb[1], london[0], london[1]) is None
    w2l = codec.encode_two_local(big_ben[0], big_ben[1], london[0], london[1])
    assert w2l is not None
    w2l_dec = codec.decode_two_local(w2l["words"], london[0], london[1])
    assert w2l_dec and w2l_dec["plus"] == codec.encode(*big_ben)["plus"]
    print(f"  PASS: Big Ben (Trafalgar Sq anchor) -> w2local: {w2l['words']} (exact 3m Plus Code {w2l['plus']})")
    print("  NOTE: Tower Bridge (just 3.63 km east) ALREADY overflows London's 3,079-word WhatTwo 3m window!")

    print("\n=== 7. Cross-Language Bit-for-Bit Conformance (Python vs Node.js) ===")
    test_points = [(lat, lng) for _, lat, lng in LANDMARKS] + [
        (round(rng.uniform(-90, 90), 6), round(rng.uniform(-180, 180), 6)) for _ in range(200)
    ]
    js_script = f"""
    const wf = require({json.dumps(str(ROOT / "whatfive.cjs"))}).loadDefault();
    const pts = {json.dumps(test_points)};
    const out = pts.map(([lat, lng]) => {{
      const a = wf.encode(lat, lng);
      const b = wf.encodeScene(lat, lng);
      const c = wf.encodeTwoGlobal(lat, lng);
      const rec = wf.recover(a.tokens[0] + '.?.' + a.tokens[2] + '.' + a.tokens[3] + '.' + a.tokens[4]);
      return {{
        w5: a.words, plus: a.plus, w5s: b.words, w2g: c.words,
        recOk: rec && rec.result.words === a.words
      }};
    }});
    const w2l = wf.encodeTwoLocal(51.500729, -0.124625, 51.5074, -0.1278);
    console.log(JSON.stringify({{ out, w2l: w2l.words }}));
    """
    proc = subprocess.run(["node", "-e", js_script], capture_output=True, text=True, check=True)
    js_res = json.loads(proc.stdout)
    assert js_res["w2l"] == w2l["words"], f"w2local mismatch: {js_res['w2l']} != {w2l['words']}"
    for idx, (lat, lng) in enumerate(test_points):
        py_a = codec.encode(lat, lng)
        py_b = codec.encode_scene(lat, lng)
        py_c = codec.encode_two_global(lat, lng)
        row_js = js_res["out"][idx]
        assert row_js["w5"] == py_a["words"], f"w5 mismatch at {lat},{lng}"
        assert row_js["plus"] == py_a["plus"], f"plus mismatch at {lat},{lng}"
        assert row_js["w5s"] == py_b["words"], f"w5s mismatch at {lat},{lng}"
        assert row_js["w2g"] == py_c["words"], f"w2g mismatch at {lat},{lng}"
        assert row_js["recOk"] is True
    print(f"  PASS: 100% bit-for-bit JS <-> Python match across {len(test_points)} global coordinates!")

    print("\nALL WHATFIVE CONFORMANCE TESTS PASSED!")


if __name__ == "__main__":
    main()
