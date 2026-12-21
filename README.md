# WhatXWords

**Deterministic, offline, open-spec 2, 3, 5, and 6-word addresses for every spot on Earth.**

Live app: **[https://whatxwords.cloud.run](https://whatxwords.cloud.run)** · Interactive API docs: **[https://whatxwords.cloud.run/docs](https://whatxwords.cloud.run/docs)**

Built on Google's precision-11 [Plus Code](https://github.com/google/open-location-code) grid (`82,944,000,000,000` cells, ~2.8 m × up to ~3.5 m), comparing **what3words** (3 words), Ben Tossell's **WhatFour** (4 words), the mathematical ceiling of **WhatTwo** (2 words), self-healing **WhatFive** (5 words), and global comedy addressing (**6w Funny** & **3w Roast**).

---

## Five Deterministic Modes

| Mode | Words | Resolution | Highlights | Example (Tower Bridge, London) |
| --- | :---: | --- | --- | --- |
| **`w6f`** *(6w Funny)* | 6 | ~3 m × 3 m (100% global) | Pairwise-disjoint comedy grammar (`Adj · Subject · Verb · Adj · Mod · Punch`), all 719 reorderings rejected | `oafish.hippo.glides.vermilion.sauerkraut.overalls` |
| **`w3f`** *(3w Roast)* | 3 | ~11 km town grid | Punchy `150³` S-tier comedy punchlines (`Adj · Subject · Punch`) | `puddled.flea.quack` |
| **`w5`** *(5w Heal)* | 5 | ~3 m × 3 m (100% global) | $(5,4)$ Reed-Solomon MDS code over $\mathbb{F}_{3079}$ (`21.2 KB` ED ≥ 2 wordlist); 100% single-word erasure recovery & single-letter typo auto-healing | `lumber.sapling.inlay.mammal.farmland` |
| **`w5s`** *(5w Scene)* | 5 | ~3 m × 3 m (100% global) | Vivid 5-word phrases (`Detail1 · Actor · Verb · Detail2 · Object`) with 0 MB tile map & 100% swap rejection | `blunt.hyena.catalogued.current.clips` |
| **`w2g`** *(2w Coarse)* | 2 | ~6.7 km global | Demonstrates the information-theoretic ceiling of 2-word addressing (global 3 m requires 9.11M words) | `sauna.turban` |

---

## Key Features

- **Reverse Phrase Finder ("Where on Earth Is This Phrase?"):** Pick any 3-word roast or 6-word comedy combo from the vocabulary and fly straight to the coordinates that own it.
- **Hall of Funny Spots & Bookmarks:** Submit verified real-world comedy locations (deduplicated by `profile + Plus Code`), upvote community finds, toggle community pins on the map, and keep private personal bookmarks.
- **Raster Social Preview Cards (`/og.png` & `/og.svg`):** Sharing `https://whatxwords.cloud.run/?w=<words>` serves dynamic Open Graph & Twitter Summary Large Image cards (`1200×630` PNG) plus one-tap client-side PNG downloads and native Web Share.
- **100% Offline Zero-Dependency Codecs:** Identical bit-for-bit JavaScript (`whatfive.js` / `whatfive.cjs`) and Python (`whatfive.py`) libraries with SHA-256 verified frozen wordlists.

---

## HTTP API (Zero Key Required)

```bash
# Encode coordinates into all 5 profiles
curl "https://whatxwords.cloud.run/api/encode?lat=51.505476&lng=-0.075405"

# Decode any WhatXWords phrase, Plus Code, or fragment
curl "https://whatxwords.cloud.run/api/decode?q=oafish.hippo.glides.vermilion.sauerkraut.overalls"

# Render a 1200x630 PNG social card (also available as /og.svg)
curl -o card.png "https://whatxwords.cloud.run/og.png?q=oafish.hippo.glides.vermilion.sauerkraut.overalls&label=Tower+Bridge"
```

---

## Offline Library Quick Start

```bash
# Python CLI (zero dependencies)
python3 whatfive.py 51.505476,-0.075405
python3 whatfive.py lumber.?.inlay.mammal.farmland

# Node.js (zero dependencies)
node -e "const wx = require('./whatfive.cjs').loadDefault(); console.log(wx.encodeFunnySix(51.505476, -0.075405).words);"

# Run codec conformance & JS <-> Python parity suite
python3 tests/test_whatfive.py

# Build web app & run Playwright desktop/mobile E2E smoke tests
bun install && bun run build
python3 tests/test_ui_smoke.py
```

---

## Documentation

- [SPEC.md](SPEC.md) — Formal open specification, frozen SHA-256 digests, and reference test vectors
- [ANALYSIS.md](ANALYSIS.md) — Comparative engineering study of WhatTwo vs what3words vs WhatFour vs WhatFive
- [DESIGN.md](DESIGN.md) — *"The Pocket Survey Atlas"* design system tokens & accessibility rules
- [PRODUCT.md](PRODUCT.md) — Product vision, audience, and core workflows
