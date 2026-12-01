/**
 * Unified Global Spotlight Search (Ctrl+K / Cmd+K)
 * XSS-safe, sharp-key progression search ("em F#"), accurate chord matching,
 * includes Favoritos, full ARIA combobox/listbox semantics, focus trap & scrollIntoView.
 */

import { Theory } from '../core/theory.js';
import { escapeHtml, attachModalAccessibility } from '../core/sanitize.js';
import { icon } from './icons.js';

export const GlobalSearch = {
  isOpen: false,
  query: '',
  selectedIdx: 0,
  results: [],
  appRef: null,
  _inited: false,
  _cleanupA11y: null,

  init(app) {
    this.appRef = app;
    if (this._inited) return;
    this._inited = true;
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.toggle();
      }
    });
  },

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  },

  open() {
    this.isOpen = true;
    this.query = '';
    this.selectedIdx = 0;
    this.renderModal();
  },

  close() {
    this.isOpen = false;
    if (this._cleanupA11y) {
      this._cleanupA11y();
      this._cleanupA11y = null;
    }
    document.getElementById('global-search-overlay')?.remove();
  },

  normalize(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  },

  normalizeChordSuffix(raw) {
    return String(raw || '')
      .trim()
      .replace(/°/g, 'dim')
      .replace(/ø/g, 'm7b5')
      .replace(/Δ/g, 'maj7')
      .replace(/-5/g, 'b5')
      .replace(/^-/, 'm')
      .toLowerCase();
  },

  search(rawQuery) {
    const q = this.normalize(rawQuery.trim());
    const out = [];

    const moduleEntries = [
      { kind: 'Módulo', title: 'Biblioteca de Acordes', subtitle: 'Diagramas, CAGED e inversões', ico: 'guitar', go: () => this.appRef.navigate('chords') },
      { kind: 'Módulo', title: 'Construtor de Escalas', subtitle: '23 escalas, 2/3/4 NPS e CAGED', ico: 'scales', go: () => this.appRef.navigate('scales') },
      { kind: 'Módulo', title: 'Visualizador do Braço 24 Casas', subtitle: 'Reverse Finder e Heatmap', ico: 'fretboard', go: () => this.appRef.navigate('fretboard') },
      { kind: 'Módulo', title: 'Progressões Harmônicas & IA', subtitle: 'Voice Leading e Circle of Fifths', ico: 'progressions', go: () => this.appRef.navigate('progressions') },
      { kind: 'Módulo', title: 'Jam Mode (Improvisação ao Vivo)', subtitle: 'Backing track (base, baixo e bateria) + braço sincronizado', ico: 'radio', go: () => this.appRef.navigate('jam') },
      { kind: 'Módulo', title: 'Compositor de Músicas', subtitle: 'Verso, Refrão, Solo com shapes e TAB', ico: 'composer', go: () => this.appRef.navigate('composer') },
      { kind: 'Módulo', title: 'Explorador de Modos Gregos', subtitle: 'Jônio a Lócrio lado a lado', ico: 'modes', go: () => this.appRef.navigate('modes') },
      { kind: 'Módulo', title: 'Arpejos & Ligações', subtitle: 'Tétrades e conexões entre shapes', ico: 'arpeggios', go: () => this.appRef.navigate('arpeggios') },
      { kind: 'Módulo', title: 'Comparador Musical', subtitle: 'Escala vs Escala / Arpejo / Acorde', ico: 'compare', go: () => this.appRef.navigate('comparator') },
      { kind: 'Módulo', title: 'Treinador Interativo (Quiz)', subtitle: 'Notas, acordes, escalas e intervalos', ico: 'trainer', go: () => this.appRef.navigate('trainer') },
      { kind: 'Módulo', title: 'Meus Favoritos', subtitle: 'Acordes, shapes, escalas e progressões salvas', ico: 'favorites', go: () => this.appRef.navigate('favorites') },
    ];

    if (!q) return moduleEntries.slice(0, 8);

    // 1. Parse explicit Chord / Scale / Arpeggio root prefix (supports -, °, ø, Δ)
    const rootMatch = rawQuery.trim().match(/^([A-Ga-g][#b]?)(?:\s+(.*)|([a-zA-Z0-9#()/+°øΔ-]+))?$/);
    if (rootMatch) {
      const noteRaw = rootMatch[1][0].toUpperCase() + (rootMatch[1][1] || '');
      const pc = Theory.noteToPc(noteRaw);
      const restSpace = this.normalize(rootMatch[2] || '');
      const restTight = this.normalizeChordSuffix(rootMatch[3] || '');

      for (const ct of Theory.getChordTypes()) {
        const symLow = ct.symbol.toLowerCase();
        const fullSym = `${noteRaw}${ct.symbol}`.toLowerCase();
        const normName = this.normalize(ct.name);
        let matched = false;

        if (!restSpace && !restTight) {
          matched = ['maj', 'min', '7', 'maj7', 'm7'].includes(ct.id);
        } else if (restTight) {
          if (fullSym === `${noteRaw.toLowerCase()}${restTight}` || symLow === restTight) {
            matched = true;
          } else if (restTight === 'maj') {
            matched = ct.id === 'maj' || symLow.startsWith('maj');
          } else if (restTight === 'm' || restTight === 'min') {
            // Do not match 'maj7'/'maj9' when searching minor ('Am')
            matched = ct.id === 'min' || (symLow.startsWith('m') && !symLow.startsWith('maj'));
          } else if (symLow.startsWith(restTight)) {
            matched = true;
          }
        } else if (restSpace) {
          matched = normName.includes(restSpace) || symLow.includes(restSpace);
        }

        if (matched) {
          out.push({
            kind: 'Acorde',
            title: `${noteRaw}${ct.symbol}`,
            subtitle: `${ct.name} · ${ct.formula}`,
            ico: 'guitar',
            go: () => this.appRef.navigate('chords', { rootPc: pc, chordTypeId: ct.id }),
          });
        }
      }

      if (restSpace) {
        const stem = restSpace.length >= 4 ? restSpace.replace(/[oa]s?$/, '') : restSpace;
        for (const sc of Theory.getScales()) {
          const hay = this.normalize(`${sc.name} ${sc.category} ${sc.id}`);
          if (hay.includes(restSpace) || (stem.length >= 3 && hay.includes(stem))) {
            out.push({
              kind: 'Escala',
              title: `${noteRaw} ${sc.name}`,
              subtitle: sc.formula,
              ico: 'scales',
              go: () => this.appRef.navigate('scales', { rootPc: pc, scaleId: sc.id }),
            });
          }
        }
      }

      if (restSpace.includes('arp') || restTight) {
        for (const arp of Theory.getArpeggios()) {
          if (restSpace.includes('arp') || arp.symbol.toLowerCase() === restTight) {
            out.push({
              kind: 'Arpejo',
              title: `Arpejo ${noteRaw}${arp.symbol}`,
              subtitle: arp.formula,
              ico: 'arpeggios',
              go: () => this.appRef.navigate('arpeggios', { rootPc: pc, arpeggioId: arp.id }),
            });
          }
        }
      }
    }

    // 2. General text match on Scales
    const qStem = q.length >= 4 ? q.replace(/[oa]s?$/, '') : q;
    for (const sc of Theory.getScales()) {
      const hay = this.normalize(`${sc.name} ${sc.id}`);
      if (hay.includes(q) || (qStem.length >= 3 && hay.includes(qStem))) {
        out.push({
          kind: 'Escala',
          title: `C ${sc.name}`,
          subtitle: `${sc.category} · ${sc.formula}`,
          ico: 'scales',
          go: () => this.appRef.navigate('scales', { rootPc: 0, scaleId: sc.id }),
        });
      }
    }

    // 3. General text match on Progressions — handles sharp keys like "Blues em F#" cleanly (no \b after #!)
    const keyInMatch = rawQuery.match(/\bem\s+([A-Ga-g][#b]?)(?=$|[\s,.;:!?])/i);
    const targetKeyPc = keyInMatch ? Theory.noteToPc(keyInMatch[1][0].toUpperCase() + (keyInMatch[1][1] || '')) : 0;
    const cleanProgQ = q.replace(/\bem\s+[a-g][#b]?(?=$|[\s,.;:!?])/g, '').trim();
    const compactProgQ = cleanProgQ.replace(/\s+/g, '');

    for (const pr of Theory.getProgressions()) {
      const hay = this.normalize(`${pr.name} ${pr.genre} ${pr.numerals}`);
      const simpleNumerals = this.normalize(pr.numerals)
        .replace(/\s+/g, '')
        .replace(/(maj7|maj9|m7b5|7b9|7#9|7|9|13|5|ø)/g, '');
      if (cleanProgQ && (hay.includes(cleanProgQ) || (compactProgQ.length >= 3 && simpleNumerals.includes(compactProgQ)))) {
        const kLabel = Theory.pcToNote(targetKeyPc, Theory.useFlatsForRoot(targetKeyPc));
        out.push({
          kind: 'Progressão',
          title: `${pr.name} (${kLabel})`,
          subtitle: `${pr.genre} · ${pr.numerals}`,
          ico: 'progressions',
          go: () => this.appRef.navigate('progressions', { keyPc: targetKeyPc, selectedProgId: pr.id }),
        });
      }
    }

    // 4. Modules match
    for (const m of moduleEntries) {
      if (this.normalize(`${m.title} ${m.subtitle}`).includes(q)) out.push(m);
    }

    const seen = new Set();
    return out.filter((x) => {
      const k = `${x.kind}:${x.title}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 12);
  },

  renderModal() {
    if (this._cleanupA11y) {
      this._cleanupA11y();
      this._cleanupA11y = null;
    }
    document.getElementById('global-search-overlay')?.remove();
    this.results = this.search(this.query);

    const overlay = document.createElement('div');
    overlay.id = 'global-search-overlay';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-card search-modal" role="dialog" aria-modal="true" aria-label="Busca global">
        <div class="search-modal-input-row">
          ${icon('search', 18, 'text-gold')}
          <input type="text" id="gs-input" class="search-modal-input" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="gs-list" aria-label="Buscar acorde, escala, progressão ou módulo" placeholder="Buscar acorde (Am7), escala (G dorico), progressão (ii-V-I em F#)..." value="${escapeHtml(this.query)}" autocomplete="off">
          <kbd class="kbd-chip">ESC</kbd>
        </div>
        <div class="search-results-list" id="gs-list" role="listbox" aria-label="Resultados da busca"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    const modalCard = overlay.querySelector('.search-modal');
    const input = overlay.querySelector('#gs-input');
    const listEl = overlay.querySelector('#gs-list');

    const updateSelectionUi = () => {
      const items = listEl.querySelectorAll('.search-result-item');
      items.forEach((btn, idx) => {
        const isSel = idx === this.selectedIdx;
        btn.classList.toggle('active', isSel);
        btn.setAttribute('aria-selected', String(isSel));
        if (isSel) {
          input.setAttribute('aria-activedescendant', btn.id);
          btn.scrollIntoView({ block: 'nearest' });
        }
      });
      if (!items.length) input.removeAttribute('aria-activedescendant');
    };

    const paintList = () => {
      this.results = this.search(this.query);
      if (this.selectedIdx >= this.results.length) this.selectedIdx = 0;

      if (!this.results.length) {
        listEl.innerHTML = `<div class="search-empty">Nenhum resultado para "${escapeHtml(this.query)}". Tente "Am7", "G dorico" ou "Blues em F#".</div>`;
        input.removeAttribute('aria-activedescendant');
        return;
      }

      listEl.innerHTML = this.results.map((item, idx) => `
        <button type="button" id="gs-opt-${idx}" role="option" aria-selected="${idx === this.selectedIdx}" class="search-result-item ${idx === this.selectedIdx ? 'active' : ''}" data-gs-idx="${idx}">
          <span class="gs-ico">${icon(item.ico, 16)}</span>
          <div class="gs-text">
            <strong>${escapeHtml(item.title)}</strong>
            <span class="small muted-text">${escapeHtml(item.subtitle)}</span>
          </div>
          <span class="badge badge-muted">${escapeHtml(item.kind)}</span>
        </button>
      `).join('');

      listEl.querySelectorAll('.search-result-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = this.results[Number(btn.dataset.gsIdx)];
          this.close();
          if (r) r.go();
        });
      });

      updateSelectionUi();
    };

    paintList();

    this._cleanupA11y = attachModalAccessibility(overlay, {
      onClose: () => this.close(),
      initialFocusSelector: '#gs-input',
    });

    input.addEventListener('input', (e) => {
      this.query = e.target.value;
      this.selectedIdx = 0;
      paintList();
    });

    // Listen on modalCard so ArrowUp/ArrowDown work even when a result button is focused via Tab
    modalCard.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!this.results.length) return;
        this.selectedIdx = (this.selectedIdx + 1) % this.results.length;
        updateSelectionUi();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!this.results.length) return;
        this.selectedIdx = (this.selectedIdx - 1 + this.results.length) % this.results.length;
        updateSelectionUi();
      } else if (e.key === 'Enter' && document.activeElement === input && this.results[this.selectedIdx]) {
        e.preventDefault();
        const r = this.results[this.selectedIdx];
        this.close();
        r.go();
      }
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.close();
    });
  },
};
