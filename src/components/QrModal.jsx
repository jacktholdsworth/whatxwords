import React, { useEffect, useState } from 'react';
import { Download, QrCode, Printer, Share2, Image as ImageIcon, Check, Link2 } from 'lucide-react';
import QRCode from 'qrcode';
import AtlasDialog from './ui/AtlasDialog.jsx';
import AtlasButton from './ui/AtlasButton.jsx';
import { downloadShareCard, nativeShareCard } from '../utils/shareCard.js';

export default function QrModal({ pin, activePin, profile, badgeText, shareUrl, onClose }) {
  const [tab, setTab] = useState('card');
  const [dataUrl, setDataUrl] = useState('');
  const [busy, setBusy] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(pin.geoUri, {
      width: 240,
      margin: 2,
      color: { dark: '#14191f', light: '#fbfaf7' },
    }).then((url) => {
      if (alive) setDataUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [pin.geoUri]);

  const cardPayload = {
    profile,
    tokens: activePin.tokens,
    words: activePin.words,
    label: pin.label,
    plusCode: pin.plus,
    lat: pin.lat,
    lng: pin.lng,
    subtitle: badgeText,
  };

  const ogPreviewSrc = `/og.svg?q=${encodeURIComponent(activePin.words)}&label=${encodeURIComponent(
    pin.label || ''
  )}`;

  async function handleDownloadCard() {
    setBusy('download');
    try {
      await downloadShareCard(cardPayload);
      setStatusMsg('Saved 1200×630 PNG card');
      setTimeout(() => setStatusMsg(''), 2000);
    } catch {
      setStatusMsg('Could not generate PNG card');
    } finally {
      setBusy('');
    }
  }

  async function handleNativeShare() {
    setBusy('share');
    try {
      const outcome = await nativeShareCard(cardPayload, shareUrl);
      setStatusMsg(outcome === 'shared' ? 'Shared card!' : 'Saved PNG card (share sheet unavailable)');
      setTimeout(() => setStatusMsg(''), 2200);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setStatusMsg('Could not open share sheet');
      }
    } finally {
      setBusy('');
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setStatusMsg('Copied rich preview link');
      setTimeout(() => setStatusMsg(''), 1800);
    } catch {
      setStatusMsg('Copy blocked by browser');
    }
  }

  return (
    <AtlasDialog
      title="Share & Portable Card"
      subtitle="Export a 1200×630 social PNG card, copy a rich preview link, or scan an offline geo: QR."
      icon={tab === 'card' ? ImageIcon : QrCode}
      iconClassName={profile === 'w6f' || profile === 'w3f' ? 'text-ochre' : 'text-ink'}
      titleId="qr-dialog-title"
      maxWidth="max-w-md"
      onClose={onClose}
    >
      <div
        role="tablist"
        aria-label="Share card formats"
        className="grid grid-cols-2 gap-1.5 bg-linen p-1 rounded-xl border border-hairline"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'card'}
          onClick={() => setTab('card')}
          className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
            tab === 'card' ? 'bg-paper text-ink shadow-sm border border-hairline' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
          Social Card PNG
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'qr'}
          onClick={() => setTab('qr')}
          className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
            tab === 'qr' ? 'bg-paper text-ink shadow-sm border border-hairline' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
          Offline QR &amp; Print
        </button>
      </div>

      {tab === 'card' ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-hairline bg-linen p-2.5 overflow-hidden">
            <img
              src={ogPreviewSrc}
              alt={`Share card preview for ${activePin.words}`}
              className="w-full aspect-[1200/630] rounded-lg border border-hairline bg-paper object-cover"
            />
          </div>

          {statusMsg && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-pine px-1">
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{statusMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <AtlasButton
              variant="primary"
              onClick={handleDownloadCard}
              disabled={Boolean(busy)}
              className="min-h-[44px]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {busy === 'download' ? 'Rendering…' : 'Save PNG'}
            </AtlasButton>
            <AtlasButton
              variant="secondary"
              onClick={handleNativeShare}
              disabled={Boolean(busy)}
              className="min-h-[44px]"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              {busy === 'share' ? 'Sharing…' : 'Share Card'}
            </AtlasButton>
          </div>

          <AtlasButton variant="linen" onClick={handleCopyLink} className="w-full min-h-[44px]">
            <Link2 className="w-4 h-4" aria-hidden="true" />
            Copy Rich Preview Link
          </AtlasButton>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl border border-hairline bg-linen p-4 flex flex-col items-center text-center space-y-3">
            {dataUrl && (
              <img
                src={dataUrl}
                alt={`RFC 5870 geo QR code for ${pin.lat.toFixed(6)}, ${pin.lng.toFixed(6)}`}
                width={192}
                height={192}
                className="w-48 h-48 rounded-xl bg-paper p-2 border border-hairline"
              />
            )}
            <div className="space-y-1 w-full">
              <div className="text-xs font-semibold text-ink-muted">WhatXWords · {activePin.version}</div>
              <div className="font-mono text-sm font-bold text-ink break-words">{activePin.words}</div>
              <div className="font-mono tabular-mono text-xs text-ink">{pin.plus}</div>
              <div className="font-mono tabular-mono text-xs text-ink-muted">
                {pin.lat.toFixed(7)}, {pin.lng.toFixed(7)}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            {dataUrl && (
              <a
                href={dataUrl}
                download={`whatxwords-qr-${pin.plus}.png`}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-ink text-paper text-xs font-semibold hover:opacity-90 whitespace-nowrap"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Save QR
              </a>
            )}
            <AtlasButton
              variant="linen"
              onClick={() => window.print()}
              className="min-h-[44px] px-3.5"
              title="Print portable field card"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              Print
            </AtlasButton>
            <AtlasButton variant="linen" onClick={onClose} className="min-h-[44px] px-4">
              Done
            </AtlasButton>
          </div>
        </div>
      )}
    </AtlasDialog>
  );
}
