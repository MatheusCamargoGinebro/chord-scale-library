/**
 * Interactive Guitar Tablature (TAB / Riff) Editor, ASCII Formatter & Auto-Importer
 * Standard visual layout:
 * e |---3----|
 * B |---0----|
 * G |---0----|
 * D |---0----|
 * A |---2----|
 * E |---3----|
 * Features:
 * - New tabs start completely empty ("Tab 1", "Tab 2", ...)
 * - Direct click-and-type fret inputs in every string x step cell (0-24, x, arrow navigation)
 * - Per-step duration dropdown directly inside each column header (1, 2, 3, 4...)
 * - Copy / Cut / Paste ranges of steps (e.g., steps 2 to 14) across tabs
 * - Single live editable ASCII TAB area (instant copy + paste-to-import automatically)
 * - Guitar techniques: Hammer-On (h), Pull-Off (p), Tapping (t), Palm Mute (PM), Slide In (/), Slide Out (\), Bend (b), Vibrato (~)
 */

import { icon } from './icons.js';

export const TAB_TECHNIQUES = [
  { id: '', short: 'Normal', label: 'Normal' },
  { id: 'h', short: 'h', label: 'Hammer-On (h)' },
  { id: 'p', short: 'p', label: 'Pull-Off (p)' },
  { id: 't', short: 't', label: 'Tapping (t)' },
  { id: 'pm', short: 'PM', label: 'Palm Mute (PM)' },
  { id: '/', short: '/', label: 'Slide In (/)' },
  { id: '\\', short: '\\', label: 'Slide Out (\\)' },
  { id: 'b', short: 'b', label: 'Bend (b)' },
  { id: 'r', short: 'r', label: 'Release (r)' },
  { id: '~', short: '~', label: 'Vibrato (~)' },
];

export const TAB_DURATIONS = [
  { val: 0.25, label: '1/16', title: 'Semicolcheia (1/4 tempo)' },
  { val: 0.5, label: '1/8', title: 'Colcheia (1/2 tempo)' },
  { val: 1, label: '1/4', title: 'Semínima (1 tempo)' },
  { val: 2, label: '1/2', title: 'Mínima (2 tempos)' },
  { val: 4, label: '1', title: 'Semibreve (4 tempos)' },
];

export const TAB_TEMPLATES = [
  {
    id: 'open_g_arpeggio',
    name: 'Acorde G Aberto + Arpejo',
    cols: [
      { dur: 1, notes: { 0: { fret: 3, tech: '' }, 1: { fret: 0, tech: '' }, 2: { fret: 0, tech: '' }, 3: { fret: 0, tech: '' }, 4: { fret: 2, tech: '' }, 5: { fret: 3, tech: '' } } },
      { dur: 0.5, notes: { 3: { fret: 0, tech: '' } } },
      { dur: 0.5, notes: { 2: { fret: 0, tech: '' } } },
      { dur: 0.5, notes: { 1: { fret: 0, tech: '' } } },
      { dur: 0.5, notes: { 0: { fret: 3, tech: '' } } },
      { dur: 0.5, notes: { 1: { fret: 0, tech: '' } } },
      { dur: 0.5, notes: { 2: { fret: 0, tech: '' } } },
    ],
  },
  {
    id: 'rock_pm_riff',
    name: 'Rock Power Riff (Palm Mute)',
    cols: [
      { dur: 0.5, notes: { 4: { fret: 2, tech: '' }, 5: { fret: 0, tech: '' } } },
      { dur: 0.5, notes: { 5: { fret: 0, tech: 'pm' } } },
      { dur: 0.5, notes: { 5: { fret: 0, tech: 'pm' } } },
      { dur: 0.5, notes: { 4: { fret: 5, tech: '' }, 5: { fret: 3, tech: '' } } },
      { dur: 0.5, notes: { 5: { fret: 0, tech: 'pm' } } },
      { dur: 0.5, notes: { 4: { fret: 7, tech: '/' }, 5: { fret: 5, tech: '/' } } },
      { dur: 0.5, notes: { 4: { fret: 5, tech: '' }, 5: { fret: 3, tech: '' } } },
      { dur: 0.5, notes: { 5: { fret: 0, tech: 'pm' } } },
    ],
  },
  {
    id: 'legato_lick',
    name: 'Lick Hammer-On & Pull-Off (Am)',
    cols: [
      { dur: 0.5, notes: { 2: { fret: 5, tech: '' } } },
      { dur: 0.5, notes: { 2: { fret: 7, tech: 'h' } } },
      { dur: 0.5, notes: { 1: { fret: 5, tech: '' } } },
      { dur: 0.5, notes: { 1: { fret: 8, tech: 'h' } } },
      { dur: 0.5, notes: { 1: { fret: 5, tech: 'p' } } },
      { dur: 0.5, notes: { 2: { fret: 7, tech: 'b' } } },
      { dur: 0.5, notes: { 2: { fret: 5, tech: 'p' } } },
      { dur: 1, notes: { 3: { fret: 7, tech: '~' } } },
    ],
  },
  {
    id: 'blues_turnaround',
    name: 'Blues Turnaround (Slide + Vibrato)',
    cols: [
      { dur: 0.5, notes: { 2: { fret: 4, tech: '/' }, 0: { fret: 4, tech: '/' } } },
      { dur: 0.5, notes: { 2: { fret: 3, tech: '' }, 0: { fret: 3, tech: '' } } },
      { dur: 0.5, notes: { 2: { fret: 2, tech: '' }, 0: { fret: 2, tech: '' } } },
      { dur: 0.5, notes: { 2: { fret: 1, tech: '' }, 0: { fret: 0, tech: '' } } },
      { dur: 0.5, notes: { 4: { fret: 0, tech: '' } } },
      { dur: 0.5, notes: { 4: { fret: 1, tech: 'h' } } },
      { dur: 1, notes: { 4: { fret: 2, tech: '~' } } },
    ],
  },
  {
    id: 'tapping_arp',
    name: 'Tapping Arpeggio (Am)',
    cols: [
      { dur: 0.25, notes: { 0: { fret: 12, tech: 't' } } },
      { dur: 0.25, notes: { 0: { fret: 5, tech: 'p' } } },
      { dur: 0.25, notes: { 0: { fret: 8, tech: 'h' } } },
      { dur: 0.25, notes: { 0: { fret: 12, tech: 't' } } },
      { dur: 0.25, notes: { 0: { fret: 5, tech: 'p' } } },
      { dur: 0.25, notes: { 0: { fret: 8, tech: 'h' } } },
      { dur: 0.25, notes: { 0: { fret: 15, tech: 't' } } },
      { dur: 0.25, notes: { 0: { fret: 8, tech: 'p' } } },
      { dur: 0.5, notes: { 0: { fret: 12, tech: '\\' } } },
    ],
  },
];

