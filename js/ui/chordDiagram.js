/**
 * Chord Diagram Renderer — Tactile Studio Theme:
 * 1. Traditional Vertical SVG Diagram (token-driven Dark & Light parity)
 * 2. Horizontal SVG Diagram (fretboard gradient tokens + fret-wire)
 * 3. Guitar Pro / Ultimate Guitar Tablature
 * 4. Detailed String-by-String Fingering & Note Breakdown
 */

import { Theory } from '../core/theory.js';
import { escapeHtml } from '../core/sanitize.js';

export function renderVerticalChordSVG(voicing, { compact = false, id = '', leftHanded = Theory.leftHanded } = {}) {
  const numStrings = voicing.frets.length;
  const numFrets = 5;
  const w = compact ? 164 : 228;
  const h = compact ? 198 : 270;
  const padLeft = compact ? 36 : 48;
  const padRight = compact ? 18 : 26;
  const padTop = compact ? 38 : 48;
  const padBottom = compact ? 26 : 36;

  const gridW = w - padLeft - padRight;
  const gridH = h - padTop - padBottom;
  const strGap = gridW / (numStrings - 1);
  const fretGap = gridH / numFrets;

  const strX = (s) => padLeft + (leftHanded ? (numStrings - 1 - s) : s) * strGap;
  const showNut = voicing.baseFret === 1;
  const svgId = id ? `id="${escapeHtml(id)}"` : '';
  const safeSym = escapeHtml(voicing.symbol || '');

  let svg = `<svg ${svgId} class="chord-svg-vertical" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama vertical do acorde ${safeSym}">`;

  svg += `<text x="${w / 2}" y="${compact ? 16 : 20}" fill="currentColor" font-size="${compact ? 13 : 16}" font-weight="800" text-anchor="middle" font-family="var(--font-sans)">${safeSym}</text>`;

  if (!showNut) {
    svg += `<text x="${padLeft - 8}" y="${padTop + fretGap * 0.65}" fill="var(--accent-primary)" font-size="${compact ? 10.5 : 12.5}" font-weight="800" text-anchor="end" font-family="var(--font-mono)">${voicing.baseFret}fr</text>`;
  }

  if (showNut) {
    svg += `<rect x="${padLeft - 1}" y="${padTop - 4}" width="${gridW + 2}" height="5" rx="1.5" fill="currentColor" opacity="0.9"/>`;
  } else {
    svg += `<line x1="${padLeft}" y1="${padTop}" x2="${padLeft + gridW}" y2="${padTop}" stroke="var(--fret-wire)" stroke-opacity="0.65" stroke-width="1.5"/>`;
  }

  for (let f = 1; f <= numFrets; f++) {
    const y = padTop + f * fretGap;
    svg += `<line x1="${padLeft}" y1="${y}" x2="${padLeft + gridW}" y2="${y}" stroke="var(--fret-wire)" stroke-opacity="0.48" stroke-width="1.2"/>`;
  }

  for (let s = 0; s < numStrings; s++) {
    const x = strX(s);
    const sw = 2.0 - (s / (numStrings - 1)) * 1.0;
    svg += `<line x1="${x}" y1="${padTop}" x2="${x}" y2="${padTop + gridH}" stroke="currentColor" stroke-opacity="0.42" stroke-width="${sw.toFixed(2)}"/>`;
  }

  if (voicing.barre) {
    const relFret = voicing.barre.fret - voicing.baseFret + 1;
    if (relFret >= 1 && relFret <= numFrets) {
      const y = padTop + (relFret - 0.5) * fretGap;
      const xa = strX(voicing.barre.fromString);
      const xb = strX(voicing.barre.toString);
      const x1 = Math.min(xa, xb);
      const x2 = Math.max(xa, xb);
      const r = compact ? 7 : 9.5;
      svg += `<rect x="${x1 - r}" y="${y - r}" width="${x2 - x1 + r * 2}" height="${r * 2}" rx="${r}" fill="var(--accent-primary)" fill-opacity="0.88"/>`;
    }
  }

  voicing.stringNotes.forEach((sn, s) => {
    const x = strX(s);
    const topY = padTop - (compact ? 11 : 14);
    const botY = padTop + gridH + (compact ? 16 : 22);

    if (sn.muted) {
      svg += `<text x="${x}" y="${topY + 3}" fill="var(--status-danger)" font-size="${compact ? 11 : 13}" font-weight="800" text-anchor="middle" font-family="var(--font-sans)">×</text>`;
    } else if (sn.fret === 0) {
      const isRoot = sn.interval === 0;
      svg += `<circle cx="${x}" cy="${topY}" r="${compact ? 4.2 : 5.2}" fill="${isRoot ? 'var(--accent-primary)' : 'none'}" stroke="${isRoot ? 'var(--accent-primary)' : 'currentColor'}" stroke-width="1.8"/>`;
      svg += `<text x="${x}" y="${botY}" fill="${isRoot ? 'var(--accent-primary)' : 'currentColor'}" fill-opacity="${isRoot ? '1' : '0.82'}" font-size="${compact ? 9.5 : 11}" font-weight="700" text-anchor="middle" font-family="var(--font-mono)">${escapeHtml(sn.note)}</text>`;
    } else {
      const relFret = sn.fret - voicing.baseFret + 1;
      const y = padTop + (relFret - 0.5) * fretGap;
      const isRoot = sn.interval === 0;
      const dotR = compact ? 7.5 : 10;

      if (isRoot) {
        svg += `<circle cx="${x}" cy="${y}" r="${dotR}" fill="var(--accent-primary)" stroke="var(--fretboard-dot-stroke)" stroke-width="1.2"/>`;
        if (sn.finger > 0) {
          svg += `<text x="${x}" y="${y + (compact ? 3.2 : 3.8)}" fill="var(--fretboard-root-text)" font-size="${compact ? 9 : 11}" font-weight="800" text-anchor="middle" font-family="var(--font-sans)">${sn.finger}</text>`;
        }
      } else {
        const ringColor = sn.color || 'var(--accent-secondary)';
        svg += `<circle cx="${x}" cy="${y}" r="${dotR}" fill="var(--bg-surface)" stroke="${ringColor}" stroke-width="2"/>`;
        if (sn.finger > 0) {
          svg += `<text x="${x}" y="${y + (compact ? 3.2 : 3.8)}" fill="var(--text-primary)" font-size="${compact ? 9 : 11}" font-weight="800" text-anchor="middle" font-family="var(--font-sans)">${sn.finger}</text>`;
        }
      }
      svg += `<text x="${x}" y="${botY}" fill="${isRoot ? 'var(--accent-primary)' : 'currentColor'}" fill-opacity="${isRoot ? '1' : '0.82'}" font-size="${compact ? 9.5 : 11}" font-weight="700" text-anchor="middle" font-family="var(--font-mono)">${escapeHtml(sn.note)}</text>`;
    }
  });

  svg += `</svg>`;
  return svg;
}

