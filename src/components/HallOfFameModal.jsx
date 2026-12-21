import React, { useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  ThumbsUp,
  Bookmark,
  MapPin,
  Trash2,
  LogIn,
  LogOut,
  Plus,
  ExternalLink,
  AlertCircle,
  Check,
  Link2,
  Compass,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  updateDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
} from 'firebase/firestore';
import AtlasDialog from './ui/AtlasDialog.jsx';
import AtlasButton from './ui/AtlasButton.jsx';
import StatusBanner from './ui/StatusBanner.jsx';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
  getStandaloneAuthUrl,
  getPublicAuthorName,
} from '../firebase.js';

const SHOWCASE_SPOTS = [
  {
    id: 'showcase-london',
    label: 'Tower Bridge · London',
    profile: 'w6f',
    lat: 51.505476,
    lng: -0.075405,
    plusCode: '9C3XGW4F+5RX',
    authorName: 'Curated Atlas',
  },
  {
    id: 'showcase-nyc',
    label: 'Statue of Liberty · NYC',
    profile: 'w6f',
    lat: 40.689247,
    lng: -74.044502,
    plusCode: '87G7MXQ4+M5X',
    authorName: 'Curated Atlas',
  },
  {
    id: 'showcase-tokyo',
    label: 'Shibuya Crossing · Tokyo',
    profile: 'w3f',
    lat: 35.659482,
    lng: 139.70056,
    plusCode: '8Q7XMP52+Q6V',
    authorName: 'Curated Atlas',
  },
  {
    id: 'showcase-sydney',
    label: 'Sydney Opera House · AU',
    profile: 'w3f',
    lat: -33.856784,
    lng: 151.215297,
    plusCode: '4RRH46V8+74M',
    authorName: 'Curated Atlas',
  },
];

