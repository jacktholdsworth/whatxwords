# WhatFive · Open Location Specification

**WhatFive** is an open, offline, zero-API 5-word location addressing system built on the WGS84 [Plus Code](https://github.com/google/open-location-code) precision-11 grid (`7,200,000 × 11,520,000 = 82,944,000,000,000` cells, ~2.8 m tall × up to ~3.5 m wide).

It builds directly on lessons from **what3words** (3 words) and Ben Tossell's **WhatFour** (4 words), using the combinatorial headroom of a 5th word to unlock two capabilities that are mathematically impossible in 3 or 4 words:

1. **`w5` (Flagship — Self-Healing Global 5-Word Codec)**: A $(5, 4)$ Reed-Solomon Maximum Distance Separable (MDS) code over the prime field $\mathbb{F}_{3079}$. Every cell on Earth has a 5-word address with:
   - **100.00% single-word substitution detection** (impossible for 1 misheard word to resolve silently to a wrong location)
   - **100.00% single-swap detection**
   - **100.00% single-word erasure recovery** (drop ANY 1 word — `lumber.?.inlay.mammal.farmland` — and the offline decoder mathematically reconstructs the exact missing word and 2.8m × 3.5m cell)
   - **100.00% single-letter typo auto-healing** (every word pair has Damerau-Levenshtein distance ≥ 2, turning any 1-letter typo into an erasure healed by the other 4 words)
   - **≤ 5-candidate offline mishearing repair** (when 5 valid dictionary words fail the checksum, at most 5 valid single-word fixes exist worldwide, ranked offline by edit distance + Soundex phonetics + optional proximity)
   - **21.2 KB** total wordlist footprint, **zero** population tile maps, **100% global**.

2. **`w5s` (100% Global 5-Word Vivid Scenes)**: `Detail1.Actor.Verb.Detail2.Object` (e.g. `famous.tracker.parading.orchard.hats`) covering **100% of Earth's surface** (cities, trails, mountains, oceans) with **zero 4.2 MB population tile bitmap**, **100.00% rejection of all 119 non-identity word reorderings**, **~75.7% single-word substitution detection** via a built-in mod-4 weighted checksum, and **zero lexical overlap** with `w5` (auto-detectable without a prefix).

---

## 1. Frozen Tables & Integrity Digests

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `data/whatfive-words.txt` | 21,220 | `fda6b687e5d3e77b328e3b2e691a73ab3dcf8bd30f4bbce65529f7999e9526c7` |
| `data/whatfive-scenes.json` | 79,245 | `a3277597ef2878b6c59c9cb705123a9bc3fd43860692251fd938ac09d48b26dd` |

`whatfive-words.txt` contains exactly `P = 3,079` (prime) lowercase ASCII words (3–8 letters, average 5.89 letters), curated from the CC0 `english-global.txt` vocabulary with **0 Damerau-Levenshtein edit-distance-1 pairs** across all `4,738,581` pairs and **0 overlap** with `whatfive-scenes.json`'s `objects` list.

---

## 2. Grid (Shared with WhatFour & Plus Codes Precision-11)

- Input: WGS84 `(lat, lng)` with `|lat| <= 90`, `|lng| <= 180` (finite numbers).
- Convert to integer nanodegrees (ties to $+\infty$):
  - `r_nano = floor(lat * 1e9 + 0.5) + 90_000_000_000`
  - `c_nano = floor(lng * 1e9 + 0.5) + 180_000_000_000`
- Cell indices:
  - `row = min(7_199_999, floor(r_nano / 25_000))` in `[0, 7_200_000)`
  - `col = floor(c_nano / 31_250) mod 11_520_000` in `[0, 11_520_000)`
- Cell centre on decode:
  - `lat = (row + 0.5) / 40_000 - 90`
  - `lng = (col + 0.5) / 32_000 - 180`
- Standard precision-11 Plus Code: 5 interleaved base-20 pairs `(row // 5, col // 4)` in alphabet `23456789CFGHJMPQRVWX`, `+` after 8 symbols, final character `ALPHABET[(row % 5) * 4 + (col % 4)]`.

---

## 3. Shared 32-Bit Nonlinear Mixing & 5-Round Feistel Dispersal

All profiles use the same 32-bit unsigned mixing function `mix(u, r, salt)`:

```text
x = u32((u XOR u32(r * 0x9e3779b1)) XOR salt)
x = u32((x XOR (x >> 16)) * 0x7feb352d)
x = u32((x XOR (x >> 15)) * 0x846ca68b)
mix(u, r, salt) = u32(x XOR (x >> 16))
```

Forward 5-round 2D modular shear on `(s, t)` modulo `(S, T)`:
```text
t = (t + mix(s, 1, salt)) mod T
s = (s + mix(t, 2, salt)) mod S
t = (t + mix(s, 3, salt)) mod T
s = (s + mix(t, 4, salt)) mod S
t = (t + mix(s, 5, salt)) mod T
```

Reverse subtracts in order `r = 5` down to `1` with nonnegative modulo residues.

---

## 4. Profile `w5` · Self-Healing Reed-Solomon Global

- Constants: `P = 3079` (prime), `S = 9,216,000`, `T = 9,000,000`, `salt = 0x57355253` (`"W5RS"`).
- Note: `S * T = 82,944,000,000,000 = M * N` (exact bijection, zero wasted cells) and `S < P^2 = 9,480,241`, `T < P^2 = 9,480,241`.
- **Encode `(row, col)`**:
  1. `rq, rr = divmod(row, 64)`; `cq, cr = divmod(col, 80)`
  2. `s = cq * 64 + rr`; `t = rq * 80 + cr`
  3. `(s, t) = feistelForward(s, t, S, T, 0x57355253)`
  4. `d0, d1 = divmod(s, 3079)`; `d2, d3 = divmod(t, 3079)`
  5. `d4 = (d0 + 2*d1 + 3*d2 + 4*d3) mod 3079`
  6. Output `words[d0].words[d1].words[d2].words[d3].words[d4]`.
- **Decode `(d0, d1, d2, d3, d4)`**:
  1. Verify `(d0 + 2*d1 + 3*d2 + 4*d3 - d4) mod 3079 == 0`. Reject otherwise.
  2. `s = d0 * 3079 + d1`; `t = d2 * 3079 + d3`. Reject if `s >= S` or `t >= T`.
  3. Reverse 5-round Feistel shear.
  4. `cq, rr = divmod(s, 64)`; `rq, cr = divmod(t, 80)`; `row = rq * 64 + rr`, `col = cq * 80 + cr`.
- **Single-Word Erasure Recovery**:
  - Parity check weights are `c = (1, 2, 3, 4, 3078)` with inverses mod `3079`: `c^-1 = (1, 1540, 2053, 770, 3078)`.
  - If exactly one position `k` is missing/unknown:
    $$d_k = \left(-c_k^{-1} \sum_{i \neq k} c_i d_i\right) \bmod 3079$$
  - Validate `s < S` and `t < T`.

---

## 5. Profile `w5s` · 100% Global 5-Word Vivid Scenes

- Format: `Detail1.Actor.Verb.Detail2.Object` (all lowercase ASCII, dots as separators).
- Constants: `S = 576,000`, `T = 144,000,000`, `VO_COUNT = 696,104`, `salt = 0x57355343` (`"W5SC"`).
- Note: `S * T = 82,944,000,000,000 = M * N` (exact bijection).
- **Encode `(row, col)`**:
  1. `rq, rr = divmod(row, 25)`; `cq, cr = divmod(col, 2)`
  2. `s = rq * 2 + cr`; `t = cq * 25 + rr`
  3. `(s, t) = feistelForward(s, t, S, T, 0x57355343)`
  4. Colexicographically unrank `s` to `0 <= d1 < d2 < 1095` (`s = d2*(d2-1)/2 + d1`).
  5. `a_base, vo_idx = divmod(t, 696_104)` (`0 <= a_base <= 206`).
  6. Unrank `vo_idx` to semantically compatible `(v, o)` where `action[verbs[v]] in pairs[target[objects[o]]]`.
  7. Compute mod-4 weighted checksum: `chk = (d1 + 3*d2 + v + 3*o + a_base) & 3`.
  8. `a = a_base * 4 + chk` (`0 <= a < 828 < 852`).
  9. Output `details[d1].actors[a].verbs[v].details[d2].objects[o]`.
- **Properties**:
  - Because `details`, `actors`, `verbs`, `objects` are pairwise disjoint AND `d1 < d2` is enforced, **100% of all 119 non-identity permutations** are invalid.
  - Because `objects` has **0 overlap** with `whatfive-words.txt`, `w5` and `w5s` are **100% auto-detectable without a prefix**.

---

## 6. Share Fragments

- `#w5/<five.words>/<PlusCode>` or `#w5s/<five.words>/<PlusCode>`
- QR code payload: standard `geo:<lat>,<lng>` (RFC 5870), signed decimal degrees to 7 decimal places.

---

## 7. Reference Test Vectors

| Place | Lat, Lng | Plus Code | `w5` (Self-Healing) | `w5s` (Global Scene) |
| --- | --- | --- | --- | --- |
| Tower Bridge, London | `51.505476, -0.075405` | `9C3XGW4F+5RX` | `lumber.sapling.inlay.mammal.farmland` | `blunt.hyena.catalogued.current.clips` |
| Statue of Liberty, NYC | `40.689247, -74.044502` | `87G7MXQ4+M5X` | `hurdle.meadow.bag.building.workout` | `famous.tracker.parading.orchard.hats` |
| Taj Mahal, Agra | `27.175145, 78.042142` | `7JVW52GR+3V2` | `brim.shorts.singing.beacon.cycle` | `moving.angelfish.designed.globe.blazers` |
| Mount Everest Summit | `27.988121, 86.924975` | `7MV8XWQF+6XX` | `logo.planner.gene.north.beret` | `waving.crayon.wins.astonished.whistles` |
| Point Nemo (Pacific) | `-48.876667, -123.393333` | `443R4JF4+8MM` | `kennel.broken.intern.guard.husk` | `oval.electrician.documented.boat.wrenches` |
| North Pole | `90.0, 0.0` | `CFX2X2X2+X2R` | `spoon.groupie.venom.flint.ponytail` | `speeding.canary.shines.border.breakfasts` |
| South Pole | `-90.0, 0.0` | `2F222222+222` | `reggae.skillet.stucco.client.knuckle` | `mustard.gecko.polishes.casual.turnips` |
