"""Build a single-file, 100% offline WhatXWords HTML converter (public/offline.html)
embedding whatfive.cjs + frozen data/whatfive-words.txt + data/whatfive-scenes.json + data/whatx-funny.json.
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def build() -> None:
    js_src = (ROOT / "whatfive.cjs").read_text(encoding="utf-8")
    words = (ROOT / "data/whatfive-words.txt").read_text(encoding="utf-8").splitlines()
    scenes = json.loads((ROOT / "data/whatfive-scenes.json").read_text(encoding="utf-8"))
    funny = json.loads((ROOT / "data/whatx-funny.json").read_text(encoding="utf-8"))

    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WhatXWords · Offline 2, 3, 5 &amp; 6-Word Location Converter</title>
  <style>
    :root {{ --bg:#0f172a; --card:#1e293b; --border:#334155; --fg:#f8fafc; --muted:#94a3b8; --accent:#f59e0b; }}
    * {{ box-sizing: border-box; }}
    body {{ margin:0; font-family: system-ui, -apple-system, sans-serif; background:var(--bg); color:var(--fg); padding:24px 16px; }}
    .wrap {{ max-width: 820px; margin: 0 auto; display: grid; gap: 16px; }}
    .card {{ background:var(--card); border:1px solid var(--border); border-radius:12px; padding:18px; }}
    h1 {{ margin:0 0 6px; font-size:22px; }}
    h2 {{ margin:0 0 10px; font-size:15px; color:var(--accent); }}
    p {{ font-size:13px; color:var(--muted); }}
    input, button {{ font: inherit; font-size:14px; border-radius:8px; padding:10px 12px; border:1px solid var(--border); }}
    input {{ background:#0b1220; color:var(--fg); width:100%; }}
    button {{ background:var(--accent); color:#0f172a; font-weight:700; border:none; cursor:pointer; }}
    .row {{ display:flex; gap:8px; }}
    pre {{ background:#0b1220; border:1px solid var(--border); border-radius:8px; padding:12px; overflow:auto; font-size:12px; line-height:1.5; }}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <h1>WhatXWords · Full Offline Converter (All 82.944 Trillion Cells)</h1>
      <p>Zero network calls. Embedded frozen codecs for <code>w6f</code> (6-word global comedy), <code>w3f</code> (3-word town roast), <code>w5</code> (5-word Reed-Solomon self-healing), <code>w5s</code> (5-word global scenes), and <code>w2g</code> (2-word coarse).</p>
    </div>
    <div class="card">
      <h2>Encode Coordinates (lat, lng) or Plus Code</h2>
      <div class="row">
        <input id="enc-in" value="51.505476, -0.075405" placeholder="e.g. 51.505476, -0.075405 or 9C3XGW4F+5RX" />
        <button id="enc-btn">Encode</button>
      </div>
      <pre id="enc-out"></pre>
    </div>
    <div class="card">
      <h2>Decode 2, 3, 5, or 6 Words (or Heal w5 Erasure with <code>?</code>)</h2>
      <div class="row">
        <input id="dec-in" value="lumber.?.inlay.mammal.farmland" placeholder="Any 2/3/5/6-word WhatXWords phrase" />
        <button id="dec-btn">Decode / Heal</button>
      </div>
      <pre id="dec-out"></pre>
    </div>
  </div>
  <script>{js_src}</script>
  <script>
    const WORDS = {json.dumps(words, separators=(",", ":"))};
    const SCENES = {json.dumps(scenes, separators=(",", ":"))};
    const FUNNY = {json.dumps(funny, separators=(",", ":"))};
    const wx = WhatFive.createCodec(WORDS, SCENES, FUNNY);

    function runEncode() {{
      const raw = document.getElementById('enc-in').value.trim();
      let res5 = null;
      if (raw.includes('+')) {{
        res5 = wx.fromPlus(raw);
      }} else {{
        const parts = raw.split(/[,\\s]+/).map(Number);
        if (parts.length === 2 && parts.every(Number.isFinite)) res5 = wx.encode(parts[0], parts[1]);
      }}
      if (!res5) {{
        document.getElementById('enc-out').textContent = 'Invalid coordinates or Plus Code.';
        return;
      }}
      document.getElementById('enc-out').textContent = JSON.stringify({{
        w6f_comedy_3m: wx.encodeFunnySix(res5.lat, res5.lng).words,
        w3f_town_roast_11km: wx.encodeFunnyThree(res5.lat, res5.lng).words,
        w5_self_healing_3m: res5.words,
        w5s_global_scene_3m: wx.encodeScene(res5.lat, res5.lng).words,
        w2g_coarse_7km: wx.encodeTwoGlobal(res5.lat, res5.lng).words,
        plus: res5.plus,
        geoUri: res5.geoUri,
      }}, null, 2);
    }}

    function runDecode() {{
      const raw = document.getElementById('dec-in').value.trim();
      const exact = raw.includes('/') || raw.startsWith('#') ? wx.readFragment(raw) : wx.decodeAny(raw);
      document.getElementById('dec-out').textContent = JSON.stringify(
        exact ? {{ status: 'exact_valid', ...exact }} : wx.diagnose(raw),
        null,
        2
      );
    }}

    document.getElementById('enc-btn').addEventListener('click', runEncode);
    document.getElementById('dec-btn').addEventListener('click', runDecode);
    runEncode();
    runDecode();
  </script>
</body>
</html>
"""
    out_path = ROOT / "public/offline.html"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html, encoding="utf-8")
    print(f"Built {out_path} ({out_path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
