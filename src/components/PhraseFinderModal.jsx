import React, { useMemo, useState } from 'react';
import { Compass, Dices, MapPin, AlertCircle, Check } from 'lucide-react';
import funnyData from '../../data/whatx-funny.json';
import codec from '../codec.js';
import AtlasDialog from './ui/AtlasDialog.jsx';
import AtlasButton from './ui/AtlasButton.jsx';
import StatusBanner from './ui/StatusBanner.jsx';

const W3F_SLOTS = [
  { key: 'adj1', label: 'Adjective', words: funnyData.adj1.slice(0, 150) },
  { key: 'subj', label: 'Subject', words: funnyData.subj.slice(0, 150) },
  { key: 'punch', label: 'Punchline', words: funnyData.punch.slice(0, 150) },
];

const W6F_SLOTS = [
  { key: 'adj1', label: 'Adj 1', words: funnyData.adj1 },
  { key: 'subj', label: 'Subject', words: funnyData.subj },
  { key: 'verb', label: 'Verb', words: funnyData.verb },
  { key: 'adj2', label: 'Adj 2', words: funnyData.adj2 },
  { key: 'mod', label: 'Modifier', words: funnyData.mod },
  { key: 'punch', label: 'Punchline', words: funnyData.punch },
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export default function PhraseFinderModal({ initialProfile, initialTokens, onJump, onClose }) {
  const [mode, setMode] = useState(() => (initialProfile === 'w3f' ? 'w3f' : 'w6f'));

  const [w3Tokens, setW3Tokens] = useState(() => {
    if (initialProfile === 'w3f' && initialTokens?.length === 3) return [...initialTokens];
    return [W3F_SLOTS[0].words[0], W3F_SLOTS[1].words[0], W3F_SLOTS[2].words[0]];
  });

  const [w6Tokens, setW6Tokens] = useState(() => {
    if (initialProfile === 'w6f' && initialTokens?.length === 6) return [...initialTokens];
    return [
      W6F_SLOTS[0].words[0],
      W6F_SLOTS[1].words[0],
      W6F_SLOTS[2].words[0],
      W6F_SLOTS[3].words[0],
      W6F_SLOTS[4].words[0],
      W6F_SLOTS[5].words[0],
    ];
  });

  const slots = mode === 'w3f' ? W3F_SLOTS : W6F_SLOTS;
  const activeTokens = mode === 'w3f' ? w3Tokens : w6Tokens;
  const phrase = activeTokens.join('.');

  const decoded = useMemo(() => {
    if (mode === 'w3f') return codec.decodeFunnyThree(phrase);
    return codec.decodeFunnySix(phrase);
  }, [mode, phrase]);

  const resolvedPlus = useMemo(() => {
    if (!decoded) return '';
    return decoded.plus || codec.encode(decoded.lat, decoded.lng)?.plus || '';
  }, [decoded]);

  function updateSlot(index, value) {
    if (mode === 'w3f') {
      setW3Tokens((prev) => prev.map((w, i) => (i === index ? value : w)));
    } else {
      setW6Tokens((prev) => prev.map((w, i) => (i === index ? value : w)));
    }
  }

  function spinValidPhrase() {
    for (let attempt = 0; attempt < 30; attempt++) {
      if (mode === 'w3f') {
        const next = W3F_SLOTS.map((s) => pickRandom(s.words));
        if (codec.decodeFunnyThree(next.join('.'))) {
          setW3Tokens(next);
          return;
        }
      } else {
        const next = W6F_SLOTS.map((s) => pickRandom(s.words));
        if (codec.decodeFunnySix(next.join('.'))) {
          setW6Tokens(next);
          return;
        }
      }
    }
  }

  function handleFly() {
    if (!decoded) return;
    onJump(decoded.lat, decoded.lng, `Phrase: ${phrase}`, mode);
    onClose();
  }

  return (
    <AtlasDialog
      onClose={onClose}
      icon={Compass}
      iconClassName="text-ochre"
      titleId="phrase-finder-title"
      title="Where on Earth Is This Phrase?"
      subtitle="Build any 3-word roast or 6-word comedy combo from the vocabulary and fly to the exact real-world spot that owns it."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="Phrase builder mode"
          className="grid grid-cols-2 gap-1.5 bg-linen p-1 rounded-xl border border-hairline"
        >
          {[
            { id: 'w3f', label: '3w Roast (150³ combos)' },
            { id: 'w6f', label: '6w Funny (82.9T 3m cells)' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={mode === item.id}
              onClick={() => setMode(item.id)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                mode === item.id
                  ? 'bg-paper text-ink shadow-sm border border-hairline'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Word Slot Pickers */}
        <div className={`grid gap-2.5 ${mode === 'w3f' ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
          {slots.map((slot, idx) => (
            <label key={slot.key} className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">{slot.label}</span>
              <select
                aria-label={slot.label}
                value={activeTokens[idx]}
                onChange={(e) => updateSlot(idx, e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-linen border border-hairline font-mono text-base sm:text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-ink"
              >
                {slot.words.map((word) => (
                  <option key={word} value={word}>
                    {word}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>

        {/* Live Result Preview */}
        <div className="rounded-xl bg-linen border border-hairline p-3.5 space-y-2.5">
          <div className="font-mono text-base font-bold text-ink break-words">
            {activeTokens.map((tok, i) => (
              <React.Fragment key={i}>
                <span
                  className={
                    (mode === 'w3f' && i === 2) || (mode === 'w6f' && (i === 2 || i === 5))
                      ? 'text-ochre'
                      : ''
                  }
                >
                  {tok}
                </span>
                {i < activeTokens.length - 1 && <span className="text-ink-muted font-normal"> . </span>}
              </React.Fragment>
            ))}
          </div>

          {decoded ? (
            <StatusBanner tone="pine" icon={Check} title="Valid Earth location found">
              <span className="font-mono tabular-mono">
                {resolvedPlus} · {decoded.lat.toFixed(6)}, {decoded.lng.toFixed(6)}
              </span>
            </StatusBanner>
          ) : (
            <StatusBanner tone="ochre" icon={AlertCircle} title="Outside Earth's grid bounds">
              About {mode === 'w3f' ? '1%' : '8%'} of combinations fall in the unused padding above the WGS84 grid. Swap one word or spin a valid phrase.
            </StatusBanner>
          )}
        </div>

        {/* Action Row */}
        <div className="flex flex-col sm:flex-row gap-2">
          <AtlasButton
            variant="secondary"
            onClick={spinValidPhrase}
            className="min-h-[44px] px-4"
          >
            <Dices className="w-4 h-4 text-ochre" aria-hidden="true" />
            Spin Random Valid Phrase
          </AtlasButton>
          <AtlasButton
            variant="primary"
            onClick={handleFly}
            disabled={!decoded}
            className="flex-1 min-h-[44px] px-4"
          >
            <MapPin className="w-4 h-4" aria-hidden="true" />
            Fly to This Spot
          </AtlasButton>
        </div>
      </div>
    </AtlasDialog>
  );
}
