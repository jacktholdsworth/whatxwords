import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import express from 'express';
import { Resvg } from '@resvg/resvg-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

try {
  process.loadEnvFile?.(path.join(__dirname, '.env'));
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}

const WhatX = require('./whatfive.cjs');
const codec = WhatX.loadDefault();

const FONT_DIR = path.join(__dirname, 'assets', 'fonts');
const RESVG_FONT_FILES = [
  'SpaceGrotesk-Bold.ttf',
  'PlusJakartaSans-SemiBold.ttf',
  'JetBrainsMono-Bold.ttf',
]
  .map((f) => path.join(FONT_DIR, f))
  .filter((p) => fs.existsSync(p));

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolvePinFromQuery(query) {
  const q = typeof query.q === 'string' ? query.q.trim() : typeof query.w === 'string' ? query.w.trim() : '';
  if (q && q.length <= 200) {
    const decoded = q.includes('/') || q.startsWith('#') ? codec.readFragment(q) : codec.decodeAny(q);
    if (decoded && Number.isFinite(decoded.lat) && Number.isFinite(decoded.lng)) {
      const plus = decoded.plus || decoded.plusCode || codec.encode(decoded.lat, decoded.lng)?.plus || '';
      return {
        version: decoded.version || 'w6f',
        words: decoded.words || q,
        tokens: (decoded.words || q).split('.'),
        lat: decoded.lat,
        lng: decoded.lng,
        plusCode: plus,
      };
    }
  }
  const lat = Number(query.lat);
  const lng = Number(query.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    const mode = typeof query.mode === 'string' ? query.mode : 'w6f';
    const encoded =
      mode === 'w3f'
        ? codec.encodeFunnyThree(lat, lng)
        : mode === 'w5'
        ? codec.encode(lat, lng)
        : mode === 'w5s'
        ? codec.encodeScene(lat, lng)
        : mode === 'w2g'
        ? codec.encodeTwoGlobal(lat, lng)
        : codec.encodeFunnySix(lat, lng);
    return {
      version: encoded.version || mode,
      words: encoded.words,
      tokens: encoded.words.split('.'),
      lat: encoded.lat,
      lng: encoded.lng,
      plusCode: encoded.plus || codec.encode(encoded.lat, encoded.lng)?.plus || '',
    };
  }
  const fallback = codec.encodeFunnySix(51.505476, -0.075405);
  return {
    version: 'w6f',
    words: fallback.words,
    tokens: fallback.words.split('.'),
    lat: fallback.lat,
    lng: fallback.lng,
    plusCode: fallback.plus || codec.encode(fallback.lat, fallback.lng)?.plus || '',
  };
}

function getProfileMeta(version) {
  switch (version) {
    case 'w6f':
      return {
        accent: '#9a3412',
        tint: '#fff7ed',
        pill: '6-Word Global Comedy',
        subtitle: '100% global 3m comedy · all 719 reorderings rejected',
      };
    case 'w3f':
      return {
        accent: '#9a3412',
        tint: '#fff7ed',
        pill: '3-Word Town Roast',
        subtitle: 'Global ~11 km town roast · 150³ S-tier punchlines',
      };
    case 'w5':
      return {
        accent: '#065f46',
        tint: '#ecfdf5',
        pill: '5-Word Self-Healing',
        subtitle: 'Reed-Solomon F3079 · heals missing words & typos offline',
      };
    case 'w5s':
      return {
        accent: '#1e40af',
        tint: '#eff6ff',
        pill: '5-Word Global Scene',
        subtitle: '100% global vivid phrase · zero population bitmap',
      };
    default:
      return {
        accent: '#475569',
        tint: '#f2efe9',
        pill: '2-Word Coarse Grid',
        subtitle: '~6.7 km coarse global cell (2-word ceiling)',
      };
  }
}

