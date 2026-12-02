/**
 * Module 7: Harmonic Progressions
 * - Seamless live playback switching (switching progression/key/shape while playing stops old & starts new immediately!)
 * - Stable fixed-width action buttons (zero layout shift on Play/Stop!)
 * - Individual per-chord shape customization + Voice Leading recalculation
 * - Momentary per-chord Custom Cadence Editor (Down, Up, Palm Mute, Arpeggio, Mute, Rest) + "Replicar para todos" + Momentary BPM
 * - Live Visual Strumming Arrow Indicator + Stage/Focus Mode
 */

import { Theory } from '../core/theory.js';
import { ChordEngine } from '../core/chordEngine.js';
import { HarmonyAI } from '../core/harmonyAI.js';
import { Storage } from '../core/storage.js';
import { escapeHtml, safePc, sanitizeFilename, attachModalAccessibility } from '../core/sanitize.js';
import { AudioEngine, getPresetSteps } from '../audio/audioEngine.js';
import { RhythmEngine } from '../audio/rhythmEngine.js';
import { renderVerticalChordSVG } from '../ui/chordDiagram.js';
import { renderCircleOfFifths } from '../ui/circleOfFifths.js';
import { ExportTools } from '../ui/exportTools.js';
import { icon } from '../ui/icons.js';
import { renderPlaybackControlsHTML, bindPlaybackControls, highlightStrumStep } from '../ui/playbackBar.js';
import { renderChordCadenceEditorHTML, renderStrumStripHTML, renderStageCadenceBoxHTML, cycleStroke, resizeCadenceSteps } from '../ui/strummingEditor.js';