export default function HallOfFameModal({
  pin,
  activePin,
  profile,
  codec,
  onJump,
  onOpenPhraseFinder,
  onClose,
}) {
  const [user, setUser] = useState(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [tab, setTab] = useState('community');
  const [modeFilter, setModeFilter] = useState('all');
  const [spots, setSpots] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [customLabel, setCustomLabel] = useState(() => (pin.label || '').slice(0, 80));
  const [submitProfile, setSubmitProfile] = useState(() => (profile === 'w3f' ? 'w3f' : 'w6f'));
  const [busy, setBusy] = useState('');
  const [copiedSpotId, setCopiedSpotId] = useState('');
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [needsBrowserLink, setNeedsBrowserLink] = useState(
    () => typeof window !== 'undefined' && window.self !== window.top
  );

  useEffect(() => {
    setCustomLabel((pin.label || '').slice(0, 80));
  }, [pin.label]);

  useEffect(() => {
    let unsubSpots = null;
    let unsubBookmarks = null;

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      unsubSpots?.();
      unsubSpots = null;
      unsubBookmarks?.();
      unsubBookmarks = null;

      if (!nextUser) {
        setSpots([]);
        setBookmarks([]);
        return;
      }

      const spotsQuery = query(
        collection(db, 'funnySpots'),
        orderBy('upvoteCount', 'desc'),
        limit(50)
      );
      unsubSpots = onSnapshot(
        spotsQuery,
        (snap) => {
          setSpots(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => {
          setErrorMsg('Unable to load community spots right now.');
          try {
            handleFirestoreError(err, OperationType.LIST, 'funnySpots');
          } catch {
            // logged as structured FirestoreErrorInfo
          }
        }
      );

      const bookmarksQuery = query(
        collection(db, 'bookmarks'),
        where('ownerId', '==', nextUser.uid),
        limit(50)
      );
      unsubBookmarks = onSnapshot(
        bookmarksQuery,
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          rows.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
          setBookmarks(rows);
        },
        (err) => {
          setErrorMsg('Unable to load saved spots right now.');
          try {
            handleFirestoreError(err, OperationType.LIST, 'bookmarks');
          } catch {
            // logged as structured FirestoreErrorInfo
          }
        }
      );
    });

    return () => {
      unsubAuth();
      unsubSpots?.();
      unsubBookmarks?.();
    };
  }, []);

  const curatedWithWords = useMemo(
    () =>
      SHOWCASE_SPOTS.map((s) => {
        const res =
          s.profile === 'w3f'
            ? codec.encodeFunnyThree(s.lat, s.lng)
            : codec.encodeFunnySix(s.lat, s.lng);
        return { ...s, words: res.words };
      }),
    [codec]
  );

  const currentComedyWords = useMemo(() => {
    const res = submitProfile === 'w3f' ? pin.w3f : pin.w6f;
    return res.words;
  }, [pin, submitProfile]);

  const visibleSpots = useMemo(() => {
    if (modeFilter === 'all') return spots;
    return spots.filter((s) => s.profile === modeFilter);
  }, [spots, modeFilter]);

  async function ensureSignedIn() {
    if (auth.currentUser) return auth.currentUser;
    setErrorMsg('');
    setBusy('auth');
    try {
      const signedInUser = await signInWithGoogle();
      return signedInUser;
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setNeedsBrowserLink(true);
        setErrorMsg('Popup sign-in was blocked or dismissed. Open in a full browser tab to sign in.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
      }
      return null;
    } finally {
      setBusy('');
    }
  }

  async function handleSubmitFunnySpot(e) {
    e.preventDefault();
    setNotice('');
    setErrorMsg('');
    const currentUser = await ensureSignedIn();
    if (!currentUser) return;

    const cleanLabel = customLabel.trim().slice(0, 80);
    // Deterministic doc ID deduplicates identical (profile + Plus Code) submissions
    const spotId = `${submitProfile}_${pin.plus.replace('+', '_')}`;
    const spotRef = doc(db, 'funnySpots', spotId);

    setBusy('submit');
    try {
      const existing = await getDoc(spotRef);
      if (existing.exists()) {
        const prev = existing.data();
        setNotice(
          prev.ownerId === currentUser.uid
            ? `You already submitted ${currentComedyWords} — it's live on the board below.`
            : `${currentComedyWords} is already on the board! Upvote the existing entry below.`
        );
        setTimeout(() => setNotice(''), 3500);
        return;
      }

      await setDoc(spotRef, {
        ownerId: currentUser.uid,
        authorName: getPublicAuthorName(currentUser),
        profile: submitProfile,
        words: currentComedyWords,
        label: cleanLabel || 'Pinned Survey Spot',
        lat: Number(pin.lat.toFixed(7)),
        lng: Number(pin.lng.toFixed(7)),
        plusCode: pin.plus,
        upvotedBy: [],
        upvoteCount: 0,
        createdAt: serverTimestamp(),
      });
      setNotice(`Submitted ${currentComedyWords} to the Hall of Funny Spots.`);
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setErrorMsg('Could not submit spot. Please verify sign-in and try again.');
      try {
        handleFirestoreError(err, OperationType.CREATE, `funnySpots/${spotId}`);
      } catch {
        // logged
      }
    } finally {
      setBusy('');
    }
  }

  async function handleShareSpot(spot) {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://whatxwords.cloud.run';
    const url = `${origin}/?w=${encodeURIComponent(spot.words)}${
      spot.label ? `&label=${encodeURIComponent(spot.label)}` : ''
    }`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSpotId(spot.id);
      setTimeout(() => setCopiedSpotId(''), 1800);
    } catch {
      setErrorMsg('Copy blocked by browser.');
    }
  }

  async function handleToggleUpvote(spot) {
    setErrorMsg('');
    const currentUser = await ensureSignedIn();
    if (!currentUser) return;
    if (spot.ownerId === currentUser.uid) {
      setNotice('You cannot upvote your own submission — share it so others can vote.');
      setTimeout(() => setNotice(''), 2500);
      return;
    }

    const already = Array.isArray(spot.upvotedBy) && spot.upvotedBy.includes(currentUser.uid);
    const nextCount = already ? Math.max(0, (spot.upvoteCount || 0) - 1) : (spot.upvoteCount || 0) + 1;
    setBusy(`vote-${spot.id}`);
    try {
      await updateDoc(doc(db, 'funnySpots', spot.id), {
        upvotedBy: already ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid),
        upvoteCount: nextCount,
      });
    } catch (err) {
      setErrorMsg('Could not update vote.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, `funnySpots/${spot.id}`);
      } catch {
        // logged
      }
    } finally {
      setBusy('');
    }
  }

  async function handleDeleteSpot(spotId) {
    setErrorMsg('');
    setBusy(`del-${spotId}`);
    try {
      await deleteDoc(doc(db, 'funnySpots', spotId));
    } catch (err) {
      setErrorMsg('Could not delete submission.');
      try {
        handleFirestoreError(err, OperationType.DELETE, `funnySpots/${spotId}`);
      } catch {
        // logged
      }
    } finally {
      setBusy('');
    }
  }

  async function handleSaveBookmark() {
    setNotice('');
    setErrorMsg('');
    const currentUser = await ensureSignedIn();
    if (!currentUser) return;

    setBusy('bookmark');
    try {
      await addDoc(collection(db, 'bookmarks'), {
        ownerId: currentUser.uid,
        profile,
        words: activePin.words,
        label: (customLabel.trim() || pin.label || 'Saved Spot').slice(0, 80),
        lat: Number(pin.lat.toFixed(7)),
        lng: Number(pin.lng.toFixed(7)),
        plusCode: pin.plus,
        createdAt: serverTimestamp(),
      });
      setNotice(`Saved ${activePin.words} to your personal bookmarks.`);
      setTimeout(() => setNotice(''), 2500);
    } catch (err) {
      setErrorMsg('Could not save bookmark.');
      try {
        handleFirestoreError(err, OperationType.CREATE, 'bookmarks');
      } catch {
        // logged
      }
    } finally {
      setBusy('');
    }
  }

  async function handleDeleteBookmark(id) {
    setErrorMsg('');
    setBusy(`del-bm-${id}`);
    try {
      await deleteDoc(doc(db, 'bookmarks', id));
    } catch (err) {
      setErrorMsg('Could not remove bookmark.');
      try {
        handleFirestoreError(err, OperationType.DELETE, `bookmarks/${id}`);
      } catch {
        // logged
      }
    } finally {
      setBusy('');
    }
  }

  return (
    <AtlasDialog
      onClose={onClose}
      icon={Trophy}
      iconClassName="text-ochre"
      titleId="hall-of-fame-title"
      title="Hall of Funny Spots"
      subtitle="Submit verified real-world comedy addresses, upvote community finds, and keep private bookmarks."
      maxWidth="max-w-2xl"
    >
      {/* Account status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-linen border border-hairline rounded-xl px-3.5 py-2.5 text-xs">
        {user ? (
          <>
            <div className="min-w-0">
              <span className="text-ink-muted">Signed in as </span>
              <span className="font-semibold text-ink">{getPublicAuthorName(user)}</span>
            </div>
            <div className="flex items-center gap-2">
              {onOpenPhraseFinder && (
                <AtlasButton
                  variant="secondary"
                  onClick={onOpenPhraseFinder}
                  className="min-h-[36px] px-3 text-xs text-ochre"
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  Find a Phrase
                </AtlasButton>
              )}
              <AtlasButton
                variant="secondary"
                onClick={() => signOutUser()}
                className="min-h-[36px] px-3 text-xs"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign out
              </AtlasButton>
            </div>
          </>
        ) : (
          <>
            <div className="text-ink-muted text-pretty">
              Sign in with Google to browse the live community board, submit spots, upvote, and sync bookmarks.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AtlasButton
                variant="primary"
                onClick={ensureSignedIn}
                disabled={busy === 'auth' || !authReady}
                className="min-h-[38px] px-3.5 text-xs"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                {busy === 'auth' ? 'Signing in…' : 'Sign in with Google'}
              </AtlasButton>
              {onOpenPhraseFinder && (
                <AtlasButton
                  variant="secondary"
                  onClick={onOpenPhraseFinder}
                  className="min-h-[38px] px-3 text-xs text-ochre"
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  Find a Phrase
                </AtlasButton>
              )}
              {needsBrowserLink && (
                <a
                  href={getStandaloneAuthUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-xl bg-paper border border-hairline font-semibold text-ink hover:bg-linen whitespace-nowrap"
                >
                  Open in Browser to Sign In <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </>
        )}
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Hall of Funny Spots sections"
        className="grid grid-cols-2 gap-1.5 bg-linen p-1 rounded-xl border border-hairline"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'community'}
          onClick={() => setTab('community')}
          className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
            tab === 'community' ? 'bg-paper text-ink shadow-sm border border-hairline' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
          Community Board {user ? `(${spots.length})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'bookmarks'}
          onClick={() => setTab('bookmarks')}
          className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
            tab === 'bookmarks' ? 'bg-paper text-ink shadow-sm border border-hairline' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
          My Saved Spots {user ? `(${bookmarks.length})` : ''}
        </button>
      </div>

      {notice && (
        <StatusBanner tone="pine" icon={Check}>
          {notice}
        </StatusBanner>
      )}
      {errorMsg && (
        <StatusBanner tone="crimson" icon={AlertCircle} role="alert">
          {errorMsg}
        </StatusBanner>
      )}

      {tab === 'community' ? (
        <div className="space-y-4">
          {/* Submit current pin */}
          <form
            onSubmit={handleSubmitFunnySpot}
            className="bg-ochre-tint border border-hairline rounded-xl p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-ochre">Submit Current Pin (Deduplicated by Grid Cell)</div>
              <div className="flex items-center gap-1 bg-paper p-0.5 rounded-lg border border-hairline">
                {['w6f', 'w3f'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSubmitProfile(m)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                      submitProfile === m ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {m === 'w6f' ? '6w Funny' : '3w Roast'}
                  </button>
                ))}
              </div>
            </div>
            <div className="font-mono text-sm font-bold text-ink break-words bg-paper border border-hairline rounded-lg px-3 py-2">
              {currentComedyWords}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                maxLength={80}
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="Place name or funny note (e.g. Tower Bridge)"
                aria-label="Place name or funny note"
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-paper border border-hairline text-base sm:text-xs font-medium text-ink placeholder:text-ink-muted"
              />
              <AtlasButton
                type="submit"
                variant="primary"
                disabled={busy === 'submit'}
                className="min-h-[42px] px-4 text-xs"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {busy === 'submit' ? 'Submitting…' : 'Submit Spot'}
              </AtlasButton>
            </div>
          </form>

          {/* Filter pills when signed in */}
          {user && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink-muted">Top Community Spots</span>
              <div className="flex items-center gap-1">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'w6f', label: '6w Funny' },
                  { id: 'w3f', label: '3w Roast' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setModeFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                      modeFilter === f.id
                        ? 'bg-ink text-paper border-ink'
                        : 'bg-paper text-ink-muted border-hairline hover:text-ink'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Community list or Curated preview */}
          {user ? (
            visibleSpots.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {visibleSpots.map((spot) => {
                  const isMine = spot.ownerId === user.uid;
                  const upvoted = Array.isArray(spot.upvotedBy) && spot.upvotedBy.includes(user.uid);
                  return (
                    <div
                      key={spot.id}
                      className="bg-linen border border-hairline rounded-xl p-3 flex items-start justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onJump(spot.lat, spot.lng, spot.label, spot.profile);
                          onClose();
                        }}
                        className="text-left min-w-0 flex-1 group"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink group-hover:text-ochre transition-colors">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-ochre" aria-hidden="true" />
                          <span className="truncate">{spot.label}</span>
                          <span className="font-mono text-xs text-ink-muted">· {spot.profile}</span>
                        </div>
                        <div className="font-mono text-sm font-bold text-ink break-words mt-1">
                          {spot.words}
                        </div>
                        <div className="text-xs text-ink-muted mt-1">
                          by {spot.authorName} · <span className="font-mono">{spot.plusCode}</span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleShareSpot(spot)}
                          aria-label={`Copy share link for ${spot.label}`}
                          title="Copy rich share link"
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-paper border border-hairline text-ink-muted hover:text-ink inline-flex items-center justify-center"
                        >
                          {copiedSpotId === spot.id ? (
                            <Check className="w-4 h-4 text-pine" aria-hidden="true" />
                          ) : (
                            <Link2 className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleUpvote(spot)}
                          disabled={busy === `vote-${spot.id}`}
                          aria-label={upvoted ? 'Remove upvote' : 'Upvote funny spot'}
                          className={`min-h-[40px] min-w-[52px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                            upvoted
                              ? 'bg-ochre text-paper border-ochre'
                              : 'bg-paper text-ink border-hairline hover:bg-ochre-tint hover:text-ochre'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="tabular-mono">{spot.upvoteCount || 0}</span>
                        </button>
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSpot(spot.id)}
                            disabled={busy === `del-${spot.id}`}
                            aria-label="Delete your submission"
                            className="min-h-[40px] min-w-[40px] rounded-xl bg-paper border border-hairline text-ink-muted hover:text-crimson inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-linen border border-hairline rounded-xl p-5 text-center space-y-1">
                <div className="text-sm font-semibold text-ink">Be the first on the board</div>
                <p className="text-xs text-ink-muted">
                  Click Submit Spot above to post this pin&apos;s verified comedy address.
                </p>
              </div>
            )
          ) : (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-ink-muted">Curated Atlas Showcase</div>
              {curatedWithWords.map((spot) => (
                <div
                  key={spot.id}
                  className="bg-linen hover:bg-paper border border-hairline rounded-xl p-3 flex items-center justify-between gap-2 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onJump(spot.lat, spot.lng, spot.label, spot.profile);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-ochre shrink-0" aria-hidden="true" />
                        <span className="truncate">{spot.label}</span>
                      </span>
                      <span className="font-mono text-ink-muted shrink-0">{spot.profile}</span>
                    </div>
                    <div className="font-mono text-sm font-bold text-ink mt-1 break-words">{spot.words}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareSpot(spot)}
                    aria-label={`Copy share link for ${spot.label}`}
                    title="Copy rich share link"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-paper border border-hairline text-ink-muted hover:text-ink inline-flex items-center justify-center shrink-0"
                  >
                    {copiedSpotId === spot.id ? (
                      <Check className="w-4 h-4 text-pine" aria-hidden="true" />
                    ) : (
                      <Link2 className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-linen border border-hairline rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink-muted">Current Active Pin ({profile})</div>
              <div className="font-mono text-sm font-bold text-ink truncate mt-0.5">{activePin.words}</div>
            </div>
            <AtlasButton
              variant="primary"
              onClick={handleSaveBookmark}
              disabled={busy === 'bookmark'}
              className="min-h-[42px] px-4 text-xs"
            >
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              {busy === 'bookmark' ? 'Saving…' : 'Save Current Pin'}
            </AtlasButton>
          </div>

          {user ? (
            bookmarks.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="bg-linen border border-hairline rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onJump(bm.lat, bm.lng, bm.label, bm.profile);
                        onClose();
                      }}
                      className="text-left min-w-0 flex-1 group"
                    >
                      <div className="text-xs font-semibold text-ink group-hover:text-cobalt truncate">
                        {bm.label} <span className="font-mono text-ink-muted">· {bm.profile}</span>
                      </div>
                      <div className="font-mono text-sm font-bold text-ink break-words mt-0.5">{bm.words}</div>
                      <div className="font-mono text-xs text-ink-muted mt-0.5">{bm.plusCode}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBookmark(bm.id)}
                      disabled={busy === `del-bm-${bm.id}`}
                      aria-label="Delete saved bookmark"
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-paper border border-hairline text-ink-muted hover:text-crimson inline-flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-linen border border-hairline rounded-xl p-5 text-center space-y-1">
                <div className="text-sm font-semibold text-ink">No saved spots yet</div>
                <p className="text-xs text-ink-muted">
                  Click Save Current Pin above to keep private bookmarks tied to your account.
                </p>
              </div>
            )
          ) : (
            <div className="bg-linen border border-hairline rounded-xl p-5 text-center space-y-1">
              <div className="text-sm font-semibold text-ink">Sign in to sync personal spots</div>
              <p className="text-xs text-ink-muted">
                Your saved pins are private to your Google account.
              </p>
            </div>
          )}
        </div>
      )}
    </AtlasDialog>
  );
}
