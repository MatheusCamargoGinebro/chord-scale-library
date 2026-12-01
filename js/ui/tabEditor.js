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
import { escapeHtml } from '../core/sanitize.js';

export const TAB_TECHNIQUES = [
  { id: '', short: 'Normal', label: 'Normal' },
  { id: 'h', short: 'h', label: 'Hammer-On (h)' },
  { id: 'p', short: 'p', label: 'Pull-Off (p)' },
  { id: 't', short: 't', label: 'Tapping (t)' },
  { id: 'pm', short: 'PM', label: 'Palm Mute (PM)' },
  { id: '/', short: '/', label: 'Slide Up In (/)' },
  { id: 'sd', short: '\\n', label: 'Slide Down In (\\n)' },
  { id: 'su', short: 'n/', label: 'Slide Up Out (n/)' },
  { id: '\\', short: 'n\\', label: 'Slide Down Out (n\\)' },
  { id: 'b', short: 'b', label: 'Bend (b)' },
  { id: 'r', short: 'r', label: 'Release (r)' },
  { id: '~', short: '~', label: 'Vibrato (~)' },
  { id: '~~', short: '~~', label: 'Vibrato Largo (~~)' },
  { id: 'nh', short: '<>', label: 'Harmônico (<n>)' },
  { id: 'ph', short: 'AH', label: 'Pinch Harm. ([n])' },
  { id: 'g', short: '(n)', label: 'Ghost Note ((n))' },
  { id: 'tr', short: 'tr', label: 'Trill (tr)' },
];

export const TAB_DURATIONS = [
  { val: 0.25, label: '1/16', title: 'Semicolcheia (1/4 tempo)' },
  { val: 0.5, label: '1/8', title: 'Colcheia (1/2 tempo)' },
  { val: 1, label: '1/4', title: 'Semínima (1 tempo)' },
  { val: 2, label: '1/2', title: 'Mínima (2 tempos)' },
  { val: 4, label: '1', title: 'Semibreve (4 tempos)' },
];

export const TAB_GAP_PRESETS = [0, 0.25, 0.5, 1];

export const TAB_MUTE_MODES = [
  {
    id: 'same_string',
    label: 'Mesma corda',
    title: 'Abafa automaticamente a nota anterior se a próxima nota tocada for na mesma corda',
  },
  {
    id: 'any_note',
    label: 'Qualquer nota',
    title: 'Abafa automaticamente a nota anterior se qualquer outra nota for tocada após ela',
  },
  {
    id: 'none',
    label: 'Sem abafamento',
    title: 'Não abafa notas automaticamente (apenas se definido pelo usuário em alguma técnica, como PM)',
  },
];

export function getTabMuteMode(tab) {
  const mode = tab?.muteMode;
  return TAB_MUTE_MODES.some((m) => m.id === mode) ? mode : 'same_string';
}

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
        muteMode: 'same_string',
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
    muteMode: 'same_string',
    cols: Array.from({ length: 8 }, () => ({ dur: 0.5, notes: {} })),
  };
}

/**
 * Returns top-to-bottom string labels (high e on top, low E/B on bottom).
 */
export function getTabStringLabels(tuning) {
  const names = (tuning?.notes || tuning?.noteNames || ['E', 'A', 'D', 'G', 'B', 'E']).slice().reverse();
  if (names.length >= 6 && names[0] === 'E') names[0] = 'e';
  return names;
}

export function getTabTotalBeats(tab) {
  const sum = (tab?.cols || []).reduce(
    (acc, c) => acc + (Number(c.dur) || 0.5) + Math.max(0, Number(c.gap) || 0),
    0
  );
  return Math.round(sum * 100) / 100;
}

export function formatDurationLabel(dur) {
  const num = Number(dur) || 0.5;
  const preset = TAB_DURATIONS.find((d) => Math.abs(d.val - num) < 0.005);
  if (preset) return preset.label;
  return `${Number(num.toFixed(2))}t`;
}

export function formatGapLabel(gap) {
  const num = Math.max(0, Number(gap) || 0);
  if (num < 0.005) return '';
  return `+${Number(num.toFixed(2))}t`;
}

