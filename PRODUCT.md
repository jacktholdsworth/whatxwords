# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Explorers, developers, and geography nerds** comparing 2, 3, 4, 5, and 6-word location addressing systems on a live world map, testing offline encoding/decoding and error correction.
- **Friends, festival-goers, and casual sharers** looking up funny, memorable 6-word global comedy addresses (`w6f`) or 3-word town roasts (`w3f`) to share pins with a laugh.
- **Outdoor / radio / offline users** inspecting how `w5` Reed-Solomon self-healing catches misheard words and recovers missing words completely offline.

## Product Purpose

WhatXWords turns any coordinate on Earth into deterministic, human-readable word addresses across five open-spec modes (`w6f`, `w3f`, `w5`, `w5s`, `w2g`) on a full-bleed interactive map—zero accounts, zero central lookup servers, and full offline verifiability via standard Plus Codes (`precision-11`) and RFC 5870 `geo:` QR codes.

## Positioning

Unlike closed 3-word systems (what3words) or single-length 4-word tools (WhatFour), WhatXWords exposes the full $X$-word tradeoff spectrum in one offline engine: 6-word global comedy with zero filler (`w6f`), 3-word town roasts (`w3f`), 5-word mathematically self-healing Reed-Solomon addresses over $\mathbb{F}_{3079}$ (`w5`), 100% Earth-wide 5-word scenes with zero population tile bitmap (`w5s`), and a working 2-word feasibility lab (`w2g` / `w2local`).

## Operating Context

- Full-viewport interactive map used on desktop and mobile phones, often outdoors or while sharing a link via chat.
- Deep-link hash fragments (`#w6f/...`, `#w3f/...`, `#w5/...`, `#w5s/...`, `#w2g/...`) open straight to the pinned cell.
- Standalone offline HTML fallback (`/offline.html`) and JSON API (`/api/encode`, `/api/decode`).

## Capabilities and Constraints

- Zero runtime accounts, paywalls, or tracking.
- All 5 codecs run bit-for-bit identically in browser JS, Node.js (`whatfive.cjs`), and Python (`whatfive.py`).
- Map rendering uses Google Maps Platform (`@vis.gl/react-google-maps` with `AdvancedMarker`, `Pin`, `DEMO_MAP_ID`, and `internalUsageAttributionIds`).
- Never rely on mnemonic word codes for emergency dispatch.

## Brand Commitments

- **Name:** `whatxwords` / **WhatXWords**
- **Voice:** Crisp, witty, technically honest, and grounded in real cartographic math.

## Evidence on Hand

- Frozen SHA-256 verified wordlists: `data/whatfive-words.txt` (3,079 prime words, ED ≥ 2), `data/whatfive-scenes.json` (3,981 4-role scene words), `data/whatx-funny.json` (1,271 6-slot pairwise-disjoint comedy words).
- Verified test suite: `tests/test_whatfive.py` (100% single-word error detection, swap detection, erasure recovery, and JS↔Python conformance).
- Specification & comparative study: `SPEC.md`, `ANALYSIS.md`.

## Product Principles

1. **Map first, chrome light:** The live Earth and highlighted grid cell own the viewport; controls stay compact, scannable, and non-blocking.
2. **Honest math, instant proof:** Users can break any address (erase, typo, swap, mishear) or slide WhatTwo resolution and watch the math respond immediately.
3. **Portable forever:** Every pin carries standard Plus Code, GPS coordinates, and RFC 5870 `geo:` QR code so pins outlive any website.
4. **Zero silent failures:** Errors explain what happened and offer direct recovery actions.

## Accessibility & Inclusion

- WCAG AA contrast (≥ 4.5:1 normal text, ≥ 3:1 large text) across every floating surface, button, placeholder, and mode badge.
- Full keyboard navigation, visible focus rings, `role="dialog"` modals with `Escape` close, and `prefers-reduced-motion` support.