function renderOgSvg(pin, rawLabel) {
  const meta = getProfileMeta(pin.version);
  const label = (typeof rawLabel === 'string' && rawLabel.trim() ? rawLabel.trim() : 'Pinned Survey Point').slice(0, 52);
  const tokens = pin.tokens || String(pin.words).split('.');

  const lines = tokens.length <= 3 ? [tokens] : [tokens.slice(0, 3), tokens.slice(3)];
  const maxLineChars = Math.max(...lines.map((l) => l.join(' . ').length));
  const fontSize =
    tokens.length <= 3 ? (maxLineChars > 30 ? 44 : 52) : maxLineChars > 34 ? 38 : 44;

  const isHighlighted = (idx) => {
    if (pin.version === 'w5' && idx === 4) return true;
    if (pin.version === 'w6f' && (idx === 2 || idx === 5)) return true;
    if (pin.version === 'w3f' && idx === 2) return true;
    return false;
  };

  let runningIdx = 0;
  const lineMarkup = lines
    .map((lineTokens, lineNo) => {
      const y = lines.length === 1 ? 378 : lineNo === 0 ? 350 : 410;
      const tspans = lineTokens
        .map((tok) => {
          const idx = runningIdx++;
          const fill = isHighlighted(idx) ? meta.accent : '#14191f';
          const isLast = idx === tokens.length - 1;
          const dot = isLast ? '' : '<tspan fill="#475569" font-weight="600"> . </tspan>';
          return `<tspan fill="${fill}">${escapeXml(tok)}</tspan>${dot}`;
        })
        .join('');
      return `<text x="126" y="${y}" font-family="JetBrains Mono, ui-monospace, monospace" font-size="${fontSize}" font-weight="700">${tspans}</text>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeXml(
    `WhatXWords: ${pin.words}`
  )}">
  <rect width="1200" height="630" fill="#f2efe9"/>
  <rect x="44" y="44" width="1112" height="542" rx="28" fill="#fbfaf7" stroke="#d8d2c6" stroke-width="2"/>
  <rect x="92" y="92" width="46" height="46" rx="11" fill="#14191f"/>
  <text x="115" y="122" text-anchor="middle" font-family="Space Grotesk, system-ui, sans-serif" font-size="19" font-weight="700" fill="#fbfaf7">WX</text>
  <text x="152" y="124" font-family="Space Grotesk, system-ui, sans-serif" font-size="28" font-weight="700" fill="#14191f">whatxwords</text>
  <rect x="844" y="96" width="264" height="38" rx="19" fill="${meta.tint}" stroke="#d8d2c6" stroke-width="1.5"/>
  <text x="976" y="121" text-anchor="middle" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="17" font-weight="600" fill="${meta.accent}">${escapeXml(
    meta.pill
  )}</text>
  <text x="92" y="194" font-family="Space Grotesk, system-ui, sans-serif" font-size="30" font-weight="700" fill="#14191f">${escapeXml(
    label
  )}</text>
  <text x="92" y="230" font-family="JetBrains Mono, ui-monospace, monospace" font-size="19" font-weight="700" fill="#475569">${escapeXml(
    `${pin.plusCode}  ·  ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`
  )}</text>
  <rect x="92" y="256" width="1016" height="232" rx="20" fill="#f2efe9" stroke="#d8d2c6" stroke-width="1.5"/>
  ${lineMarkup}
  <text x="126" y="462" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="18" font-weight="600" fill="${meta.accent}">${escapeXml(
    meta.subtitle
  )}</text>
  <text x="92" y="544" font-family="JetBrains Mono, ui-monospace, monospace" font-size="18" font-weight="700" fill="#475569">https://whatxwords.cloud.run</text>
  <text x="1108" y="544" text-anchor="end" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="17" font-weight="600" fill="#475569">Open-spec WGS84 Plus Code grid</text>
</svg>`;
}

function renderOgPng(pin, rawLabel) {
  const svg = renderOgSvg(pin, rawLabel);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: {
      fontFiles: RESVG_FONT_FILES,
      loadSystemFonts: RESVG_FONT_FILES.length === 0,
      defaultFontFamily: 'Plus Jakarta Sans',
    },
  });
  return resvg.render().asPng();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'whatxwords', modes: ['w6f', 'w3f', 'w5', 'w5s', 'w2g'] });
});

app.get('/api/encode', (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: 'Valid lat (-90..90) and lng (-180..180) required.' });
  }
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.json({
    w6f: codec.encodeFunnySix(lat, lng),
    w3f: codec.encodeFunnyThree(lat, lng),
    w5: codec.encode(lat, lng),
    w5s: codec.encodeScene(lat, lng),
    w2g: codec.encodeTwoGlobal(lat, lng),
  });
});

