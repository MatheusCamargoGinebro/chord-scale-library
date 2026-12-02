/**
 * Module 2: Full 24-Fret Interactive Fretboard Visualizer
 * Streamlined controls, crisp SVG icons, inline playback controls for selected notes,
 * Zoom/Movable Window, Heatmap, CAGED overlay, and Reverse Chord & Scale Finder.
 */

import { Theory } from '../core/theory.js';
import { ChordEngine } from '../core/chordEngine.js';
import { ScaleEngine } from '../core/scaleEngine.js';
import { Storage } from '../core/storage.js';
import { safePc, sanitizeFilename } from '../core/sanitize.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { RhythmEngine } from '../audio/rhythmEngine.js';
import { renderFretboard } from '../ui/fretboard.js';
import { ExportTools } from '../ui/exportTools.js';
import { icon } from '../ui/icons.js';
import { DialogModal } from '../ui/dialogModal.js';
import { renderPlaybackControlsHTML, bindPlaybackControls, highlightStrumStep } from '../ui/playbackBar.js';

const VALID_MODES = new Set(['scales', 'chords', 'arpeggios', 'notes', 'intervals', 'reverse']);
const VALID_DISPLAY_MODES = new Set(['notes', 'intervals', 'degrees', 'roots', 'selected']);
const VALID_ZOOM_MODES = new Set(['full', 'region', 'window']);

