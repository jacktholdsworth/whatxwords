const PALETTE = {
  paper: '#fbfaf7',
  paperSubtle: '#f2efe9',
  paperBorder: '#d8d2c6',
  ink: '#14191f',
  inkMuted: '#475569',
  pine: '#065f46',
  pineTint: '#ecfdf5',
  ochre: '#9a3412',
  ochreTint: '#fff7ed',
  cobalt: '#1e40af',
  cobaltTint: '#eff6ff',
};

function getAccent(profile) {
  if (profile === 'w6f' || profile === 'w3f') {
    return { fg: PALETTE.ochre, bg: PALETTE.ochreTint, tag: profile === 'w6f' ? '6-Word Global Comedy' : '3-Word Town Roast' };
  }
  if (profile === 'w5') {
    return { fg: PALETTE.pine, bg: PALETTE.pineTint, tag: '5-Word Self-Healing' };
  }
  if (profile === 'w5s') {
    return { fg: PALETTE.cobalt, bg: PALETTE.cobaltTint, tag: '5-Word Global Scene' };
  }
  return { fg: PALETTE.inkMuted, bg: PALETTE.paperSubtle, tag: '2-Word Coarse Grid' };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTokens(ctx, tokens, maxWidth) {
  const lines = [];
  let current = [];
  let currentWidth = 0;
  const dotWidth = ctx.measureText(' . ').width;

  tokens.forEach((tok, idx) => {
    const w = ctx.measureText(tok).width;
    const sep = current.length > 0 ? dotWidth : 0;
    if (current.length > 0 && currentWidth + sep + w > maxWidth) {
      lines.push(current);
      current = [{ text: tok, index: idx }];
      currentWidth = w;
    } else {
      current.push({ text: tok, index: idx });
      currentWidth += sep + w;
    }
  });
  if (current.length) lines.push(current);
  return lines;
}

function isHighlightedToken(profile, index) {
  if (profile === 'w5' && index === 4) return true;
  if (profile === 'w6f' && (index === 2 || index === 5)) return true;
  if (profile === 'w3f' && index === 2) return true;
  return false;
}

/**
 * Render a 1200x630 Pocket Survey Atlas PNG share card onto an HTMLCanvasElement.
 */
export async function renderShareCardBlob({ profile, tokens, words, label, plusCode, lat, lng, subtitle }) {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const accent = getAccent(profile);

  // Outer warm rag-paper canvas with subtle survey frame
  ctx.fillStyle = PALETTE.paperSubtle;
  ctx.fillRect(0, 0, width, height);

  // Main card surface
  const pad = 44;
  drawRoundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 28);
  ctx.fillStyle = PALETTE.paper;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.paperBorder;
  ctx.stroke();

  // Top header row: WX badge + brand left, mode pill right
  const innerX = pad + 48;
  const innerW = width - (pad + 48) * 2;
  const headerY = pad + 48;

  drawRoundedRect(ctx, innerX, headerY, 44, 44, 11);
  ctx.fillStyle = PALETTE.ink;
  ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.font = '700 18px "Space Grotesk", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('WX', innerX + 8, headerY + 23);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 28px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('whatxwords', innerX + 58, headerY + 23);

  // Mode pill on right
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  const tagWidth = ctx.measureText(accent.tag).width + 34;
  const pillX = innerX + innerW - tagWidth;
  drawRoundedRect(ctx, pillX, headerY + 4, tagWidth, 36, 18);
  ctx.fillStyle = accent.bg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PALETTE.paperBorder;
  ctx.stroke();
  ctx.fillStyle = accent.fg;
  ctx.fillText(accent.tag, pillX + 17, headerY + 23);

  // Place label & coords
  const metaY = headerY + 86;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 30px "Space Grotesk", system-ui, sans-serif';
  const safeLabel = (label || 'Pinned Survey Point').slice(0, 52);
  ctx.fillText(safeLabel, innerX, metaY);

  ctx.fillStyle = PALETTE.inkMuted;
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${plusCode}  ·  ${lat.toFixed(5)}, ${lng.toFixed(5)}`, innerX, metaY + 34);

  // Recessed Word Well
  const wellY = metaY + 66;
  const wellH = 224;
  drawRoundedRect(ctx, innerX, wellY, innerW, wellH, 20);
  ctx.fillStyle = PALETTE.paperSubtle;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PALETTE.paperBorder;
  ctx.stroke();

  // Render words inside Word Well with auto-fit font size
  const tokenList = tokens?.length ? tokens : String(words || '').split('.');
  let fontSize = tokenList.length <= 3 ? 54 : 44;
  ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
  let lines = wrapTokens(ctx, tokenList, innerW - 64);
  while (lines.length > 2 && fontSize > 30) {
    fontSize -= 4;
    ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    lines = wrapTokens(ctx, tokenList, innerW - 64);
  }

  const lineHeight = fontSize * 1.38;
  const blockH = lines.length * lineHeight;
  let cursorY = wellY + (wellH - 36 - blockH) / 2 + fontSize * 0.55;

  lines.forEach((line, lineIdx) => {
    let cursorX = innerX + 34;
    line.forEach((item, posInLine) => {
      const highlight = isHighlightedToken(profile, item.index);
      ctx.fillStyle = highlight ? accent.fg : PALETTE.ink;
      ctx.fillText(item.text, cursorX, cursorY);
      cursorX += ctx.measureText(item.text).width;

      const isLastOverall = lineIdx === lines.length - 1 && posInLine === line.length - 1;
      if (!isLastOverall) {
        ctx.fillStyle = PALETTE.inkMuted;
        ctx.fillText(' . ', cursorX, cursorY);
        cursorX += ctx.measureText(' . ').width;
      }
    });
    cursorY += lineHeight;
  });

  // Subtitle inside Word Well bottom
  ctx.fillStyle = accent.fg;
  ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText((subtitle || 'Deterministic offline location address').slice(0, 72), innerX + 34, wellY + wellH - 26);

  // Footer
  const footerY = height - pad - 30;
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('https://whatxwords.cloud.run', innerX, footerY);

  ctx.textAlign = 'right';
  ctx.font = '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Open-spec WGS84 Plus Code grid', innerX + innerW, footerY);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export PNG blob'));
    }, 'image/png');
  });
}

export async function downloadShareCard(payload) {
  const blob = await renderShareCardBlob(payload);
  const url = URL.createObjectURL(blob);
  const slug = String(payload.words || 'spot')
    .split('.')
    .slice(0, 2)
    .join('-')
    .replace(/[^a-z0-9-]/gi, '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `whatxwords-${slug || 'card'}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return blob;
}

export async function nativeShareCard(payload, shareUrl) {
  const blob = await renderShareCardBlob(payload);
  const file = new File([blob], 'whatxwords-card.png', { type: 'image/png' });
  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: `WhatXWords: ${payload.words}`,
      text: `${payload.words} — ${payload.label || 'Check this spot on WhatXWords'}`,
      url: shareUrl,
      files: [file],
    });
    return 'shared';
  }
  await downloadShareCard(payload);
  return 'downloaded';
}