export function renderHorizontalChordSVG(voicing, { id = '', leftHanded = Theory.leftHanded } = {}) {
  const numStrings = voicing.frets.length;
  const numFrets = 5;
  const w = 310;
  const h = numStrings === 7 ? 205 : 185;
  const padLeft = leftHanded ? 24 : 46;
  const padRight = leftHanded ? 46 : 20;
  const padTop = 24;
  const padBottom = 30;

  const gridW = w - padLeft - padRight;
  const gridH = h - padTop - padBottom;
  const fretGap = gridW / numFrets;
  const strGap = gridH / (numStrings - 1);
  const showNut = voicing.baseFret === 1;
  const safeId = escapeHtml(id || 'hchord');
  const svgId = id ? `id="${escapeHtml(id)}"` : '';
  const safeSym = escapeHtml(voicing.symbol || '');

  const stringY = (sIdx) => padTop + (numStrings - 1 - sIdx) * strGap;
  const fretCenterX = (relFret) => leftHanded
    ? padLeft + gridW - (relFret - 0.5) * fretGap
    : padLeft + (relFret - 0.5) * fretGap;
  const openMarkerX = leftHanded ? padLeft + gridW + 15 : padLeft - 15;
  const tuningLabelX = leftHanded ? w - 12 : 12;

  let svg = `<svg ${svgId} class="chord-svg-horizontal" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama horizontal do acorde ${safeSym}">`;
  svg += `<defs>
    <linearGradient id="hWood_${safeId}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" style="stop-color:var(--fretboard-bg-start)"/>
      <stop offset="100%" style="stop-color:var(--fretboard-bg-end)"/>
    </linearGradient>
  </defs>`;

  svg += `<rect x="${padLeft}" y="${padTop - 6}" width="${gridW}" height="${gridH + 12}" rx="4" fill="url(#hWood_${safeId})" stroke="var(--fretboard-border)" stroke-width="1.2"/>`;

  if (showNut) {
    const nutX = leftHanded ? padLeft + gridW - 1.5 : padLeft - 4;
    svg += `<rect x="${nutX}" y="${padTop - 6}" width="5.5" height="${gridH + 12}" rx="1.5" fill="var(--fretboard-nut)"/>`;
  }

  for (let f = 1; f <= numFrets; f++) {
    const x = leftHanded ? padLeft + gridW - f * fretGap : padLeft + f * fretGap;
    svg += `<line x1="${x}" y1="${padTop - 6}" x2="${x}" y2="${padTop + gridH + 6}" stroke="var(--fret-wire)" stroke-opacity="0.8" stroke-width="2"/>`;
    const fretNum = voicing.baseFret + f - 1;
    svg += `<text x="${fretCenterX(f)}" y="${padTop + gridH + 22}" fill="currentColor" fill-opacity="0.78" font-size="10.5" font-weight="700" text-anchor="middle" font-family="var(--font-mono)">${fretNum}</text>`;
  }

  for (let s = 0; s < numStrings; s++) {
    const y = stringY(s);
    const sw = 1.1 + ((numStrings - 1 - s) / (numStrings - 1)) * 1.9;
    const isWound = s < numStrings - 2;
    svg += `<line x1="${padLeft}" y1="${y}" x2="${padLeft + gridW}" y2="${y}" stroke="${isWound ? 'var(--fretboard-string-wound)' : 'var(--fretboard-string-plain)'}" stroke-opacity="0.72" stroke-width="${sw.toFixed(2)}"/>`;
    svg += `<text x="${tuningLabelX}" y="${y + 3.5}" fill="currentColor" fill-opacity="0.82" font-size="10.5" font-weight="700" text-anchor="middle" font-family="var(--font-mono)">${escapeHtml(voicing.stringNotes[s].tuningNote)}</text>`;
  }

  if (voicing.barre) {
    const relFret = voicing.barre.fret - voicing.baseFret + 1;
    if (relFret >= 1 && relFret <= numFrets) {
      const x = fretCenterX(relFret);
      const yTop = stringY(voicing.barre.toString);
      const yBot = stringY(voicing.barre.fromString);
      svg += `<rect x="${x - 8.5}" y="${yTop - 8.5}" width="17" height="${yBot - yTop + 17}" rx="8.5" fill="var(--accent-primary)" fill-opacity="0.85"/>`;
    }
  }

  voicing.stringNotes.forEach((sn, s) => {
    const y = stringY(s);
    if (sn.muted) {
      svg += `<text x="${openMarkerX}" y="${y + 4}" fill="var(--status-danger)" font-size="12" font-weight="800" text-anchor="middle" font-family="var(--font-sans)">×</text>`;
    } else if (sn.fret === 0) {
      const isRoot = sn.interval === 0;
      svg += `<circle cx="${openMarkerX}" cy="${y}" r="5.5" fill="${isRoot ? 'var(--accent-primary)' : 'none'}" stroke="${isRoot ? 'var(--accent-primary)' : 'currentColor'}" stroke-width="1.8"/>`;
    } else {
      const relFret = sn.fret - voicing.baseFret + 1;
      const x = fretCenterX(relFret);
      const isRoot = sn.interval === 0;
      if (isRoot) {
        svg += `<circle cx="${x}" cy="${y}" r="9.5" fill="var(--accent-primary)" stroke="var(--fretboard-dot-stroke)" stroke-width="1.2"/>`;
        svg += `<text x="${x}" y="${y + 3.5}" fill="var(--fretboard-root-text)" font-size="9.5" font-weight="800" text-anchor="middle" font-family="var(--font-sans)">${escapeHtml(sn.note)}</text>`;
      } else {
        const ringColor = sn.color || 'var(--accent-secondary)';
        svg += `<circle cx="${x}" cy="${y}" r="9.5" fill="var(--bg-surface)" stroke="${ringColor}" stroke-width="2"/>`;
        svg += `<text x="${x}" y="${y + 3.5}" fill="var(--text-primary)" font-size="9.5" font-weight="800" text-anchor="middle" font-family="var(--font-sans)">${escapeHtml(sn.note)}</text>`;
      }
    }
  });

  svg += `</svg>`;
  return svg;
}