export function cycleTabGap(currentGap) {
  const num = Math.max(0, Number(currentGap) || 0);
  const idx = TAB_GAP_PRESETS.findIndex((g) => Math.abs(g - num) < 0.005);
  if (idx >= 0) return TAB_GAP_PRESETS[(idx + 1) % TAB_GAP_PRESETS.length];
  // If coming from a custom Ctrl-recorded interval, a click clears it back to 0
  return 0;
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
 * supports h, p, t, PM, /n, \n, n/, n\, 9(11), (11)9, ~, ~~, 10~~\, /17~~, /17\, <12>, [7], (7), 7tr9, x.
 */
export function formatTabCellToken(note) {
  if (!note) return '';
  const f = String(note.fret);
  const t = note.tech || '';
  if (f === 'x' || f === 'X') return 'x';

  const vibStr = note.vib === 2 || t === '~~' ? '~~' : (note.vib === 1 || t === '~' ? '~' : '');
  const exitStr = note.exitSlide === 'up' || t === 'su'
    ? '/'
    : (note.exitSlide === 'down' || t === '\\' ? '\\' : '');

  const entryPrefix = note.entry === '/'
    ? '/'
    : (note.entry === 'sd' ? '\\' : (note.entry || ''));

  if (t === 'nh') return `<${f}>${vibStr}${exitStr}`;
  if (t === 'ph') return `[${f}]${vibStr}${exitStr}`;
  if (t === 'g') return `(${f})${vibStr}${exitStr}`;
  if (t === 'tr') return `${f}tr${Number.isFinite(Number(note.trillTo)) ? note.trillTo : Number(f) + 2}`;
  if (t === 'b' && Number.isFinite(Number(note.bendTo))) {
    return `${entryPrefix}${f}(${note.bendTo})${vibStr}${exitStr}`;
  }
  if (t === 'r' && Number.isFinite(Number(note.bendFrom))) {
    return `${entryPrefix}(${note.bendFrom})${f}${vibStr}${exitStr}`;
  }
  if (t === 'h') return `h${f}${vibStr}${exitStr}`;
  if (t === 'p') return `p${f}${vibStr}${exitStr}`;
  if (t === 't') return `t${f}${vibStr}${exitStr}`;
  if (t === '/') return `/${f}${vibStr}${exitStr}`;
  if (t === 'sd') return `\\${f}${vibStr}${exitStr}`;
  if (t === 'b') return `${entryPrefix}${f}b${vibStr}${exitStr}`;
  if (t === 'r') return `r${f}${vibStr}${exitStr}`;
  return `${f}${vibStr}${exitStr}`;
}

/**
 * Parses direct cell input typed by the user:
 * supports 0-24, x, h7, p5, t12, /17~~, \5, 13\, 10/, 10~~\, 9(11), 10(12)~, (11)9, 9b11, 11r9, <12>, [7], (7), 7tr9.
 */
export function parseDirectCellInput(rawStr, existingTech = '') {
  const s = (rawStr || '').trim();
  if (!s || s === '-' || s === '—') return null;
  if (s.toLowerCase() === 'x') return { fret: 'x', tech: '' };

  const parseTrailing = (tail = '') => {
    let vib = 0;
    let exitSlide = '';
    if (tail.includes('~~')) vib = 2;
    else if (tail.includes('~')) vib = 1;
    if (tail.includes('/')) exitSlide = 'up';
    else if (tail.includes('\\')) exitSlide = 'down';
    return { vib, exitSlide };
  };

  // Natural harmonic: <12>, <7>~
  const nh = s.match(/^<(\d{1,2})>(~{0,2}[\/\\]?)$/);
  if (nh) {
    const tr = parseTrailing(nh[2]);
    return { fret: Math.min(24, Number(nh[1])), tech: 'nh', ...tr };
  }

  // Pinch / Artificial harmonic: [7], [7]~~
  const ph = s.match(/^\[(\d{1,2})\](~{0,2}[\/\\]?)$/);
  if (ph) {
    const tr = parseTrailing(ph[2]);
    return { fret: Math.min(24, Number(ph[1])), tech: 'ph', ...tr };
  }

  // Trill: 7tr9
  const trill = s.match(/^(\d{1,2})tr(\d{1,2})$/i);
  if (trill) {
    return { fret: Math.min(24, Number(trill[1])), tech: 'tr', trillTo: Math.min(24, Number(trill[2])) };
  }

  // Bend with optional entry prefix + target fret + vibrato/exit slide:
  // e.g. 9(11), /7(9)\, \7(9)~~\, h7(9), 10(12)~, /7b9\
  const bendPar = s.match(/^([hpt\/\\]?)(\d{1,2})\((\d{1,2})\)(~{0,2}[\/\\]?)$/i);
  if (bendPar) {
    const entryRaw = bendPar[1];
    const entry = entryRaw === '\\' ? 'sd' : entryRaw.toLowerCase();
    const f = Math.min(24, Number(bendPar[2]));
    const to = Math.min(28, Number(bendPar[3]));
    const tr = parseTrailing(bendPar[4]);
    const isRelease = to < f;
    return {
      fret: isRelease ? Math.min(24, to) : f,
      tech: isRelease ? 'r' : 'b',
      ...(entry ? { entry } : {}),
      bendTo: isRelease ? undefined : to,
      bendFrom: isRelease ? f : undefined,
      ...tr,
    };
  }
  const bendB = s.match(/^([hpt\/\\]?)(\d{1,2})[b^](\d{1,2})(~{0,2}[\/\\]?)$/i);
  if (bendB) {
    const entryRaw = bendB[1];
    const entry = entryRaw === '\\' ? 'sd' : entryRaw.toLowerCase();
    const tr = parseTrailing(bendB[4]);
    return {
      fret: Math.min(24, Number(bendB[2])),
      tech: 'b',
      ...(entry ? { entry } : {}),
      bendTo: Math.min(28, Number(bendB[3])),
      ...tr,
    };
  }
  const bendPlain = s.match(/^([hpt\/\\]?)(\d{1,2})b(~{0,2}[\/\\]?)$/i);
  if (bendPlain) {
    const entryRaw = bendPlain[1];
    const entry = entryRaw === '\\' ? 'sd' : entryRaw.toLowerCase();
    const tr = parseTrailing(bendPlain[3]);
    return {
      fret: Math.min(24, Number(bendPlain[2])),
      tech: 'b',
      ...(entry ? { entry } : {}),
      ...tr,
    };
  }

  // Pre-bend & release: (11)9, (11)9~, 11r9
  const relPar = s.match(/^\((\d{1,2})\)(\d{1,2})(~{0,2}[\/\\]?)$/);
  if (relPar) {
    const tr = parseTrailing(relPar[3]);
    return { fret: Math.min(24, Number(relPar[2])), tech: 'r', bendFrom: Math.min(28, Number(relPar[1])), ...tr };
  }
  const relR = s.match(/^(\d{1,2})r(\d{1,2})(~{0,2}[\/\\]?)$/i);
  if (relR) {
    const tr = parseTrailing(relR[3]);
    return { fret: Math.min(24, Number(relR[2])), tech: 'r', bendFrom: Math.min(28, Number(relR[1])), ...tr };
  }

  // Standalone ghost note: (7)
  const ghost = s.match(/^\((\d{1,2})\)$/);
  if (ghost) {
    return { fret: Math.min(24, Number(ghost[1])), tech: 'g' };
  }

  // Prefix techniques: h7, p5, t12, /17~~, \5, /17\, r9
  const pref = s.match(/^([hptr\/\\])(\d{1,2})(~{0,2}[\/\\]?)$/i);
  if (pref) {
    const f = Math.min(24, Number(pref[2]));
    const tr = parseTrailing(pref[3]);
    const tech = pref[1] === '\\' ? 'sd' : pref[1].toLowerCase();
    return { fret: f, tech, ...tr };
  }

  // Trailing techniques on fret: 10~~\, 13\, 10/, 10~~, 9~, 7b
  const suf = s.match(/^(\d{1,2})(b|~{1,2}[\/\\]?|[\/\\])$/i);
  if (suf) {
    const f = Math.min(24, Number(suf[1]));
    const tail = suf[2].toLowerCase();
    if (tail === 'b') return { fret: f, tech: 'b' };
    const tr = parseTrailing(tail);
    let tech = '';
    if (tr.vib === 2) tech = '~~';
    else if (tr.vib === 1) tech = '~';
    else if (tr.exitSlide === 'up') tech = 'su';
    else if (tr.exitSlide === 'down') tech = '\\';
    return { fret: f, tech, ...tr };
  }

  const numOnly = s.match(/^(\d{1,2})$/);
  if (numOnly) {
    const f = Math.min(24, Number(numOnly[1]));
    return { fret: f, tech: existingTech || '' };
  }
  return undefined;
}

/**
 * Generates standard monospaced ASCII tablature, automatically wrapping long tabs into
 * clean 20-step stanzas so multi-solo tabs remain crisp and easy to read & copy.
 */
export function formatTabAscii(tab, tuning) {
  const labels = getTabStringLabels(tuning);
  const cols = tab?.cols || [];
  if (!cols.length) {
    return labels.map((lb) => `${lb.padEnd(2, ' ')}|-------|`).join('\n');
  }

  const CHUNK_SIZE = 20;
  const stanzas = [];

  for (let start = 0; start < cols.length; start += CHUNK_SIZE) {
    const chunk = cols.slice(start, start + CHUNK_SIZE);
    const colWidths = chunk.map((col) => {
      let w = 3;
      for (let s = 0; s < labels.length; s++) {
        const tok = formatTabCellToken(col.notes?.[s]);
        if (tok.length + 2 > w) w = tok.length + 2;
      }
      return w;
    });

    const hasPm = chunk.some((col) => Object.values(col.notes || {}).some((n) => n?.tech === 'pm'));
    const lines = [];

    if (hasPm) {
      let pmRow = '   ';
      chunk.forEach((col, ci) => {
        const w = colWidths[ci];
        const isPm = Object.values(col.notes || {}).some((n) => n?.tech === 'pm');
        pmRow += (isPm ? 'PM'.padEnd(w, ' ') : ' '.repeat(w));
      });
      lines.push(pmRow.trimEnd());
    }

    for (let s = 0; s < labels.length; s++) {
      let row = `${labels[s].padEnd(2, ' ')}|`;
      chunk.forEach((col, ci) => {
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
    stanzas.push(lines.join('\n'));
  }

  return stanzas.join('\n\n');
}

/**
 * Tokenizes one string's tab content into ordered note events with character positions.
 * Supports EVERY common real-world guitar tab syntax:
 * - Chained hammer-on / pull-off / tapping: 10p9p7, 7h8, 10h12p10, 8p6-8p6, t12
 * - Connected & chained slides: 5/6, 6\5, 8/10, 10/13\10, 13/15\13, 7/9\7, 10/13\8/10~~
 * - Slide-in & slide-out (up or down): /8, /17~~, 13\, 15\-, 8/--, 10/--, 15/17\, 17/18\, 10/13\
 * - Vibrato & wide vibrato + compound slide-out: 9~, 8~~, 10~~\, 13~~\, 15~~\, 13/15~~
 * - Parenthesis bends, releases & chains: 9(11), 7(8), 10(12)~, (11)9, 9(11)(12)(11)9, 9b11, 11r9
 * - Natural harmonics <12>, pinch harmonics [7], ghost notes (7), trills 7tr9, dead notes x
 */
function tokenizeTabStringLine(inner) {
  const events = [];
  let i = 0;
  const n = inner.length;
  let lastPitch = null;
  let lastEndPos = -99;

  const isDigit = (c) => c >= '0' && c <= '9';

  const readDigits = (idx) => {
    if (idx >= n || !isDigit(inner[idx])) return null;
    // Handle tightly packed notes like "0000" or "5577" without collapsing or dropping digits
    if (inner[idx] === '0') {
      return { val: 0, end: idx + 1 };
    }
    if (idx + 1 < n && isDigit(inner[idx + 1])) {
      const two = Number(inner.slice(idx, idx + 2));
      if (two <= 24) {
        // Only consume 2 digits if not followed by another digit, OR if it forms a realistic 2-digit fret
        if (idx + 2 >= n || !isDigit(inner[idx + 2])) {
          return { val: two, end: idx + 2 };
        }
      }
    }
    return { val: Number(inner[idx]), end: idx + 1 };
  };

  // Reads trailing vibrato (~ or ~~) AND trailing slide-out (/ or \ when NOT followed by a digit!)
  const readTrailingMods = (idx) => {
    let end = idx;
    let vib = 0;
    let exitSlide = '';
    while (end < n) {
      if (inner[end] === '~') {
        let tildeCount = 0;
        while (end < n && inner[end] === '~') { tildeCount++; end++; }
        vib = Math.max(vib, tildeCount >= 2 ? 2 : 1);
      } else if (inner[end] === '/' && !isDigit(inner[end + 1])) {
        exitSlide = 'up';
        end++;
      } else if (inner[end] === '\\' && !isDigit(inner[end + 1])) {
        exitSlide = 'down';
        end++;
      } else {
        break;
      }
    }
    return { vib, exitSlide, end };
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
      lastEndPos = i + 1;
      i++;
      continue;
    }

    // Natural harmonic: <12>, <7>~
    if (ch === '<') {
      const d = readDigits(i + 1);
      if (d && inner[d.end] === '>') {
        const mods = readTrailingMods(d.end + 1);
        events.push({
          pos: i,
          endPos: mods.end,
          note: { fret: Math.min(24, d.val), tech: 'nh', vib: mods.vib, exitSlide: mods.exitSlide },
        });
        lastPitch = d.val;
        lastEndPos = mods.end;
        i = mods.end;
        continue;
      }
      i++;
      continue;
    }

    // Pinch / Artificial harmonic: [7], [7]~~
    if (ch === '[') {
      const d = readDigits(i + 1);
      if (d && inner[d.end] === ']') {
        const mods = readTrailingMods(d.end + 1);
        events.push({
          pos: i,
          endPos: mods.end,
          note: { fret: Math.min(24, d.val), tech: 'ph', vib: mods.vib, exitSlide: mods.exitSlide },
        });
        lastPitch = d.val;
        lastEndPos = mods.end;
        i = mods.end;
        continue;
      }
      i++;
      continue;
    }

    // Prefix technique: h7, p5, t12, r10, /7, \5, s7/S7
    if ('hptr/\\sHPTRS'.includes(ch)) {
      const d = readDigits(i + 1);
      if (d) {
        const startPos = i;
        const isAdjacentChain = (startPos === lastEndPos && lastPitch !== null);
        let tech = ch === '\\' ? 'sd' : ch.toLowerCase();
        if (tech === 's') tech = (isAdjacentChain && d.val < lastPitch) ? 'sd' : '/';
        const slideFrom = (tech === '/' || tech === 'sd') && isAdjacentChain ? lastPitch : undefined;
        const bendFromChain = tech === 'r' && isAdjacentChain && lastPitch > d.val ? lastPitch : undefined;
        let end = d.end;

        // Check for immediate bend/release after prefix, e.g. /7(9)\, 11(9)
        if (inner[end] === '(') {
          const target = readDigits(end + 1);
          if (target && inner[target.end] === ')') {
            const mods = readTrailingMods(target.end + 1);
            const isRel = target.val < d.val;
            events.push({
              pos: startPos,
              endPos: mods.end,
              note: {
                fret: Math.min(24, isRel ? target.val : d.val),
                tech: isRel ? 'r' : 'b',
                entry: tech,
                ...(slideFrom !== undefined ? { slideFrom } : {}),
                ...(isRel ? { bendFrom: d.val } : { bendTo: target.val }),
                ...(mods.vib ? { vib: mods.vib } : {}),
                ...(mods.exitSlide ? { exitSlide: mods.exitSlide } : {}),
              },
            });
            lastPitch = target.val;
            lastEndPos = mods.end;
            i = mods.end;
            continue;
          }
        }
        if (inner[end] === 'b' || inner[end] === 'B' || inner[end] === '^') {
          const target = readDigits(end + 1);
          const mods = readTrailingMods(target ? target.end : end + 1);
          events.push({
            pos: startPos,
            endPos: mods.end,
            note: {
              fret: Math.min(24, d.val),
              tech: 'b',
              entry: tech,
              ...(slideFrom !== undefined ? { slideFrom } : {}),
              ...(target ? { bendTo: target.val } : {}),
              ...(mods.vib ? { vib: mods.vib } : {}),
              ...(mods.exitSlide ? { exitSlide: mods.exitSlide } : {}),
            },
          });
          lastPitch = target ? target.val : d.val + 2;
          lastEndPos = mods.end;
          i = mods.end;
          continue;
        }

        const mods = readTrailingMods(end);
        events.push({
          pos: startPos,
          endPos: mods.end,
          note: {
            fret: Math.min(24, d.val),
            tech,
            ...(slideFrom !== undefined ? { slideFrom } : {}),
            ...(bendFromChain !== undefined ? { bendFrom: bendFromChain } : {}),
            ...(mods.vib ? { vib: mods.vib } : {}),
            ...(mods.exitSlide ? { exitSlide: mods.exitSlide } : {}),
          },
        });
        lastPitch = d.val;
        lastEndPos = mods.end;
        i = mods.end;
        continue;
      }
      i++;
      continue;
    }

    // Parenthesis: pre-bend release "(11)9", multi-bend step "(12)", or standalone ghost note "(7)"
    if (ch === '(') {
      const startPos = i;
      const inside = readDigits(i + 1);
      if (inside && inner[inside.end] === ')') {
        const afterEnd = inside.end + 1;
        const after = readDigits(afterEnd);
        if (after && after.val < inside.val) {
          const mods = readTrailingMods(after.end);
          events.push({
            pos: startPos,
            endPos: mods.end,
            note: { fret: Math.min(24, after.val), tech: 'r', bendFrom: inside.val, vib: mods.vib, exitSlide: mods.exitSlide },
          });
          lastPitch = after.val;
          lastEndPos = mods.end;
          i = mods.end;
          continue;
        }
        const mods = readTrailingMods(afterEnd);
        const isChain = (startPos === lastEndPos && lastPitch !== null);
        if (isChain && inside.val > lastPitch) {
          events.push({
            pos: startPos,
            endPos: mods.end,
            note: { fret: Math.min(24, lastPitch), tech: 'b', bendTo: inside.val, vib: mods.vib, exitSlide: mods.exitSlide },
          });
          lastPitch = inside.val;
        } else if (isChain && inside.val < lastPitch) {
          events.push({
            pos: startPos,
            endPos: mods.end,
            note: { fret: Math.min(24, inside.val), tech: 'r', bendFrom: lastPitch, vib: mods.vib, exitSlide: mods.exitSlide },
          });
          lastPitch = inside.val;
        } else {
          // Standalone ghost note: (7)
          events.push({
            pos: startPos,
            endPos: mods.end,
            note: { fret: Math.min(24, inside.val), tech: 'g', vib: mods.vib, exitSlide: mods.exitSlide },
          });
          lastPitch = inside.val;
        }
        lastEndPos = mods.end;
        i = mods.end;
        continue;
      }
      i++;
      continue;
    }

    // Plain fret number (possibly followed by (11), b11, r9, tr9, ~, ~~, \, /, ~~\)
    const d = readDigits(i);
    if (d) {
      const startPos = i;
      let end = d.end;
      const fretVal = Math.min(24, d.val);

      // Trill: 7tr9
      if ((inner[end] === 't' || inner[end] === 'T') && (inner[end + 1] === 'r' || inner[end + 1] === 'R')) {
        const target = readDigits(end + 2);
        if (target) {
          events.push({
            pos: startPos,
            endPos: target.end,
            note: { fret: fretVal, tech: 'tr', trillTo: Math.min(24, target.val) },
          });
          lastPitch = fretVal;
          lastEndPos = target.end;
          i = target.end;
          continue;
        }
      }

      // Parenthesis bend/release: 9(11), 11(9), 10(12)~, 10(12)~~\
      if (inner[end] === '(') {
        const target = readDigits(end + 1);
        if (target && inner[target.end] === ')') {
          const mods = readTrailingMods(target.end + 1);
          const isRel = target.val < fretVal;
          events.push({
            pos: startPos,
            endPos: mods.end,
            note: {
              fret: Math.min(24, isRel ? target.val : fretVal),
              tech: isRel ? 'r' : 'b',
              bendTo: isRel ? undefined : target.val,
              bendFrom: isRel ? fretVal : undefined,
              vib: mods.vib,
              exitSlide: mods.exitSlide,
            },
          });
          lastPitch = target.val;
          lastEndPos = mods.end;
          i = mods.end;
          continue;
        }
      }

      // Bend: 9b11, 7^8, 7b
      if (inner[end] === 'b' || inner[end] === 'B' || inner[end] === '^') {
        const target = readDigits(end + 1);
        if (target) {
          const mods = readTrailingMods(target.end);
          events.push({
            pos: startPos,
            endPos: mods.end,
            note: { fret: fretVal, tech: 'b', bendTo: target.val, vib: mods.vib, exitSlide: mods.exitSlide },
          });
          lastPitch = target.val;
          lastEndPos = mods.end;
          i = mods.end;
          continue;
        }
        const mods = readTrailingMods(end + 1);
        events.push({
          pos: startPos,
          endPos: mods.end,
          note: { fret: fretVal, tech: 'b', vib: mods.vib, exitSlide: mods.exitSlide },
        });
        lastPitch = fretVal + 2;
        lastEndPos = mods.end;
        i = mods.end;
        continue;
      }

      // Release: 11r9
      if (inner[end] === 'r' || inner[end] === 'R') {
        const target = readDigits(end + 1);
        if (target) {
          const mods = readTrailingMods(target.end);
          events.push({
            pos: startPos,
            endPos: mods.end,
            note: { fret: Math.min(24, target.val), tech: 'r', bendFrom: fretVal, vib: mods.vib, exitSlide: mods.exitSlide },
          });
          lastPitch = target.val;
          lastEndPos = mods.end;
          i = mods.end;
          continue;
        }
      }

      // Trailing vibrato (~, ~~) and/or slide-out (\, /) such as 10~~\, 13\, 10/--, 8~~
      const mods = readTrailingMods(end);
      let tech = '';
      if (mods.vib === 2) tech = '~~';
      else if (mods.vib === 1) tech = '~';
      else if (mods.exitSlide === 'up') tech = 'su';
      else if (mods.exitSlide === 'down') tech = '\\';

      events.push({
        pos: startPos,
        endPos: mods.end,
        note: {
          fret: fretVal,
          tech,
          ...(mods.vib ? { vib: mods.vib } : {}),
          ...(mods.exitSlide ? { exitSlide: mods.exitSlide } : {}),
        },
      });
      lastPitch = fretVal;
      lastEndPos = mods.end;
      i = mods.end;
      continue;
    }

    i++;
  }

  return events;
}

/**
 * Splits multi-stanza ASCII tabs (including CifraClub / Ultimate Guitar dumps with lyrics,
 * chord names, section headers, and 5- or 6-line tab blocks) and parses ALL tab blocks in order!
 */
export function parseAsciiTab(asciiText, tuning) {
  const labels = getTabStringLabels(tuning);
  const strCount = labels.length;
  const allLines = (asciiText || '').split(/\r?\n/);

  const blocks = [];
  let currentBlock = [];
  let pendingPmLine = null;
  const isTabLine = (l) => /^\s*[A-Ga-g#b]{0,2}\s*\|/.test(l) && /[0-9xX\-]/.test(l);
  const isPmHeaderLine = (l) => /\bPM\b/i.test(l) && !isTabLine(l) && /^[\sPM.\-|_]+$/i.test(l);

  const flushBlock = () => {
    if (currentBlock.length >= 2) {
      blocks.push({ lines: currentBlock, pmLine: pendingPmLine });
    }
    currentBlock = [];
    pendingPmLine = null;
  };

  for (const raw of allLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      flushBlock();
      continue;
    }
    if (isPmHeaderLine(raw) && currentBlock.length === 0) {
      pendingPmLine = raw;
      continue;
    }
    if (isTabLine(trimmed)) {
      if (currentBlock.length >= strCount) {
        flushBlock();
      }
      currentBlock.push(raw);
    } else if (currentBlock.length >= 2) {
      flushBlock();
    } else {
      pendingPmLine = null;
    }
  }
  flushBlock();
  if (!blocks.length) return null;

  const mapLineStringIndex = (prefix, fallbackIdx, usedSet) => {
    const clean = (prefix || '').trim();
    if (!clean) return fallbackIdx;
    // Exact case match first (distinguishes high 'e' from low 'E')
    const exactIdx = labels.findIndex((lb, idx) => lb === clean && !usedSet.has(idx));
    if (exactIdx !== -1) return exactIdx;
    const ciIdx = labels.findIndex((lb, idx) => lb.toLowerCase() === clean.toLowerCase() && !usedSet.has(idx));
    if (ciIdx !== -1) return ciIdx;
    return fallbackIdx;
  };

  const allCols = [];

  for (const block of blocks) {
    const blockLines = block.lines.slice(0, strCount);
    const usedStrings = new Set();
    const firstBarRef = blockLines[0]?.indexOf('|') ?? 0;

    // Extract PM character ranges relative to the barline start
    const pmRanges = [];
    if (block.pmLine) {
      const pmBody = block.pmLine.slice(Math.max(0, firstBarRef + 1));
      const pmRegex = /PM[\.\-\s]*/gi;
      let m;
      while ((m = pmRegex.exec(pmBody)) !== null) {
        pmRanges.push({ start: m.index, end: m.index + Math.max(2, m[0].trimEnd().length) });
      }
    }
    const isPosPm = (pos, endPos) => {
      const center = (pos + endPos) / 2;
      return pmRanges.some((r) => center >= r.start - 1 && center <= r.end + 1);
    };

    const parsedLines = blockLines.map((rawLine, idx) => {
      const firstBar = rawLine.indexOf('|');
      const prefix = rawLine.slice(0, firstBar);
      const sIdx = blockLines.length < strCount
        ? mapLineStringIndex(prefix, idx, usedStrings)
        : idx;
      usedStrings.add(sIdx);
      let inner = rawLine.slice(firstBar + 1);
      // Only strip a trailing closing barline, preserving content after internal measure bars
      inner = inner.replace(/\|\s*$/, '');
      return { sIdx, inner };
    });

    const rawEvents = [];
    parsedLines.forEach(({ sIdx, inner }) => {
      const evs = tokenizeTabStringLine(inner);
      evs.forEach((ev) => {
        const note = { ...ev.note };
        if (!note.tech && isPosPm(ev.pos, ev.endPos)) {
          note.tech = 'pm';
        }
        rawEvents.push({ sIdx, pos: ev.pos, endPos: ev.endPos, note });
      });
    });

    if (!rawEvents.length) {
      const maxLen = Math.max(...parsedLines.map((u) => u.inner.length));
      const blankCount = Math.max(4, Math.min(16, Math.round(maxLen / 3)));
      for (let k = 0; k < blankCount; k++) allCols.push({ dur: 0.5, notes: {} });
      continue;
    }

    rawEvents.sort((a, b) => (a.pos - b.pos) || (a.sIdx - b.sIdx));

    const blockCols = [];
    for (const ev of rawEvents) {
      const prev = blockCols[blockCols.length - 1];
      // Merge into same chord column iff spans overlap horizontally and string slot is free
      const overlaps = prev && ev.pos < prev.endPos && prev.pos < ev.endPos;
      if (overlaps && prev.notes[ev.sIdx] === undefined) {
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

    for (let c = 0; c < blockCols.length; c++) {
      const cur = blockCols[c];
      const next = blockCols[c + 1];
      let dur = 0.5;
      if (next) {
        const gap = Math.max(0, next.pos - cur.endPos);
        if (gap === 0) dur = 0.25;
        else if (gap <= 2) dur = 0.5;
        else if (gap <= 6) dur = 1;
        else dur = 2;
      } else {
        dur = 1;
      }
      allCols.push({ dur, notes: cur.notes });
    }
  }

  return allCols.length ? allCols.slice(0, 512) : null;
}

/**
 * Compact playable TAB card preview (used inside Composer cards).
 */
export function renderTabCardPreviewHTML(tab, tuning, { activeCol = -1, cardKey = '' } = {}) {
  const labels = getTabStringLabels(tuning);
  const cols = tab?.cols || [];

  return `
    <div class="tab-visual-preview" data-tab-card-key="${escapeHtml(cardKey)}">
      <div class="tab-preview-grid" style="--tab-cols:${Math.max(1, cols.length)}">
        ${labels.map((lb, sIdx) => `
          <div class="tab-prev-row">
            <span class="tab-str-lbl">${escapeHtml(lb)}</span>
            <span class="tab-bar-pipe">|</span>
            <div class="tab-prev-cells">
              ${cols.map((col, cIdx) => {
                const note = col.notes?.[sIdx];
                const tok = formatTabCellToken(note);
                const isPm = note?.tech === 'pm';
                return `<span class="tab-prev-cell ${tok ? 'has-note' : ''} ${isPm ? 'is-pm' : ''} ${activeCol === cIdx ? 'is-now' : ''}" data-tcol="${cIdx}">${tok ? escapeHtml(tok) : '—'}</span>`;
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
 * Full-width ASCII TAB renderer for Stage Mode (Modo Palco).
 */
export function renderStageAsciiTabHTML(tab, tuning, { activeCol = -1, cardKey = '' } = {}) {
  const labels = getTabStringLabels(tuning);
  const cols = tab?.cols || [];
  if (!cols.length) {
    return `
      <div class="stage-tab-ascii" data-tab-card-key="${escapeHtml(cardKey)}">
        <div class="stage-tab-stanza">
          ${labels.map((lb) => `<div class="stage-tab-line"><span class="stage-tab-str">${escapeHtml(lb.padEnd(2, ' '))}</span><span class="stage-tab-pipe">|</span><span class="stage-tab-dash">----------------</span><span class="stage-tab-pipe">|</span></div>`).join('')}
        </div>
      </div>
    `;
  }

  const CHUNK_SIZE = 22;
  const stanzasHtml = [];

  for (let start = 0; start < cols.length; start += CHUNK_SIZE) {
    const chunk = cols.slice(start, start + CHUNK_SIZE);
    const colWidths = chunk.map((col) => {
      let w = 3;
      for (let s = 0; s < labels.length; s++) {
        const tok = formatTabCellToken(col.notes?.[s]);
        if (tok.length + 2 > w) w = tok.length + 2;
      }
      return w;
    });

    const hasPm = chunk.some((col) => Object.values(col.notes || {}).some((n) => n?.tech === 'pm'));
    const lines = [];

    if (hasPm) {
      let pmCells = '<span class="stage-tab-str">  </span><span class="stage-tab-pipe"> </span>';
      chunk.forEach((col, ci) => {
        const w = colWidths[ci];
        const isPm = Object.values(col.notes || {}).some((n) => n?.tech === 'pm');
        const globalCol = start + ci;
        if (isPm) {
          const padR = Math.max(0, w - 2);
          pmCells += `<span class="stage-tab-note stage-tab-pm ${activeCol === globalCol ? 'is-now' : ''}" data-tcol="${globalCol}">PM</span><span class="stage-tab-dash">${' '.repeat(padR)}</span>`;
        } else {
          pmCells += `<span class="stage-tab-dash">${' '.repeat(w)}</span>`;
        }
      });
      lines.push(`<div class="stage-tab-line stage-tab-pm-row">${pmCells}</div>`);
    }

    for (let s = 0; s < labels.length; s++) {
      let row = `<span class="stage-tab-str">${escapeHtml(labels[s].padEnd(2, ' '))}</span><span class="stage-tab-pipe">|</span>`;
      chunk.forEach((col, ci) => {
        const w = colWidths[ci];
        const note = col.notes?.[s];
        const tok = formatTabCellToken(note);
        const globalCol = start + ci;
        if (!tok) {
          row += `<span class="stage-tab-dash">${'-'.repeat(w)}</span>`;
        } else {
          const padLeft = Math.floor((w - tok.length) / 2);
          const padRight = w - tok.length - padLeft;
          const isPm = note?.tech === 'pm';
          if (padLeft > 0) row += `<span class="stage-tab-dash">${'-'.repeat(padLeft)}</span>`;
          row += `<span class="stage-tab-note ${isPm ? 'is-pm' : ''} ${activeCol === globalCol ? 'is-now' : ''}" data-tcol="${globalCol}">${escapeHtml(tok)}</span>`;
          if (padRight > 0) row += `<span class="stage-tab-dash">${'-'.repeat(padRight)}</span>`;
        }
      });
      row += '<span class="stage-tab-pipe">|</span>';
      lines.push(`<div class="stage-tab-line">${row}</div>`);
    }

    stanzasHtml.push(`<div class="stage-tab-stanza" data-stanza-start="${start}" data-stanza-end="${start + chunk.length - 1}">${lines.join('')}</div>`);
  }

  return `<div class="stage-tab-ascii" data-tab-card-key="${escapeHtml(cardKey)}">${stanzasHtml.join('')}</div>`;
}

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
  const muteMode = getTabMuteMode(tab);
  const ascii = formatTabAscii(tab, tuning);
  const safeEditorId = escapeHtml(String(editorId || 'tab-editor').replace(/[^a-zA-Z0-9_-]/g, ''));

  const rFrom = Math.max(1, Math.min(colCount, Number(rangeStart) || 1));
  const rTo = Math.max(rFrom, Math.min(colCount, Number(rangeEnd) || rFrom));
  const hasRangeSel = rTo > rFrom;

  return `
    <div class="tab-editor-panel subcard" id="${safeEditorId}">
      <div class="cadence-editor-head">
        <div class="tab-editor-title-wrap">
          <strong class="icon-label">${icon('tab', 15, 'text-gold')} Editor de Tablatura</strong>
          <input type="text" id="${safeEditorId}-title" class="input-control input-sm te-title-input" value="${escapeHtml(tab.title || 'Tab 1')}" placeholder="Nome da Tab..." aria-label="Nome da tablatura" style="max-width:200px;">
          <span class="badge badge-info te-stats-badge">${colCount} passos · ${totalBeats}t</span>
        </div>
        <div class="action-bar">
          <button type="button" class="btn btn-primary btn-xs te-play">${icon('play', 12)} Ouvir Tab</button>
          <button type="button" class="btn btn-ghost btn-xs te-close">${icon('close', 12)} Fechar</button>
        </div>
      </div>

      <div class="cadence-editor-row" style="margin-bottom:10px;">
        <div class="pb-field">
          <label class="pb-label" for="${safeEditorId}-tpl">Modelos Prontos</label>
          <select id="${safeEditorId}-tpl" class="select-control select-xs te-template-sel">
            <option value="">Carregar exemplo de riff...</option>
            ${TAB_TEMPLATES.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('')}
          </select>
        </div>

        <div class="pb-field">
          <span class="pb-label" title="Configuração geral desta tablatura para abafamento automático das notas ao tocar">Abafamento das Notas</span>
          <div class="te-mute-mode-group" role="radiogroup" aria-label="Abafamento das notas nesta tablatura">
            ${TAB_MUTE_MODES.map((m) => `
              <button type="button"
                class="pill-btn pill-xs te-mute-mode-btn ${muteMode === m.id ? 'active' : ''}"
                data-mute-mode="${escapeHtml(m.id)}"
                role="radio"
                aria-checked="${muteMode === m.id ? 'true' : 'false'}"
                title="${escapeHtml(m.title)}">${escapeHtml(m.label)}</button>
            `).join('')}
          </div>
        </div>

        <div class="action-bar">
          <button type="button" class="btn btn-secondary btn-xs te-add-col" title="Adicionar passo após o selecionado">${icon('plus', 12)} Passo</button>
          <button type="button" class="btn btn-ghost btn-xs te-dup-col" title="Duplicar passo selecionado">${icon('copy', 12)} Duplicar</button>
          <button type="button" class="btn btn-ghost btn-xs text-red te-del-col" ${colCount <= 1 ? 'disabled' : ''} title="Remover passo selecionado">${icon('minus', 12)} Remover Passo</button>
          <button type="button" class="btn btn-ghost btn-xs te-clear-all" title="Limpar todas as notas">${icon('rotateCcw', 12)} Limpar</button>
        </div>
      </div>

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
        <span class="te-rec-status" hidden></span>
        <span class="small muted-text te-rec-hint" style="margin-left:auto;">Segure <strong>Ctrl</strong>: <strong>segurar mouse</strong> define a nota · <strong>soltar mouse</strong> (com Ctrl) define o intervalo entre passos.</span>
      </div>

      <div class="tab-matrix-scroll">
        <div class="tab-matrix">
          <div class="tab-m-row tab-m-header">
            <div class="tab-m-str-head tab-m-str-head-stack">
              <span>Passo</span>
              <span>Nota</span>
              <span>Interv.</span>
            </div>
            <div class="tab-m-cells">
              ${cols.map((col, ci) => {
                const isPmCol = Object.values(col.notes || {}).some((n) => n?.tech === 'pm');
                const inRange = hasRangeSel && (ci + 1) >= rFrom && (ci + 1) <= rTo;
                const durLbl = formatDurationLabel(col.dur);
                const customDur = isCustomDuration(col.dur);
                const gapVal = Math.max(0, Number(col.gap) || 0);
                const gapLbl = formatGapLabel(gapVal);
                return `
                  <div class="tab-col-hdr-group ${ci === safeCol ? 'selected' : ''} ${inRange ? 'in-range' : ''} ${activeCol === ci ? 'is-now' : ''} ${gapVal > 0 ? 'has-gap' : ''}">
                    <button type="button"
                      class="tab-col-hdr ${ci === safeCol ? 'selected' : ''} ${inRange ? 'in-range' : ''} ${activeCol === ci ? 'is-now' : ''}"
                      data-te-colhdr="${ci}"
                      data-te-durcol="${ci}"
                      aria-label="Passo ${ci + 1}, duração ${durLbl}"
                      title="Clique na nota: alternar fração · Segure Ctrl + clique/segure mouse: grava nota; solte mouse (com Ctrl): grava intervalo">
                      <span class="tab-col-num-lbl">${ci + 1}${isPmCol ? ' <span class="tab-pm-tag">PM</span>' : ''}</span>
                      <span class="tab-col-dur-pill ${customDur ? 'is-custom' : ''}">${escapeHtml(durLbl)}</span>
                    </button>
                    <button type="button"
                      class="tab-col-gap-pill ${gapVal > 0 ? 'has-gap' : ''}"
                      data-te-gapcol="${ci}"
                      aria-label="Intervalo após passo ${ci + 1}: ${gapLbl || '0t'}"
                      title="${gapLbl ? `Intervalo após o passo ${ci + 1}: ${gapLbl} (clique para alternar ou zerar)` : 'Intervalo entre este passo e o próximo: 0t (clique para adicionar)'}">${escapeHtml(gapLbl || '0t')}</button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          ${labels.map((lb, sIdx) => `
            <div class="tab-m-row">
              <span class="tab-m-str-lbl">${escapeHtml(lb)}</span>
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
                      maxlength="10"
                      autocomplete="off"
                      spellcheck="false"
                      class="tab-cell-input ${tok ? 'has-note' : ''} ${isPm ? 'is-pm' : ''} ${isSel ? 'selected' : ''} ${inRange ? 'in-range' : ''} ${activeCol === ci ? 'is-now' : ''}"
                      data-te-str="${sIdx}"
                      data-te-col="${ci}"
                      value="${escapeHtml(tok)}"
                      placeholder="—"
                      aria-label="Corda ${escapeHtml(lb)}, Passo ${ci + 1}"
                      title="Digite casa (0–24, x) ou combinações como /7(9)\\, 10(12)~~\\, (11)9, h7, p5, <12>, [7]~~, 7tr9">
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="tab-inspector-box">
        <div class="tab-insp-row">
          <div class="pb-field" style="flex:1;">
            <span class="pb-label">Técnica / Articulação em <strong class="text-gold te-sel-cell-lbl">Corda ${escapeHtml(labels[safeStr])} · Passo ${safeCol + 1}</strong> <span class="muted-text" style="font-weight:500;">(clique em qualquer célula acima e digite o número da casa)</span></span>
            <div class="action-bar te-tech-bar">
              ${TAB_TECHNIQUES.map((t) => `
                <button type="button" class="pill-btn pill-xs te-tech-btn ${(curNote?.tech || '') === t.id ? 'active' : ''}" data-tech="${escapeHtml(t.id)}" ${!curNote ? 'disabled' : ''}>${escapeHtml(t.label)}</button>
              `).join('')}
              <button type="button" class="btn btn-ghost btn-xs text-red te-clear-cell" title="Apagar nota da célula selecionada">Apagar Célula</button>
            </div>
          </div>
        </div>
      </div>

      <div class="tab-ascii-section">
        <div class="card-header-row" style="margin-bottom:6px;">
          <div>
            <span class="field-label" style="margin:0;">Padrão TAB (ASCII) — Copie ou cole diretamente aqui para importar</span>
          </div>
          <div class="action-bar">
            <button type="button" class="btn btn-secondary btn-xs te-copy-ascii">${icon('copy', 12)} Copiar TAB</button>
          </div>
        </div>
        <textarea class="tab-ascii-editor mono-text" rows="${labels.length + 1}" spellcheck="false" aria-label="Tablatura ASCII editável (cole para importar automaticamente)">${escapeHtml(ascii)}</textarea>
      </div>
    </div>
  `;
}
