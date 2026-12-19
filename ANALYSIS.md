# Comparative Study: WhatTwo vs what3words vs WhatFour vs WhatFive

## 1. The Combinatorial Spectrum ($N = 82.944 \times 10^{12}$ Plus Code Precision-11 Cells)

Earth's surface area is $510.07\text{ million km}^2$. Dividing the globe into ~3 m × 3 m squares produces **$5.7 \times 10^{13}$ cells** (what3words) or **$8.2944 \times 10^{13}$ cells** (Plus Code precision-11, ~46.24 bits of entropy).

| System | Words | Vocabulary Size | Address Space | Edit Dist ≥ 2? | 1-Word Substitution Detection | 1-Word Swap Detection | 1-Word Erasure Recovery | Global Grammatical Scenes? | Data Size | License |
| --- | :---: | ---: | ---: | :---: | :---: | :---: | :---: | :---: | ---: | --- |
| **WhatTwo (3m Global)** | **2** | **9,107,360** *(impossible)* | — | ❌ | 0% | 0% | ❌ | ❌ | — | N/A |
| **WhatTwo (`w2g` Coarse)** | **2** | 3,000 | $9.0 \times 10^6$ (~6.7 km) | ✅ | 0% | 0% | ❌ | ❌ | 21 KB | Open |
| **WhatTwo (`w2local` Metro)** | **2** | 3,079 | $9.48 \times 10^6$ (~8.6×6.7 km in London) | ✅ | 0% | 0% | ❌ | ❌ | 21 KB | Open |
| **what3words** | **3** | 40,000 | $6.4 \times 10^{13}$ | ❌ (plurals, homophones) | ~11% | ~0% | ❌ | ❌ | Proprietary | Closed / Patented |
| **WhatFour (`v2g` + `v2`)** | **4** | 3,600 (`v2g`) / 3,981 (`v2`) | $8.39 \times 10^{13}$ | ✅ | ~1.2% (`v2g`) / ~0% (`v2`) | 100% | ❌ | 0.7% area / 91% pop (4.2 MB tiles) | 4.3 MB | Apache-2.0 / CC0 |
| **WhatFive (`w5` Flagship)** | **5** | **3,079 (prime)** | $2.77 \times 10^{17}$ (MDS code) | ✅ (verified 0 collisions) | **100.00%** | **100.00%** | **100.00%** | N/A (5-word MDS) | **21 KB** | Open / CC0 |
| **WhatFive (`w5s` Scenes)** | **5** | 3,981 (4 disjoint roles) | $3.55 \times 10^{14}$ | ✅ | **~75.7%** (mod-4) | **100.00%** (all 119 perms) | ❌ | **100% of Earth** (no tiles!) | **79 KB** | Open / CC0 |

---

## 2. Why WhatFour Improved on what3words — and Where 4 Words Still Hits a Wall

Ben Tossell's **WhatFour** (`github.com/bentossell/whatfour`) made major breakthroughs over what3words:
- **Open standard & offline**: Built directly on Google Plus Codes precision-11, `geo:` QR URIs, and GeoJSON, with zero API keys or central lookup server.
- **11× smaller vocabulary**: Moving from 3 words to 4 drops the minimum vocabulary from `38,485` to `3,018`, enabling a clean 3,600-word list with **Damerau-Levenshtein edit distance ≥ 2** (no single-letter typos can collide with another dictionary word) and pronunciation screening.
- **1-bit swap protection**: Using even permutation parity in `v2g` catches any single swap of two words.
- **Memorable scenes (`v2`)**: In populated areas, `Detail.Actor.Verb.Object` creates vivid cartoon captions (`salty.blackbird.flings.chocolates`).

However, **4 words still runs straight into an entropy ceiling**:
1. **No protection against a misheard word**: $3{,}600 \times 3{,}599 \times 3{,}598 \times 3{,}597 / 2 = 8.39 \times 10^{13}$, leaving only **1.16% unassigned space** over Earth's $8.2944 \times 10^{13}$ cells. If someone mishears ONE word on a phone/radio as another valid word, **~98.8% of the time it silently decodes to a completely wrong spot on Earth**.
2. **No erasure recovery**: Missing one word means total failure; there is no redundancy to recover it.
3. **Grammatical scenes can't cover Earth**: Semantic 4-word scenes only yield `5.87 × 10^11` addresses (~0.7% of Earth), requiring a **4.2 MB** Elias-gamma population tile bitmap (`tiles-v2.gamma64`) and forcing mountains, trails, national parks, and oceans onto a separate `v2g` format.

