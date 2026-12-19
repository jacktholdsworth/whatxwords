"""WhatFive — Open-spec 5-word self-healing & global-scene location codecs,
plus WhatTwo feasibility reference codecs.

Zero third-party dependencies. Python 3.9+.
Bit-for-bit conformant with whatfive.js.
"""

from __future__ import annotations

import bisect
import hashlib
import json
import math
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

BASE = Path(__file__).resolve().parent

ALPHABET = "23456789CFGHJMPQRVWX"
M = 7_200_000
N = 11_520_000

# w5: Reed-Solomon (5, 4) MDS over F_3079
P = 3079
S5 = 9_216_000  # 144,000 * 64
T5 = 9_000_000  # 112,500 * 80
SALT_W5 = 0x57355253  # "W5RS"
RS_WEIGHTS = (1, 2, 3, 4, 3078)
RS_INV = (1, 1540, 2053, 770, 3078)

# w5s: 100% global 5-word scenes
S5S = 576_000
T5S = 144_000_000
SALT_W5S = 0x57355343  # "W5SC"

# w2g / w2local: WhatTwo reference codecs
W2G_ROWS = 3000
W2G_COLS = 3000
SALT_W2G = 0x57324742  # "W2GB"
SALT_W2L = 0x57324C43  # "W2LC"

# w6f / w3f: WhatXWords comedy profiles
SALT_W6F = 0x57364655  # "W6FU"
W3F_ROWS = 1800
W3F_COLS = 1800
SALT_W3F = 0x57334655  # "W3FU"

MASK32 = 0xFFFFFFFF

EXPECTED_WORDS_SHA256 = "fda6b687e5d3e77b328e3b2e691a73ab3dcf8bd30f4bbce65529f7999e9526c7"
EXPECTED_SCENES_SHA256 = "a3277597ef2878b6c59c9cb705123a9bc3fd43860692251fd938ac09d48b26dd"
EXPECTED_FUNNY_SHA256 = "bacca665e03157286f88f2c9c0db09eb64e0ff15df2ff657388240279706f9ca"


def _mix(u: int, r: int, salt: int) -> int:
    x = ((u ^ ((r * 0x9E3779B1) & MASK32)) ^ salt) & MASK32
    x = ((x ^ (x >> 16)) * 0x7FEB352D) & MASK32
    x = ((x ^ (x >> 15)) * 0x846CA68B) & MASK32
    return (x ^ (x >> 16)) & MASK32


def _feistel_forward(s: int, t: int, S: int, T: int, salt: int) -> Tuple[int, int]:
    t = (t + _mix(s, 1, salt)) % T
    s = (s + _mix(t, 2, salt)) % S
    t = (t + _mix(s, 3, salt)) % T
    s = (s + _mix(t, 4, salt)) % S
    t = (t + _mix(s, 5, salt)) % T
    return s, t


def _feistel_reverse(s: int, t: int, S: int, T: int, salt: int) -> Tuple[int, int]:
    t = (t - _mix(s, 5, salt)) % T
    s = (s - _mix(t, 4, salt)) % S
    t = (t - _mix(s, 3, salt)) % T
    s = (s - _mix(t, 2, salt)) % S
    t = (t - _mix(s, 1, salt)) % T
    return s, t


