import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, Map as GoogleMap, AdvancedMarker, Pin, useMap } from '@vis.gl/react-google-maps';
import {
  Search,
  Copy,
  Check,
  Link2,
  Shuffle,
  LocateFixed,
  Layers,
  ShieldCheck,
  QrCode,
  Calculator,
  ExternalLink,
  Sparkles,
  AlertTriangle,
  ChevronUp,
  ChevronDown,
  Laugh,
  X,
  Tag,
  Trophy,
  Code2,
  Share2,
  Compass,
} from 'lucide-react';
import codec from './codec.js';
import { LANDMARKS } from './landmarks.js';
import AtlasButton from './components/ui/AtlasButton.jsx';

// Lazy-loaded dialogs & map overlays keep initial JS bundle lean (firebase, qrcode & labs load on demand)
const HealModal = lazy(() => import('./components/HealModal.jsx'));
const WhatTwoModal = lazy(() => import('./components/WhatTwoModal.jsx'));
const QrModal = lazy(() => import('./components/QrModal.jsx'));
const HallOfFameModal = lazy(() => import('./components/HallOfFameModal.jsx'));
const ApiDocsModal = lazy(() => import('./components/ApiDocsModal.jsx'));
const PhraseFinderModal = lazy(() => import('./components/PhraseFinderModal.jsx'));
const CommunityMapLayer = lazy(() => import('./components/CommunityMapLayer.jsx'));

const MODE_KEYS = ['w6f', 'w3f', 'w5', 'w5s', 'w2g'];

const MODE_META = {
  w6f: {
    short: '6w Funny',
    badge: '100% global 3m comedy · all 719 reorderings rejected',
    shortBadge: '3m global comedy · 719 swaps caught',
    roles: ['Adj', 'Subject', 'Verb', 'Adj', 'Mod', 'Punch'],
    textClass: 'text-ochre',
    strokeColor: '#9a3412',
    fillColor: '#ea580c',
    coarse: false,
  },
  w3f: {
    short: '3w Roast',
    badge: 'Global ~11 km town roast · 150³ S-tier punchlines',
    shortBadge: '~11 km town roast · 150³ punchlines',
    roles: ['Adj', 'Subject', 'Punch'],
    textClass: 'text-ochre',
    strokeColor: '#9a3412',
    fillColor: '#f97316',
    coarse: true,
  },
  w5: {
    short: '5w Heal',
    badge: '5th word = F_3079 parity · 100% 1-word self-healing',
    shortBadge: 'F_3079 parity · 1-word self-healing',
    roles: ['Data 1', 'Data 2', 'Data 3', 'Data 4', 'RS Parity'],
    textClass: 'text-pine',
    strokeColor: '#065f46',
    fillColor: '#059669',
    coarse: false,
  },
  w5s: {
    short: '5w Scene',
    badge: '100% Earth vivid scene · 0 MB tile map · mod-4 check',
    shortBadge: '100% Earth scene · mod-4 check',
    roles: ['Adj 1', 'Actor', 'Verb', 'Adj 2', 'Object'],
    textClass: 'text-cobalt',
    strokeColor: '#1e40af',
    fillColor: '#2563eb',
    coarse: false,
  },
  w2g: {
    short: '2w Coarse',
    badge: 'Global ~6.7 km coarse grid (3m global needs 9.11M words)',
    shortBadge: '~6.7 km coarse grid (2-word limit)',
    roles: ['Lat Band', 'Lng Band'],
    textClass: 'text-ink-muted',
    strokeColor: '#334155',
    fillColor: '#475569',
    coarse: true,
  },
};

function CellOverlay({ bounds, strokeColor, fillColor, panTarget }) {
  const map = useMap();
  const rectRef = useRef(null);

  useEffect(() => {
    if (!map || !window.google?.maps) return;
    if (!rectRef.current) {
      rectRef.current = new window.google.maps.Rectangle({
        map,
        clickable: false,
        strokeOpacity: 0.92,
        strokeWeight: 2,
        fillOpacity: 0.2,
      });
    }
    rectRef.current.setOptions({ strokeColor, fillColor });
    rectRef.current.setBounds({
      south: bounds.south,
      west: bounds.west,
      north: bounds.north,
      east: bounds.east,
    });
    return () => {
      if (rectRef.current) {
        rectRef.current.setMap(null);
        rectRef.current = null;
      }
    };
  }, [map, bounds, strokeColor, fillColor]);

  useEffect(() => {
    if (!map || !panTarget) return;
    map.panTo({ lat: panTarget.lat, lng: panTarget.lng });
    if (panTarget.zoom) {
      map.setZoom(panTarget.zoom);
    }
  }, [map, panTarget]);

  return null;
}

