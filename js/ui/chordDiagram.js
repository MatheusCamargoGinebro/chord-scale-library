/**
 * Chord Diagram Renderer:
 * 1. Traditional Vertical SVG Diagram
 * 2. Horizontal SVG Diagram
 * 3. Guitar Pro / Ultimate Guitar Tablature
 * 4. Detailed String-by-String Fingering & Note Breakdown
 */

import { Theory } from '../core/theory.js';
import { escapeHtml } from '../core/sanitize.js';

const LIGHT_DOT_FILLS = new Set(['#f59e0b', '#eab308', '#22c55e', '#38bdf8', '#fbbf24', '#10b981']);

function dotTextColor(fill, isRoot) {
  return isRoot || LIGHT_DOT_FILLS.has(String(fill || '').toLowerCase()) ? '#090d16' : '#ffffff';
}

export function renderVerticalChordSVG(voicing, { compact = false, id = '', leftHanded = Theory.leftHanded } = {}) {
  const numStrings = voicing.frets.length;
  const numFrets = 5;
  const w = compact ? 164 : 228;
  const h = compact ? 198 : 270;
  // Generous padLeft so 2-digit base fret markers (10fr..17fr) never clip outside the viewBox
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

  svg += `<text x="${w / 2}" y="${compact ? 16 : 20}" fill="currentColor" font-size="${compact ? 13 : 16}" font-weight="800" text-anchor="middle" font-family="Inter, sans-serif">${safeSym}</text>`;

  if (!showNut) {
    svg += `<text x="${padLeft - 8}" y="${padTop + fretGap * 0.65}" fill="var(--accent-gold, #f59e0b)" font-size="${compact ? 10.5 : 12.5}" font-weight="800" text-anchor="end" font-family="JetBrains Mono, monospace">${voicing.baseFret}fr</text>`;
  }

  if (showNut) {
    svg += `<rect x="${padLeft - 1}" y="${padTop - 4}" width="${gridW + 2}" height="5" rx="1.5" fill="currentColor" opacity="0.9"/>`;
  } else {
    svg += `<line x1="${padLeft}" y1="${padTop}" x2="${padLeft + gridW}" y2="${padTop}" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5"/>`;
  }

  for (let f = 1; f <= numFrets; f++) {
    const y = padTop + f * fretGap;
    svg += `<line x1="${padLeft}" y1="${y}" x2="${padLeft + gridW}" y2="${y}" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.3"/>`;
  }

  for (let s = 0; s < numStrings; s++) {
    const x = strX(s);
    const sw = 2.1 - (s / (numStrings - 1)) * 1.1;
    svg += `<line x1="${x}" y1="${padTop}" x2="${x}" y2="${padTop + gridH}" stroke="currentColor" stroke-opacity="0.45" stroke-width="${sw.toFixed(2)}"/>`;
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
      svg += `<rect x="${x1 - r}" y="${y - r}" width="${x2 - x1 + r * 2}" height="${r * 2}" rx="${r}" fill="#f59e0b" fill-opacity="0.88"/>`;
    }
  }

  voicing.stringNotes.forEach((sn, s) => {
    const x = strX(s);
    const topY = padTop - (compact ? 11 : 14);
    const botY = padTop + gridH + (compact ? 16 : 22);

    if (sn.muted) {
      svg += `<text x="${x}" y="${topY + 3}" fill="var(--accent-red, #ef4444)" font-size="${compact ? 11 : 13}" font-weight="800" text-anchor="middle" font-family="Inter, sans-serif">×</text>`;
    } else if (sn.fret === 0) {
      const isRoot = sn.interval === 0;
      svg += `<circle cx="${x}" cy="${topY}" r="${compact ? 4.2 : 5.2}" fill="${isRoot ? '#f59e0b' : 'none'}" stroke="${isRoot ? 'var(--accent-gold, #f59e0b)' : 'currentColor'}" stroke-width="1.8"/>`;
      svg += `<text x="${x}" y="${botY}" fill="${isRoot ? 'var(--accent-gold, #f59e0b)' : 'currentColor'}" fill-opacity="${isRoot ? '1' : '0.82'}" font-size="${compact ? 9.5 : 11}" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace">${escapeHtml(sn.note)}</text>`;
    } else {
      const relFret = sn.fret - voicing.baseFret + 1;
      const y = padTop + (relFret - 0.5) * fretGap;
      const isRoot = sn.interval === 0;
      const dotR = compact ? 7.5 : 10;
      const fill = isRoot ? '#f59e0b' : sn.color || '#38bdf8';

      svg += `<circle cx="${x}" cy="${y}" r="${dotR}" fill="${fill}" stroke="#090d16" stroke-width="1.4"/>`;
      if (sn.finger > 0) {
        svg += `<text x="${x}" y="${y + (compact ? 3.2 : 3.8)}" fill="${dotTextColor(fill, isRoot)}" font-size="${compact ? 9 : 11}" font-weight="800" text-anchor="middle" font-family="Inter, sans-serif">${sn.finger}</text>`;
      }
      svg += `<text x="${x}" y="${botY}" fill="${isRoot ? 'var(--accent-gold, #f59e0b)' : 'currentColor'}" fill-opacity="${isRoot ? '1' : '0.82'}" font-size="${compact ? 9.5 : 11}" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace">${escapeHtml(sn.note)}</text>`;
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
  const svgId = id ? `id="${escapeHtml(id)}"` : '';
  const safeSym = escapeHtml(voicing.symbol || '');

  const stringY = (sIdx) => padTop + (numStrings - 1 - sIdx) * strGap;
  const fretCenterX = (relFret) => leftHanded
    ? padLeft + gridW - (relFret - 0.5) * fretGap
    : padLeft + (relFret - 0.5) * fretGap;
  const openMarkerX = leftHanded ? padLeft + gridW + 15 : padLeft - 15;
  const tuningLabelX = leftHanded ? w - 12 : 12;

  let svg = `<svg ${svgId} class="chord-svg-horizontal" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama horizontal do acorde ${safeSym}">`;

  svg += `<rect x="${padLeft}" y="${padTop - 6}" width="${gridW}" height="${gridH + 12}" rx="4" fill="#1e1410" stroke="#3f2d24" stroke-width="1.2"/>`;

  if (showNut) {
    const nutX = leftHanded ? padLeft + gridW - 1.5 : padLeft - 4;
    svg += `<rect x="${nutX}" y="${padTop - 6}" width="5.5" height="${gridH + 12}" rx="1.5" fill="#f1f5f9"/>`;
  }

  for (let f = 1; f <= numFrets; f++) {
    const x = leftHanded ? padLeft + gridW - f * fretGap : padLeft + f * fretGap;
    svg += `<line x1="${x}" y1="${padTop - 6}" x2="${x}" y2="${padTop + gridH + 6}" stroke="#cbd5e1" stroke-opacity="0.72" stroke-width="2.2"/>`;
    const fretNum = voicing.baseFret + f - 1;
    // Use currentColor outside the dark wood so labels stay high-contrast in Light Theme and PDF
    svg += `<text x="${fretCenterX(f)}" y="${padTop + gridH + 22}" fill="currentColor" fill-opacity="0.78" font-size="10.5" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace">${fretNum}</text>`;
  }

  for (let s = 0; s < numStrings; s++) {
    const y = stringY(s);
    const sw = 1.1 + ((numStrings - 1 - s) / (numStrings - 1)) * 1.9;
    svg += `<line x1="${padLeft}" y1="${y}" x2="${padLeft + gridW}" y2="${y}" stroke="#cbd5e1" stroke-opacity="0.65" stroke-width="${sw.toFixed(2)}"/>`;
    svg += `<text x="${tuningLabelX}" y="${y + 3.5}" fill="currentColor" fill-opacity="0.82" font-size="10.5" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace">${escapeHtml(voicing.stringNotes[s].tuningNote)}</text>`;
  }

  if (voicing.barre) {
    const relFret = voicing.barre.fret - voicing.baseFret + 1;
    if (relFret >= 1 && relFret <= numFrets) {
      const x = fretCenterX(relFret);
      const yTop = stringY(voicing.barre.toString);
      const yBot = stringY(voicing.barre.fromString);
      svg += `<rect x="${x - 8.5}" y="${yTop - 8.5}" width="17" height="${yBot - yTop + 17}" rx="8.5" fill="#f59e0b" fill-opacity="0.82"/>`;
    }
  }

  voicing.stringNotes.forEach((sn, s) => {
    const y = stringY(s);
    if (sn.muted) {
      svg += `<text x="${openMarkerX}" y="${y + 4}" fill="var(--accent-red, #ef4444)" font-size="12" font-weight="800" text-anchor="middle" font-family="Inter, sans-serif">×</text>`;
    } else if (sn.fret === 0) {
      const isRoot = sn.interval === 0;
      svg += `<circle cx="${openMarkerX}" cy="${y}" r="5.5" fill="${isRoot ? '#f59e0b' : 'none'}" stroke="${isRoot ? 'var(--accent-gold, #f59e0b)' : 'currentColor'}" stroke-width="1.8"/>`;
    } else {
      const relFret = sn.fret - voicing.baseFret + 1;
      const x = fretCenterX(relFret);
      const isRoot = sn.interval === 0;
      const fill = isRoot ? '#f59e0b' : sn.color || '#38bdf8';
      svg += `<circle cx="${x}" cy="${y}" r="9.5" fill="${fill}" stroke="#090d16" stroke-width="1.4"/>`;
      svg += `<text x="${x}" y="${y + 3.5}" fill="${dotTextColor(fill, isRoot)}" font-size="9.5" font-weight="800" text-anchor="middle" font-family="Inter, sans-serif">${escapeHtml(sn.note)}</text>`;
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
    // Keep column width aligned for both 1-digit and 2-digit frets without duplicating the first digit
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