def lat_lng_to_cell(lat: float, lng: float) -> Optional[Tuple[int, int]]:
    if not (math.isfinite(lat) and math.isfinite(lng)) or abs(lat) > 90 or abs(lng) > 180:
        return None
    r_nano = math.floor(lat * 1e9 + 0.5) + 90_000_000_000
    c_nano = math.floor(lng * 1e9 + 0.5) + 180_000_000_000
    row = min(M - 1, r_nano // 25_000)
    col = (c_nano // 31_250) % N
    return row, col


def cell_to_plus(row: int, col: int) -> str:
    r, i = divmod(row, 5)
    c, j = divmod(col, 4)
    pairs = "".join(
        ALPHABET[(r // (20**d)) % 20] + ALPHABET[(c // (20**d)) % 20] for d in reversed(range(5))
    )
    return pairs[:8] + "+" + pairs[8:] + ALPHABET[4 * i + j]


def plus_to_cell(code: str) -> Optional[Tuple[int, int]]:
    if not isinstance(code, str):
        return None
    clean = code.strip().upper()
    if not re.fullmatch(r"[23456789CFGHJMPQRVWX]{8}\+[23456789CFGHJMPQRVWX]{3}", clean):
        return None
    digits = clean.replace("+", "")
    r = 0
    c = 0
    for i in range(0, 10, 2):
        r = r * 20 + ALPHABET.index(digits[i])
        c = c * 20 + ALPHABET.index(digits[i + 1])
    last = ALPHABET.index(digits[10])
    r = r * 5 + last // 4
    c = c * 4 + last % 4
    if r >= M or c >= N:
        return None
    return r, c


def _cell_bounds(row: int, col: int) -> Dict[str, Any]:
    south = row / 40_000 - 90.0
    west = col / 32_000 - 180.0
    lat = south + 0.5 / 40_000
    lng = west + 0.5 / 32_000
    return {
        "row": row,
        "col": col,
        "lat": lat,
        "lng": lng,
        "south": south,
        "west": west,
        "north": south + 1.0 / 40_000,
        "east": west + 1.0 / 32_000,
        "plus": cell_to_plus(row, col),
        "geoUri": f"geo:{lat:.7f},{lng:.7f}",
    }


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(min(1.0, math.sqrt(a)))


def edit_distance(a: str, b: str) -> int:
    m, n = len(a), len(b)
    if a == b:
        return 0
    if m == 0:
        return n
    if n == 0:
        return m
    d = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        d[i][0] = i
    for j in range(n + 1):
        d[0][j] = j
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            best = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                best = min(best, d[i - 2][j - 2] + 1)
            d[i][j] = best
    return d[m][n]


def soundex(word: str) -> str:
    s = re.sub(r"[^A-Z]", "", word.upper())
    if not s:
        return ""
    tbl = {
        **dict.fromkeys("BFPV", "1"),
        **dict.fromkeys("CGJKQSXZ", "2"),
        **dict.fromkeys("DT", "3"),
        "L": "4",
        **dict.fromkeys("MN", "5"),
        "R": "6",
    }
    out = [s[0]]
    prev = tbl.get(s[0], "0")
    for ch in s[1:]:
        if len(out) == 4:
            break
        code = tbl.get(ch, "0")
        if code != "0" and code != prev:
            out.append(code)
        if ch not in ("H", "W"):
            prev = code
    return ("".join(out) + "000")[:4]


class WhatFiveCodec:
    def __init__(
        self,
        words: List[str],
        scenes_data: Optional[Dict[str, Any]] = None,
        funny_data: Optional[Dict[str, List[str]]] = None,
    ) -> None:
        if len(words) != P or len(set(words)) != P:
            raise ValueError(f"Expected {P} unique words")
        self.words = list(words)
        self.word_to_id = {w: i for i, w in enumerate(self.words)}

        self.has_funny = funny_data is not None
        if funny_data is not None:
            self.f_adj1 = funny_data["adj1"]
            self.f_subj = funny_data["subj"]
            self.f_verb = funny_data["verb"]
            self.f_adj2 = funny_data["adj2"]
            self.f_mod = funny_data["mod"]
            self.f_punch = funny_data["punch"]
            self.f_adj1_map = {w: i for i, w in enumerate(self.f_adj1)}
            self.f_subj_map = {w: i for i, w in enumerate(self.f_subj)}
            self.f_verb_map = {w: i for i, w in enumerate(self.f_verb)}
            self.f_adj2_map = {w: i for i, w in enumerate(self.f_adj2)}
            self.f_mod_map = {w: i for i, w in enumerate(self.f_mod)}
            self.f_punch_map = {w: i for i, w in enumerate(self.f_punch)}

        self.has_scenes = scenes_data is not None
        if scenes_data is not None:
            self.details: List[str] = scenes_data["details"]
            self.actors: List[str] = scenes_data["actors"]
            self.verbs: List[str] = scenes_data["verbs"]
            self.objects: List[str] = scenes_data["objects"]
            self.action: Dict[str, str] = scenes_data["action"]
            self.target: Dict[str, str] = scenes_data["target"]
            self.pairs: Dict[str, set] = {k: set(v) for k, v in scenes_data["pairs"].items()}

            self.d_map = {w: i for i, w in enumerate(self.details)}
            self.a_map = {w: i for i, w in enumerate(self.actors)}
            self.v_map = {w: i for i, w in enumerate(self.verbs)}
            self.o_map = {w: i for i, w in enumerate(self.objects)}

            self.allowed_by_action: Dict[str, List[int]] = {}
            self.rank_by_action: Dict[str, Dict[int, int]] = {}
            for act in set(self.action.values()):
                allowed = []
                rmap = {}
                for oi, obj in enumerate(self.objects):
                    if act in self.pairs[self.target[obj]]:
                        rmap[oi] = len(allowed)
                        allowed.append(oi)
                self.allowed_by_action[act] = allowed
                self.rank_by_action[act] = rmap

            self.v_offsets = [0]
            for verb in self.verbs:
                self.v_offsets.append(self.v_offsets[-1] + len(self.allowed_by_action[self.action[verb]]))
            self.vo_count = self.v_offsets[-1]

    # --- w5 (Self-Healing Reed-Solomon (5,4) over F_3079) ---
    def encode_cell(self, row: int, col: int) -> Dict[str, Any]:
        rq, rr = divmod(row, 64)
        cq, cr = divmod(col, 80)
        s = cq * 64 + rr
        t = rq * 80 + cr
        s, t = _feistel_forward(s, t, S5, T5, SALT_W5)
        d0, d1 = divmod(s, P)
        d2, d3 = divmod(t, P)
        d4 = (d0 + 2 * d1 + 3 * d2 + 4 * d3) % P
        tokens = [self.words[d0], self.words[d1], self.words[d2], self.words[d3], self.words[d4]]
        phrase = ".".join(tokens)
        bounds = _cell_bounds(row, col)
        return {
            "version": "w5",
            "words": phrase,
            "tokens": tokens,
            "indices": [d0, d1, d2, d3, d4],
            "parityWord": tokens[4],
            **bounds,
            "fragment": f"#w5/{phrase}/{bounds['plus']}",
        }

    def encode(self, lat: float, lng: float) -> Optional[Dict[str, Any]]:
        cell = lat_lng_to_cell(lat, lng)
        return self.encode_cell(*cell) if cell else None

    def _decode_indices(self, ids: List[int]) -> Optional[Dict[str, Any]]:
        d0, d1, d2, d3, d4 = ids
        if (d0 + 2 * d1 + 3 * d2 + 4 * d3 - d4) % P != 0:
            return None
        s = d0 * P + d1
        t = d2 * P + d3
        if s >= S5 or t >= T5:
            return None
        s, t = _feistel_reverse(s, t, S5, T5, SALT_W5)
        cq, rr = divmod(s, 64)
        rq, cr = divmod(t, 80)
        row, col = rq * 64 + rr, cq * 80 + cr
        if row >= M or col >= N:
            return None
        tokens = [self.words[i] for i in ids]
        phrase = ".".join(tokens)
        bounds = _cell_bounds(row, col)
        return {
            "version": "w5",
            "words": phrase,
            "tokens": tokens,
            "indices": list(ids),
            "parityWord": tokens[4],
            **bounds,
            "fragment": f"#w5/{phrase}/{bounds['plus']}",
        }

    def decode(self, text: str) -> Optional[Dict[str, Any]]:
        if not isinstance(text, str):
            return None
        clean = text.strip().lower()
        if not re.fullmatch(r"[a-z]+(?:[.\s]+[a-z]+){4}", clean):
            return None
        parts = re.split(r"[.\s]+", clean)
        ids = [self.word_to_id.get(w) for w in parts]
        if any(i is None for i in ids):
            return None
        return self._decode_indices(ids)  # type: ignore[arg-type]

    def _solve_erasure(self, ids: List[Optional[int]], missing_idx: int) -> Optional[Dict[str, Any]]:
        total = 0
        for i in range(5):
            if i != missing_idx:
                total = (total + RS_WEIGHTS[i] * ids[i]) % P  # type: ignore[operator]
        recovered_id = (-total * RS_INV[missing_idx]) % P
        full_ids = [recovered_id if i == missing_idx else ids[i] for i in range(5)]
        res = self._decode_indices(full_ids)  # type: ignore[arg-type]
        if not res:
            return None
        return {
            "missingIndex": missing_idx,
            "recoveredId": recovered_id,
            "recoveredWord": self.words[recovered_id],
            "result": res,
        }

    def recover(self, text: str) -> Optional[Dict[str, Any]]:
        if not isinstance(text, str):
            return None
        parts = [p for p in re.split(r"[.\s]+", text.strip().lower()) if p]
        if len(parts) != 5:
            return None
        ids = [self.word_to_id.get(w) for w in parts]
        missing = [i for i, v in enumerate(ids) if v is None]
        if not missing:
            direct = self._decode_indices(ids)  # type: ignore[arg-type]
            return {"status": "valid", "result": direct} if direct else None
        if len(missing) > 1:
            return None
        solved = self._solve_erasure(ids, missing[0])
        if not solved:
            return None
        return {"status": "recovered_erasure", "inputWord": parts[missing[0]], **solved}

    def diagnose(
        self, text: str, near_lat: Optional[float] = None, near_lng: Optional[float] = None
    ) -> Dict[str, Any]:
        if not isinstance(text, str):
            return {"status": "invalid_format", "message": "Expected a 5-word phrase."}
        parts = [p for p in re.split(r"[.\s]+", text.strip().lower()) if p]
        if len(parts) != 5:
            return {"status": "invalid_format", "message": f"Expected 5 words, got {len(parts)}."}
        ids = [self.word_to_id.get(w) for w in parts]
        unknown = [{"index": i, "word": parts[i]} for i, v in enumerate(ids) if v is None]
        if len(unknown) > 1:
            return {
                "status": "too_many_unknowns",
                "unknown": unknown,
                "message": f"{len(unknown)} unknown/erased words; WhatFive MDS heals at most 1 erasure.",
            }
        if len(unknown) == 1:
            solved = self._solve_erasure(ids, unknown[0]["index"])
            if not solved:
                return {
                    "status": "unassigned_after_recovery",
                    "unknown": unknown,
                    "message": "Recovered parity landed outside grid bounds.",
                }
            w_in = unknown[0]["word"]
            return {
                "status": "recovered_erasure",
                "inputWord": w_in,
                "editDist": edit_distance(w_in, solved["recoveredWord"])
                if re.fullmatch(r"[a-z]+", w_in)
                else None,
                **solved,
            }
        direct = self._decode_indices(ids)  # type: ignore[arg-type]
        if direct:
            return {"status": "valid", "result": direct}

        swaps = []
        for i in range(5):
            for j in range(i + 1, 5):
                if ids[i] == ids[j]:
                    continue
                swapped = list(ids)
                swapped[i], swapped[j] = swapped[j], swapped[i]
                res = self._decode_indices(swapped)  # type: ignore[arg-type]
                if res:
                    swaps.append(
                        {
                            "swappedPair": [i, j],
                            "wordsSwapped": [parts[i], parts[j]],
                            "result": res,
                            "distanceKm": haversine_km(near_lat, near_lng, res["lat"], res["lng"])
                            if near_lat is not None and near_lng is not None
                            else None,
                        }
                    )

        candidates = []
        for k in range(5):
            solved = self._solve_erasure(ids, k)
            if solved:
                dist = edit_distance(parts[k], solved["recoveredWord"])
                phonetic = soundex(parts[k]) == soundex(solved["recoveredWord"])
                geo_km = (
                    haversine_km(near_lat, near_lng, solved["result"]["lat"], solved["result"]["lng"])
                    if near_lat is not None and near_lng is not None
                    else None
                )
                score = (
                    dist * 10
                    - (12 if phonetic else 0)
                    + (math.log10(1 + geo_km) * 4 if geo_km is not None else 0)
                )
                candidates.append(
                    {
                        "position": k,
                        "inputWord": parts[k],
                        "suggestedWord": solved["recoveredWord"],
                        "editDistance": dist,
                        "phoneticMatch": phonetic,
                        "distanceKm": geo_km,
                        "score": score,
                        "result": solved["result"],
                    }
                )
        candidates.sort(key=lambda c: c["score"])
        syndrome = (ids[0] + 2 * ids[1] + 3 * ids[2] + 4 * ids[3] - ids[4]) % P  # type: ignore[operator]
        return {
            "status": "swapped_or_misheard" if swaps else "checksum_failed",
            "syndrome": syndrome,
            "swaps": swaps,
            "candidates": candidates,
        }

    # --- w5s (100% Global 5-Word Vivid Scenes) ---
    def encode_scene_cell(self, row: int, col: int) -> Dict[str, Any]:
        if not self.has_scenes:
            raise RuntimeError("Scenes dictionary not loaded")
        rq, rr = divmod(row, 25)
        cq, cr = divmod(col, 2)
        s = rq * 2 + cr
        t = cq * 25 + rr
        s, t = _feistel_forward(s, t, S5S, T5S, SALT_W5S)

        d2 = (1 + math.isqrt(1 + 8 * s)) // 2
        while d2 * (d2 - 1) // 2 > s:
            d2 -= 1
        while (d2 + 1) * d2 // 2 <= s:
            d2 += 1
        d1 = s - d2 * (d2 - 1) // 2

        a_base, vo_idx = divmod(t, self.vo_count)
        vi = bisect.bisect_right(self.v_offsets, vo_idx) - 1
        act = self.action[self.verbs[vi]]
        oi = self.allowed_by_action[act][vo_idx - self.v_offsets[vi]]

        chk = (d1 + 3 * d2 + vi + 3 * oi + a_base) & 3
        a = a_base * 4 + chk
        tokens = [
            self.details[d1],
            self.actors[a],
            self.verbs[vi],
            self.details[d2],
            self.objects[oi],
        ]
        phrase = ".".join(tokens)
        bounds = _cell_bounds(row, col)
        return {
            "version": "w5s",
            "words": phrase,
            "tokens": tokens,
            "checksum": chk,
            **bounds,
            "fragment": f"#w5s/{phrase}/{bounds['plus']}",
        }

    def encode_scene(self, lat: float, lng: float) -> Optional[Dict[str, Any]]:
        cell = lat_lng_to_cell(lat, lng)
        return self.encode_scene_cell(*cell) if cell else None

    def decode_scene(self, text: str) -> Optional[Dict[str, Any]]:
        if not self.has_scenes or not isinstance(text, str):
            return None
        clean = text.strip().lower()
        if not re.fullmatch(r"[a-z]+(?:[.\s]+[a-z]+){4}", clean):
            return None
        parts = re.split(r"[.\s]+", clean)
        d1 = self.d_map.get(parts[0])
        a = self.a_map.get(parts[1])
        v = self.v_map.get(parts[2])
        d2 = self.d_map.get(parts[3])
        o = self.o_map.get(parts[4])
        if None in (d1, a, v, d2, o):
            return None
        if d1 >= d2:  # type: ignore[operator]
            return None
        act = self.action[self.verbs[v]]  # type: ignore[index]
        rank = self.rank_by_action[act].get(o)  # type: ignore[arg-type]
        if rank is None:
            return None
        vo_idx = self.v_offsets[v] + rank  # type: ignore[index]
        a_base = a >> 2  # type: ignore[operator]
        chk = a & 3  # type: ignore[operator]
        if chk != ((d1 + 3 * d2 + v + 3 * o + a_base) & 3):  # type: ignore[operator]
            return None
        s = d2 * (d2 - 1) // 2 + d1  # type: ignore[operator]
        t = a_base * self.vo_count + vo_idx
        if s >= S5S or t >= T5S:
            return None
        s, t = _feistel_reverse(s, t, S5S, T5S, SALT_W5S)
        rq, cr = divmod(s, 2)
        cq, rr = divmod(t, 25)
        row, col = rq * 25 + rr, cq * 2 + cr
        if row >= M or col >= N:
            return None
        phrase = ".".join(parts)
        bounds = _cell_bounds(row, col)
        return {
            "version": "w5s",
            "words": phrase,
            "tokens": parts,
            "checksum": chk,
            **bounds,
            "fragment": f"#w5s/{phrase}/{bounds['plus']}",
        }

    # --- w6f (6-word global 3m comedy) & w3f (3-word global ~11km town roast) ---
    def encode_funny_six_cell(self, row: int, col: int) -> Dict[str, Any]:
        if not self.has_funny:
            raise RuntimeError("Funny dictionary not loaded")
        rq, rr = divmod(row, 64)
        cq, cr = divmod(col, 80)
        s = cq * 64 + rr
        t = rq * 80 + cr
        s, t = _feistel_forward(s, t, S5, T5, SALT_W6F)
        n_subj, n_verb = len(self.f_subj), len(self.f_verb)
        n_mod, n_punch = len(self.f_mod), len(self.f_punch)
        tmp1, vb = divmod(s, n_verb)
        a1, su = divmod(tmp1, n_subj)
        tmp2, pu = divmod(t, n_punch)
        a2, md = divmod(tmp2, n_mod)
        tokens = [
            self.f_adj1[a1],
            self.f_subj[su],
            self.f_verb[vb],
            self.f_adj2[a2],
            self.f_mod[md],
            self.f_punch[pu],
        ]
        phrase = ".".join(tokens)
        bounds = _cell_bounds(row, col)
        return {
            "version": "w6f",
            "words": phrase,
            "tokens": tokens,
            **bounds,
            "fragment": f"#w6f/{phrase}/{bounds['plus']}",
        }

    def encode_funny_six(self, lat: float, lng: float) -> Optional[Dict[str, Any]]:
        cell = lat_lng_to_cell(lat, lng)
        return self.encode_funny_six_cell(*cell) if cell else None

    def decode_funny_six(self, text: str) -> Optional[Dict[str, Any]]:
        if not self.has_funny or not isinstance(text, str):
            return None
        clean = text.strip().lower()
        if not re.fullmatch(r"[a-z]+(?:[.\s]+[a-z]+){5}", clean):
            return None
        parts = re.split(r"[.\s]+", clean)
        a1 = self.f_adj1_map.get(parts[0])
        su = self.f_subj_map.get(parts[1])
        vb = self.f_verb_map.get(parts[2])
        a2 = self.f_adj2_map.get(parts[3])
        md = self.f_mod_map.get(parts[4])
        pu = self.f_punch_map.get(parts[5])
        if None in (a1, su, vb, a2, md, pu):
            return None
        s = (a1 * len(self.f_subj) + su) * len(self.f_verb) + vb  # type: ignore[operator]
        t = (a2 * len(self.f_mod) + md) * len(self.f_punch) + pu  # type: ignore[operator]
        if s >= S5 or t >= T5:
            return None
        s, t = _feistel_reverse(s, t, S5, T5, SALT_W6F)
        cq, rr = divmod(s, 64)
        rq, cr = divmod(t, 80)
        row, col = rq * 64 + rr, cq * 80 + cr
        if row >= M or col >= N:
            return None
        phrase = ".".join(parts)
        bounds = _cell_bounds(row, col)
        return {
            "version": "w6f",
            "words": phrase,
            "tokens": parts,
            **bounds,
            "fragment": f"#w6f/{phrase}/{bounds['plus']}",
        }

    def encode_funny_three(self, lat: float, lng: float) -> Optional[Dict[str, Any]]:
        if not self.has_funny or not (math.isfinite(lat) and math.isfinite(lng)) or abs(lat) > 90 or abs(lng) > 180:
            return None
        row = min(W3F_ROWS - 1, math.floor(((lat + 90.0) / 180.0) * W3F_ROWS))
        col = math.floor(((lng + 180.0) / 360.0) * W3F_COLS) % W3F_COLS
        sr, sc = _feistel_forward(row, col, W3F_ROWS, W3F_COLS, SALT_W3F)
        idx = sr * W3F_COLS + sc
        a = idx // 22500
        b = (idx // 150) % 150
        c = idx % 150
        tokens = [self.f_adj1[a], self.f_subj[b], self.f_punch[c]]
        phrase = ".".join(tokens)
        south = (row / W3F_ROWS) * 180.0 - 90.0
        west = (col / W3F_COLS) * 360.0 - 180.0
        north = ((row + 1) / W3F_ROWS) * 180.0 - 90.0
        east = ((col + 1) / W3F_COLS) * 360.0 - 180.0
        return {
            "version": "w3f",
            "words": phrase,
            "tokens": tokens,
            "row": row,
            "col": col,
            "lat": (south + north) / 2.0,
            "lng": (west + east) / 2.0,
            "south": south,
            "west": west,
            "north": north,
            "east": east,
            "fragment": f"#w3f/{phrase}",
        }

    def decode_funny_three(self, text: str) -> Optional[Dict[str, Any]]:
        if not self.has_funny or not isinstance(text, str):
            return None
        clean = text.strip().lower()
        if not re.fullmatch(r"[a-z]+(?:[.\s]+[a-z]+){2}", clean):
            return None
        parts = re.split(r"[.\s]+", clean)
        a = self.f_adj1_map.get(parts[0])
        b = self.f_subj_map.get(parts[1])
        c = self.f_punch_map.get(parts[2])
        if None in (a, b, c) or a >= 150 or b >= 150 or c >= 150:  # type: ignore[operator]
            return None
        idx = a * 22500 + b * 150 + c  # type: ignore[operator]
        if idx >= W3F_ROWS * W3F_COLS:
            return None
        sr, sc = divmod(idx, W3F_COLS)
        row, col = _feistel_reverse(sr, sc, W3F_ROWS, W3F_COLS, SALT_W3F)
        south = (row / W3F_ROWS) * 180.0 - 90.0
        west = (col / W3F_COLS) * 360.0 - 180.0
        north = ((row + 1) / W3F_ROWS) * 180.0 - 90.0
        east = ((col + 1) / W3F_COLS) * 360.0 - 180.0
        return {
            "version": "w3f",
            "words": ".".join(parts),
            "tokens": parts,
            "row": row,
            "col": col,
            "lat": (south + north) / 2.0,
            "lng": (west + east) / 2.0,
            "south": south,
            "west": west,
            "north": north,
            "east": east,
            "fragment": f"#w3f/{'.'.join(parts)}",
        }

    def decode_any(self, text: str) -> Optional[Dict[str, Any]]:
        if not isinstance(text, str):
            return None
        clean = text.strip().lower()
        if not re.fullmatch(r"[a-z]+(?:[.\s]+[a-z]+){1,5}", clean):
            return None
        parts = re.split(r"[.\s]+", clean)
        if len(parts) == 6:
            return self.decode_funny_six(clean)
        if len(parts) == 5:
            if self.has_scenes and parts[4] in self.o_map:
                return self.decode_scene(clean)
            return self.decode(clean)
        if len(parts) == 3:
            return self.decode_funny_three(clean)
        if len(parts) == 2:
            return self.decode_two_global(clean)
        return None

    def read_fragment(self, fragment: str) -> Optional[Dict[str, Any]]:
        if not isinstance(fragment, str):
            return None
        trimmed = fragment.strip()
        m_plus = re.fullmatch(
            r"#?(w5s?|w6f)/([a-z]+(?:\.[a-z]+){4,5})/([23456789cfghjmpqrvwx]{8}\+[23456789cfghjmpqrvwx]{3})",
            trimmed,
            re.ASCII | re.IGNORECASE,
        )
        if m_plus:
            ver, phrase, plus = m_plus.groups()
            ver = ver.lower()
            res = (
                self.decode_funny_six(phrase)
                if ver == "w6f"
                else self.decode_scene(phrase)
                if ver == "w5s"
                else self.decode(phrase)
            )
            if not res or res["version"] != ver or res["plus"] != plus.upper():
                return None
            return {**res, "checked": True}
        m_coarse = re.fullmatch(r"#?(w3f|w2g)/([a-z]+(?:\.[a-z]+){1,2})", trimmed, re.ASCII | re.IGNORECASE)
        if m_coarse:
            ver, phrase = m_coarse.groups()
            ver = ver.lower()
            res = self.decode_funny_three(phrase) if ver == "w3f" else self.decode_two_global(phrase)
            if not res or res["version"] != ver:
                return None
            return {**res, "checked": True}
        return None

    def from_plus(self, code: str) -> Optional[Dict[str, Any]]:
        cell = plus_to_cell(code)
        return self.encode_cell(*cell) if cell else None

    # --- WhatTwo Reference Codecs ---
    def encode_two_global(self, lat: float, lng: float) -> Optional[Dict[str, Any]]:
        if not (math.isfinite(lat) and math.isfinite(lng)) or abs(lat) > 90 or abs(lng) > 180:
            return None
        row = min(W2G_ROWS - 1, math.floor(((lat + 90.0) / 180.0) * W2G_ROWS))
        col = math.floor(((lng + 180.0) / 360.0) * W2G_COLS) % W2G_COLS
        s, t = _feistel_forward(row, col, W2G_ROWS, W2G_COLS, SALT_W2G)
        south = (row / W2G_ROWS) * 180.0 - 90.0
        west = (col / W2G_COLS) * 360.0 - 180.0
        north = ((row + 1) / W2G_ROWS) * 180.0 - 90.0
        east = ((col + 1) / W2G_COLS) * 360.0 - 180.0
        c_lat = (south + north) / 2.0
        c_lng = (west + east) / 2.0
        return {
            "version": "w2g",
            "words": f"{self.words[s]}.{self.words[t]}",
            "tokens": [self.words[s], self.words[t]],
            "row": row,
            "col": col,
            "lat": c_lat,
            "lng": c_lng,
            "south": south,
            "west": west,
            "north": north,
            "east": east,
            "fragment": f"#w2g/{self.words[s]}.{self.words[t]}",
        }

    def decode_two_global(self, text: str) -> Optional[Dict[str, Any]]:
        if not isinstance(text, str):
            return None
        clean = text.strip().lower()
        if not re.fullmatch(r"[a-z]+[.\s]+[a-z]+", clean):
            return None
        parts = re.split(r"[.\s]+", clean)
        s = self.word_to_id.get(parts[0])
        t = self.word_to_id.get(parts[1])
        if s is None or t is None or s >= W2G_ROWS or t >= W2G_COLS:
            return None
        row, col = _feistel_reverse(s, t, W2G_ROWS, W2G_COLS, SALT_W2G)
        south = (row / W2G_ROWS) * 180.0 - 90.0
        west = (col / W2G_COLS) * 360.0 - 180.0
        north = ((row + 1) / W2G_ROWS) * 180.0 - 90.0
        east = ((col + 1) / W2G_COLS) * 360.0 - 180.0
        return {
            "version": "w2g",
            "words": f"{parts[0]}.{parts[1]}",
            "tokens": parts,
            "row": row,
            "col": col,
            "lat": (south + north) / 2.0,
            "lng": (west + east) / 2.0,
            "south": south,
            "west": west,
            "north": north,
            "east": east,
            "fragment": f"#w2g/{parts[0]}.{parts[1]}",
        }

    def encode_two_local(
        self, lat: float, lng: float, anchor_lat: float, anchor_lng: float
    ) -> Optional[Dict[str, Any]]:
        tc = lat_lng_to_cell(lat, lng)
        ac = lat_lng_to_cell(anchor_lat, anchor_lng)
        if not tc or not ac:
            return None
        half = P // 2
        d_row = tc[0] - (ac[0] - half)
        d_col = tc[1] - (ac[1] - half)
        if d_col < -N // 2:
            d_col += N
        if d_col > N // 2:
            d_col -= N
        if not (0 <= d_row < P and 0 <= d_col < P):
            return None
        s, t = _feistel_forward(d_row, d_col, P, P, SALT_W2L)
        bounds = _cell_bounds(*tc)
        return {
            "version": "w2local",
            "words": f"{self.words[s]}.{self.words[t]}",
            "tokens": [self.words[s], self.words[t]],
            "anchorLat": anchor_lat,
            "anchorLng": anchor_lng,
            **bounds,
        }

    def decode_two_local(
        self, text: str, anchor_lat: float, anchor_lng: float
    ) -> Optional[Dict[str, Any]]:
        ac = lat_lng_to_cell(anchor_lat, anchor_lng)
        if not ac or not isinstance(text, str):
            return None
        clean = text.strip().lower()
        if not re.fullmatch(r"[a-z]+[.\s]+[a-z]+", clean):
            return None
        parts = re.split(r"[.\s]+", clean)
        s = self.word_to_id.get(parts[0])
        t = self.word_to_id.get(parts[1])
        if s is None or t is None:
            return None
        d_row, d_col = _feistel_reverse(s, t, P, P, SALT_W2L)
        half = P // 2
        row = ac[0] - half + d_row
        col = (ac[1] - half + d_col) % N
        if not (0 <= row < M):
            return None
        bounds = _cell_bounds(row, col)
        return {
            "version": "w2local",
            "words": f"{parts[0]}.{parts[1]}",
            "tokens": parts,
            "anchorLat": anchor_lat,
            "anchorLng": anchor_lng,
            **bounds,
        }


def load_default() -> WhatFiveCodec:
    w_raw = (BASE / "data/whatfive-words.txt").read_bytes()
    if hashlib.sha256(w_raw).hexdigest() != EXPECTED_WORDS_SHA256:
        raise ValueError("whatfive-words.txt SHA-256 mismatch")
    s_raw = (BASE / "data/whatfive-scenes.json").read_bytes()
    if hashlib.sha256(s_raw).hexdigest() != EXPECTED_SCENES_SHA256:
        raise ValueError("whatfive-scenes.json SHA-256 mismatch")
    f_raw = (BASE / "data/whatx-funny.json").read_bytes()
    if hashlib.sha256(f_raw).hexdigest() != EXPECTED_FUNNY_SHA256:
        raise ValueError("whatx-funny.json SHA-256 mismatch")
    return WhatFiveCodec(
        w_raw.decode("utf-8").splitlines(),
        json.loads(s_raw.decode("utf-8")),
        json.loads(f_raw.decode("utf-8")),
    )


if __name__ == "__main__":
    import sys

    codec = load_default()
    if len(sys.argv) < 2:
        print("Usage: python3 whatfive.py <lat,lng | 2/3/5/6-word-phrase | #w6f/... | phrase-with-?>")
        sys.exit(1)
    arg = " ".join(sys.argv[1:]).strip()
    if re.fullmatch(r"-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?", arg):
        lat, lng = (float(x) for x in arg.split(","))
        print(
            json.dumps(
                {
                    "w6f": codec.encode_funny_six(lat, lng),
                    "w3f": codec.encode_funny_three(lat, lng),
                    "w5": codec.encode(lat, lng),
                    "w5s": codec.encode_scene(lat, lng),
                    "w2g": codec.encode_two_global(lat, lng),
                },
                indent=2,
            )
        )
    elif "/" in arg or arg.startswith("#"):
        print(json.dumps(codec.read_fragment(arg), indent=2))
    else:
        res = codec.decode_any(arg)
        if res:
            print(json.dumps(res, indent=2))
        else:
            print(json.dumps(codec.diagnose(arg), indent=2))