---

## 3. What Five Words Unlocks (`WhatFive`)

Adding a 5th word transforms addressing from **fragile compression** into **error-correcting coding**:

1. **Self-Healing Reed-Solomon $(5, 4)$ MDS (`w5`)**:
   - Because $3{,}079^4 = 8.9875 \times 10^{13} > 8.2944 \times 10^{13}$, **any 4 words carry the entire planet's coordinates**, and the **5th word is a full $\mathbb{F}_{3079}$ Reed-Solomon parity word** (`d4 = (d0 + 2d1 + 3d2 + 4d3) mod 3079`).
   - **100% single-word error detection**: Every single-word substitution produces a nonzero syndrome.
   - **100% single-word erasure recovery**: Drop *any* 1 word (`lumber.?.inlay.mammal.farmland`) → uniquely reconstructed offline.
   - **100% single-letter typo auto-healing**: Edit distance ≥ 2 flags the typo as unknown → Reed-Solomon heals it automatically.
   - **≤ 5-candidate offline mishearing repair**: If 5 valid words fail the checksum, testing all 5 positions as erasures yields at most 5 valid fixes worldwide, ranked offline by edit distance + Soundex + proximity.
2. **100% Global Vivid Scenes (`w5s`)**:
   - Adding a second distinct adjective (`Detail1.Actor.Verb.Detail2.Object`, `d1 < d2`) expands coherent cartoon scenes from `5.87 × 10^11` to **`3.55 × 10^14`** — **4.28× the entire Earth**!
   - Works on **100% of the planet** (Everest, Point Nemo, hiking trails, cities) with **zero 4.2 MB tile bitmap**, **100% permutation rejection**, and a **mod-4 checksum** catching ~75.7% of single-word substitutions.

---

## 4. Considering "WhatTwo" (2 Words): Exact Feasibility Analysis

Can we create **WhatTwo** (2 words)?

### A. Global 3m × 3m WhatTwo: **Mathematically Impossible**
- Needs $V^2 \ge 8.2944 \times 10^{13} \implies V \ge \mathbf{9{,}107{,}360}$ unique words (or `7,549,834` for what3words' 57T grid).
- Total words in the entire Oxford English Dictionary (including archaic/technical words): ~170,000–600,000.
- Clean, unambiguous, edit-distance ≥ 2 English words: ~3,000–4,000.
- **Shortfall**: ~2,500× too few clean English words (**~6,000,000×** too small in address space!).

### B. The 4 Real Ways WhatTwo *Can* Work (and Their Exact Tradeoffs)

| Approach | Resolution / Scope | Vocabulary Needed | Verdict & Catch |
| --- | --- | ---: | --- |
| **1. Global Coarse Grid (`w2g`)** | **~6.7 km × 6.7–13.3 km** everywhere on Earth (3,000 × 3,000 cells) | **3,000** clean words | **Viable for town/sector scale** (implemented in `whatfive.js` & `whatfive.py`!), useless for street/doorway scale. Even 40,000 words only reaches ~565 m squares. |
| **2. City-Anchored 3m (`w2local`)** | **Exact 3m × 3m** inside a `3,079 × 3,079` cell window around a named city anchor | **3,079** clean words | **Implemented in `whatfive.js` & `whatfive.py`!** Works for tight city cores (e.g., Big Ben from Trafalgar Square = `nursing.desktop`), **but** at London's latitude the entire window is only **~8.6 km N–S × ~6.7 km E–W**: Tower Bridge (just 3.63 km east of Trafalgar Square!) **already falls outside the window**! Plus, requiring a city name ("London + 2 words") turns it back into 3 tokens with ambiguous city borders. |
| **3. Urban Land Only (1.5% of Earth)** | 2.2M km² built-up land at 3m × 3m = $2.44 \times 10^{11}$ cells | **~494,000** words | Still **impossible** at 3m! Even at 50m × 50m city-block scale, it requires ~30,000 words + a giant urban polygon dataset. |
| **4. POI / Building Registry Only** | ~150M–400M named POIs/buildings (non-grid) | **20,000** words | Breaks grid geocoding (cannot address parks, trails, beaches, unmarked doors) and requires a massive centralized database. |

### C. Zero Error Tolerance in 2 Words
Even when coarsened or city-anchored, 2 words has **0 bits of error detection**: every misheard word silently resolves to a valid wrong location, and even single-swap detection requires halving the covered area.
