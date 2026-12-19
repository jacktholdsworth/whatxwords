# WhatFive

**Five words for any spot on Earth — self-healing, offline, and open-spec.**

Built on Google's precision-11 [Plus Code](https://github.com/google/open-location-code) grid (`82,944,000,000,000` cells, ~2.8 m × up to ~3.5 m), informed by a comparative study of **what3words**, Ben Tossell's **WhatFour**, and the mathematical limits of **WhatTwo**.

## Two Disjoint Profiles

1. **`w5` (Flagship — Self-Healing Reed-Solomon Global)**:
   - $(5, 4)$ Reed-Solomon MDS code over prime field $\mathbb{F}_{3079}$ (`data/whatfive-words.txt`, 21.2 KB, 0 edit-distance-1 pairs).
   - **100.00% single-word substitution detection** & **100.00% single-swap detection**.
   - **100.00% single-word erasure recovery** (`lumber.?.inlay.mammal.farmland` → heals `sapling` offline!).
   - **100.00% single-letter typo auto-healing** & **≤ 5-candidate offline mishearing repair**.
2. **`w5s` (100% Global 5-Word Vivid Scenes)**:
   - `Detail1.Actor.Verb.Detail2.Object` (e.g. `famous.tracker.parading.orchard.hats`) on **100% of Earth's surface** with **zero 4.2 MB population tile map**.
   - **100.00% rejection of all 119 non-identity permutations** (`d1 < d2` + pairwise disjoint roles) and **~75.7% single-word substitution detection** (mod-4 weighted checksum).
   - Auto-detectable vs `w5` with zero prefix (`objects` has 0 overlap with `whatfive-words.txt`).

## Quick Start (Zero Dependencies)

```bash
# Python CLI
python3 whatfive.py 51.505476,-0.075405
python3 whatfive.py lumber.?.inlay.mammal.farmland
python3 whatfive.py lumber.sibling.inlay.mammal.farmland

# Node.js
node -e "const wf = require('./whatfive.js').loadDefault(); console.log(wf.encode(51.505476, -0.075405).words);"

# Run full conformance & mathematical verification suite (Python + JS cross-check)
python3 tests/test_whatfive.py

# Build single-file offline HTML converter (index.html)
python3 build_offline.py
```

See [SPEC.md](SPEC.md) for the formal open specification and [ANALYSIS.md](ANALYSIS.md) for the full **WhatTwo vs what3words vs WhatFour vs WhatFive** engineering analysis.