export const ModFretboard = {
  id: 'fretboard',
  _lastContainer: null,
  state: {
    mode: 'scales',
    displayMode: 'notes',
    rootPc: 0,
    scaleId: 'pentatonic_minor',
    chordTypeId: 'maj7',
    arpeggioId: 'maj7',
    zoomMode: 'full',
    regionPreset: '0-12',
    windowStart: 0,
    windowSpan: 12,
    showHeatmap: false,
    showCaged: false,
    selectedNotes: [],
    selectedTuningId: null,
    isPlayingSelected: false,
  },

  applyExternal(opts = {}) {
    this.stopPlayback(this._lastContainer);
    if (opts.mode && VALID_MODES.has(opts.mode)) {
      this.state.mode = opts.mode;
      if (opts.mode !== 'reverse' && this.state.displayMode === 'selected') {
        this.state.displayMode = 'notes';
      }
    }
    if (opts.rootPc !== undefined) this.state.rootPc = safePc(opts.rootPc, this.state.rootPc);
    if (opts.chordTypeId && Theory.hasChordType(opts.chordTypeId)) this.state.chordTypeId = opts.chordTypeId;
    if (opts.scaleId && Theory.hasScale(opts.scaleId)) this.state.scaleId = opts.scaleId;
    if (opts.arpeggioId && Theory.hasArpeggio(opts.arpeggioId)) this.state.arpeggioId = opts.arpeggioId;
  },

  getShareParams() {
    return {
      m: 'fretboard',
      fm: this.state.mode,
      r: this.state.rootPc,
      sc: this.state.scaleId,
      ct: this.state.chordTypeId,
      ar: this.state.arpeggioId,
      dm: this.state.displayMode,
      zm: this.state.zoomMode,
    };
  },

  applyShareParams(p) {
    if (p.fm && VALID_MODES.has(p.fm)) this.state.mode = p.fm;
    if (p.r !== undefined) this.state.rootPc = safePc(p.r, this.state.rootPc);
    if (p.sc && Theory.hasScale(p.sc)) this.state.scaleId = p.sc;
    if (p.ct && Theory.hasChordType(p.ct)) this.state.chordTypeId = p.ct;
    if (p.ar && Theory.hasArpeggio(p.ar)) this.state.arpeggioId = p.ar;
    if (p.dm && VALID_DISPLAY_MODES.has(p.dm)) this.state.displayMode = p.dm;
    if (p.zm && VALID_ZOOM_MODES.has(p.zm)) this.state.zoomMode = p.zm;
  },

  stopPlayback(container) {
    AudioEngine.stopSequence();
    this.state.isPlayingSelected = false;
    const target = container || this._lastContainer;
    if (target) {
      highlightStrumStep(target, 'fb-pb', -1);
      const btn = target.querySelector('#fb-play-sel');
      if (btn) btn.innerHTML = `${icon('play', 12)} Tocar Selecionadas (${this.state.selectedNotes.length})`;
    }
  },

  unmount() {
    this.stopPlayback(this._lastContainer);
    this._lastContainer = null;
  },

  syncSelectedNotesToTuning(tuning) {
    if (!this.state.selectedTuningId) {
      this.state.selectedTuningId = tuning.id;
      return;
    }
    if (this.state.selectedTuningId === tuning.id) return;
    this.state.selectedTuningId = tuning.id;
    const useFlats = Theory.useFlatsForRoot(this.state.rootPc);
    this.state.selectedNotes = this.state.selectedNotes
      .filter((n) => n.stringIdx >= 0 && n.stringIdx < tuning.strings)
      .map((n) => {
        const midi = Theory.getFretMidi(n.stringIdx, n.fret, tuning);
        const pc = Theory.getFretPc(n.stringIdx, n.fret, tuning);
        return {
          ...n,
          midi,
          pc,
          note: Theory.pcToNote(pc, useFlats),
        };
      });
  },

  getFretRange() {
    if (this.state.zoomMode === 'full') return { startFret: 0, endFret: 24 };
    if (this.state.zoomMode === 'region') {
      const [a, b] = this.state.regionPreset.split('-').map(Number);
      return { startFret: a, endFret: b };
    }
    const start = Math.max(0, Math.min(19, this.state.windowStart));
    const end = Math.min(24, start + this.state.windowSpan);
    return { startFret: start, endFret: end };
  },

  buildPositions(tuning) {
    const s = this.state;
    if (s.mode === 'reverse') {
      return s.selectedNotes.map((n) => ({
        ...n,
        short: Theory.getIntervalInfo(Theory.mod12(n.pc - (s.selectedNotes[0]?.pc ?? 0))).short,
        degree: Theory.getIntervalInfo(Theory.mod12(n.pc - (s.selectedNotes[0]?.pc ?? 0))).degree,
        color: '#f59e0b',
        isRoot: s.selectedNotes[0] && n.pc === s.selectedNotes[0].pc,
      }));
    }
    if (s.mode === 'notes' || s.mode === 'intervals') {
      return ScaleEngine.getFretboardPositions(s.rootPc, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], tuning, 24);
    }
    if (s.mode === 'scales') {
      return ScaleEngine.getFretboardPositions(s.rootPc, Theory.getScale(s.scaleId).intervals, tuning, 24);
    }
    if (s.mode === 'chords') {
      return ScaleEngine.getFretboardPositions(s.rootPc, Theory.getChordType(s.chordTypeId).intervals, tuning, 24);
    }
    if (s.mode === 'arpeggios') {
      return ScaleEngine.getFretboardPositions(s.rootPc, Theory.getArpeggio(s.arpeggioId).intervals, tuning, 24);
    }
    return [];
  },

  mountBoardSVG(container, app, tuning, positions, cagedBoxes) {
    const mount = container.querySelector('#main-fretboard-mount');
    if (!mount) return;
    const { startFret, endFret } = this.getFretRange();
    renderFretboard(mount, {
      id: 'mod-fretboard-svg',
      tuning,
      startFret,
      endFret,
      displayMode: this.state.displayMode,
      positions,
      selectedNotes: this.state.selectedNotes,
      cagedBoxes,
      heatmap: this.state.showHeatmap ? Storage.getHeatmap() : null,
      interactive: true,
      onFretClick: (noteObj) => {
        const prevScrollLeft = mount.scrollLeft;
        const idx = this.state.selectedNotes.findIndex(
          (n) => n.stringIdx === noteObj.stringIdx && n.fret === noteObj.fret
        );
        if (idx >= 0) {
          this.state.selectedNotes.splice(idx, 1);
        } else {
          if (this.state.mode === 'reverse') {
            this.state.selectedNotes = this.state.selectedNotes.filter((n) => n.stringIdx !== noteObj.stringIdx);
          }
          this.state.selectedNotes.push(noteObj);
        }
        this.render(container, app);
        const newMount = container.querySelector('#main-fretboard-mount');
        if (newMount) newMount.scrollLeft = prevScrollLeft;
      },
    });
  },

  render(container, app) {
    this._lastContainer = container;
    const tuning = Theory.getTuning();
    this.syncSelectedNotesToTuning(tuning);

    const { startFret, endFret } = this.getFretRange();
    const effectiveSpan = Math.max(1, endFret - startFret + (startFret === 0 ? 0 : 1));
    const positions = this.buildPositions(tuning);
    const cagedSupported = this.state.mode === 'scales' || this.state.mode === 'arpeggios';

    let cagedBoxes = null;
    if (this.state.showCaged && cagedSupported) {
      const ivs = this.state.mode === 'scales'
        ? Theory.getScale(this.state.scaleId).intervals
        : Theory.getArpeggio(this.state.arpeggioId).intervals;
      cagedBoxes = ScaleEngine.getCagedBoxes(this.state.rootPc, ivs, tuning);
    }

    const uniquePcs = new Set(this.state.selectedNotes.map((n) => n.pc)).size;
    const chordMatches = uniquePcs >= 2 ? ChordEngine.identifyChord(this.state.selectedNotes) : [];
    const scaleMatches = uniquePcs >= 3 ? ScaleEngine.identifyScale(this.state.selectedNotes) : [];

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Visualizador do Braço (24 Casas)</h2>
          <p class="module-subtitle">Cada casa é delimitada por trastes individuais. Clique nas notas para ouvir ou identificar acordes e escalas.</p>
        </div>
        <div class="action-bar">
          <button type="button" id="fb-toggle-heatmap" class="btn ${this.state.showHeatmap ? 'btn-gold-active' : 'btn-ghost'} btn-sm" aria-pressed="${this.state.showHeatmap}">${icon('flame', 14)} Heatmap</button>
          <button type="button" id="fb-toggle-caged" class="btn ${this.state.showCaged && cagedSupported ? 'btn-accent-active' : 'btn-ghost'} btn-sm" aria-pressed="${this.state.showCaged && cagedSupported}" ${cagedSupported ? '' : 'disabled title="Disponível nos modos Escalas e Arpejos"'}>${icon('layers', 14)} CAGED</button>
          <button type="button" id="fb-export-png" class="btn btn-ghost btn-sm">${icon('image', 14)} PNG</button>
        </div>
      </div>

      <!-- Compact Control Bar -->
      <section class="card">
        <div class="segmented-tabs" role="tablist" aria-label="Modo do braço" style="margin-bottom:12px;">
          ${[
            ['scales', 'Escalas'],
            ['chords', 'Acordes'],
            ['arpeggios', 'Arpejos'],
            ['notes', 'Todas Notas'],
            ['intervals', 'Intervalos'],
            ['reverse', 'Identificador Reverso'],
          ].map(([id, label]) => `
            <button type="button" class="seg-tab ${this.state.mode === id ? 'active' : ''}" role="tab" aria-selected="${this.state.mode === id}" data-fb-mode="${id}">${label}</button>
          `).join('')}
        </div>

        <div class="sub-controls-row" style="margin-top:0;padding-top:0;border-top:none;">
          ${this.state.mode !== 'reverse' ? `
            <div class="inline-control">
              <label class="field-label" for="fb-root">Tônica</label>
              <select id="fb-root" class="select-control select-sm">
                ${Theory.getAllRoots().map((r) => `<option value="${r.pc}" ${r.pc === this.state.rootPc ? 'selected' : ''}>${r.label}</option>`).join('')}
              </select>
            </div>
          ` : ''}

          ${this.state.mode === 'scales' ? `
            <div class="inline-control">
              <label class="field-label" for="fb-scale">Escala</label>
              <select id="fb-scale" class="select-control select-sm">
                ${Theory.getScales().map((sc) => `<option value="${sc.id}" ${sc.id === this.state.scaleId ? 'selected' : ''}>${sc.name}</option>`).join('')}
              </select>
            </div>
          ` : ''}

          ${this.state.mode === 'chords' ? `
            <div class="inline-control">
              <label class="field-label" for="fb-chord">Acorde</label>
              <select id="fb-chord" class="select-control select-sm">
                ${Theory.getChordTypes().map((c) => `<option value="${c.id}" ${c.id === this.state.chordTypeId ? 'selected' : ''}>${c.name}</option>`).join('')}
              </select>
            </div>
          ` : ''}

          ${this.state.mode === 'arpeggios' ? `
            <div class="inline-control">
              <label class="field-label" for="fb-arp">Arpejo</label>
              <select id="fb-arp" class="select-control select-sm">
                ${Theory.getArpeggios().map((a) => `<option value="${a.id}" ${a.id === this.state.arpeggioId ? 'selected' : ''}>${a.name}</option>`).join('')}
              </select>
            </div>
          ` : ''}

          <div class="inline-control">
            <label class="field-label" for="fb-disp-sel">Exibir</label>
            <select id="fb-disp-sel" class="select-control select-sm">
              <option value="notes" ${this.state.displayMode === 'notes' ? 'selected' : ''}>Notas</option>
              <option value="intervals" ${this.state.displayMode === 'intervals' ? 'selected' : ''}>Intervalos</option>
              <option value="degrees" ${this.state.displayMode === 'degrees' ? 'selected' : ''}>Graus</option>
              <option value="roots" ${this.state.displayMode === 'roots' ? 'selected' : ''}>Somente Tônicas</option>
              <option value="selected" ${this.state.displayMode === 'selected' ? 'selected' : ''}>Apenas Selecionadas</option>
            </select>
          </div>

          <div class="inline-control">
            <span class="field-label">Zoom</span>
            <div class="pill-wrap">
              <button type="button" class="pill-btn pill-xs ${this.state.zoomMode === 'full' ? 'active' : ''}" data-zoom="full">0–24</button>
              <button type="button" class="pill-btn pill-xs ${this.state.zoomMode === 'region' ? 'active' : ''}" data-zoom="region">Região</button>
              <button type="button" class="pill-btn pill-xs ${this.state.zoomMode === 'window' ? 'active' : ''}" data-zoom="window">Janela</button>
            </div>
          </div>

          ${this.state.zoomMode === 'region' ? `
            <div class="inline-control">
              <span class="field-label">Casas</span>
              <div class="pill-wrap">
                ${['0-5', '0-12', '5-12', '9-16', '12-24'].map((rg) => `
                  <button type="button" class="pill-btn pill-xs ${this.state.regionPreset === rg ? 'active' : ''}" data-reg="${rg}">${rg}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${this.state.zoomMode === 'window' ? `
            <div class="inline-control slider-pair">
              <label class="field-label" for="fb-win-start">Início: <strong id="fb-win-start-val">Casa ${startFret}</strong></label>
              <input type="range" id="fb-win-start" min="0" max="19" value="${this.state.windowStart}">
            </div>
            <div class="inline-control slider-pair">
              <label class="field-label" for="fb-win-span">Janela: <strong id="fb-win-span-val">${startFret}–${endFret} (${effectiveSpan} casas)</strong></label>
              <input type="range" id="fb-win-span" min="5" max="16" value="${this.state.windowSpan}">
            </div>
          ` : ''}
        </div>
      </section>

      <!-- Main Fretboard Card -->
      <section class="card fretboard-card">
        <div class="fretboard-scroll" id="main-fretboard-mount"></div>
        <div class="fretboard-legend">
          <div class="legend-items">
            <span class="legend-dot"><i style="background:#f59e0b"></i> Tônica</span>
            <span class="legend-dot"><i style="background:#22c55e"></i> 3ª Maior</span>
            <span class="legend-dot"><i style="background:#38bdf8"></i> 3ª Menor</span>
            <span class="legend-dot"><i style="background:#3b82f6"></i> 5ª Justa</span>
            <span class="legend-dot"><i style="background:#eab308"></i> Sétima</span>
          </div>
          <div class="action-bar">
            ${this.state.showHeatmap ? `<button type="button" id="fb-reset-heat" class="btn btn-ghost btn-xs">${icon('rotateCcw', 12)} Resetar Heatmap</button>` : ''}
            <button type="button" id="fb-play-sel" class="btn btn-secondary btn-xs" ${!this.state.selectedNotes.length ? 'disabled' : ''}>${icon(this.state.isPlayingSelected ? 'stop' : 'play', 12)} ${this.state.isPlayingSelected ? 'Parar' : `Tocar Selecionadas (${this.state.selectedNotes.length})`}</button>
            <button type="button" id="fb-clear-sel" class="btn btn-ghost btn-xs" ${!this.state.selectedNotes.length ? 'disabled' : ''}>${icon('close', 12)} Limpar</button>
          </div>
        </div>
        ${this.state.selectedNotes.length ? `<div style="margin-top:12px;">${renderPlaybackControlsHTML({ mode: 'chord', bpm: RhythmEngine.bpm, cadence: AudioEngine.chordCadence, idPrefix: 'fb-pb' })}</div>` : ''}
      </section>

      <!-- Reverse Chord & Scale Finder -->
      <section class="card reverse-finder-card">
        <div class="card-header-row">
          <div>
            <h3 class="section-title icon-label">${icon('search', 16)} Identificador Reverso de Acordes &amp; Escalas</h3>
            <p class="muted-text small">Clique em notas diretamente no braço acima para descobrir qual acorde ou escala você formou.</p>
          </div>
          <div class="pill-wrap">
            ${this.state.selectedNotes.length
              ? this.state.selectedNotes.map((n, i) => `
                  <button type="button" class="note-pill selected-note-chip" data-rm-sel="${i}" title="Clique para remover" aria-label="Remover nota ${n.note} corda ${tuning.strings - n.stringIdx} casa ${n.fret}">
                    ${n.note} <small>C${tuning.strings - n.stringIdx}:f${n.fret}</small> ${icon('close', 11)}
                  </button>
                `).join('')
              : '<span class="muted-text small">Clique nas casas do braço para começar</span>'}
          </div>
        </div>

        ${this.state.selectedNotes.length ? `
          <div class="reverse-grid">
            <div class="subcard">
              <h4 class="subcard-title">Acordes Identificados</h4>
              ${chordMatches.length ? `
                <div class="match-list">
                  ${chordMatches.map((m) => `
                    <div class="match-row">
                      <div>
                        <strong class="match-symbol">${m.symbol}</strong>
                        <span class="muted-text small">${m.chordType.name}</span>
                      </div>
                      <div class="match-right">
                        <span class="badge badge-success">${m.confidence}%</span>
                        <button type="button" class="btn btn-ghost btn-xs rev-open-chord" data-r="${m.rootPc}" data-ct="${m.chordTypeId}">Abrir ${icon('arrowRight', 12)}</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : `<p class="muted-text small">${uniquePcs < 2 ? 'Marque pelo menos 2 notas diferentes para identificar acordes.' : 'Nenhum acorde conhecido encontrado para esta combinação de notas.'}</p>`}
            </div>

            <div class="subcard">
              <h4 class="subcard-title">Escalas Identificadas</h4>
              ${scaleMatches.length ? `
                <div class="match-list">
                  ${scaleMatches.map((m) => `
                    <div class="match-row">
                      <div>
                        <strong class="match-symbol">${m.fullName}</strong>
                        <span class="muted-text small">${m.category}</span>
                      </div>
                      <div class="match-right">
                        <span class="badge badge-info">${m.matchPercent}%</span>
                        <button type="button" class="btn btn-ghost btn-xs rev-open-scale" data-r="${m.rootPc}" data-sc="${m.scaleId}">Abrir ${icon('arrowRight', 12)}</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : `<p class="muted-text small">${uniquePcs < 3 ? 'Marque pelo menos 3 notas diferentes para identificar escalas.' : 'Nenhuma escala conhecida contém todas estas notas.'}</p>`}
            </div>
          </div>
        ` : ''}
      </section>
    `;

    this.mountBoardSVG(container, app, tuning, positions, cagedBoxes);
    this.bindEvents(container, app, tuning, positions, cagedBoxes);
  },

  bindEvents(container, app, tuning, positions, cagedBoxes) {
    bindPlaybackControls(container, { mode: 'chord', idPrefix: 'fb-pb' });

    container.querySelectorAll('[data-fb-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.fbMode;
        const prevMode = this.state.mode;
        this.state.mode = nextMode;
        if (nextMode === 'intervals') this.state.displayMode = 'intervals';
        else if (nextMode === 'notes') this.state.displayMode = 'notes';
        else if (nextMode === 'reverse') this.state.displayMode = 'selected';
        else if (prevMode === 'reverse' || this.state.displayMode === 'selected') {
          this.state.displayMode = 'notes';
        }
        this.render(container, app);
      });
    });

    container.querySelector('#fb-disp-sel')?.addEventListener('change', (e) => {
      this.state.displayMode = e.target.value;
      this.render(container, app);
    });

    container.querySelectorAll('[data-zoom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.zoomMode = btn.dataset.zoom;
        this.render(container, app);
      });
    });

    container.querySelectorAll('[data-reg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.regionPreset = btn.dataset.reg;
        this.render(container, app);
      });
    });

    container.querySelector('#fb-root')?.addEventListener('change', (e) => {
      this.state.rootPc = Number(e.target.value);
      this.render(container, app);
    });
    container.querySelector('#fb-scale')?.addEventListener('change', (e) => {
      this.state.scaleId = e.target.value;
      this.render(container, app);
    });
    container.querySelector('#fb-chord')?.addEventListener('change', (e) => {
      this.state.chordTypeId = e.target.value;
      this.render(container, app);
    });
    container.querySelector('#fb-arp')?.addEventListener('change', (e) => {
      this.state.arpeggioId = e.target.value;
      this.render(container, app);
    });

    const updateWindowInPlace = () => {
      const { startFret, endFret } = this.getFretRange();
      const effSpan = Math.max(1, endFret - startFret + (startFret === 0 ? 0 : 1));
      const startVal = container.querySelector('#fb-win-start-val');
      const spanVal = container.querySelector('#fb-win-span-val');
      if (startVal) startVal.textContent = `Casa ${startFret}`;
      if (spanVal) spanVal.textContent = `${startFret}–${endFret} (${effSpan} casas)`;
      this.mountBoardSVG(container, app, tuning, positions, cagedBoxes);
    };

    container.querySelector('#fb-win-start')?.addEventListener('input', (e) => {
      this.state.windowStart = Number(e.target.value);
      updateWindowInPlace();
    });
    container.querySelector('#fb-win-span')?.addEventListener('input', (e) => {
      this.state.windowSpan = Number(e.target.value);
      updateWindowInPlace();
    });

    container.querySelector('#fb-toggle-heatmap')?.addEventListener('click', () => {
      this.state.showHeatmap = !this.state.showHeatmap;
      this.render(container, app);
    });
    container.querySelector('#fb-reset-heat')?.addEventListener('click', async () => {
      const ok = await DialogModal.confirm({
        title: 'Resetar Heatmap do braço?',
        message: 'O mapa de calor voltará ao padrão inicial e o histórico de casas clicadas será zerado.',
        confirmLabel: 'Resetar Heatmap',
        cancelLabel: 'Cancelar',
        danger: true,
      });
      if (!ok) return;
      Storage.resetHeatmap();
      app.toast('Heatmap resetado.');
      this.render(container, app);
    });

    container.querySelector('#fb-toggle-caged')?.addEventListener('click', () => {
      this.state.showCaged = !this.state.showCaged;
      this.render(container, app);
    });

    container.querySelector('#fb-play-sel')?.addEventListener('click', () => {
      if (this.state.isPlayingSelected) {
        this.stopPlayback(container);
        return;
      }
      const midis = this.state.selectedNotes.slice().sort((a, b) => a.midi - b.midi).map((n) => n.midi);
      if (!midis.length) return;
      this.state.isPlayingSelected = true;
      const playBtn = container.querySelector('#fb-play-sel');
      if (playBtn) playBtn.innerHTML = `${icon('stop', 12)} Parar`;
      AudioEngine.playChordWithCadence(midis, {
        bpm: RhythmEngine.bpm,
        cadence: AudioEngine.chordCadence,
        loop: false,
        onBeatStep: (stepIdx) => highlightStrumStep(container, 'fb-pb', stepIdx),
        onEnd: () => {
          this.state.isPlayingSelected = false;
          highlightStrumStep(container, 'fb-pb', -1);
          const btn = container.querySelector('#fb-play-sel');
          if (btn) btn.innerHTML = `${icon('play', 12)} Tocar Selecionadas (${this.state.selectedNotes.length})`;
        },
      });
    });

    container.querySelector('#fb-clear-sel')?.addEventListener('click', () => {
      this.stopPlayback(container);
      this.state.selectedNotes = [];
      this.render(container, app);
    });

    container.querySelectorAll('[data-rm-sel]').forEach((el) => {
      el.addEventListener('click', () => {
        this.stopPlayback(container);
        this.state.selectedNotes.splice(Number(el.dataset.rmSel), 1);
        this.render(container, app);
      });
    });

    container.querySelectorAll('.rev-open-chord').forEach((btn) => {
      btn.addEventListener('click', () => app.navigate('chords', { rootPc: Number(btn.dataset.r), chordTypeId: btn.dataset.ct }));
    });
    container.querySelectorAll('.rev-open-scale').forEach((btn) => {
      btn.addEventListener('click', () => app.navigate('scales', { rootPc: Number(btn.dataset.r), scaleId: btn.dataset.sc }));
    });

    container.querySelector('#fb-export-png')?.addEventListener('click', async () => {
      const svg = container.querySelector('#mod-fretboard-svg');
      const ok = await ExportTools.exportSvgAsPng(
        svg,
        `${sanitizeFilename(`fretboard-${Theory.getTuning().id}`)}.png`,
        `Braço 24 Casas (${Theory.getTuning().name})`
      );
      app.toast(ok ? 'Braço exportado em PNG!' : 'Não foi possível exportar o PNG.');
    });
  },
};
