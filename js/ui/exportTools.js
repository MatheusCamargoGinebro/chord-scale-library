/**
 * Export & Sharing Utilities
 * - High-DPI PNG Export from any SVG diagram/fretboard (Promise-based, safe cleanup & truncation)
 * - XSS-safe, CSP-compliant Vector PDF Print Export (popup + hidden iframe fallback)
 * - Prototype-safe URL Hash State Sharing with Clipboard copy
 */

import { escapeHtml, sanitizeFilename } from '../core/sanitize.js';

const FORBIDDEN_HASH_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const ExportTools = {
  /**
   * Renders an SVG element onto a high-DPI Canvas with header branding and downloads a PNG.
   * Returns a Promise<boolean> resolving only after the image renders and download triggers.
   */
  exportSvgAsPng(svgEl, filename = 'chord-scale-library.png', title = 'Chord & Scale Library') {
    if (!svgEl) return Promise.resolve(false);

    return new Promise((resolve) => {
      let url = null;
      try {
        const clone = svgEl.cloneNode(true);
        const vb = svgEl.viewBox?.baseVal;
        const w = vb && vb.width ? vb.width : svgEl.getBoundingClientRect().width || 800;
        const h = vb && vb.height ? vb.height : svgEl.getBoundingClientRect().height || 300;

        const rootStyle = getComputedStyle(document.documentElement);
        const resolveCssVar = (name, fallback = '') => {
          const val = rootStyle.getPropertyValue(name).trim();
          return val || fallback;
        };
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        const bgColor = resolveCssVar('--bg-canvas', isLight ? '#F6F7F9' : '#090B10');
        const textColor = resolveCssVar('--text-primary', isLight ? '#0F172A' : '#F1F5F9');
        const goldColor = resolveCssVar('--accent-primary', isLight ? '#D97706' : '#F59E0B');

        clone.setAttribute('width', w);
        clone.setAttribute('height', h);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.style.color = textColor;

        let xml = new XMLSerializer().serializeToString(clone);
        xml = xml
          .replaceAll('currentColor', textColor)
          .replace(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^)]+))?\)/g, (_, token, fb) =>
            resolveCssVar(token, fb ? fb.trim() : textColor)
          );

        const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
        url = URL.createObjectURL(svgBlob);

        const img = new Image();
        img.onload = () => {
          try {
            const scale = 2;
            const pad = 28;
            const headerH = 44;
            const canvas = document.createElement('canvas');
            canvas.width = Math.round((w + pad * 2) * scale);
            canvas.height = Math.round((h + pad * 2 + headerH) * scale);

            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(false);
              return;
            }
            ctx.scale(scale, scale);

            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, w + pad * 2, h + pad * 2 + headerH);

            // Prevent title and right-aligned brand from colliding on narrow vertical chord diagrams
            const brandText = w >= 320 ? 'Chord & Scale Library' : 'CSL';
            ctx.font = '500 11px Inter, system-ui, sans-serif';
            const brandW = ctx.measureText(brandText).width + 12;
            const maxTitleW = Math.max(80, w - brandW);

            ctx.fillStyle = goldColor;
            ctx.font = '700 14px Inter, system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(String(title || ''), pad, 30, maxTitleW);

            ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
            ctx.font = '500 11px Inter, system-ui, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(brandText, w + pad, 30);
            ctx.textAlign = 'left';

            ctx.drawImage(img, pad, headerH + pad / 2, w, h);

            const cleanBase = sanitizeFilename(String(filename).replace(/\.png$/i, ''), 'chord-scale-library');
            const link = document.createElement('a');
            link.download = `${cleanBase}.png`;
            link.href = canvas.toDataURL('image/png');
            document.body.appendChild(link);
            link.click();
            link.remove();
            resolve(true);
          } catch {
            resolve(false);
          } finally {
            if (url) URL.revokeObjectURL(url);
          }
        };

        img.onerror = () => {
          if (url) URL.revokeObjectURL(url);
          resolve(false);
        };

        img.src = url;
      } catch {
        if (url) URL.revokeObjectURL(url);
        resolve(false);
      }
    });
  },

  /**
   * Builds the escaped, CSP-compliant print HTML document (no inline onclick handlers).
   */
  _buildPrintDocument(title, subtitle, bodyHtml) {
    const safeTitle = escapeHtml(title || 'Chord & Scale Library');
    const safeSub = escapeHtml(subtitle || '');
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>${safeTitle} — Chord &amp; Scale Library</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 28px;
      line-height: 1.5;
    }
    header {
      border-bottom: 2px solid #b45309;
      padding-bottom: 12px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    h1 { margin: 0; font-size: 24px; color: #0f172a; }
    .sub { color: #475569; font-size: 13px; margin-top: 4px; }
    .brand { font-size: 12px; font-weight: 700; color: #b45309; }
    svg { max-width: 100%; height: auto; color: #0f172a; }
    .print-section { margin-bottom: 22px; page-break-inside: avoid; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
    th { background: #f1f5f9; }
    pre, .tablature-box { font-family: monospace; background: #f8fafc; padding: 12px; border: 1px solid #e2e8f0; border-radius: 6px; white-space: pre-wrap; }
    .print-lyrics-sheet { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 13px; line-height: 1.48; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px 16px; }
    .print-cs-section { font-weight: 800; color: #0369a1; margin-top: 12px; white-space: pre; }
    .print-cs-section:first-child { margin-top: 0; }
    .print-cs-chords { font-weight: 800; color: #b45309; margin-top: 4px; line-height: 1.3; white-space: pre; }
    .print-cs-chord { color: #b45309; font-weight: 800; }
    .print-cs-lyric { color: #0f172a; white-space: pre; }
    .print-cs-meta { font-family: sans-serif; font-size: 12px; color: #475569; margin-bottom: 2px; }
    .print-cs-sublabel { font-family: sans-serif; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-top: 8px; }
    .print-cs-tab { margin: 6px 0 10px; }
    .print-cs-tab-pre { margin: 2px 0 0; padding: 8px 10px; font-size: 11.5px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 4px; overflow-x: auto; white-space: pre; }
    .print-cs-blank { height: 0.8em; }
    .no-print { margin-bottom: 16px; }
    .btn-print { background: #f59e0b; color: #090d16; border: none; padding: 9px 18px; border-radius: 6px; font-weight: 700; cursor: pointer; }
    @media print { .no-print { display: none; } body { margin: 10mm; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button type="button" id="btn-print-sheet" class="btn-print">Salvar como PDF / Imprimir</button>
  </div>
  <header>
    <div>
      <h1>${safeTitle}</h1>
      <div class="sub">${safeSub}</div>
    </div>
    <div class="brand">Chord &amp; Scale Library</div>
  </header>
  <main>${bodyHtml || ''}</main>
</body>
</html>`;
  },

  /**
   * Opens a clean print-ready document so the user can Save as PDF with crisp vector diagrams.
   * Uses a hidden iframe fallback if popups are blocked instead of printing the dark app shell.
   */
  exportPdfSheet(title, subtitle, bodyHtml) {
    const html = this._buildPrintDocument(title, subtitle, bodyHtml);
    const win = window.open('', '_blank', 'width=980,height=760');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      // Attach print listener programmatically (CSP-friendly, zero inline onclick)
      const btn = win.document.getElementById('btn-print-sheet');
      if (btn) btn.addEventListener('click', () => win.print());
      return true;
    }

    // Popup blocked fallback: print via hidden iframe with clean white sheet
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      const cleanup = () => { setTimeout(() => iframe.remove(), 500); };
      if (iframe.contentWindow) {
        iframe.contentWindow.onafterprint = cleanup;
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      }
      setTimeout(cleanup, 30000);
      return true;
    }
    iframe.remove();
    return false;
  },

  async shareState(stateObj) {
    const params = new URLSearchParams();
    Object.entries(stateObj || {}).forEach(([k, v]) => {
      if (!FORBIDDEN_HASH_KEYS.has(k) && v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}#${params.toString()}`;
    try {
      window.history.replaceState(null, '', `#${params.toString()}`);
    } catch {
      // ignore restricted history
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      return { ok: true, url: shareUrl };
    } catch {
      return { ok: false, url: shareUrl };
    }
  },

  parseShareState() {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return null;
    const params = new URLSearchParams(hash);
    const out = Object.create(null);
    let count = 0;
    for (const [k, v] of params.entries()) {
      if (FORBIDDEN_HASH_KEYS.has(k)) continue;
      out[k] = v;
      count++;
    }
    return count > 0 ? out : null;
  },
};