export const ModProgressions = {
  id: 'progressions',
  _lastContainer: null,
  _stageA11yCleanup: null,
  _loadedCadenceProgId: null,
  state: {
    keyPc: 0,
    keyQuality: 'maj', // 'maj' | 'min'
    genre: 'Todos',
    selectedProgId: 'jazz_251',
    analysisTab: 'voice_leading',
    customShapeIndices: {},
    momentaryBpm: null,
    momentaryCadenceId: null,
    momentaryChordSteps: {}, // { [chordIdx]: string[2..16] }
    editingCadenceIdx: -1,
    loopPlay: true,
    isPlaying: false,
    activeChordIdx: -1,
    activeBeat: -1,
    activeStep: -1,
    stageMode: false,
  },

  applyExternal(opts = {}) {
    this.stopPlayback(this._lastContainer);
    if (opts.keyPc !== undefined) {
      this.state.keyPc = safePc(opts.keyPc, this.state.keyPc);
      this.state.keyQuality = opts.keyQuality === 'min' ? 'min' : 'maj';
      this.state.customShapeIndices = {};
    }
    if (opts.selectedProgId && Theory.getProgressions().some((pr) => pr.id === opts.selectedProgId)) {
      this.state.selectedProgId = opts.selectedProgId;
      this.state.genre = 'Todos';
      this.state.customShapeIndices = {};
      this._loadedCadenceProgId = null;
      this.state.editingCadenceIdx = -1;
    }
  },

  getShareParams() {
    return { m: 'progressions', k: this.state.keyPc, p: this.state.selectedProgId };
  },

  applyShareParams(p) {
    if (p.k !== undefined) {
      this.state.keyPc = safePc(p.k, this.state.keyPc);
      this.state.keyQuality = 'maj';
    }
    if (p.p && Theory.getProgressions().some((pr) => pr.id === p.p)) {
      this.state.selectedProgId = p.p;
      this.state.genre = 'Todos';
    }
    this.state.customShapeIndices = {};
    this._loadedCadenceProgId = null;
    this.state.editingCadenceIdx = -1;
  },

  unmount() {
    this.stopPlayback(this._lastContainer);
    if (this._stageA11yCleanup) {
      this._stageA11yCleanup();
      this._stageA11yCleanup = null;
    }
    this.state.stageMode = false;
    this._lastContainer = null;
  },

  getEffectiveBpm() {
    return this.state.momentaryBpm ?? RhythmEngine.bpm;
  },

  getEffectiveCadenceId() {
    return this.state.momentaryCadenceId ?? AudioEngine.chordCadence;
  },

  getStepsForChord(idx) {
    return this.state.momentaryChordSteps[idx] || getPresetSteps(this.getEffectiveCadenceId());
  },

  loadSavedCadenceForProg(progId) {
    this._loadedCadenceProgId = progId;
    const saved = Storage.getProgressionCadence(progId);
    const steps = {};
    if (saved && saved.steps && typeof saved.steps === 'object') {
      Object.entries(saved.steps).forEach(([k, arr]) => {
        if (Array.isArray(arr) && arr.length >= 2) {
          steps[k] = arr.slice();
        }
      });
    }
    this.state.momentaryChordSteps = steps;
    const bpmNum = Number(saved?.bpm);
    this.state.momentaryBpm = Number.isFinite(bpmNum) && bpmNum >= 40 && bpmNum <= 220 ? Math.round(bpmNum) : null;
  },

  persistProgCadence(progId) {
    if (!progId) return;
    const stepsCopy = {};
    Object.entries(this.state.momentaryChordSteps || {}).forEach(([k, arr]) => {
      if (Array.isArray(arr) && arr.length >= 2) {
        stepsCopy[k] = arr.slice();
      }
    });
    const payload = { steps: stepsCopy };
    if (Number.isFinite(Number(this.state.momentaryBpm))) {
      payload.bpm = Math.max(40, Math.min(220, Math.round(Number(this.state.momentaryBpm))));
    }
    Storage.saveProgressionCadence(progId, payload);
  },

  inferScaleIdForProg(prog) {
    const first = prog?.chords?.[0];
    if (!first) return this.state.keyQuality === 'min' ? 'natural_minor' : 'major';
    const roman = String(first.roman || '');
    if (this.state.keyQuality === 'min') return 'natural_minor';
    if (prog.id === 'funk_dorian' || prog.id?.includes('dorian')) return 'dorian';
    if (prog.id?.includes('phrygian')) return 'phrygian';
    if (first.degree === 0 && /^(m(?!aj)|min)/i.test(first.type || '')) return 'natural_minor';
    if (roman === 'i' || roman === 'i7' || roman === 'i9') return 'natural_minor';
    return 'major';
  },

  resolveProgressionShapes(prog, tuning) {
    const autoVL = HarmonyAI.computeVoiceLeading(this.state.keyPc, prog.chords, tuning);
    const allVoicingsPerChord = prog.chords.map((ch) =>
      ChordEngine.getVoicings(Theory.mod12(this.state.keyPc + ch.degree), ch.type, tuning)
    );

    const resolvedShapes = prog.chords.map((ch, idx) => {
      const pool = allVoicingsPerChord[idx];
      if (!pool.length) return null;
      if (this.state.customShapeIndices[idx] !== undefined) {
        const safeIdx = ((this.state.customShapeIndices[idx] % pool.length) + pool.length) % pool.length;
        return pool[safeIdx];
      }
      return autoVL.shapes[idx] || pool[0];
    });

    const resolvedIndices = resolvedShapes.map((sh, idx) => {
      const pool = allVoicingsPerChord[idx];
      if (!sh || !pool.length) return 0;
      const found = pool.findIndex((v) => v.id === sh.id);
      return found >= 0 ? found : 0;
    });

    const transitions = HarmonyAI.analyzeTransitions(resolvedShapes, this.state.keyPc);
    return { shapes: resolvedShapes, indices: resolvedIndices, pools: allVoicingsPerChord, transitions };
  },

  clearPlaybackHighlights(container) {
    if (!container) return;
    container.querySelectorAll('.prog-chord-card, .stage-chord-card').forEach((el) => el.classList.remove('playing'));
    container.querySelectorAll('.mini-strum-cell.is-now').forEach((c) => c.classList.remove('is-now'));
    container.querySelectorAll('.beat-dot.on').forEach((d) => d.classList.remove('on'));
    container.querySelectorAll('.strum-edit-btn.is-now').forEach((b) => b.classList.remove('is-now'));
    highlightStrumStep(container, 'prog-pb', -1);
    const b = container.querySelector('#prog-play');
    if (b) b.innerHTML = `${icon('play', 14)}<span>Tocar</span>`;
    const sb = container.querySelector('#stage-prog-play');
    if (sb) sb.innerHTML = `${icon('play', 14)}<span>Tocar</span>`;
  },

  startPlayback(container, prog, shapes) {
    const chordItems = shapes.map((sh, idx) => {
      const midis = sh
        ? sh.stringNotes.filter((n) => !n.muted).map((n) => n.midi)
        : Theory.getChordType(prog.chords[idx].type).intervals.map((iv) => 48 + Theory.mod12(this.state.keyPc + prog.chords[idx].degree) + iv);
      return {
        midis,
        customSteps: this.getStepsForChord(idx),
        cadence: this.getEffectiveCadenceId(),
      };
    });

    this.state.isPlaying = true;
    const playBtn = container.querySelector('#prog-play');
    if (playBtn) playBtn.innerHTML = `${icon('stop', 14)}<span>Parar</span>`;
    const stagePlayBtn = container.querySelector('#stage-prog-play');
    if (stagePlayBtn) stagePlayBtn.innerHTML = `${icon('stop', 14)}<span>Parar</span>`;

    AudioEngine.playProgression(chordItems, {
      bpm: this.getEffectiveBpm(),
      cadence: this.getEffectiveCadenceId(),
      loop: this.state.loopPlay,
      onChord: (idx, itemDurMs = 2000) => {
        this.state.activeChordIdx = idx;
        const sweepMs = `${Math.max(120, Math.round(itemDurMs))}ms`;
        container.querySelectorAll('.prog-chord-card, .stage-chord-card').forEach((el) => {
          const isNow = Number(el.dataset.pchordIdx) === idx;
          el.classList.remove('playing');
          if (isNow) {
            el.style.setProperty('--sweep-dur', sweepMs);
            void el.offsetWidth;
            el.classList.add('playing');
          }
        });
        const strip = container.querySelector('#prog-pb-strum-strip');
        if (strip) {
          const steps = this.getStepsForChord(idx);
          const wrapper = strip.parentElement;
          if (wrapper) {
            wrapper.innerHTML = `<span class="pb-label" style="min-width:68px;">Levada</span>${renderStrumStripHTML(steps, { activeStep: 0, stripId: 'prog-pb-strum-strip' })}`;
          }
        }
      },
      onBeatStep: (chordIdx, stepIdx, beatIdx, eighthMs = 260) => {
        this.state.activeStep = stepIdx;
        this.state.activeBeat = beatIdx;
        const sweepMs = `${Math.max(85, Math.round(eighthMs))}ms`;
        highlightStrumStep(container, 'prog-pb', stepIdx);
        container.querySelectorAll('.beat-dot').forEach((d, bi) => d.classList.toggle('on', bi === (beatIdx % 4)));
        container.querySelectorAll('.stage-cadence-box').forEach((box) => {
          const isTarget = box.dataset.stageCadKey === String(chordIdx);
          box.querySelectorAll('.mini-strum-cell').forEach((cell) => {
            cell.classList.remove('is-now');
            if (isTarget && !cell.classList.contains('is-rest') && Number(cell.dataset.msStep) === stepIdx) {
              cell.style.setProperty('--sweep-dur', sweepMs);
              void cell.offsetWidth;
              cell.classList.add('is-now');
            }
          });
        });
        if (this.state.editingCadenceIdx === chordIdx) {
          container.querySelectorAll('.strum-edit-btn').forEach((b) => {
            b.classList.toggle('is-now', Number(b.dataset.ceStep) === stepIdx);
          });
        } else {
          container.querySelectorAll('.strum-edit-btn.is-now').forEach((b) => b.classList.remove('is-now'));
        }
      },
      onEnd: () => {
        this.state.isPlaying = false;
        this.state.activeChordIdx = -1;
        this.state.activeBeat = -1;
        this.state.activeStep = -1;
        this.clearPlaybackHighlights(container);
      },
    });
  },

  stopPlayback(container) {
    AudioEngine.stopSequence();
    this.state.isPlaying = false;
    this.state.activeChordIdx = -1;
    this.state.activeBeat = -1;
    this.state.activeStep = -1;
    this.clearPlaybackHighlights(container || this._lastContainer);
  },

  /**
   * Re-renders and seamlessly restarts playback if a progression was already playing!
   */
  refreshAndKeepPlaying(container, app) {
    const wasPlaying = this.state.isPlaying;
    if (wasPlaying) {
      AudioEngine.stopSequence();
    }
    this.render(container, app);
    if (wasPlaying) {
      const tuning = Theory.getTuning();
      const prog = Theory.getProgressions().find((p) => p.id === this.state.selectedProgId) || Theory.getProgressions()[0];
      const { shapes } = this.resolveProgressionShapes(prog, tuning);
      this.startPlayback(container, prog, shapes);
    }
  },

  render(container, app) {
    this._lastContainer = container;
    if (this._stageA11yCleanup) {
      this._stageA11yCleanup();
      this._stageA11yCleanup = null;
    }

    const tuning = Theory.getTuning();
    const genres = ['Todos', ...Theory.getGenres()];
    const allProgs = Theory.getProgressions();
    const visibleProgs = this.state.genre === 'Todos'
      ? allProgs
      : allProgs.filter((p) => p.genre === this.state.genre);

    let prog = visibleProgs.find((p) => p.id === this.state.selectedProgId)
      || allProgs.find((p) => p.id === this.state.selectedProgId)
      || visibleProgs[0]
      || allProgs[0];
    this.state.selectedProgId = prog.id;
    if (this._loadedCadenceProgId !== prog.id) {
      this.loadSavedCadenceForProg(prog.id);
    }

    const useFlats = Theory.useFlatsForRoot(this.state.keyPc, this.state.keyQuality === 'min' ? 'min' : 'maj');
    const keyName = Theory.pcToNote(this.state.keyPc, useFlats);
    const keyBadgeLabel = `${keyName}${this.state.keyQuality === 'min' ? 'm' : ''}`;
    const hasCustomShapes = Object.keys(this.state.customShapeIndices).length > 0;
    const hasCustomCadences = Object.keys(this.state.momentaryChordSteps).length > 0;

    const { shapes, indices, pools, transitions } = this.resolveProgressionShapes(prog, tuning);

    const hasChords = Array.isArray(prog.chords) && prog.chords.length > 0;
    const aiArps = hasChords ? HarmonyAI.suggestArpeggiosForProgression(this.state.keyPc, prog.chords) : [];
    const firstChord = hasChords ? prog.chords[0] : null;
    const firstRoot = firstChord ? Theory.mod12(this.state.keyPc + firstChord.degree) : this.state.keyPc;
    const firstChordName = firstChord ? Theory.getChordDisplayName(firstRoot, firstChord.type) : keyName;
    const aiScales = firstChord ? HarmonyAI.suggestScalesForChord(firstRoot, firstChord.type) : [];

    const secondChord = hasChords ? (prog.chords[1] || prog.chords[0]) : null;
    const secondRoot = secondChord ? Theory.mod12(this.state.keyPc + secondChord.degree) : this.state.keyPc;
    const secondChordName = secondChord ? Theory.getChordDisplayName(secondRoot, secondChord.type) : keyName;
    const aiSubs = secondChord
      ? HarmonyAI.suggestSubstitutions(secondRoot, secondChord.type, this.state.keyPc)
      : [];

    const favId = `prog_${this.state.keyPc}_${prog.id}`;
    const isFav = Storage.isFavorite('progressions', favId);
    const effBpm = this.getEffectiveBpm();
    const effCadence = this.getEffectiveCadenceId();

    const editingIdx = this.state.editingCadenceIdx >= 0 && this.state.editingCadenceIdx < prog.chords.length
      ? this.state.editingCadenceIdx
      : -1;

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Progressões Harmônicas &amp; IA</h2>
          <p class="module-subtitle">Personalize o shape e a batida de cada acorde individualmente, ou ative o Modo Palco para tocar junto.</p>
        </div>
        <div class="action-bar stable-actions">
          <button type="button" id="prog-play" class="btn btn-primary btn-play-toggle">${icon(this.state.isPlaying ? 'stop' : 'play', 14)}<span>${this.state.isPlaying ? 'Parar' : 'Tocar'}</span></button>
          <button type="button" id="prog-loop" class="btn ${this.state.loopPlay ? 'btn-gold-active' : 'btn-ghost'} btn-sm" aria-pressed="${this.state.loopPlay}">${icon('repeat', 14)} Loop</button>
          <button type="button" id="prog-stage-btn" class="btn btn-ghost btn-sm" title="Tela cheia para estudo e ensaio">${icon('maximize', 14)} Modo Palco</button>
          <button type="button" id="prog-fav" class="btn ${isFav ? 'btn-gold-active' : 'btn-ghost'} btn-icon" aria-label="${isFav ? 'Remover progressão dos favoritos' : 'Favoritar progressão'}" title="Favoritar progressão">${icon(isFav ? 'starFilled' : 'favorites', 15)}</button>
          <button type="button" id="prog-to-composer" class="btn btn-secondary btn-sm">${icon('plus', 14)} Compositor</button>
          <button type="button" id="prog-pdf" class="btn btn-ghost btn-sm">${icon('fileText', 14)} PDF</button>
        </div>
      </div>

      <!-- Top Row: Interactive Circle of Fifths (Always Visible!) + Progression Picker -->
      <div class="prog-top-grid">
        <section class="card cof-card">
          <div class="card-header-row" style="margin-bottom:6px;">
            <h3 class="section-title">Roda de Acordes</h3>
            <div class="action-bar">
              <span class="badge badge-gold">Tom: ${escapeHtml(keyBadgeLabel)}</span>
              <button type="button" id="cof-export-png" class="btn btn-ghost btn-icon-xs" aria-label="Exportar Roda de Acordes em PNG" title="Exportar Roda em PNG">${icon('image', 13)}</button>
            </div>
          </div>
          <p class="muted-text small" style="margin-bottom:8px;">Clique em qualquer tom (Maior ou Menor) para transpor e ouvir.</p>
          <div class="svg-center" id="cof-mount"></div>
        </section>

        <section class="card selector-card">
          <div class="selector-group" style="margin-bottom:12px;">
            <span class="field-label">Tom da Progressão</span>
            <div class="pill-grid root-pills">
              ${Theory.getAllRoots().map((r) => `
                <button type="button" class="pill-btn ${r.pc === this.state.keyPc ? 'active' : ''}" data-prog-key="${r.pc}">${r.short || r.label}</button>
              `).join('')}
            </div>
          </div>

          <div class="selector-group" style="margin-bottom:10px;">
            <span class="field-label">Gênero Musical</span>
            <div class="segmented-tabs compact" role="tablist" aria-label="Gênero musical">
              ${genres.map((g) => `
                <button type="button" class="seg-tab ${this.state.genre === g ? 'active' : ''}" role="tab" aria-selected="${this.state.genre === g}" data-prog-genre="${escapeHtml(g)}">${escapeHtml(g)}</button>
              `).join('')}
            </div>
          </div>

          <div class="selector-group" style="margin-bottom:12px;">
            <label class="field-label" for="prog-select-dropdown">Progressão</label>
            <select id="prog-select-dropdown" class="select-control select-sm" style="width:100%;" aria-label="Selecionar progressão">
              ${visibleProgs.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === prog.id ? 'selected' : ''}>[${escapeHtml(p.genre)}] ${escapeHtml(p.name)}</option>`).join('')}
            </select>
          </div>

          ${renderPlaybackControlsHTML({
            mode: 'chord',
            bpm: effBpm,
            cadence: effCadence,
            idPrefix: 'prog-pb',
            customSteps: this.getStepsForChord(Math.max(0, this.state.activeChordIdx)),
            activeStep: this.state.activeStep,
            momentaryOnly: true,
          })}
        </section>
      </div>

      <!-- Active Progression Chords with Individual Shape & Cadence Customizers -->
      <section class="card">
        <div class="card-header-row">
          <div>
            <h3 class="section-title">${escapeHtml(prog.name)} em ${escapeHtml(keyBadgeLabel)}</h3>
            <p class="muted-text small">${escapeHtml(prog.description)}</p>
          </div>
          <div class="action-bar">
            ${hasCustomCadences ? `<button type="button" id="prog-reset-cad" class="btn btn-ghost btn-xs">${icon('rotateCcw', 12)} Resetar Batidas</button>` : ''}
            ${hasCustomShapes ? `<button type="button" id="prog-reset-vl" class="btn btn-ghost btn-xs">${icon('rotateCcw', 12)} Otimizar Voice Leading</button>` : `<span class="badge badge-success">Voice Leading Otimizado</span>`}
          </div>
        </div>

        <div class="prog-chords-row" id="prog-chords-row">
          ${prog.chords.map((ch, idx) => {
            const cRoot = Theory.mod12(this.state.keyPc + ch.degree);
            const cName = Theory.getChordDisplayName(cRoot, ch.type);
            const shape = shapes[idx];
            const pool = pools[idx];
            const curIdx = indices[idx];
            const hasCustomBeat = Boolean(this.state.momentaryChordSteps[idx]);
            const isEditing = editingIdx === idx;
            const stLen = this.getStepsForChord(idx).length;
            return `
              <div class="prog-chord-card ${this.state.activeChordIdx === idx ? 'playing' : ''} ${isEditing ? 'editing-cadence' : ''}" data-pchord-idx="${idx}">
                <div class="pchord-head">
                  <span class="roman-badge">${escapeHtml(ch.roman)}</span>
                  <strong>${escapeHtml(cName)}</strong>
                  ${stLen !== 8 ? `<span class="badge badge-gold" title="${stLen} batidas">${stLen / 2}t</span>` : ''}
                  <button type="button" class="btn btn-ghost btn-icon-xs open-prog-chord" data-r="${cRoot}" data-ct="${escapeHtml(ch.type)}" aria-label="Abrir ${escapeHtml(cName)} na Biblioteca" title="Abrir na Biblioteca">${icon('arrowRight', 12)}</button>
                </div>

                <div class="pchord-diagram-click" data-play-idx="${idx}" tabindex="0" role="button" aria-label="Ouvir ${escapeHtml(cName)}" title="Clique para ouvir ${escapeHtml(cName)}">
                  ${shape ? renderVerticalChordSVG(shape, { compact: true }) : '<div class="muted-text small">Sem voicing</div>'}
                </div>

                ${pool.length > 1 ? `
                  <div class="shape-stepper">
                    <button type="button" class="btn btn-ghost btn-icon-xs pchord-prev" data-idx="${idx}" aria-label="Shape anterior">${icon('chevronLeft', 13)}</button>
                    <span class="stepper-text">Shape ${curIdx + 1}/${pool.length}</span>
                    <button type="button" class="btn btn-ghost btn-icon-xs pchord-next" data-idx="${idx}" aria-label="Próximo shape">${icon('chevronRight', 13)}</button>
                  </div>
                ` : ''}

                <div class="pchord-shape-label" title="${escapeHtml(shape?.label || '')}">${escapeHtml(shape ? shape.label : '')}</div>

                <button type="button" class="btn ${isEditing || hasCustomBeat ? 'btn-gold-active' : 'btn-ghost'} btn-xs pchord-edit-cadence" data-idx="${idx}" style="width:100%;margin-top:6px;">
                  ${icon('sliders', 12)} ${hasCustomBeat ? 'Batida Custom' : 'Editar Batida'}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Inline Per-Chord Momentary Cadence Editor -->
        ${editingIdx >= 0 ? (() => {
          const ch = prog.chords[editingIdx];
          const cName = Theory.getChordDisplayName(Theory.mod12(this.state.keyPc + ch.degree), ch.type);
          return renderChordCadenceEditorHTML({
            chordLabel: `${ch.roman} (${cName})`,
            steps: this.getStepsForChord(editingIdx),
            bpm: effBpm,
            activeStep: this.state.activeChordIdx === editingIdx ? this.state.activeStep : -1,
            canReplicate: prog.chords.length > 1,
            editorId: 'prog-cadence-editor',
          });
        })() : ''}
      </section>

      <!-- Organized Analysis Card -->
      <section class="card">
        <div class="card-header-row">
          <div class="segmented-tabs" role="tablist" aria-label="Análise harmônica">
            <button type="button" class="seg-tab ${this.state.analysisTab === 'voice_leading' ? 'active' : ''}" role="tab" aria-selected="${this.state.analysisTab === 'voice_leading'}" data-atab="voice_leading">${icon('link', 13)} Voice Leading</button>
            <button type="button" class="seg-tab ${this.state.analysisTab === 'ai' ? 'active' : ''}" role="tab" aria-selected="${this.state.analysisTab === 'ai'}" data-atab="ai">${icon('sparkles', 13)} IA Musical</button>
          </div>
        </div>

        ${this.state.analysisTab === 'voice_leading' ? `
          <div class="vl-grid">
            ${transitions.map((tr) => `
              <div class="subcard vl-card">
                <div class="vl-head">
                  <strong>${escapeHtml(tr.fromChord)} → ${escapeHtml(tr.toChord)}</strong>
                  <span class="badge ${tr.smoothness >= 75 ? 'badge-success' : 'badge-gold'}">Fluidez ${tr.smoothness}%</span>
                </div>
                <div class="small muted-text" style="margin-bottom:8px;">
                  Notas em comum: <strong>${tr.commonNotes.length ? escapeHtml(tr.commonNotes.join(', ')) : 'Movimento diatônico/cromático'}</strong>
                </div>
                <div class="vl-moves">
                  ${tr.movements.map((mv) => `
                    <span class="vl-pill ${mv.delta === 0 ? 'common' : Math.abs(mv.delta) <= 2 ? 'step' : 'leap'}">
                      ${escapeHtml(mv.from)}→${escapeHtml(mv.to)} (${mv.delta === 0 ? '0' : mv.delta > 0 ? `+${mv.delta}st` : `${mv.delta}st`})
                    </span>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${this.state.analysisTab === 'ai' ? `
          <div class="ai-grid-3">
            <div class="subcard">
              <h4 class="subcard-title">Escalas para Solar (${escapeHtml(firstChordName)})</h4>
              <div class="ai-list">
                ${aiScales.slice(0, 4).map((s) => `
                  <div class="ai-item">
                    <div class="ai-item-head"><strong>${escapeHtml(s.title)}</strong><span class="badge badge-success">${s.match}%</span></div>
                    <p class="muted-text small">${escapeHtml(s.mood)}</p>
                    <button type="button" class="btn btn-ghost btn-xs prog-ai-scale" data-r="${s.rootPc}" data-sc="${escapeHtml(s.scaleId)}">Abrir no Braço ${icon('arrowRight', 12)}</button>
                  </div>
                `).join('')}
              </div>
            </div>
            <div class="subcard">
              <h4 class="subcard-title">Arpejos por Acorde</h4>
              <div class="ai-list">
                ${aiArps.map((item) => `
                  <div class="ai-item">
                    <div class="ai-item-head"><strong>${escapeHtml(item.roman)} · ${escapeHtml(item.chordName)}</strong></div>
                    ${item.recommendations.map((rec) => `
                      <div class="ai-sub-row">
                        <span><code>${escapeHtml(rec.label)}</code> <small class="muted-text">${escapeHtml(rec.role)}</small></span>
                        <button type="button" class="btn btn-ghost btn-xs prog-ai-arp" data-r="${rec.rootPc}" data-arp="${escapeHtml(rec.arpId)}">Ver</button>
                      </div>
                    `).join('')}
                  </div>
                `).join('')}
              </div>
            </div>
            <div class="subcard">
              <h4 class="subcard-title">Substituições (${escapeHtml(secondChordName)})</h4>
              <div class="ai-list">
                ${aiSubs.map((sub) => `
                  <div class="ai-item">
                    <div class="ai-item-head"><strong>${escapeHtml(sub.chord)}</strong><span class="badge badge-info">${escapeHtml(sub.type)}</span></div>
                    <p class="muted-text small">${escapeHtml(sub.explanation)}</p>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        ` : ''}
      </section>

      <!-- Stage / Focus Mode Fullscreen Overlay -->
      ${this.state.stageMode ? `
        <div class="stage-overlay" id="prog-stage-overlay" role="dialog" aria-modal="true" aria-label="Modo Palco — Progressão">
          <div class="stage-header">
            <div>
              <h2 class="stage-title">${escapeHtml(prog.name)} — Tom de ${escapeHtml(keyBadgeLabel)}</h2>
              <div class="stage-beat-dots">
                <span class="beat-dot ${this.state.activeBeat === 0 ? 'on' : ''}">1</span>
                <span class="beat-dot ${this.state.activeBeat === 1 ? 'on' : ''}">2</span>
                <span class="beat-dot ${this.state.activeBeat === 2 ? 'on' : ''}">3</span>
                <span class="beat-dot ${this.state.activeBeat === 3 ? 'on' : ''}">4</span>
                <span id="stage-prog-bpm-label" class="mono-text muted-text" style="margin-left:10px;">${effBpm} BPM</span>
              </div>
            </div>
            <div class="action-bar stable-actions">
              <button type="button" id="stage-prog-play" class="btn btn-primary btn-play-toggle">${icon(this.state.isPlaying ? 'stop' : 'play', 14)}<span>${this.state.isPlaying ? 'Parar' : 'Tocar'}</span></button>
              <button type="button" id="stage-prog-close" class="btn btn-ghost">${icon('minimize', 15)} Sair do Palco</button>
            </div>
          </div>
          <div class="stage-chords-grid">
            ${prog.chords.map((ch, idx) => {
              const cRoot = Theory.mod12(this.state.keyPc + ch.degree);
              const cName = Theory.getChordDisplayName(cRoot, ch.type);
              const sh = shapes[idx];
              const steps = this.getStepsForChord(idx);
              const activeStep = this.state.activeChordIdx === idx ? this.state.activeStep : -1;
              return `
                <div class="stage-chord-card ${this.state.activeChordIdx === idx ? 'playing' : ''}" data-pchord-idx="${idx}">
                  <div class="stage-chord-head">
                    <span class="roman-badge">${escapeHtml(ch.roman)}</span>
                    <strong class="stage-chord-title-sweep">${escapeHtml(cName)}</strong>
                    ${steps.length !== 8 ? `<span class="badge badge-gold">${steps.length / 2}t</span>` : ''}
                  </div>
                  ${sh ? renderVerticalChordSVG(sh, { compact: false }) : ''}
                  <div class="small muted-text" style="margin-bottom:6px;">${escapeHtml(sh?.label || '')}</div>
                  ${renderStageCadenceBoxHTML(steps, { activeStep, cardKey: String(idx) })}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
    `;

    // Always mount the interactive Circle of Fifths on the top card
    const cofMount = container.querySelector('#cof-mount');
    if (cofMount) {
      renderCircleOfFifths(cofMount, {
        selectedRootPc: this.state.keyPc,
        selectedQuality: this.state.keyQuality,
        onSelectKey: (pc, quality) => {
          this.state.keyPc = pc;
          this.state.keyQuality = quality === 'min' ? 'min' : 'maj';
          this.state.customShapeIndices = {};
          this.refreshAndKeepPlaying(container, app);
        },
      });
    }

    this.bindEvents(container, app, prog, shapes, indices, pools, keyName, keyBadgeLabel, editingIdx);
  },

  bindEvents(container, app, prog, shapes, indices, pools, keyName, keyBadgeLabel, editingIdx) {
    const syncAllBpmInputs = (clean) => {
      const r1 = container.querySelector('#prog-pb-bpm-range');
      const n1 = container.querySelector('#prog-pb-bpm');
      const r2 = container.querySelector('#prog-cadence-editor .ce-bpm-range');
      const n2 = container.querySelector('#prog-cadence-editor .ce-bpm-num');
      const st = container.querySelector('#stage-prog-bpm-label');
      if (r1) r1.value = clean;
      if (n1) n1.value = clean;
      if (r2) r2.value = clean;
      if (n2) n2.value = clean;
      if (st) st.textContent = `${clean} BPM`;
    };

    bindPlaybackControls(container, {
      mode: 'chord',
      idPrefix: 'prog-pb',
      momentaryOnly: true,
      onBpmChange: (bpm) => {
        this.state.momentaryBpm = bpm;
        syncAllBpmInputs(bpm);
        if (this.state.isPlaying) {
          this.startPlayback(container, prog, shapes);
        }
      },
      onCadenceChange: (cadId) => {
        this.state.momentaryCadenceId = cadId;
        if (this.state.isPlaying) {
          this.startPlayback(container, prog, shapes);
        }
      },
    });

    // Switching Key, Genre, or Progression seamlessly restarts playback if currently playing!
    container.querySelectorAll('[data-prog-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.keyPc = Number(btn.dataset.progKey);
        this.state.keyQuality = 'maj';
        this.state.customShapeIndices = {};
        this.refreshAndKeepPlaying(container, app);
      });
    });

    container.querySelectorAll('[data-prog-genre]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.genre = btn.dataset.progGenre;
        const filtered = this.state.genre === 'Todos'
          ? Theory.getProgressions()
          : Theory.getProgressions().filter((p) => p.genre === this.state.genre);
        if (filtered.length && !filtered.some((p) => p.id === this.state.selectedProgId)) {
          this.state.selectedProgId = filtered[0].id;
          this.state.customShapeIndices = {};
          this._loadedCadenceProgId = null;
          this.state.editingCadenceIdx = -1;
        }
        this.refreshAndKeepPlaying(container, app);
      });
    });

    container.querySelector('#prog-select-dropdown')?.addEventListener('change', (e) => {
      this.state.selectedProgId = e.target.value;
      this.state.customShapeIndices = {};
      this._loadedCadenceProgId = null;
      this.state.editingCadenceIdx = -1;
      this.refreshAndKeepPlaying(container, app);
    });

    container.querySelectorAll('[data-atab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.analysisTab = btn.dataset.atab;
        this.render(container, app);
      });
    });

    container.querySelector('#prog-reset-vl')?.addEventListener('click', () => {
      this.state.customShapeIndices = {};
      app.toast('Shapes otimizados para o melhor Voice Leading.');
      this.refreshAndKeepPlaying(container, app);
    });

    container.querySelector('#prog-reset-cad')?.addEventListener('click', () => {
      this.state.momentaryChordSteps = {};
      this.state.momentaryBpm = null;
      Storage.clearProgressionCadence(prog.id);
      app.toast('Batidas customizadas restauradas para o padrão.');
      this.refreshAndKeepPlaying(container, app);
    });

    // Individual shape steppers
    container.querySelectorAll('.pchord-prev').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.idx);
        const len = pools[idx].length;
        this.state.customShapeIndices[idx] = (indices[idx] - 1 + len) % len;
        this.refreshAndKeepPlaying(container, app);
        if (!this.state.isPlaying) {
          const sh = pools[idx][this.state.customShapeIndices[idx]];
          if (sh) AudioEngine.playChord(sh.stringNotes.filter((n) => !n.muted).map((n) => n.midi));
        }
      });
    });

    container.querySelectorAll('.pchord-next').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.idx);
        const len = pools[idx].length;
        this.state.customShapeIndices[idx] = (indices[idx] + 1) % len;
        this.refreshAndKeepPlaying(container, app);
        if (!this.state.isPlaying) {
          const sh = pools[idx][this.state.customShapeIndices[idx]];
          if (sh) AudioEngine.playChord(sh.stringNotes.filter((n) => !n.muted).map((n) => n.midi));
        }
      });
    });

    // Open/close per-chord cadence editor
    container.querySelectorAll('.pchord-edit-cadence').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.idx);
        this.state.editingCadenceIdx = this.state.editingCadenceIdx === idx ? -1 : idx;
        this.render(container, app);
      });
    });

    // Bind per-chord cadence editor controls
    if (editingIdx >= 0) {
      const editor = container.querySelector('#prog-cadence-editor');
      if (editor) {
        editor.querySelectorAll('[data-ce-step]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sIdx = Number(btn.dataset.ceStep);
            const cur = this.getStepsForChord(editingIdx).slice();
            cur[sIdx] = cycleStroke(cur[sIdx]);
            this.state.momentaryChordSteps[editingIdx] = cur;
            this.persistProgCadence(prog.id);
            this.refreshAndKeepPlaying(container, app);
          });
        });

        editor.querySelectorAll('.ce-steps-adj').forEach((btn) => {
          btn.addEventListener('click', () => {
            const delta = Number(btn.dataset.delta);
            const cur = this.getStepsForChord(editingIdx);
            this.state.momentaryChordSteps[editingIdx] = resizeCadenceSteps(cur, cur.length + delta);
            this.persistProgCadence(prog.id);
            this.refreshAndKeepPlaying(container, app);
          });
        });

        editor.querySelector('.ce-preset-sel')?.addEventListener('change', (e) => {
          if (!e.target.value) return;
          const curLen = this.getStepsForChord(editingIdx).length;
          const preset = getPresetSteps(e.target.value);
          this.state.momentaryChordSteps[editingIdx] = curLen !== 8 ? resizeCadenceSteps(preset, curLen) : preset;
          this.persistProgCadence(prog.id);
          this.refreshAndKeepPlaying(container, app);
        });

        const previewBpmUi = (val) => {
          const num = Number(val);
          const clean = Number.isFinite(num) ? Math.max(40, Math.min(220, Math.round(num))) : 100;
          this.state.momentaryBpm = clean;
          syncAllBpmInputs(clean);
          return clean;
        };
        const commitEditorBpm = (val) => {
          previewBpmUi(val);
          this.persistProgCadence(prog.id);
          if (this.state.isPlaying) this.startPlayback(container, prog, shapes);
        };
        editor.querySelector('.ce-bpm-range')?.addEventListener('input', (e) => previewBpmUi(e.target.value));
        editor.querySelector('.ce-bpm-range')?.addEventListener('change', (e) => commitEditorBpm(e.target.value));
        editor.querySelector('.ce-bpm-num')?.addEventListener('change', (e) => commitEditorBpm(e.target.value));

        editor.querySelector('.ce-preview')?.addEventListener('click', () => {
          const sh = shapes[editingIdx];
          if (!sh) return;
          if (this.state.isPlaying) this.stopPlayback(container);
          const midis = sh.stringNotes.filter((n) => !n.muted).map((n) => n.midi);
          AudioEngine.playChordWithCadence(midis, {
            bpm: this.getEffectiveBpm(),
            customSteps: this.getStepsForChord(editingIdx),
            loop: false,
            onBeatStep: (sIdx) => {
              editor.querySelectorAll('.strum-edit-btn').forEach((b) => b.classList.toggle('is-now', Number(b.dataset.ceStep) === sIdx));
            },
            onEnd: () => {
              editor.querySelectorAll('.strum-edit-btn').forEach((b) => b.classList.remove('is-now'));
            },
          });
        });

        editor.querySelector('.ce-replicate')?.addEventListener('click', () => {
          const sourceSteps = this.getStepsForChord(editingIdx).slice();
          prog.chords.forEach((_, idx) => {
            this.state.momentaryChordSteps[idx] = sourceSteps.slice();
          });
          this.persistProgCadence(prog.id);
          this.refreshAndKeepPlaying(container, app);
        });

        editor.querySelector('.ce-close')?.addEventListener('click', () => {
          this.state.editingCadenceIdx = -1;
          this.render(container, app);
        });
      }
    }

    const previewSingleChord = (el) => {
      const idx = Number(el.dataset.playIdx);
      const shape = shapes[idx];
      if (!shape) return;
      if (this.state.isPlaying) this.stopPlayback(container);
      const midis = shape.stringNotes.filter((n) => !n.muted).map((n) => n.midi);
      AudioEngine.playChordWithCadence(midis, {
        bpm: this.getEffectiveBpm(),
        customSteps: this.getStepsForChord(idx),
        loop: false,
      });
    };

    container.querySelectorAll('.pchord-diagram-click').forEach((el) => {
      el.addEventListener('click', () => previewSingleChord(el));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          previewSingleChord(el);
        }
      });
    });

    container.querySelectorAll('.open-prog-chord').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        app.navigate('chords', { rootPc: Number(btn.dataset.r), chordTypeId: btn.dataset.ct });
      });
    });

    container.querySelector('#prog-loop')?.addEventListener('click', () => {
      this.state.loopPlay = !this.state.loopPlay;
      this.refreshAndKeepPlaying(container, app);
    });

    const togglePlay = () => {
      if (this.state.isPlaying) {
        this.stopPlayback(container);
      } else {
        this.startPlayback(container, prog, shapes);
      }
    };
    container.querySelector('#prog-play')?.addEventListener('click', togglePlay);
    container.querySelector('#stage-prog-play')?.addEventListener('click', togglePlay);

    const closeStage = () => {
      this.state.stageMode = false;
      this.render(container, app);
    };

    container.querySelector('#prog-stage-btn')?.addEventListener('click', () => {
      this.state.stageMode = true;
      this.render(container, app);
    });
    container.querySelector('#stage-prog-close')?.addEventListener('click', closeStage);

    const stageOverlay = container.querySelector('#prog-stage-overlay');
    if (stageOverlay) {
      this._stageA11yCleanup = attachModalAccessibility(stageOverlay, {
        onClose: closeStage,
        initialFocus: stageOverlay.querySelector('#stage-prog-close'),
      });
    }

    container.querySelector('#prog-fav')?.addEventListener('click', () => {
      const added = Storage.toggleFavorite('progressions', {
        id: `prog_${this.state.keyPc}_${prog.id}`,
        title: `${prog.name} em ${keyBadgeLabel}`,
        subtitle: `${prog.genre} · ${prog.numerals}`,
        keyPc: this.state.keyPc,
        progId: prog.id,
      });
      app.toast(added ? 'Progressão salva nos Favoritos!' : 'Progressão removida dos Favoritos.');
      this.render(container, app);
    });

    container.querySelector('#prog-to-composer')?.addEventListener('click', () => {
      app.navigate('composer', {
        importProg: {
          keyPc: this.state.keyPc,
          scaleId: this.inferScaleIdForProg(prog),
          chords: prog.chords.map((c, idx) => ({
            rootPc: Theory.mod12(this.state.keyPc + c.degree),
            type: c.type,
            beats: Math.max(1, this.getStepsForChord(idx).length / 2),
            shapeIdx: indices[idx] || 0,
            customSteps: this.state.momentaryChordSteps[idx] ? this.state.momentaryChordSteps[idx].slice() : undefined,
          })),
          label: `${prog.name} (${keyBadgeLabel})`,
        },
      });
    });

    container.querySelectorAll('.prog-ai-scale').forEach((btn) => {
      btn.addEventListener('click', () => app.navigate('scales', { rootPc: Number(btn.dataset.r), scaleId: btn.dataset.sc }));
    });
    container.querySelectorAll('.prog-ai-arp').forEach((btn) => {
      btn.addEventListener('click', () => app.navigate('arpeggios', { rootPc: Number(btn.dataset.r), arpeggioId: btn.dataset.arp }));
    });

    container.querySelector('#cof-export-png')?.addEventListener('click', async () => {
      const svg = container.querySelector('#cof-svg');
      const ok = await ExportTools.exportSvgAsPng(
        svg,
        `${sanitizeFilename(`circle-of-fifths-${keyBadgeLabel}`)}.png`,
        `Circle of Fifths — Tom ${keyBadgeLabel}`
      );
      app.toast(ok ? 'Círculo das Quintas exportado em PNG!' : 'Não foi possível exportar o PNG.');
    });

    container.querySelector('#prog-pdf')?.addEventListener('click', () => {
      const diagrams = prog.chords.map((ch, idx) => {
        const sh = shapes[idx];
        return `<div style="display:inline-block;margin:8px;text-align:center;"><div><strong>${escapeHtml(ch.roman)}</strong></div>${sh ? renderVerticalChordSVG(sh, { compact: true }) : ''}</div>`;
      }).join('');
      ExportTools.exportPdfSheet(`${prog.name} — Tom de ${keyBadgeLabel}`, `Gênero: ${prog.genre} | Graus: ${prog.numerals}`, `<div class="print-section">${diagrams}</div>`);
    });
  },
};
