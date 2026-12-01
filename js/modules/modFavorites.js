/**
 * Module 9: Favorites Hub (Favoritos)
 * Tuning-safe shape rendering (prevents 7->6 string crash), XSS-safe rendering,
 * per-tab empty states, progression preview, and exact shape opening.
 */

import { Theory } from '../core/theory.js';
import { ChordEngine } from '../core/chordEngine.js';
import { Storage } from '../core/storage.js';
import { escapeHtml } from '../core/sanitize.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { RhythmEngine } from '../audio/rhythmEngine.js';
import { renderVerticalChordSVG } from '../ui/chordDiagram.js';
import { icon } from '../ui/icons.js';

export const ModFavorites = {
  id: 'favorites',
  state: {
    tab: 'all',
  },

  unmount() {
    AudioEngine.stopSequence();
  },

  resolveShapeTuning(sh) {
    if (sh?.tuningId) {
      const exact = Theory.getTunings().find((t) => t.id === sh.tuningId);
      if (exact && Array.isArray(sh.frets) && exact.strings === sh.frets.length) return exact;
    }
    const cur = Theory.getTuning();
    if (Array.isArray(sh?.frets) && sh.frets.length === cur.strings) return cur;
    // Fallback to matching string-count tuning (e.g. 7-string) so we never crash
    return Theory.getTunings().find((t) => Array.isArray(sh?.frets) && t.strings === sh.frets.length) || cur;
  },

  render(container, app) {
    const favs = Storage.getFavorites();
    const counts = {
      chords: favs.chords.length,
      scales: favs.scales.length,
      progressions: favs.progressions.length,
      shapes: favs.shapes.length,
    };
    const total = counts.chords + counts.scales + counts.progressions + counts.shapes;
    const showCat = (cat) => this.state.tab === 'all' || this.state.tab === cat;
    const activeTabCount = this.state.tab === 'all' ? total : (counts[this.state.tab] || 0);

    const emptyTabNames = {
      chords: 'acordes',
      scales: 'escalas',
      progressions: 'progressões',
      shapes: 'shapes',
    };

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Meus Favoritos</h2>
          <p class="module-subtitle">Acesse rapidamente seus acordes, escalas, progressões e shapes salvos offline.</p>
        </div>
        <div class="segmented-tabs compact" role="tablist" aria-label="Filtrar favoritos por categoria">
          <button type="button" role="tab" aria-selected="${this.state.tab === 'all'}" class="seg-tab ${this.state.tab === 'all' ? 'active' : ''}" data-ftab="all">Todos (${total})</button>
          <button type="button" role="tab" aria-selected="${this.state.tab === 'chords'}" class="seg-tab ${this.state.tab === 'chords' ? 'active' : ''}" data-ftab="chords">Acordes (${counts.chords})</button>
          <button type="button" role="tab" aria-selected="${this.state.tab === 'scales'}" class="seg-tab ${this.state.tab === 'scales' ? 'active' : ''}" data-ftab="scales">Escalas (${counts.scales})</button>
          <button type="button" role="tab" aria-selected="${this.state.tab === 'progressions'}" class="seg-tab ${this.state.tab === 'progressions' ? 'active' : ''}" data-ftab="progressions">Progressões (${counts.progressions})</button>
          <button type="button" role="tab" aria-selected="${this.state.tab === 'shapes'}" class="seg-tab ${this.state.tab === 'shapes' ? 'active' : ''}" data-ftab="shapes">Shapes (${counts.shapes})</button>
        </div>
      </div>

      ${activeTabCount === 0 ? `
        <section class="card empty-state">
          <h3>${total === 0 ? 'Sua lista de favoritos está vazia' : `Nenhum favorito na categoria "${emptyTabNames[this.state.tab] || this.state.tab}"`}</h3>
          <p class="muted-text">Use o ícone de estrela em qualquer acorde, escala, progressão ou shape para salvar aqui.</p>
          <div class="action-bar" style="justify-content:center;margin-top:14px;">
            <button type="button" class="btn btn-primary fav-goto" data-mod="chords">${icon('guitar', 15)} Explorar Acordes</button>
            <button type="button" class="btn btn-secondary fav-goto" data-mod="scales">${icon('scales', 15)} Explorar Escalas</button>
          </div>
        </section>
      ` : ''}

      ${showCat('chords') && favs.chords.length ? `
        <section class="card">
          <h3 class="section-title" style="margin-bottom:12px;">Acordes Favoritos (${favs.chords.length})</h3>
          <div class="fav-grid">
            ${favs.chords.map((c) => `
              <div class="subcard fav-card">
                <div class="fav-card-head">
                  <strong>${escapeHtml(c.title)}</strong>
                  <span class="badge badge-gold">Acorde</span>
                </div>
                <p class="muted-text small">${escapeHtml(c.subtitle)}</p>
                <div class="fav-actions">
                  <button type="button" class="btn btn-ghost btn-xs fav-play-chord" data-r="${Number(c.rootPc) || 0}" data-ct="${escapeHtml(c.chordTypeId)}">${icon('play', 12)} Ouvir</button>
                  <button type="button" class="btn btn-secondary btn-xs fav-open-chord" data-r="${Number(c.rootPc) || 0}" data-ct="${escapeHtml(c.chordTypeId)}">Abrir</button>
                  <button type="button" class="btn btn-ghost btn-icon-xs text-red fav-rm" data-cat="chords" data-id="${escapeHtml(c.id)}" aria-label="Remover ${escapeHtml(c.title)}">${icon('trash', 12)}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}

      ${showCat('shapes') && favs.shapes.length ? `
        <section class="card">
          <h3 class="section-title" style="margin-bottom:12px;">Shapes Salvos (${favs.shapes.length})</h3>
          <div class="shapes-gallery">
            ${favs.shapes.map((sh) => {
              const fretsArr = Array.isArray(sh.frets) ? sh.frets : [];
              const shapeTuning = this.resolveShapeTuning(sh);
              const analyzed = fretsArr.length === shapeTuning.strings
                ? ChordEngine.analyzeVoicing(fretsArr, sh.rootPc, Theory.getChordType(sh.chordTypeId), shapeTuning)
                : null;
              const diffTuning = shapeTuning.id !== Theory.currentTuningId;
              return `
                <div class="shape-thumb fav-shape-card">
                  <div class="thumb-head">
                    <span class="thumb-num">${escapeHtml(sh.title)}${diffTuning ? ` · ${escapeHtml(shapeTuning.short)}` : ''}</span>
                    <button type="button" class="btn btn-ghost btn-icon-xs text-red fav-rm" data-cat="shapes" data-id="${escapeHtml(sh.id)}" aria-label="Remover ${escapeHtml(sh.title)}">${icon('close', 12)}</button>
                  </div>
                  ${analyzed ? renderVerticalChordSVG(analyzed, { compact: true }) : `<p class="small">${escapeHtml(sh.subtitle)}</p>`}
                  <div class="fav-actions" style="justify-content:center;margin-top:6px;">
                    <button type="button" class="btn btn-ghost btn-xs fav-play-shape" data-frets="${escapeHtml(fretsArr.join(','))}" data-tid="${escapeHtml(shapeTuning.id)}">${icon('play', 12)} Ouvir</button>
                    <button type="button" class="btn btn-secondary btn-xs fav-open-chord" data-r="${Number(sh.rootPc) || 0}" data-ct="${escapeHtml(sh.chordTypeId)}" data-frets="${escapeHtml(fretsArr.join(','))}">Abrir</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      ` : ''}

      ${showCat('scales') && favs.scales.length ? `
        <section class="card">
          <h3 class="section-title" style="margin-bottom:12px;">Escalas Favoritas (${favs.scales.length})</h3>
          <div class="fav-grid">
            ${favs.scales.map((s) => `
              <div class="subcard fav-card">
                <div class="fav-card-head">
                  <strong>${escapeHtml(s.title)}</strong>
                  <span class="badge badge-info">Escala</span>
                </div>
                <p class="muted-text small"><code>${escapeHtml(s.subtitle)}</code></p>
                <div class="fav-actions">
                  <button type="button" class="btn btn-ghost btn-xs fav-play-scale" data-r="${Number(s.rootPc) || 0}" data-sc="${escapeHtml(s.scaleId)}">${icon('play', 12)} Ouvir</button>
                  <button type="button" class="btn btn-secondary btn-xs fav-open-scale" data-r="${Number(s.rootPc) || 0}" data-sc="${escapeHtml(s.scaleId)}">Abrir</button>
                  <button type="button" class="btn btn-ghost btn-icon-xs text-red fav-rm" data-cat="scales" data-id="${escapeHtml(s.id)}" aria-label="Remover ${escapeHtml(s.title)}">${icon('trash', 12)}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}

      ${showCat('progressions') && favs.progressions.length ? `
        <section class="card">
          <h3 class="section-title" style="margin-bottom:12px;">Progressões Favoritas (${favs.progressions.length})</h3>
          <div class="fav-grid">
            ${favs.progressions.map((p) => `
              <div class="subcard fav-card">
                <div class="fav-card-head">
                  <strong>${escapeHtml(p.title)}</strong>
                  <span class="badge badge-accent">Progressão</span>
                </div>
                <p class="muted-text small">${escapeHtml(p.subtitle)}</p>
                <div class="fav-actions">
                  <button type="button" class="btn btn-ghost btn-xs fav-play-prog" data-k="${Number(p.keyPc) || 0}" data-pid="${escapeHtml(p.progId)}">${icon('play', 12)} Ouvir</button>
                  <button type="button" class="btn btn-secondary btn-xs fav-open-prog" data-k="${Number(p.keyPc) || 0}" data-pid="${escapeHtml(p.progId)}">Abrir</button>
                  <button type="button" class="btn btn-ghost btn-icon-xs text-red fav-rm" data-cat="progressions" data-id="${escapeHtml(p.id)}" aria-label="Remover ${escapeHtml(p.title)}">${icon('trash', 12)}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}
    `;

    this.bindEvents(container, app);
  },

  bindEvents(container, app) {
    container.querySelectorAll('[data-ftab]').forEach((btn) => {
      btn.addEventListener('click', () => { this.state.tab = btn.dataset.ftab; this.render(container, app); });
    });

    container.querySelectorAll('.fav-goto').forEach((btn) => {
      btn.addEventListener('click', () => app.navigate(btn.dataset.mod));
    });

    container.querySelectorAll('.fav-rm').forEach((btn) => {
      btn.addEventListener('click', () => {
        Storage.removeFavorite(btn.dataset.cat, btn.dataset.id);
        app.toast('Removido dos favoritos.');
        this.render(container, app);
      });
    });

    container.querySelectorAll('.fav-play-chord').forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioEngine.stopSequence();
        const vs = ChordEngine.getVoicings(Number(btn.dataset.r), btn.dataset.ct);
        if (vs[0]) AudioEngine.playChord(vs[0].stringNotes.filter((n) => !n.muted).map((n) => n.midi));
      });
    });

    container.querySelectorAll('.fav-play-shape').forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioEngine.stopSequence();
        const frets = (btn.dataset.frets || '').split(',').map(Number);
        const tuning = Theory.getTuning(btn.dataset.tid || Theory.currentTuningId);
        const midis = frets
          .map((f, s) => (Number.isFinite(f) && f >= 0 ? Theory.getFretMidi(s, f, tuning) : null))
          .filter((m) => m !== null && Number.isFinite(m));
        if (midis.length) AudioEngine.playChord(midis);
      });
    });

    container.querySelectorAll('.fav-play-scale').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sc = Theory.getScale(btn.dataset.sc);
        const r = Theory.mod12(Number(btn.dataset.r));
        AudioEngine.playSequence([...sc.intervals.map((iv) => 48 + r + iv), 60 + r], {
          bpm: RhythmEngine.bpm,
          subdivision: 2,
          cadence: AudioEngine.melodicCadence,
        });
      });
    });

    container.querySelectorAll('.fav-play-prog').forEach((btn) => {
      btn.addEventListener('click', () => {
        const keyPc = Theory.mod12(Number(btn.dataset.k));
        const prog = Theory.getProgressions().find((x) => x.id === btn.dataset.pid);
        if (!prog) return;
        const tuning = Theory.getTuning();
        const items = prog.chords.map((ch) => {
          const r = Theory.mod12(keyPc + ch.degree);
          const v = ChordEngine.getVoicings(r, ch.type, tuning)[0];
          const midis = v ? v.stringNotes.filter((n) => !n.muted).map((n) => n.midi) : Theory.getChordType(ch.type).intervals.map((iv) => 48 + r + iv);
          return { midis };
        });
        AudioEngine.playProgression(items, { bpm: prog.bpm || RhythmEngine.bpm });
      });
    });

    container.querySelectorAll('.fav-open-chord').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opts = { rootPc: Number(btn.dataset.r), chordTypeId: btn.dataset.ct };
        if (btn.dataset.frets) opts.shapeFrets = btn.dataset.frets;
        app.navigate('chords', opts);
      });
    });
    container.querySelectorAll('.fav-open-scale').forEach((btn) => {
      btn.addEventListener('click', () => app.navigate('scales', { rootPc: Number(btn.dataset.r), scaleId: btn.dataset.sc }));
    });
    container.querySelectorAll('.fav-open-prog').forEach((btn) => {
      btn.addEventListener('click', () => app.navigate('progressions', { keyPc: Number(btn.dataset.k), selectedProgId: btn.dataset.pid }));
    });
  },
};