/**
 * Creates a brand-new EMPTY tab item named "Tab X" (with 8 blank 1/8 steps).
 * If a templateId is explicitly passed (e.g. from presets or tests), fills with that template.
 */
export function createNewTabItem(tabNumberOrTemplate = 1) {
  if (typeof tabNumberOrTemplate === 'string') {
    const tpl = TAB_TEMPLATES.find((t) => t.id === tabNumberOrTemplate);
    if (tpl) {
      return {
        kind: 'tab',
        id: `tab_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        title: tpl.name,
        cols: tpl.cols.map((c) => ({
          dur: c.dur,
          notes: JSON.parse(JSON.stringify(c.notes)),
        })),
      };
    }
  }
  const num = Math.max(1, Number(tabNumberOrTemplate) || 1);
  return {
    kind: 'tab',
    id: `tab_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: `Tab ${num}`,
    cols: Array.from({ length: 8 }, () => ({ dur: 0.5, notes: {} })),
  };
}

/**
 * Returns top-to-bottom string labels (high e on top, low E/B on bottom).
 */
export function getTabStringLabels(tuning) {
  const names = (tuning?.noteNames || ['E', 'A', 'D', 'G', 'B', 'E']).slice().reverse();
  if (names.length >= 6 && names[0] === 'E') names[0] = 'e';
  return names;
}

export function getTabTotalBeats(tab) {
  const sum = (tab?.cols || []).reduce((acc, c) => acc + (Number(c.dur) || 0.5), 0);
  return Math.round(sum * 100) / 100;
}

export function formatDurationLabel(dur) {
  const num = Number(dur) || 0.5;
  const preset = TAB_DURATIONS.find((d) => Math.abs(d.val - num) < 0.005);
  if (preset) return preset.label;
  return `${Number(num.toFixed(2))}t`;
}

export function isCustomDuration(dur) {
  const num = Number(dur) || 0.5;
  return !TAB_DURATIONS.some((d) => Math.abs(d.val - num) < 0.005);
}

export function cycleTabDuration(currentDur) {
  const num = Number(currentDur) || 0.5;
  const idx = TAB_DURATIONS.findIndex((d) => Math.abs(d.val - num) < 0.005);
  if (idx >= 0) return TAB_DURATIONS[(idx + 1) % TAB_DURATIONS.length].val;
  // If coming from a custom Ctrl-held duration, snap to the next standard fraction above (or 1/16)
  const next = TAB_DURATIONS.find((d) => d.val > num);
  return next ? next.val : TAB_DURATIONS[0].val;
}

/**
 * Formats a single note object into standard guitar tab notation:
 * e.g. "3", "h7", "p5", "t12", "/7", "7\\", "7b", "9(11)", "10(12)~", "(11)9", "7~", "x".
 */
export function formatTabCellToken(note) {
  if (!note) return '';
  const f = String(note.fret);
  const t = note.tech || '';
  if (f === 'x' || f === 'X') return 'x';
  if (t === 'b' && Number.isFinite(Number(note.bendTo))) {
    return `${f}(${note.bendTo})${note.vib ? '~' : ''}`;
  }
  if (t === 'r' && Number.isFinite(Number(note.bendFrom))) {
    return `(${note.bendFrom})${f}${note.vib ? '~' : ''}`;
  }
  if (t === 'h') return `h${f}`;
  if (t === 'p') return `p${f}`;
  if (t === 't') return `t${f}`;
  if (t === '/') return `/${f}`;
  if (t === '\\') return `${f}\\`;
  if (t === 'b') return `${f}b${note.vib ? '~' : ''}`;
  if (t === 'r') return `r${f}`;
  if (t === '~') return `${f}~`;
  return f;
}

/**
 * Parses direct cell input typed by the user:
 * supports "5", "12", "x", "h7", "p5", "t12", "/9", "7\\", "7b", "7~", "9(11)", "10(12)~", "(11)9", "9b11", "11r9", "".
 */
export function parseDirectCellInput(rawStr, existingTech = '') {
  const s = (rawStr || '').trim();
  if (!s || s === '-' || s === '—') return null;
  if (s.toLowerCase() === 'x') return { fret: 'x', tech: '' };

  // Bend with target fret: "9(11)", "10(12)~", "9b11", "9b11~"
  const bendPar = s.match(/^(\d{1,2})\((\d{1,2})\)(~?)$/);
  if (bendPar) {
    const f = Math.min(24, Number(bendPar[1]));
    const to = Math.min(28, Number(bendPar[2]));
    return { fret: f, tech: to < f ? 'r' : 'b', bendTo: to >= f ? to : undefined, bendFrom: to < f ? f : undefined, vib: Boolean(bendPar[3]) };
  }
  const bendB = s.match(/^(\d{1,2})b(\d{1,2})(~?)$/i);
  if (bendB) {
    return { fret: Math.min(24, Number(bendB[1])), tech: 'b', bendTo: Math.min(28, Number(bendB[2])), vib: Boolean(bendB[3]) };
  }

  // Pre-bend & release: "(11)9", "(11)9~", "11r9"
  const relPar = s.match(/^\((\d{1,2})\)(\d{1,2})(~?)$/);
  if (relPar) {
    return { fret: Math.min(24, Number(relPar[2])), tech: 'r', bendFrom: Math.min(28, Number(relPar[1])), vib: Boolean(relPar[3]) };
  }
  const relR = s.match(/^(\d{1,2})r(\d{1,2})(~?)$/i);
  if (relR) {
    return { fret: Math.min(24, Number(relR[2])), tech: 'r', bendFrom: Math.min(28, Number(relR[1])), vib: Boolean(relR[3]) };
  }

  // Held bend target alone: "(12)"
  const soloPar = s.match(/^\((\d{1,2})\)(~?)$/);
  if (soloPar) {
    return { fret: Math.min(24, Number(soloPar[1])), tech: soloPar[2] ? '~' : 'b', vib: Boolean(soloPar[2]) };
  }

  const pref = s.match(/^([hptr\/])(\d{1,2})(~?)$/i);
  if (pref) {
    const f = Math.min(24, Number(pref[2]));
    return { fret: f, tech: pref[1].toLowerCase(), vib: Boolean(pref[3]) };
  }
  const suf = s.match(/^(\d{1,2})([\\b~])(~?)$/i);
  if (suf) {
    const f = Math.min(24, Number(suf[1]));
    return { fret: f, tech: suf[2].toLowerCase(), vib: suf[2] === '~' || Boolean(suf[3]) };
  }
  const numOnly = s.match(/^(\d{1,2})$/);
  if (numOnly) {
    const f = Math.min(24, Number(numOnly[1]));
    return { fret: f, tech: existingTech || '' };
  }
  return undefined; // Ignore incomplete/partial characters while typing
}

/**
 * Generates standard monospaced ASCII tablature:
 * e |---3---|--5---|
 * B |---0---|------|
 * ...
 */
export function formatTabAscii(tab, tuning) {
  const labels = getTabStringLabels(tuning);
  const cols = tab?.cols || [];
  if (!cols.length) {
    return labels.map((lb) => `${lb.padEnd(2, ' ')}|-------|`).join('\n');
  }

  const colWidths = cols.map((col) => {
    let w = 3;
    for (let s = 0; s < labels.length; s++) {
      const tok = formatTabCellToken(col.notes?.[s]);
      if (tok.length + 2 > w) w = tok.length + 2;
    }
    return w;
  });

  const hasPm = cols.some((col) => Object.values(col.notes || {}).some((n) => n?.tech === 'pm'));
  const lines = [];

  if (hasPm) {
    let pmRow = '   ';
    cols.forEach((col, ci) => {
      const w = colWidths[ci];
      const isPm = Object.values(col.notes || {}).some((n) => n?.tech === 'pm');
      pmRow += (isPm ? 'PM'.padEnd(w, ' ') : ' '.repeat(w));
    });
    lines.push(pmRow.trimEnd());
  }

  for (let s = 0; s < labels.length; s++) {
    let row = `${labels[s].padEnd(2, ' ')}|`;
    cols.forEach((col, ci) => {
      const w = colWidths[ci];
      const tok = formatTabCellToken(col.notes?.[s]);
      if (!tok) {
        row += '-'.repeat(w);
      } else {
        const padLeft = Math.floor((w - tok.length) / 2);
        const padRight = w - tok.length - padLeft;
        row += '-'.repeat(padLeft) + tok + '-'.repeat(padRight);
      }
    });
    row += '|';
    lines.push(row);
  }

  return lines.join('\n');
}

/**
 * Tokenizes one string's tab content into ordered note events with character positions.
 * Supports:
 * - Chained hammer-on / pull-off / slides: 10p9p7, 7h8, 10h12p10, 7/9, 9\7, /8, /12
 * - Parenthesis bends & releases: 9(11), 7(8), 10(12)~, (11)9, 9(11)(12)(11)9
 * - Standard b/r/~/x: 9b11, 11r9, 9~, 7b, x
 */
function tokenizeTabStringLine(inner) {
  const events = [];
  let i = 0;
  const n = inner.length;
  let lastPitch = null;

  const readDigits = (idx) => {
    let j = idx;
    while (j < n && inner[j] >= '0' && inner[j] <= '9') j++;
    if (j === idx) return null;
    const raw = inner.slice(idx, j);
    const val = Number(raw);
    if (!Number.isFinite(val) || val > 28) return null;
    return { val, end: j };
  };

  while (i < n) {
    const ch = inner[i];

    // Skip dashes, bars, spaces
    if (ch === '-' || ch === '|' || ch === ' ' || ch === '\t') {
      i++;
      continue;
    }

    // Dead note (x / X)
    if (ch === 'x' || ch === 'X') {
      events.push({ pos: i, endPos: i + 1, note: { fret: 'x', tech: '' } });
      lastPitch = null;
      i++;
      continue;
    }

    // Prefix technique: h7, p5, t12, /7, \7, s7
    if ('hpt/\\sHPT'.includes(ch)) {
      const d = readDigits(i + 1);
      if (d) {
        const startPos = i;
        let tech = ch.toLowerCase();
        if (tech === 's') tech = '/';
        let end = d.end;
        let vib = false;
        // Check for immediate bend after prefix, e.g. /10(12)~
        if (inner[end] === '(') {
          const target = readDigits(end + 1);
          if (target && inner[target.end] === ')') {
            end = target.end + 1;
            if (inner[end] === '~') { vib = true; end++; }
            events.push({
              pos: startPos,
              endPos: end,
              note: { fret: Math.min(24, d.val), tech: 'b', bendTo: target.val, vib },
            });
            lastPitch = target.val;
            i = end;
            continue;
          }
        }
        if (inner[end] === '~') { vib = true; end++; }
        events.push({
          pos: startPos,
          endPos: end,
          note: { fret: Math.min(24, d.val), tech, vib },
        });
        lastPitch = d.val;
        i = end;
        continue;
      }
      i++;
      continue;
    }

    // Pre-bend / multi-bend parenthesis: "(11)9", "(12)", "(11)9~"
    if (ch === '(') {
      const startPos = i;
      const inside = readDigits(i + 1);
      if (inside && inner[inside.end] === ')') {
        let end = inside.end + 1;
        // Check if immediately followed by a release fret number: e.g. "(11)9"
        const after = readDigits(end);
        if (after && after.val < inside.val) {
          end = after.end;
          let vib = false;
          if (inner[end] === '~') { vib = true; end++; }
          events.push({
            pos: startPos,
            endPos: end,
            note: { fret: Math.min(24, after.val), tech: 'r', bendFrom: inside.val, vib },
          });
          lastPitch = after.val;
          i = end;
          continue;
        }
        // Standalone step in a multi-bend chain like 9(11)(12)(11)9
        let vib = false;
        if (inner[end] === '~') { vib = true; end++; }
        if (lastPitch !== null && inside.val > lastPitch) {
          events.push({
            pos: startPos,
            endPos: end,
            note: { fret: Math.min(24, lastPitch), tech: 'b', bendTo: inside.val, vib },
          });
        } else if (lastPitch !== null && inside.val < lastPitch) {
          events.push({
            pos: startPos,
            endPos: end,
            note: { fret: Math.min(24, inside.val), tech: 'r', bendFrom: lastPitch, vib },
          });
        } else {
          events.push({
            pos: startPos,
            endPos: end,
            note: { fret: Math.min(24, inside.val), tech: vib ? '~' : '', vib },
          });
        }
        lastPitch = inside.val;
        i = end;
        continue;
      }
      i++;
      continue;
    }

    // Plain fret number (possibly followed by (11), b11, r9, b, ~, \)
    const d = readDigits(i);
    if (d) {
      const startPos = i;
      let end = d.end;
      const fretVal = Math.min(24, d.val);

      // Case A: Fret followed by parenthesis bend: "9(11)", "7(8)", "10(12)~"
      if (inner[end] === '(') {
        const target = readDigits(end + 1);
        if (target && inner[target.end] === ')') {
          end = target.end + 1;
          let vib = false;
          if (inner[end] === '~') { vib = true; end++; }
          events.push({
            pos: startPos,
            endPos: end,
            note: { fret: fretVal, tech: target.val < fretVal ? 'r' : 'b', bendTo: target.val >= fretVal ? target.val : undefined, bendFrom: target.val < fretVal ? fretVal : undefined, vib },
          });
          lastPitch = target.val;
          i = end;
          continue;
        }
      }

      // Case B: "9b11" or "11r9"
      if (inner[end] === 'b' || inner[end] === 'B' || inner[end] === '^') {
        const target = readDigits(end + 1);
        if (target) {
          end = target.end;
          let vib = false;
          if (inner[end] === '~') { vib = true; end++; }
          events.push({
            pos: startPos,
            endPos: end,
            note: { fret: fretVal, tech: 'b', bendTo: target.val, vib },
          });
          lastPitch = target.val;
          i = end;
          continue;
        }
        end++;
        let vib = false;
        if (inner[end] === '~') { vib = true; end++; }
        events.push({ pos: startPos, endPos: end, note: { fret: fretVal, tech: 'b', vib } });
        lastPitch = fretVal + 2;
        i = end;
        continue;
      }

      if (inner[end] === 'r' || inner[end] === 'R') {
        const target = readDigits(end + 1);
        if (target) {
          end = target.end;
          let vib = false;
          if (inner[end] === '~') { vib = true; end++; }
          events.push({
            pos: startPos,
            endPos: end,
            note: { fret: Math.min(24, target.val), tech: 'r', bendFrom: fretVal, vib },
          });
          lastPitch = target.val;
          i = end;
          continue;
        }
      }

      // Case C: Trailing slide out "\" (when NOT followed by a digit) or vibrato "~"
      if (inner[end] === '\\' && !(inner[end + 1] >= '0' && inner[end + 1] <= '9')) {
        end++;
        events.push({ pos: startPos, endPos: end, note: { fret: fretVal, tech: '\\' } });
        lastPitch = fretVal;
        i = end;
        continue;
      }

      if (inner[end] === '~') {
        end++;
        events.push({ pos: startPos, endPos: end, note: { fret: fretVal, tech: '~', vib: true } });
        lastPitch = fretVal;
        i = end;
        continue;
      }

      // Plain note
      events.push({ pos: startPos, endPos: end, note: { fret: fretVal, tech: '' } });
      lastPitch = fretVal;
      i = end;
      continue;
    }

    i++;
  }

  return events;
}

/**
 * Splits multi-stanza ASCII tabs (including 5-line or 6-line blocks) and parses ALL blocks in order!
 * Respects simultaneous vertical chords across different strings while keeping chained notes
 * on the same string (e.g. 10p9p7, 9(11)(12)(11)9) in distinct chronological steps with realistic rhythm durations.
 */
export function parseAsciiTab(asciiText, tuning) {
  const labels = getTabStringLabels(tuning);
  const strCount = labels.length;
  const allLines = (asciiText || '').split(/\r?\n/);

  // 1. Group lines into tab stanzas/blocks (split on blank lines or repeated string block)
  const blocks = [];
  let currentBlock = [];
  const isTabLine = (l) => /^\s*[A-Ga-g#b]{0,2}\s*\|/.test(l) && /[0-9xX\-]/.test(l);

  for (const raw of allLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (currentBlock.length >= 2) blocks.push(currentBlock);
      currentBlock = [];
      continue;
    }
    if (isTabLine(trimmed)) {
      if (currentBlock.length >= strCount) {
        blocks.push(currentBlock);
        currentBlock = [];
      }
      currentBlock.push(trimmed);
    } else if (currentBlock.length >= 2) {
      blocks.push(currentBlock);
      currentBlock = [];
    }
  }
  if (currentBlock.length >= 2) blocks.push(currentBlock);
  if (!blocks.length) return null;

  const allCols = [];

  for (const block of blocks) {
    const usable = block.slice(0, strCount).map((line) => {
      const firstBar = line.indexOf('|');
      const lastBar = line.lastIndexOf('|');
      const inner = lastBar > firstBar ? line.slice(firstBar + 1, lastBar) : line.slice(firstBar + 1);
      return inner;
    });

    // Collect all tokenized events across every string in this block
    const rawEvents = [];
    usable.forEach((inner, sIdx) => {
      const evs = tokenizeTabStringLine(inner);
      evs.forEach((ev) => rawEvents.push({ sIdx, pos: ev.pos, endPos: ev.endPos, note: ev.note }));
    });

    if (!rawEvents.length) {
      const maxLen = Math.max(...usable.map((u) => u.length));
      const blankCount = Math.max(4, Math.min(16, Math.round(maxLen / 3)));
      for (let k = 0; k < blankCount; k++) allCols.push({ dur: 0.5, notes: {} });
      continue;
    }

    // Sort events by character column position (and string index for determinism)
    rawEvents.sort((a, b) => (a.pos - b.pos) || (a.sIdx - b.sIdx));

    // Cluster simultaneous notes on DIFFERENT strings (within +/-1 char) into vertical chords,
    // while ALWAYS starting a new column if the SAME string already has a note in the current column!
    const blockCols = [];
    for (const ev of rawEvents) {
      const prev = blockCols[blockCols.length - 1];
      if (prev && Math.abs(ev.pos - prev.pos) <= 1 && prev.notes[ev.sIdx] === undefined) {
        prev.notes[ev.sIdx] = ev.note;
        prev.endPos = Math.max(prev.endPos, ev.endPos);
      } else {
        blockCols.push({
          pos: ev.pos,
          endPos: ev.endPos,
          notes: { [ev.sIdx]: ev.note },
        });
      }
    }

    // Estimate musical rhythm duration from spacing between consecutive events
    for (let c = 0; c < blockCols.length; c++) {
      const cur = blockCols[c];
      const next = blockCols[c + 1];
      let dur = 0.5;
      if (next) {
        const gap = Math.max(0, next.pos - cur.endPos);
        if (gap === 0) dur = 0.25;       // Immediate legato / chained bend: 10p9p7, 9(11)(12)(11)9
        else if (gap <= 2) dur = 0.5;    // Tight eighth notes: 7-7-7-7, 8-8-8-8
        else if (gap <= 6) dur = 1;      // Quarter note pause/sustain
        else dur = 2;                    // Long sustained note: 7---------10
      } else {
        dur = 1; // Final note of block rings cleanly
      }
      allCols.push({ dur, notes: cur.notes });
    }
  }

  return allCols.length ? allCols.slice(0, 128) : null;
}

/**
 * Compact playable TAB card preview (used inside Composer cards and Stage Mode).
 */
export function renderTabCardPreviewHTML(tab, tuning, { activeCol = -1, cardKey = '' } = {}) {
  const labels = getTabStringLabels(tuning);
  const cols = tab?.cols || [];

  return `
    <div class="tab-visual-preview" data-tab-card-key="${cardKey}">
      <div class="tab-preview-grid" style="--tab-cols:${Math.max(1, cols.length)}">
        ${labels.map((lb, sIdx) => `
          <div class="tab-prev-row">
            <span class="tab-str-lbl">${lb}</span>
            <span class="tab-bar-pipe">|</span>
            <div class="tab-prev-cells">
              ${cols.map((col, cIdx) => {
                const note = col.notes?.[sIdx];
                const tok = formatTabCellToken(note);
                const isPm = note?.tech === 'pm';
                return `<span class="tab-prev-cell ${tok ? 'has-note' : ''} ${isPm ? 'is-pm' : ''} ${activeCol === cIdx ? 'is-now' : ''}" data-tcol="${cIdx}">${tok || '—'}</span>`;
              }).join('')}
            </div>
            <span class="tab-bar-pipe">|</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

/**
 * Full Interactive Guitar Tablature Editor Panel (inline inside Composer section).
 * - Column headers edit step duration directly
 * - Direct click-and-type inputs in every cell (0-24, x)
 * - Copy/Cut/Paste step ranges (e.g., steps 2 to 14) across tabs
 * - Single live editable ASCII textarea (instant copy + automatic paste-to-import)
 */
export function renderTabEditorHTML({
  tab,
  tuning,
  selectedCell = { sIdx: 0, colIdx: 0 },
  rangeStart = 1,
  rangeEnd = 1,
  tabRangeClipboard = null,
  activeCol = -1,
  editorId = 'tab-editor',
}) {
  const labels = getTabStringLabels(tuning);
  const cols = tab.cols || [];
  const colCount = cols.length;
  const safeCol = Math.max(0, Math.min(colCount - 1, selectedCell?.colIdx || 0));
  const safeStr = Math.max(0, Math.min(labels.length - 1, selectedCell?.sIdx || 0));
  const curCol = cols[safeCol] || { dur: 0.5, notes: {} };
  const curNote = curCol.notes?.[safeStr] || null;
  const totalBeats = getTabTotalBeats(tab);
  const ascii = formatTabAscii(tab, tuning);

  const rFrom = Math.max(1, Math.min(colCount, Number(rangeStart) || 1));
  const rTo = Math.max(rFrom, Math.min(colCount, Number(rangeEnd) || rFrom));
  const hasRangeSel = rTo > rFrom;

  return `
    <div class="tab-editor-panel subcard" id="${editorId}">
      <div class="cadence-editor-head">
        <div class="tab-editor-title-wrap">
          <strong class="icon-label">${icon('tab', 15, 'text-gold')} Editor de Tablatura</strong>
          <input type="text" class="input-control input-sm te-title-input" value="${tab.title || 'Tab 1'}" placeholder="Nome da Tab..." style="max-width:200px;">
          <span class="badge badge-info te-stats-badge">${colCount} passos · ${totalBeats}t</span>
        </div>
        <div class="action-bar">
          <button type="button" class="btn btn-primary btn-xs te-play">${icon('play', 12)} Ouvir Tab</button>
          <button type="button" class="btn btn-ghost btn-xs te-close">${icon('close', 12)} Fechar</button>
        </div>
      </div>

      <!-- Toolbar: Presets + Column Actions -->
      <div class="cadence-editor-row" style="margin-bottom:10px;">
        <div class="pb-field">
          <label class="pb-label">Modelos Prontos</label>
          <select class="select-control select-xs te-template-sel">
            <option value="">Carregar exemplo de riff...</option>
            ${TAB_TEMPLATES.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}
          </select>
        </div>

        <div class="action-bar">
          <button type="button" class="btn btn-secondary btn-xs te-add-col" title="Adicionar passo após o selecionado">${icon('plus', 12)} Passo</button>
          <button type="button" class="btn btn-ghost btn-xs te-dup-col" title="Duplicar passo selecionado">${icon('copy', 12)} Duplicar</button>
          <button type="button" class="btn btn-ghost btn-xs text-red te-del-col" ${colCount <= 1 ? 'disabled' : ''} title="Remover passo selecionado">${icon('minus', 12)} Remover Passo</button>
          <button type="button" class="btn btn-ghost btn-xs te-clear-all" title="Limpar todas as notas">${icon('rotateCcw', 12)} Limpar</button>
        </div>
      </div>

      <!-- Range Copy / Cut / Paste Bar (e.g. Steps 2 to 14) -->
      <div class="tab-range-bar">
        <span class="pb-label" style="margin:0;">Trecho de Passos:</span>
        <label class="tab-range-lbl">De
          <input type="number" class="pb-num mono-text te-range-from" min="1" max="${colCount}" value="${rFrom}" aria-label="Passo inicial do trecho">
        </label>
        <label class="tab-range-lbl">até
          <input type="number" class="pb-num mono-text te-range-to" min="1" max="${colCount}" value="${rTo}" aria-label="Passo final do trecho">
        </label>
        <button type="button" class="btn btn-secondary btn-xs te-copy-range" title="Copiar passos ${rFrom} até ${rTo}">${icon('copy', 12)} Copiar Trecho</button>
        <button type="button" class="btn btn-ghost btn-xs te-cut-range" ${colCount <= 1 ? 'disabled' : ''} title="Cortar passos ${rFrom} até ${rTo}">${icon('scissors', 12)} Cortar Trecho</button>
        ${tabRangeClipboard ? `
          <button type="button" class="btn btn-gold-active btn-xs te-paste-range" title="Colar trecho após o passo ${safeCol + 1}">
            ${icon('clipboard', 12)} Colar Trecho (${tabRangeClipboard.cols.length}p após #${safeCol + 1})
          </button>
        ` : ''}
        <span class="small muted-text" style="margin-left:auto;">Clique na fração para alternar · <strong>Ctrl+Segurar</strong> (ou segurar Espaço) grava a duração exata e avança.</span>
      </div>

      <!-- Interactive Visual TAB Matrix (Header Duration Selector + Direct Type Cells) -->
      <div class="tab-matrix-scroll">
        <div class="tab-matrix">
          <!-- Step Number + Direct Duration Selector Row -->
          <div class="tab-m-row tab-m-header">
            <span class="tab-m-str-head">Passo</span>
            <div class="tab-m-cells">
              ${cols.map((col, ci) => {
                const isPmCol = Object.values(col.notes || {}).some((n) => n?.tech === 'pm');
                const inRange = hasRangeSel && (ci + 1) >= rFrom && (ci + 1) <= rTo;
                const durLbl = formatDurationLabel(col.dur);
                const customDur = isCustomDuration(col.dur);
                return `
                  <button type="button"
                    class="tab-col-hdr ${ci === safeCol ? 'selected' : ''} ${inRange ? 'in-range' : ''} ${activeCol === ci ? 'is-now' : ''}"
                    data-te-colhdr="${ci}"
                    data-te-durcol="${ci}"
                    aria-label="Passo ${ci + 1}, duração ${durLbl}"
                    title="Clique: alternar fração (1/16..1) · Ctrl+Segurar (ou segurar Espaço): gravar duração exata e avançar · Shift+Clique: selecionar trecho">
                    <span class="tab-col-num-lbl">${ci + 1}${isPmCol ? ' <span class="tab-pm-tag">PM</span>' : ''}</span>
                    <span class="tab-col-dur-pill ${customDur ? 'is-custom' : ''}">${durLbl}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <!-- String Rows (high e -> low E/B) with Direct Click-and-Type Cell Inputs -->
          ${labels.map((lb, sIdx) => `
            <div class="tab-m-row">
              <span class="tab-m-str-lbl">${lb}</span>
              <div class="tab-m-cells">
                ${cols.map((col, ci) => {
                  const note = col.notes?.[sIdx];
                  const tok = formatTabCellToken(note);
                  const isSel = sIdx === safeStr && ci === safeCol;
                  const isPm = note?.tech === 'pm';
                  const inRange = hasRangeSel && (ci + 1) >= rFrom && (ci + 1) <= rTo;
                  return `
                    <input type="text"
                      inputmode="text"
                      maxlength="8"
                      autocomplete="off"
                      spellcheck="false"
                      class="tab-cell-input ${tok ? 'has-note' : ''} ${isPm ? 'is-pm' : ''} ${isSel ? 'selected' : ''} ${inRange ? 'in-range' : ''} ${activeCol === ci ? 'is-now' : ''}"
                      data-te-str="${sIdx}"
                      data-te-col="${ci}"
                      value="${tok}"
                      placeholder="—"
                      aria-label="Corda ${lb}, Passo ${ci + 1}"
                      title="Digite a casa (0–24, x) ou técnica como 9(11), 10(12)~, (11)9, h7, p5, /7">
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Technique Inspector Strip (acts on selected cell) -->
      <div class="tab-inspector-box">
        <div class="tab-insp-row">
          <div class="pb-field" style="flex:1;">
            <label class="pb-label">Técnica / Articulação em <strong class="text-gold te-sel-cell-lbl">Corda ${labels[safeStr]} · Passo ${safeCol + 1}</strong> <span class="muted-text" style="font-weight:500;">(clique em qualquer célula acima e digite o número da casa)</span></label>
            <div class="action-bar te-tech-bar">
              ${TAB_TECHNIQUES.map((t) => `
                <button type="button" class="pill-btn pill-xs te-tech-btn ${(curNote?.tech || '') === t.id ? 'active' : ''}" data-tech="${t.id}" ${!curNote ? 'disabled' : ''}>${t.label}</button>
              `).join('')}
              <button type="button" class="btn btn-ghost btn-xs text-red te-clear-cell" title="Apagar nota da célula selecionada">Apagar Célula</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Single Live Editable ASCII View (Instant Copy + Auto Paste-to-Import!) -->
      <div class="tab-ascii-section">
        <div class="card-header-row" style="margin-bottom:6px;">
          <div>
            <span class="field-label" style="margin:0;">Padrão TAB (ASCII) — Copie ou cole diretamente aqui para importar</span>
          </div>
          <div class="action-bar">
            <button type="button" class="btn btn-secondary btn-xs te-copy-ascii">${icon('copy', 12)} Copiar TAB</button>
          </div>
        </div>
        <textarea class="tab-ascii-editor mono-text" rows="${labels.length + 1}" spellcheck="false" aria-label="Tablatura ASCII editável (cole para importar automaticamente)">${ascii}</textarea>
      </div>
    </div>
  `;
}
