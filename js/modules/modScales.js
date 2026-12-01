/**
 * Module 3: Scale Builder (Construtor de Escalas)
 * Clean unmount/stopPlayback clearing activeMidi, NPS empty feedback,
 * validated share params, full interval names, clean PDF opacity & ARIA.
 */

import { Theory } from '../core/theory.js';
import { ScaleEngine } from '../core/scaleEngine.js';
import { Storage } from '../core/storage.js';
import { safePc, sanitizeFilename } from '../core/sanitize.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { RhythmEngine } from '../audio/rhythmEngine.js';
import { renderFretboard } from '../ui/fretboard.js';
import { ExportTools } from '../ui/exportTools.js';
import { icon } from '../ui/icons.js';
import { renderPlaybackControlsHTML, bindPlaybackControls } from '../ui/playbackBar.js';

const VALID_SYSTEMS = new Set(['all', 'caged', 'regions', '2nps', '3nps', '4nps']);

export const ModScales = {
  id: 'scales',
  state: {
    rootPc: 9,
    scaleId: 'pentatonic_minor',
    activeCategory: 'Pentatônicas & Blues',
    displayMode: 'notes',
    shapeSystem: 'all',
    selectedShapeIdx: 0,
    loopPlay: false,
    isPlaying: false,
    activeMidi: null,
  },

  unmount() {
    this.stopPlayback();
  },

  stopPlayback(container = null) {
    AudioEngine.stopSequence();
    this.state.isPlaying = false;
    this.state.activeMidi = null;
    if (container) {
      const svg = container.querySelector('#scale-fretboard-svg');
      if (svg) svg.querySelectorAll('.fb-cell').forEach((g) => { g.style.opacity = '1'; });
      const playBtn = container.querySelector('#sc-play');
      if (playBtn) playBtn.innerHTML = `${icon('play', 14)} Tocar Escala`;
    }
  },

  applyExternal(opts = {}) {
    if (opts.rootPc !== undefined) this.state.rootPc = safePc(opts.rootPc, 9);
    if (opts.scaleId && Theory.hasScale(opts.scaleId)) {
      this.state.scaleId = opts.scaleId;
      const sc = Theory.getScale(opts.scaleId);
      if (sc) this.state.activeCategory = sc.category;
    }
    this.state.selectedShapeIdx = 0;
  },

  getShareParams() {
    return { m: 'scales', r: this.state.rootPc, sc: this.state.scaleId, sys: this.state.shapeSystem };
  },

  applyShareParams(p) {
    if (p.r !== undefined) this.state.rootPc = safePc(p.r, 9);
    if (p.sc && Theory.hasScale(p.sc)) this.applyExternal({ scaleId: p.sc });
    if (p.sys && VALID_SYSTEMS.has(p.sys)) this.state.shapeSystem = p.sys;
  },

  getShapesForSystem(tuning) {
    const sc = Theory.getScale(this.state.scaleId);
    const sys = this.state.shapeSystem;
    if (sys === 'caged') return ScaleEngine.getCagedBoxes(this.state.rootPc, sc.intervals, tuning);
    if (sys === 'regions') return ScaleEngine.getRegionShapes(this.state.rootPc, sc.intervals, tuning);
    if (sys === '2nps') return ScaleEngine.getNpsShapes(this.state.rootPc, sc.intervals, 2, tuning);
    if (sys === '3nps') return ScaleEngine.getNpsShapes(this.state.rootPc, sc.intervals, 3, tuning);
    if (sys === '4nps') return ScaleEngine.getNpsShapes(this.state.rootPc, sc.intervals, 4, tuning);
    return [];
  },

  render(container, app) {
    const tuning = Theory.getTuning();
    const sc = Theory.getScale(this.state.scaleId);
    const scaleNotes = Theory.getScaleNotes(this.state.rootPc, this.state.scaleId);
    const useFlats = Theory.useFlatsForRoot(this.state.rootPc, sc.intervals);
    const rootName = Theory.pcToNote(this.state.rootPc, useFlats);
    const fullName = `${rootName} ${sc.name}`;

    const shapes = this.getShapesForSystem(tuning);
    if (this.state.selectedShapeIdx >= shapes.length) this.state.selectedShapeIdx = 0;
    const activeShape = this.state.shapeSystem === 'all' ? null : shapes[this.state.selectedShapeIdx] || null;
    const noNpsShapes = this.state.shapeSystem !== 'all' && shapes.length === 0;

    const shortByPc = new Map();
    scaleNotes.forEach((n) => shortByPc.set(n.pc, n));

    const allPos = ScaleEngine.getFretboardPositions(this.state.rootPc, sc.intervals, tuning, 24, useFlats).map((p) => {
      const sn = shortByPc.get(p.pc);
      return sn ? { ...p, short: sn.short, note: sn.note } : p;
    });
    const displayPos = activeShape
      ? activeShape.notes.map((p) => {
          const sn = shortByPc.get(p.pc);
          return sn ? { ...p, short: sn.short, note: sn.note } : p;
        })
      : allPos;
    const cagedOverlay = this.state.shapeSystem === 'caged' ? (activeShape ? [activeShape] : shapes) : null;

    const favId = `scale_${this.state.rootPc}_${this.state.scaleId}`;
    const isFav = Storage.isFavorite('scales', favId);
    const categories = [...new Set(Theory.getScales().map((s) => s.category))];
    if (!categories.includes(this.state.activeCategory)) this.state.activeCategory = categories[0];

    const visibleScales = Theory.getScales().filter((s) => s.category === this.state.activeCategory);

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Construtor de Escalas</h2>
          <p class="module-subtitle">Explore notas, intervalos, sistema CAGED e digitações 2, 3 e 4 notas por corda.</p>
        </div>
        <div class="action-bar">
          <button type="button" id="sc-play" class="btn btn-primary btn-play-toggle">${icon(this.state.isPlaying ? 'stop' : 'play', 14)} ${this.state.isPlaying ? 'Parar' : 'Tocar Escala'}</button>
          <button type="button" id="sc-loop" class="btn ${this.state.loopPlay ? 'btn-gold-active' : 'btn-ghost'} btn-sm" aria-pressed="${this.state.loopPlay}">${icon('repeat', 14)} Loop</button>
          <button type="button" id="sc-fav" class="btn ${isFav ? 'btn-gold-active' : 'btn-ghost'} btn-icon" aria-label="${isFav ? 'Remover escala dos favoritos' : 'Favoritar escala'}" aria-pressed="${isFav}" title="${isFav ? 'Remover dos favoritos' : 'Favoritar escala'}">${icon(isFav ? 'starFilled' : 'favorites', 15)}</button>
          <button type="button" id="sc-png" class="btn btn-ghost btn-sm">${icon('image', 14)} PNG</button>
          <button type="button" id="sc-pdf" class="btn btn-ghost btn-sm">${icon('fileText', 14)} PDF</button>
        </div>
      </div>

      <section class="card selector-card">
        <div class="selector-group" style="margin-bottom:12px;">
          <span class="field-label">Tônica</span>
          <div class="pill-grid root-pills">
            ${Theory.getAllRoots().map((r) => `
              <button type="button" class="pill-btn ${r.pc === this.state.rootPc ? 'active' : ''}" data-sc-root="${r.pc}">
                ${r.short || r.label}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="segmented-tabs" role="tablist" aria-label="Categorias de escalas">
          ${categories.map((cat) => `
            <button type="button" role="tab" aria-selected="${cat === this.state.activeCategory}" class="seg-tab ${cat === this.state.activeCategory ? 'active' : ''}" data-sc-cat="${cat}">${cat}</button>
          `).join('')}
        </div>

        <div class="pill-wrap" style="margin-top:10px;">
          ${visibleScales.map((s) => `
            <button type="button" class="pill-btn pill-sm ${s.id === this.state.scaleId ? 'active' : ''}" data-sc-id="${s.id}">${s.name}</button>
          `).join('')}
        </div>
      </section>

      <section class="card">
        <div class="chord-hero-top" style="margin-bottom:12px;">
          <div>
            <div class="chord-title-row">
              <h3 class="chord-big-name" style="font-size:24px;">${fullName}</h3>
              <span class="badge badge-info">${sc.formula}</span>
              <span class="badge badge-muted">${sc.steps}</span>
            </div>
            <p class="muted-text small">${sc.mood} · Característica: <strong>${sc.characteristic}</strong></p>
          </div>
          <div class="pill-wrap">
            ${(sc.chords || []).map((c) => `<span class="badge badge-accent">${c}</span>`).join('')}
          </div>
        </div>

        ${renderPlaybackControlsHTML({ mode: 'melodic', bpm: RhythmEngine.bpm, cadence: AudioEngine.melodicCadence, idPrefix: 'sc-pb' })}

        <div class="controls-split" style="margin-top:14px;">
          <div>
            <span class="field-label">Sistema de Shapes</span>
            <div class="pill-wrap">
              ${[
                ['all', 'Braço Inteiro'],
                ['caged', 'CAGED'],
                ['regions', 'Regiões'],
                ['2nps', '2NPS'],
                ['3nps', '3NPS'],
                ['4nps', '4NPS'],
              ].map(([id, label]) => `
                <button type="button" class="pill-btn pill-sm ${this.state.shapeSystem === id ? 'active' : ''}" data-sc-sys="${id}">${label}</button>
              `).join('')}
            </div>
          </div>
          <div>
            <span class="field-label">Rótulos</span>
            <div class="pill-wrap">
              ${[
                ['notes', 'Notas'],
                ['intervals', 'Intervalos'],
                ['degrees', 'Graus'],
                ['roots', 'Só Tônicas'],
              ].map(([id, label]) => `
                <button type="button" class="pill-btn pill-sm ${this.state.displayMode === id ? 'active' : ''}" data-sc-disp="${id}">${label}</button>
              `).join('')}
            </div>
          </div>
        </div>

        ${shapes.length ? `
          <div class="shape-pills-bar">
            ${shapes.map((sh, idx) => `
              <button type="button" class="pill-btn pill-sm ${idx === this.state.selectedShapeIdx ? 'active' : ''}" data-sc-sh="${idx}">
                ${sh.name} <small>(${sh.startFret}–${sh.endFret})</small>
              </button>
            `).join('')}
          </div>
        ` : noNpsShapes ? `
          <p class="small muted-text" style="margin-top:10px;">Nenhum shape ergonômico encontrado em <strong>${this.state.shapeSystem.toUpperCase()}</strong> para ${sc.name} (distância excede o alcance natural dos dedos). Exibindo braço inteiro como referência.</p>
        ` : ''}

        <div class="fretboard-scroll" id="scale-fretboard-mount"></div>

        <div class="scale-intervals-row" style="margin-top:14px;">
          ${scaleNotes.map((n) => `
            <div class="interval-card" style="border-top:3px solid ${n.color}">
              <span class="iv-deg">${n.short}</span>
              <strong class="iv-note">${n.note}</strong>
              <span class="iv-name">${n.name}</span>
            </div>
          `).join('')}
        </div>
      </section>
    `;

    renderFretboard(container.querySelector('#scale-fretboard-mount'), {
      id: 'scale-fretboard-svg',
      tuning,
      startFret: 0,
      endFret: 24,
      displayMode: this.state.displayMode,
      positions: displayPos.length ? displayPos : allPos,
      cagedBoxes: cagedOverlay,
      activeMidi: this.state.activeMidi,
      interactive: true,
    });

    this.bindEvents(container, app, sc, scaleNotes, fullName, activeShape);
  },

  bindEvents(container, app, sc, scaleNotes, fullName, activeShape) {
    bindPlaybackControls(container, { mode: 'melodic', idPrefix: 'sc-pb' });

    container.querySelectorAll('[data-sc-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.activeCategory = btn.dataset.scCat;
        this.render(container, app);
      });
    });

    container.querySelectorAll('[data-sc-root]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopPlayback();
        this.state.rootPc = safePc(btn.dataset.scRoot, 9);
        this.state.selectedShapeIdx = 0;
        this.render(container, app);
      });
    });

    container.querySelectorAll('[data-sc-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopPlayback();
        this.state.scaleId = btn.dataset.scId;
        this.state.selectedShapeIdx = 0;
        this.render(container, app);
      });
    });

    container.querySelectorAll('[data-sc-sys]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopPlayback();
        this.state.shapeSystem = btn.dataset.scSys;
        this.state.selectedShapeIdx = 0;
        this.render(container, app);
      });
    });

    container.querySelectorAll('[data-sc-disp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.displayMode = btn.dataset.scDisp;
        this.render(container, app);
      });
    });

    container.querySelectorAll('[data-sc-sh]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopPlayback();
        this.state.selectedShapeIdx = Number(btn.dataset.scSh);
        this.render(container, app);
      });
    });

    container.querySelector('#sc-loop')?.addEventListener('click', () => {
      this.state.loopPlay = !this.state.loopPlay;
      if (this.state.isPlaying) AudioEngine.isLooping = this.state.loopPlay;
      this.render(container, app);
    });

    container.querySelector('#sc-play')?.addEventListener('click', () => {
      if (this.state.isPlaying) {
        this.stopPlayback(container);
        this.render(container, app);
        return;
      }

      let midis;
      if (activeShape && activeShape.notes.length) {
        midis = [...new Set(activeShape.notes.map((n) => n.midi))].sort((a, b) => a - b);
      } else {
        const baseMidi = 48 + this.state.rootPc;
        midis = [...sc.intervals.map((iv) => baseMidi + iv), baseMidi + 12];
      }

      this.state.isPlaying = true;
      this.render(container, app);

      AudioEngine.playSequence(midis, {
        bpm: RhythmEngine.bpm,
        subdivision: 2,
        cadence: AudioEngine.melodicCadence,
        loop: this.state.loopPlay,
        onStep: (midi) => {
          this.state.activeMidi = midi;
          const svg = container.querySelector('#scale-fretboard-svg');
          if (svg) {
            svg.querySelectorAll('.fb-cell').forEach((g) => {
              g.style.opacity = Number(g.dataset.midi) === midi ? '1' : '0.62';
            });
          }
        },
        onEnd: () => {
          this.state.isPlaying = false;
          this.state.activeMidi = null;
          const svg = container.querySelector('#scale-fretboard-svg');
          if (svg) svg.querySelectorAll('.fb-cell').forEach((g) => { g.style.opacity = '1'; });
          const playBtn = container.querySelector('#sc-play');
          if (playBtn) playBtn.innerHTML = `${icon('play', 14)} Tocar Escala`;
        },
      });
    });

    container.querySelector('#sc-fav')?.addEventListener('click', () => {
      const added = Storage.toggleFavorite('scales', {
        id: `scale_${this.state.rootPc}_${this.state.scaleId}`,
        title: fullName,
        subtitle: sc.formula,
        rootPc: this.state.rootPc,
        scaleId: this.state.scaleId,
      });
      app.toast(added ? `${fullName} adicionada aos Favoritos!` : `${fullName} removida dos Favoritos.`);
      this.render(container, app);
    });

    container.querySelector('#sc-png')?.addEventListener('click', async () => {
      const svg = container.querySelector('#scale-fretboard-svg');
      const ok = await ExportTools.exportSvgAsPng(svg, `escala-${sanitizeFilename(fullName)}.png`, `${fullName} (${sc.formula})`);
      app.toast(ok ? 'Escala exportada em PNG!' : 'Não foi possível exportar o PNG.');
    });

    container.querySelector('#sc-pdf')?.addEventListener('click', () => {
      const mount = container.querySelector('#scale-fretboard-mount');
      let svgHtml = '';
      if (mount) {
        const clone = mount.cloneNode(true);
        clone.querySelectorAll('.fb-cell').forEach((g) => { g.style.opacity = '1'; });
        svgHtml = clone.innerHTML;
      }
      const rows = scaleNotes.map((n) => `<tr><td>${n.short}</td><td><strong>${n.note}</strong></td><td>${n.name}</td></tr>`).join('');
      ExportTools.exportPdfSheet(
        `Escala ${fullName}`,
        `Fórmula: ${sc.formula} | Passos: ${sc.steps}`,
        `<div class="print-section">${svgHtml}</div><div class="print-section"><h3>Intervalos</h3><table><thead><tr><th>Grau</th><th>Nota</th><th>Intervalo</th></tr></thead><tbody>${rows}</tbody></table></div>`
      );
    });
  },
};
