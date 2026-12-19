/**
 * WhatFive — Open-spec 5-word self-healing & global-scene location codecs,
 * plus WhatTwo feasibility reference codecs.
 *
 * Zero runtime dependencies. Works in Node.js (20+) and modern browsers.
 * Grid: WGS84 Plus Code precision-11 (M = 7,200,000 rows x N = 11,520,000 cols = 82.944T cells).
 *
 * Profiles:
 *   - w5      : Flagship Self-Healing 5-Word Global (Reed-Solomon (5,4) MDS over F_3079).
 *               100% single-word error detection, 100% single-swap detection,
 *               100% single-word erasure recovery, <=5-candidate offline mishearing repair.
 *   - w5s     : 100% Global 5-Word Vivid Scenes (Detail1.Actor.Verb.Detail2.Object).
 *               Zero population tile bitmap, 100% reordering rejection (d1 < d2 + disjoint roles),
 *               75% single-word substitution detection via mod-4 weighted checksum.
 *   - w2g     : WhatTwo Global Coarse reference codec (3,000 x 3,000 grid, ~6.7 km resolution).
 *   - w2local : WhatTwo Metro-Anchored 3m reference codec (3,079 x 3,079 precision-11 window).
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WhatFive = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ALPHABET = '23456789CFGHJMPQRVWX';
  const M = 7200000;
  const N = 11520000;

  // w5 (Reed-Solomon (5,4) over F_3079)
  const P = 3079;
  const S5 = 9216000; // 144,000 * 64
  const T5 = 9000000; // 112,500 * 80
  const SALT_W5 = 0x57355253; // "W5RS"
  // Weights for d0 + 2*d1 + 3*d2 + 4*d3 + 3078*d4 == 0 (mod 3079)
  const RS_WEIGHTS = [1, 2, 3, 4, 3078];
  const RS_INV = [1, 1540, 2053, 770, 3078];

  // w5s (100% Global 5-word scenes)
  const S5S = 576000;
  const T5S = 144000000;
  const SALT_W5S = 0x57355343; // "W5SC"

  // w2g (WhatTwo global coarse 3000 x 3000)
  const W2G_ROWS = 3000;
  const W2G_COLS = 3000;
  const SALT_W2G = 0x57324742; // "W2GB"

  // w2local (WhatTwo metro-anchored 3079 x 3079 precision-11 cells)
  const SALT_W2L = 0x57324c43; // "W2LC"

  // w6f (What6FunnyWords: 100% global 3m 6-word comedy)
  const SALT_W6F = 0x57364655; // "W6FU"

  // w3f (What3FunnyWords: 100% global ~11km town roast 1800 x 1800)
  const W3F_ROWS = 1800;
  const W3F_COLS = 1800;
  const SALT_W3F = 0x57334655; // "W3FU"

  const EXPECTED_WORDS_SHA256 =
    'fda6b687e5d3e77b328e3b2e691a73ab3dcf8bd30f4bbce65529f7999e9526c7';
  const EXPECTED_SCENES_SHA256 =
    'a3277597ef2878b6c59c9cb705123a9bc3fd43860692251fd938ac09d48b26dd';
  const EXPECTED_FUNNY_SHA256 =
    'bacca665e03157286f88f2c9c0db09eb64e0ff15df2ff657388240279706f9ca';

  const mod = (x, m) => ((x % m) + m) % m;

  function mix(u, r, salt) {
    let x = ((u ^ Math.imul(r, 0x9e3779b1)) ^ salt) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  }

  function feistelForward(s, t, S, T, salt) {
    t = (t + mix(s, 1, salt)) % T;
    s = (s + mix(t, 2, salt)) % S;
    t = (t + mix(s, 3, salt)) % T;
    s = (s + mix(t, 4, salt)) % S;
    t = (t + mix(s, 5, salt)) % T;
    return [s, t];
  }

  function feistelReverse(s, t, S, T, salt) {
    t = mod(t - mix(s, 5, salt), T);
    s = mod(s - mix(t, 4, salt), S);
    t = mod(t - mix(s, 3, salt), T);
    s = mod(s - mix(t, 2, salt), S);
    t = mod(t - mix(s, 1, salt), T);
    return [s, t];
  }

  function latLngToCell(lat, lng) {
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      return null;
    }
    const rNano = Math.floor(lat * 1e9 + 0.5) + 9e10;
    const cNano = Math.floor(lng * 1e9 + 0.5) + 18e10;
    const row = Math.min(M - 1, Math.floor(rNano / 25000));
    const col = mod(Math.floor(cNano / 31250), N);
    return { row, col };
  }

  function cellToPlus(row, col) {
    let s = ALPHABET[(row % 5) * 4 + (col % 4)];
    let r = Math.floor(row / 5);
    let c = Math.floor(col / 4);
    for (let i = 0; i < 5; i++) {
      s = ALPHABET[r % 20] + ALPHABET[c % 20] + s;
      r = Math.floor(r / 20);
      c = Math.floor(c / 20);
    }
    return s.slice(0, 8) + '+' + s.slice(8);
  }

  function plusToCell(code) {
    if (typeof code !== 'string') return null;
    const clean = code.trim().toUpperCase();
    if (!/^[23456789CFGHJMPQRVWX]{8}\+[23456789CFGHJMPQRVWX]{3}$/.test(clean)) return null;
    const digits = clean.replace('+', '');
    let r = 0;
    let c = 0;
    for (let i = 0; i < 10; i += 2) {
      r = r * 20 + ALPHABET.indexOf(digits[i]);
      c = c * 20 + ALPHABET.indexOf(digits[i + 1]);
    }
    const last = ALPHABET.indexOf(digits[10]);
    r = r * 5 + Math.floor(last / 4);
    c = c * 4 + (last % 4);
    if (r >= M || c >= N) return null;
    return { row: r, col: c };
  }

  function cellBounds(row, col) {
    const south = row / 40000 - 90;
    const west = col / 32000 - 180;
    const lat = south + 0.5 / 40000;
    const lng = west + 0.5 / 32000;
    return {
      row,
      col,
      lat,
      lng,
      south,
      west,
      north: south + 1 / 40000,
      east: west + 1 / 32000,
      plus: cellToPlus(row, col),
      geoUri: `geo:${lat.toFixed(7)},${lng.toFixed(7)}`,
    };
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371.0088;
    const toRad = Math.PI / 180;
    const dLat = (lat2 - lat1) * toRad;
    const dLng = (lng2 - lng1) * toRad;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  // Optimal String Alignment (Damerau-Levenshtein) distance
  function editDistance(a, b) {
    const m = a.length;
    const n = b.length;
    if (a === b) return 0;
    if (m === 0) return n;
    if (n === 0) return m;
    const d = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
    for (let i = 0; i <= m; i++) d[i][0] = i;
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let best = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          best = Math.min(best, d[i - 2][j - 2] + 1);
        }
        d[i][j] = best;
      }
    }
    return d[m][n];
  }

  function soundex(word) {
    const s = word.toUpperCase().replace(/[^A-Z]/g, '');
    if (!s) return '';
    const map = {
      B: 1, F: 1, P: 1, V: 1,
      C: 2, G: 2, J: 2, K: 2, Q: 2, S: 2, X: 2, Z: 2,
      D: 3, T: 3,
      L: 4,
      M: 5, N: 5,
      R: 6,
    };
    let out = s[0];
    let prev = map[s[0]] || 0;
    for (let i = 1; i < s.length && out.length < 4; i++) {
      const code = map[s[i]] || 0;
      if (code && code !== prev) out += code;
      if (s[i] !== 'H' && s[i] !== 'W') prev = code;
    }
    return (out + '000').slice(0, 4);
  }

  function createCodec(words, scenesData, funnyData) {
    if (!Array.isArray(words) || words.length !== P) {
      throw new Error(`Expected ${P} words for WhatXWords w5`);
    }
    const wordToId = new Map();
    for (let i = 0; i < words.length; i++) wordToId.set(words[i], i);
    if (wordToId.size !== P) throw new Error('Duplicate words in WhatFive wordlist');

    // --- w5s scene tables (optional if scenesData provided) ---
    let sceneCodec = null;
    if (scenesData) {
      const { details, actors, verbs, objects, action, target, pairs } = scenesData;
      const dMap = new Map(details.map((w, i) => [w, i]));
      const aMap = new Map(actors.map((w, i) => [w, i]));
      const vMap = new Map(verbs.map((w, i) => [w, i]));
      const oMap = new Map(objects.map((w, i) => [w, i]));

      // Precompute allowed object indices per action label
      const allowedByAction = new Map();
      const rankByAction = new Map();
      const targetAllowedSets = new Map();
      for (const [tClass, acts] of Object.entries(pairs)) {
        targetAllowedSets.set(tClass, new Set(acts));
      }
      const uniqueActions = new Set(Object.values(action));
      for (const act of uniqueActions) {
        const list = [];
        const rMap = new Map();
        for (let oi = 0; oi < objects.length; oi++) {
          const tClass = target[objects[oi]];
          if (targetAllowedSets.get(tClass).has(act)) {
            rMap.set(oi, list.length);
            list.push(oi);
          }
        }
        allowedByAction.set(act, list);
        rankByAction.set(act, rMap);
      }

      const vOffsets = new Int32Array(verbs.length + 1);
      for (let vi = 0; vi < verbs.length; vi++) {
        vOffsets[vi + 1] = vOffsets[vi] + allowedByAction.get(action[verbs[vi]]).length;
      }
      const VO_COUNT = vOffsets[verbs.length]; // 696,104

      function unrankVO(voIdx) {
        // Binary search vOffsets
        let lo = 0;
        let hi = verbs.length - 1;
        while (lo <= hi) {
          const mid = (lo + hi) >>> 1;
          if (vOffsets[mid] <= voIdx && voIdx < vOffsets[mid + 1]) {
            const act = action[verbs[mid]];
            const oi = allowedByAction.get(act)[voIdx - vOffsets[mid]];
            return [mid, oi];
          }
          if (voIdx < vOffsets[mid]) hi = mid - 1;
          else lo = mid + 1;
        }
        return null;
      }

      function rankVO(vi, oi) {
        const act = action[verbs[vi]];
        const rMap = rankByAction.get(act);
        const rank = rMap.get(oi);
        if (rank === undefined) return -1;
        return vOffsets[vi] + rank;
      }

      function encodeSceneCell(row, col) {
        const rq = Math.floor(row / 25);
        const rr = row % 25;
        const cq = Math.floor(col / 2);
        const cr = col % 2;
        let s = rq * 2 + cr;
        let t = cq * 25 + rr;
        [s, t] = feistelForward(s, t, S5S, T5S, SALT_W5S);

        // Colexicographic unrank s -> d1 < d2 in [0, details.length)
        let d2 = Math.floor((1 + Math.sqrt(1 + 8 * s)) / 2);
        while ((d2 * (d2 - 1)) / 2 > s) d2--;
        while (((d2 + 1) * d2) / 2 <= s) d2++;
        const d1 = s - (d2 * (d2 - 1)) / 2;

        const aBase = Math.floor(t / VO_COUNT);
        const voIdx = t % VO_COUNT;
        const [v, o] = unrankVO(voIdx);
        const chk = (d1 + 3 * d2 + v + 3 * o + aBase) & 3;
        const a = aBase * 4 + chk;

        const phrase = `${details[d1]}.${actors[a]}.${verbs[v]}.${details[d2]}.${objects[o]}`;
        const bounds = cellBounds(row, col);
        return {
          version: 'w5s',
          words: phrase,
          tokens: [details[d1], actors[a], verbs[v], details[d2], objects[o]],
          checksum: chk,
          ...bounds,
          fragment: `#w5s/${phrase}/${bounds.plus}`,
        };
      }

      function decodeScene(text) {
        if (typeof text !== 'string') return null;
        const clean = text.trim().toLowerCase();
        if (!/^[a-z]+(?:[.\s]+[a-z]+){4}$/.test(clean)) return null;
        const parts = clean.split(/[.\s]+/);
        const d1 = dMap.get(parts[0]);
        const a = aMap.get(parts[1]);
        const v = vMap.get(parts[2]);
        const d2 = dMap.get(parts[3]);
        const o = oMap.get(parts[4]);
        if (
          d1 === undefined ||
          a === undefined ||
          v === undefined ||
          d2 === undefined ||
          o === undefined
        ) {
          return null;
        }
        // Canonical detail ordering rejects Detail1 <-> Detail2 swaps
        if (d1 >= d2) return null;
        const voIdx = rankVO(v, o);
        if (voIdx < 0) return null;

        const aBase = a >> 2;
        const chk = a & 3;
        const expectedChk = (d1 + 3 * d2 + v + 3 * o + aBase) & 3;
        if (chk !== expectedChk) return null;

        let s = (d2 * (d2 - 1)) / 2 + d1;
        let t = aBase * VO_COUNT + voIdx;
        if (s >= S5S || t >= T5S) return null;

        [s, t] = feistelReverse(s, t, S5S, T5S, SALT_W5S);
        const rq = Math.floor(s / 2);
        const cr = s % 2;
        const cq = Math.floor(t / 25);
        const rr = t % 25;
        const row = rq * 25 + rr;
        const col = cq * 2 + cr;
        if (row >= M || col >= N) return null;

        const phrase = parts.join('.');
        const bounds = cellBounds(row, col);
        return {
          version: 'w5s',
          words: phrase,
          tokens: parts,
          checksum: chk,
          ...bounds,
          fragment: `#w5s/${phrase}/${bounds.plus}`,
        };
      }

      sceneCodec = {
        VO_COUNT,
        encodeSceneCell,
        encodeScene(lat, lng) {
          const cell = latLngToCell(lat, lng);
          return cell ? encodeSceneCell(cell.row, cell.col) : null;
        },
        decodeScene,
        isObjectWord: (w) => oMap.has(w),
      };
    }

    // --- w5 (Flagship Self-Healing Reed-Solomon (5,4) over F_3079) ---
    function encodeCell(row, col) {
      const rq = Math.floor(row / 64);
      const rr = row % 64;
      const cq = Math.floor(col / 80);
      const cr = col % 80;
      let s = cq * 64 + rr;
      let t = rq * 80 + cr;
      [s, t] = feistelForward(s, t, S5, T5, SALT_W5);

      const d0 = Math.floor(s / P);
      const d1 = s % P;
      const d2 = Math.floor(t / P);
      const d3 = t % P;
      const d4 = (d0 + 2 * d1 + 3 * d2 + 4 * d3) % P;

      const tokens = [words[d0], words[d1], words[d2], words[d3], words[d4]];
      const phrase = tokens.join('.');
      const bounds = cellBounds(row, col);
      return {
        version: 'w5',
        words: phrase,
        tokens,
        indices: [d0, d1, d2, d3, d4],
        parityWord: words[d4],
        ...bounds,
        fragment: `#w5/${phrase}/${bounds.plus}`,
      };
    }

    function encode(lat, lng) {
      const cell = latLngToCell(lat, lng);
      return cell ? encodeCell(cell.row, cell.col) : null;
    }

    function decodeIndices(ids) {
      const [d0, d1, d2, d3, d4] = ids;
      const syndrome = mod(d0 + 2 * d1 + 3 * d2 + 4 * d3 - d4, P);
      if (syndrome !== 0) return null;

      let s = d0 * P + d1;
      let t = d2 * P + d3;
      if (s >= S5 || t >= T5) return null;

      [s, t] = feistelReverse(s, t, S5, T5, SALT_W5);
      const cq = Math.floor(s / 64);
      const rr = s % 64;
      const rq = Math.floor(t / 80);
      const cr = t % 80;
      const row = rq * 64 + rr;
      const col = cq * 80 + cr;
      if (row >= M || col >= N) return null;

      const tokens = ids.map((i) => words[i]);
      const phrase = tokens.join('.');
      const bounds = cellBounds(row, col);
      return {
        version: 'w5',
        words: phrase,
        tokens,
        indices: ids.slice(),
        parityWord: tokens[4],
        ...bounds,
        fragment: `#w5/${phrase}/${bounds.plus}`,
      };
    }

    function decode(text) {
      if (typeof text !== 'string') return null;
      const clean = text.trim().toLowerCase();
      if (!/^[a-z]+(?:[.\s]+[a-z]+){4}$/.test(clean)) return null;
      const parts = clean.split(/[.\s]+/);
      const ids = parts.map((w) => wordToId.get(w));
      if (ids.includes(undefined)) return null;
      return decodeIndices(ids);
    }

    // Solve for missing index k given the other 4 valid word indices
    function solveErasure(ids, missingIdx) {
      let sum = 0;
      for (let i = 0; i < 5; i++) {
        if (i !== missingIdx) {
          sum = (sum + RS_WEIGHTS[i] * ids[i]) % P;
        }
      }
      // RS_WEIGHTS[missingIdx] * d_k + sum == 0 (mod P)
      const recoveredId = mod(-sum * RS_INV[missingIdx], P);
      const fullIds = ids.slice();
      fullIds[missingIdx] = recoveredId;
      const res = decodeIndices(fullIds);
      if (!res) return null;
      return {
        missingIndex: missingIdx,
        recoveredId,
        recoveredWord: words[recoveredId],
        result: res,
      };
    }

    /**
     * Single-word erasure recovery: accepts a 5-token phrase where ONE token is
     * missing ('?', '*', '_', '___', 'blank', or any unknown/misspelled word).
     */
    function recover(text) {
      if (typeof text !== 'string') return null;
      const clean = text.trim().toLowerCase();
      const parts = clean.split(/[.\s]+/).filter(Boolean);
      if (parts.length !== 5) return null;

      const ids = parts.map((w) => wordToId.get(w));
      const missing = [];
      for (let i = 0; i < 5; i++) {
        if (ids[i] === undefined) missing.push(i);
      }
      if (missing.length === 0) {
        const direct = decodeIndices(ids);
        return direct ? { status: 'valid', result: direct } : null;
      }
      if (missing.length > 1) return null;

      const solved = solveErasure(ids, missing[0]);
      if (!solved) return null;
      return {
        status: 'recovered_erasure',
        inputWord: parts[missing[0]],
        ...solved,
      };
    }

    /**
     * Full offline error diagnosis and repair for w5 addresses.
     * Detects: valid, single-word erasure/typo (auto-healed), word swap, or single-word mishearing.
     */
    function diagnose(text, nearLat = null, nearLng = null) {
      if (typeof text !== 'string') {
        return { status: 'invalid_format', message: 'Expected a 5-word phrase.' };
      }
      const clean = text.trim().toLowerCase();
      const parts = clean.split(/[.\s]+/).filter(Boolean);
      if (parts.length !== 5) {
        return {
          status: 'invalid_format',
          message: `Expected 5 words, got ${parts.length}.`,
        };
      }

      const ids = parts.map((w) => wordToId.get(w));
      const unknown = [];
      for (let i = 0; i < 5; i++) {
        if (ids[i] === undefined) unknown.push({ index: i, word: parts[i] });
      }

      if (unknown.length > 1) {
        return {
          status: 'too_many_unknowns',
          unknown,
          message: `${unknown.length} unknown/erased words; WhatFive MDS can uniquely heal at most 1 erasure.`,
        };
      }

      if (unknown.length === 1) {
        const solved = solveErasure(ids, unknown[0].index);
        if (!solved) {
          return {
            status: 'unassigned_after_recovery',
            unknown,
            message: 'Recovered parity landed outside the WGS84 grid bounds (likely 2+ errors).',
          };
        }
        return {
          status: 'recovered_erasure',
          inputWord: unknown[0].word,
          editDist: /^[a-z]+$/.test(unknown[0].word)
            ? editDistance(unknown[0].word, solved.recoveredWord)
            : null,
          ...solved,
        };
      }

      // All 5 words are valid dictionary entries
      const direct = decodeIndices(ids);
      if (direct) {
        return { status: 'valid', result: direct };
      }

      // Check if swapping any 2 words fixes the address
      const swaps = [];
      for (let i = 0; i < 5; i++) {
        for (let j = i + 1; j < 5; j++) {
          if (ids[i] === ids[j]) continue;
          const swapped = ids.slice();
          [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
          const res = decodeIndices(swapped);
          if (res) {
            swaps.push({
              swappedPair: [i, j],
              wordsSwapped: [parts[i], parts[j]],
              result: res,
              distanceKm:
                nearLat !== null && nearLng !== null
                  ? haversineKm(nearLat, nearLng, res.lat, res.lng)
                  : null,
            });
          }
        }
      }

      // Enumerate all <= 5 mathematically valid single-word replacements
      const candidates = [];
      for (let k = 0; k < 5; k++) {
        const solved = solveErasure(ids, k);
        if (solved) {
          const dist = editDistance(parts[k], solved.recoveredWord);
          const phoneticMatch = soundex(parts[k]) === soundex(solved.recoveredWord);
          const geoKm =
            nearLat !== null && nearLng !== null
              ? haversineKm(nearLat, nearLng, solved.result.lat, solved.result.lng)
              : null;
          // Lower score = better match
          const score =
            dist * 10 -
            (phoneticMatch ? 12 : 0) +
            (geoKm !== null ? Math.log10(1 + geoKm) * 4 : 0);
          candidates.push({
            position: k,
            inputWord: parts[k],
            suggestedWord: solved.recoveredWord,
            editDistance: dist,
            phoneticMatch,
            distanceKm: geoKm,
            score,
            result: solved.result,
          });
        }
      }
      candidates.sort((a, b) => a.score - b.score);

      return {
        status: swaps.length > 0 ? 'swapped_or_misheard' : 'checksum_failed',
        syndrome: mod(ids[0] + 2 * ids[1] + 3 * ids[2] + 4 * ids[3] - ids[4], P),
        swaps,
        candidates,
      };
    }

    // --- Funny Comedy Codecs (w6f 6-word global 3m & w3f 3-word global town roast) ---
    let funnyCodec = null;
    if (funnyData) {
      const { adj1, subj, verb, adj2, mod: modList, punch } = funnyData;
      const mAdj1 = new Map(adj1.map((w, i) => [w, i]));
      const mSubj = new Map(subj.map((w, i) => [w, i]));
      const mVerb = new Map(verb.map((w, i) => [w, i]));
      const mAdj2 = new Map(adj2.map((w, i) => [w, i]));
      const mMod = new Map(modList.map((w, i) => [w, i]));
      const mPunch = new Map(punch.map((w, i) => [w, i]));

      const N_SUBJ = subj.length; // 220
      const N_VERB = verb.length; // 200
      const N_MOD = modList.length; // 210
      const N_PUNCH = punch.length; // 210

      function encodeFunnySixCell(row, col) {
        const rq = Math.floor(row / 64);
        const rr = row % 64;
        const cq = Math.floor(col / 80);
        const cr = col % 80;
        let s = cq * 64 + rr;
        let t = rq * 80 + cr;
        [s, t] = feistelForward(s, t, S5, T5, SALT_W6F);

        const vb = s % N_VERB;
        const tmp1 = Math.floor(s / N_VERB);
        const su = tmp1 % N_SUBJ;
        const a1 = Math.floor(tmp1 / N_SUBJ);

        const pu = t % N_PUNCH;
        const tmp2 = Math.floor(t / N_PUNCH);
        const md = tmp2 % N_MOD;
        const a2 = Math.floor(tmp2 / N_MOD);

        const tokens = [adj1[a1], subj[su], verb[vb], adj2[a2], modList[md], punch[pu]];
        const phrase = tokens.join('.');
        const bounds = cellBounds(row, col);
        return {
          version: 'w6f',
          words: phrase,
          tokens,
          ...bounds,
          fragment: `#w6f/${phrase}/${bounds.plus}`,
        };
      }

      function decodeFunnySix(text) {
        if (typeof text !== 'string') return null;
        const clean = text.trim().toLowerCase();
        if (!/^[a-z]+(?:[.\s]+[a-z]+){5}$/.test(clean)) return null;
        const parts = clean.split(/[.\s]+/);
        const a1 = mAdj1.get(parts[0]);
        const su = mSubj.get(parts[1]);
        const vb = mVerb.get(parts[2]);
        const a2 = mAdj2.get(parts[3]);
        const md = mMod.get(parts[4]);
        const pu = mPunch.get(parts[5]);
        if (
          a1 === undefined ||
          su === undefined ||
          vb === undefined ||
          a2 === undefined ||
          md === undefined ||
          pu === undefined
        ) {
          return null;
        }
        let s = (a1 * N_SUBJ + su) * N_VERB + vb;
        let t = (a2 * N_MOD + md) * N_PUNCH + pu;
        if (s >= S5 || t >= T5) return null;
        [s, t] = feistelReverse(s, t, S5, T5, SALT_W6F);
        const cq = Math.floor(s / 64);
        const rr = s % 64;
        const rq = Math.floor(t / 80);
        const cr = t % 80;
        const row = rq * 64 + rr;
        const col = cq * 80 + cr;
        if (row >= M || col >= N) return null;
        const phrase = parts.join('.');
        const bounds = cellBounds(row, col);
        return {
          version: 'w6f',
          words: phrase,
          tokens: parts,
          ...bounds,
          fragment: `#w6f/${phrase}/${bounds.plus}`,
        };
      }

      function encodeFunnyThree(lat, lng) {
        if (
          typeof lat !== 'number' ||
          typeof lng !== 'number' ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          Math.abs(lat) > 90 ||
          Math.abs(lng) > 180
        ) {
          return null;
        }
        const row = Math.min(W3F_ROWS - 1, Math.floor(((lat + 90) / 180) * W3F_ROWS));
        const col = mod(Math.floor(((lng + 180) / 360) * W3F_COLS), W3F_COLS);
        const [sr, sc] = feistelForward(row, col, W3F_ROWS, W3F_COLS, SALT_W3F);
        const idx = sr * W3F_COLS + sc;
        const a = Math.floor(idx / 22500);
        const b = Math.floor(idx / 150) % 150;
        const c = idx % 150;
        const tokens = [adj1[a], subj[b], punch[c]];
        const phrase = tokens.join('.');
        const south = (row / W3F_ROWS) * 180 - 90;
        const west = (col / W3F_COLS) * 360 - 180;
        const north = ((row + 1) / W3F_ROWS) * 180 - 90;
        const east = ((col + 1) / W3F_COLS) * 360 - 180;
        const cLat = (south + north) / 2;
        const cLng = (west + east) / 2;
        const heightKm = (180 / W3F_ROWS) * 111.32;
        const widthKm = (360 / W3F_COLS) * 111.32 * Math.cos((cLat * Math.PI) / 180);
        return {
          version: 'w3f',
          words: phrase,
          tokens,
          row,
          col,
          lat: cLat,
          lng: cLng,
          south,
          west,
          north,
          east,
          cellHeightKm: Number(heightKm.toFixed(1)),
          cellWidthKm: Number(widthKm.toFixed(1)),
          fragment: `#w3f/${phrase}`,
        };
      }

      function decodeFunnyThree(text) {
        if (typeof text !== 'string') return null;
        const clean = text.trim().toLowerCase();
        if (!/^[a-z]+(?:[.\s]+[a-z]+){2}$/.test(clean)) return null;
        const parts = clean.split(/[.\s]+/);
        const a = mAdj1.get(parts[0]);
        const b = mSubj.get(parts[1]);
        const c = mPunch.get(parts[2]);
        if (a === undefined || b === undefined || c === undefined || a >= 150 || b >= 150 || c >= 150) {
          return null;
        }
        const idx = a * 22500 + b * 150 + c;
        if (idx >= W3F_ROWS * W3F_COLS) return null;
        const sr = Math.floor(idx / W3F_COLS);
        const sc = idx % W3F_COLS;
        const [row, col] = feistelReverse(sr, sc, W3F_ROWS, W3F_COLS, SALT_W3F);
        const south = (row / W3F_ROWS) * 180 - 90;
        const west = (col / W3F_COLS) * 360 - 180;
        const north = ((row + 1) / W3F_ROWS) * 180 - 90;
        const east = ((col + 1) / W3F_COLS) * 360 - 180;
        const cLat = (south + north) / 2;
        const cLng = (west + east) / 2;
        return {
          version: 'w3f',
          words: parts.join('.'),
          tokens: parts,
          row,
          col,
          lat: cLat,
          lng: cLng,
          south,
          west,
          north,
          east,
          fragment: `#w3f/${parts.join('.')}`,
        };
      }

      funnyCodec = {
        encodeFunnySix(lat, lng) {
          const cell = latLngToCell(lat, lng);
          return cell ? encodeFunnySixCell(cell.row, cell.col) : null;
        },
        decodeFunnySix,
        encodeFunnyThree,
        decodeFunnyThree,
      };
    }

    function decodeAny(text) {
      if (typeof text !== 'string') return null;
      const clean = text.trim().toLowerCase();
      if (!/^[a-z]+(?:[.\s]+[a-z]+){1,5}$/.test(clean)) return null;
      const parts = clean.split(/[.\s]+/);
      if (parts.length === 6) {
        return funnyCodec ? funnyCodec.decodeFunnySix(clean) : null;
      }
      if (parts.length === 5) {
        if (sceneCodec && sceneCodec.isObjectWord(parts[4])) {
          return sceneCodec.decodeScene(clean);
        }
        return decode(clean);
      }
      if (parts.length === 3) {
        return funnyCodec ? funnyCodec.decodeFunnyThree(clean) : null;
      }
      if (parts.length === 2) {
        return decodeTwoGlobal(clean);
      }
      return null;
    }

    function readFragment(fragment) {
      if (typeof fragment !== 'string') return null;
      const trimmed = fragment.trim();
      const mPlus = trimmed.match(
        /^#?(w5s?|w6f)\/([a-z]+(?:\.[a-z]+){4,5})\/([23456789cfghjmpqrvwx]{8}\+[23456789cfghjmpqrvwx]{3})$/i
      );
      if (mPlus) {
        const [, ver, phrase, plus] = mPlus;
        const version = ver.toLowerCase();
        const res =
          version === 'w6f'
            ? funnyCodec
              ? funnyCodec.decodeFunnySix(phrase)
              : null
            : version === 'w5s'
            ? sceneCodec
              ? sceneCodec.decodeScene(phrase)
              : null
            : decode(phrase);
        if (!res || res.version !== version || res.plus !== plus.toUpperCase()) return null;
        return { ...res, checked: true };
      }
      const mCoarse = trimmed.match(/^#?(w3f|w2g)\/([a-z]+(?:\.[a-z]+){1,2})$/i);
      if (mCoarse) {
        const [, ver, phrase] = mCoarse;
        const version = ver.toLowerCase();
        const res =
          version === 'w3f'
            ? funnyCodec
              ? funnyCodec.decodeFunnyThree(phrase)
              : null
            : decodeTwoGlobal(phrase);
        if (!res || res.version !== version) return null;
        return { ...res, checked: true };
      }
      return null;
    }

    // --- WhatTwo Reference Codecs ---
    function encodeTwoGlobal(lat, lng) {
      if (
        typeof lat !== 'number' ||
        typeof lng !== 'number' ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        Math.abs(lat) > 90 ||
        Math.abs(lng) > 180
      ) {
        return null;
      }
      const row = Math.min(W2G_ROWS - 1, Math.floor(((lat + 90) / 180) * W2G_ROWS));
      const col = mod(Math.floor(((lng + 180) / 360) * W2G_COLS), W2G_COLS);
      const [s, t] = feistelForward(row, col, W2G_ROWS, W2G_COLS, SALT_W2G);
      const south = (row / W2G_ROWS) * 180 - 90;
      const west = (col / W2G_COLS) * 360 - 180;
      const north = ((row + 1) / W2G_ROWS) * 180 - 90;
      const east = ((col + 1) / W2G_COLS) * 360 - 180;
      const cLat = (south + north) / 2;
      const cLng = (west + east) / 2;
      const heightKm = 180 / W2G_ROWS * 111.32;
      const widthKm = (360 / W2G_COLS) * 111.32 * Math.cos((cLat * Math.PI) / 180);
      return {
        version: 'w2g',
        words: `${words[s]}.${words[t]}`,
        tokens: [words[s], words[t]],
        row,
        col,
        lat: cLat,
        lng: cLng,
        south,
        west,
        north,
        east,
        cellHeightKm: Number(heightKm.toFixed(2)),
        cellWidthKm: Number(widthKm.toFixed(2)),
        fragment: `#w2g/${words[s]}.${words[t]}`,
      };
    }

    function decodeTwoGlobal(text) {
      if (typeof text !== 'string') return null;
      const clean = text.trim().toLowerCase();
      if (!/^[a-z]+[.\s]+[a-z]+$/.test(clean)) return null;
      const parts = clean.split(/[.\s]+/);
      const s = wordToId.get(parts[0]);
      const t = wordToId.get(parts[1]);
      if (s === undefined || t === undefined || s >= W2G_ROWS || t >= W2G_COLS) return null;
      const [row, col] = feistelReverse(s, t, W2G_ROWS, W2G_COLS, SALT_W2G);
      const south = (row / W2G_ROWS) * 180 - 90;
      const west = (col / W2G_COLS) * 360 - 180;
      const north = ((row + 1) / W2G_ROWS) * 180 - 90;
      const east = ((col + 1) / W2G_COLS) * 360 - 180;
      const cLat = (south + north) / 2;
      const cLng = (west + east) / 2;
      return {
        version: 'w2g',
        words: `${parts[0]}.${parts[1]}`,
        tokens: parts,
        row,
        col,
        lat: cLat,
        lng: cLng,
        south,
        west,
        north,
        east,
        fragment: `#w2g/${parts[0]}.${parts[1]}`,
      };
    }

    function encodeTwoLocal(lat, lng, anchorLat, anchorLng) {
      const targetCell = latLngToCell(lat, lng);
      const anchorCell = latLngToCell(anchorLat, anchorLng);
      if (!targetCell || !anchorCell) return null;
      const half = Math.floor(P / 2); // 1539
      const dRow = targetCell.row - (anchorCell.row - half);
      let dCol = targetCell.col - (anchorCell.col - half);
      // Handle antimeridian wrap
      if (dCol < -N / 2) dCol += N;
      if (dCol > N / 2) dCol -= N;
      if (dRow < 0 || dRow >= P || dCol < 0 || dCol >= P) return null;
      const [s, t] = feistelForward(dRow, dCol, P, P, SALT_W2L);
      const bounds = cellBounds(targetCell.row, targetCell.col);
      return {
        version: 'w2local',
        words: `${words[s]}.${words[t]}`,
        tokens: [words[s], words[t]],
        anchorLat,
        anchorLng,
        ...bounds,
      };
    }

    function decodeTwoLocal(text, anchorLat, anchorLng) {
      const anchorCell = latLngToCell(anchorLat, anchorLng);
      if (!anchorCell || typeof text !== 'string') return null;
      const clean = text.trim().toLowerCase();
      if (!/^[a-z]+[.\s]+[a-z]+$/.test(clean)) return null;
      const parts = clean.split(/[.\s]+/);
      const s = wordToId.get(parts[0]);
      const t = wordToId.get(parts[1]);
      if (s === undefined || t === undefined) return null;
      const [dRow, dCol] = feistelReverse(s, t, P, P, SALT_W2L);
      const half = Math.floor(P / 2);
      const row = anchorCell.row - half + dRow;
      const col = mod(anchorCell.col - half + dCol, N);
      if (row < 0 || row >= M) return null;
      const bounds = cellBounds(row, col);
      return {
        version: 'w2local',
        words: `${parts[0]}.${parts[1]}`,
        tokens: parts,
        anchorLat,
        anchorLng,
        ...bounds,
      };
    }

    return {
      P,
      M,
      N,
      S5,
      T5,
      words,
      encode,
      decode,
      recover,
      diagnose,
      encodeScene: sceneCodec ? sceneCodec.encodeScene : null,
      decodeScene: sceneCodec ? sceneCodec.decodeScene : null,
      encodeFunnySix: funnyCodec ? funnyCodec.encodeFunnySix : null,
      decodeFunnySix: funnyCodec ? funnyCodec.decodeFunnySix : null,
      encodeFunnyThree: funnyCodec ? funnyCodec.encodeFunnyThree : null,
      decodeFunnyThree: funnyCodec ? funnyCodec.decodeFunnyThree : null,
      decodeAny,
      readFragment,
      fromPlus(code) {
        const cell = plusToCell(code);
        return cell ? encodeCell(cell.row, cell.col) : null;
      },
      encodeTwoGlobal,
      decodeTwoGlobal,
      encodeTwoLocal,
      decodeTwoLocal,
      editDistance,
      soundex,
      haversineKm,
    };
  }

  function whatTwoFeasibility(cellMeters, vocabSize, areaKm2 = 510065622) {
    const areaM2 = areaKm2 * 1e6;
    const cellsNeeded = Math.ceil(areaM2 / (cellMeters * cellMeters));
    const minVocabFor2Words = Math.ceil(Math.sqrt(cellsNeeded));
    const capacityWithVocab = vocabSize * vocabSize;
    const achievedCellMeters = Math.sqrt(areaM2 / capacityWithVocab);
    const localWindowKm = (vocabSize * cellMeters) / 1000;
    return {
      areaKm2,
      cellMeters,
      cellsNeeded,
      minVocabFor2Words,
      vocabSize,
      capacityWithVocab,
      feasible: capacityWithVocab >= cellsNeeded,
      shortfallFactor: capacityWithVocab < cellsNeeded ? cellsNeeded / capacityWithVocab : 1,
      achievedCellMeters,
      localWindowKm,
    };
  }

  // Node.js convenience loader with SHA-256 integrity checks
  function loadDefault() {
    if (typeof require !== 'function') {
      throw new Error('loadDefault() is only available in Node.js; use createCodec(words, scenes, funny)');
    }
    const fs = require('fs');
    const path = require('path');
    const crypto = require('crypto');
    const base = __dirname;
    const wordsBuf = fs.readFileSync(path.join(base, 'data', 'whatfive-words.txt'));
    const wHash = crypto.createHash('sha256').update(wordsBuf).digest('hex');
    if (wHash !== EXPECTED_WORDS_SHA256) {
      throw new Error(`whatfive-words.txt SHA-256 mismatch: ${wHash}`);
    }
    const scenesBuf = fs.readFileSync(path.join(base, 'data', 'whatfive-scenes.json'));
    const sHash = crypto.createHash('sha256').update(scenesBuf).digest('hex');
    if (sHash !== EXPECTED_SCENES_SHA256) {
      throw new Error(`whatfive-scenes.json SHA-256 mismatch: ${sHash}`);
    }
    const funnyBuf = fs.readFileSync(path.join(base, 'data', 'whatx-funny.json'));
    const fHash = crypto.createHash('sha256').update(funnyBuf).digest('hex');
    if (fHash !== EXPECTED_FUNNY_SHA256) {
      throw new Error(`whatx-funny.json SHA-256 mismatch: ${fHash}`);
    }
    const words = wordsBuf.toString('utf8').trimEnd().split('\n');
    const scenes = JSON.parse(scenesBuf.toString('utf8'));
    const funny = JSON.parse(funnyBuf.toString('utf8'));
    return createCodec(words, scenes, funny);
  }

  return {
    createCodec,
    loadDefault,
    whatTwoFeasibility,
    cellToPlus,
    plusToCell,
    latLngToCell,
    EXPECTED_WORDS_SHA256,
    EXPECTED_SCENES_SHA256,
    EXPECTED_FUNNY_SHA256,
  };
});
