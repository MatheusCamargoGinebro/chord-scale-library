/**
 * Interactive SVG Circle of Fifths
 * Outer Ring: Major Keys | Inner Ring: Relative Minor Keys
 * Highlights diatonic chords around the selected Major OR Minor key with full keyboard support.
 */

import { Theory } from '../core/theory.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { escapeHtml } from '../core/sanitize.js';

export function renderCircleOfFifths(container, { selectedRootPc = 0, selectedQuality = 'maj', onSelectKey = null, id = 'cof-svg' } = {}) {
  const items = Theory.getCircleOfFifths();
  const cx = 190;
  const cy = 190;
  const rOuter = 165;
  const rMid = 112;
  const rInner = 64;

  const isMinorSel = selectedQuality === 'min';
  const normPc = Theory.mod12(selectedRootPc);
  const selectedIdx = isMinorSel
    ? items.findIndex((x) => x.minorPc === normPc)
    : items.findIndex((x) => x.majorPc === normPc);
  const activeIdx = selectedIdx === -1 ? 0 : selectedIdx;

  const mod12 = (n) => ((n % 12) + 12) % 12;
  const ivIdx = mod12(activeIdx - 1);
  const vIdx = mod12(activeIdx + 1);

  const isLight = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light';
  const palette = isLight
    ? {
        majFill: '#f1f5f9', majStroke: '#cbd5e1', majText: '#0f172a',
        majNeighborFill: '#dbeafe', majNeighborStroke: '#0284c7', majNeighborText: '#0c4a6e',
        minFill: '#e2e8f0', minStroke: '#cbd5e1', minText: '#334155',
        minNeighborFill: '#e0e7ff', minNeighborStroke: '#2563eb', minNeighborText: '#1e3a8a',
        hubFill: '#ffffff', hubStroke: '#cbd5e1', hubSub: '#334155', hubDetail: '#475569',
        roleNeighbor: '#0369a1', roleMinNeighbor: '#1d4ed8',
      }
    : {
        majFill: '#162032', majStroke: '#283548', majText: '#e2e8f0',
        majNeighborFill: '#1e3a5f', majNeighborStroke: '#38bdf8', majNeighborText: '#f8fafc',
        minFill: '#0f172a', minStroke: '#1e293b', minText: '#94a3b8',
        minNeighborFill: '#172554', minNeighborStroke: '#3b82f6', minNeighborText: '#cbd5e1',
        hubFill: '#0b1120', hubStroke: '#334155', hubSub: '#cbd5e1', hubDetail: '#94a3b8',
        roleNeighbor: '#38bdf8', roleMinNeighbor: '#93c5fd',
      };

  const polar = (r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const wedgePath = (r1, r2, a1, a2) => {
    const p1 = polar(r2, a1);
    const p2 = polar(r2, a2);
    const p3 = polar(r1, a2);
    const p4 = polar(r1, a1);
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${r2} ${r2} 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)} A ${r1} ${r1} 0 0 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)} Z`;
  };

  let svg = `<svg id="${escapeHtml(id)}" class="cof-svg" viewBox="0 0 380 380" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Círculo das Quintas Interativo">`;

  items.forEach((item, i) => {
    const a1 = i * 30 - 15;
    const a2 = i * 30 + 15;
    const midA = i * 30;

    const isSelectedSlice = i === activeIdx;
    const isNeighbor = i === ivIdx || i === vIdx;

    // Outer Major Wedge
    let majFill = palette.majFill;
    let majStroke = palette.majStroke;
    let majText = palette.majText;
    if (isSelectedSlice && !isMinorSel) {
      majFill = '#f59e0b';
      majStroke = '#fbbf24';
      majText = '#090d16';
    } else if (isSelectedSlice && isMinorSel) {
      majFill = '#1d4ed8';
      majStroke = '#60a5fa';
      majText = '#ffffff';
    } else if (isNeighbor) {
      majFill = palette.majNeighborFill;
      majStroke = palette.majNeighborStroke;
      majText = palette.majNeighborText;
    }

    const majPos = polar((rOuter + rMid) / 2, midA);
    const accPos = polar(rOuter - 12, midA);
    const majRole = !isMinorSel
      ? (isSelectedSlice ? 'I' : i === ivIdx ? 'IV' : i === vIdx ? 'V' : '')
      : (isSelectedSlice ? 'bIII' : i === ivIdx ? 'bVI' : i === vIdx ? 'bVII' : '');

    svg += `<g class="cof-wedge" tabindex="0" role="button" aria-label="Tonalidade ${escapeHtml(item.major)} Maior (${escapeHtml(item.accidentals)})" aria-pressed="${isSelectedSlice && !isMinorSel}" data-pc="${item.majorPc}" data-quality="maj" style="cursor:pointer;">`;
    svg += `<path d="${wedgePath(rMid, rOuter, a1, a2)}" fill="${majFill}" stroke="${majStroke}" stroke-width="1.5"/>`;
    svg += `<text x="${majPos.x.toFixed(1)}" y="${(majPos.y + 4).toFixed(1)}" fill="${majText}" font-size="14" font-weight="800" text-anchor="middle" font-family="Inter, sans-serif">${escapeHtml(item.major)}</text>`;
    if (majRole) {
      const roleColor = isSelectedSlice ? (isMinorSel ? '#dbeafe' : '#090d16') : palette.roleNeighbor;
      svg += `<text x="${accPos.x.toFixed(1)}" y="${(accPos.y + 3).toFixed(1)}" fill="${roleColor}" font-size="9" font-weight="800" text-anchor="middle" font-family="JetBrains Mono, monospace">${majRole}</text>`;
    }
    svg += `</g>`;

    // Inner Minor Wedge
    let minFill = palette.minFill;
    let minStroke = palette.minStroke;
    let minText = palette.minText;
    const minRole = isMinorSel
      ? (isSelectedSlice ? 'i' : i === ivIdx ? 'iv' : i === vIdx ? 'v' : '')
      : (isSelectedSlice ? 'vi' : i === ivIdx ? 'ii' : i === vIdx ? 'iii' : '');

    if (isSelectedSlice && isMinorSel) {
      minFill = '#f59e0b';
      minStroke = '#fbbf24';
      minText = '#090d16';
    } else if (isSelectedSlice) {
      minFill = '#1d4ed8';
      minStroke = '#60a5fa';
      minText = '#ffffff';
    } else if (isNeighbor) {
      minFill = palette.minNeighborFill;
      minStroke = palette.minNeighborStroke;
      minText = palette.minNeighborText;
    }

    const minPos = polar((rMid + rInner) / 2, midA);
    svg += `<g class="cof-wedge" tabindex="0" role="button" aria-label="Tonalidade ${escapeHtml(item.minor)} Menor (${escapeHtml(item.accidentals)})" aria-pressed="${isSelectedSlice && isMinorSel}" data-pc="${item.minorPc}" data-quality="min" style="cursor:pointer;">`;
    svg += `<path d="${wedgePath(rInner, rMid, a1, a2)}" fill="${minFill}" stroke="${minStroke}" stroke-width="1.4"/>`;
    svg += `<text x="${minPos.x.toFixed(1)}" y="${(minPos.y + 3).toFixed(1)}" fill="${minText}" font-size="11" font-weight="700" text-anchor="middle" font-family="Inter, sans-serif">${escapeHtml(item.minor)}</text>`;
    if (minRole) {
      const roleP = polar(rInner + 11, midA);
      const rColor = isSelectedSlice && isMinorSel ? '#090d16' : (isSelectedSlice ? '#dbeafe' : palette.roleMinNeighbor);
      svg += `<text x="${roleP.x.toFixed(1)}" y="${(roleP.y + 2.5).toFixed(1)}" fill="${rColor}" font-size="8.5" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace">${minRole}</text>`;
    }
    svg += `</g>`;
  });

  // Center Hub Info
  const activeItem = items[activeIdx];
  const hubHeading = isMinorSel ? `${activeItem.minor} / ${activeItem.major}` : `${activeItem.major} / ${activeItem.minor}`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${rInner - 2}" fill="${palette.hubFill}" stroke="${palette.hubStroke}" stroke-width="2"/>`;
  svg += `<text x="${cx}" y="${cy - 14}" fill="var(--accent-gold, #f59e0b)" font-size="17" font-weight="900" text-anchor="middle" font-family="Inter, sans-serif">${escapeHtml(hubHeading)}</text>`;
  svg += `<text x="${cx}" y="${cy + 6}" fill="${palette.hubSub}" font-size="10.5" font-weight="600" text-anchor="middle" font-family="JetBrains Mono, monospace">Armadura: ${escapeHtml(activeItem.accidentals)}</text>`;
  svg += `<text x="${cx}" y="${cy + 24}" fill="${palette.hubDetail}" font-size="10" font-weight="600" text-anchor="middle" font-family="Inter, sans-serif">${escapeHtml(activeItem.sharpsFlats)}</text>`;

  svg += `</svg>`;
  container.innerHTML = svg;

  const activate = (el) => {
    const pc = Number(el.dataset.pc);
    const q = el.dataset.quality;
    const ivs = q === 'min' ? [0, 3, 7, 12] : [0, 4, 7, 12];
    AudioEngine.playChord(ivs.map((iv) => 48 + pc + iv), { strumMs: 26, duration: 1.4 });
    if (onSelectKey) onSelectKey(pc, q);
  };

  container.querySelectorAll('.cof-wedge').forEach((el) => {
    el.addEventListener('click', () => activate(el));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate(el);
      }
    });
  });

  return container.querySelector('svg');
}
