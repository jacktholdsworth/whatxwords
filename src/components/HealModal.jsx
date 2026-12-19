import React, { useMemo, useState } from 'react';
import { ShieldCheck, AlertTriangle, Sparkles, RefreshCw } from 'lucide-react';
import codec from '../codec.js';
import AtlasDialog from './ui/AtlasDialog.jsx';
import AtlasButton from './ui/AtlasButton.jsx';
import StatusBanner from './ui/StatusBanner.jsx';

export default function HealModal({ pin, onClose, onJumpToPin }) {
  const [mode, setMode] = useState('erase');
  const [targetPos, setTargetPos] = useState(1);

  const similarWord = useMemo(() => {
    const orig = pin.tokens[targetPos];
    const sx = codec.soundex(orig);
    const match = codec.words.find(
      (w) => w !== orig && codec.soundex(w) === sx && Math.abs(w.length - orig.length) <= 1
    );
    return match || codec.words[(pin.indices[targetPos] + 137) % codec.P];
  }, [pin, targetPos]);

  const testPhrase = useMemo(() => {
    const toks = [...pin.tokens];
    if (mode === 'valid') return toks.join('.');
    if (mode === 'erase') {
      toks[targetPos] = '?';
      return toks.join('.');
    }
    if (mode === 'typo') {
      const w = toks[targetPos];
      const ci = Math.min(2, w.length - 1);
      toks[targetPos] = w.slice(0, ci) + (w[ci] === 'z' ? 'x' : 'z') + w.slice(ci + 1);
      return toks.join('.');
    }
    if (mode === 'swap') {
      const a = targetPos;
      const b = (targetPos + 1) % 5;
      [toks[a], toks[b]] = [toks[b], toks[a]];
      return toks.join('.');
    }
    if (mode === 'mishear') {
      toks[targetPos] = similarWord;
      return toks.join('.');
    }
    return toks.join('.');
  }, [pin, mode, targetPos, similarWord]);

  const diag = useMemo(() => codec.diagnose(testPhrase, pin.lat, pin.lng), [testPhrase, pin]);

  return (
    <AtlasDialog
      title={
        <>
          Self-Healing Error Lab (w5 · F<sub>3079</sub>)
        </>
      }
      subtitle={
        <>
          Inject radio static, a typo, swapped words, or a mishearing on your current pin (
          <span className="font-mono tabular-mono text-ink">{pin.plus}</span>) to test offline Reed-Solomon recovery.
        </>
      }
      icon={ShieldCheck}
      iconClassName="text-pine"
      titleId="heal-dialog-title"
      maxWidth="max-w-2xl"
      onClose={onClose}
    >
      {/* Clickable 5-word bar */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-ink-muted">
          Select any word slot to target for error injection:
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {pin.tokens.map((w, idx) => {
            const displayed = testPhrase.split('.')[idx];
            const changed = displayed !== w;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setTargetPos(idx)}
                aria-pressed={idx === targetPos}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  changed
                    ? 'border-ochre bg-ochre-tint'
                    : idx === targetPos
                    ? 'border-ink bg-linen'
                    : 'border-hairline bg-paper hover:bg-linen'
                }`}
              >
                <div className="text-xs text-ink-muted font-medium">
                  {idx === 4 ? 'Parity (RS)' : `Word ${idx + 1}`}
                </div>
                <div className="font-mono text-sm font-bold text-ink truncate mt-0.5">{displayed}</div>
                <div className="font-mono tabular-mono text-xs text-ink-muted">
                  {changed ? `was ${w}` : `id ${pin.indices[idx]}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Buttons */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'erase', label: 'Erase word (?)' },
          { id: 'typo', label: '1-letter typo' },
          { id: 'swap', label: 'Swap two words' },
          { id: 'mishear', label: `Mishear → "${similarWord}"` },
          { id: 'valid', label: 'Reset valid' },
        ].map((btn) => (
          <AtlasButton
            key={btn.id}
            variant="linen"
            active={mode === btn.id}
            aria-pressed={mode === btn.id}
            onClick={() => setMode(btn.id)}
            className="px-3 py-2 min-h-[38px]"
          >
            {btn.label}
          </AtlasButton>
        ))}
      </div>

      {/* Live Offline Diagnosis Box */}
      <div className="rounded-xl border border-hairline bg-linen p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-mono tabular-mono text-ink-muted">
          <span className="truncate">
            Input: <strong className="text-ink">{testPhrase}</strong>
          </span>
          <span>
            {diag.status === 'valid'
              ? 'syndrome = 0'
              : diag.syndrome !== undefined
              ? `syndrome = ${diag.syndrome} ≠ 0`
              : 'erasure solved'}
          </span>
        </div>

        {diag.status === 'valid' && (
          <StatusBanner tone="pine" icon={ShieldCheck} title="Valid WhatXWords w5 address">
            Check equation <span className="font-mono tabular-mono">(d0 + 2·d1 + 3·d2 + 4·d3 − d4) mod 3079 = 0</span> holds.
          </StatusBanner>
        )}

        {diag.status === 'recovered_erasure' && (
          <StatusBanner
            tone="pine"
            icon={Sparkles}
            title={`Automatically healed offline — recovered "${diag.recoveredWord}" at slot #${diag.missingIndex + 1}`}
          >
            Reconstructed exact address <span className="font-mono font-bold">{diag.result.words}</span> (
            <span className="font-mono tabular-mono">{diag.result.plus}</span>) using only the 4 surviving words.
          </StatusBanner>
        )}

        {(diag.status === 'swapped_or_misheard' || diag.status === 'checksum_failed') && (
          <div className="space-y-2.5">
            <StatusBanner
              tone="crimson"
              role="alert"
              icon={AlertTriangle}
              title={`Error caught (syndrome ${diag.syndrome}) — refused to silently resolve to a wrong place`}
            >
              {diag.swaps?.length > 0
                ? `Detected swapped words: swapping "${diag.swaps[0].wordsSwapped[0]}" and "${diag.swaps[0].wordsSwapped[1]}" restores the exact valid address.`
                : `Even though "${similarWord}" is a real dictionary word, the parity check caught it. Only ${diag.candidates.length} valid single-word fixes exist worldwide:`}
            </StatusBanner>

            {diag.swaps?.length > 0 && (
              <div className="p-3 rounded-xl bg-paper border border-[#a7f3d0] flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-pine">Swap repair (exact match)</div>
                  <div className="font-mono font-bold text-ink mt-0.5 truncate">{diag.swaps[0].result.words}</div>
                </div>
                <AtlasButton
                  variant="pine"
                  onClick={() => {
                    onJumpToPin(diag.swaps[0].result);
                    onClose();
                  }}
                  className="px-3 py-2 min-h-[38px] shrink-0"
                >
                  Go to pin
                </AtlasButton>
              </div>
            )}

            <div className="space-y-1.5">
              {diag.candidates.slice(0, 5).map((cand, i) => (
                <div
                  key={cand.position}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                    i === 0 ? 'bg-paper border-pine' : 'bg-paper border-hairline'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-bold tabular-mono ${i === 0 ? 'text-pine' : 'text-ink-muted'}`}>#{i + 1}</span>
                      <span className="font-mono text-ink">
                        slot {cand.position + 1}: <span className="line-through text-crimson">{cand.inputWord}</span> →{' '}
                        <strong>{cand.suggestedWord}</strong>
                      </span>
                      {cand.phoneticMatch && (
                        <span className="px-2 py-0.5 rounded-md bg-pine-tint text-pine text-xs font-semibold">
                          Phonetic match
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-ink-muted font-mono tabular-mono mt-0.5">
                      edit dist {cand.editDistance} · {cand.result.plus}
                      {cand.distanceKm !== null
                        ? ` · ${cand.distanceKm < 1 ? `${Math.round(cand.distanceKm * 1000)} m` : `${Math.round(cand.distanceKm).toLocaleString()} km`} away`
                        : ''}
                    </div>
                  </div>
                  <AtlasButton
                    variant="primary"
                    onClick={() => {
                      onJumpToPin(cand.result);
                      onClose();
                    }}
                    className="px-3 py-1.5 min-h-[36px] shrink-0"
                  >
                    View
                  </AtlasButton>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-ink-muted pt-1">
        <span className="inline-flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> 100% offline arithmetic · zero lookup APIs
        </span>
        <a href="/offline.html" target="_blank" rel="noreferrer" className="text-cobalt underline underline-offset-2 font-semibold">
          Open standalone offline converter →
        </a>
      </div>
    </AtlasDialog>
  );
}
