import React, { useState } from 'react';
import { Code2, Play, Copy, Check, ExternalLink } from 'lucide-react';
import AtlasDialog from './ui/AtlasDialog.jsx';
import AtlasButton from './ui/AtlasButton.jsx';
import StatusBanner from './ui/StatusBanner.jsx';

export default function ApiDocsModal({ pin, activePin, onClose }) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://whatxwords.cloud.run';
  const sampleLat = pin.lat.toFixed(6);
  const sampleLng = pin.lng.toFixed(6);
  const sampleWords = activePin.words;

  const [tab, setTab] = useState('encode');
  const [responseText, setResponseText] = useState('');
  const [statusLine, setStatusLine] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  const endpoints = {
    encode: {
      method: 'GET',
      path: `/api/encode?lat=${sampleLat}&lng=${sampleLng}`,
      summary: 'Encode any WGS84 latitude/longitude into all 5 deterministic word profiles (w6f, w3f, w5, w5s, w2g).',
      curl: `curl "${origin}/api/encode?lat=${sampleLat}&lng=${sampleLng}"`,
      js: `const res = await fetch("${origin}/api/encode?lat=${sampleLat}&lng=${sampleLng}");\nconst data = await res.json();\nconsole.log(data.w6f.words);`,
    },
    decode: {
      method: 'GET',
      path: `/api/decode?q=${encodeURIComponent(sampleWords)}`,
      summary: 'Decode any WhatXWords phrase, Plus Code, or fragment back into exact coordinates and bounding box.',
      curl: `curl "${origin}/api/decode?q=${encodeURIComponent(sampleWords)}"`,
      js: `const res = await fetch("${origin}/api/decode?q=${encodeURIComponent(sampleWords)}");\nconst data = await res.json();\nconsole.log(data.result.lat, data.result.lng);`,
    },
    ogPng: {
      method: 'GET',
      path: `/og.png?q=${encodeURIComponent(sampleWords)}&label=${encodeURIComponent(pin.label || '')}`,
      summary: 'Render a raster 1200×630 Pocket Survey Atlas PNG card for X, iMessage, WhatsApp, and Discord unfurls.',
      curl: `curl -o card.png "${origin}/og.png?q=${encodeURIComponent(sampleWords)}"`,
      js: `const pngUrl = "${origin}/og.png?q=" + encodeURIComponent("${sampleWords}");`,
    },
    ogSvg: {
      method: 'GET',
      path: `/og.svg?q=${encodeURIComponent(sampleWords)}&label=${encodeURIComponent(pin.label || '')}`,
      summary: 'Generate a scalable 1200×630 Pocket Survey Atlas SVG preview card for any valid WhatXWords address.',
      curl: `curl -I "${origin}/og.svg?q=${encodeURIComponent(sampleWords)}"`,
      js: `const svgUrl = "${origin}/og.svg?q=" + encodeURIComponent("${sampleWords}");`,
    },
  };

  const active = endpoints[tab];

  async function runLiveRequest() {
    setLoading(true);
    setStatusLine('');
    try {
      const res = await fetch(active.path);
      const cacheHeader = res.headers.get('cache-control') || 'none';
      const contentType = res.headers.get('content-type') || '';
      setStatusLine(`HTTP ${res.status} · ${contentType.split(';')[0]} · Cache-Control: ${cacheHeader}`);
      if (tab === 'ogPng') {
        const blob = await res.blob();
        setResponseText(`Binary PNG rendered cleanly: ${blob.size.toLocaleString()} bytes (1200×630 image/png)`);
      } else if (tab === 'ogSvg') {
        const text = await res.text();
        setResponseText(`${text.slice(0, 420)}\n... (${text.length} bytes SVG)`);
      } else {
        const json = await res.json();
        setResponseText(JSON.stringify(json, null, 2));
      }
    } catch (err) {
      setStatusLine('Request failed');
      setResponseText(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function copySnippet(id, text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // clipboard fallback ignored
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1500);
  }

  return (
    <AtlasDialog
      onClose={onClose}
      icon={Code2}
      iconClassName="text-cobalt"
      titleId="api-docs-dialog-title"
      title="Open Spec & HTTP API"
      subtitle="Zero-key deterministic endpoints cached at the edge, plus offline JS & Python libraries."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="API endpoints"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-linen p-1 rounded-xl border border-hairline"
        >
          {[
            { id: 'encode', label: '/api/encode' },
            { id: 'decode', label: '/api/decode' },
            { id: 'ogPng', label: '/og.png' },
            { id: 'ogSvg', label: '/og.svg' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => {
                setTab(item.id);
                setResponseText('');
                setStatusLine('');
              }}
              className={`min-h-[40px] px-2 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-paper text-ink shadow-sm border border-hairline'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="bg-linen border border-hairline rounded-xl p-3.5 space-y-3">
          <p className="text-xs text-ink-muted text-pretty">{active.summary}</p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 min-w-0 bg-paper border border-hairline rounded-lg px-3 py-2 font-mono text-xs text-ink truncate">
              <span className="text-cobalt font-bold mr-2">{active.method}</span>
              {active.path}
            </div>
            <div className="flex items-center gap-2">
              <AtlasButton
                variant="primary"
                onClick={runLiveRequest}
                disabled={loading}
                className="flex-1 sm:flex-none min-h-[40px] px-3.5 text-xs"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                {loading ? 'Running…' : 'Try live'}
              </AtlasButton>
              {(tab === 'ogPng' || tab === 'ogSvg') && (
                <a
                  href={active.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-paper border border-hairline text-xs font-semibold text-ink hover:bg-linen transition-colors whitespace-nowrap"
                >
                  Preview <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {statusLine && (
            <StatusBanner tone="neutral">
              <span className="font-mono">{statusLine}</span>
            </StatusBanner>
          )}

          {responseText && (
            <pre className="bg-ink text-paper rounded-xl p-3 font-mono text-xs overflow-x-auto max-h-52 leading-relaxed">
              {responseText}
            </pre>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { id: 'curl', title: 'cURL', code: active.curl },
            { id: 'js', title: 'JavaScript (fetch)', code: active.js },
          ].map((block) => (
            <div key={block.id} className="bg-linen border border-hairline rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ink">{block.title}</span>
                <button
                  type="button"
                  onClick={() => copySnippet(block.id, block.code)}
                  className="inline-flex items-center gap-1 min-h-[32px] px-2 rounded-lg text-xs font-semibold text-ink-muted hover:text-ink hover:bg-paper"
                >
                  {copiedId === block.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-pine" aria-hidden="true" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="bg-paper border border-hairline rounded-lg p-2.5 font-mono text-xs text-ink overflow-x-auto whitespace-pre-wrap break-all">
                {block.code}
              </pre>
            </div>
          ))}
        </div>

        <div className="bg-linen border border-hairline rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div>
            <div className="font-semibold text-ink">Zero-Dependency Offline Codecs</div>
            <p className="text-ink-muted mt-0.5 text-pretty">
              Bit-for-bit identical offline encoders in <code className="font-mono text-ink">whatfive.js</code> (ESM/CJS) and <code className="font-mono text-ink">whatfive.py</code> (Python 3).
            </p>
          </div>
          <a
            href="/offline.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-paper border border-hairline font-semibold text-ink hover:bg-linen whitespace-nowrap"
          >
            Offline Tool <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </AtlasDialog>
  );
}
