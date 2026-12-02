/**
 * Interactive 24-Fret SVG Guitar Fretboard Renderer — Tactile Studio Theme
 * Uses CSS custom properties for Dark & Light theme parity, radial heatmap
 * gradients beneath the note layer, crisp 1px inner note borders, and full
 * keyboard accessibility.
 */

import { Theory } from '../core/theory.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { Storage } from '../core/storage.js';
import { escapeHtml } from '../core/sanitize.js';

export function renderFretboard(container, options = {}) {
  if (!container) return;
  const {
    tuning = Theory.getTuning(),
    startFret = 0,
    endFret = 24,
    displayMode = 'notes', // 'notes' | 'intervals' | 'degrees' | 'roots' | 'selected'
    positions = [],
    selectedNotes = [],
    cagedBoxes = null,
    linkPaths = null,
    heatmap = null,
    interactive = true,
    onFretClick = null,
    activeMidi = null,
    leftHanded = Theory.leftHanded,
    id = 'fretboard-svg',
  } = options;

  const numStrings = tuning.strings;
  const safeStart = Math.max(0, Math.min(20, Math.round(Number(startFret) || 0)));
  const safeEnd = Math.max(safeStart + 1, Math.min(24, Math.round(Number(endFret) || 24)));
  const showNut = safeStart === 0;
  const firstBoardFret = showNut ? 1 : safeStart;
  const boardFretCount = Math.max(1, safeEnd - firstBoardFret + 1);
  const visibleFrets = Math.max(4, boardFretCount);

  const padLeft = leftHanded ? 28 : (showNut ? 64 : 46);
  const padRight = leftHanded ? (showNut ? 64 : 46) : 24;
  const padTop = cagedBoxes ? 48 : 34;
  const padBottom = 38;
  const stringGap = numStrings === 7 ? 33 : 37;
  const boardHeight = (numStrings - 1) * stringGap;

  const baseWidth = visibleFrets <= 8 ? 86 : visibleFrets <= 15 ? 60 : 48;
  const widths = [];
  for (let f = firstBoardFret; f <= safeEnd; f++) {
    const taper = visibleFrets > 12 ? Math.max(0.78, 1 - (f - firstBoardFret + 1) * 0.009) : 1;
    widths.push(baseWidth * taper);
  }
  const boardW = widths.reduce((a, b) => a + b, 0);
  const totalWidth = Math.round(padLeft + boardW + padRight);
  const totalHeight = Math.round(padTop + boardHeight + padBottom);

  const fretXs = [];
  if (!leftHanded) {
    let x = padLeft;
    fretXs.push(x);
    for (const w of widths) {
      x += w;
      fretXs.push(x);
    }
  } else {
    let x = padLeft + boardW;
    fretXs.push(x);
    for (const w of widths) {
      x -= w;
      fretXs.push(x);
    }
  }

  const boardLeftX = padLeft;
  const boardRightX = padLeft + boardW;
  const nutColX = leftHanded ? boardRightX + 4 : boardLeftX - 38;

  const stringY = (sIdx) => padTop + (numStrings - 1 - sIdx) * stringGap;
  const fretCenterX = (f) => {
    if (f === 0 && showNut) return leftHanded ? boardRightX + 22 : boardLeftX - 22;
    const idx = f - firstBoardFret + 1;
    if (idx <= 0 || idx >= fretXs.length) return -999;
    return (fretXs[idx - 1] + fretXs[idx]) / 2;
  };
  const fretCellWidth = (f) => {
    if (f === 0 && showNut) return 34;
    const idx = f - firstBoardFret + 1;
    if (idx <= 0 || idx >= fretXs.length) return 34;
    return Math.max(26, Math.abs(fretXs[idx] - fretXs[idx - 1]) - 4);
  };

  const posMap = new Map();
  positions.forEach((p) => posMap.set(`${p.stringIdx}:${p.fret}`, p));
  const selSet = new Set(selectedNotes.map((s) => `${s.stringIdx}:${s.fret}`));

  let maxHeat = 1;
  if (heatmap) {
    Object.values(heatmap).forEach((v) => {
      if (v > maxHeat) maxHeat = v;
    });
  }

  const markers = Theory.data.fretMarkers;
  const doubleMarkers = Theory.data.doubleFretMarkers;
  const boardTop = padTop - 12;
  const boardFullH = boardHeight + 24;
  const safeId = escapeHtml(id);

  let svg = `<svg id="${safeId}" class="fretboard-svg" viewBox="0 0 ${totalWidth} ${totalHeight}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Braço interativo da guitarra com casas ${safeStart} a ${safeEnd}">`;
  svg += `<defs>
    <linearGradient id="woodGrad_${safeId}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" style="stop-color:var(--fretboard-bg-start)"/>
      <stop offset="100%" style="stop-color:var(--fretboard-bg-end)"/>
    </linearGradient>
    <radialGradient id="heatHigh_${safeId}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" style="stop-color:var(--status-danger)" stop-opacity="0.46"/>
      <stop offset="100%" style="stop-color:var(--status-danger)" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="heatMid_${safeId}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" style="stop-color:var(--accent-primary)" stop-opacity="0.40"/>
      <stop offset="100%" style="stop-color:var(--accent-primary)" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="heatLow_${safeId}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" style="stop-color:var(--accent-secondary)" stop-opacity="0.34"/>
      <stop offset="100%" style="stop-color:var(--accent-secondary)" stop-opacity="0"/>
    </radialGradient>
  </defs>`;

  if (showNut) {
    svg += `<rect x="${nutColX}" y="${boardTop}" width="34" height="${boardFullH}" rx="4" fill="var(--fretboard-open-bg)" stroke="var(--border-subtle)" stroke-width="1"/>`;
  }

  svg += `<rect x="${boardLeftX}" y="${boardTop}" width="${boardW}" height="${boardFullH}" rx="6" fill="url(#woodGrad_${safeId})" stroke="var(--fretboard-border)" stroke-width="1.4"/>`;

  // Subtle fret compartment alternating tint
  for (let i = 1; i < fretXs.length; i++) {
    const f = firstBoardFret + i - 1;
    const x1 = Math.min(fretXs[i - 1], fretXs[i]);
    const x2 = Math.max(fretXs[i - 1], fretXs[i]);
    const fw = x2 - x1;
    const isMarked = markers.includes(f);
    if (isMarked) {
      svg += `<rect x="${x1}" y="${boardTop + 1}" width="${fw}" height="${boardFullH - 2}" fill="var(--accent-primary)" fill-opacity="0.06"/>`;
    } else {
      svg += `<rect x="${x1}" y="${boardTop + 1}" width="${fw}" height="${boardFullH - 2}" fill="${f % 2 === 0 ? 'var(--fretboard-cell-light)' : 'var(--fretboard-cell-dark)'}"/>`;
    }
  }

  // CAGED region shading overlays
  if (cagedBoxes && cagedBoxes.length) {
    cagedBoxes.forEach((box) => {
      const fStart = Math.max(safeStart, box.startFret);
      const fEnd = Math.min(safeEnd, box.endFret);
      if (fEnd < safeStart || fStart > safeEnd) return;
      const edgeA = fStart === 0 && showNut
        ? (leftHanded ? boardRightX + 38 : boardLeftX - 38)
        : (fretXs[Math.max(0, fStart - firstBoardFret)] ?? fretXs[0]);
      const edgeB = fEnd === 0 && showNut
        ? fretXs[0]
        : (fretXs[Math.min(fretXs.length - 1, fEnd - firstBoardFret + 1)] ?? fretXs[fretXs.length - 1]);
      const x1 = Math.min(edgeA, edgeB);
      const x2 = Math.max(edgeA, edgeB);
      svg += `<rect x="${x1}" y="${boardTop}" width="${Math.max(12, x2 - x1)}" height="${boardFullH}" fill="${box.color}" fill-opacity="0.11" stroke="${box.color}" stroke-opacity="0.55" stroke-width="1.5" rx="4"/>`;
      svg += `<text x="${(x1 + x2) / 2}" y="${boardTop - 16}" fill="${box.color}" font-size="11" font-weight="800" text-anchor="middle" font-family="var(--font-sans)">${escapeHtml(box.name)}</text>`;
    });
  }

  // Heatmap radial translucent layer (underneath strings and notes for maximum legibility)
  if (heatmap) {
    for (let s = 0; s < numStrings; s++) {
      const y = stringY(s);
      for (let f = safeStart; f <= safeEnd; f++) {
        const val = heatmap[`${s}:${f}`] || 0;
        if (val <= 0) continue;
        const ratio = Math.min(1, val / maxHeat);
        if (ratio < 0.15) continue;
        const cx = fretCenterX(f);
        if (cx < 0) continue;
        const gradId = ratio > 0.7 ? `heatHigh_${safeId}` : ratio > 0.45 ? `heatMid_${safeId}` : `heatLow_${safeId}`;
        svg += `<ellipse cx="${cx}" cy="${y}" rx="20" ry="${(stringGap * 0.48).toFixed(1)}" fill="url(#${gradId})" opacity="${(0.45 + ratio * 0.55).toFixed(2)}"/>`;
      }
    }
  }

  // Nut or left fret boundary
  if (showNut) {
    const nutX = leftHanded ? boardRightX - 2 : boardLeftX - 5;
    svg += `<rect x="${nutX}" y="${boardTop - 1}" width="6.5" height="${boardFullH + 2}" rx="2" fill="var(--fretboard-nut)" stroke="var(--fret-wire)" stroke-width="0.8"/>`;
  } else {
    const borderX = leftHanded ? boardRightX - 1.5 : boardLeftX - 1.5;
    svg += `<rect x="${borderX}" y="${boardTop}" width="3" height="${boardFullH}" fill="var(--fret-wire)"/>`;
  }

  // Fret wires + inlays + crisp fret numbers
  for (let i = 1; i < fretXs.length; i++) {
    const f = firstBoardFret + i - 1;
    const x = fretXs[i];
    const cx = (fretXs[i - 1] + x) / 2;
    const isHighlightFret = markers.includes(f);

    svg += `<line x1="${x + 1.4}" y1="${boardTop}" x2="${x + 1.4}" y2="${boardTop + boardFullH}" stroke="var(--fretboard-shadow)" stroke-width="1.6"/>`;
    svg += `<rect x="${x - 1.3}" y="${boardTop}" width="2.6" height="${boardFullH}" rx="1" fill="var(--fret-wire)"/>`;

    if (isHighlightFret) {
      if (doubleMarkers.includes(f)) {
        svg += `<circle cx="${cx}" cy="${padTop + boardHeight * 0.27}" r="5.2" fill="var(--fretboard-inlay)"/>`;
        svg += `<circle cx="${cx}" cy="${padTop + boardHeight * 0.73}" r="5.2" fill="var(--fretboard-inlay)"/>`;
      } else {
        svg += `<circle cx="${cx}" cy="${padTop + boardHeight / 2}" r="5.8" fill="var(--fretboard-inlay)"/>`;
      }
    }

    if (!cagedBoxes) {
      svg += `<text x="${cx}" y="${boardTop - 6}" fill="${isHighlightFret ? 'var(--accent-primary)' : 'currentColor'}" fill-opacity="${isHighlightFret ? '1' : '0.68'}" font-size="10.5" font-weight="${isHighlightFret ? '800' : '600'}" text-anchor="middle" font-family="var(--font-mono)">${f}</text>`;
    }

    if (isHighlightFret) {
      svg += `<rect x="${cx - 12}" y="${boardTop + boardFullH + 6}" width="24" height="17" rx="4" fill="var(--accent-primary-soft)" stroke="var(--accent-primary-border)" stroke-width="1"/>`;
    }
    svg += `<text x="${cx}" y="${boardTop + boardFullH + 18}" fill="${isHighlightFret ? 'var(--accent-primary)' : 'currentColor'}" fill-opacity="${isHighlightFret ? '1' : '0.78'}" font-size="11" font-weight="${isHighlightFret ? '800' : '600'}" text-anchor="middle" font-family="var(--font-mono)">${f}</text>`;
  }

  // Open String "0" label
  if (showNut) {
    const openCx = fretCenterX(0);
    svg += `<text x="${openCx}" y="${boardTop + boardFullH + 18}" fill="currentColor" fill-opacity="0.78" font-size="10.5" font-weight="700" text-anchor="middle" font-family="var(--font-mono)">0</text>`;
    if (!cagedBoxes) {
      svg += `<text x="${openCx}" y="${boardTop - 6}" fill="currentColor" fill-opacity="0.68" font-size="9.5" font-weight="700" text-anchor="middle" font-family="var(--font-sans)">SOLTA</text>`;
    }
  }

  // Strings + tuning labels
  const strStartX = leftHanded ? boardLeftX : (boardLeftX - (showNut ? 36 : 0));
  const strEndX = leftHanded ? (boardRightX + (showNut ? 36 : 0)) : boardRightX;
  const labelX = leftHanded ? totalWidth - 14 : 14;
  for (let s = 0; s < numStrings; s++) {
    const y = stringY(s);
    const thickness = 1.1 + ((numStrings - 1 - s) / (numStrings - 1)) * 2.15;
    const isWound = s < numStrings - 2;
    svg += `<line x1="${strStartX}" y1="${y + 1}" x2="${strEndX}" y2="${y + 1}" stroke="var(--fretboard-shadow)" stroke-width="${thickness.toFixed(2)}"/>`;
    svg += `<line x1="${strStartX}" y1="${y}" x2="${strEndX}" y2="${y}" stroke="${isWound ? 'var(--fretboard-string-wound)' : 'var(--fretboard-string-plain)'}" stroke-opacity="0.78" stroke-width="${thickness.toFixed(2)}"/>`;
    svg += `<text x="${labelX}" y="${y + 4}" fill="currentColor" fill-opacity="0.88" font-size="12" font-weight="800" text-anchor="middle" font-family="var(--font-mono)">${escapeHtml(tuning.notes[s])}</text>`;
  }

  // Arpeggio / Shape Linking connectors
  if (linkPaths && linkPaths.length) {
    linkPaths.forEach((lk) => {
      const x1 = fretCenterX(lk.from.fret);
      const y1 = stringY(lk.from.stringIdx);
      const x2 = fretCenterX(lk.to.fret);
      const y2 = stringY(lk.to.stringIdx);
      if (x1 > 0 && x2 > 0) {
        const midX = (x1 + x2) / 2;
        const ctrlY = Math.min(y1, y2) - 14;
        svg += `<path d="M ${x1} ${y1} Q ${midX} ${ctrlY} ${x2} ${y2}" fill="none" stroke="var(--accent-primary)" stroke-width="2" stroke-dasharray="4 3" stroke-opacity="0.9"/>`;
      }
    });
  }

  // Interactive cells + Tactile Note Markers
  for (let s = 0; s < numStrings; s++) {
    const y = stringY(s);
    for (let f = safeStart; f <= safeEnd; f++) {
      if (f === 0 && !showNut) continue;
      const cx = fretCenterX(f);
      if (cx < 0) continue;

      const key = `${s}:${f}`;
      const pos = posMap.get(key);
      const isSelected = selSet.has(key);
      const midi = Theory.getFretMidi(s, f, tuning);
      if (midi === null) continue;
      const pc = Theory.mod12(midi);
      const isPlaying = activeMidi !== null && activeMidi === midi;

      let showDot = false;
      let intervalColor = 'var(--accent-secondary)';
      let label = Theory.pcToNote(pc, Theory.preferFlats);
      let isRoot = false;
      let isTarget = false;
      let isMutedPassing = false;

      if (displayMode === 'selected') {
        if (isSelected) {
          showDot = true;
          isRoot = true;
        }
      } else if (pos && !(displayMode === 'roots' && !pos.isRoot)) {
        showDot = true;
        isRoot = Boolean(pos.isRoot);
        isTarget = Boolean(pos.ring) && !isRoot;
        isMutedPassing = String(pos.customColor || '').toLowerCase() === '#334155';
        intervalColor = pos.customColor || pos.color || 'var(--accent-secondary)';
        if (displayMode === 'notes') label = pos.note ?? label;
        else if (displayMode === 'intervals') label = pos.short ?? label;
        else if (displayMode === 'degrees') label = pos.degree || pos.short || label;
        else if (displayMode === 'roots') label = pos.note ?? label;
      } else if (isSelected) {
        showDot = true;
        isRoot = true;
      }

      const safeLabel = String(label ?? '');
      const hitW = fretCellWidth(f);
      const noteName = Theory.pcToNote(pc, Theory.preferFlats);
      const cellDesc = `${noteName}, ${numStrings - s}ª corda, casa ${f}`;

      if (interactive) {
        svg += `<g class="fb-cell" tabindex="0" role="button" aria-label="${escapeHtml(cellDesc)}" data-s="${s}" data-f="${f}" data-midi="${midi}" data-pc="${pc}" style="cursor:pointer;">`;
        svg += `<title>${escapeHtml(noteName)} · ${numStrings - s}ª corda · Casa ${f}</title>`;
        svg += `<rect x="${(cx - hitW / 2).toFixed(1)}" y="${y - stringGap / 2 + 2}" width="${hitW.toFixed(1)}" height="${stringGap - 4}" fill="transparent"/>`;
      }

      if (showDot) {
        const radius = isRoot || isSelected ? 12.5 : 11;
        if (isPlaying) {
          svg += `<circle cx="${cx}" cy="${y}" r="${radius + 5}" fill="none" stroke="var(--accent-primary)" stroke-width="2.4" opacity="0.95"/>`;
        }

        if (isRoot || isSelected) {
          // Root / Selected: solid var(--accent-primary) fill + dark high-contrast text + subtle 1px inner border
          svg += `<circle cx="${cx}" cy="${y}" r="${radius}" fill="var(--accent-primary)" stroke="var(--fretboard-dot-stroke)" stroke-width="1.2"/>`;
          svg += `<circle cx="${cx}" cy="${y}" r="${radius - 1.2}" fill="none" stroke="var(--border-strong)" stroke-width="1"/>`;
          svg += `<text x="${cx}" y="${y + 3.6}" fill="var(--fretboard-root-text)" font-size="${safeLabel.length > 2 ? '8.5' : '10'}" font-weight="800" text-anchor="middle" font-family="var(--font-sans)" pointer-events="none">${escapeHtml(safeLabel)}</text>`;
        } else if (isTarget) {
          // Jam Mode Target Note: var(--accent-secondary) highlight + outer ring + 1px inner border
          svg += `<circle cx="${cx}" cy="${y}" r="${radius + 3}" fill="none" stroke="var(--accent-secondary)" stroke-width="1.6" stroke-opacity="0.85"/>`;
          svg += `<circle cx="${cx}" cy="${y}" r="${radius}" fill="var(--accent-secondary)" stroke="var(--fretboard-dot-stroke)" stroke-width="1.2"/>`;
          svg += `<circle cx="${cx}" cy="${y}" r="${radius - 1.2}" fill="none" stroke="var(--border-strong)" stroke-width="1"/>`;
          svg += `<text x="${cx}" y="${y + 3.6}" fill="var(--text-on-secondary)" font-size="${safeLabel.length > 2 ? '8.5' : '10'}" font-weight="800" text-anchor="middle" font-family="var(--font-sans)" pointer-events="none">${escapeHtml(safeLabel)}</text>`;
        } else if (isMutedPassing) {
          // Muted passing note in Jam Mode
          svg += `<circle cx="${cx}" cy="${y}" r="${radius - 0.5}" fill="var(--bg-surface)" fill-opacity="0.88" stroke="var(--border-strong)" stroke-width="1.4"/>`;
          svg += `<text x="${cx}" y="${y + 3.5}" fill="var(--text-secondary)" font-size="${safeLabel.length > 2 ? '8' : '9.5'}" font-weight="700" text-anchor="middle" font-family="var(--font-sans)" pointer-events="none">${escapeHtml(safeLabel)}</text>`;
        } else {
          // Scale / Chord note: var(--bg-surface) fill + 2px interval-colored border + 1px inner subtle border
          svg += `<circle cx="${cx}" cy="${y}" r="${radius}" fill="var(--bg-surface)" stroke="${intervalColor}" stroke-width="2"/>`;
          svg += `<circle cx="${cx}" cy="${y}" r="${radius - 1.5}" fill="none" stroke="var(--border-subtle)" stroke-width="1"/>`;
          svg += `<text x="${cx}" y="${y + 3.6}" fill="var(--text-primary)" font-size="${safeLabel.length > 2 ? '8.5' : '10'}" font-weight="800" text-anchor="middle" font-family="var(--font-sans)" pointer-events="none">${escapeHtml(safeLabel)}</text>`;
        }
      } else if (interactive) {
        svg += `<circle class="fb-hover-dot" cx="${cx}" cy="${y}" r="9" fill="var(--accent-primary)" fill-opacity="0"/>`;
      }

      if (interactive) {
        svg += `</g>`;
      }
    }
  }

  svg += `</svg>`;
  container.innerHTML = svg;

  if (interactive) {
    const triggerCell = (el) => {
      const sIdx = Number(el.dataset.s);
      const fret = Number(el.dataset.f);
      const midi = Number(el.dataset.midi);
      const pc = Number(el.dataset.pc);
      AudioEngine.playNote(midi, 1.3, 0, 0.82);
      Storage.recordFretHeat(sIdx, fret, 2);

      const circle = el.querySelector('circle:last-of-type');
      if (circle && typeof circle.animate === 'function') {
        circle.animate([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], { duration: 200 });
      }

      if (onFretClick) {
        onFretClick({
          stringIdx: sIdx,
          fret,
          midi,
          pc,
          note: Theory.pcToNote(pc, Theory.preferFlats),
        });
      }
    };

    container.querySelectorAll('.fb-cell').forEach((el) => {
      el.addEventListener('click', () => triggerCell(el));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerCell(el);
        }
      });
    });
  }

  return container.querySelector('svg');
}
