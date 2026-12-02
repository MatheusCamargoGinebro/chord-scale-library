/**
 * Persistent LocalStorage Manager
 * Handles Favorites, Quiz History/Stats, Composer Songs,
 * Fretboard Heatmap counts, and User Preferences with schema validation.
 */

import { isPlainObject } from './sanitize.js';

const KEYS = {
  FAVORITES: 'csl_favorites_v1',
  QUIZ: 'csl_quiz_history_v1',
  SONGS: 'csl_composer_songs_v1',
  PROG_CADENCES: 'csl_progression_cadences_v1',
  HEATMAP: 'csl_fretboard_heatmap_v1',
  PREFS: 'csl_prefs_v1',
};

const ALLOWED_FAV_CATEGORIES = new Set(['chords', 'scales', 'progressions', 'shapes']);

const DEFAULT_PREFS = {
  theme: 'dark',
  tuning: 'standard',
  guitarTone: 'acoustic',
  bpm: 100,
  leftHanded: false,
  humanize: false,
};

function safeRead(key, fallback, expectArray = false) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    if (expectArray) return Array.isArray(parsed) ? parsed : fallback;
    return isPlainObject(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const Storage = {
  // --- Preferences ---
  getPrefs() {
    const saved = safeRead(KEYS.PREFS, null);
    return { ...DEFAULT_PREFS, ...(saved || {}) };
  },

  savePrefs(partial) {
    const merged = { ...this.getPrefs(), ...(isPlainObject(partial) ? partial : {}) };
    safeWrite(KEYS.PREFS, merged);
    return merged;
  },

  // --- Favorites (chords, scales, progressions, shapes) ---
  getFavorites() {
    const saved = safeRead(KEYS.FAVORITES, null) || {};
    return {
      chords: Array.isArray(saved.chords) ? saved.chords : [],
      scales: Array.isArray(saved.scales) ? saved.scales : [],
      progressions: Array.isArray(saved.progressions) ? saved.progressions : [],
      shapes: Array.isArray(saved.shapes) ? saved.shapes : [],
    };
  },

  isFavorite(category, id) {
    if (!ALLOWED_FAV_CATEGORIES.has(category)) return false;
    const favs = this.getFavorites();
    return favs[category].some((item) => item && item.id === id);
  },

  toggleFavorite(category, item) {
    if (!ALLOWED_FAV_CATEGORIES.has(category) || !item || !item.id) return false;
    const favs = this.getFavorites();
    const idx = favs[category].findIndex((x) => x && x.id === item.id);
    let added = false;
    if (idx >= 0) {
      favs[category].splice(idx, 1);
    } else {
      favs[category].unshift({ ...item, savedAt: Date.now() });
      added = true;
    }
    safeWrite(KEYS.FAVORITES, favs);
    return added;
  },

  removeFavorite(category, id) {
    if (!ALLOWED_FAV_CATEGORIES.has(category)) return;
    const favs = this.getFavorites();
    favs[category] = favs[category].filter((x) => x && x.id !== id);
    safeWrite(KEYS.FAVORITES, favs);
  },

  // --- Quiz Performance History ---
  getQuizStats() {
    const saved = safeRead(KEYS.QUIZ, null) || {};
    return {
      totalCorrect: Number.isFinite(Number(saved.totalCorrect)) ? Number(saved.totalCorrect) : 0,
      totalWrong: Number.isFinite(Number(saved.totalWrong)) ? Number(saved.totalWrong) : 0,
      bestStreak: Number.isFinite(Number(saved.bestStreak)) ? Number(saved.bestStreak) : 0,
      sessions: Array.isArray(saved.sessions) ? saved.sessions : [],
    };
  },

  recordQuizSession(session) {
    const stats = this.getQuizStats();
    stats.totalCorrect += Number(session.correct) || 0;
    stats.totalWrong += Number(session.wrong) || 0;
    stats.bestStreak = Math.max(stats.bestStreak, Number(session.bestStreak) || 0);
    stats.sessions.unshift({
      ...session,
      date: Date.now(),
    });
    stats.sessions = stats.sessions.slice(0, 30);
    safeWrite(KEYS.QUIZ, stats);
    return stats;
  },

  clearQuizStats() {
    safeWrite(KEYS.QUIZ, { totalCorrect: 0, totalWrong: 0, bestStreak: 0, sessions: [] });
  },

  // --- Composer Songs ---
  getSongs() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEYS.SONGS);
    } catch {
      raw = null;
    }
    if (raw !== null) {
      const songs = safeRead(KEYS.SONGS, null, true);
      if (Array.isArray(songs)) return songs;
    }
    // Seed with a demo song only on first visit (when key does not exist yet)
    const starter = [
      {
        id: 'song_demo_1',
        title: 'Midnight Groove em Am',
        keyPc: 9,
        bpm: 108,
        updatedAt: Date.now(),
        sections: [
          {
            id: 'sec_1',
            type: 'Verso',
            scaleId: 'dorian',
            scaleRootPc: 9,
            chords: [
              { rootPc: 9, type: 'm7', beats: 4 },
              { rootPc: 2, type: '9', beats: 4 },
              { rootPc: 9, type: 'm7', beats: 4 },
              { rootPc: 2, type: '13', beats: 4 },
            ],
            notes: 'Levada funk suave nas cordas agudas (palhetada abafada).',
          },
          {
            id: 'sec_2',
            type: 'Pré-Refrão',
            scaleId: 'natural_minor',
            scaleRootPc: 9,
            chords: [
              { rootPc: 5, type: 'maj7', beats: 4 },
              { rootPc: 4, type: 'm7', beats: 4 },
              { rootPc: 2, type: 'm7', beats: 4 },
              { rootPc: 4, type: '7#5', beats: 4 },
            ],
            notes: 'Crescer dinâmica até o dominante alterado.',
          },
          {
            id: 'sec_3',
            type: 'Refrão',
            scaleId: 'pentatonic_minor',
            scaleRootPc: 9,
            chords: [
              { rootPc: 9, type: 'm7', beats: 4 },
              { rootPc: 5, type: 'maj7', beats: 4 },
              { rootPc: 0, type: 'maj7', beats: 4 },
              { rootPc: 7, type: 'maj', beats: 4 },
            ],
            notes: 'Acordes abertos com brilho e groove firme.',
          },
          {
            id: 'sec_4',
            type: 'Solo',
            scaleId: 'blues',
            scaleRootPc: 9,
            chords: [
              { rootPc: 9, type: 'm7', beats: 4 },
              { rootPc: 2, type: '7', beats: 4 },
              { rootPc: 5, type: 'maj7', beats: 4 },
              { rootPc: 4, type: '7#9', beats: 4 },
            ],
            notes: 'Misturar A Dórico com A Blues (blue note Eb) nas casas 5–12.',
          },
        ],
      },
    ];
    safeWrite(KEYS.SONGS, starter);
    return starter;
  },

  saveSongs(songs) {
    return safeWrite(KEYS.SONGS, Array.isArray(songs) ? songs : []);
  },

  // --- Saved Progression Cadences ---
  getProgressionCadences() {
    return safeRead(KEYS.PROG_CADENCES, {}) || {};
  },

  getProgressionCadence(progId) {
    if (!progId) return null;
    const all = this.getProgressionCadences();
    const entry = all[progId];
    return isPlainObject(entry) ? entry : null;
  },

  saveProgressionCadence(progId, data) {
    if (!progId || !isPlainObject(data)) return false;
    const all = this.getProgressionCadences();
    all[progId] = data;
    return safeWrite(KEYS.PROG_CADENCES, all);
  },

  clearProgressionCadence(progId) {
    if (!progId) return false;
    const all = this.getProgressionCadences();
    if (Object.prototype.hasOwnProperty.call(all, progId)) {
      delete all[progId];
      return safeWrite(KEYS.PROG_CADENCES, all);
    }
    return true;
  },

  // --- Fretboard Heatmap ---
  getHeatmap() {
    const saved = safeRead(KEYS.HEATMAP, null);
    if (saved) return saved;
    const baseline = {};
    const hotFrets = [0, 2, 3, 5, 7, 8, 9, 10, 12, 14, 15];
    for (let s = 0; s < 7; s++) {
      for (let f = 0; f <= 24; f++) {
        let weight = 1;
        if (f <= 3) weight += 6;
        else if (f >= 5 && f <= 9) weight += 9;
        else if (f >= 10 && f <= 15) weight += 5;
        if (hotFrets.includes(f)) weight += 3;
        if (s >= 1 && s <= 4) weight += 2;
        baseline[`${s}:${f}`] = weight;
      }
    }
    return baseline;
  },

  recordFretHeat(stringIdx, fret, amount = 3) {
    const map = this.getHeatmap();
    const key = `${stringIdx}:${fret}`;
    map[key] = (map[key] || 0) + amount;
    safeWrite(KEYS.HEATMAP, map);
    return map;
  },

  resetHeatmap() {
    try {
      localStorage.removeItem(KEYS.HEATMAP);
    } catch {
      // Ignore storage access errors in restricted environments
    }
    return this.getHeatmap();
  },
};