app.get('/api/decode', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q || q.length > 200) {
    return res.status(400).json({ error: 'Query q (1-200 chars) required.' });
  }
  const exact = q.includes('/') || q.startsWith('#') ? codec.readFragment(q) : codec.decodeAny(q);
  if (exact) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.json({ status: 'valid', result: exact });
  }
  return res.json(codec.diagnose(q));
});

app.get('/og.svg', (req, res) => {
  const pin = resolvePinFromQuery(req.query);
  const svg = renderOgSvg(pin, req.query.label);
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.send(svg);
});

app.get('/og.png', (req, res) => {
  try {
    const pin = resolvePinFromQuery(req.query);
    const png = renderOgPng(pin, req.query.label);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(png);
  } catch (err) {
    console.error('Failed to render /og.png:', err);
    return res.status(500).json({ error: 'Failed to render OG PNG image.' });
  }
});

const distDir = path.join(__dirname, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');

function sendHtmlWithMeta(req, res, next) {
  fs.readFile(indexHtmlPath, 'utf8', (err, html) => {
    if (err) return next();
    const hasShareParam =
      typeof req.query.w === 'string' ||
      typeof req.query.q === 'string' ||
      req.path.startsWith('/w/');
    const queryPayload = { ...req.query };
    if (req.path.startsWith('/w/')) {
      queryPayload.w = req.path.slice(3);
    }
    const pin = hasShareParam ? resolvePinFromQuery(queryPayload) : null;
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const hostHeader = req.headers.host || 'whatxwords.cloud.run';
    const baseUrl = `${proto}://${hostHeader}`;

    const ogTitle = pin
      ? `${pin.words} — WhatXWords`
      : 'WhatXWords — 2, 3, 5 & 6-Word Addresses for Any Spot on Earth';
    const ogDesc = pin
      ? `${getProfileMeta(pin.version).pill} · ${pin.plusCode} (${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)})`
      : 'Deterministic offline 2, 3, 5 & 6-word addresses on the WGS84 Plus Code grid — from 6-word global comedy to self-healing 5-word codes.';
    const ogImage = pin
      ? `${baseUrl}/og.png?q=${encodeURIComponent(pin.words)}${
          req.query.label ? `&label=${encodeURIComponent(String(req.query.label))}` : ''
        }`
      : `${baseUrl}/og.png`;
    const canonicalUrl = `${baseUrl}${req.originalUrl}`;

    const metaTags = [
      `<meta name="description" content="${escapeXml(ogDesc)}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="WhatXWords" />`,
      `<meta property="og:title" content="${escapeXml(ogTitle)}" />`,
      `<meta property="og:description" content="${escapeXml(ogDesc)}" />`,
      `<meta property="og:url" content="${escapeXml(canonicalUrl)}" />`,
      `<meta property="og:image" content="${escapeXml(ogImage)}" />`,
      `<meta property="og:image:type" content="image/png" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${escapeXml(ogTitle)}" />`,
      `<meta name="twitter:description" content="${escapeXml(ogDesc)}" />`,
      `<meta name="twitter:image" content="${escapeXml(ogImage)}" />`,
    ].join('\n    ');

    const rendered = html
      .replace(/<title>[^<]*<\/title>/, `<title>${escapeXml(ogTitle)}</title>`)
      .replace('</head>', `    ${metaTags}\n  </head>`);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    return res.send(rendered);
  });
}

// Immutable long-term caching for Vite content-hashed assets
app.use(
  '/assets',
  express.static(path.join(distDir, 'assets'), {
    maxAge: '1y',
    immutable: true,
  })
);
// Serve root index with dynamic Open Graph meta tags
app.get('/', sendHtmlWithMeta);
app.get('/w/*', sendHtmlWithMeta);
app.get('/docs', sendHtmlWithMeta);
// Revalidate other static files cleanly
app.use(
  express.static(distDir, {
    maxAge: '5m',
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  return sendHtmlWithMeta(req, res, next);
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(port, host, () => {
  console.log(`WhatXWords listening on http://localhost:${port}`);
});
