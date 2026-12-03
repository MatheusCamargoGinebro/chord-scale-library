/**
 * Universal Cifra Club-Style Chord Sheet Parser, Transposer, Timeline Builder & Renderer
 * - Supports full Cifra Club notation: metadata (Tom, Capotraste), [Sections], Parte X de Y,
 *   complex Brazilian/international chords (D9(11), 7M, 7+, m7(b5), º/°, C/E, D4, etc.),
 *   and embedded ASCII guitar tablature blocks ([Tab - Solo] / E|---...---|)
 * - Builds a playable Stage Mode timeline (playing chords & embedded tabs while visually
 *   highlighting the active chord, active TAB column, and exact lyric phrase to sing)
 * - Column-preserving semitone transposition & 100% XSS-safe HTML/PDF rendering
 */

import { Theory } from '../core/theory.js';
import { escapeHtml } from '../core/sanitize.js';
import { parseAsciiTab, renderStageAsciiTabHTML } from './tabEditor.js';

const CHORD_FULL_RE = /^([A-G](?:#|b)?)((?:maj|min|dim|aug|sus|add|m(?!aj)|M|Δ|°|º|ø|\+|-|\d|#\d+|b\d+|\/(?:\d+[+\-]?|[#b]\d+)|\([#b+\-\d/,\s°ºa-zA-Z]+\))*)(?:\/([A-G](?:#|b)?))?$/;
const VALID_QUAL_RE = /^(?:(?:maj|min|dim|aug|sus|add|m|M|Δ|°|º|ø|\+|-)(?:\d+[+\-]?)?|\d+(?:M|°|º|ø|\+|-)?|[#b]\d+|\/(?:\d+[+\-]?|[#b]\d+)|\([#b+\-\d/,\s°ºa-zA-Z]+\))*$/;
const SEPARATOR_TOKEN_RE = /^(?:\|+|\-+|—+|~+|→|->|·|•|\*|,|\/|↓|↑|\.{2,}|\(?x?\d+x?\)?|\(\d+×\)|\[\d+x\]|N\.?C\.?|\((?:dedilhado|batida|passagem|riff|solo|arpejo|base|pausa|abafado)\))$/i;
const SECTION_LINE_RE = /^(\s*)\[([^\]]+)\](.*)$/;
const UNBRACKETED_SECTION_RE = /^(\s*)(Intro(?:dução|ducao)?|Primeira\s+Parte|Segunda\s+Parte|Terceira\s+Parte|Verso\s*\d*|Pr[eé]-?Refr[aã]o|Refr[aã]o(?:\s+Final)?|Ponte|Bridge|Chorus|Verse\s*\d*|Solo(?:\s*\d*)?|Interl[uú]dio|Final|Outro|Tab(?:\s*-\s*[^\n:]+)?)\s*:\s*(.*)$/i;
const META_LINE_RE = /^\s*(Tom|Capotraste|Capo|Afinação|Afinacao|Tuning|BPM|Andamento|Ritmo)\s*[:\-]\s*(.+)$/i;
const CAPO_FREE_RE = /^\s*(?:Capotraste|Capo)\s+(?:na\s+)?(\d{1,2})\s*[ªº°]?\s*(?:casa|fret)?\s*$/i;
const SUBLABEL_RE = /^\s*(?:Parte\s+\d+\s*(?:de|\/)\s*\d+|(?:Tab|Solo|Riff|Intro|Base|Variação|Variacao)\s*\d*\s*:?)\s*$/i;
const TAB_LINE_RE = /^\s*([A-Ga-g][#b]?)\s*\|+[\s\d\-–—hpbt\/\\~xX()^v|<>.*+\[\]]+$/;

/**
 * Cleans invisible clipboard characters, NBSPs, tabs, and unicode sharp/flat/pipe symbols
 * while preserving exact horizontal column spacing.
 */
function sanitizeSheetChars(rawText) {
  return String(rawText || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/\t/g, '    ')
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
    .replace(/｜/g, '|');
}

/**
 * Converts ChordPro inline chords (e.g. "Doente de [Cm]amor") into standard 2-line Cifra Club format.
 */
function expandChordProLine(line) {
  if (!line.includes('[') || !line.includes(']')) return null;
  // Do not touch lines that are purely a [Section] header (with or without inline chords)
  const secMatch = line.match(SECTION_LINE_RE);
  if (secMatch && !isChordToken(secMatch[2])) return null;

  const chordMarks = [];
  let lyricOut = '';
  let cursor = 0;
  const re = /\[([^\]]+)\]/g;
  let m;
  let validCount = 0;

  while ((m = re.exec(line))) {
    const inner = m[1].trim();
    if (!isChordToken(inner)) {
      lyricOut += line.slice(cursor, m.index + m[0].length);
      cursor = m.index + m[0].length;
      continue;
    }
    lyricOut += line.slice(cursor, m.index);
    chordMarks.push({ col: lyricOut.length, chord: inner });
    validCount++;
    cursor = m.index + m[0].length;
  }
  lyricOut += line.slice(cursor);

  // Only expand when there is at least one valid inline chord AND lyric text outside brackets
  if (!validCount || !lyricOut.trim()) return null;

  let chordLine = '';
  chordMarks.forEach(({ col, chord }) => {
    if (chordLine.length > col) {
      chordLine += ' ';
    } else {
      chordLine += ' '.repeat(col - chordLine.length);
    }
    chordLine += chord;
  });
  return [chordLine, lyricOut];
}

/**
 * Automatically cleans and normalizes pasted chord sheets (from Cifra Club, Ultimate Guitar,
 * Google Docs, Notion, PDFs, WhatsApp, or ChordPro) so every chord, section, and TAB is captured cleanly.
 */
export function normalizePastedChordSheet(rawText) {
  const cleaned = sanitizeSheetChars(rawText);
  const rawLines = cleaned.split('\n');
  const expanded = [];

  for (let i = 0; i < rawLines.length; i++) {
    let line = rawLines[i].replace(/\s+$/, '');

    // Normalize em/en dashes inside TAB lines into standard ASCII '-'
    if (TAB_LINE_RE.test(line)) {
      const barIdx = line.indexOf('|');
      const head = line.slice(0, barIdx + 1);
      const body = line.slice(barIdx + 1).replace(/[–—]/g, '-');
      expanded.push(`${head}${body}`);
      continue;
    }

    // Ensure a space after [Section] if chords are glued directly after ']' (e.g. "[Intro]G Bm")
    const gluedSec = line.match(/^(\s*\[[^\]]+\])(\S.*)$/);
    if (gluedSec && isChordLine(gluedSec[2])) {
      expanded.push(`${gluedSec[1]} ${gluedSec[2]}`);
      continue;
    }

    // Convert unbracketed section headers like "Intro: G  Bm  C  G" or "Refrão:"
    const unbSec = line.match(UNBRACKETED_SECTION_RE);
    if (unbSec && !META_LINE_RE.test(line)) {
      const [, sp, label, rest] = unbSec;
      const cleanRest = rest.trim();
      if (!cleanRest) {
        expanded.push(`${sp}[${label.trim()}]`);
        continue;
      }
      if (isChordLine(cleanRest)) {
        expanded.push(`${sp}[${label.trim()}] ${cleanRest}`);
        continue;
      }
    }

    // Expand inline ChordPro "[Cm]amor" syntax into 2-line Cifra Club alignment
    const cp = expandChordProLine(line);
    if (cp) {
      expanded.push(cp[0], cp[1]);
      continue;
    }

    expanded.push(line);
  }

  // Pass 2: Merge split single chord lines (caused by HTML <b> block-copying)
  // e.g. line A = "C" (len 1), line B = "               G" (indent 15 > len 1) -> "C              G"
  const merged = [];
  for (let i = 0; i < expanded.length; i++) {
    const cur = expanded[i];
    if (
      merged.length > 0
      && isChordLine(merged[merged.length - 1])
      && isChordLine(cur)
    ) {
      const prev = merged[merged.length - 1];
      const curIndent = (cur.match(/^(\s*)/)?.[1] || '').length;
      if (curIndent > prev.length) {
        merged[merged.length - 1] = prev + ' '.repeat(curIndent - prev.length) + cur.trimStart();
        continue;
      }
    }
    merged.push(cur);
  }

  // Pass 3: Collapse orphan blank lines placed directly between a chord line and its lyric line
  // (e.g. Google Docs / Notion / <p>-based web pages), while preserving stanza breaks (lyric -> blank -> chord)
  const compacted = [];
  for (let i = 0; i < merged.length; i++) {
    const line = merged[i];
    if (!line.trim()) {
      const prev = compacted[compacted.length - 1] ?? '';
      // Find next non-blank line
      let nextIdx = i + 1;
      while (nextIdx < merged.length && !merged[nextIdx].trim()) nextIdx++;
      const next = merged[nextIdx] ?? '';

      const prevIsChords = isChordLine(prev);
      const nextIsLyric = Boolean(next.trim())
        && !isChordLine(next)
        && !isTabLine(next)
        && !SECTION_LINE_RE.test(next)
        && !META_LINE_RE.test(next)
        && !CAPO_FREE_RE.test(next)
        && !SUBLABEL_RE.test(next);

      if (prevIsChords && nextIsLyric) {
        // Skip the blank line(s) between chord line and its lyric line
        i = nextIdx - 1;
        continue;
      }

      // Collapse 2+ consecutive blank lines into a single blank line
      if (compacted.length === 0 || !compacted[compacted.length - 1].trim()) {
        continue;
      }
      compacted.push('');
      continue;
    }
    compacted.push(line);
  }

  // Trim trailing empty lines
  while (compacted.length && !compacted[compacted.length - 1].trim()) {
    compacted.pop();
  }

  return compacted.join('\n');
}

/**
 * Normalizes a chord suffix string (after root, before slash bass) into a ChordEngine typeId.
 */
function suffixToTypeId(rawSuffix) {
  const raw = String(rawSuffix || '').trim();
  if (!raw) return 'maj';

  const s = raw
    .replace(/\s+/g, '')
    .replace(/º/g, '°')
    .replace(/7\+/g, 'maj7')
    .replace(/7M/g, 'maj7')
    .replace(/9M/g, 'maj9')
    .replace(/M7/g, 'maj7')
    .replace(/M9/g, 'maj9')
    .replace(/Δ7?/g, 'maj7')
    .replace(/min/gi, 'm')
    .replace(/5\+/g, '#5')
    .replace(/5-/g, 'b5')
    .replace(/9\+/g, '#9')
    .replace(/9-/g, 'b9')
    .replace(/11\+/g, '#11')
    .replace(/\(b5\)/gi, 'b5')
    .replace(/\(#5\)/gi, '#5')
    .replace(/\(#9\)/gi, '#9')
    .replace(/\(b9\)/gi, 'b9')
    .replace(/\(#11\)/gi, '#11')
    .replace(/\(11\)/gi, '11')
    .replace(/\(9\)/gi, 'add9')
    .replace(/\(4\)/gi, 'sus4')
    .replace(/\(6\)/gi, '6')
    .replace(/\(7\)/gi, '7')
    .replace(/\(13-?\)/gi, '13')
    .replace(/\(7M\)/gi, 'maj7')
    .replace(/\/b5/gi, 'b5')
    .replace(/\/#5/gi, '#5')
    .replace(/\/#9/gi, '#9')
    .replace(/\/b9/gi, 'b9')
    .replace(/\/#11/gi, '#11')
    .replace(/\/11/gi, '11')
    .replace(/\/13/gi, '13')
    .replace(/\/9/gi, '9')
    .replace(/\/4/gi, 'sus4');

  const directMap = {
    '': 'maj',
    M: 'maj',
    maj: 'maj',
    m: 'min',
    '-': 'min',
    '5': '5',
    sus2: 'sus2',
    '2': 'sus2',
    sus4: 'sus4',
    sus: 'sus4',
    '4': 'sus4',
    dim: 'dim',
    '°': 'dim7',
    dim7: 'dim7',
    '°7': 'dim7',
    aug: 'aug',
    '+': 'aug',
    '7': '7',
    maj7: 'maj7',
    m7: 'm7',
    '-7': 'm7',
    'm(maj7)': 'mMaj7',
    mmaj7: 'mMaj7',
    m7b5: 'm7b5',
    'ø': 'm7b5',
    'ø7': 'm7b5',
    '7sus4': '7sus4',
    '7/4': '7sus4',
    '7sus': '7sus4',
    '6': '6',
    m6: 'm6',
    add9: 'add9',
    '(add9)': 'add9',
    'm(add9)': 'madd9',
    madd9: 'madd9',
    '6/9': '69',
    '69': '69',
    '6add9': '69',
    '9': '9',
    '911': '11',
    '7/9': '9',
    '7add9': '9',
    maj9: 'maj9',
    maj7add9: 'maj9',
    m9: 'm9',
    m7add9: 'm9',
    '11': '11',
    m11: 'm11',
    m711: 'm11',
    '13': '13',
    '7/13': '13',
    '7#5': '7#5',
    '7+': 'maj7',
    '7b5': '7b5',
    '7b9': '7b9',
    '7#9': '7#9',
    'maj7#11': 'maj7#11',
  };

  if (Object.prototype.hasOwnProperty.call(directMap, s)) {
    return directMap[s];
  }

  if (/^m(?!aj)/i.test(s)) {
    if (s.includes('b5')) return 'm7b5';
    if (s.includes('maj7')) return 'mMaj7';
    if (s.includes('11')) return 'm11';
    if (s.includes('9')) return s.includes('add') ? 'madd9' : 'm9';
    if (s.includes('6')) return 'm6';
    if (s.includes('7')) return 'm7';
    return 'min';
  }
  if (s.includes('maj7') || s.includes('maj9')) {
    if (s.includes('#11')) return 'maj7#11';
    if (s.includes('9')) return 'maj9';
    return 'maj7';
  }
  if (s.includes('dim') || s.includes('°')) return s.includes('7') ? 'dim7' : 'dim';
  if (s.includes('aug') || s.includes('+')) return s.includes('7') ? '7#5' : 'aug';
  if (s.includes('sus4') || s.includes('(4/')) return s.includes('7') ? '7sus4' : 'sus4';
  if (s.includes('sus2')) return 'sus2';
  if (s.includes('13')) return '13';
  if (s.includes('11')) return '11';
  if (s.includes('#9')) return '7#9';
  if (s.includes('b9')) return '7b9';
  if (s.includes('#5')) return '7#5';
  if (s.includes('b5')) return '7b5';
  if (s.includes('9')) return s.includes('add') ? 'add9' : '9';
  if (s.includes('7')) return '7';
  if (s.includes('6')) return '6';
  return 'maj';
}

/**
 * Unwraps outer delimiters like (C7) or C7, without breaking internal parenthesized extensions like F#m7(b5) or D9(11).
 */
function unwrapChordToken(raw) {
  let lead = '';
  let trail = '';
  let core = String(raw || '').trim();
  const leadMatch = core.match(/^[(\[]+/);
  if (leadMatch) {
    lead = leadMatch[0];
    core = core.slice(lead.length);
  }
  const punctMatch = core.match(/[,.;:]+$/);
  if (punctMatch) {
    trail = punctMatch[0] + trail;
    core = core.slice(0, -punctMatch[0].length);
  }
  while (core.endsWith(')') && core.split(')').length > core.split('(').length) {
    trail = ')' + trail;
    core = core.slice(0, -1);
  }
  while (core.endsWith(']') && core.split(']').length > core.split('[').length) {
    trail = ']' + trail;
    core = core.slice(0, -1);
  }
  return { lead, core, trail };
}

/**
 * Checks whether a single whitespace-delimited token is a valid chord symbol.
 */
export function isChordToken(token) {
  const { core: clean } = unwrapChordToken(token);
  if (!clean || clean.length > 22) return false;
  const m = clean.match(CHORD_FULL_RE);
  if (!m) return false;
  const suffix = m[2] || '';
  if (suffix && !VALID_QUAL_RE.test(suffix)) return false;
  if (/^[a-z]{2,}$/.test(suffix) && !/^(?:maj|min|dim|aug|sus|add)$/i.test(suffix)) {
    return false;
  }
  return Theory.noteToPc(m[1]) !== null;
}

/**
 * Parses a chord token into { symbol, rootStr, rootPc, suffix, typeId, bassStr, bassPc }.
 */
export function parseChordSymbol(token) {
  const { core: clean } = unwrapChordToken(token);
  if (!isChordToken(clean)) return null;
  const m = clean.match(CHORD_FULL_RE);
  if (!m) return null;
  const rootStr = m[1];
  const suffix = m[2] || '';
  const bassStr = m[3] || '';
  const rootPc = Theory.noteToPc(rootStr);
  if (rootPc === null) return null;
  const bassPc = bassStr ? Theory.noteToPc(bassStr) : null;
  const typeId = suffixToTypeId(suffix);
  return {
    symbol: clean,
    rootStr,
    rootPc,
    suffix,
    typeId,
    bassStr,
    bassPc,
  };
}

/**
 * Checks whether a line is an ASCII guitar tablature string line (e.g. "E|---3---|").
 */
export function isTabLine(line) {
  const trimmed = String(line || '').trimEnd();
  if (!trimmed || trimmed.length < 4) return false;
  if (!TAB_LINE_RE.test(trimmed)) return false;
  // Must contain at least two dashes or digits after '|' to avoid matching random lyrics with pipes
  const barIdx = trimmed.indexOf('|');
  const body = trimmed.slice(barIdx + 1);
  return (body.match(/[\-\d]/g) || []).length >= 2;
}

/**
 * Determines whether an entire line is a Cifra Club chord line.
 */
export function isChordLine(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return false;
  if (isTabLine(trimmed)) return false;
  if (META_LINE_RE.test(trimmed) || CAPO_FREE_RE.test(trimmed)) return false;
  const parts = trimmed.split(/\s+/);
  let chordCount = 0;
  for (const part of parts) {
    if (SEPARATOR_TOKEN_RE.test(part)) continue;
    if (isChordToken(part)) {
      chordCount++;
    } else {
      return false;
    }
  }
  return chordCount > 0;
}

/**
 * Tokenizes a chord line preserving exact whitespace spans and character column offsets.
 */
function tokenizeChordSpan(text) {
  const tokens = [];
  const re = /(\s+)|(\S+)/g;
  let m;
  while ((m = re.exec(text))) {
    const startCol = m.index;
    if (m[1]) {
      tokens.push({ kind: 'space', text: m[1], startCol, endCol: startCol + m[1].length });
    } else {
      const raw = m[2];
      const { lead, core, trail } = unwrapChordToken(raw);
      const parsed = isChordToken(core) ? parseChordSymbol(core) : null;
      if (parsed) {
        let cursor = startCol;
        if (lead) {
          tokens.push({ kind: 'text', text: lead, startCol: cursor, endCol: cursor + lead.length });
          cursor += lead.length;
        }
        tokens.push({ kind: 'chord', text: core, parsed, startCol: cursor, endCol: cursor + core.length });
        cursor += core.length;
        if (trail) {
          tokens.push({ kind: 'text', text: trail, startCol: cursor, endCol: cursor + trail.length });
        }
      } else {
        tokens.push({ kind: 'text', text: raw, startCol, endCol: startCol + raw.length });
      }
    }
  }
  return tokens;
}

/**
 * Extracts Cifra Club header metadata (Tom, Capotraste, BPM) from raw sheet text.
 */
export function extractSheetMetadata(rawText) {
  const lines = sanitizeSheetChars(rawText).split('\n');
  const meta = { tone: null, capo: 0, capoLabel: null, bpm: null };
  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const m = line.match(META_LINE_RE);
    if (m) {
      const key = m[1].toLowerCase();
      const val = m[2].trim();
      if (key === 'tom') {
        meta.tone = val;
      } else if (key === 'capotraste' || key === 'capo') {
        meta.capoLabel = val;
        const num = val.match(/(\d{1,2})/);
        if (num) meta.capo = Math.max(0, Math.min(12, Number(num[1])));
      } else if (key === 'bpm' || key === 'andamento') {
        const num = val.match(/(\d{2,3})/);
        if (num) meta.bpm = Math.max(40, Math.min(220, Number(num[1])));
      }
      continue;
    }
    const cf = line.match(CAPO_FREE_RE);
    if (cf) {
      meta.capo = Math.max(0, Math.min(12, Number(cf[1])));
      meta.capoLabel = `${meta.capo}ª casa`;
    }
  }
  return meta;
}

/**
 * Parses a full Cifra Club-formatted chord sheet into structured blocks:
 * 'blank' | 'meta' | 'section' | 'sublabel' | 'tab' | 'chords' | 'lyric'.
 */
export function parseChordSheet(rawText) {
  const normalized = sanitizeSheetChars(rawText);
  const lines = normalized.split('\n');
  const blocks = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      blocks.push({ kind: 'blank', raw: '' });
      continue;
    }

    // 1. Metadata line (Tom:, Capotraste:, Afinação:, BPM:)
    const metaMatch = line.match(META_LINE_RE);
    if (metaMatch) {
      blocks.push({
        kind: 'meta',
        raw: line,
        key: metaMatch[1].trim(),
        value: metaMatch[2].trim(),
      });
      continue;
    }
    const capoFree = line.match(CAPO_FREE_RE);
    if (capoFree) {
      blocks.push({
        kind: 'meta',
        raw: line,
        key: 'Capotraste',
        value: `${capoFree[1]}ª casa`,
      });
      continue;
    }

    // 2. Embedded ASCII Guitar Tablature block (3..7 consecutive string lines)
    if (isTabLine(line)) {
      let end = i;
      while (end < lines.length && isTabLine(lines[end]) && end - i < 7) {
        end++;
      }
      if (end - i >= 3) {
        const tabLines = lines.slice(i, end).map((l) => l.trimEnd());
        // If immediately preceded by a chord line (e.g. "   C9   Em7" above E|---), attach it as context
        let contextChordsBlock = null;
        if (blocks.length && blocks[blocks.length - 1].kind === 'chords') {
          contextChordsBlock = blocks.pop();
        }
        // Check if preceded by a sublabel like "Parte 1 de 4"
        let title = 'Tab';
        const prev = blocks[blocks.length - 1];
        if (prev && prev.kind === 'sublabel') {
          title = prev.label;
        }
        blocks.push({
          kind: 'tab',
          raw: tabLines.join('\n'),
          tabLines,
          title,
          contextChords: contextChordsBlock,
        });
        i = end - 1;
        continue;
      }
    }

    // 3. [Section] header (with optional inline chords like "[Intro] G  Bm  C  G")
    const secMatch = line.match(SECTION_LINE_RE);
    if (secMatch) {
      const [, leadingSpace, label, trailing] = secMatch;
      const hasInlineChords = Boolean(trailing.trim()) && isChordLine(trailing);
      blocks.push({
        kind: 'section',
        raw: line,
        leadingSpace,
        label: label.trim(),
        trailing,
        hasInlineChords,
        tokens: hasInlineChords ? tokenizeChordSpan(trailing) : null,
      });
      continue;
    }

    // 4. Sub-label like "Parte 1 de 4"
    if (SUBLABEL_RE.test(trimmed)) {
      blocks.push({
        kind: 'sublabel',
        raw: line,
        label: trimmed,
      });
      continue;
    }

    // 5. Standalone chord line
    if (isChordLine(line)) {
      blocks.push({
        kind: 'chords',
        raw: line,
        tokens: tokenizeChordSpan(line),
      });
      continue;
    }

    // 6. Lyric / text line
    blocks.push({
      kind: 'lyric',
      raw: line,
    });
  }

  return blocks;
}

/**
 * Extracts unique [Section] labels (in order of appearance) from a chord sheet.
 */
export function extractSheetSectionLabels(rawText) {
  const blocks = parseChordSheet(rawText);
  const seen = new Set();
  const out = [];
  blocks.forEach((b) => {
    if (b.kind === 'section' && b.label && !seen.has(b.label)) {
      seen.add(b.label);
      out.push(b.label);
    }
  });
  return out;
}

/**
 * Extracts all unique chords (in order of first appearance) from a chord sheet.
 */
export function extractUniqueChords(rawText) {
  const blocks = parseChordSheet(rawText);
  const seen = new Set();
  const out = [];
  const collectTokens = (tokens) => {
    if (!tokens) return;
    tokens.forEach((tok) => {
      if (tok.kind === 'chord' && tok.parsed && !seen.has(tok.parsed.symbol)) {
        seen.add(tok.parsed.symbol);
        out.push(tok.parsed);
      }
    });
  };
  blocks.forEach((b) => {
    if (b.tokens) collectTokens(b.tokens);
    if (b.kind === 'tab' && b.contextChords?.tokens) collectTokens(b.contextChords.tokens);
  });
  return out;
}

/**
 * Extracts structured sections, chords AND embedded TABs from a pasted Cifra Club sheet
 * so users can populate Composer chord/tab cards automatically.
 */
export function extractSectionsFromSheet(rawText, tuning = null) {
  const blocks = parseChordSheet(rawText);
  const effectiveTuning = tuning || Theory.getTuning();
  const sections = [];
  let current = null;
  let rawSectionLabel = '';
  const occCounter = new Map();
  const nextOccKey = (secLbl, sym) => {
    const base = `${secLbl || '_'}::${sym}`;
    const n = occCounter.get(base) || 0;
    occCounter.set(base, n + 1);
    return `${base}::${n}`;
  };

  const ensureSection = (label = 'Verso') => {
    if (!current) {
      current = { type: label, chords: [] };
      sections.push(current);
    }
  };

  blocks.forEach((b) => {
    if (b.kind === 'section') {
      rawSectionLabel = b.label || '';
      current = { type: b.label || 'Verso', chords: [] };
      sections.push(current);
      if (b.tokens) {
        b.tokens.forEach((tok) => {
          if (tok.kind === 'chord' && tok.parsed) {
            current.chords.push({
              rootPc: tok.parsed.rootPc,
              type: tok.parsed.typeId,
              beats: 4,
              shapeIdx: 0,
              symbol: tok.text,
              occKey: nextOccKey(rawSectionLabel, tok.text),
            });
          }
        });
      }
      return;
    }
    if (b.kind === 'tab') {
      ensureSection('Solo');
      const parsedCols = parseAsciiTab(b.raw, effectiveTuning);
      if (Array.isArray(parsedCols) && parsedCols.length) {
        current.chords.push({
          id: `tab_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          kind: 'tab',
          title: b.title && b.title !== 'Tab' ? b.title : `${current.type} Tab`,
          cols: parsedCols,
        });
      }
      return;
    }
    if (b.kind === 'chords' && b.tokens) {
      ensureSection('Verso');
      b.tokens.forEach((tok) => {
        if (tok.kind === 'chord' && tok.parsed) {
          current.chords.push({
            rootPc: tok.parsed.rootPc,
            type: tok.parsed.typeId,
            beats: 4,
            shapeIdx: 0,
            symbol: tok.text,
            occKey: nextOccKey(rawSectionLabel, tok.text),
          });
        }
      });
    }
  });

  return sections.filter((s) => s.chords.length > 0);
}

/**
 * Builds a complete playable timeline for Stage Mode (Modo Palco):
 * - Chords & embedded TABs become playable audio events
 * - Pure lyric lines are silent, but paired with their governing chord events for visual teleprompter sync
 */
export function buildChordSheetTimeline(rawText, tuning = null) {
  const blocks = parseChordSheet(rawText);
  const meta = extractSheetMetadata(rawText);
  const effectiveTuning = tuning || Theory.getTuning();
  const events = [];

  // Map blockIdx -> { segments: [{ start, end, eventIdx }] } for lyric highlighting
  const lyricHighlights = new Map();
  // Map blockIdx -> eventIdx for click-to-jump on any lyric line (including unchorded lead-in lines)
  const lyricJumpEvents = new Map();
  // Map blockIdx -> eventIdx[] for chord/tab highlight
  const blockEvents = new Map();

  let currentSection = '';
  let pendingLeadLyrics = [];
  let pendingLeadBlocks = [];
  let lastChordEvent = null;
  const flushLeadBlocksTo = (evIdx) => {
    if (!pendingLeadBlocks.length || !Number.isInteger(evIdx)) return;
    pendingLeadBlocks.forEach((bIdx) => lyricJumpEvents.set(bIdx, evIdx));
    pendingLeadBlocks = [];
  };
  const occCounter = new Map();
  const nextOccKey = (secLbl, sym) => {
    const base = `${secLbl || '_'}::${sym}`;
    const n = occCounter.get(base) || 0;
    occCounter.set(base, n + 1);
    return `${base}::${n}`;
  };

  const findNextLyricText = (fromIdx) => {
    for (let j = fromIdx + 1; j < blocks.length; j++) {
      if (blocks[j].kind === 'lyric' && blocks[j].raw.trim()) {
        return blocks[j].raw.trim();
      }
      if (blocks[j].kind === 'section' || blocks[j].kind === 'tab') break;
    }
    return '';
  };

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];

    if (b.kind === 'section') {
      currentSection = b.label || '';
      pendingLeadLyrics = [];
      pendingLeadBlocks = [];
      lastChordEvent = null;

      // Detect simultaneous [Solo] (chord-only backing section) immediately followed by [Tab - Solo] (lead solo tabs)!
      if (/\b(solo|base|intro|riff)\b/i.test(currentSection) && !/\btab\b/i.test(currentSection)) {
        // Scan forward within this section: must contain ONLY chords/blanks/sublabels (zero lyrics, zero tabs)
        let scan = i + 1;
        let hasLyricsInBacking = false;
        let hasTabsInBacking = false;
        const backingTokenRefs = [];
        if (b.hasInlineChords && b.tokens) {
          b.tokens.forEach((tok) => {
            if (tok.kind === 'chord' && tok.parsed) backingTokenRefs.push({ tok, blockIdx: i });
          });
        }
        while (scan < blocks.length && blocks[scan].kind !== 'section') {
          const sb = blocks[scan];
          if (sb.kind === 'chords' && sb.tokens) {
            sb.tokens.forEach((tok) => {
              if (tok.kind === 'chord' && tok.parsed) backingTokenRefs.push({ tok, blockIdx: scan });
            });
          } else if (sb.kind === 'lyric' && sb.raw.trim()) {
            hasLyricsInBacking = true;
            break;
          } else if (sb.kind === 'tab') {
            hasTabsInBacking = true;
            break;
          }
          scan++;
        }

        // Check if the immediately following section is a [Tab ...] section with 1+ TAB blocks
        if (!hasLyricsInBacking && !hasTabsInBacking && backingTokenRefs.length > 0 && scan < blocks.length && blocks[scan].kind === 'section' && /\btab\b/i.test(blocks[scan].label || '')) {
          let tabScan = scan + 1;
          const soloTabBlocks = [];
          while (tabScan < blocks.length && blocks[tabScan].kind !== 'section') {
            const tb = blocks[tabScan];
            if (tb.kind === 'tab') {
              const parsedCols = parseAsciiTab(tb.raw, effectiveTuning);
              if (Array.isArray(parsedCols) && parsedCols.length) {
                soloTabBlocks.push({ block: tb, blockIdx: tabScan, cols: parsedCols });
              }
            } else if (tb.kind === 'lyric' && tb.raw.trim()) {
              // Stop if lyrics resume after the tab parts
              break;
            } else if (tb.kind === 'chords') {
              break;
            }
            tabScan++;
          }

          if (soloTabBlocks.length > 0) {
            const eventIdx = events.length;
            const backingChords = backingTokenRefs.map(({ tok, blockIdx }, subChordIdx) => {
              const occKey = nextOccKey(currentSection, tok.text);
              tok.eventIdx = eventIdx;
              tok.subChordIdx = subChordIdx;
              tok.sectionLabel = currentSection;
              tok.occKey = occKey;
              if (!blockEvents.has(blockIdx)) blockEvents.set(blockIdx, []);
              blockEvents.get(blockIdx).push(eventIdx);
              return {
                symbol: tok.text,
                parsed: tok.parsed,
                sectionLabel: currentSection,
                occKey,
                blockIdx,
                subChordIdx,
              };
            });

            const tabs = soloTabBlocks.map(({ block, blockIdx, cols }, subTabIdx) => {
              block.eventIdx = eventIdx;
              block.subTabIdx = subTabIdx;
              block.parsedTab = { cols };
              blockEvents.set(blockIdx, [eventIdx]);
              return {
                title: block.title || `Parte ${subTabIdx + 1}`,
                blockIdx,
                subTabIdx,
                tab: {
                  id: `sheet_solo_tab_${eventIdx}_${subTabIdx}`,
                  kind: 'tab',
                  title: block.title || `Parte ${subTabIdx + 1}`,
                  cols,
                },
              };
            });

            const tabSecLabel = blocks[scan].label || 'Tab - Solo';
            events.push({
              eventIdx,
              kind: 'solo_layer',
              symbol: backingChords[0].symbol,
              parsed: backingChords[0].parsed,
              capo: meta.capo,
              sectionLabel: `${currentSection} + ${tabSecLabel}`,
              backingSectionLabel: currentSection,
              backingChords,
              tabs,
              lyricLine: `Base: ${backingChords.map((c) => c.symbol).join(' · ')}`,
              lyricBefore: '',
              lyricActive: '',
              lyricAfter: '',
              carryoverText: '',
              leadLyrics: '',
              nextLyricLine: findNextLyricText(tabScan - 1),
              blockIdx: i,
              lyricBlockIdx: -1,
              lyricBlockIndices: [],
              segments: [],
            });

            currentSection = tabSecLabel;
            i = tabScan - 1;
            continue;
          }
        }
      }

      if (b.hasInlineChords && b.tokens) {
        const chordTokens = b.tokens.filter((t) => t.kind === 'chord' && t.parsed);
        const evIds = [];
        const baseEventIdx = events.length;
        const inlineLineChords = chordTokens.map((tok, tIdx) => ({
          eventIdx: baseEventIdx + tIdx,
          symbol: tok.text,
          startCol: Math.max(0, tok.startCol),
        }));
        chordTokens.forEach((tok) => {
          const eventIdx = events.length;
          const occKey = nextOccKey(currentSection, tok.text);
          tok.eventIdx = eventIdx;
          tok.sectionLabel = currentSection;
          tok.occKey = occKey;
          evIds.push(eventIdx);
          const ev = {
            eventIdx,
            kind: 'chord',
            symbol: tok.text,
            parsed: tok.parsed,
            startCol: Math.max(0, tok.startCol),
            capo: meta.capo,
            sectionLabel: currentSection,
            occKey,
            lyricLine: '',
            lyricRaw: '',
            lineChords: inlineLineChords,
            carryoverLines: [],
            lyricBefore: '',
            lyricActive: '',
            lyricAfter: '',
            carryoverText: '',
            leadLyrics: '',
            nextLyricLine: findNextLyricText(i),
            blockIdx: i,
            lyricBlockIdx: -1,
            lyricBlockIndices: [],
            segments: [],
          };
          events.push(ev);
          lastChordEvent = ev;
        });
        blockEvents.set(i, evIds);
      }
      continue;
    }

    if (b.kind === 'tab') {
      const parsedCols = parseAsciiTab(b.raw, effectiveTuning);
      const contextNames = (b.contextChords?.tokens || [])
        .filter((t) => t.kind === 'chord')
        .map((t) => t.text);
      if (Array.isArray(parsedCols) && parsedCols.length) {
        const eventIdx = events.length;
        b.eventIdx = eventIdx;
        b.parsedTab = { cols: parsedCols };
        blockEvents.set(i, [eventIdx]);
        events.push({
          eventIdx,
          kind: 'tab',
          title: b.title || 'Tab',
          contextChords: contextNames,
          tab: {
            id: `sheet_tab_${i}`,
            kind: 'tab',
            title: b.title || 'Tab',
            cols: parsedCols,
          },
          capo: meta.capo,
          sectionLabel: currentSection || 'Tab',
          lyricLine: contextNames.length ? `Acordes base: ${contextNames.join('  ·  ')}` : `Tablatura (${b.title || 'Solo'})`,
          lyricBefore: '',
          lyricActive: b.title || 'Tab',
          lyricAfter: '',
          carryoverText: '',
          leadLyrics: '',
          nextLyricLine: findNextLyricText(i),
          blockIdx: i,
          lyricBlockIdx: -1,
          lyricBlockIndices: [],
          segments: [],
        });
      }
      pendingLeadLyrics = [];
      pendingLeadBlocks = [];
      lastChordEvent = null;
      continue;
    }

    if (b.kind === 'chords' && b.tokens) {
      const chordTokens = b.tokens.filter((t) => t.kind === 'chord' && t.parsed);
      const nextBlock = blocks[i + 1];
      const hasPairedLyric = nextBlock && nextBlock.kind === 'lyric' && Boolean(nextBlock.raw.trim());
      const lyricRaw = hasPairedLyric ? nextBlock.raw : '';
      const nextLyric = findNextLyricText(hasPairedLyric ? i + 1 : i);
      const leadText = pendingLeadLyrics.slice(-2).join(' · ');
      pendingLeadLyrics = [];

      const segments = [];
      const evIds = [];
      const baseEventIdx = events.length;
      const lineChords = chordTokens.map((tok, tIdx) => ({
        eventIdx: baseEventIdx + tIdx,
        symbol: tok.text,
        startCol: Math.max(0, tok.startCol),
      }));

      const len = lyricRaw.length;
      // Character-exact column boundary (por letra, sem snap de palavra!)
      const getCharBoundary = (col, isFirstChord = false) => {
        const p = Math.max(0, Math.min(len, col));
        if (isFirstChord && p <= 2) return 0;
        return p;
      };

      // Cross-line carryover: if this line's first chord starts at column >= 3 (e.g.
      // "All I can say is it was" with C over "was", or "Like   passing notes" with C over "passing"),
      // the exact prefix characters belong to the preceding chord in the same section!
      if (hasPairedLyric && chordTokens.length > 0 && lastChordEvent && lastChordEvent.sectionLabel === currentSection) {
        const firstStart = getCharBoundary(chordTokens[0].startCol, true);
        if (firstStart > 0) {
          const carryText = lyricRaw.slice(0, firstStart);
          if (carryText.trim()) {
            const ord = lastChordEvent.segments.length;
            const carrySeg = {
              blockIdx: i + 1,
              start: 0,
              end: firstStart,
              eventIdx: lastChordEvent.eventIdx,
              symbol: lastChordEvent.symbol,
              ord,
              text: carryText,
            };
            segments.push(carrySeg);
            lastChordEvent.segments.push(carrySeg);
            lastChordEvent.isHeldAfterLyric = false;
            if (!lastChordEvent.lyricBlockIndices.includes(i + 1)) {
              lastChordEvent.lyricBlockIndices.push(i + 1);
            }
            if (!Array.isArray(lastChordEvent.carryoverLines)) lastChordEvent.carryoverLines = [];
            lastChordEvent.carryoverLines.push({
              blockIdx: i + 1,
              raw: lyricRaw,
              endCol: firstStart,
              lineChords,
            });
            lastChordEvent.carryoverText = lastChordEvent.carryoverText
              ? `${lastChordEvent.carryoverText} ${carryText.trim()}`
              : carryText.trim();
          }
        }
      }

      chordTokens.forEach((tok, idx) => {
        const eventIdx = events.length;
        const occKey = nextOccKey(currentSection, tok.text);
        tok.eventIdx = eventIdx;
        tok.sectionLabel = currentSection;
        tok.occKey = occKey;
        evIds.push(eventIdx);

        let lyricBefore = '';
        let lyricActive = '';
        let lyricAfter = '';
        let isHeldAfterLyric = false;
        let heldLyricBlockIdx = -1;
        const evSegments = [];

        if (hasPairedLyric) {
          const segStart = getCharBoundary(tok.startCol, idx === 0);
          const nextTok = chordTokens[idx + 1];
          const segEnd = nextTok ? Math.max(segStart, getCharBoundary(nextTok.startCol, false)) : len;

          if (segStart >= len || segEnd <= segStart) {
            // Chord occurs after the end of the lyric line (e.g. Em7 & D after "If you knew"):
            // Do NOT duplicate or re-sweep the lyric — hold the already-colored lyric cleanly!
            isHeldAfterLyric = true;
            heldLyricBlockIdx = i + 1;
            lyricBefore = lyricRaw;
            lyricActive = '';
            lyricAfter = '';
          } else {
            lyricBefore = lyricRaw.slice(0, segStart);
            lyricActive = lyricRaw.slice(segStart, segEnd);
            lyricAfter = lyricRaw.slice(segEnd);

            const seg = {
              blockIdx: i + 1,
              start: segStart,
              end: segEnd,
              eventIdx,
              symbol: tok.text,
              ord: 0,
              text: lyricActive,
            };
            segments.push(seg);
            evSegments.push(seg);
          }
        }

        const ev = {
          eventIdx,
          kind: 'chord',
          symbol: tok.text,
          parsed: tok.parsed,
          startCol: Math.max(0, tok.startCol),
          capo: meta.capo,
          sectionLabel: currentSection,
          occKey,
          lyricLine: lyricRaw.trim(),
          lyricRaw,
          lineChords,
          carryoverLines: [],
          lyricBefore,
          lyricActive,
          lyricAfter,
          isHeldAfterLyric,
          heldLyricBlockIdx,
          carryoverText: '',
          leadLyrics: idx === 0 ? leadText : '',
          nextLyricLine: nextLyric,
          blockIdx: i,
          lyricBlockIdx: hasPairedLyric && !isHeldAfterLyric ? i + 1 : -1,
          lyricBlockIndices: hasPairedLyric && !isHeldAfterLyric ? [i + 1] : [],
          segments: evSegments,
        };
        events.push(ev);
        lastChordEvent = ev;
      });

      blockEvents.set(i, evIds);
      if (evIds.length) flushLeadBlocksTo(evIds[0]);
      if (hasPairedLyric) {
        lyricHighlights.set(i + 1, { segments, chordBlockIdx: i });
        const lineJumpEv = segments.length ? segments[0].eventIdx : evIds[0];
        if (Number.isInteger(lineJumpEv)) lyricJumpEvents.set(i + 1, lineJumpEv);
        i += 1;
      }
      continue;
    }

    if (b.kind === 'lyric' && b.raw.trim()) {
      // Unchorded lyric line following a chord in the SAME section (e.g. "The playful conversation starts"
      // after G on "Starts to make it's way to me") belongs to lastChordEvent and sweeps with it!
      if (lastChordEvent && lastChordEvent.sectionLabel === currentSection) {
        const ord = lastChordEvent.segments.length;
        const carrySeg = {
          blockIdx: i,
          start: 0,
          end: b.raw.length,
          eventIdx: lastChordEvent.eventIdx,
          symbol: lastChordEvent.symbol,
          ord,
          text: b.raw,
        };
        lyricHighlights.set(i, { segments: [carrySeg], chordBlockIdx: lastChordEvent.blockIdx });
        lyricJumpEvents.set(i, lastChordEvent.eventIdx);
        lastChordEvent.segments.push(carrySeg);
        lastChordEvent.isHeldAfterLyric = false;
        if (!lastChordEvent.lyricBlockIndices.includes(i)) {
          lastChordEvent.lyricBlockIndices.push(i);
        }
        if (!Array.isArray(lastChordEvent.carryoverLines)) lastChordEvent.carryoverLines = [];
        lastChordEvent.carryoverLines.push({
          blockIdx: i,
          raw: b.raw,
          endCol: b.raw.length,
          lineChords: [],
        });
        lastChordEvent.carryoverText = lastChordEvent.carryoverText
          ? `${lastChordEvent.carryoverText} · ${b.raw.trim()}`
          : b.raw.trim();
      } else if (currentSection || events.length > 0) {
        pendingLeadLyrics.push(b.raw.trim());
        pendingLeadBlocks.push(i);
      }
    }
  }

  return {
    blocks,
    events,
    meta,
    lyricHighlights,
    lyricJumpEvents,
    blockEvents,
  };
}

/**
 * Transposes a single parsed chord symbol by N semitones.
 */
function transposeParsedChord(parsed, semitones) {
  const nextRoot = Theory.mod12(parsed.rootPc + semitones);
  const preferFlats = Theory.useFlatsForRoot(nextRoot, parsed.typeId);
  const rootName = Theory.pcToNote(nextRoot, preferFlats);
  let out = `${rootName}${parsed.suffix}`;
  if (parsed.bassPc !== null) {
    const nextBass = Theory.mod12(parsed.bassPc + semitones);
    out += `/${Theory.pcToNote(nextBass, preferFlats)}`;
  }
  return out;
}

/**
 * Transposes a tokenized chord span while preserving column alignment over lyrics.
 */
function transposeTokenSpan(tokens, semitones) {
  let result = '';
  let deltaCarry = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.kind === 'chord' && tok.parsed) {
      const nextText = transposeParsedChord(tok.parsed, semitones);
      deltaCarry += nextText.length - tok.text.length;
      result += nextText;
    } else if (tok.kind === 'space') {
      let sp = tok.text;
      if (deltaCarry > 0 && sp.length > 1) {
        const trim = Math.min(deltaCarry, sp.length - 1);
        sp = sp.slice(trim);
        deltaCarry -= trim;
      } else if (deltaCarry < 0) {
        sp += ' '.repeat(-deltaCarry);
        deltaCarry = 0;
      }
      result += sp;
    } else {
      result += tok.text;
    }
  }
  return result;
}

/**
 * Transposes all chord lines, inline section chords, and tab-context chord lines by N semitones.
 */
export function transposeChordSheet(rawText, semitones) {
  const shift = Number(semitones) || 0;
  if (!shift) return String(rawText || '');
  const blocks = parseChordSheet(rawText);
  return blocks.map((b) => {
    if (b.kind === 'chords' && b.tokens) {
      return transposeTokenSpan(b.tokens, shift);
    }
    if (b.kind === 'section' && b.hasInlineChords && b.tokens) {
      return `${b.leadingSpace}[${b.label}]${transposeTokenSpan(b.tokens, shift)}`;
    }
    if (b.kind === 'tab') {
      const ctx = b.contextChords?.tokens ? `${transposeTokenSpan(b.contextChords.tokens, shift)}\n` : '';
      return `${ctx}${b.raw}`;
    }
    return b.raw;
  }).join('\n');
}

/**
 * Generates a starter Cifra Club template from the Composer song's existing sections.
 */
export function generateSheetTemplateFromSong(song) {
  if (!song || !Array.isArray(song.sections) || !song.sections.length) {
    return `[Primeira Parte]\n\n    C              G\nEscreva a letra da sua música aqui\n    Am             F\nPosicione os acordes acima das sílabas\n`;
  }

  return song.sections.map((sec) => {
    const chordNames = (sec.chords || [])
      .filter((c) => c && c.kind !== 'tab')
      .map((c) => Theory.getChordDisplayName(c.rootPc, c.type));
    const header = `[${sec.type || 'Sessão'}]`;
    if (!chordNames.length) {
      return `${header}\n\nEscreva a letra desta sessão aqui...`;
    }
    const rows = [];
    for (let i = 0; i < chordNames.length; i += 4) {
      const slice = chordNames.slice(i, i + 4);
      const chordRow = slice.map((name) => name.padEnd(12, ' ')).join('').trimEnd();
      rows.push(`${chordRow}\nEscreva a letra aqui...`);
    }
    return `${header}\n\n${rows.join('\n\n')}`;
  }).join('\n\n');
}

function renderTokensHTML(tokens, {
  interactive = true,
  stageSync = false,
  activeEventIdx = -1,
  customOccKeys = null,
  customChordSyms = null,
} = {}) {
  return tokens.map((tok) => {
    if (tok.kind === 'chord' && tok.parsed) {
      const sym = escapeHtml(tok.text);
      const evAttr = stageSync && Number.isInteger(tok.eventIdx) ? ` data-cs-event="${tok.eventIdx}"` : '';
      const subAttr = stageSync && Number.isInteger(tok.subChordIdx) ? ` data-cs-sub-chord="${tok.subChordIdx}"` : '';
      const secAttr = tok.sectionLabel ? ` data-cs-section="${escapeHtml(tok.sectionLabel)}"` : '';
      const occAttr = tok.occKey ? ` data-cs-occ-key="${escapeHtml(tok.occKey)}"` : '';
      const hasCustom = Boolean(
        (tok.occKey && customOccKeys?.has(tok.occKey))
        || customChordSyms?.has(tok.text)
      );
      const isNow = stageSync && Number.isInteger(tok.eventIdx) && tok.eventIdx === activeEventIdx && !Number.isInteger(tok.subChordIdx);
      if (interactive) {
        return `<button type="button" class="cs-chord${isNow ? ' is-playing' : ''}${hasCustom ? ' has-custom-cadence' : ''}" data-cs-chord="${sym}"${evAttr}${subAttr}${secAttr}${occAttr} title="Clique para ouvir ${sym} · Passe o mouse para editar batida">${sym}</button>`;
      }
      return `<span class="cs-chord-static${isNow ? ' is-playing' : ''}${hasCustom ? ' has-custom-cadence' : ''}"${evAttr}${subAttr}${secAttr}${occAttr}>${sym}</span>`;
    }
    return escapeHtml(tok.text);
  }).join('');
}

function renderSegmentedLyricHTML(raw, segments, activeEventIdx, { stageSync = false, interactive = true } = {}) {
  if (!segments || !segments.length) return escapeHtml(raw);
  let html = '';
  let cursor = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const s = Math.max(cursor, Math.min(raw.length, seg.start));
    const e = Math.max(s, Math.min(raw.length, seg.end));
    if (s > cursor) {
      html += escapeHtml(raw.slice(cursor, s));
    }
    const slice = raw.slice(s, e);
    if (slice) {
      const isNow = stageSync && seg.eventIdx === activeEventIdx;
      const ordAttr = Number.isInteger(seg.ord) ? ` data-cs-seg-ord="${seg.ord}"` : '';
      const hoverAttr = interactive && seg.symbol ? ` data-cs-hover-chord="${escapeHtml(seg.symbol)}"` : '';
      const jumpTitle = stageSync ? ' title="Clique para pular a música para este trecho"' : '';
      html += `<span class="cs-lyric-seg${isNow ? ' is-active-seg' : ''}" data-cs-seg="${seg.eventIdx}"${ordAttr}${hoverAttr}${jumpTitle}>${escapeHtml(slice)}</span>`;
    }
    cursor = e;
  }
  if (cursor < raw.length) {
    html += escapeHtml(raw.slice(cursor));
  }
  return html;
}

function renderEmbeddedTabHTML(block, { interactive = true, stageSync = false, activeEventIdx = -1, activeTabCol = -1, tuning = null } = {}) {
  const isNow = stageSync && Number.isInteger(block.eventIdx) && block.eventIdx === activeEventIdx;
  const evAttr = stageSync && Number.isInteger(block.eventIdx) ? ` data-cs-event="${block.eventIdx}"` : '';
  const ctxHtml = block.contextChords?.tokens
    ? `<div class="cs-line cs-line-chords cs-tab-ctx">${renderTokensHTML(block.contextChords.tokens, { interactive, stageSync: false })}</div>`
    : '';

  // When stageSync is active and we have a parsedTab, use the live sweep ASCII renderer!
  if (stageSync && block.parsedTab?.cols?.length && tuning) {
    const subIdx = Number.isInteger(block.subTabIdx) ? block.subTabIdx : 0;
    const tabObj = {
      id: `sheet_tab_${block.eventIdx}_${subIdx}`,
      kind: 'tab',
      title: block.title || 'Tab',
      cols: block.parsedTab.cols,
    };
    const cardKey = `cs_tab_${block.eventIdx}_${subIdx}`;
    const subAttr = Number.isInteger(block.subTabIdx) ? ` data-cs-sub-tab="${block.subTabIdx}"` : '';
    return `
      <div class="cs-tab-block${isNow ? ' is-playing' : ''}"${evAttr}${subAttr}>
        ${ctxHtml}
        ${renderStageAsciiTabHTML(tabObj, tuning, { activeCol: isNow ? activeTabCol : -1, cardKey })}
      </div>
    `;
  }

  const linesHtml = block.tabLines.map((line) => {
    const barIdx = line.indexOf('|');
    if (barIdx < 0) return `<div class="cs-tab-line">${escapeHtml(line)}</div>`;
    const strLbl = escapeHtml(line.slice(0, barIdx));
    const body = escapeHtml(line.slice(barIdx + 1));
    // Highlight frets/techniques cleanly without shifting monospace spacing
    const styledBody = body.replace(/([0-9]+|[hpb\/\\~xX]+)/g, '<span class="cs-tab-note">$1</span>');
    return `<div class="cs-tab-line"><span class="cs-tab-str">${strLbl}</span><span class="cs-tab-pipe">|</span>${styledBody}</div>`;
  }).join('');

  return `
    <div class="cs-tab-block${isNow ? ' is-playing' : ''}"${evAttr}>
      ${ctxHtml}
      <div class="cs-tab-body" ${interactive ? `data-cs-tab-raw="${escapeHtml(block.raw)}"` : ''}>
        ${interactive ? `<button type="button" class="btn btn-ghost btn-xs cs-tab-play-btn" data-cs-play-tab="${escapeHtml(block.raw)}" title="Ouvir esta tablatura">▶ Ouvir Tab</button>` : ''}
        ${linesHtml}
      </div>
    </div>
  `;
}

/**
 * Renders a Cifra Club-style chord sheet as clean, XSS-safe, column-aligned HTML.
 */
export function renderChordSheetHTML(rawText, {
  interactive = true,
  fontSize = 15,
  stageSync = false,
  activeEventIdx = -1,
  activeTabCol = -1,
  tuning = null,
  customSectionLabels = null,
  customChordSyms = null,
  customOccKeys = null,
} = {}) {
  const safeSize = Math.max(12, Math.min(26, Math.round(Number(fontSize) || 15)));
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return `<div class="cs-empty muted-text small">Nenhuma letra cadastrada ainda. Digite ou cole sua cifra no formato Cifra Club ao lado (ou clique em <strong>Gerar da Música</strong>).</div>`;
  }

  const effectiveTuning = tuning || Theory.getTuning();
  const useTimeline = Boolean(stageSync || interactive);
  const { blocks, lyricHighlights, lyricJumpEvents, blockEvents } = useTimeline
    ? buildChordSheetTimeline(rawText, effectiveTuning)
    : { blocks: parseChordSheet(rawText), lyricHighlights: new Map(), lyricJumpEvents: new Map(), blockEvents: new Map() };

  const linesHtml = blocks.map((b, idx) => {
    if (b.kind === 'blank') {
      return `<div class="cs-line cs-line-blank" aria-hidden="true">&nbsp;</div>`;
    }
    if (b.kind === 'meta') {
      return `<div class="cs-line cs-line-meta"><span class="cs-meta-key">${escapeHtml(b.key)}:</span> <span class="cs-meta-val">${escapeHtml(b.value)}</span></div>`;
    }
    if (b.kind === 'sublabel') {
      return `<div class="cs-line cs-line-sublabel">${escapeHtml(b.label)}</div>`;
    }
    if (b.kind === 'section') {
      const hasCustomSec = Boolean(b.label && customSectionLabels?.has(b.label));
      const secCls = `cs-section${interactive ? ' cs-section-interactive' : ''}${hasCustomSec ? ' has-custom-cadence' : ''}`;
      const secAttrs = b.label
        ? ` data-cs-section="${escapeHtml(b.label)}"${interactive ? ` tabindex="0" title="Passe o mouse para editar a levada de [${escapeHtml(b.label)}]"` : ''}`
        : '';
      const trailHtml = b.hasInlineChords && b.tokens
        ? `<span class="cs-section-chords">${renderTokensHTML(b.tokens, { interactive, stageSync, activeEventIdx, customOccKeys, customChordSyms })}</span>`
        : escapeHtml(b.trailing || '');
      return `<div class="cs-line cs-line-section" data-cs-block="${idx}">${escapeHtml(b.leadingSpace || '')}<span class="${secCls}"${secAttrs}>[${escapeHtml(b.label)}]</span>${trailHtml}</div>`;
    }
    if (b.kind === 'tab') {
      return renderEmbeddedTabHTML(b, { interactive, stageSync, activeEventIdx, activeTabCol, tuning: effectiveTuning });
    }
    if (b.kind === 'chords' && b.tokens) {
      const evIds = blockEvents.get(idx) || [];
      const hasActive = stageSync && evIds.includes(activeEventIdx);
      return `<div class="cs-line cs-line-chords${hasActive ? ' is-active-chord-line' : ''}" data-cs-block="${idx}">${renderTokensHTML(b.tokens, { interactive, stageSync, activeEventIdx, customOccKeys, customChordSyms })}</div>`;
    }
    // Lyric line
    const hl = lyricHighlights.get(idx);
    const hasActiveLyric = stageSync && hl && hl.segments.some((s) => s.eventIdx === activeEventIdx);
    const jumpEv = stageSync && lyricJumpEvents?.has(idx) ? lyricJumpEvents.get(idx) : -1;
    const jumpAttr = jumpEv >= 0 ? ` data-cs-jump-event="${jumpEv}"` : '';
    const inner = useTimeline && hl
      ? renderSegmentedLyricHTML(b.raw, hl.segments, activeEventIdx, { stageSync, interactive })
      : escapeHtml(b.raw);
    return `<div class="cs-line cs-line-lyric${hasActiveLyric ? ' is-active-line' : ''}${jumpEv >= 0 ? ' cs-lyric-jumpable' : ''}" data-cs-lyric-block="${idx}"${jumpAttr}>${inner}</div>`;
  }).join('');

  return `<div class="cs-sheet-view" style="font-size:${safeSize}px;">${linesHtml}</div>`;
}

/**
 * Renders a print/PDF-ready Cifra Club chord sheet block (no interactive buttons).
 */
export function renderChordSheetPrintHTML(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return '';
  const blocks = parseChordSheet(rawText);
  const rows = blocks.map((b) => {
    if (b.kind === 'blank') return `<div class="print-cs-blank">&nbsp;</div>`;
    if (b.kind === 'meta') {
      return `<div class="print-cs-meta"><strong>${escapeHtml(b.key)}:</strong> ${escapeHtml(b.value)}</div>`;
    }
    if (b.kind === 'sublabel') {
      return `<div class="print-cs-sublabel">${escapeHtml(b.label)}</div>`;
    }
    if (b.kind === 'section') {
      const trail = b.hasInlineChords && b.tokens
        ? b.tokens.map((tok) => (tok.kind === 'chord' ? `<strong class="print-cs-chord">${escapeHtml(tok.text)}</strong>` : escapeHtml(tok.text))).join('')
        : escapeHtml(b.trailing || '');
      return `<div class="print-cs-section">${escapeHtml(b.leadingSpace || '')}<span>[${escapeHtml(b.label)}]</span>${trail}</div>`;
    }
    if (b.kind === 'tab') {
      const ctx = b.contextChords?.tokens
        ? `<div class="print-cs-chords">${b.contextChords.tokens.map((tok) => (tok.kind === 'chord' ? `<strong class="print-cs-chord">${escapeHtml(tok.text)}</strong>` : escapeHtml(tok.text))).join('')}</div>`
        : '';
      return `<div class="print-cs-tab">${ctx}<pre class="print-cs-tab-pre">${escapeHtml(b.raw)}</pre></div>`;
    }
    if (b.kind === 'chords' && b.tokens) {
      const content = b.tokens.map((tok) => (tok.kind === 'chord' ? `<strong class="print-cs-chord">${escapeHtml(tok.text)}</strong>` : escapeHtml(tok.text))).join('');
      return `<div class="print-cs-chords">${content}</div>`;
    }
    return `<div class="print-cs-lyric">${escapeHtml(b.raw)}</div>`;
  }).join('');

  return `<div class="print-lyrics-sheet">${rows}</div>`;
}
