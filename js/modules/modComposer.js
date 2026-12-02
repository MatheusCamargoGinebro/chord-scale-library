/**
 * Module 10: Song Composer (Compositor)
 * - Per-section repeat counter (1x..16x) respected during playback & PDF export
 * - Supports BOTH Chords AND Interactive Guitar Tablatures / Riffs (TAB) in the same song sequence
 * - Copy, Cut & Paste Chords and Tabs within and across sections
 * - Variable per-chord beat/step counts (2..16 eighth-note steps) in the Cadence Editor
 * - Direct click-and-type TAB editor with per-column header durations, step-range Copy/Cut/Paste,
 *   guitar techniques (h, p, t, PM, /, \, b, ~), and single live editable ASCII box (copy + instant paste)
 * - Synchronized real-time chord/tab + beat + active cadence/tab column highlight in Normal & Horizontal Stage Mode
 */

import { Theory } from '../core/theory.js';
import { ChordEngine } from '../core/chordEngine.js';
import { Storage } from '../core/storage.js';
import { escapeHtml, safePc, attachModalAccessibility } from '../core/sanitize.js';
import { AudioEngine, getPresetSteps } from '../audio/audioEngine.js';
import { RhythmEngine } from '../audio/rhythmEngine.js';
import { renderVerticalChordSVG } from '../ui/chordDiagram.js';
import { ExportTools } from '../ui/exportTools.js';
import { icon } from '../ui/icons.js';
import { DialogModal } from '../ui/dialogModal.js';
import { renderPlaybackControlsHTML, bindPlaybackControls, highlightStrumStep } from '../ui/playbackBar.js';
import {
  renderChordCadenceEditorHTML,
  renderStrumStripHTML,
  renderInlineCadenceIconsHTML,
  renderStageCadenceBoxHTML,
  cycleStroke,
  resizeCadenceSteps,
} from '../ui/strummingEditor.js';
import {
  createNewTabItem,
  formatTabAscii,
  formatTabCellToken,
  formatDurationLabel,
  formatGapLabel,
  isCustomDuration,
  cycleTabDuration,
  cycleTabGap,
  getTabMuteMode,
  parseAsciiTab,
  parseDirectCellInput,
  getTabStringLabels,
  getTabTotalBeats,
  renderTabCardPreviewHTML,
  renderStageAsciiTabHTML,
  renderTabEditorHTML,
  TAB_TEMPLATES,
  TAB_MUTE_MODES,
} from '../ui/tabEditor.js';

const SECTION_TYPES = ['Verso', 'Pré-Refrão', 'Refrão', 'Solo', 'Ponte', 'Intro', 'Outro'];

