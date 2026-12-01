/**
 * Core Music Theory Engine
 * Loads structured JSON datasets and provides pitch, interval, note spelling,
 * tuning, and transposition primitives across the entire application.
 */

const ENHARMONIC_PC = {
  C: 0, 'B#': 0,
  'C#': 1, Db: 1,
  D: 2,
  'D#': 3, Eb: 3,
  E: 4, Fb: 4,
  F: 5, 'E#': 5,
  'F#': 6, Gb: 6,
  G: 7,
  'G#': 8, Ab: 8,
  A: 9,
  'A#': 10, Bb: 10,
  B: 11, Cb: 11,
};

const FLAT_ROOTS_MINOR = [0, 1, 2, 3, 5, 7, 8, 10];
const FLAT_ROOTS_DOMINANT = [0, 1, 3, 5, 8, 10];

export const Theory = {
  data: null,
  chordsData: null,
  scalesData: null,
  progressionsData: null,
  currentTuningId: 'standard',
  preferFlats: false,
  leftHanded: false,

  async init() {
    const urls = [
      './data/music-theory.json',
      './data/chords.json',
      './data/scales.json',
      './data/progressions.json',
    ];
    const responses = await Promise.all(urls.map((u) => fetch(u)));
    for (let i = 0; i < responses.length; i++) {
      if (!responses[i].ok) {
        throw new Error(`Falha ao carregar ${urls[i]} (HTTP ${responses[i].status})`);
      }
    }

    const [theoryJson, chordsJson, scalesJson, progJson] = await Promise.all(
      responses.map((r) => r.json())
    );

    this.data = theoryJson;
    this.chordsData = chordsJson;
    this.scalesData = scalesJson;
    this.progressionsData = progJson;

    return this;
  },

  getTunings() {
    return this.data.tunings;
  },

  getTuning(id = this.currentTuningId) {
    return this.data.tunings.find((t) => t.id === id) || this.data.tunings[0];
  },

  setTuning(id) {
    if (this.data.tunings.some((t) => t.id === id)) {
      this.currentTuningId = id;
    }
    return this.getTuning();
  },

  mod12(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return 0;
    return ((Math.round(num) % 12) + 12) % 12;
  },

  /**
   * Determines whether flats (Bb, Eb, Ab...) should be preferred for a given root & harmonic quality/context.
   * Accepts 'major', 'minor', 'dominant', a chordType/scale object, or an intervals array.
   */
  useFlatsForRoot(rootPc, context = 'major') {
    if (this.preferFlats) return true;
    const pc = this.mod12(rootPc);
    let mode = 'major';

    if (typeof context === 'string') {
      const lower = context.toLowerCase();
      if (lower.includes('min') || lower.includes('dim') || lower === 'menor' || lower === 'diminuto' || lower === 'meio-diminuto') {
        mode = 'minor';
      } else if (lower.includes('dom') || lower.includes('alt') || lower === '7') {
        mode = 'dominant';
      }
    } else if (Array.isArray(context)) {
      const hasMin3 = context.includes(3) && !context.includes(4);
      const hasFlat5 = context.includes(6) && !context.includes(7);
      const hasFlat7 = context.includes(10);
      if (hasMin3 || hasFlat5) mode = 'minor';
      else if (hasFlat7) mode = 'dominant';
    } else if (context && typeof context === 'object') {
      const q = String(context.quality || '').toLowerCase();
      if (q.includes('menor') || q.includes('diminuto')) mode = 'minor';
      else if (q.includes('dominante') || q.includes('alterado')) mode = 'dominant';
      else if (Array.isArray(context.intervals)) {
        return this.useFlatsForRoot(pc, context.intervals);
      }
    }

    if (mode === 'minor') return FLAT_ROOTS_MINOR.includes(pc);
    if (mode === 'dominant') return FLAT_ROOTS_DOMINANT.includes(pc);
    return this.data.preferFlatsRoots.includes(pc);
  },

  pcToNote(pc, useFlats = false) {
    const p = this.mod12(pc);
    return useFlats ? this.data.notesFlat[p] : this.data.notesSharp[p];
  },

  noteToPc(noteName) {
    if (!noteName || typeof noteName !== 'string') return 0;
    const match = noteName.trim().match(/^([A-Ga-g])([#b]?)/);
    if (!match) return 0;
    const key = match[1].toUpperCase() + (match[2] || '');
    return Object.prototype.hasOwnProperty.call(ENHARMONIC_PC, key) ? ENHARMONIC_PC[key] : 0;
  },

  midiToNote(midi, useFlats = false) {
    const m = Number(midi);
    if (!Number.isFinite(m)) return 'C4';
    const pc = this.mod12(m);
    const octave = Math.floor(m / 12) - 1;
    return `${this.pcToNote(pc, useFlats)}${octave}`;
  },

  midiToFreq(midi) {
    const m = Number(midi);
    if (!Number.isFinite(m)) return 440;
    return 440 * Math.pow(2, (m - 69) / 12);
  },

  getFretMidi(stringIdx, fret, tuning = this.getTuning()) {
    if (!tuning || !Array.isArray(tuning.midi) || stringIdx < 0 || stringIdx >= tuning.midi.length) {
      return null;
    }
    const f = Number(fret);
    if (!Number.isFinite(f)) return null;
    return tuning.midi[stringIdx] + f;
  },

  getFretPc(stringIdx, fret, tuning = this.getTuning()) {
    const midi = this.getFretMidi(stringIdx, fret, tuning);
    return midi === null ? 0 : this.mod12(midi);
  },

  getIntervalInfo(semitones) {
    const s = this.mod12(semitones);
    return this.data.intervals[s] || this.data.intervals[0];
  },

  getIntervalColor(semitones) {
    return this.getIntervalInfo(semitones).color;
  },

  getChordTypes() {
    return this.chordsData.chordTypes;
  },

  getChordType(id) {
    return this.chordsData.chordTypes.find((c) => c.id === id) || this.chordsData.chordTypes[0];
  },

  hasChordType(id) {
    return this.chordsData.chordTypes.some((c) => c.id === id);
  },

  getScales() {
    return this.scalesData.scales;
  },

  getScale(id) {
    return this.scalesData.scales.find((s) => s.id === id) || this.scalesData.scales[0];
  },

  hasScale(id) {
    return this.scalesData.scales.some((s) => s.id === id);
  },

  getArpeggios() {
    return this.scalesData.arpeggios;
  },

  getArpeggio(id) {
    return this.scalesData.arpeggios.find((a) => a.id === id) || this.scalesData.arpeggios[0];
  },

  hasArpeggio(id) {
    return this.scalesData.arpeggios.some((a) => a.id === id);
  },

  getParentSystems() {
    return this.scalesData.parentSystems;
  },

  getProgressions() {
    return this.progressionsData.progressions;
  },

  getGenres() {
    return this.progressionsData.genres;
  },

  getCircleOfFifths() {
    return this.data.circleOfFifths;
  },

  getCagedColor(letter) {
    return this.data.cagedColors[letter] || '#f59e0b';
  },

  /**
   * Maps a bass interval (0..11) to its true harmonic inversion number & label
   * regardless of omitted 5ths or interval array order.
   */
  getInversionInfo(bassInterval, chordType = null) {
    const iv = this.mod12(bassInterval);
    if (iv === 0) return { index: 0, label: 'Posição Fundamental', shortLabel: 'Fundamental' };
    const isSus = chordType && (chordType.quality === 'Suspenso' || chordType.id === '7sus4');
    if (iv === 3 || iv === 4 || (isSus && (iv === 2 || iv === 5))) {
      return { index: 1, label: '1ª Inversão', shortLabel: '1ª Inversão' };
    }
    if (iv === 6 || iv === 7 || iv === 8) {
      return { index: 2, label: '2ª Inversão', shortLabel: '2ª Inversão' };
    }
    if (iv === 9 || iv === 10 || iv === 11) {
      return { index: 3, label: '3ª Inversão', shortLabel: '3ª Inversão' };
    }
    return { index: 4, label: '4ª Inversão', shortLabel: '4ª Inversão' };
  },

  getChordNotes(rootPc, chordTypeId) {
    const rPc = this.mod12(rootPc);
    const ct = this.getChordType(chordTypeId);
    const useFlats = this.useFlatsForRoot(rPc, ct);
    return ct.intervals.map((iv) => {
      const ivInfo = this.getIntervalInfo(iv);
      return {
        pc: this.mod12(rPc + iv),
        note: this.pcToNote(rPc + iv, useFlats),
        interval: iv,
        short: ivInfo.short,
        degree: ivInfo.degree,
        name: ivInfo.name,
        color: ivInfo.color,
      };
    });
  },

  getChordDisplayName(rootPc, chordTypeId, bassPc = null) {
    const rPc = this.mod12(rootPc);
    const ct = this.getChordType(chordTypeId);
    const useFlats = this.useFlatsForRoot(rPc, ct);
    const rootName = this.pcToNote(rPc, useFlats);
    const base = `${rootName}${ct.symbol}`;
    if (bassPc !== null && bassPc !== undefined && this.mod12(bassPc) !== rPc) {
      return `${base}/${this.pcToNote(bassPc, useFlats)}`;
    }
    return base;
  },

  getScaleNotes(rootPc, scaleId) {
    const rPc = this.mod12(rootPc);
    const sc = this.getScale(scaleId);
    const useFlats = this.useFlatsForRoot(rPc, sc.intervals);
    const isLydian = sc.id === 'lydian' || sc.id === 'lydian_dominant';
    const isAugScale = sc.id === 'whole_tone' || sc.id === 'bebop_major';
    return sc.intervals.map((iv, idx) => {
      const ivInfo = this.getIntervalInfo(iv);
      let short = ivInfo.short;
      if (isLydian && iv === 6) short = '#4';
      else if (isAugScale && iv === 8) short = '#5';
      return {
        pc: this.mod12(rPc + iv),
        note: this.pcToNote(rPc + iv, useFlats),
        interval: iv,
        stepIndex: idx + 1,
        short,
        degree: ivInfo.degree,
        name: ivInfo.name,
        color: ivInfo.color,
      };
    });
  },

  getInversions(rootPc, chordTypeId) {
    const rPc = this.mod12(rootPc);
    const ct = this.getChordType(chordTypeId);
    const notes = this.getChordNotes(rPc, chordTypeId);
    return notes.map((n, idx) => {
      const inv = this.getInversionInfo(n.interval, ct);
      return {
        index: inv.index,
        label: inv.label,
        bassNote: n.note,
        bassPc: n.pc,
        bassInterval: n.short,
        symbol: this.getChordDisplayName(rPc, chordTypeId, n.pc),
        orderedNotes: [...notes.slice(idx), ...notes.slice(0, idx)].map((x) => x.note),
      };
    });
  },

  getAllRoots() {
    return [
      { pc: 0, label: 'C' },
      { pc: 1, label: 'C# / Db', short: 'Db' },
      { pc: 2, label: 'D' },
      { pc: 3, label: 'D# / Eb', short: 'Eb' },
      { pc: 4, label: 'E' },
      { pc: 5, label: 'F' },
      { pc: 6, label: 'F# / Gb', short: 'F#' },
      { pc: 7, label: 'G' },
      { pc: 8, label: 'G# / Ab', short: 'Ab' },
      { pc: 9, label: 'A' },
      { pc: 10, label: 'A# / Bb', short: 'Bb' },
      { pc: 11, label: 'B' },
    ];
  },
};