function resolveInitialLocation() {
  const params = new URLSearchParams(window.location.search);
  const customLabel = params.get('label')?.trim();
  const queryTarget =
    params.get('w')?.trim() ||
    params.get('q')?.trim() ||
    (window.location.pathname.startsWith('/w/') ? decodeURIComponent(window.location.pathname.slice(3)) : '');

  if (queryTarget) {
    const fromTarget =
      queryTarget.includes('/') || queryTarget.startsWith('#')
        ? codec.readFragment(queryTarget)
        : codec.decodeAny(queryTarget);
    if (fromTarget) {
      return {
        lat: fromTarget.lat,
        lng: fromTarget.lng,
        label: customLabel || `Shared ${fromTarget.version} Pin`,
        profile: fromTarget.version,
        zoom: MODE_META[fromTarget.version]?.coarse ? 11 : 18,
      };
    }
  }

  const hash = window.location.hash;
  if (hash && hash.length > 2) {
    const decoded = decodeURIComponent(hash);
    const fromFrag = codec.readFragment(decoded);
    if (fromFrag) {
      return {
        lat: fromFrag.lat,
        lng: fromFrag.lng,
        label: customLabel || `Shared ${fromFrag.version} Pin`,
        profile: fromFrag.version,
        zoom: MODE_META[fromFrag.version]?.coarse ? 11 : 18,
      };
    }
    const bare = decoded.replace(/^#/, '');
    const fromWords = codec.decodeAny(bare);
    if (fromWords) {
      return {
        lat: fromWords.lat,
        lng: fromWords.lng,
        label: customLabel || `Shared ${fromWords.version} Pin`,
        profile: fromWords.version,
        zoom: MODE_META[fromWords.version]?.coarse ? 11 : 18,
      };
    }
  }
  const first = LANDMARKS[0];
  return {
    lat: first.lat,
    lng: first.lng,
    label: `${first.name} · ${first.subtitle}`,
    profile: 'w6f',
    zoom: first.zoom,
  };
}

export default function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';

  const initial = useMemo(() => resolveInitialLocation(), []);
  const [coords, setCoords] = useState({ lat: initial.lat, lng: initial.lng });
  const [placeLabel, setPlaceLabel] = useState(initial.label);
  const [profile, setProfile] = useState(initial.profile);
  const [panTarget, setPanTarget] = useState({ lat: initial.lat, lng: initial.lng, zoom: initial.zoom, seq: 0 });
  const [mapTypeId, setMapTypeId] = useState('roadmap');
  const [authError, setAuthError] = useState(null);

  const [query, setQuery] = useState('');
  const [searchNotice, setSearchNotice] = useState(null);
  const [toast, setToast] = useState(null);
  const [justCopied, setJustCopied] = useState(false);
  const [shuffleSpinKey, setShuffleSpinKey] = useState(0);
  const [showRoles, setShowRoles] = useState(false);
  const [showCommunityPins, setShowCommunityPins] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState(() =>
    typeof window !== 'undefined' && window.location.pathname === '/docs' ? 'docs' : null
  ); // 'heal' | 'whattwo' | 'qr' | 'hall' | 'docs' | 'finder' | null
  const [landmarkIdx, setLandmarkIdx] = useState(0);

  const searchInputRef = useRef(null);

  useEffect(() => {
    window.gm_authFailure = () => {
      setAuthError('Google Maps authentication failed. Check API key restrictions or try again.');
    };
    return () => {
      delete window.gm_authFailure;
    };
  }, []);

  const pin5 = useMemo(() => codec.encode(coords.lat, coords.lng), [coords]);
  const pin5s = useMemo(() => codec.encodeScene(coords.lat, coords.lng), [coords]);
  const pin6f = useMemo(() => codec.encodeFunnySix(coords.lat, coords.lng), [coords]);
  const pin3f = useMemo(() => codec.encodeFunnyThree(coords.lat, coords.lng), [coords]);
  const pin2g = useMemo(() => codec.encodeTwoGlobal(coords.lat, coords.lng), [coords]);

  const activePin = useMemo(() => {
    if (profile === 'w6f') return pin6f;
    if (profile === 'w3f') return pin3f;
    if (profile === 'w5s') return pin5s;
    if (profile === 'w2g') return pin2g;
    return pin5;
  }, [profile, pin6f, pin3f, pin5, pin5s, pin2g]);

  const meta = MODE_META[profile] || MODE_META.w6f;
  const shareUrl = `${window.location.origin}/?w=${encodeURIComponent(activePin.words)}${
    placeLabel ? `&label=${encodeURIComponent(placeLabel)}` : ''
  }`;

  const flashToast = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(flashToast._t);
    flashToast._t = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const jumpTo = useCallback((lat, lng, label, zoom = 18, nextProfile = null) => {
    setCoords({ lat, lng });
    setPlaceLabel(label);
    if (nextProfile) setProfile(nextProfile);
    setPanTarget((prev) => ({ lat, lng, zoom, seq: (prev?.seq ?? 0) + 1 }));
    setSearchNotice(null);
  }, []);

  const handleProfileSwitch = useCallback(
    (nextProf) => {
      setProfile(nextProf);
      const isCoarse = MODE_META[nextProf]?.coarse;
      setPanTarget((prev) => ({
        lat: coords.lat,
        lng: coords.lng,
        zoom: isCoarse ? 11 : 18,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [coords]
  );

  const handleMapClick = useCallback((e) => {
    const ll = e?.detail?.latLng;
    if (!ll) return;
    setCoords({ lat: ll.lat, lng: ll.lng });
    setPlaceLabel('Selected grid square');
    setSearchNotice(null);
  }, []);

  const handleShuffle = useCallback(() => {
    setShuffleSpinKey((k) => k + 1);
    const next = (landmarkIdx + 1) % LANDMARKS.length;
    setLandmarkIdx(next);
    const lm = LANDMARKS[next];
    jumpTo(lm.lat, lm.lng, `${lm.name} · ${lm.subtitle}`, meta.coarse ? 11 : lm.zoom);
  }, [landmarkIdx, jumpTo, meta.coarse]);

  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation) {
      flashToast('Geolocation is not supported in this browser.');
      return;
    }
    flashToast('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        jumpTo(pos.coords.latitude, pos.coords.longitude, 'Your current location', meta.coarse ? 11 : 18);
        flashToast('Pinned your current location');
      },
      () => flashToast('Location access was denied or unavailable.')
    );
  }, [flashToast, jumpTo, meta.coarse]);

  const handleCopy = useCallback(
    async (text, label, markWordCopied = false) => {
      try {
        await navigator.clipboard.writeText(text);
        flashToast(`Copied ${label}`);
        if (markWordCopied) {
          setJustCopied(true);
          window.clearTimeout(handleCopy._ct);
          handleCopy._ct = window.setTimeout(() => setJustCopied(false), 1400);
        }
      } catch {
        flashToast('Copy failed — select and copy manually.');
      }
    },
    [flashToast]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (modal) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) {
        if (e.key === 'Escape') {
          setSearchNotice(null);
          document.activeElement?.blur();
        }
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 's' || e.key === 'S') {
        handleShuffle();
      } else if (e.key === 'c' || e.key === 'C') {
        handleCopy(activePin.words, `${activePin.tokens.length} words`, true);
      } else if (e.key === 'l' || e.key === 'L') {
        handleCopy(shareUrl, 'verified link');
      } else if (e.key === 'h' || e.key === 'H') {
        setModal('heal');
      } else if (e.key === 'q' || e.key === 'Q') {
        setModal('qr');
      } else if (e.key === 'x' || e.key === 'X') {
        setModal('whattwo');
      } else if (e.key === 'r' || e.key === 'R') {
        setShowRoles((v) => !v);
      } else if (e.key >= '1' && e.key <= '5') {
        handleProfileSwitch(MODE_KEYS[Number(e.key) - 1]);
      } else if (e.key === 'Escape') {
        setSearchNotice(null);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, activePin, shareUrl, handleShuffle, handleCopy, handleProfileSwitch]);

  const runDecodeQuery = useCallback(
    (inputRaw) => {
      const raw = inputRaw.trim();
      if (!raw) return;

      const llMatch = raw.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
      if (llMatch) {
        const lat = Number(llMatch[1]);
        const lng = Number(llMatch[2]);
        if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
          jumpTo(lat, lng, 'GPS Coordinates', meta.coarse ? 11 : 18);
          return;
        }
      }

      if (raw.includes('+') && !raw.includes('/')) {
        const fromPlus = codec.fromPlus(raw);
        if (fromPlus) {
          jumpTo(fromPlus.lat, fromPlus.lng, `Plus Code ${fromPlus.plus}`, 18);
          return;
        }
      }

      if (raw.includes('/') || raw.startsWith('#')) {
        const cleaned = raw.includes('#') ? raw.slice(raw.indexOf('#')) : raw;
        const frag = codec.readFragment(cleaned);
        if (frag) {
          jumpTo(
            frag.lat,
            frag.lng,
            `Verified ${frag.version} Link`,
            MODE_META[frag.version]?.coarse ? 11 : 18,
            frag.version
          );
          return;
        }
      }

      const exact = codec.decodeAny(raw);
      if (exact) {
        jumpTo(
          exact.lat,
          exact.lng,
          `Decoded ${exact.version} address`,
          MODE_META[exact.version]?.coarse ? 11 : 18,
          exact.version
        );
        return;
      }

      const diag = codec.diagnose(raw, coords.lat, coords.lng);
      if (diag.status === 'recovered_erasure') {
        jumpTo(diag.result.lat, diag.result.lng, `Healed missing word → "${diag.recoveredWord}"`, 18, 'w5');
        setSearchNotice({
          type: 'healed',
          title: `Self-healed offline — recovered "${diag.recoveredWord}"`,
          subtitle: `Missing or misspelled token "${diag.inputWord}" at slot #${diag.missingIndex + 1} was reconstructed via F_3079 Reed-Solomon math.`,
          phrase: diag.result.words,
        });
        return;
      }

      if (diag.status === 'swapped_or_misheard' || diag.status === 'checksum_failed') {
        setSearchNotice({
          type: 'error',
          title: `Checksum caught an error (syndrome = ${diag.syndrome} ≠ 0)`,
          subtitle:
            diag.swaps?.length > 0
              ? `Words "${diag.swaps[0].wordsSwapped[0]}" and "${diag.swaps[0].wordsSwapped[1]}" were swapped:`
              : 'Refused to silently show a wrong location. Closest valid fixes:',
          swaps: diag.swaps || [],
          candidates: diag.candidates || [],
        });
        return;
      }

      setSearchNotice({
        type: 'info',
        title: 'Could not decode that input',
        subtitle: 'Try 2, 3, 5, or 6 words (use ? for a missing w5 word), a Plus Code, or lat, lng.',
      });
    },
    [coords, jumpTo, meta.coarse]
  );

  const handleSearch = (e) => {
    e.preventDefault();
    runDecodeQuery(query);
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden atlas-grid-bg font-sans text-ink">
      {/* Full-Viewport Google Map */}
      {!apiKey || authError ? (
        <div role="alert" className="w-full h-full flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl bg-paper border border-hairline shadow-atlas p-5 space-y-2 text-sm">
            <div className="font-display font-bold text-crimson">Map Unavailable</div>
            <p className="text-ink-muted text-xs">
              {authError || 'Missing VITE_GOOGLE_MAPS_API_KEY configuration.'}
            </p>
            <p className="text-ink-muted text-xs">
              Offline WhatXWords encoding and decoding still work in{' '}
              <a href="/offline.html" className="underline text-cobalt font-semibold">
                /offline.html
              </a>
              .
            </p>
          </div>
        </div>
      ) : (
        <APIProvider apiKey={apiKey}>
          <GoogleMap
            defaultCenter={{ lat: initial.lat, lng: initial.lng }}
            defaultZoom={initial.zoom}
            mapId={mapId}
            mapTypeId={mapTypeId}
            internalUsageAttributionIds={['gmp_git_agentskills_v1']}
            gestureHandling="greedy"
            disableDefaultUI={true}
            clickableIcons={false}
            onClick={handleMapClick}
            style={{ width: '100%', height: '100%' }}
          >
            <AdvancedMarker position={{ lat: pin5.lat, lng: pin5.lng }} title={activePin.words}>
              <Pin background="#14191f" borderColor={meta.fillColor} glyphColor="#fbfaf7" />
            </AdvancedMarker>
            {showCommunityPins && (
              <Suspense fallback={null}>
                <CommunityMapLayer
                  onSelectSpot={(spot) =>
                    jumpTo(
                      spot.lat,
                      spot.lng,
                      spot.label || 'Community Funny Spot',
                      MODE_META[spot.profile]?.coarse ? 11 : 18,
                      spot.profile
                    )
                  }
                  onAuthNeeded={() => flashToast('Sign in via Hall to view community pins on map')}
                />
              </Suspense>
            )}
            <CellOverlay
              bounds={activePin}
              strokeColor={meta.strokeColor}
              fillColor={meta.fillColor}
              panTarget={panTarget}
            />
          </GoogleMap>
        </APIProvider>
      )}

      {/* Top Floating Chrome (safe-area aware, isolated paint containment) */}
      <header className="atlas-panel-contain pointer-events-none fixed top-0 left-0 right-0 z-20 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-start justify-between gap-2.5">
        {/* Brand + Mobile Tool Strip */}
        <div className="pointer-events-auto flex items-center justify-between sm:justify-start gap-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 sm:px-3 min-h-[44px] sm:min-h-[40px] rounded-xl bg-paper shadow-atlas-sm border border-hairline shrink-0">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-ink text-[#fcd34d] font-display font-bold text-xs">
              WX
            </span>
            <h1 className="font-display font-bold text-sm tracking-tight text-ink whitespace-nowrap">
              whatxwords
            </h1>
          </div>

          {/* Mobile compact controls (zero wrapping at 360px/390px, all >=44px touch targets) */}
          <div className="flex sm:hidden items-center gap-1.5 shrink-0">
            <AtlasButton
              variant="icon"
              onClick={handleShuffle}
              className="shadow-atlas-sm"
              aria-label="Shuffle to random landmark"
            >
              <Shuffle key={shuffleSpinKey} className={`w-4 h-4 ${shuffleSpinKey > 0 ? 'animate-spin-once' : ''}`} />
            </AtlasButton>
            <AtlasButton
              variant="icon"
              onClick={handleLocateMe}
              className="shadow-atlas-sm"
              aria-label="Find my location"
            >
              <LocateFixed className="w-4 h-4" />
            </AtlasButton>
            <AtlasButton
              variant="icon"
              active={mapTypeId === 'hybrid'}
              onClick={() => setMapTypeId((m) => (m === 'roadmap' ? 'hybrid' : 'roadmap'))}
              className="shadow-atlas-sm"
              aria-label="Toggle satellite view"
              aria-pressed={mapTypeId === 'hybrid'}
            >
              <Layers className="w-4 h-4" />
            </AtlasButton>
            <AtlasButton
              variant="secondary"
              onClick={() => setModal('whattwo')}
              className="min-h-[44px] px-2.5 shadow-atlas-sm"
            >
              X-Lab
            </AtlasButton>
          </div>
        </div>

        {/* Search & Self-Heal Bar (16px font on mobile prevents iOS Safari auto-zoom) */}
        <div className="pointer-events-auto flex-1 max-w-xl mx-auto w-full space-y-2">
          <form
            onSubmit={handleSearch}
            className="flex items-center gap-2 bg-paper rounded-xl shadow-atlas-sm border border-hairline px-3 py-1 focus-within:ring-2 focus-within:ring-ink"
          >
            <label htmlFor="wx-search" className="sr-only">
              Search 2, 3, 5, or 6 words, Plus Code, or coordinates
            </label>
            <Search className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
            <input
              id="wx-search"
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Words, Plus Code, or lat, lng"
              className="w-full min-h-[38px] bg-transparent text-base sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSearchNotice(null);
                  searchInputRef.current?.focus();
                }}
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-linen"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <AtlasButton type="submit" variant="primary" className="min-h-[34px] px-3 rounded-lg shrink-0">
              Go
            </AtlasButton>
          </form>

          {/* Search Notice / Offline Self-Healing Popover */}
          {searchNotice && (
            <div
              role={searchNotice.type === 'error' ? 'alert' : 'status'}
              className="animate-atlas-enter rounded-xl bg-paper shadow-atlas border border-hairline p-3.5 text-xs space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  {searchNotice.type === 'healed' ? (
                    <Sparkles className="w-4 h-4 text-pine shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold text-ink">{searchNotice.title}</div>
                    <div className="text-ink-muted mt-0.5 text-pretty">{searchNotice.subtitle}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchNotice(null)}
                  className="p-1 rounded-lg text-ink-muted hover:text-ink hover:bg-linen"
                  aria-label="Dismiss notice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {searchNotice.type === 'info' && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <AtlasButton
                    variant="linen"
                    onClick={() => {
                      const ex = 'lumber.?.inlay.mammal.farmland';
                      setQuery(ex);
                      runDecodeQuery(ex);
                    }}
                    className="px-2.5 py-1.5 font-mono"
                  >
                    Try heal: lumber.?.inlay.mammal.farmland
                  </AtlasButton>
                </div>
              )}

              {searchNotice.swaps?.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    jumpTo(searchNotice.swaps[0].result.lat, searchNotice.swaps[0].result.lng, 'Repaired Swap', 18, 'w5')
                  }
                  className="w-full text-left p-2.5 rounded-xl bg-pine-tint border border-[#a7f3d0] hover:opacity-95 flex items-center justify-between gap-2"
                >
                  <span className="font-mono font-bold text-pine">{searchNotice.swaps[0].result.words}</span>
                  <span className="text-pine font-semibold shrink-0">Jump →</span>
                </button>
              )}

              {searchNotice.candidates?.length > 0 && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {searchNotice.candidates.slice(0, 5).map((cand, idx) => (
                    <button
                      key={cand.position}
                      type="button"
                      onClick={() =>
                        jumpTo(cand.result.lat, cand.result.lng, `Repaired "${cand.suggestedWord}"`, 18, 'w5')
                      }
                      className="w-full text-left p-2.5 rounded-xl bg-linen hover:bg-[#e7e2d8] border border-hairline flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-ink truncate">
                          <span className="text-ink-muted mr-1.5 tabular-mono">#{idx + 1}</span>
                          {cand.result.words}
                        </div>
                        <div className="text-xs text-ink-muted">
                          Replace "{cand.inputWord}" → <strong className="text-ink">{cand.suggestedWord}</strong>
                          {cand.phoneticMatch ? ' · phonetic match' : ''}
                        </div>
                      </div>
                      <span className="text-cobalt font-semibold shrink-0">Pin →</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop Right Tool Cluster */}
        <div className="pointer-events-auto hidden sm:flex items-center gap-2 shrink-0">
          <AtlasButton
            variant="secondary"
            onClick={handleShuffle}
            className="min-h-[40px] px-3 shadow-atlas-sm"
            title="Shuffle to a landmark (S)"
          >
            <Shuffle key={shuffleSpinKey} className={`w-3.5 h-3.5 ${shuffleSpinKey > 0 ? 'animate-spin-once' : ''}`} />
            Shuffle
          </AtlasButton>
          <AtlasButton
            variant="secondary"
            onClick={() => setModal('hall')}
            className="min-h-[40px] px-3 shadow-atlas-sm text-ochre"
            title="Hall of Funny Spots & Saved Pins"
          >
            <Trophy className="w-3.5 h-3.5" />
            Hall
          </AtlasButton>
          <AtlasButton
            variant="pine"
            onClick={() => setModal('heal')}
            className="min-h-[40px] px-3 shadow-atlas-sm"
            title="Open Self-Healing Lab (H)"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Heal Lab
          </AtlasButton>
          <AtlasButton
            variant="secondary"
            onClick={() => setModal('whattwo')}
            className="min-h-[40px] px-3 shadow-atlas-sm"
            title="Open WhatXWords 2..6 Lab (X)"
          >
            <Calculator className="w-3.5 h-3.5" />
            X-Lab
          </AtlasButton>
        </div>
      </header>

      {/* Desktop-Only Right Map Rail */}
      <div className="no-print hidden sm:flex fixed right-4 bottom-6 z-20 flex-col gap-2">
        <AtlasButton
          variant="icon"
          active={showCommunityPins}
          onClick={() => setShowCommunityPins((v) => !v)}
          className="shadow-atlas-sm"
          aria-label="Toggle community funny pins on map"
          aria-pressed={showCommunityPins}
          title={showCommunityPins ? 'Hide community pins' : 'Show Hall of Funny Spots on map'}
        >
          <Trophy className="w-4 h-4" />
        </AtlasButton>
        <AtlasButton
          variant="icon"
          onClick={handleLocateMe}
          className="shadow-atlas-sm"
          aria-label="Find my location"
          title="Find my location"
        >
          <LocateFixed className="w-4 h-4" />
        </AtlasButton>
        <AtlasButton
          variant="icon"
          active={mapTypeId === 'hybrid'}
          onClick={() => setMapTypeId((m) => (m === 'roadmap' ? 'hybrid' : 'roadmap'))}
          className="shadow-atlas-sm"
          aria-label="Toggle satellite view"
          aria-pressed={mapTypeId === 'hybrid'}
          title="Toggle Satellite"
        >
          <Layers className="w-4 h-4" />
        </AtlasButton>
      </div>

      {/* Bottom-Left Floating WhatXWords Field Card */}
      <main className="atlas-panel-contain fixed left-3 right-3 sm:right-auto sm:left-4 bottom-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-5 sm:pb-0 z-20 sm:w-[452px]">
        <div className="rounded-2xl bg-paper shadow-atlas border border-hairline p-4 space-y-3">
          {/* Card Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-ink truncate">{placeLabel}</div>
              <div className="text-xs font-mono tabular-mono text-ink-muted">
                {pin5.plus} · {pin5.lat.toFixed(6)}, {pin5.lng.toFixed(6)}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {(profile === 'w6f' || profile === 'w3f') && (
                <button
                  type="button"
                  onClick={() => setModal('hall')}
                  title="Open Hall of Funny Spots"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-ochre-tint border border-[#fed7aa] text-ochre text-xs font-semibold hover:opacity-90 transition-opacity"
                >
                  <Laugh className="w-3.5 h-3.5" aria-hidden="true" /> Comedy
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowRoles((v) => !v)}
                aria-pressed={showRoles}
                title="Toggle word slot roles (R)"
                className={`no-print p-1.5 rounded-lg border text-xs transition-colors ${
                  showRoles
                    ? 'bg-ink text-paper border-ink'
                    : 'bg-linen text-ink-muted border-hairline hover:text-ink'
                }`}
                aria-label={showRoles ? 'Hide word slot roles' : 'Show word slot roles'}
              >
                <Tag className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 5-Mode X Switcher Strip */}
          <div
            role="tablist"
            aria-label="Address length and mode"
            className="no-print flex sm:grid sm:grid-cols-5 gap-1 rounded-xl bg-linen p-1 text-xs font-semibold overflow-x-auto no-scrollbar"
          >
            {MODE_KEYS.map((key, idx) => {
              const info = MODE_META[key];
              const active = profile === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleProfileSwitch(key)}
                  title={`${info.short} (${idx + 1})`}
                  className={`whitespace-nowrap shrink-0 px-2.5 sm:px-1.5 py-2 rounded-lg transition-colors text-center ${
                    active
                      ? 'bg-paper text-ink shadow-xs border border-hairline'
                      : 'text-[#334155] hover:text-ink hover:bg-paper/60 border border-transparent'
                  }`}
                >
                  {info.short}
                </button>
              );
            })}
          </div>

          {/* Tappable X-Word Well (min-h prevents layout jump when switching 2/3/5/6-word modes) */}
          <button
            type="button"
            onClick={() => handleCopy(activePin.words, `${activePin.tokens.length} words`, true)}
            className={`w-full min-h-[96px] flex flex-col justify-between text-left p-3.5 rounded-xl bg-linen hover:bg-[#eae5dc] border transition-colors group ${
              justCopied ? 'border-pine ring-1 ring-pine/30' : 'border-hairline'
            }`}
            title="Click to copy words (C)"
          >
            <div className="flex flex-wrap items-baseline gap-x-1 gap-y-1.5 font-mono text-[clamp(1.02rem,3.6vw,1.18rem)] font-bold text-ink leading-snug">
              {activePin.tokens.map((tok, i) => (
                <span key={i} className="inline-flex flex-col items-start">
                  <span className="inline-flex items-baseline">
                    <span
                      className={
                        profile === 'w5' && i === 4
                          ? 'text-pine'
                          : profile === 'w6f' && (i === 2 || i === 5)
                          ? 'text-ochre'
                          : profile === 'w3f' && i === 2
                          ? 'text-ochre'
                          : ''
                      }
                    >
                      {tok}
                    </span>
                    {i < activePin.tokens.length - 1 && (
                      <span className="text-ink-muted font-normal ml-0.5" aria-hidden="true">
                        .
                      </span>
                    )}
                  </span>
                  {showRoles && meta.roles[i] && (
                    <span className="font-sans text-xs font-medium text-ink-muted leading-none mt-1">
                      {meta.roles[i]}
                    </span>
                  )}
                </span>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <span className={`truncate font-medium ${justCopied ? 'text-pine' : meta.textClass}`}>
                {justCopied ? (
                  'Copied words to clipboard'
                ) : (
                  <>
                    <span className="sm:hidden">{meta.shortBadge}</span>
                    <span className="hidden sm:inline">{meta.badge}</span>
                  </>
                )}
              </span>
              {justCopied ? (
                <Check className="w-4 h-4 text-pine shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-ink-muted group-hover:text-ink shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {/* Primary Actions */}
          <div className="no-print flex items-center gap-2">
            <AtlasButton
              variant="primary"
              onClick={() => handleCopy(shareUrl, 'rich preview link')}
              className="flex-1 min-h-[44px] px-3.5"
              title="Copy rich social preview link (L)"
            >
              <Link2 className="w-4 h-4" />
              Copy link
            </AtlasButton>
            <AtlasButton
              variant="pine-soft"
              onClick={() => setModal('heal')}
              className="min-h-[44px] px-3.5"
              title="Test Reed-Solomon self-healing (H)"
            >
              <ShieldCheck className="w-4 h-4" />
              Heal
            </AtlasButton>
            <AtlasButton
              variant="icon-linen"
              onClick={() => setModal('qr')}
              aria-label="Share PNG card or QR code"
              title="Share PNG Card & QR (Q)"
            >
              <Share2 className="w-4 h-4" />
            </AtlasButton>
            <AtlasButton
              variant="icon-linen"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Hide more actions' : 'Show more actions'}
              aria-expanded={menuOpen}
              title="More options"
            >
              {menuOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </AtlasButton>
          </div>

          {/* Expandable Details & Keyboard Hints */}
          {menuOpen && (
            <div className="no-print pt-2.5 border-t border-hairline space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <AtlasButton
                  variant="linen"
                  onClick={() => setModal('hall')}
                  className="min-h-[40px] px-3 justify-start font-semibold text-ochre"
                >
                  <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Hall of Funny Spots
                </AtlasButton>
                <AtlasButton
                  variant="linen"
                  onClick={() => setModal('finder')}
                  className="min-h-[40px] px-3 justify-start font-semibold text-ochre"
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Phrase Finder
                </AtlasButton>
                <AtlasButton
                  variant="linen"
                  onClick={() => setModal('docs')}
                  className="min-h-[40px] px-3 justify-start font-semibold text-cobalt"
                >
                  <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  API Docs &amp; Spec
                </AtlasButton>
                <AtlasButton
                  variant="linen"
                  active={showCommunityPins}
                  onClick={() => setShowCommunityPins((v) => !v)}
                  className="min-h-[40px] px-3 justify-start font-medium"
                >
                  {showCommunityPins ? 'Hide Hall Pins' : 'Show Hall Pins'}
                </AtlasButton>
                <AtlasButton
                  variant="linen"
                  onClick={() => handleCopy(`${pin5.lat.toFixed(7)}, ${pin5.lng.toFixed(7)}`, 'GPS coordinates')}
                  className="min-h-[40px] px-3 justify-start font-medium"
                >
                  Copy GPS coords
                </AtlasButton>
                <AtlasButton
                  variant="linen"
                  onClick={() => handleCopy(pin5.plus, 'Plus Code')}
                  className="min-h-[40px] px-3 justify-start font-medium"
                >
                  Copy Plus Code
                </AtlasButton>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${pin5.lat},${pin5.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-linen border border-hairline hover:bg-[#e7e2d8] text-ink font-medium inline-flex items-center justify-between"
                >
                  Directions <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
                </a>
                <AtlasButton
                  variant="linen"
                  onClick={() => setModal('whattwo')}
                  className="min-h-[40px] px-3 justify-start font-medium"
                >
                  X = 2..6 Lab
                </AtlasButton>
                <a
                  href="/offline.html"
                  target="_blank"
                  rel="noreferrer"
                  className="col-span-2 min-h-[40px] px-3 py-2 rounded-xl bg-linen border border-hairline hover:bg-[#e7e2d8] text-cobalt font-semibold inline-flex items-center justify-between"
                >
                  Single-file offline converter <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="hidden sm:flex items-center justify-between text-xs text-ink-muted pt-1">
                <span>
                  Shortcuts: <kbd className="font-mono text-ink">/</kbd> search ·{' '}
                  <kbd className="font-mono text-ink">1–5</kbd> modes · <kbd className="font-mono text-ink">C</kbd>{' '}
                  copy · <kbd className="font-mono text-ink">R</kbd> roles · <kbd className="font-mono text-ink">S</kbd>{' '}
                  shuffle
                </span>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Toast Confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print animate-atlas-enter fixed top-20 sm:top-auto sm:bottom-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-ink text-paper text-xs font-semibold shadow-atlas inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Check className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
          {toast}
        </div>
      )}

      {/* Lazy-Loaded Modals */}
      <Suspense fallback={null}>
        {modal === 'heal' && (
          <HealModal
            pin={pin5}
            onClose={() => setModal(null)}
            onJumpToPin={(res) => jumpTo(res.lat, res.lng, 'Healed WhatXWords Pin', 18, 'w5')}
          />
        )}
        {modal === 'whattwo' && <WhatTwoModal pin={pin5} onClose={() => setModal(null)} />}
        {modal === 'qr' && (
          <QrModal
            pin={{ ...pin5, label: placeLabel }}
            activePin={activePin}
            profile={profile}
            badgeText={meta.badge}
            shareUrl={shareUrl}
            onClose={() => setModal(null)}
          />
        )}
        {modal === 'hall' && (
          <HallOfFameModal
            pin={{ ...pin5, label: placeLabel, w6f: pin6f, w3f: pin3f }}
            activePin={activePin}
            profile={profile}
            codec={codec}
            onOpenPhraseFinder={() => setModal('finder')}
            onJump={(lat, lng, label, nextProf) =>
              jumpTo(lat, lng, label || 'Community Funny Spot', MODE_META[nextProf]?.coarse ? 11 : 18, nextProf)
            }
            onClose={() => setModal(null)}
          />
        )}
        {modal === 'finder' && (
          <PhraseFinderModal
            initialProfile={profile}
            initialTokens={activePin.tokens}
            onJump={(lat, lng, label, nextProf) =>
              jumpTo(lat, lng, label, MODE_META[nextProf]?.coarse ? 11 : 18, nextProf)
            }
            onClose={() => setModal(null)}
          />
        )}
        {modal === 'docs' && (
          <ApiDocsModal
            pin={{ ...pin5, label: placeLabel }}
            activePin={activePin}
            onClose={() => setModal(null)}
          />
        )}
      </Suspense>
    </div>
  );
}