export const ModComposer = {
  id: 'composer',
  _lastContainer: null,
  _stageA11yCleanup: null,
  state: {
    songs: null,
    activeSongId: null,
    isPlaying: false,
    playingSectionId: null,
    activeChordKey: null, // "sIdx:cIdx"
    activeRepInfo: null, // { secId, rep, totalReps }
    activeBeat: -1,
    activeStep: -1,
    activeTabCol: -1,
    stageMode: false,
    // Strictly momentary (in-memory only, never saved to localStorage)
    momentaryBpm: null,
    momentaryCadenceId: null,
    momentaryChordSteps: {}, // { "secId:cIdx": string[2..16] }
    editingKey: null, // { sIdx, cIdx, secId } for Chord Cadence Editor
    editingTabKey: null, // { sIdx, cIdx, secId } for Interactive TAB Editor
    tabSelectedCell: { sIdx: 0, colIdx: 0 },
    tabRangeStart: 1,
    tabRangeEnd: 1,
    // Clipboards (persist across sections & tabs within session)
    itemClipboard: null, // { mode: 'copy'|'cut', item, customSteps, label }
    tabRangeClipboard: null, // { mode: 'copy'|'cut', cols: [...] }
    dragSource: null, // { sIdx, cIdx }
    hasUnsavedChanges: false,
  },

  ensureLoaded() {
    if (!this.state.songs) {
      this.state.songs = Storage.getSongs();
      this.state.activeSongId = this.state.songs[0]?.id || null;
    }
  },

  getActiveSong() {
    this.ensureLoaded();
    let s = this.state.songs.find((x) => x.id === this.state.activeSongId);
    if (!s && this.state.songs.length) {
      s = this.state.songs[0];
      this.state.activeSongId = s.id;
    }
    return s;
  },

  save() {
    return Storage.saveSongs(this.state.songs);
  },

  formatSavedTime(ts) {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return '';
    try {
      const d = new Date(n);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    } catch {
      return '';
    }
  },

  markUnsaved(container) {
    this.state.hasUnsavedChanges = true;
    const btn = container?.querySelector('#comp-save-song');
    if (btn) {
      btn.classList.remove('btn-secondary');
      btn.classList.add('btn-gold-active');
      btn.innerHTML = `${icon('save', 14)}<span>Salvar Música *</span>`;
    }
    const badge = container?.querySelector('#comp-save-status');
    if (badge) {
      badge.className = 'badge badge-gold';
      badge.textContent = 'Alterações pendentes';
    }
  },

  async saveActiveSong(container, app, song) {
    if (!song) return false;
    // Capture any live unblurred form inputs
    const titleInp = container?.querySelector('#comp-song-title');
    if (titleInp) {
      song.title = titleInp.value.trim() || 'Nova Música';
    }
    const keySel = container?.querySelector('#comp-song-key');
    if (keySel) {
      song.keyPc = safePc(keySel.value, song.keyPc);
    }
    container?.querySelectorAll('.sec-notes-input').forEach((inp) => {
      const sIdx = Number(inp.dataset.sidx);
      if (song.sections[sIdx]) song.sections[sIdx].notes = inp.value;
    });
    container?.querySelectorAll('.sec-repeat-input').forEach((inp) => {
      const sIdx = Number(inp.dataset.sidx);
      if (song.sections[sIdx]) {
        song.sections[sIdx].repeats = Math.max(1, Math.min(16, Math.round(Number(inp.value) || 1)));
      }
    });

    // Commit momentary BPM and per-chord custom cadence steps into the song model
    song.bpm = this.getEffectiveBpm(song);
    this.state.momentaryBpm = null;

    song.sections.forEach((sec) => {
      (sec.chords || []).forEach((ch, cIdx) => {
        if (!ch || ch.kind === 'tab') return;
        const mSteps = this.state.momentaryChordSteps[`${sec.id}:${cIdx}`];
        if (Array.isArray(mSteps) && mSteps.length >= 2) {
          ch.customSteps = mSteps.slice();
          ch.beats = Math.max(1, mSteps.length / 2);
          delete this.state.momentaryChordSteps[`${sec.id}:${cIdx}`];
        }
      });
    });

    song.updatedAt = Date.now();
    const ok = this.save();
    if (!ok) {
      await DialogModal.alert({
        title: 'Não foi possível salvar a música',
        message: 'O armazenamento local do navegador está cheio ou indisponível no momento. Exporte a música em PDF para manter uma cópia segura.',
        confirmLabel: 'Entendi',
        tone: 'danger',
      });
      return false;
    }

    this.state.hasUnsavedChanges = false;
    app.toast(`Música "${song.title}" salva com sucesso!`);
    if (container) this.render(container, app);
    return true;
  },

  getNextTabNumber(song) {
    let count = 0;
    let maxNum = 0;
    (song?.sections || []).forEach((sec) => {
      (sec.chords || []).forEach((item) => {
        if (item && item.kind === 'tab') {
          count++;
          const m = (item.title || '').match(/^tab\s+(\d+)$/i);
          if (m) maxNum = Math.max(maxNum, Number(m[1]));
        }
      });
    });
    return Math.max(count, maxNum) + 1;
  },

  getItemDisplayLabel(item) {
    if (!item) return '';
    if (item.kind === 'tab') return `TAB: ${item.title || 'Tab'}`;
    return Theory.getChordDisplayName(item.rootPc, item.type);
  },

  applyExternal(opts = {}) {
    this.ensureLoaded();
    if (opts.importProg) {
      let song = this.getActiveSong();
      if (!song) {
        song = {
          id: `song_${Date.now()}`,
          title: opts.importProg.label || 'Nova Música',
          keyPc: safePc(opts.importProg.keyPc, 0),
          bpm: RhythmEngine.bpm || 110,
          updatedAt: Date.now(),
          sections: [],
        };
        this.state.songs.unshift(song);
        this.state.activeSongId = song.id;
      }
      const secId = `sec_${Date.now()}`;
      const importedChords = (opts.importProg.chords || []).map((c, idx) => {
        if (Array.isArray(c.customSteps) && c.customSteps.length) {
          this.state.momentaryChordSteps[`${secId}:${idx}`] = c.customSteps.slice();
        }
        return {
          rootPc: safePc(c.rootPc, 0),
          type: c.type || 'maj',
          beats: Number(c.beats) || 4,
          shapeIdx: Number.isInteger(c.shapeIdx) ? c.shapeIdx : 0,
        };
      });
      song.sections.push({
        id: secId,
        type: 'Refrão',
        repeats: 2,
        scaleId: opts.importProg.scaleId && Theory.hasScale(opts.importProg.scaleId) ? opts.importProg.scaleId : 'major',
        scaleRootPc: safePc(opts.importProg.keyPc, 0),
        chords: importedChords,
        notes: `Importado de Progressões: ${opts.importProg.label || ''}`,
      });
      this.save();
    }
  },

  unmount() {
    if (this._cleanupTabRecorder) {
      this._cleanupTabRecorder();
      this._cleanupTabRecorder = null;
    }
    this.stopPlayback(this._lastContainer);
    if (this._stageA11yCleanup) {
      this._stageA11yCleanup();
      this._stageA11yCleanup = null;
    }
    this.state.stageMode = false;
    this._lastContainer = null;
  },

  getEffectiveBpm(song) {
    return this.state.momentaryBpm ?? song.bpm ?? RhythmEngine.bpm;
  },

  getEffectiveCadenceId() {
    return this.state.momentaryCadenceId ?? AudioEngine.chordCadence;
  },

  getSectionRepeats(sec) {
    return Math.max(1, Math.min(16, Number(sec.repeats) || 1));
  },

  getStepsForComposerChord(secId, cIdx) {
    const mom = this.state.momentaryChordSteps[`${secId}:${cIdx}`];
    if (Array.isArray(mom) && mom.length >= 2) return mom;
    const song = this.getActiveSong();
    const sec = song?.sections?.find((s) => s.id === secId);
    const ch = sec?.chords?.[cIdx];
    if (ch && ch.kind !== 'tab' && Array.isArray(ch.customSteps) && ch.customSteps.length >= 2) {
      return ch.customSteps;
    }
    return getPresetSteps(this.getEffectiveCadenceId());
  },

  /**
   * Re-indexes momentaryChordSteps keys for a section when an item is removed at removedIdx.
   */
  shiftMomentaryStepsOnRemove(secId, removedIdx, newLen) {
    const updated = {};
    for (let i = 0; i < newLen; i++) {
      const oldIdx = i >= removedIdx ? i + 1 : i;
      const oldKey = `${secId}:${oldIdx}`;
      if (this.state.momentaryChordSteps[oldKey]) {
        updated[`${secId}:${i}`] = this.state.momentaryChordSteps[oldKey];
      }
    }
    // Clear old keys for this section
    Object.keys(this.state.momentaryChordSteps).forEach((k) => {
      if (k.startsWith(`${secId}:`)) delete this.state.momentaryChordSteps[k];
    });
    Object.assign(this.state.momentaryChordSteps, updated);
  },

  clearSectionMomentarySteps(secId) {
    Object.keys(this.state.momentaryChordSteps).forEach((k) => {
      if (k.startsWith(`${secId}:`)) delete this.state.momentaryChordSteps[k];
    });
  },

  adjustEditingKeyOnRemove(secId, removedIdx) {
    ['editingKey', 'editingTabKey'].forEach((prop) => {
      const k = this.state[prop];
      if (!k || k.secId !== secId) return;
      if (k.cIdx === removedIdx) this.state[prop] = null;
      else if (k.cIdx > removedIdx) k.cIdx -= 1;
    });
  },

  moveSongItem(song, fromSIdx, fromCIdx, toSIdx, toCIdx) {
    const fromSec = song.sections[fromSIdx];
    const toSec = song.sections[toSIdx];
    if (!fromSec || !toSec) return false;
    if (fromCIdx < 0 || fromCIdx >= fromSec.chords.length) return false;
    const clampedTo = Math.max(0, Math.min(toSec.chords.length, toCIdx));
    if (fromSIdx === toSIdx && (fromCIdx === clampedTo || fromCIdx === toCIdx)) return false;

    const movedSteps = this.state.momentaryChordSteps[`${fromSec.id}:${fromCIdx}`]
      ? this.state.momentaryChordSteps[`${fromSec.id}:${fromCIdx}`].slice()
      : null;

    // Extract item & shift source section's momentary steps
    const [moved] = fromSec.chords.splice(fromCIdx, 1);
    this.shiftMomentaryStepsOnRemove(fromSec.id, fromCIdx, fromSec.chords.length);

    // Compute final insertion index in destination section
    const insertIdx = Math.max(0, Math.min(toSec.chords.length, toCIdx));

    // Shift destination section's momentary steps up from insertIdx
    const toUpdated = {};
    for (let i = 0; i < toSec.chords.length; i++) {
      const oldKey = `${toSec.id}:${i}`;
      if (this.state.momentaryChordSteps[oldKey]) {
        const destIdx = i >= insertIdx ? i + 1 : i;
        toUpdated[`${toSec.id}:${destIdx}`] = this.state.momentaryChordSteps[oldKey];
      }
    }
    this.clearSectionMomentarySteps(toSec.id);
    Object.assign(this.state.momentaryChordSteps, toUpdated);

    toSec.chords.splice(insertIdx, 0, moved);
    if (movedSteps) {
      this.state.momentaryChordSteps[`${toSec.id}:${insertIdx}`] = movedSteps;
    }

    // Remap editingKey / editingTabKey cleanly
    ['editingKey', 'editingTabKey'].forEach((prop) => {
      const k = this.state[prop];
      if (!k) return;
      if (k.secId === fromSec.id && k.cIdx === fromCIdx) {
        this.state[prop] = { sIdx: toSIdx, cIdx: insertIdx, secId: toSec.id };
      } else {
        if (k.secId === fromSec.id && k.cIdx > fromCIdx) k.cIdx -= 1;
        if (k.secId === toSec.id && k.cIdx >= insertIdx) k.cIdx += 1;
      }
    });

    return true;
  },

  getUniformSectionSteps(sec) {
    const chordIndices = sec.chords
      .map((item, idx) => (item && item.kind !== 'tab' ? idx : -1))
      .filter((idx) => idx >= 0);
    if (!chordIndices.length) return null;
    const first = this.getStepsForComposerChord(sec.id, chordIndices[0]);
    const sig = first.join(',');
    for (let i = 1; i < chordIndices.length; i++) {
      if (this.getStepsForComposerChord(sec.id, chordIndices[i]).join(',') !== sig) return null;
    }
    return first;
  },

  renderSectionSummaryHTML(sec, sIdx) {
    if (!sec.chords.length) return '<span class="muted-text small">Sem acordes ou tabs</span>';
    const itemsHtml = sec.chords
      .map((item, cIdx) => {
        const key = `${sIdx}:${cIdx}`;
        const isNow = this.state.activeChordKey === key;
        if (item.kind === 'tab') {
          return `<span class="summary-chord-tag summary-tab-tag ${isNow ? 'playing' : ''}" data-sum-key="${key}">TAB: ${escapeHtml(item.title || 'Tab')}</span>`;
        }
        const nm = Theory.getChordDisplayName(item.rootPc, item.type);
        return `<span class="summary-chord-tag ${isNow ? 'playing' : ''}" data-sum-key="${key}">${escapeHtml(nm)}</span>`;
      })
      .join('');

    const uniformSteps = this.getUniformSectionSteps(sec);
    const hasChords = sec.chords.some((item) => item.kind !== 'tab');
    const cadenceHtml = !hasChords
      ? `<span class="badge badge-info" style="font-size:10.5px;">Riff / TAB</span>`
      : uniformSteps
        ? renderInlineCadenceIconsHTML(uniformSteps)
        : `<span class="badge badge-muted" style="font-size:10.5px;">Cadência mista</span>`;

    return `
      <div class="sec-summary-strip">
        <div class="summary-chords-seq">${itemsHtml}</div>
        ${cadenceHtml}
      </div>
    `;
  },

  getChordShape(ch, tuning) {
    const pool = ChordEngine.getVoicings(ch.rootPc, ch.type, tuning);
    if (!pool.length) {
      const fallbackType = /^(m(?!aj)|min|dim)/i.test(ch.type || '') ? 'min' : 'maj';
      const fallback = ChordEngine.getVoicings(ch.rootPc, fallbackType, tuning);
      return { voicing: fallback[0] || null, pool: fallback, safeIdx: 0 };
    }
    const idx = Number.isInteger(ch.shapeIdx) ? ch.shapeIdx : 0;
    const safeIdx = ((idx % pool.length) + pool.length) % pool.length;
    return { voicing: pool[safeIdx], pool, safeIdx };
  },

  buildEntriesForSections(sectionsList) {
    const entries = [];
    sectionsList.forEach(({ sec, sIdx }) => {
      const reps = this.getSectionRepeats(sec);
      for (let r = 1; r <= reps; r++) {
        sec.chords.forEach((chord, cIdx) => {
          entries.push({ sIdx, cIdx, secId: sec.id, chord, rep: r, totalReps: reps });
        });
      }
    });
    return entries;
  },

  playTimeline(container, song, entries, playingSectionId = null) {
    const tuning = Theory.getTuning();
    const bpm = this.getEffectiveBpm(song);
    const cadence = this.getEffectiveCadenceId();

    const timelineItems = entries.map((e) => {
      if (e.chord && e.chord.kind === 'tab') {
        return { kind: 'tab', tab: e.chord, tuning };
      }
      const { voicing } = this.getChordShape(e.chord, tuning);
      const midis = voicing
        ? voicing.stringNotes.filter((n) => !n.muted).map((n) => n.midi)
        : Theory.getChordType(e.chord.type).intervals.map((iv) => 48 + e.chord.rootPc + iv);
      return {
        midis,
        customSteps: this.getStepsForComposerChord(e.secId, e.cIdx),
        cadence,
      };
    });

    this.state.isPlaying = true;
    this.state.playingSectionId = playingSectionId;

    const mainPlayBtn = container.querySelector('#comp-play-song');
    if (mainPlayBtn) mainPlayBtn.innerHTML = `${icon('stop', 14)}<span>Parar</span>`;
    const stagePlayBtn = container.querySelector('#stage-comp-play');
    if (stagePlayBtn) stagePlayBtn.innerHTML = `${icon('stop', 14)}<span>Parar</span>`;

    AudioEngine.playProgression(timelineItems, {
      bpm,
      cadence,
      loop: false,
      onChord: (flatIdx, itemDurMs = 2000) => {
        const entry = entries[flatIdx];
        if (!entry) return;
        const chKey = `${entry.sIdx}:${entry.cIdx}`;
        const sweepMs = `${Math.max(120, Math.round(itemDurMs))}ms`;
        this.state.activeChordKey = chKey;
        this.state.playingSectionId = entry.secId;
        this.state.activeRepInfo = { secId: entry.secId, rep: entry.rep, totalReps: entry.totalReps };
        this.state.activeTabCol = -1;

        container.querySelectorAll('.composer-chord-card, .stage-chord-card, .stage-tab-row').forEach((el) => {
          const isNow = el.dataset.chKey === chKey;
          el.classList.remove('playing');
          if (isNow) {
            el.style.setProperty('--sweep-dur', sweepMs);
            void el.offsetWidth;
            el.classList.add('playing');
            if (this.state.stageMode) {
              el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
          }
        });
        container.querySelectorAll('.summary-chord-tag').forEach((el) => {
          el.classList.toggle('playing', el.dataset.sumKey === chKey);
        });
        container.querySelectorAll('.composer-sec-card').forEach((secEl) => {
          secEl.classList.toggle('playing-section', secEl.dataset.secId === entry.secId);
        });
        container.querySelectorAll('[data-rep-status]').forEach((el) => {
          if (el.dataset.repStatus === entry.secId && entry.totalReps > 1) {
            el.textContent = `Rep ${entry.rep}/${entry.totalReps}`;
            el.hidden = false;
          } else {
            el.hidden = true;
          }
        });

        // Clear any leftover stage tab note highlights from previous tabs
        container.querySelectorAll('.stage-tab-note.is-now').forEach((n) => n.classList.remove('is-now'));

        if (entry.chord.kind !== 'tab') {
          const strip = container.querySelector('#comp-pb-strum-strip');
          if (strip && strip.parentElement) {
            strip.parentElement.innerHTML = `<span class="pb-label" style="min-width:68px;">Levada</span>${renderStrumStripHTML(this.getStepsForComposerChord(entry.secId, entry.cIdx), { activeStep: 0, stripId: 'comp-pb-strum-strip' })}`;
          }
        }
      },
      onTabCol: (flatIdx, colIdx, beatIdx, colMs = 260) => {
        const entry = entries[flatIdx];
        if (!entry) return;
        const chKey = `${entry.sIdx}:${entry.cIdx}`;
        const sweepMs = `${Math.max(85, Math.round(colMs))}ms`;
        this.state.activeTabCol = colIdx;
        this.state.activeBeat = beatIdx;
        container.querySelectorAll('.beat-dot').forEach((d, bi) => d.classList.toggle('on', bi === beatIdx));

        // 1. Normal mode mini card preview
        container.querySelectorAll('.tab-visual-preview').forEach((pv) => {
          const isTarget = pv.dataset.tabCardKey === chKey;
          pv.querySelectorAll('.tab-prev-cell').forEach((cell) => {
            cell.classList.remove('is-now');
            if (isTarget && cell.classList.contains('has-note') && Number(cell.dataset.tcol) === colIdx) {
              cell.style.setProperty('--sweep-dur', sweepMs);
              void cell.offsetWidth;
              cell.classList.add('is-now');
            }
          });
        });

        // 2. Stage Mode full-width ASCII tab — left-to-right color sweep on NOTES & TECHNIQUES ONLY (dashes untouched!)
        container.querySelectorAll('.stage-tab-ascii').forEach((asciiEl) => {
          const isTarget = asciiEl.dataset.tabCardKey === chKey;
          asciiEl.querySelectorAll('.stage-tab-note').forEach((noteEl) => {
            noteEl.classList.remove('is-now');
            if (isTarget && Number(noteEl.dataset.tcol) === colIdx) {
              noteEl.style.setProperty('--sweep-dur', sweepMs);
              void noteEl.offsetWidth;
              noteEl.classList.add('is-now');
            }
          });
          if (isTarget) {
            const activeStanza = [...asciiEl.querySelectorAll('.stage-tab-stanza')].find(
              (st) => colIdx >= Number(st.dataset.stanzaStart) && colIdx <= Number(st.dataset.stanzaEnd)
            );
            activeStanza?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        });

        // 3. Inline Tab Editor if currently open
        if (this.state.editingTabKey && this.state.editingTabKey.secId === entry.secId && this.state.editingTabKey.cIdx === entry.cIdx) {
          container.querySelectorAll('.tab-col-hdr, .tab-cell-input').forEach((el) => {
            const c = Number(el.dataset.teColhdr ?? el.dataset.teCol);
            el.classList.toggle('is-now', c === colIdx);
          });
        }
      },
      onBeatStep: (flatIdx, stepIdx, beatIdx, eighthMs = 260) => {
        const entry = entries[flatIdx];
        if (!entry || entry.chord.kind === 'tab') return;
        const sweepMs = `${Math.max(85, Math.round(eighthMs))}ms`;
        this.state.activeStep = stepIdx;
        this.state.activeBeat = beatIdx;
        highlightStrumStep(container, 'comp-pb', stepIdx);
        container.querySelectorAll('.beat-dot').forEach((d, bi) => d.classList.toggle('on', bi === (beatIdx % 4)));

        const chKey = `${entry.sIdx}:${entry.cIdx}`;
        container.querySelectorAll('.stage-cadence-box').forEach((box) => {
          const isTarget = box.dataset.stageCadKey === chKey;
          box.querySelectorAll('.mini-strum-cell').forEach((cell) => {
            cell.classList.remove('is-now');
            if (isTarget && !cell.classList.contains('is-rest') && Number(cell.dataset.msStep) === stepIdx) {
              cell.style.setProperty('--sweep-dur', sweepMs);
              void cell.offsetWidth;
              cell.classList.add('is-now');
            }
          });
        });

        if (this.state.editingKey && this.state.editingKey.secId === entry.secId && this.state.editingKey.cIdx === entry.cIdx) {
          container.querySelectorAll('.strum-edit-btn').forEach((b) => b.classList.toggle('is-now', Number(b.dataset.ceStep) === stepIdx));
        }
      },
      onEnd: () => {
        this.stopPlayback(container);
      },
    });
  },

  stopPlayback(container) {
    AudioEngine.stopSequence();
    this.state.isPlaying = false;
    this.state.playingSectionId = null;
    this.state.activeChordKey = null;
    this.state.activeRepInfo = null;
    this.state.activeBeat = -1;
    this.state.activeStep = -1;
    this.state.activeTabCol = -1;
    const target = container || this._lastContainer;
    if (target) {
      target.querySelectorAll('.composer-chord-card, .stage-chord-card, .stage-tab-row, .summary-chord-tag').forEach((el) => el.classList.remove('playing'));
      target.querySelectorAll('.composer-sec-card').forEach((el) => el.classList.remove('playing-section'));
      target.querySelectorAll('.beat-dot').forEach((d) => d.classList.remove('on'));
      target.querySelectorAll('.mini-strum-cell, .strum-edit-btn, .tab-prev-cell, .stage-tab-note, .tab-col-hdr, .tab-cell-input').forEach((c) => c.classList.remove('is-now'));
      target.querySelectorAll('[data-rep-status]').forEach((el) => { el.hidden = true; });
      highlightStrumStep(target, 'comp-pb', -1);
      const b = target.querySelector('#comp-play-song');
      if (b) b.innerHTML = `${icon('play', 14)}<span>Tocar Música</span>`;
      const sb = target.querySelector('#stage-comp-play');
      if (sb) sb.innerHTML = `${icon('play', 14)}<span>Tocar Música</span>`;
    }
  },

  previewTabNote(tuning, vStr, note) {
    if (!note) return;
    if (note.fret === 'x' || note.fret === 'X') {
      AudioEngine.playPercussiveMute();
      return;
    }
    const strCount = tuning.strings || tuning.midi.length;
    const openMidi = tuning.midi[strCount - 1 - vStr];
    if (openMidi === undefined) return;
    const fretNum = Number(note.fret);
    if (!Number.isFinite(fretNum) || fretNum < 0) return;
    const optNum = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
    let bendSemitones = null;
    const bendTo = optNum(note.bendTo);
    const bendFrom = optNum(note.bendFrom);
    if (note.tech === 'b' && bendTo !== null) bendSemitones = Math.max(0.5, bendTo - fretNum);
    else if (note.tech === 'r' && bendFrom !== null) bendSemitones = Math.max(0.5, bendFrom - fretNum);
    const slideFrom = optNum(note.slideFrom);
    const slideSemitones = slideFrom !== null ? Math.abs(fretNum - slideFrom) : null;
    const trillTo = optNum(note.trillTo);
    const trillSemitones = trillTo !== null ? Math.max(1, Math.abs(trillTo - fretNum)) : 2;
    AudioEngine.playNote(openMidi + fretNum, 0.75, 0, 0.85, {
      palmMute: note.tech === 'pm',
      legato: note.tech === 'h' || note.tech === 'p' || note.tech === 't' || note.tech === 'r' || note.entry === 'h' || note.entry === 'p' || note.entry === 't',
      tech: note.tech || '',
      entry: note.entry || '',
      bendSemitones,
      slideSemitones,
      exitSlide: note.exitSlide || '',
      vib: note.vib || 0,
      trillSemitones,
    });
  },

  createDefaultSong() {
    return {
      id: `song_${Date.now()}`,
      title: `Composição #${(this.state.songs?.length || 0) + 1}`,
      keyPc: 0,
      bpm: RhythmEngine.bpm || 110,
      updatedAt: Date.now(),
      sections: [
        { id: `sec_${Date.now()}_1`, type: 'Verso', repeats: 2, scaleId: 'major', scaleRootPc: 0, chords: [{ rootPc: 0, type: 'maj', beats: 4, shapeIdx: 0 }, { rootPc: 7, type: 'maj', beats: 4, shapeIdx: 0 }], notes: '' },
        { id: `sec_${Date.now()}_2`, type: 'Refrão', repeats: 2, scaleId: 'pentatonic_major', scaleRootPc: 0, chords: [{ rootPc: 5, type: 'maj', beats: 4, shapeIdx: 0 }, { rootPc: 7, type: 'maj', beats: 4, shapeIdx: 0 }], notes: '' },
      ],
    };
  },

  render(container, app) {
    this._lastContainer = container;
    if (this._cleanupTabRecorder) {
      this._cleanupTabRecorder();
      this._cleanupTabRecorder = null;
    }
    if (this._stageA11yCleanup) {
      this._stageA11yCleanup();
      this._stageA11yCleanup = null;
    }
    this.ensureLoaded();
    const song = this.getActiveSong();
    const tuning = Theory.getTuning();

    if (!song) {
      container.innerHTML = `
        <div class="module-header">
          <div>
            <h2 class="module-title">Compositor de Músicas</h2>
            <p class="module-subtitle">Combine acordes (com batidas e durações customizáveis) e tablaturas editáveis.</p>
          </div>
          <div class="action-bar stable-actions">
            <button type="button" id="comp-new-song" class="btn btn-primary btn-sm">${icon('plus', 14)} Nova Música</button>
          </div>
        </div>
        <section class="card empty-state">
          <h3>Nenhuma música cadastrada</h3>
          <p class="muted-text">Crie sua primeira composição ou importe uma progressão pronta para começar.</p>
          <button type="button" id="comp-empty-new-song" class="btn btn-primary" style="margin-top:12px;">${icon('plus', 14)} Criar Primeira Música</button>
        </section>
      `;
      const createFirst = () => {
        const newSong = this.createDefaultSong();
        this.state.songs.unshift(newSong);
        this.state.activeSongId = newSong.id;
        this.save();
        app.toast('Nova música criada!');
        this.render(container, app);
      };
      container.querySelector('#comp-new-song')?.addEventListener('click', createFirst);
      container.querySelector('#comp-empty-new-song')?.addEventListener('click', createFirst);
      return;
    }

    const effBpm = this.getEffectiveBpm(song);
    const effCadence = this.getEffectiveCadenceId();
    const hasPersistedCadences = song.sections.some((sec) =>
      (sec.chords || []).some((c) => c && c.kind !== 'tab' && Array.isArray(c.customSteps) && c.customSteps.length >= 2)
    );
    const hasCustomCadences = Object.keys(this.state.momentaryChordSteps).length > 0 || hasPersistedCadences;
    const clip = this.state.itemClipboard;
    const savedTime = this.formatSavedTime(song.updatedAt);

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Compositor de Músicas</h2>
          <p class="module-subtitle">Combine acordes (com batidas e durações customizáveis) e tablaturas editáveis; copie, corte e cole itens entre sessões.</p>
        </div>
        <div class="action-bar stable-actions">
          <button type="button" id="comp-play-song" class="btn btn-primary btn-play-toggle">${icon(this.state.isPlaying ? 'stop' : 'play', 14)}<span>${this.state.isPlaying ? 'Parar' : 'Tocar Música'}</span></button>
          <button type="button" id="comp-save-song" class="btn ${this.state.hasUnsavedChanges ? 'btn-gold-active' : 'btn-secondary'} btn-sm" title="Salvar alterações, BPM e batidas customizadas desta música">${icon('save', 14)}<span>${this.state.hasUnsavedChanges ? 'Salvar Música *' : 'Salvar Música'}</span></button>
          <button type="button" id="comp-stage-btn" class="btn btn-ghost btn-sm">${icon('maximize', 14)} Modo Palco</button>
          <button type="button" id="comp-new-song" class="btn btn-ghost btn-sm">${icon('plus', 14)} Nova Música</button>
          <button type="button" id="comp-export-pdf" class="btn btn-ghost btn-sm">${icon('fileText', 14)} PDF</button>
        </div>
      </div>

      <!-- Song Header & Momentary Playback Bar -->
      <section class="card">
        <div class="composer-top-bar">
          <div class="inline-control">
            <label class="field-label" for="comp-song-select">Música</label>
            <select id="comp-song-select" class="select-control select-sm">
              ${this.state.songs.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === song.id ? 'selected' : ''}>${escapeHtml(s.title)}</option>`).join('')}
            </select>
          </div>
          <div class="inline-control" style="flex:1;min-width:180px;">
            <label class="field-label" for="comp-song-title">Título</label>
            <input type="text" id="comp-song-title" class="input-control input-sm" value="${escapeHtml(song.title)}">
          </div>
          <div class="inline-control">
            <label class="field-label" for="comp-song-key">Tom</label>
            <select id="comp-song-key" class="select-control select-sm">
              ${Theory.getAllRoots().map((r) => `<option value="${r.pc}" ${r.pc === song.keyPc ? 'selected' : ''}>${r.label}</option>`).join('')}
            </select>
          </div>
          <div class="inline-control" style="align-self:flex-end;">
            <span id="comp-save-status" class="badge ${this.state.hasUnsavedChanges ? 'badge-gold' : 'badge-success'}">
              ${this.state.hasUnsavedChanges ? 'Alterações pendentes' : (savedTime ? `Salvo às ${savedTime}` : 'Salvo')}
            </span>
          </div>
          <div class="inline-control" style="align-self:flex-end;">
            <button type="button" id="comp-del-song" class="btn btn-ghost btn-sm text-red">${icon('trash', 14)} Excluir</button>
          </div>
        </div>

        <div style="margin-top:12px;">
          ${renderPlaybackControlsHTML({
            mode: 'chord',
            bpm: effBpm,
            cadence: effCadence,
            idPrefix: 'comp-pb',
            activeStep: this.state.activeStep,
            momentaryOnly: true,
          })}
        </div>

        <div class="add-section-bar">
          <span class="field-label" style="margin:0;">Adicionar sessão:</span>
          ${SECTION_TYPES.map((st) => `<button type="button" class="pill-btn pill-xs" data-add-sec="${escapeHtml(st)}">${icon('plus', 11)} ${escapeHtml(st)}</button>`).join('')}
          ${hasCustomCadences ? `<button type="button" id="comp-reset-cad" class="btn btn-ghost btn-xs" style="margin-left:auto;">${icon('rotateCcw', 12)} Resetar Batidas Momentâneas</button>` : ''}
        </div>
      </section>

      <!-- Sections with Summary Strip, Repeats, Visual Chord & TAB Cards -->
      <div class="composer-sections">
        ${song.sections.map((sec, sIdx) => {
          const sc = Theory.getScale(sec.scaleId);
          const scRootName = Theory.pcToNote(sec.scaleRootPc, Theory.useFlatsForRoot(sec.scaleRootPc));
          const reps = this.getSectionRepeats(sec);
          const isEditingThisSec = this.state.editingKey && this.state.editingKey.secId === sec.id && this.state.editingKey.cIdx < sec.chords.length && sec.chords[this.state.editingKey.cIdx]?.kind !== 'tab';
          const isEditingTabThisSec = this.state.editingTabKey && this.state.editingTabKey.secId === sec.id && this.state.editingTabKey.cIdx < sec.chords.length && sec.chords[this.state.editingTabKey.cIdx]?.kind === 'tab';

          return `
            <section class="card composer-sec-card ${this.state.playingSectionId === sec.id ? 'playing-section' : ''}" data-sec-id="${escapeHtml(sec.id)}">
              <!-- Top Section Summary Line -->
              <div class="sec-top-summary-bar">
                <div class="sec-summary-left">
                  <span class="sec-badge">${escapeHtml(sec.type)}</span>
                  <div class="sec-repeat-control" title="Quantas vezes este trecho se repete">
                    ${icon('repeat', 12)}
                    <input type="number" class="sec-repeat-input mono-text" data-sidx="${sIdx}" min="1" max="16" value="${reps}" aria-label="Repetições de ${escapeHtml(sec.type)}">
                    <span>×</span>
                  </div>
                  <span class="badge badge-gold" data-rep-status="${escapeHtml(sec.id)}" ${this.state.activeRepInfo?.secId === sec.id && reps > 1 ? '' : 'hidden'}>
                    ${this.state.activeRepInfo?.secId === sec.id ? `Rep ${this.state.activeRepInfo.rep}/${this.state.activeRepInfo.totalReps}` : ''}
                  </span>
                  ${this.renderSectionSummaryHTML(sec, sIdx)}
                </div>
                <div class="action-bar">
                  <button type="button" class="btn btn-primary btn-xs sec-play" data-sidx="${sIdx}">${icon('play', 12)} Tocar (${reps}×)</button>
                  <button type="button" class="btn btn-ghost btn-icon-xs text-red sec-del" data-sidx="${sIdx}" aria-label="Remover sessão ${escapeHtml(sec.type)}">${icon('trash', 13)}</button>
                </div>
              </div>

              <!-- Section Settings Row -->
              <div class="sec-meta-row">
                <select class="select-control select-xs sec-type-sel" data-sidx="${sIdx}" aria-label="Tipo de sessão">
                  ${SECTION_TYPES.map((t) => `<option value="${escapeHtml(t)}" ${t === sec.type ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
                </select>
                <span class="muted-text small">Escala sugerida:</span>
                <select class="select-control select-xs sec-scale-root" data-sidx="${sIdx}" aria-label="Tônica da escala sugerida">
                  ${Theory.getAllRoots().map((r) => `<option value="${r.pc}" ${r.pc === sec.scaleRootPc ? 'selected' : ''}>${r.short || r.label}</option>`).join('')}
                </select>
                <select class="select-control select-xs sec-scale-id" data-sidx="${sIdx}" aria-label="Escala sugerida">
                  ${Theory.getScales().map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === sec.scaleId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-ghost btn-xs sec-open-scale" data-r="${sec.scaleRootPc}" data-sc="${escapeHtml(sec.scaleId)}">Ver Escala ${icon('arrowRight', 12)}</button>
              </div>

              <!-- Visual Chord & TAB Riff Cards (Flex-Wrap — Zero Overlap!) -->
              <div class="composer-chords-grid" data-sec-grid="${sIdx}">
                ${sec.chords.map((ch, cIdx) => {
                  const chKey = `${sIdx}:${cIdx}`;
                  const canMoveLeft = cIdx > 0;
                  const canMoveRight = cIdx < sec.chords.length - 1;

                  // --- TAB / RIFF CARD ---
                  if (ch.kind === 'tab') {
                    const isEditingTab = isEditingTabThisSec && this.state.editingTabKey.cIdx === cIdx;
                    const totalBeats = getTabTotalBeats(ch);
                    const activeCol = this.state.activeChordKey === chKey ? this.state.activeTabCol : -1;
                    const tabTitle = ch.title || 'Tab';
                    return `
                      <div class="composer-chord-card composer-tab-card ${this.state.activeChordKey === chKey ? 'playing' : ''} ${isEditingTab ? 'editing-cadence' : ''}" draggable="true" data-ch-key="${chKey}" data-sidx="${sIdx}" data-cidx="${cIdx}">
                        <div class="ccard-head">
                          <span class="drag-handle" title="Arraste para reordenar">${icon('grip', 13)}</span>
                          <span class="badge badge-info">TAB</span>
                          <strong class="ccard-name tab-card-title" title="${escapeHtml(tabTitle)}">${escapeHtml(tabTitle)}</strong>
                          <span class="badge badge-muted">${totalBeats}t</span>
                          <div class="ccard-actions">
                            <button type="button" class="btn btn-ghost btn-icon-xs sec-move-left" data-sidx="${sIdx}" data-cidx="${cIdx}" ${canMoveLeft ? '' : 'disabled'} aria-label="Mover para esquerda" title="Mover para esquerda">${icon('chevronLeft', 11)}</button>
                            <button type="button" class="btn btn-ghost btn-icon-xs sec-move-right" data-sidx="${sIdx}" data-cidx="${cIdx}" ${canMoveRight ? '' : 'disabled'} aria-label="Mover para direita" title="Mover para direita">${icon('chevronRight', 11)}</button>
                            <button type="button" class="btn btn-ghost btn-icon-xs sec-copy-item" data-sidx="${sIdx}" data-cidx="${cIdx}" data-sec-id="${escapeHtml(sec.id)}" aria-label="Copiar tablatura" title="Copiar tablatura">${icon('copy', 11)}</button>
                            <button type="button" class="btn btn-ghost btn-icon-xs sec-cut-item" data-sidx="${sIdx}" data-cidx="${cIdx}" data-sec-id="${escapeHtml(sec.id)}" aria-label="Cortar tablatura" title="Cortar tablatura">${icon('scissors', 11)}</button>
                            <button type="button" class="btn btn-ghost btn-icon-xs text-red sec-rm-chord" data-sidx="${sIdx}" data-cidx="${cIdx}" data-sec-id="${escapeHtml(sec.id)}" aria-label="Remover tablatura" title="Remover tablatura">${icon('close', 11)}</button>
                          </div>
                        </div>

                        <div class="ccard-tab-click sec-tab-play" data-sidx="${sIdx}" data-cidx="${cIdx}" tabindex="0" role="button" aria-label="Ouvir tablatura ${escapeHtml(tabTitle)}" title="Clique para ouvir esta tablatura">
                          ${renderTabCardPreviewHTML(ch, tuning, { activeCol, cardKey: chKey })}
                        </div>

                        <button type="button" class="btn ${isEditingTab ? 'btn-gold-active' : 'btn-secondary'} btn-xs comp-edit-tab" data-sidx="${sIdx}" data-cidx="${cIdx}" data-sec-id="${escapeHtml(sec.id)}" style="width:100%;margin-top:8px;">
                          ${icon('tab', 12)} ${isEditingTab ? 'Editando Tab' : 'Editar Tab'}
                        </button>
                      </div>
                    `;
                  }

                  // --- CHORD CARD ---
                  const name = Theory.getChordDisplayName(ch.rootPc, ch.type);
                  const { voicing, pool, safeIdx } = this.getChordShape(ch, tuning);
                  const steps = this.getStepsForComposerChord(sec.id, cIdx);
                  const hasCustomBeat = Boolean(
                    this.state.momentaryChordSteps[`${sec.id}:${cIdx}`]
                    || (Array.isArray(ch.customSteps) && ch.customSteps.length >= 2)
                  );
                  const isEditingCard = isEditingThisSec && this.state.editingKey.cIdx === cIdx;
                  const beatLabel = Number.isInteger(steps.length / 2) ? `${steps.length / 2}t` : `${(steps.length / 2).toFixed(1)}t`;

                  return `
                    <div class="composer-chord-card ${this.state.activeChordKey === chKey ? 'playing' : ''} ${isEditingCard ? 'editing-cadence' : ''}" draggable="true" data-ch-key="${chKey}" data-sidx="${sIdx}" data-cidx="${cIdx}">
                      <div class="ccard-head">
                        <span class="drag-handle" title="Arraste para reordenar">${icon('grip', 13)}</span>
                        <strong class="ccard-name">${escapeHtml(name)}</strong>
                        <span class="badge ${steps.length !== 8 ? 'badge-gold' : 'badge-muted'}" title="${steps.length} batidas (${beatLabel})">${beatLabel}</span>
                        <div class="ccard-actions">
                          <button type="button" class="btn btn-ghost btn-icon-xs sec-move-left" data-sidx="${sIdx}" data-cidx="${cIdx}" ${canMoveLeft ? '' : 'disabled'} aria-label="Mover para esquerda" title="Mover para esquerda">${icon('chevronLeft', 11)}</button>
                          <button type="button" class="btn btn-ghost btn-icon-xs sec-move-right" data-sidx="${sIdx}" data-cidx="${cIdx}" ${canMoveRight ? '' : 'disabled'} aria-label="Mover para direita" title="Mover para direita">${icon('chevronRight', 11)}</button>
                          <button type="button" class="btn btn-ghost btn-icon-xs sec-copy-item" data-sidx="${sIdx}" data-cidx="${cIdx}" data-sec-id="${escapeHtml(sec.id)}" aria-label="Copiar acorde" title="Copiar acorde">${icon('copy', 11)}</button>
                          <button type="button" class="btn btn-ghost btn-icon-xs sec-cut-item" data-sidx="${sIdx}" data-cidx="${cIdx}" data-sec-id="${escapeHtml(sec.id)}" aria-label="Cortar acorde" title="Cortar acorde">${icon('scissors', 11)}</button>
                          <button type="button" class="btn btn-ghost btn-icon-xs text-red sec-rm-chord" data-sidx="${sIdx}" data-cidx="${cIdx}" data-sec-id="${escapeHtml(sec.id)}" aria-label="Remover acorde" title="Remover acorde">${icon('close', 11)}</button>
                        </div>
                      </div>

                      <div class="ccard-diagram sec-chord-play" data-sidx="${sIdx}" data-cidx="${cIdx}" tabindex="0" role="button" aria-label="Ouvir acorde ${escapeHtml(name)}" title="Clique para ouvir ${escapeHtml(name)}">
                        ${voicing ? renderVerticalChordSVG(voicing, { compact: false }) : `<div class="muted-text small">${escapeHtml(name)}</div>`}
                      </div>

                      <div>
                        ${pool.length > 1 ? `
                          <div class="shape-stepper">
                            <button type="button" class="btn btn-ghost btn-icon-xs comp-sh-prev" data-sidx="${sIdx}" data-cidx="${cIdx}" aria-label="Shape anterior">${icon('chevronLeft', 12)}</button>
                            <span class="stepper-text">Shape ${safeIdx + 1}/${pool.length}</span>
                            <button type="button" class="btn btn-ghost btn-icon-xs comp-sh-next" data-sidx="${sIdx}" data-cidx="${cIdx}" aria-label="Próximo shape">${icon('chevronRight', 12)}</button>
                          </div>
                        ` : ''}

                        <div class="pchord-shape-label" title="${escapeHtml(voicing?.label || '')}">${voicing ? `${escapeHtml(voicing.label)} · Casas ${voicing.minFret}–${voicing.maxFret}` : ''}</div>

                        <button type="button" class="btn ${isEditingCard || hasCustomBeat ? 'btn-gold-active' : 'btn-ghost'} btn-xs comp-edit-cadence" data-sidx="${sIdx}" data-cidx="${cIdx}" data-sec-id="${escapeHtml(sec.id)}" style="width:100%;margin-top:6px;">
                          ${icon('sliders', 12)} ${hasCustomBeat ? 'Batida Custom' : 'Editar Batida'}
                        </button>
                      </div>
                    </div>
                  `;
                }).join('')}
                ${sec.chords.length === 0 ? '<div class="muted-text small" style="padding:14px;">Adicione acordes, tablaturas, arraste um card para cá ou cole um item copiado abaixo.</div>' : ''}
              </div>

              <!-- Momentary Per-Chord Cadence Editor (with Variable Beats) -->
              ${isEditingThisSec ? (() => {
                const cIdx = this.state.editingKey.cIdx;
                const ch = sec.chords[cIdx];
                const name = Theory.getChordDisplayName(ch.rootPc, ch.type);
                const chordCountInSec = sec.chords.filter((x) => x.kind !== 'tab').length;
                return renderChordCadenceEditorHTML({
                  chordLabel: `${sec.type} · ${name} (#${cIdx + 1})`,
                  steps: this.getStepsForComposerChord(sec.id, cIdx),
                  bpm: effBpm,
                  activeStep: this.state.activeChordKey === `${sIdx}:${cIdx}` ? this.state.activeStep : -1,
                  canReplicate: chordCountInSec > 1,
                  replicateLabel: `Replicar em ${sec.type}`,
                  editorId: `comp-cadence-editor-${sIdx}`,
                });
              })() : ''}

              <!-- Inline Interactive TAB Editor -->
              ${isEditingTabThisSec ? (() => {
                const cIdx = this.state.editingTabKey.cIdx;
                const tab = sec.chords[cIdx];
                return renderTabEditorHTML({
                  tab,
                  tuning,
                  selectedCell: this.state.tabSelectedCell,
                  rangeStart: this.state.tabRangeStart,
                  rangeEnd: this.state.tabRangeEnd,
                  tabRangeClipboard: this.state.tabRangeClipboard,
                  activeCol: this.state.activeChordKey === `${sIdx}:${cIdx}` ? this.state.activeTabCol : -1,
                  editorId: `comp-tab-editor-${sIdx}`,
                });
              })() : ''}

              <!-- Quick Add Chord / Tab / Paste / Progression Bar -->
              <div class="sec-add-controls">
                <select class="select-control select-xs add-ch-root" data-sidx="${sIdx}" aria-label="Tônica do novo acorde">
                  ${Theory.getAllRoots().map((r) => `<option value="${r.pc}" ${r.pc === song.keyPc ? 'selected' : ''}>${r.short || r.label}</option>`).join('')}
                </select>
                <select class="select-control select-xs add-ch-type" data-sidx="${sIdx}" aria-label="Tipo do novo acorde">
                  ${Theory.getChordTypes().map((ct) => `<option value="${escapeHtml(ct.id)}">${escapeHtml(ct.symbol || 'Maj')} (${escapeHtml(ct.name)})</option>`).join('')}
                </select>
                <button type="button" class="btn btn-secondary btn-xs sec-add-chord-btn" data-sidx="${sIdx}">${icon('plus', 12)} Acorde</button>

                <span class="divider-v"></span>

                <button type="button" class="btn btn-secondary btn-xs sec-add-tab-btn" data-sidx="${sIdx}" data-sec-id="${escapeHtml(sec.id)}" title="Criar nova tablatura vazia neste trecho">${icon('tab', 12)} + Tab</button>

                ${clip ? `
                  <button type="button" class="btn btn-gold-active btn-xs sec-paste-item" data-sidx="${sIdx}" data-sec-id="${escapeHtml(sec.id)}" title="Colar ${escapeHtml(clip.label)} em ${escapeHtml(sec.type)}">
                    ${icon('clipboard', 12)} Colar ${escapeHtml(clip.label)}
                  </button>
                ` : ''}

                <span class="divider-v"></span>

                <select class="select-control select-xs add-prog-tpl" data-sidx="${sIdx}" aria-label="Importar progressão pronta">
                  <option value="">Importar progressão pronta...</option>
                  ${Theory.getProgressions().map((p) => `<option value="${escapeHtml(p.id)}">[${escapeHtml(p.genre)}] ${escapeHtml(p.name)}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-ghost btn-xs sec-add-prog-btn" data-sidx="${sIdx}">Inserir</button>
              </div>

              <div class="sec-notes-row">
                <input type="text" class="input-control input-sm sec-notes-input" data-sidx="${sIdx}" aria-label="Notas de arranjo da sessão ${escapeHtml(sec.type)}" placeholder="Notas de arranjo, levada ou dicas de solo (${escapeHtml(scRootName)} ${escapeHtml(sc.name)})..." value="${escapeHtml(sec.notes || '')}">
              </div>
            </section>
          `;
        }).join('')}
      </div>

      <!-- Horizontal Stage / Focus Mode Overlay -->
      ${this.state.stageMode ? `
        <div class="stage-overlay" id="comp-stage-overlay" role="dialog" aria-modal="true" aria-label="Modo Palco — ${escapeHtml(song.title)}">
          <div class="stage-header">
            <div>
              <h2 class="stage-title">${escapeHtml(song.title)}</h2>
              <div class="stage-beat-dots">
                <span class="beat-dot ${this.state.activeBeat === 0 ? 'on' : ''}">1</span>
                <span class="beat-dot ${this.state.activeBeat === 1 ? 'on' : ''}">2</span>
                <span class="beat-dot ${this.state.activeBeat === 2 ? 'on' : ''}">3</span>
                <span class="beat-dot ${this.state.activeBeat === 3 ? 'on' : ''}">4</span>
                <span id="stage-comp-bpm-label" class="mono-text muted-text" style="margin-left:10px;">${effBpm} BPM</span>
              </div>
            </div>
            <div class="action-bar stable-actions">
              <button type="button" id="stage-comp-play" class="btn btn-primary btn-play-toggle">${icon(this.state.isPlaying ? 'stop' : 'play', 14)}<span>${this.state.isPlaying ? 'Parar' : 'Tocar Música'}</span></button>
              <button type="button" id="stage-comp-close" class="btn btn-ghost">${icon('minimize', 15)} Sair do Palco</button>
            </div>
          </div>

          <div class="stage-sections-wrap">
            ${song.sections.map((sec, sIdx) => {
              const reps = this.getSectionRepeats(sec);
              return `
                <div class="stage-section-block">
                  <div class="stage-sec-title">
                    <span class="sec-badge">${escapeHtml(sec.type)}</span>
                    <span class="badge badge-info">${reps}×</span>
                    <span class="badge badge-gold" data-rep-status="${escapeHtml(sec.id)}" ${this.state.activeRepInfo?.secId === sec.id && reps > 1 ? '' : 'hidden'}>
                      ${this.state.activeRepInfo?.secId === sec.id ? `Rep ${this.state.activeRepInfo.rep}/${this.state.activeRepInfo.totalReps}` : ''}
                    </span>
                    ${this.renderSectionSummaryHTML(sec, sIdx)}
                  </div>
                  ${(() => {
                    const rows = [];
                    let chordBuf = [];
                    sec.chords.forEach((ch, cIdx) => {
                      if (ch.kind === 'tab') {
                        if (chordBuf.length) {
                          rows.push({ kind: 'chords', items: chordBuf });
                          chordBuf = [];
                        }
                        rows.push({ kind: 'tab', ch, cIdx });
                      } else {
                        chordBuf.push({ ch, cIdx });
                      }
                    });
                    if (chordBuf.length) rows.push({ kind: 'chords', items: chordBuf });

                    return rows.map((row) => {
                      if (row.kind === 'tab') {
                        const { ch, cIdx } = row;
                        const chKey = `${sIdx}:${cIdx}`;
                        const activeCol = this.state.activeChordKey === chKey ? this.state.activeTabCol : -1;
                        return `
                          <div class="stage-tab-row ${this.state.activeChordKey === chKey ? 'playing' : ''}" data-ch-key="${chKey}">
                            <div class="stage-tab-row-head">
                              <span class="badge badge-info">TAB</span>
                              <strong class="stage-tab-row-title">${escapeHtml(ch.title || 'Tab')}</strong>
                              <span class="badge badge-muted">${ch.cols?.length || 0} passos · ${getTabTotalBeats(ch)}t</span>
                            </div>
                            ${renderStageAsciiTabHTML(ch, tuning, { activeCol, cardKey: chKey })}
                          </div>
                        `;
                      }
                      return `
                        <div class="stage-chords-grid">
                          ${row.items.map(({ ch, cIdx }) => {
                            const chKey = `${sIdx}:${cIdx}`;
                            const name = Theory.getChordDisplayName(ch.rootPc, ch.type);
                            const { voicing } = this.getChordShape(ch, tuning);
                            const steps = this.getStepsForComposerChord(sec.id, cIdx);
                            const activeStep = this.state.activeChordKey === chKey ? this.state.activeStep : -1;
                            const beatLabel = Number.isInteger(steps.length / 2) ? `${steps.length / 2}t` : `${(steps.length / 2).toFixed(1)}t`;
                            return `
                              <div class="stage-chord-card ${this.state.activeChordKey === chKey ? 'playing' : ''}" data-ch-key="${chKey}">
                                <div class="stage-chord-head"><strong class="stage-chord-title-sweep">${escapeHtml(name)}</strong><span class="badge badge-muted">${beatLabel}</span></div>
                                ${voicing ? renderVerticalChordSVG(voicing, { compact: false }) : ''}
                                <div class="small muted-text" style="margin-bottom:6px;">${escapeHtml(voicing?.label || '')}</div>
                                ${renderStageCadenceBoxHTML(steps, { activeStep, cardKey: chKey })}
                              </div>
                            `;
                          }).join('')}
                        </div>
                      `;
                    }).join('');
                  })()}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
    `;

    this.bindEvents(container, app, song, tuning);
  },

  bindEvents(container, app, song, tuning) {
    const syncAllBpmInputs = (clean) => {
      const r1 = container.querySelector('#comp-pb-bpm-range');
      const n1 = container.querySelector('#comp-pb-bpm');
      const r2 = container.querySelector('.ce-bpm-range');
      const n2 = container.querySelector('.ce-bpm-num');
      const st = container.querySelector('#stage-comp-bpm-label');
      if (r1) r1.value = clean;
      if (n1) n1.value = clean;
      if (r2) r2.value = clean;
      if (n2) n2.value = clean;
      if (st) st.textContent = `${clean} BPM`;
    };

    bindPlaybackControls(container, {
      mode: 'chord',
      idPrefix: 'comp-pb',
      momentaryOnly: true,
      onBpmChange: (bpm) => {
        this.state.momentaryBpm = bpm;
        syncAllBpmInputs(bpm);
        this.markUnsaved(container);
      },
      onCadenceChange: (cadId) => {
        this.state.momentaryCadenceId = cadId;
        if (this.state.isPlaying) this.stopPlayback(container);
        this.render(container, app);
      },
    });

    const resetSongTempState = () => {
      this.state.momentaryChordSteps = {};
      this.state.momentaryBpm = null;
      this.state.editingKey = null;
      this.state.editingTabKey = null;
      this.state.activeChordKey = null;
      this.state.hasUnsavedChanges = false;
    };

    container.querySelector('#comp-save-song')?.addEventListener('click', () => {
      this.saveActiveSong(container, app, song);
    });

    container.querySelector('#comp-song-select')?.addEventListener('change', (e) => {
      this.stopPlayback(container);
      this.state.activeSongId = e.target.value;
      resetSongTempState();
      this.render(container, app);
    });

    container.querySelector('#comp-song-title')?.addEventListener('input', () => {
      this.markUnsaved(container);
    });

    container.querySelector('#comp-song-title')?.addEventListener('change', (e) => {
      song.title = e.target.value.trim() || 'Nova Música';
      song.updatedAt = Date.now();
      this.state.hasUnsavedChanges = false;
      this.save();
      this.render(container, app);
    });

    container.querySelector('#comp-song-key')?.addEventListener('change', (e) => {
      song.keyPc = Number(e.target.value);
      song.updatedAt = Date.now();
      this.state.hasUnsavedChanges = false;
      this.save();
      this.render(container, app);
    });

    container.querySelector('#comp-reset-cad')?.addEventListener('click', async () => {
      const ok = await DialogModal.confirm({
        title: 'Resetar batidas customizadas?',
        message: 'Todas as batidas personalizadas desta música voltarão para a levada padrão.',
        confirmLabel: 'Resetar Batidas',
        cancelLabel: 'Cancelar',
        tone: 'warning',
      });
      if (!ok) return;
      this.state.momentaryChordSteps = {};
      song.sections.forEach((sec) => {
        (sec.chords || []).forEach((ch) => {
          if (ch && ch.kind !== 'tab' && ch.customSteps) {
            delete ch.customSteps;
            ch.beats = 4;
          }
        });
      });
      song.updatedAt = Date.now();
      this.save();
      app.toast('Batidas customizadas restauradas.');
      this.render(container, app);
    });

    container.querySelector('#comp-new-song')?.addEventListener('click', () => {
      this.stopPlayback(container);
      resetSongTempState();
      const newSong = this.createDefaultSong();
      this.state.songs.unshift(newSong);
      this.state.activeSongId = newSong.id;
      this.save();
      app.toast('Nova música criada!');
      this.render(container, app);
    });

    container.querySelector('#comp-del-song')?.addEventListener('click', async () => {
      const ok = await DialogModal.confirm({
        title: 'Excluir música?',
        message: `Tem certeza que deseja excluir "${song.title}"? Esta ação não pode ser desfeita.`,
        confirmLabel: 'Excluir Música',
        cancelLabel: 'Cancelar',
        danger: true,
      });
      if (!ok) return;
      this.stopPlayback(container);
      resetSongTempState();
      this.state.songs = this.state.songs.filter((s) => s.id !== song.id);
      this.state.activeSongId = this.state.songs[0]?.id || null;
      this.save();
      app.toast('Música removida.');
      this.render(container, app);
    });

    container.querySelectorAll('[data-add-sec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        song.sections.push({
          id: `sec_${Date.now()}`,
          type: btn.dataset.addSec,
          repeats: 1,
          scaleId: 'major',
          scaleRootPc: song.keyPc,
          chords: [],
          notes: '',
        });
        this.save();
        this.render(container, app);
      });
    });

    container.querySelectorAll('.sec-repeat-input').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const sIdx = Number(inp.dataset.sidx);
        const val = Math.max(1, Math.min(16, Math.round(Number(e.target.value) || 1)));
        song.sections[sIdx].repeats = val;
        this.save();
        this.render(container, app);
      });
    });

    container.querySelectorAll('.sec-type-sel').forEach((sel) => {
      sel.addEventListener('change', (e) => { song.sections[Number(sel.dataset.sidx)].type = e.target.value; this.save(); this.render(container, app); });
    });
    container.querySelectorAll('.sec-scale-root').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const sIdx = Number(sel.dataset.sidx);
        const val = Number(e.target.value);
        song.sections[sIdx].scaleRootPc = val;
        const openBtn = sel.closest('.sec-meta-row')?.querySelector('.sec-open-scale');
        if (openBtn) openBtn.dataset.r = String(val);
        this.save();
      });
    });
    container.querySelectorAll('.sec-scale-id').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const sIdx = Number(sel.dataset.sidx);
        const val = e.target.value;
        song.sections[sIdx].scaleId = val;
        const openBtn = sel.closest('.sec-meta-row')?.querySelector('.sec-open-scale');
        if (openBtn) openBtn.dataset.sc = val;
        this.save();
      });
    });
    container.querySelectorAll('.sec-open-scale').forEach((btn) => {
      btn.addEventListener('click', () => app.navigate('scales', { rootPc: Number(btn.dataset.r), scaleId: btn.dataset.sc }));
    });
    container.querySelectorAll('.sec-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sIdx = Number(btn.dataset.sidx);
        const sec = song.sections[sIdx];
        if (!sec) return;
        const ok = await DialogModal.confirm({
          title: `Remover sessão "${sec.type}"?`,
          message: `Esta sessão contém ${sec.chords.length} ${sec.chords.length === 1 ? 'item' : 'itens'}. Deseja removê-la da música?`,
          confirmLabel: 'Remover Sessão',
          cancelLabel: 'Cancelar',
          danger: true,
        });
        if (!ok) return;
        if (this.state.isPlaying) this.stopPlayback(container);
        this.clearSectionMomentarySteps(sec.id);
        if (this.state.editingKey?.secId === sec.id) this.state.editingKey = null;
        if (this.state.editingTabKey?.secId === sec.id) this.state.editingTabKey = null;
        song.sections.splice(sIdx, 1);
        song.updatedAt = Date.now();
        this.save();
        this.render(container, app);
      });
    });

    container.querySelectorAll('.sec-add-chord-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sIdx = Number(btn.dataset.sidx);
        const card = btn.closest('.composer-sec-card');
        const r = Number(card.querySelector('.add-ch-root').value);
        const t = card.querySelector('.add-ch-type').value;
        song.sections[sIdx].chords.push({ rootPc: r, type: t, beats: 4, shapeIdx: 0 });
        this.save();
        this.render(container, app);
      });
    });

    // Add new EMPTY TAB named "Tab X" and open the Interactive Tab Editor immediately
    container.querySelectorAll('.sec-add-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sIdx = Number(btn.dataset.sidx);
        const secId = btn.dataset.secId;
        const nextNum = this.getNextTabNumber(song);
        const newTab = createNewTabItem(nextNum);
        song.sections[sIdx].chords.push(newTab);
        const cIdx = song.sections[sIdx].chords.length - 1;
        this.state.editingKey = null;
        this.state.editingTabKey = { sIdx, cIdx, secId };
        this.state.tabSelectedCell = { sIdx: 0, colIdx: 0 };
        this.state.tabRangeStart = 1;
        this.state.tabRangeEnd = 1;
        this.save();
        this.render(container, app);
      });
    });

    // Copy Chord or Tab to Session Clipboard
    container.querySelectorAll('.sec-copy-item').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sIdx = Number(btn.dataset.sidx);
        const cIdx = Number(btn.dataset.cidx);
        const secId = btn.dataset.secId;
        const item = song.sections[sIdx]?.chords[cIdx];
        if (!item) return;
        const customSteps = item.kind !== 'tab' && this.state.momentaryChordSteps[`${secId}:${cIdx}`]
          ? this.state.momentaryChordSteps[`${secId}:${cIdx}`].slice()
          : null;
        const label = this.getItemDisplayLabel(item);
        this.state.itemClipboard = {
          mode: 'copy',
          item: JSON.parse(JSON.stringify(item)),
          customSteps,
          label,
        };
        app.toast(`${label} copiado! Clique em "Colar" em qualquer sessão.`);
        this.render(container, app);
      });
    });

    // Cut Chord or Tab to Session Clipboard
    container.querySelectorAll('.sec-cut-item').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sIdx = Number(btn.dataset.sidx);
        const cIdx = Number(btn.dataset.cidx);
        const secId = btn.dataset.secId;
        const sec = song.sections[sIdx];
        const item = sec?.chords[cIdx];
        if (!item) return;
        const customSteps = item.kind !== 'tab' && this.state.momentaryChordSteps[`${secId}:${cIdx}`]
          ? this.state.momentaryChordSteps[`${secId}:${cIdx}`].slice()
          : null;
        const label = this.getItemDisplayLabel(item);
        this.state.itemClipboard = {
          mode: 'cut',
          item: JSON.parse(JSON.stringify(item)),
          customSteps,
          label,
        };
        if (this.state.isPlaying) this.stopPlayback(container);
        sec.chords.splice(cIdx, 1);
        this.shiftMomentaryStepsOnRemove(secId, cIdx, sec.chords.length);
        this.adjustEditingKeyOnRemove(secId, cIdx);
        this.save();
        app.toast(`${label} cortado! Clique em "Colar" na sessão desejada.`);
        this.render(container, app);
      });
    });

    // Paste Chord or Tab into target Section
    container.querySelectorAll('.sec-paste-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const clip = this.state.itemClipboard;
        if (!clip) return;
        const sIdx = Number(btn.dataset.sidx);
        const secId = btn.dataset.secId;
        const sec = song.sections[sIdx];
        if (!sec) return;
        const cloned = JSON.parse(JSON.stringify(clip.item));
        if (cloned.kind === 'tab') {
          cloned.id = `tab_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        }
        sec.chords.push(cloned);
        const newIdx = sec.chords.length - 1;
        if (clip.customSteps) {
          this.state.momentaryChordSteps[`${secId}:${newIdx}`] = clip.customSteps.slice();
        }
        if (clip.mode === 'cut') {
          this.state.itemClipboard = null;
        }
        this.save();
        app.toast(`${clip.label} colado em ${sec.type}!`);
        this.render(container, app);
      });
    });

    container.querySelectorAll('.sec-add-prog-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sIdx = Number(btn.dataset.sidx);
        const card = btn.closest('.composer-sec-card');
        const pid = card.querySelector('.add-prog-tpl').value;
        if (!pid) return;
        const prog = Theory.getProgressions().find((p) => p.id === pid);
        if (!prog) return;
        prog.chords.forEach((c) => {
          song.sections[sIdx].chords.push({ rootPc: Theory.mod12(song.keyPc + c.degree), type: c.type, beats: 4, shapeIdx: 0 });
        });
        this.save();
        this.render(container, app);
      });
    });

    container.querySelectorAll('.sec-rm-chord').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.state.isPlaying) this.stopPlayback(container);
        const sIdx = Number(btn.dataset.sidx);
        const cIdx = Number(btn.dataset.cidx);
        const secId = btn.dataset.secId;
        const sec = song.sections[sIdx];
        if (!sec) return;
        sec.chords.splice(cIdx, 1);
        if (secId) {
          this.shiftMomentaryStepsOnRemove(secId, cIdx, sec.chords.length);
          this.adjustEditingKeyOnRemove(secId, cIdx);
        }
        this.save();
        this.render(container, app);
      });
    });

    container.querySelectorAll('.sec-move-left').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sIdx = Number(btn.dataset.sidx);
        const cIdx = Number(btn.dataset.cidx);
        if (cIdx <= 0) return;
        if (this.state.isPlaying) this.stopPlayback(container);
        if (this.moveSongItem(song, sIdx, cIdx, sIdx, cIdx - 1)) {
          this.save();
          this.render(container, app);
        }
      });
    });

    container.querySelectorAll('.sec-move-right').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sIdx = Number(btn.dataset.sidx);
        const cIdx = Number(btn.dataset.cidx);
        const sec = song.sections[sIdx];
        if (!sec || cIdx >= sec.chords.length - 1) return;
        if (this.state.isPlaying) this.stopPlayback(container);
        if (this.moveSongItem(song, sIdx, cIdx, sIdx, cIdx + 1)) {
          this.save();
          this.render(container, app);
        }
      });
    });

    container.querySelectorAll('.comp-sh-prev').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const ch = song.sections[Number(btn.dataset.sidx)].chords[Number(btn.dataset.cidx)];
        const { pool, safeIdx } = this.getChordShape(ch, tuning);
        if (!pool.length) return;
        ch.shapeIdx = (safeIdx - 1 + pool.length) % pool.length;
        this.save();
        this.render(container, app);
        AudioEngine.playChord(pool[ch.shapeIdx].stringNotes.filter((n) => !n.muted).map((n) => n.midi));
      });
    });

    container.querySelectorAll('.comp-sh-next').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const ch = song.sections[Number(btn.dataset.sidx)].chords[Number(btn.dataset.cidx)];
        const { pool, safeIdx } = this.getChordShape(ch, tuning);
        if (!pool.length) return;
        ch.shapeIdx = (safeIdx + 1) % pool.length;
        this.save();
        this.render(container, app);
        AudioEngine.playChord(pool[ch.shapeIdx].stringNotes.filter((n) => !n.muted).map((n) => n.midi));
      });
    });

    const previewComposerChord = (el) => {
      const sIdx = Number(el.dataset.sidx);
      const cIdx = Number(el.dataset.cidx);
      const sec = song.sections[sIdx];
      const ch = sec?.chords[cIdx];
      if (!ch || ch.kind === 'tab') return;
      if (this.state.isPlaying) this.stopPlayback(container);
      const { voicing } = this.getChordShape(ch, tuning);
      if (voicing) {
        AudioEngine.playChordWithCadence(voicing.stringNotes.filter((n) => !n.muted).map((n) => n.midi), {
          bpm: this.getEffectiveBpm(song),
          customSteps: this.getStepsForComposerChord(sec.id, cIdx),
          loop: false,
        });
      }
    };
    container.querySelectorAll('.sec-chord-play').forEach((el) => {
      el.addEventListener('click', () => previewComposerChord(el));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          previewComposerChord(el);
        }
      });
    });

    const previewComposerTab = (el) => {
      const sIdx = Number(el.dataset.sidx);
      const cIdx = Number(el.dataset.cidx);
      const tab = song.sections[sIdx]?.chords[cIdx];
      if (!tab || tab.kind !== 'tab') return;
      if (this.state.isPlaying) this.stopPlayback(container);
      const chKey = `${sIdx}:${cIdx}`;
      AudioEngine.playTab(tab, {
        bpm: this.getEffectiveBpm(song),
        tuning,
        loop: false,
        onCol: (colIdx) => {
          container.querySelectorAll(`.tab-visual-preview[data-tab-card-key="${chKey}"] .tab-prev-cell`).forEach((c) => {
            c.classList.toggle('is-now', Number(c.dataset.tcol) === colIdx);
          });
        },
        onEnd: () => {
          container.querySelectorAll(`.tab-visual-preview[data-tab-card-key="${chKey}"] .tab-prev-cell`).forEach((c) => c.classList.remove('is-now'));
        },
      });
    };
    container.querySelectorAll('.sec-tab-play').forEach((el) => {
      el.addEventListener('click', () => previewComposerTab(el));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          previewComposerTab(el);
        }
      });
    });

    container.querySelectorAll('.comp-edit-cadence').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sIdx = Number(btn.dataset.sidx);
        const cIdx = Number(btn.dataset.cidx);
        const secId = btn.dataset.secId;
        this.state.editingTabKey = null;
        if (this.state.editingKey && this.state.editingKey.secId === secId && this.state.editingKey.cIdx === cIdx) {
          this.state.editingKey = null;
        } else {
          this.state.editingKey = { sIdx, cIdx, secId };
        }
        this.render(container, app);
      });
    });

    container.querySelectorAll('.comp-edit-tab').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sIdx = Number(btn.dataset.sidx);
        const cIdx = Number(btn.dataset.cidx);
        const secId = btn.dataset.secId;
        this.state.editingKey = null;
        if (this.state.editingTabKey && this.state.editingTabKey.secId === secId && this.state.editingTabKey.cIdx === cIdx) {
          this.state.editingTabKey = null;
        } else {
          this.state.editingTabKey = { sIdx, cIdx, secId };
          this.state.tabSelectedCell = { sIdx: 0, colIdx: 0 };
          this.state.tabRangeStart = 1;
          this.state.tabRangeEnd = 1;
        }
        this.render(container, app);
      });
    });

    // --- Bind Per-Chord Cadence Editor (including Variable Beats +/-) ---
    if (this.state.editingKey) {
      const { cIdx, secId } = this.state.editingKey;
      const sIdx = song.sections.findIndex((s) => s.id === secId);
      if (sIdx >= 0) this.state.editingKey.sIdx = sIdx;
      const editor = sIdx >= 0 ? container.querySelector(`#comp-cadence-editor-${sIdx}`) : null;
      if (editor) {
        editor.querySelectorAll('[data-ce-step]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const stepIdx = Number(btn.dataset.ceStep);
            const cur = this.getStepsForComposerChord(secId, cIdx).slice();
            cur[stepIdx] = cycleStroke(cur[stepIdx]);
            this.state.momentaryChordSteps[`${secId}:${cIdx}`] = cur;
            this.state.hasUnsavedChanges = true;
            this.render(container, app);
          });
        });

        editor.querySelectorAll('.ce-steps-adj').forEach((btn) => {
          btn.addEventListener('click', () => {
            const delta = Number(btn.dataset.delta);
            const cur = this.getStepsForComposerChord(secId, cIdx);
            this.state.momentaryChordSteps[`${secId}:${cIdx}`] = resizeCadenceSteps(cur, cur.length + delta);
            this.state.hasUnsavedChanges = true;
            this.render(container, app);
          });
        });

        editor.querySelector('.ce-preset-sel')?.addEventListener('change', (e) => {
          if (!e.target.value) return;
          const curLen = this.getStepsForComposerChord(secId, cIdx).length;
          const preset = getPresetSteps(e.target.value);
          this.state.momentaryChordSteps[`${secId}:${cIdx}`] = curLen !== 8 ? resizeCadenceSteps(preset, curLen) : preset;
          this.state.hasUnsavedChanges = true;
          this.render(container, app);
        });

        const syncBpm = (val) => {
          const num = Number(val);
          const clean = Number.isFinite(num) ? Math.max(40, Math.min(220, Math.round(num))) : 100;
          this.state.momentaryBpm = clean;
          syncAllBpmInputs(clean);
          this.markUnsaved(container);
        };
        editor.querySelector('.ce-bpm-range')?.addEventListener('input', (e) => syncBpm(e.target.value));
        editor.querySelector('.ce-bpm-num')?.addEventListener('change', (e) => syncBpm(e.target.value));

        editor.querySelector('.ce-preview')?.addEventListener('click', () => {
          const ch = song.sections[sIdx]?.chords[cIdx];
          if (!ch || ch.kind === 'tab') return;
          const { voicing } = this.getChordShape(ch, tuning);
          if (!voicing) return;
          if (this.state.isPlaying) this.stopPlayback(container);
          AudioEngine.playChordWithCadence(voicing.stringNotes.filter((n) => !n.muted).map((n) => n.midi), {
            bpm: this.getEffectiveBpm(song),
            customSteps: this.getStepsForComposerChord(secId, cIdx),
            loop: false,
            onBeatStep: (si) => {
              editor.querySelectorAll('.strum-edit-btn').forEach((b) => b.classList.toggle('is-now', Number(b.dataset.ceStep) === si));
            },
            onEnd: () => {
              editor.querySelectorAll('.strum-edit-btn').forEach((b) => b.classList.remove('is-now'));
            },
          });
        });

        editor.querySelector('.ce-replicate')?.addEventListener('click', () => {
          const src = this.getStepsForComposerChord(secId, cIdx).slice();
          const currentSec = song.sections[sIdx];
          if (currentSec) {
            currentSec.chords.forEach((item, idx) => {
              if (item && item.kind !== 'tab') {
                this.state.momentaryChordSteps[`${currentSec.id}:${idx}`] = src.slice();
              }
            });
            app.toast(`Cadência replicada para todos os acordes de ${currentSec.type}!`);
          }
          this.state.hasUnsavedChanges = true;
          this.render(container, app);
        });

        editor.querySelector('.ce-close')?.addEventListener('click', () => {
          this.state.editingKey = null;
          this.render(container, app);
        });
      }
    }

    // --- Bind Interactive TAB Editor (Direct Typing + Header Durations + Range Copy/Cut/Paste + Live ASCII) ---
    if (this.state.editingTabKey) {
      const { cIdx, secId } = this.state.editingTabKey;
      const sIdx = song.sections.findIndex((s) => s.id === secId);
      if (sIdx >= 0) this.state.editingTabKey.sIdx = sIdx;
      const tab = sIdx >= 0 ? song.sections[sIdx]?.chords[cIdx] : null;
      const editor = sIdx >= 0 ? container.querySelector(`#comp-tab-editor-${sIdx}`) : null;
      if (editor && tab && tab.kind === 'tab') {
        const labels = getTabStringLabels(tuning);
        const chKey = `${sIdx}:${cIdx}`;
        const getSel = () => ({
          str: Math.max(0, Math.min(labels.length - 1, this.state.tabSelectedCell.sIdx || 0)),
          col: Math.max(0, Math.min(tab.cols.length - 1, this.state.tabSelectedCell.colIdx || 0)),
        });

        // In-place live sync helper (keeps focus intact while typing frets!)
        const syncLiveTabViews = () => {
          const asciiBox = editor.querySelector('.tab-ascii-editor');
          if (asciiBox && document.activeElement !== asciiBox) {
            asciiBox.value = formatTabAscii(tab, tuning);
          }
          const cardPreviewMount = container.querySelector(`.sec-tab-play[data-sidx="${sIdx}"][data-cidx="${cIdx}"]`);
          if (cardPreviewMount) {
            cardPreviewMount.innerHTML = renderTabCardPreviewHTML(tab, tuning, { cardKey: chKey });
          }
          const statsBadge = editor.querySelector('.te-stats-badge');
          if (statsBadge) statsBadge.textContent = `${tab.cols.length} passos · ${getTabTotalBeats(tab)}t`;
        };

        const syncInspectorInPlace = (vStr, colIdx) => {
          const note = tab.cols[colIdx]?.notes?.[vStr] || null;
          const lblEl = editor.querySelector('.te-sel-cell-lbl');
          if (lblEl) lblEl.textContent = `Corda ${labels[vStr]} · Passo ${colIdx + 1}`;
          editor.querySelectorAll('.te-tech-btn').forEach((b) => {
            b.disabled = !note;
            b.classList.toggle('active', Boolean(note) && (note.tech || '') === b.dataset.tech);
          });
          editor.querySelectorAll('.tab-col-hdr').forEach((h) => {
            h.classList.toggle('selected', Number(h.dataset.teColhdr) === colIdx);
          });
          editor.querySelectorAll('.tab-cell-input').forEach((el) => {
            el.classList.toggle('selected', Number(el.dataset.teStr) === vStr && Number(el.dataset.teCol) === colIdx);
          });
        };

        editor.querySelector('.te-title-input')?.addEventListener('change', (e) => {
          tab.title = e.target.value.trim() || 'Tab';
          this.save();
          this.render(container, app);
        });

        editor.querySelector('.te-close')?.addEventListener('click', () => {
          this.state.editingTabKey = null;
          this.render(container, app);
        });

        editor.querySelector('.te-play')?.addEventListener('click', () => {
          if (this.state.isPlaying) this.stopPlayback(container);
          AudioEngine.playTab(tab, {
            bpm: this.getEffectiveBpm(song),
            tuning,
            loop: false,
            onCol: (colIdx) => {
              editor.querySelectorAll('.tab-col-hdr, .tab-cell-input').forEach((el) => {
                const c = Number(el.dataset.teColhdr ?? el.dataset.teCol);
                el.classList.toggle('is-now', c === colIdx);
              });
            },
            onEnd: () => {
              editor.querySelectorAll('.tab-col-hdr, .tab-cell-input').forEach((el) => el.classList.remove('is-now'));
            },
          });
        });

        editor.querySelector('.te-template-sel')?.addEventListener('change', (e) => {
          const tpl = TAB_TEMPLATES.find((t) => t.id === e.target.value);
          if (!tpl) return;
          if (this.state.isPlaying) this.stopPlayback(container);
          tab.title = tpl.name;
          tab.cols = tpl.cols.map((c) => ({ dur: c.dur, notes: JSON.parse(JSON.stringify(c.notes)) }));
          this.state.tabSelectedCell = { sIdx: 0, colIdx: 0 };
          this.state.tabRangeStart = 1;
          this.state.tabRangeEnd = 1;
          this.save();
          this.render(container, app);
          AudioEngine.playTab(tab, { bpm: this.getEffectiveBpm(song), tuning, loop: false });
        });

        // Per-tab general note muting policy ('same_string' | 'any_note' | 'none')
        editor.querySelectorAll('.te-mute-mode-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const nextMode = btn.dataset.muteMode;
            const info = TAB_MUTE_MODES.find((m) => m.id === nextMode);
            if (!info) return;
            tab.muteMode = info.id;
            this.save();
            editor.querySelectorAll('.te-mute-mode-btn').forEach((b) => {
              const isAct = b.dataset.muteMode === info.id;
              b.classList.toggle('active', isAct);
              b.setAttribute('aria-checked', isAct ? 'true' : 'false');
            });
            app.toast(`Abafamento de "${tab.title || 'Tab'}": ${info.label}`);
          });
        });

        editor.querySelector('.te-add-col')?.addEventListener('click', () => {
          if (tab.cols.length >= 512) return app.toast('Limite de 512 passos por bloco de tablatura.');
          const { col } = getSel();
          const curDur = tab.cols[col]?.dur || 0.5;
          tab.cols.splice(col + 1, 0, { dur: curDur, notes: {} });
          this.state.tabSelectedCell.colIdx = col + 1;
          this.save();
          this.render(container, app);
        });

        editor.querySelector('.te-dup-col')?.addEventListener('click', () => {
          if (tab.cols.length >= 512) return app.toast('Limite de 512 passos por bloco de tablatura.');
          const { col } = getSel();
          const clone = JSON.parse(JSON.stringify(tab.cols[col]));
          tab.cols.splice(col + 1, 0, clone);
          this.state.tabSelectedCell.colIdx = col + 1;
          this.save();
          this.render(container, app);
        });

        editor.querySelector('.te-del-col')?.addEventListener('click', () => {
          if (tab.cols.length <= 1) return;
          const { col } = getSel();
          tab.cols.splice(col, 1);
          this.state.tabSelectedCell.colIdx = Math.max(0, Math.min(tab.cols.length - 1, col));
          this.save();
          this.render(container, app);
        });

        editor.querySelector('.te-clear-all')?.addEventListener('click', async () => {
          const ok = await DialogModal.confirm({
            title: `Limpar tablatura "${tab.title || 'Tab'}"?`,
            message: 'Todos os passos e notas desta tablatura serão substituídos por 8 passos vazios.',
            confirmLabel: 'Limpar Tudo',
            cancelLabel: 'Cancelar',
            danger: true,
          });
          if (!ok) return;
          tab.cols = Array.from({ length: 8 }, () => ({ dur: 0.5, notes: {} }));
          this.state.tabSelectedCell = { sIdx: 0, colIdx: 0 };
          this.state.tabRangeStart = 1;
          this.state.tabRangeEnd = 1;
          song.updatedAt = Date.now();
          this.save();
          this.render(container, app);
        });

        // Header Duration & Inter-Step Interval Recorder:
        // - Normal Click on note pill: cycles standard fractions (1/16 -> 1/8 -> 1/4 -> 1/2 -> 1)
        // - Normal Click on interval pill: cycles 0t -> +0.25t -> +0.5t -> +1t -> 0t (or clears custom Ctrl gap to 0t)
        // - Hold Ctrl + Press/Hold Mouse: plays & records the step's sounding duration (dur)
        // - Release Mouse (while still holding Ctrl): measures the interval (gap) until the next click or Ctrl release
        // - Next Click (while still holding Ctrl): commits the interval (gap) on the previous step and starts recording the next step
        const optNum = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
        const playColNotesPreview = (colIdx, holdDurationSec = 4.0) => {
          const col = tab.cols[colIdx];
          if (!col || !col.notes) return { voices: [], byString: new Map(), strings: [] };
          const strCount = tuning.strings || tuning.midi.length;
          const voices = [];
          const byString = new Map();
          const strings = [];
          Object.entries(col.notes).forEach(([sKey, n]) => {
            const vStr = Number(sKey);
            if (!n) return;
            strings.push(vStr);
            if (n.fret === 'x' || n.fret === 'X') {
              AudioEngine.playPercussiveMute();
              return;
            }
            const openMidi = tuning.midi[strCount - 1 - vStr];
            if (openMidi === undefined) return;
            const fretNum = Number(n.fret);
            if (!Number.isFinite(fretNum) || fretNum < 0) return;
            let bendSemitones = null;
            const bendTo = optNum(n.bendTo);
            const bendFrom = optNum(n.bendFrom);
            if (n.tech === 'b' && bendTo !== null) bendSemitones = Math.max(0.5, bendTo - fretNum);
            else if (n.tech === 'r' && bendFrom !== null) bendSemitones = Math.max(0.5, bendFrom - fretNum);
            const slideFrom = optNum(n.slideFrom);
            const slideSemitones = slideFrom !== null ? Math.abs(fretNum - slideFrom) : null;
            const trillTo = optNum(n.trillTo);
            const trillSemitones = trillTo !== null ? Math.max(1, Math.abs(trillTo - fretNum)) : 2;
            const played = AudioEngine.playNote(openMidi + fretNum, holdDurationSec, 0, 0.85, {
              palmMute: n.tech === 'pm',
              legato: n.tech === 'h' || n.tech === 'p' || n.tech === 't' || n.tech === 'r' || n.entry === 'h' || n.entry === 'p' || n.entry === 't',
              tech: n.tech || '',
              entry: n.entry || '',
              bendSemitones,
              slideSemitones,
              exitSlide: n.exitSlide || '',
              vib: n.vib || 0,
              trillSemitones,
            });
            if (Array.isArray(played) && played.length) {
              voices.push(...played);
              byString.set(vStr, played.slice());
            }
          });
          return { voices, byString, strings };
        };

        const stopPreviewVoices = (voices) => {
          if (!Array.isArray(voices) || !voices.length) return;
          voices.forEach((v) => AudioEngine.releaseVoiceQuickly(v, 0.028));
        };

        const setRecStatusUI = (mode, text = '') => {
          const statusEl = editor.querySelector('.te-rec-status');
          const hintEl = editor.querySelector('.te-rec-hint');
          if (!statusEl) return;
          if (!mode || mode === 'idle') {
            statusEl.hidden = true;
            statusEl.classList.remove('is-note', 'is-gap');
            statusEl.textContent = '';
            if (hintEl) hintEl.hidden = false;
            return;
          }
          statusEl.hidden = false;
          statusEl.classList.toggle('is-note', mode === 'note');
          statusEl.classList.toggle('is-gap', mode === 'gap');
          statusEl.textContent = text;
          if (hintEl) hintEl.hidden = true;
        };

        const updateDurButtonVisual = (ci) => {
          const hdr = editor.querySelector(`.tab-col-hdr[data-te-colhdr="${ci}"]`);
          const pill = hdr?.querySelector('.tab-col-dur-pill');
          const gapPill = editor.querySelector(`.tab-col-gap-pill[data-te-gapcol="${ci}"]`);
          const durVal = tab.cols[ci]?.dur || 0.5;
          const gapVal = Math.max(0, Number(tab.cols[ci]?.gap) || 0);
          const durLbl = formatDurationLabel(durVal);
          const gapLbl = formatGapLabel(gapVal);
          if (pill) {
            pill.textContent = durLbl;
            pill.classList.toggle('is-custom', isCustomDuration(durVal));
            pill.classList.remove('is-recording');
          }
          if (gapPill) {
            gapPill.textContent = gapLbl || '0t';
            gapPill.classList.toggle('has-gap', gapVal > 0);
            gapPill.classList.remove('is-recording-gap');
            gapPill.title = gapLbl
              ? `Intervalo após o passo ${ci + 1}: ${gapLbl} (clique para alternar ou zerar)`
              : 'Intervalo entre este passo e o próximo: 0t (clique para adicionar ou use Ctrl + soltar mouse)';
          }
          if (hdr) {
            hdr.classList.remove('is-recording', 'is-recording-gap', 'is-next-target');
            hdr.classList.toggle('has-gap', gapVal > 0);
            hdr.setAttribute('aria-label', `Passo ${ci + 1}, duração ${durLbl}${gapLbl ? `, intervalo ${gapLbl}` : ''}`);
          }
          syncLiveTabViews();
          const cardBeats = container.querySelector(`.composer-tab-card[data-ch-key="${chKey}"] .badge-muted`);
          if (cardBeats) cardBeats.textContent = `${getTabTotalBeats(tab)}t`;
        };

        const rec = {
          phase: 'idle', // 'idle' | 'note' | 'gap'
          ctrlHeld: false,
          triggerType: 'pointer',
          activeCol: -1,
          nextCol: -1,
          priorGap: 0,
          startMs: 0,
          rafId: null,
          voices: [],
          allPreviewVoices: [],
          previewVoicesByString: new Map(),
          suppressNextClick: false,
          suppressClickTimer: null,
        };

        const onSuppressClick = (e) => {
          if (!rec.suppressNextClick) return;
          e.preventDefault();
          e.stopPropagation();
          rec.suppressNextClick = false;
          if (rec.suppressClickTimer) {
            clearTimeout(rec.suppressClickTimer);
            rec.suppressClickTimer = null;
          }
          if (rec.phase === 'idle') {
            window.removeEventListener('click', onSuppressClick, true);
          }
        };

        const armClickSuppression = () => {
          if (rec.suppressClickTimer) {
            clearTimeout(rec.suppressClickTimer);
            rec.suppressClickTimer = null;
          }
          rec.suppressNextClick = true;
          window.addEventListener('click', onSuppressClick, true);
        };

        const scheduleClickSuppressionRelease = () => {
          if (rec.suppressClickTimer) clearTimeout(rec.suppressClickTimer);
          rec.suppressClickTimer = setTimeout(() => {
            rec.suppressNextClick = false;
            rec.suppressClickTimer = null;
            if (rec.phase === 'idle') {
              window.removeEventListener('click', onSuppressClick, true);
            }
          }, 120);
        };

        const onContextMenu = (e) => {
          if (rec.phase !== 'idle' || rec.ctrlHeld) {
            e.preventDefault();
          }
        };

        const clearNextTargetHighlight = () => {
          editor.querySelectorAll('.tab-col-hdr.is-next-target').forEach((h) => h.classList.remove('is-next-target'));
        };

        const detachRecorderListeners = (keepClickSuppressor = false) => {
          window.removeEventListener('pointerup', onPointerUp, true);
          window.removeEventListener('pointercancel', onPointerCancel, true);
          window.removeEventListener('pointerdown', onGapPointerDown, true);
          window.removeEventListener('keydown', onGapKeyDown, true);
          window.removeEventListener('keyup', onKeyUp, true);
          window.removeEventListener('blur', onWindowBlur);
          window.removeEventListener('contextmenu', onContextMenu, true);
          if (!keepClickSuppressor) {
            if (rec.suppressClickTimer) {
              clearTimeout(rec.suppressClickTimer);
              rec.suppressClickTimer = null;
            }
            rec.suppressNextClick = false;
            window.removeEventListener('click', onSuppressClick, true);
          }
        };

        const cancelRecorder = (keepClickSuppressor = false, stopAudio = true) => {
          if (rec.rafId) {
            cancelAnimationFrame(rec.rafId);
            rec.rafId = null;
          }
          if (stopAudio) {
            if (rec.voices.length) {
              stopPreviewVoices(rec.voices);
              rec.voices = [];
            }
            if (rec.allPreviewVoices.length) {
              stopPreviewVoices(rec.allPreviewVoices);
              rec.allPreviewVoices = [];
            }
            rec.previewVoicesByString.clear();
          }
          const prevCol = rec.activeCol;
          rec.phase = 'idle';
          rec.ctrlHeld = false;
          rec.activeCol = -1;
          rec.nextCol = -1;
          detachRecorderListeners(keepClickSuppressor);
          if (editor.isConnected) {
            setRecStatusUI('idle');
            clearNextTargetHighlight();
            if (prevCol >= 0 && tab.cols[prevCol]) {
              updateDurButtonVisual(prevCol);
            }
          }
        };

        const onWindowBlur = () => cancelRecorder(false, true);

        const beginGapPhase = (prevCol, nextCol) => {
          if (!editor.isConnected || !tab.cols[prevCol]) {
            cancelRecorder(true, true);
            return;
          }
          rec.phase = 'gap';
          rec.activeCol = prevCol;
          rec.nextCol = nextCol; // -1 when on the last step
          rec.startMs = performance.now();

          const beatMs = 60000 / this.getEffectiveBpm(song);
          const prevHdr = editor.querySelector(`.tab-col-hdr[data-te-colhdr="${prevCol}"]`);
          const prevGapPill = editor.querySelector(`.tab-col-gap-pill[data-te-gapcol="${prevCol}"]`);
          const nextHdr = nextCol >= 0 ? editor.querySelector(`.tab-col-hdr[data-te-colhdr="${nextCol}"]`) : null;

          if (nextCol >= 0 && tab.cols[nextCol]) {
            this.state.tabSelectedCell.colIdx = nextCol;
            syncInspectorInPlace(getSel().str, nextCol);
          }
          clearNextTargetHighlight();
          prevHdr?.classList.add('is-recording-gap');
          prevGapPill?.classList.add('is-recording-gap');
          if (nextHdr) {
            nextHdr.classList.add('is-next-target');
            nextHdr.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
          }

          const tickGap = () => {
            if (rec.phase !== 'gap' || !editor.isConnected) return;
            const elapsed = performance.now() - rec.startMs;
            const liveGapBeats = Math.max(0, Math.min(8, elapsed / beatMs));
            const formatted = `+${liveGapBeats.toFixed(2)}t`;
            if (prevGapPill) prevGapPill.textContent = formatted;
            setRecStatusUI('gap', `⏸ Intervalo após Passo ${prevCol + 1}: ${formatted}`);
            rec.rafId = requestAnimationFrame(tickGap);
          };
          rec.rafId = requestAnimationFrame(tickGap);

          if (rec.triggerType === 'pointer') {
            window.addEventListener('pointerdown', onGapPointerDown, true);
          } else {
            window.addEventListener('keydown', onGapKeyDown, true);
          }
        };

        const finishNotePhase = (cancelled = false) => {
          if (rec.phase !== 'note') return;
          if (rec.rafId) {
            cancelAnimationFrame(rec.rafId);
            rec.rafId = null;
          }
          const muteMode = getTabMuteMode(tab);
          // Mute preview notes on release so silence during the interval is heard naturally (unless tab is set to 'none')
          if ((cancelled || muteMode !== 'none') && rec.voices.length) {
            stopPreviewVoices(rec.voices);
            rec.voices = [];
          }
          window.removeEventListener('pointerup', onPointerUp, true);
          window.removeEventListener('pointercancel', onPointerCancel, true);

          const ci = rec.activeCol;
          const nextCol = ci + 1;
          const beatMs = 60000 / this.getEffectiveBpm(song);

          if (!cancelled && tab.cols[ci]) {
            const heldMs = Math.max(45, performance.now() - rec.startMs);
            const heldBeats = Math.round(Math.max(0.06, Math.min(8, heldMs / beatMs)) * 100) / 100;
            tab.cols[ci].dur = heldBeats;
            this.save();
          } else if (cancelled && tab.cols[ci]) {
            tab.cols[ci].gap = rec.priorGap;
          }
          if (editor.isConnected && tab.cols[ci]) {
            updateDurButtonVisual(ci);
          }

          if (rec.triggerType === 'pointer') {
            scheduleClickSuppressionRelease();
          }

          // While Ctrl is still held, measure the inter-note interval (gap) after this step (including on the last step)
          if (!cancelled && rec.ctrlHeld && editor.isConnected) {
            beginGapPhase(ci, nextCol < tab.cols.length ? nextCol : -1);
            return;
          }

          // Otherwise end the chain cleanly and advance selection to the next step
          cancelRecorder(rec.triggerType === 'pointer', muteMode !== 'none');
          if (!cancelled && nextCol < tab.cols.length && editor.isConnected) {
            this.state.tabSelectedCell.colIdx = nextCol;
            syncInspectorInPlace(getSel().str, nextCol);
            const nextHdr = editor.querySelector(`.tab-col-hdr[data-te-colhdr="${nextCol}"]`);
            if (nextHdr) {
              nextHdr.focus({ preventScroll: false });
              nextHdr.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
          }
        };

        const beginNotePhase = (ci, triggerType = 'pointer', ctrlChain = false) => {
          if (!editor.isConnected || !tab.cols[ci]) return;
          if (rec.rafId) {
            cancelAnimationFrame(rec.rafId);
            rec.rafId = null;
          }
          clearNextTargetHighlight();

          // Fresh capture for this step saves prior gap (restored if cancelled) and zeroes it for live measurement
          rec.priorGap = Math.max(0, Number(tab.cols[ci].gap) || 0);
          tab.cols[ci].gap = 0;

          rec.phase = 'note';
          rec.activeCol = ci;
          rec.nextCol = ci + 1 < tab.cols.length ? ci + 1 : -1;
          rec.triggerType = triggerType;
          rec.ctrlHeld = Boolean(ctrlChain);
          rec.startMs = performance.now();

          const beatMs = 60000 / this.getEffectiveBpm(song);
          const hdrEl = editor.querySelector(`.tab-col-hdr[data-te-colhdr="${ci}"]`);
          const pillEl = hdrEl?.querySelector('.tab-col-dur-pill');
          const gapEl = editor.querySelector(`.tab-col-gap-pill[data-te-gapcol="${ci}"]`);

          this.state.tabSelectedCell.colIdx = ci;
          syncInspectorInPlace(getSel().str, ci);

          if (gapEl) {
            gapEl.textContent = '0t';
            gapEl.classList.remove('has-gap', 'is-recording-gap');
          }
          if (hdrEl) {
            hdrEl.classList.remove('has-gap', 'is-recording-gap', 'is-next-target');
            hdrEl.classList.add('is-recording');
            hdrEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
          }
          pillEl?.classList.add('is-recording');

          // Apply the tab's muteMode to preview voices
          const muteMode = getTabMuteMode(tab);
          const noteStrings = Object.keys(tab.cols[ci].notes || {}).map(Number);
          if (noteStrings.length) {
            if (muteMode === 'any_note') {
              stopPreviewVoices(rec.allPreviewVoices);
              rec.allPreviewVoices = [];
              rec.previewVoicesByString.clear();
            } else if (muteMode === 'same_string') {
              noteStrings.forEach((s) => {
                const prev = rec.previewVoicesByString.get(s);
                if (prev && prev.length) {
                  stopPreviewVoices(prev);
                  prev.length = 0;
                }
              });
            }
          }

          const previewRes = playColNotesPreview(ci, 4.0);
          rec.voices = previewRes.voices;
          if (previewRes.voices.length) {
            rec.allPreviewVoices.push(...previewRes.voices);
            previewRes.byString.forEach((vList, s) => {
              let existing = rec.previewVoicesByString.get(s);
              if (!existing) {
                existing = [];
                rec.previewVoicesByString.set(s, existing);
              }
              existing.push(...vList);
            });
          }

          const tickNote = () => {
            if (rec.phase !== 'note' || !editor.isConnected) return;
            const elapsed = performance.now() - rec.startMs;
            const liveBeats = Math.max(0.06, Math.min(8, elapsed / beatMs));
            const formatted = `${liveBeats.toFixed(2)}t`;
            if (pillEl) pillEl.textContent = formatted;
            setRecStatusUI('note', `● Nota (Passo ${ci + 1}): ${formatted}`);
            rec.rafId = requestAnimationFrame(tickNote);
          };
          rec.rafId = requestAnimationFrame(tickNote);

          window.addEventListener('keyup', onKeyUp, true);
          window.addEventListener('blur', onWindowBlur);
          window.addEventListener('contextmenu', onContextMenu, true);
          if (triggerType === 'pointer') {
            armClickSuppression();
            window.addEventListener('pointerup', onPointerUp, true);
            window.addEventListener('pointercancel', onPointerCancel, true);
          }
        };

        const commitGapAndAdvance = (triggerType, stopAfterCommit = false, minMs = 35) => {
          if (rec.phase !== 'gap') return;
          if (rec.rafId) {
            cancelAnimationFrame(rec.rafId);
            rec.rafId = null;
          }
          window.removeEventListener('pointerdown', onGapPointerDown, true);
          window.removeEventListener('keydown', onGapKeyDown, true);

          const prevCol = rec.activeCol;
          const nextCol = rec.nextCol;
          const beatMs = 60000 / this.getEffectiveBpm(song);
          const gapMs = performance.now() - rec.startMs;
          const gapBeats = gapMs < minMs
            ? 0
            : Math.round(Math.max(0.04, Math.min(8, gapMs / beatMs)) * 100) / 100;

          if (tab.cols[prevCol]) {
            tab.cols[prevCol].gap = gapBeats;
            this.save();
            updateDurButtonVisual(prevCol);
          }

          if (stopAfterCommit || nextCol < 0 || nextCol >= tab.cols.length) {
            cancelRecorder(true, false);
            scheduleClickSuppressionRelease();
            return;
          }
          beginNotePhase(nextCol, triggerType, true);
        };

        function onPointerUp() {
          finishNotePhase(false);
        }

        function onPointerCancel() {
          finishNotePhase(true);
        }

        function onGapPointerDown(e) {
          if (rec.phase !== 'gap') return;
          if (e.button !== 0) return;
          if (!e.ctrlKey && !e.metaKey) {
            cancelRecorder(false, false);
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          commitGapAndAdvance('pointer', false, 35);
        }

        function onGapKeyDown(e) {
          if (rec.phase !== 'gap') return;
          if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat) {
            if (!e.ctrlKey && !e.metaKey) {
              cancelRecorder(false, false);
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            commitGapAndAdvance('key', false, 35);
          }
        }

        function onKeyUp(e) {
          if (e.key === 'Control' || e.key === 'Meta') {
            rec.ctrlHeld = false;
            if (rec.phase === 'gap') {
              // If user intentionally kept holding Ctrl after releasing mouse (>=160ms), commit that recorded interval;
              // if they lifted Ctrl right after lifting the mouse (<160ms), end cleanly with 0 trailing pause.
              commitGapAndAdvance(rec.triggerType, true, 160);
            }
            return;
          }
          if (rec.phase === 'note' && rec.triggerType === 'key' && (e.code === 'Space' || e.key === 'Enter')) {
            finishNotePhase(false);
          }
        }

        this._cleanupTabRecorder = () => cancelRecorder(false, true);

        editor.querySelectorAll('.tab-col-hdr').forEach((hdr) => {
          const ci = Number(hdr.dataset.teColhdr);

          hdr.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              beginNotePhase(ci, 'pointer', true);
            }
          });

          hdr.addEventListener('click', (e) => {
            if (e.ctrlKey || e.metaKey || rec.phase !== 'idle') return;
            if (e.shiftKey) {
              const prevCol = this.state.tabSelectedCell.colIdx || 0;
              this.state.tabRangeStart = Math.min(prevCol, ci) + 1;
              this.state.tabRangeEnd = Math.max(prevCol, ci) + 1;
              this.render(container, app);
              return;
            }
            if (!tab.cols[ci]) return;

            tab.cols[ci].dur = cycleTabDuration(tab.cols[ci].dur);
            this.state.tabSelectedCell.colIdx = ci;
            this.state.tabRangeStart = ci + 1;
            this.state.tabRangeEnd = ci + 1;
            this.save();
            syncInspectorInPlace(getSel().str, ci);
            updateDurButtonVisual(ci);
          });

          hdr.addEventListener('keydown', (e) => {
            if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat && rec.phase === 'idle') {
              e.preventDefault();
              beginNotePhase(ci, 'key', e.ctrlKey || e.metaKey);
            }
          });
        });

        // Separate accessible gap-pill buttons (siblings of .tab-col-hdr inside .tab-col-hdr-group)
        editor.querySelectorAll('.tab-col-gap-pill').forEach((gapBtn) => {
          const ci = Number(gapBtn.dataset.teGapcol);
          gapBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (rec.phase !== 'idle' || !tab.cols[ci]) return;
            tab.cols[ci].gap = cycleTabGap(tab.cols[ci].gap);
            this.state.tabSelectedCell.colIdx = ci;
            this.save();
            syncInspectorInPlace(getSel().str, ci);
            updateDurButtonVisual(ci);
          });
        });

        // Range Copy / Cut / Paste controls
        const syncRangeInputs = () => {
          const fromInp = editor.querySelector('.te-range-from');
          const toInp = editor.querySelector('.te-range-to');
          const r1 = Math.max(1, Math.min(tab.cols.length, Math.round(Number(fromInp?.value) || 1)));
          const r2 = Math.max(r1, Math.min(tab.cols.length, Math.round(Number(toInp?.value) || r1)));
          this.state.tabRangeStart = r1;
          this.state.tabRangeEnd = r2;
          this.render(container, app);
        };
        editor.querySelector('.te-range-from')?.addEventListener('change', syncRangeInputs);
        editor.querySelector('.te-range-to')?.addEventListener('change', syncRangeInputs);

        editor.querySelector('.te-copy-range')?.addEventListener('click', () => {
          const r1 = Math.max(1, Math.min(tab.cols.length, this.state.tabRangeStart));
          const r2 = Math.max(r1, Math.min(tab.cols.length, this.state.tabRangeEnd));
          const slice = JSON.parse(JSON.stringify(tab.cols.slice(r1 - 1, r2)));
          this.state.tabRangeClipboard = { mode: 'copy', cols: slice };
          app.toast(`Trecho de passos ${r1} até ${r2} (${slice.length} passos) copiado! Cole nesta ou em outra tab.`);
          this.render(container, app);
        });

        editor.querySelector('.te-cut-range')?.addEventListener('click', () => {
          const r1 = Math.max(1, Math.min(tab.cols.length, this.state.tabRangeStart));
          const r2 = Math.max(r1, Math.min(tab.cols.length, this.state.tabRangeEnd));
          const slice = JSON.parse(JSON.stringify(tab.cols.slice(r1 - 1, r2)));
          this.state.tabRangeClipboard = { mode: 'cut', cols: slice };
          tab.cols.splice(r1 - 1, r2 - r1 + 1);
          if (!tab.cols.length) tab.cols.push({ dur: 0.5, notes: {} });
          this.state.tabSelectedCell.colIdx = Math.max(0, Math.min(tab.cols.length - 1, r1 - 1));
          this.state.tabRangeStart = this.state.tabSelectedCell.colIdx + 1;
          this.state.tabRangeEnd = this.state.tabRangeStart;
          this.save();
          app.toast(`Trecho de passos ${r1} até ${r2} cortado (${slice.length} passos)!`);
          this.render(container, app);
        });

        editor.querySelector('.te-paste-range')?.addEventListener('click', () => {
          const rClip = this.state.tabRangeClipboard;
          if (!rClip || !rClip.cols.length) return;
          const { col } = getSel();
          const available = Math.max(0, 512 - tab.cols.length);
          if (available <= 0) return app.toast('Limite de 512 passos atingido nesta tab.');
          const toInsert = JSON.parse(JSON.stringify(rClip.cols.slice(0, available)));
          tab.cols.splice(col + 1, 0, ...toInsert);
          this.state.tabRangeStart = col + 2;
          this.state.tabRangeEnd = col + 1 + toInsert.length;
          this.state.tabSelectedCell.colIdx = col + 1;
          if (rClip.mode === 'cut') this.state.tabRangeClipboard = null;
          this.save();
          app.toast(`${toInsert.length} passos colados após o passo ${col + 1}!`);
          this.render(container, app);
        });

        // Direct Click-and-Type Cell Inputs (zero focus loss while typing 0-24 or x!)
        editor.querySelectorAll('.tab-cell-input').forEach((inp) => {
          const vStr = Number(inp.dataset.teStr);
          const colIdx = Number(inp.dataset.teCol);

          inp.addEventListener('focus', () => {
            this.state.tabSelectedCell = { sIdx: vStr, colIdx };
            syncInspectorInPlace(vStr, colIdx);
            inp.select();
          });

          inp.addEventListener('input', () => {
            if (!tab.cols[colIdx].notes) tab.cols[colIdx].notes = {};
            const prevTech = tab.cols[colIdx].notes[vStr]?.tech || '';
            const existingTech = prevTech === 'pm' ? 'pm' : '';
            const parsed = parseDirectCellInput(inp.value, existingTech);
            if (parsed === undefined) return; // Ignore partial invalid char until valid
            if (parsed === null) {
              delete tab.cols[colIdx].notes[vStr];
              inp.classList.remove('has-note', 'is-pm');
            } else {
              tab.cols[colIdx].notes[vStr] = parsed;
              inp.classList.add('has-note');
              inp.classList.toggle('is-pm', parsed.tech === 'pm');
              this.previewTabNote(tuning, vStr, parsed);
            }
            this.save();
            syncInspectorInPlace(vStr, colIdx);
            syncLiveTabViews();
          });

          inp.addEventListener('blur', () => {
            const note = tab.cols[colIdx]?.notes?.[vStr] || null;
            inp.value = formatTabCellToken(note);
          });

          inp.addEventListener('keydown', (e) => {
            const moveFocus = (nextStr, nextCol) => {
              const target = editor.querySelector(`.tab-cell-input[data-te-str="${nextStr}"][data-te-col="${nextCol}"]`);
              if (target) {
                e.preventDefault();
                target.focus();
              }
            };
            if (e.key === 'ArrowRight' || e.key === 'Enter') moveFocus(vStr, Math.min(tab.cols.length - 1, colIdx + 1));
            else if (e.key === 'ArrowLeft') moveFocus(vStr, Math.max(0, colIdx - 1));
            else if (e.key === 'ArrowDown') moveFocus(Math.min(labels.length - 1, vStr + 1), colIdx);
            else if (e.key === 'ArrowUp') moveFocus(Math.max(0, vStr - 1), colIdx);
          });
        });

        // Clear selected cell
        editor.querySelector('.te-clear-cell')?.addEventListener('click', () => {
          const { str, col } = getSel();
          if (tab.cols[col]?.notes) delete tab.cols[col].notes[str];
          this.save();
          this.render(container, app);
        });

        // Apply guitar technique to selected cell
        editor.querySelectorAll('.te-tech-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const { str, col } = getSel();
            const note = tab.cols[col]?.notes?.[str];
            if (!note) return;
            const nextTech = btn.dataset.tech;
            note.tech = nextTech;
            note.vib = nextTech === '~~' ? 2 : (nextTech === '~' ? 1 : 0);
            note.exitSlide = nextTech === 'su' ? 'up' : (nextTech === '\\' ? 'down' : '');
            if (nextTech !== 'b') delete note.bendTo;
            if (nextTech !== 'r') delete note.bendFrom;
            if (nextTech !== 'tr') delete note.trillTo;
            this.previewTabNote(tuning, str, note);
            this.save();
            this.render(container, app);
          });
        });

        // Quick Copy ASCII TAB
        editor.querySelector('.te-copy-ascii')?.addEventListener('click', () => {
          const ascii = formatTabAscii(tab, tuning);
          navigator.clipboard?.writeText(ascii).then(
            () => app.toast('Tablatura ASCII copiada!'),
            () => app.toast('Não foi possível copiar automaticamente.')
          );
        });

        // Single Live Editable ASCII Box: paste or edit directly to auto-import!
        const asciiArea = editor.querySelector('.tab-ascii-editor');
        if (asciiArea) {
          let lastAppliedAscii = asciiArea.value;
          const applyAsciiFromArea = (showToast = false) => {
            if (asciiArea.value === lastAppliedAscii) return;
            const parsed = parseAsciiTab(asciiArea.value, tuning);
            if (!parsed || !parsed.length) return;
            lastAppliedAscii = asciiArea.value;
            tab.cols = parsed;
            this.state.tabSelectedCell = { sIdx: 0, colIdx: 0 };
            this.state.tabRangeStart = 1;
            this.state.tabRangeEnd = 1;
            this.save();
            if (showToast) app.toast(`Tablatura ASCII importada (${parsed.length} passos)!`);
            this.render(container, app);
          };

          asciiArea.addEventListener('paste', () => {
            setTimeout(() => applyAsciiFromArea(true), 20);
          });
          asciiArea.addEventListener('change', () => applyAsciiFromArea(false));
        }
      }
    }

    // Drag and Drop reordering for BOTH Chords and Tabs (including dropping onto empty section grids)
    container.querySelectorAll('.composer-chord-card').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        this.state.dragSource = { sIdx: Number(card.dataset.sidx), cIdx: Number(card.dataset.cidx) };
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      card.addEventListener('dragend', () => {
        this.state.dragSource = null;
        card.classList.remove('dragging');
        container.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
      });
      card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('drag-over'); });
      card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
      card.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove('drag-over');
        if (!this.state.dragSource) return;
        const from = this.state.dragSource;
        const to = { sIdx: Number(card.dataset.sidx), cIdx: Number(card.dataset.cidx) };
        this.state.dragSource = null;
        if (from.sIdx === to.sIdx && from.cIdx === to.cIdx) return;
        if (this.state.isPlaying) this.stopPlayback(container);
        if (this.moveSongItem(song, from.sIdx, from.cIdx, to.sIdx, to.cIdx)) {
          this.save();
          this.render(container, app);
        }
      });
    });

    container.querySelectorAll('.composer-chords-grid').forEach((grid) => {
      grid.addEventListener('dragover', (e) => {
        if (!this.state.dragSource) return;
        e.preventDefault();
        grid.classList.add('drag-over');
      });
      grid.addEventListener('dragleave', (e) => {
        if (!grid.contains(e.relatedTarget)) grid.classList.remove('drag-over');
      });
      grid.addEventListener('drop', (e) => {
        e.preventDefault();
        grid.classList.remove('drag-over');
        if (!this.state.dragSource) return;
        const from = this.state.dragSource;
        const toSIdx = Number(grid.dataset.secGrid);
        const toSec = song.sections[toSIdx];
        this.state.dragSource = null;
        if (!toSec) return;
        if (this.state.isPlaying) this.stopPlayback(container);
        if (this.moveSongItem(song, from.sIdx, from.cIdx, toSIdx, toSec.chords.length)) {
          this.save();
          this.render(container, app);
        }
      });
    });

    container.querySelectorAll('.sec-notes-input').forEach((inp) => {
      inp.addEventListener('input', () => this.markUnsaved(container));
      inp.addEventListener('change', (e) => {
        song.sections[Number(inp.dataset.sidx)].notes = e.target.value;
        song.updatedAt = Date.now();
        this.state.hasUnsavedChanges = false;
        this.save();
      });
    });

    container.querySelectorAll('.sec-play').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sIdx = Number(btn.dataset.sidx);
        const sec = song.sections[sIdx];
        if (!sec.chords.length) return app.toast('Adicione acordes ou tabs nesta sessão primeiro.');
        const entries = this.buildEntriesForSections([{ sec, sIdx }]);
        this.playTimeline(container, song, entries, sec.id);
      });
    });

    const togglePlayFull = () => {
      if (this.state.isPlaying) {
        this.stopPlayback(container);
        return;
      }
      const entries = this.buildEntriesForSections(song.sections.map((sec, sIdx) => ({ sec, sIdx })));
      if (!entries.length) return app.toast('Adicione acordes ou tabs à música primeiro.');
      this.playTimeline(container, song, entries, null);
    };
    container.querySelector('#comp-play-song')?.addEventListener('click', togglePlayFull);
    container.querySelector('#stage-comp-play')?.addEventListener('click', togglePlayFull);

    const closeStage = () => {
      this.state.stageMode = false;
      this.render(container, app);
    };

    container.querySelector('#comp-stage-btn')?.addEventListener('click', () => {
      this.state.stageMode = true;
      this.render(container, app);
    });
    container.querySelector('#stage-comp-close')?.addEventListener('click', closeStage);

    const stageOverlay = container.querySelector('#comp-stage-overlay');
    if (stageOverlay) {
      this._stageA11yCleanup = attachModalAccessibility(stageOverlay, {
        onClose: closeStage,
        initialFocus: stageOverlay.querySelector('#stage-comp-close'),
      });
    }

    container.querySelector('#comp-export-pdf')?.addEventListener('click', () => {
      const keyName = Theory.pcToNote(song.keyPc, Theory.useFlatsForRoot(song.keyPc));
      const body = song.sections.map((sec) => {
        const sc = Theory.getScale(sec.scaleId);
        const scRoot = Theory.pcToNote(sec.scaleRootPc, Theory.useFlatsForRoot(sec.scaleRootPc));
        const reps = this.getSectionRepeats(sec);
        const itemList = sec.chords
          .map((c) => (c.kind === 'tab' ? `[TAB: ${c.title || 'Tab'}]` : Theory.getChordDisplayName(c.rootPc, c.type)))
          .join('  ·  ');
        const visuals = sec.chords.map((c) => {
          if (c.kind === 'tab') {
            return `<div style="margin:8px 0;padding:8px;border:1px solid #cbd5e1;border-radius:6px;"><strong>TAB: ${escapeHtml(c.title || 'Tab')}</strong><pre style="font-family:monospace;font-size:12px;margin:6px 0 0;">${escapeHtml(formatTabAscii(c, tuning))}</pre></div>`;
          }
          const { voicing } = this.getChordShape(c, tuning);
          return `<div style="display:inline-block;margin:6px;text-align:center;">${voicing ? renderVerticalChordSVG(voicing, { compact: true }) : `<strong>${escapeHtml(Theory.getChordDisplayName(c.rootPc, c.type))}</strong>`}</div>`;
        }).join('');
        return `
          <div class="print-section">
            <h3>[${escapeHtml(sec.type)} · ${reps}×] — ${escapeHtml(itemList)} <small style="color:#64748b;">(Escala: ${escapeHtml(scRoot)} ${escapeHtml(sc.name)})</small></h3>
            <div>${visuals || '<em>Sem acordes ou tabs</em>'}</div>
            ${sec.notes ? `<p style="color:#475569;font-size:13px;">${escapeHtml(sec.notes)}</p>` : ''}
          </div>
        `;
      }).join('');

      ExportTools.exportPdfSheet(song.title, `Tom: ${keyName} | BPM: ${this.getEffectiveBpm(song)} | Afinação: ${tuning.name}`, body);
    });
  },
};
