/**
 * Module 6: Musical Comparator (Comparador)
 * Fixes root highlight on exclusive A/B roots, per-set enharmonic spelling,
 * non-clustered ascending chord playback, matched chord/melodic cadence bar, Stop control & theme contrast.
 */

import { Theory } from '../core/theory.js';
import { ChordEngine } from '../core/chordEngine.js';
import { ScaleEngine } from '../core/scaleEngine.js';
import { safePc } from '../core/sanitize.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { RhythmEngine } from '../audio/rhythmEngine.js';
import { renderFretboard } from '../ui/fretboard.js';
import { icon } from '../ui/icons.js';
import { renderPlaybackControlsHTML, bindPlaybackControls } from '../ui/playbackBar.js';

export const ModComparator = {
  id: 'comparator',
  state: {
    mode: 'scale_scale',
    rootA: 9,
    idA: 'dorian',
    rootB: 9,
    idB: 'pentatonic_minor',
    displayMode: 'notes',
    isPlaying: false,
  },

  unmount() {
    this.stopPlayback();
  },

  stopPlayback(container = null) {
    AudioEngine.stopSequence();
    this.state.isPlaying = false;
    if (container) {
      const stopBtn = container.querySelector('#comp-stop-btn');
      if (stopBtn) stopBtn.hidden = true;
    }
  },

  getShareParams() {
    return { m: 'comparator', cm: this.state.mode, rA: this.state.rootA, iA: this.state.idA, rB: this.state.rootB, iB: this.state.idB };
  },

  applyShareParams(p) {
    if (['scale_scale', 'scale_arp', 'chord_scale'].includes(p.cm)) {
      this.state.mode = p.cm;
    }
    if (p.rA !== undefined) this.state.rootA = safePc(p.rA, 9);
    if (p.rB !== undefined) this.state.rootB = safePc(p.rB, 9);

    if (this.state.mode === 'chord_scale') {
      this.state.idA = p.iA && Theory.hasChordType(p.iA) ? p.iA : 'm7';
    } else {
      this.state.idA = p.iA && Theory.hasScale(p.iA) ? p.iA : 'dorian';
    }

    if (this.state.mode === 'scale_arp') {
      this.state.idB = p.iB && Theory.hasArpeggio(p.iB) ? p.iB : '7';
    } else {
      this.state.idB = p.iB && Theory.hasScale(p.iB) ? p.iB : 'pentatonic_minor';
    }
  },

  getSetA() {
    if (this.state.mode === 'chord_scale') {
      const ct = Theory.getChordType(this.state.idA);
      const useFlats = Theory.useFlatsForRoot(this.state.rootA, ct);
      const rName = Theory.pcToNote(this.state.rootA, useFlats);
      return { label: `Acorde ${rName}${ct.symbol}`, rootPc: this.state.rootA, intervals: ct.intervals, formula: ct.formula, useFlats, chordTypeId: ct.id };
    }
    const sc = Theory.getScale(this.state.idA);
    const useFlats = Theory.useFlatsForRoot(this.state.rootA, sc.intervals);
    const rName = Theory.pcToNote(this.state.rootA, useFlats);
    return { label: `Escala ${rName} ${sc.name}`, rootPc: this.state.rootA, intervals: sc.intervals, formula: sc.formula, useFlats };
  },

  getSetB() {
    if (this.state.mode === 'scale_arp') {
      const arp = Theory.getArpeggio(this.state.idB);
      const useFlats = Theory.useFlatsForRoot(this.state.rootB, arp.intervals);
      const rName = Theory.pcToNote(this.state.rootB, useFlats);
      return { label: `Arpejo ${rName}${arp.symbol}`, rootPc: this.state.rootB, intervals: arp.intervals, formula: arp.formula, useFlats };
    }
    const sc = Theory.getScale(this.state.idB);
    const useFlats = Theory.useFlatsForRoot(this.state.rootB, sc.intervals);
    const rName = Theory.pcToNote(this.state.rootB, useFlats);
    return { label: `Escala ${rName} ${sc.name}`, rootPc: this.state.rootB, intervals: sc.intervals, formula: sc.formula, useFlats };
  },

  buildAscendingChordMidis(rootPc, intervals) {
    const base = 48 + rootPc;
    const out = [];
    let lastMidi = base - 1;
    for (const iv of intervals) {
      let m = base + Theory.mod12(iv);
      // Place upper extensions (9th, 11th, 13th, b9, #9) in the upper octave instead of clashing in bass
      while (m <= lastMidi) m += 12;
      out.push(m);
      lastMidi = m;
    }
    return out;
  },

  render(container, app) {
    const tuning = Theory.getTuning();
    const setA = this.getSetA();
    const setB = this.getSetB();
    const comp = ScaleEngine.compareSets(setA, setB);

    const sharedPcs = new Set(comp.shared.map((x) => x.pc));
    const onlyAPcs = new Set(comp.onlyA.map((x) => x.pc));
    const onlyBPcs = new Set(comp.onlyB.map((x) => x.pc));
    const diffRoots = setA.rootPc !== setB.rootPc;

    const positions = [];
    for (let s = 0; s < tuning.strings; s++) {
      for (let f = 0; f <= 24; f++) {
        const midi = Theory.getFretMidi(s, f, tuning);
        const pc = Theory.mod12(midi);
        let customColor = null;
        let isRoot = false;
        let short = '';
        let note = '';
        if (sharedPcs.has(pc)) {
          customColor = '#10b981';
          isRoot = pc === setA.rootPc || pc === setB.rootPc;
          short = Theory.getIntervalInfo(Theory.mod12(pc - setA.rootPc)).short;
          note = Theory.pcToNote(pc, setA.useFlats);
        } else if (onlyAPcs.has(pc)) {
          customColor = '#f59e0b';
          isRoot = pc === setA.rootPc;
          short = Theory.getIntervalInfo(Theory.mod12(pc - setA.rootPc)).short;
          note = Theory.pcToNote(pc, setA.useFlats);
        } else if (onlyBPcs.has(pc)) {
          customColor = '#38bdf8';
          isRoot = pc === setB.rootPc;
          short = Theory.getIntervalInfo(Theory.mod12(pc - setB.rootPc)).short;
          note = Theory.pcToNote(pc, setB.useFlats);
        }
        if (customColor) {
          positions.push({ stringIdx: s, fret: f, midi, pc, note, short, degree: short, customColor, isRoot });
        }
      }
    }

    const pbMode = this.state.mode === 'chord_scale' ? 'chord' : 'melodic';

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Comparador Musical</h2>
          <p class="module-subtitle">Sobrepõe escalas, arpejos e acordes para visualizar notas em comum e intervalos exclusivos.</p>
        </div>
        <div class="action-bar">
          <button type="button" id="comp-stop-btn" class="btn btn-secondary btn-sm" ${this.state.isPlaying ? '' : 'hidden'}>${icon('stop', 13)} Parar Áudio</button>
          <div class="segmented-tabs compact" role="tablist" aria-label="Modo de comparação">
            <button type="button" role="tab" aria-selected="${this.state.mode === 'scale_scale'}" class="seg-tab ${this.state.mode === 'scale_scale' ? 'active' : ''}" data-cm="scale_scale">Escala vs Escala</button>
            <button type="button" role="tab" aria-selected="${this.state.mode === 'scale_arp'}" class="seg-tab ${this.state.mode === 'scale_arp' ? 'active' : ''}" data-cm="scale_arp">Escala vs Arpejo</button>
            <button type="button" role="tab" aria-selected="${this.state.mode === 'chord_scale'}" class="seg-tab ${this.state.mode === 'chord_scale' ? 'active' : ''}" data-cm="chord_scale">Acorde vs Escala</button>
          </div>
        </div>
      </div>

      <section class="card">
        <div class="compare-selectors">
          <div class="subcard comp-box-a">
            <div class="comp-tag text-gold">ELEMENTO A (${this.state.mode === 'chord_scale' ? 'Acorde' : 'Escala'})</div>
            <div class="inline-pair">
              <select id="comp-root-a" class="select-control select-sm" aria-label="Tônica do Elemento A">
                ${Theory.getAllRoots().map((r) => `<option value="${r.pc}" ${r.pc === this.state.rootA ? 'selected' : ''}>${r.label}</option>`).join('')}
              </select>
              <select id="comp-id-a" class="select-control select-sm" aria-label="Tipo do Elemento A">
                ${(this.state.mode === 'chord_scale' ? Theory.getChordTypes() : Theory.getScales()).map((item) => `
                  <option value="${item.id}" ${item.id === this.state.idA ? 'selected' : ''}>${item.name}</option>
                `).join('')}
              </select>
            </div>
            <div class="comp-meta">
              <code>${setA.formula}</code>
              <button type="button" id="comp-play-a" class="btn btn-ghost btn-xs">${icon('play', 12)} Ouvir A</button>
            </div>
          </div>

          <div class="comp-vs-badge">
            <div class="compat-ring">
              <strong>${comp.compatibility}%</strong>
              <span>Overlap</span>
            </div>
          </div>

          <div class="subcard comp-box-b">
            <div class="comp-tag text-blue">ELEMENTO B (${this.state.mode === 'scale_arp' ? 'Arpejo' : 'Escala'})</div>
            <div class="inline-pair">
              <select id="comp-root-b" class="select-control select-sm" aria-label="Tônica do Elemento B">
                ${Theory.getAllRoots().map((r) => `<option value="${r.pc}" ${r.pc === this.state.rootB ? 'selected' : ''}>${r.label}</option>`).join('')}
              </select>
              <select id="comp-id-b" class="select-control select-sm" aria-label="Tipo do Elemento B">
                ${(this.state.mode === 'scale_arp' ? Theory.getArpeggios() : Theory.getScales()).map((item) => `
                  <option value="${item.id}" ${item.id === this.state.idB ? 'selected' : ''}>${item.name}</option>
                `).join('')}
              </select>
            </div>
            <div class="comp-meta">
              <code>${setB.formula}</code>
              <button type="button" id="comp-play-b" class="btn btn-ghost btn-xs">${icon('play', 12)} Ouvir B</button>
            </div>
          </div>
        </div>

        <div style="margin-top:12px;">
          ${renderPlaybackControlsHTML({
            mode: pbMode,
            bpm: RhythmEngine.bpm,
            cadence: pbMode === 'chord' ? AudioEngine.chordCadence : AudioEngine.melodicCadence,
            idPrefix: 'cmp-pb',
          })}
        </div>
      </section>

      <section class="card">
        <div class="compare-results-grid">
          <div class="subcard">
            <h4 class="subcard-title icon-label text-green">${icon('check', 14)} Notas Iguais (${comp.shared.length})</h4>
            <div class="pill-wrap">
              ${comp.shared.length
                ? comp.shared.map((n) => `<span class="note-pill note-pill-green">${n.note} <small>${n.intervalA}/${n.intervalB}</small></span>`).join('')
                : '<span class="muted-text small">Nenhuma nota em comum</span>'}
            </div>
          </div>

          <div class="subcard">
            <h4 class="subcard-title text-gold">Exclusivas de A (${comp.onlyA.length})</h4>
            <div class="pill-wrap">
              ${comp.onlyA.length
                ? comp.onlyA.map((n) => `<span class="note-pill note-pill-gold">${n.note} <small>${n.intervalA}</small></span>`).join('')
                : '<span class="muted-text small">Todas as notas de A estão em B</span>'}
            </div>
          </div>

          <div class="subcard">
            <h4 class="subcard-title text-blue">Exclusivas de B (${comp.onlyB.length})</h4>
            <div class="pill-wrap">
              ${comp.onlyB.length
                ? comp.onlyB.map((n) => `<span class="note-pill note-pill-blue">${n.note} <small>${n.intervalB}</small></span>`).join('')
                : '<span class="muted-text small">B está 100% contido em A</span>'}
            </div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header-row">
          <div>
            <h3 class="section-title">${setA.label} × ${setB.label}</h3>
            <div class="legend-items" style="margin-top:6px;">
              <span class="legend-dot"><i style="background:#10b981"></i> Em comum (${comp.shared.length})</span>
              <span class="legend-dot"><i style="background:#f59e0b"></i> Exclusivas de A (${comp.onlyA.length})</span>
              <span class="legend-dot"><i style="background:#38bdf8"></i> Exclusivas de B (${comp.onlyB.length})</span>
              ${this.state.displayMode === 'intervals' && diffRoots ? `<span class="small muted-text">(Verde/Dourado: ref. A · Azul: ref. B)</span>` : ''}
            </div>
          </div>
          <div class="pill-wrap">
            <button type="button" class="pill-btn pill-xs ${this.state.displayMode === 'notes' ? 'active' : ''}" data-cdisp="notes">Notas</button>
            <button type="button" class="pill-btn pill-xs ${this.state.displayMode === 'intervals' ? 'active' : ''}" data-cdisp="intervals">Intervalos</button>
          </div>
        </div>
        <div class="fretboard-scroll" id="comp-fretboard-mount"></div>
      </section>
    `;

    renderFretboard(container.querySelector('#comp-fretboard-mount'), {
      id: 'comp-fretboard-svg',
      tuning,
      startFret: 0,
      endFret: 24,
      displayMode: this.state.displayMode,
      positions,
      interactive: true,
    });

    this.bindEvents(container, app, setA, setB, pbMode);
  },

  bindEvents(container, app, setA, setB, pbMode) {
    bindPlaybackControls(container, { mode: pbMode, idPrefix: 'cmp-pb' });

    const setPlaying = (on) => {
      this.state.isPlaying = on;
      const stopBtn = container.querySelector('#comp-stop-btn');
      if (stopBtn) stopBtn.hidden = !on;
    };

    container.querySelector('#comp-stop-btn')?.addEventListener('click', () => this.stopPlayback(container));

    container.querySelectorAll('[data-cm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopPlayback(container);
        const nextMode = btn.dataset.cm;
        this.state.mode = nextMode;
        if (nextMode === 'scale_scale') {
          this.state.idA = 'dorian';
          this.state.idB = 'pentatonic_minor';
        } else if (nextMode === 'scale_arp') {
          this.state.idA = 'mixolydian';
          this.state.idB = '7';
        } else {
          this.state.idA = 'm7';
          this.state.idB = 'dorian';
        }
        this.render(container, app);
      });
    });

    container.querySelector('#comp-root-a')?.addEventListener('change', (e) => { this.state.rootA = safePc(e.target.value, 9); this.render(container, app); });
    container.querySelector('#comp-id-a')?.addEventListener('change', (e) => { this.state.idA = e.target.value; this.render(container, app); });
    container.querySelector('#comp-root-b')?.addEventListener('change', (e) => { this.state.rootB = safePc(e.target.value, 9); this.render(container, app); });
    container.querySelector('#comp-id-b')?.addEventListener('change', (e) => { this.state.idB = e.target.value; this.render(container, app); });

    container.querySelectorAll('[data-cdisp]').forEach((btn) => {
      btn.addEventListener('click', () => { this.state.displayMode = btn.dataset.cdisp; this.render(container, app); });
    });

    container.querySelector('#comp-play-a')?.addEventListener('click', () => {
      setPlaying(true);
      if (this.state.mode === 'chord_scale') {
        const v = ChordEngine.getVoicings(setA.rootPc, setA.chordTypeId)[0];
        const midis = v
          ? v.stringNotes.filter((n) => !n.muted).map((n) => n.midi)
          : this.buildAscendingChordMidis(setA.rootPc, setA.intervals);
        AudioEngine.playChordWithCadence(midis, {
          bpm: RhythmEngine.bpm,
          cadence: AudioEngine.chordCadence,
          onEnd: () => setPlaying(false),
        });
      } else {
        const midis = setA.intervals.map((iv) => 48 + setA.rootPc + iv);
        AudioEngine.playSequence([...midis, 60 + setA.rootPc], {
          bpm: RhythmEngine.bpm,
          subdivision: 2,
          cadence: AudioEngine.melodicCadence,
          onEnd: () => setPlaying(false),
        });
      }
    });

    container.querySelector('#comp-play-b')?.addEventListener('click', () => {
      setPlaying(true);
      const midis = setB.intervals.map((iv) => 48 + setB.rootPc + iv);
      AudioEngine.playSequence([...midis, 60 + setB.rootPc], {
        bpm: RhythmEngine.bpm,
        subdivision: 2,
        cadence: AudioEngine.melodicCadence,
        onEnd: () => setPlaying(false),
      });
    });
  },
};
