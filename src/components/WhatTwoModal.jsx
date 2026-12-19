import React, { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import codec, { whatTwoFeasibility } from '../codec.js';
import AtlasDialog from './ui/AtlasDialog.jsx';
import StatusBanner from './ui/StatusBanner.jsx';

export default function WhatTwoModal({ pin, onClose }) {
  const [scopeKm2, setScopeKm2] = useState(510065622);
  const [resSlider, setResSlider] = useState(15);
  const [vocab, setVocab] = useState(3079);

  const cellMeters = useMemo(() => Math.pow(10, (resSlider / 100) * 4), [resSlider]);
  const sim = useMemo(() => whatTwoFeasibility(cellMeters, vocab, scopeKm2), [cellMeters, vocab, scopeKm2]);
  const w2g = useMemo(() => codec.encodeTwoGlobal(pin.lat, pin.lng), [pin]);
  const w3f = useMemo(() => codec.encodeFunnyThree(pin.lat, pin.lng), [pin]);
  const w6f = useMemo(() => codec.encodeFunnySix(pin.lat, pin.lng), [pin]);

  const fmtMeters = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m < 10 ? m.toFixed(1) : Math.round(m)} m`);
  const fmtBig = (n) => {
    if (n >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return String(Math.round(n));
  };

  return (
    <AtlasDialog
      title="WhatXWords Lab · Comparing 2, 3, 4, 5 & 6 Words"
      subtitle="See how word count trades off vocabulary size, error healing, and comedy density across 82.944 trillion precision-11 cells."
      icon={Calculator}
      iconClassName="text-cobalt"
      titleId="xlab-dialog-title"
      maxWidth="max-w-3xl"
      onClose={onClose}
    >
      {/* Current Pin across Comedy & Coarse Modes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="p-3.5 rounded-xl bg-ochre-tint border border-[#fed7aa] space-y-1">
          <div className="text-ochre font-semibold">w6f · 6w Global Comedy (3m)</div>
          <div className="font-mono font-bold text-ink break-words">{w6f?.words}</div>
          <div className="text-ink-muted">~210 comedy words/slot · 100% Earth</div>
        </div>
        <div className="p-3.5 rounded-xl bg-ochre-tint border border-[#fed7aa] space-y-1">
          <div className="text-ochre font-semibold">w3f · 3w Town Roast (~11 km)</div>
          <div className="font-mono font-bold text-ink">{w3f?.words}</div>
          <div className="text-ink-muted">150³ = 3.38M town cells globally</div>
        </div>
        <div className="p-3.5 rounded-xl bg-linen border border-hairline space-y-1">
          <div className="text-ink font-semibold">w2g · 2w Coarse (~6.7 km)</div>
          <div className="font-mono font-bold text-ink">{w2g?.words}</div>
          <div className="text-ink-muted">3m global needs 9.11M words</div>
        </div>
      </div>

      {/* Interactive WhatTwo Feasibility Simulator */}
      <div className="p-4 rounded-xl bg-linen border border-hairline space-y-4">
        <div className="text-xs font-semibold text-ink">WhatTwo (2-Word) Feasibility Simulator</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1 block">
            <span className="text-ink-muted font-medium">Coverage area</span>
            <select
              value={scopeKm2}
              onChange={(e) => setScopeKm2(Number(e.target.value))}
              className="w-full min-h-[40px] px-2.5 py-2 rounded-lg border border-hairline bg-paper text-ink text-base sm:text-xs"
            >
              <option value={510065622}>Full Earth (510M km²)</option>
              <option value={148940000}>All Land (149M km²)</option>
              <option value={2200000}>Urban Land (2.2M km²)</option>
              <option value={1572}>Greater London (1,572 km²)</option>
              <option value={100}>City Core (100 km²)</option>
            </select>
          </label>
          <label className="space-y-1 block">
            <div className="flex justify-between">
              <span className="text-ink-muted font-medium">Square side</span>
              <span className="font-mono tabular-mono font-semibold text-ink">{fmtMeters(cellMeters)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={resSlider}
              onChange={(e) => setResSlider(Number(e.target.value))}
              className="w-full h-8 accent-ink cursor-pointer"
            />
          </label>
          <label className="space-y-1 block">
            <div className="flex justify-between">
              <span className="text-ink-muted font-medium">Vocabulary</span>
              <span className="font-mono tabular-mono font-semibold text-ink">{vocab.toLocaleString()}</span>
            </div>
            <input
              type="range"
              min={1000}
              max={50000}
              step={100}
              value={vocab}
              onChange={(e) => setVocab(Number(e.target.value))}
              className="w-full h-8 accent-ink cursor-pointer"
            />
          </label>
        </div>

        <StatusBanner
          tone={sim.feasible ? 'pine' : 'crimson'}
          title={
            sim.feasible
              ? 'Fits in 2 words (with 0% error detection)'
              : `Impossible in 2 words — requires ${sim.minVocabFor2Words.toLocaleString()} unique words`
          }
        >
          <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 font-mono tabular-mono">
            <span>Cells needed: {fmtBig(sim.cellsNeeded)}</span>
            <span>2-word capacity: {fmtBig(sim.capacityWithVocab)}</span>
            <span>
              Best resolution w/ {vocab.toLocaleString()} words: <strong>{fmtMeters(sim.achievedCellMeters)}</strong>
            </span>
          </div>
        </StatusBanner>
      </div>

      {/* Full X = 2..6 Comparison Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs min-w-[580px]">
          <thead>
            <tr className="border-b border-hairline text-ink-muted">
              <th className="py-2 pr-2 font-semibold">Mode</th>
              <th className="py-2 px-2 font-semibold">Precision</th>
              <th className="py-2 px-2 font-semibold">Vocab / Slot</th>
              <th className="py-2 px-2 font-semibold">Error Protection</th>
              <th className="py-2 pl-2 font-semibold">Strength</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline/60 text-ink">
            <tr className="bg-ochre-tint/70">
              <td className="py-2.5 pr-2 font-bold text-ochre">w6f (6w Funny)</td>
              <td className="py-2.5 px-2 font-mono">3m global</td>
              <td className="py-2.5 px-2 font-mono">~210 comedy</td>
              <td className="py-2.5 px-2">100% reorderings (719)</td>
              <td className="py-2.5 pl-2 font-medium">Zero-filler global comedy</td>
            </tr>
            <tr className="bg-ochre-tint/40">
              <td className="py-2.5 pr-2 font-bold text-ochre">w3f (3w Roast)</td>
              <td className="py-2.5 px-2 font-mono">~11 km towns</td>
              <td className="py-2.5 px-2 font-mono">150 S-tier</td>
              <td className="py-2.5 px-2">100% reorderings (5)</td>
              <td className="py-2.5 pl-2 font-medium">Punchy 3-word town roasts</td>
            </tr>
            <tr className="bg-pine-tint/80">
              <td className="py-2.5 pr-2 font-bold text-pine">w5 (5w Heal)</td>
              <td className="py-2.5 px-2 font-mono">3m global</td>
              <td className="py-2.5 px-2 font-mono">3,079 prime</td>
              <td className="py-2.5 px-2 font-bold text-pine">100% detect &amp; heal</td>
              <td className="py-2.5 pl-2 font-medium">Reed-Solomon erasure healing</td>
            </tr>
            <tr className="bg-cobalt-tint/60">
              <td className="py-2.5 pr-2 font-bold text-cobalt">w5s (5w Scene)</td>
              <td className="py-2.5 px-2 font-mono">3m global</td>
              <td className="py-2.5 px-2 font-mono">3,981 (4 roles)</td>
              <td className="py-2.5 px-2">~75.7% + 100% perms</td>
              <td className="py-2.5 pl-2 font-medium">100% Earth scenes, 0 MB tiles</td>
            </tr>
            <tr>
              <td className="py-2.5 pr-2 font-semibold">WhatFour (4w)</td>
              <td className="py-2.5 px-2 font-mono">3m global</td>
              <td className="py-2.5 px-2 font-mono">3,600 / 3,981</td>
              <td className="py-2.5 px-2">1-swap parity (~1.2% sub)</td>
              <td className="py-2.5 pl-2">Open spec + 91% pop scenes</td>
            </tr>
            <tr>
              <td className="py-2.5 pr-2 font-semibold">what3words (3w)</td>
              <td className="py-2.5 px-2 font-mono">3m global</td>
              <td className="py-2.5 px-2 font-mono">40,000</td>
              <td className="py-2.5 px-2 text-crimson font-medium">~11% (plurals/homophones)</td>
              <td className="py-2.5 pl-2">Short (closed/proprietary)</td>
            </tr>
            <tr>
              <td className="py-2.5 pr-2 font-semibold">w2g (2w Coarse)</td>
              <td className="py-2.5 px-2 font-mono">~6.7 km</td>
              <td className="py-2.5 px-2 font-mono">3,000</td>
              <td className="py-2.5 px-2 text-crimson font-medium">0%</td>
              <td className="py-2.5 pl-2">3m global needs 9.11M words</td>
            </tr>
          </tbody>
        </table>
      </div>
    </AtlasDialog>
  );
}