export function renderTablatureHTML(voicing) {
  const numStrings = voicing.stringNotes.length;
  const lines = [];
  for (let s = numStrings - 1; s >= 0; s--) {
    const sn = voicing.stringNotes[s];
    const label = escapeHtml(sn.tuningNote.padEnd(2, ' '));
    const fretStr = sn.muted ? 'x' : String(sn.fret);
    const leadDashes = fretStr.length === 1 ? '---' : '--';
    lines.push(
      `<div class="tab-line"><span class="tab-str">${label}</span><span class="tab-dash">|</span><span class="tab-dash">${leadDashes}</span><span class="tab-fret ${sn.muted ? 'muted' : sn.interval === 0 ? 'root' : ''}">${escapeHtml(fretStr)}</span><span class="tab-dash">----|</span></div>`
    );
  }
  return `<div class="tablature-box" role="region" aria-label="Tablatura do acorde">${lines.join('')}</div>`;
}

export function renderStringBreakdownHTML(voicing) {
  const fingerLabels = { '-1': 'Abafada', 0: 'Solta', 1: '1 (Indicador)', 2: '2 (Médio)', 3: '3 (Anelar)', 4: '4 (Mínimo)' };
  const rows = voicing.stringNotes
    .slice()
    .reverse()
    .map((sn) => {
      return `
        <tr class="${sn.muted ? 'row-muted' : ''}">
          <td><strong>${sn.string}ª</strong> (${escapeHtml(sn.tuningNote)})</td>
          <td><code>${sn.muted ? 'X' : sn.fret === 0 ? '0 (Solta)' : `Casa ${sn.fret}`}</code></td>
          <td>${sn.muted ? '—' : `<span class="note-pill" style="--pill-c:${sn.color}">${escapeHtml(sn.note)}</span>`}</td>
          <td>${sn.muted ? '—' : `<span class="interval-tag">${escapeHtml(sn.short)}</span>`}</td>
          <td>${fingerLabels[String(sn.finger)] || '—'}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Corda</th>
            <th>Casa</th>
            <th>Nota</th>
            <th>Intervalo</th>
            <th>Dedo</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}
