/**
 * Main Application Entry Point — Chord & Scale Library
 * Orchestrates modular routing, Left-Handed mode, Global Search (Ctrl+K),
 * Chromatic Tuner, Mobile Bottom Bar, Studio Rhythm Dock, URL sharing & PWA.
 */

import { Theory } from './core/theory.js';
import { ChordEngine } from './core/chordEngine.js';
import { Storage } from './core/storage.js';
import { hasOwn, escapeHtml } from './core/sanitize.js';
import { AudioEngine, TONE_PRESETS } from './audio/audioEngine.js';
import { RhythmEngine, DRUM_PRESETS, METRONOME_RHYTHMS } from './audio/rhythmEngine.js';
import { ExportTools } from './ui/exportTools.js';
import { icon } from './ui/icons.js';
import { GlobalSearch } from './ui/globalSearch.js';
import { TunerModal } from './ui/tunerModal.js';
import { DialogModal } from './ui/dialogModal.js';
import { syncAllHumanizeButtons } from './ui/playbackBar.js';

import { ModChords } from './modules/modChords.js';
import { ModFretboard } from './modules/modFretboard.js';
import { ModScales } from './modules/modScales.js';
import { ModModes } from './modules/modModes.js';
import { ModArpeggios } from './modules/modArpeggios.js';
import { ModComparator } from './modules/modComparator.js';
import { ModProgressions } from './modules/modProgressions.js';
import { ModTrainer } from './modules/modTrainer.js';
import { ModFavorites } from './modules/modFavorites.js';
import { ModComposer } from './modules/modComposer.js';
import { ModJam } from './modules/modJam.js';

const MODULES = Object.assign(Object.create(null), {
  chords: ModChords,
  fretboard: ModFretboard,
  scales: ModScales,
  modes: ModModes,
  arpeggios: ModArpeggios,
  comparator: ModComparator,
  progressions: ModProgressions,
  trainer: ModTrainer,
  favorites: ModFavorites,
  composer: ModComposer,
  jam: ModJam,
});

const App = {
  currentModuleId: 'chords',
  deferredInstallPrompt: null,
  studioOpen: false,
  _mobileMenuOpen: false,

  getModule(id) {
    return typeof id === 'string' && hasOwn(MODULES, id) ? MODULES[id] : null;
  },

  async boot() {
    this.hydrateShellIcons();
    await Theory.init();

    const prefs = Storage.getPrefs();
    this.applyTheme(prefs.theme === 'light' ? 'light' : 'dark');
    Theory.setTuning(prefs.tuning || 'standard');
    Theory.leftHanded = Boolean(prefs.leftHanded);
    AudioEngine.setTone(prefs.guitarTone || 'acoustic');
    AudioEngine.setHumanize(Boolean(prefs.humanize));
    RhythmEngine.setBpm(prefs.bpm || 104);
    if (prefs.metroRhythm) RhythmEngine.setMetronomeRhythm(prefs.metroRhythm);

    this.populateHeaderControls();
    this.syncLeftHandedBtn();
    this.bindGlobalControls();
    this.initStudioDock();
    this.initPWA();
    GlobalSearch.init(this);

    this.applyHashState(false);

    window.addEventListener('hashchange', () => {
      this.applyHashState(true);
    });

    this.syncResponsiveA11y();
    window.addEventListener('resize', () => this.syncResponsiveA11y());

    this.renderCurrentModule();
    this.updateActiveNav();
  },

  applyHashState(shouldRender = false) {
    const shared = ExportTools.parseShareState();
    if (!shared || !shared.m) return;
    const mod = this.getModule(shared.m);
    if (!mod) return;

    if (shared.t) {
      Theory.setTuning(shared.t);
      const sel = document.getElementById('global-tuning');
      if (sel) sel.value = Theory.currentTuningId;
      ChordEngine.clearCache();
    }

    if (shouldRender && this.currentModuleId !== shared.m) {
      this.cleanupCurrentModule();
    }
    this.currentModuleId = shared.m;
    if (typeof mod.applyShareParams === 'function') {
      mod.applyShareParams(shared);
    }
    if (shouldRender) {
      this.updateActiveNav();
      this.renderCurrentModule();
    }
  },

  hydrateShellIcons() {
    document.querySelectorAll('#sidebar-nav-list .nav-item').forEach((btn) => {
      const ico = btn.querySelector('.nav-ico');
      if (ico && btn.dataset.icon) ico.innerHTML = icon(btn.dataset.icon, 17);
    });

    document.querySelectorAll('#mobile-bottom-nav .mbn-item').forEach((btn) => {
      const ico = btn.querySelector('.mbn-ico');
      if (ico && btn.dataset.icon) ico.innerHTML = icon(btn.dataset.icon, 18);
    });

    const setHtml = (id, html) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = html;
    };

    setHtml('btn-mobile-menu', icon('menu', 18));
    setHtml('btn-global-search', `${icon('search', 14)}<span>Buscar</span><kbd class="kbd-chip">Ctrl+K</kbd>`);
    setHtml('btn-tuner-open', `${icon('mic', 14)}<span>Afinador</span>`);
    setHtml('btn-studio-toggle', `${icon('drum', 15)}<span>Ritmo</span>`);
    setHtml('btn-lefthanded', icon('flipH', 16));
    setHtml('btn-mute', icon('volumeOn', 16));
    setHtml('btn-share-link', icon('share', 16));
    setHtml('btn-theme-toggle', icon('sun', 16));
    setHtml('btn-pwa-install', `${icon('download', 15)}<span>Instalar App</span>`);
    setHtml('studio-dock-title', `${icon('drum', 16)}<span>Estúdio de Ritmo</span>`);
    setHtml('studio-metro-btn', `${icon('metronome', 15)}<span>Metrônomo</span>`);
    setHtml('studio-drum-btn', `${icon('drum', 15)}<span>Bateria</span>`);
    setHtml('studio-stop-btn', `${icon('stop', 14)}<span>Parar</span>`);
    setHtml('studio-humanize-btn', `${icon('activity', 13)}<span>Humanizar</span>`);
    setHtml('btn-close-studio', icon('close', 15));
  },

  syncLeftHandedBtn() {
    const btn = document.getElementById('btn-lefthanded');
    if (btn) {
      btn.classList.toggle('btn-gold-active', Theory.leftHanded);
      btn.setAttribute('aria-pressed', String(Theory.leftHanded));
      btn.title = Theory.leftHanded ? 'Modo Canhoto ATIVO (clique para voltar ao Destro)' : 'Ativar Modo Canhoto (espelhar braço e diagramas)';
    }
  },

  applyTheme(theme) {
    const safeTheme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', safeTheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', safeTheme === 'dark' ? '#090d16' : '#f8fafc');
    }
    const btn = document.getElementById('btn-theme-toggle');
    if (btn) {
      btn.innerHTML = safeTheme === 'dark' ? icon('sun', 16) : icon('moon', 16);
      btn.title = safeTheme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro';
      btn.setAttribute('aria-label', btn.title);
    }
    Storage.savePrefs({ theme: safeTheme });
  },

  populateHeaderControls() {
    const tuningSel = document.getElementById('global-tuning');
    if (tuningSel) {
      tuningSel.innerHTML = Theory.getTunings()
        .map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === Theory.currentTuningId ? 'selected' : ''}>${escapeHtml(t.name)} (${escapeHtml(t.short)})</option>`)
        .join('');
    }
    const toneSel = document.getElementById('global-tone');
    if (toneSel) {
      const groups = [...new Set(TONE_PRESETS.map((t) => t.group))];
      toneSel.innerHTML = groups.map((grp) => `
        <optgroup label="${escapeHtml(grp)}">
          ${TONE_PRESETS.filter((t) => t.group === grp).map((t) => `
            <option value="${escapeHtml(t.id)}" ${t.id === AudioEngine.tone ? 'selected' : ''}>${escapeHtml(t.name)}</option>
          `).join('')}
        </optgroup>
      `).join('');
    }
  },

  syncResponsiveA11y() {
    const sb = document.getElementById('app-sidebar');
    if (!sb) return;
    const isMobile = window.innerWidth <= 960;
    const hidden = isMobile && !this._mobileMenuOpen;
    sb.inert = hidden;
    sb.setAttribute('aria-hidden', String(hidden));
  },

  toggleMobileMenu(force = null) {
    const sb = document.getElementById('app-sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    const open = force !== null ? Boolean(force) : !this._mobileMenuOpen;
    this._mobileMenuOpen = open;
    sb?.classList.toggle('open', open);
    bd?.classList.toggle('open', open);
    document.getElementById('btn-mobile-menu')?.setAttribute('aria-expanded', String(open));
    document.getElementById('mbn-more-btn')?.setAttribute('aria-expanded', String(open));
    this.syncResponsiveA11y();
  },

  setStudioOpen(open) {
    this.studioOpen = Boolean(open);
    const dock = document.getElementById('studio-dock');
    const toggleBtn = document.getElementById('btn-studio-toggle');
    if (dock) {
      dock.classList.toggle('open', this.studioOpen);
      dock.inert = !this.studioOpen;
      dock.setAttribute('aria-hidden', String(!this.studioOpen));
    }
    if (toggleBtn) {
      toggleBtn.classList.toggle('btn-gold-active', this.studioOpen);
      toggleBtn.setAttribute('aria-expanded', String(this.studioOpen));
    }
  },

  stopActiveModulePlayback() {
    const stage = document.getElementById('module-stage');
    const mod = this.getModule(this.currentModuleId);
    if (mod && typeof mod.stopPlayback === 'function') {
      mod.stopPlayback(stage);
    } else if (mod && typeof mod.stopJam === 'function') {
      mod.stopJam(stage);
    } else if (mod && mod.state && 'isPlaying' in mod.state) {
      mod.state.isPlaying = false;
      this.renderCurrentModule();
    }
  },

  cleanupCurrentModule() {
    const stage = document.getElementById('module-stage');
    const prevMod = this.getModule(this.currentModuleId);
    AudioEngine.stopSequence();
    if (prevMod && typeof prevMod.unmount === 'function') {
      prevMod.unmount(stage);
    } else {
      if (prevMod && typeof prevMod.stopPlayback === 'function') prevMod.stopPlayback(stage);
      if (prevMod && typeof prevMod.stopJam === 'function') prevMod.stopJam(stage);
      if (prevMod && prevMod.state && 'isPlaying' in prevMod.state) prevMod.state.isPlaying = false;
    }
  },

  bindGlobalControls() {
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.navigate(btn.dataset.nav);
        this.toggleMobileMenu(false);
      });
    });

    document.getElementById('btn-mobile-menu')?.addEventListener('click', () => this.toggleMobileMenu());
    document.getElementById('mbn-more-btn')?.addEventListener('click', () => this.toggleMobileMenu());
    document.getElementById('sidebar-backdrop')?.addEventListener('click', () => this.toggleMobileMenu(false));

    document.getElementById('btn-global-search')?.addEventListener('click', () => GlobalSearch.open());
    document.getElementById('btn-tuner-open')?.addEventListener('click', () => TunerModal.open(() => this.renderCurrentModule()));

    document.getElementById('btn-lefthanded')?.addEventListener('click', () => {
      Theory.leftHanded = !Theory.leftHanded;
      Storage.savePrefs({ leftHanded: Theory.leftHanded });
      this.syncLeftHandedBtn();
      this.toast(Theory.leftHanded ? 'Modo Canhoto ativado (braço e diagramas espelhados).' : 'Modo Destro restaurado.');
      this.renderCurrentModule();
    });

    document.getElementById('global-tuning')?.addEventListener('change', (e) => {
      const tuning = Theory.setTuning(e.target.value);
      Storage.savePrefs({ tuning: tuning.id });
      ChordEngine.clearCache();
      this.toast(`Afinação alterada para ${tuning.name} (${tuning.short})`);
      this.renderCurrentModule();
    });

    document.getElementById('global-tone')?.addEventListener('change', (e) => {
      AudioEngine.setTone(e.target.value);
      Storage.savePrefs({ guitarTone: e.target.value });
      AudioEngine.playChord([40, 47, 52, 55, 59, 66], { strumMs: 42, duration: 1.9 });
    });

    document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'dark';
      this.applyTheme(cur === 'dark' ? 'light' : 'dark');
    });

    document.getElementById('btn-mute')?.addEventListener('click', (e) => {
      const muted = AudioEngine.toggleMute();
      e.currentTarget.innerHTML = muted ? icon('volumeOff', 16) : icon('volumeOn', 16);
      e.currentTarget.classList.toggle('btn-gold-active', muted);
      e.currentTarget.setAttribute('aria-pressed', String(muted));
      e.currentTarget.setAttribute('aria-label', muted ? 'Ativar áudio' : 'Silenciar áudio');
    });

    document.getElementById('btn-share-link')?.addEventListener('click', async () => {
      const mod = this.getModule(this.currentModuleId);
      const params = mod?.getShareParams ? mod.getShareParams() : { m: this.currentModuleId };
      params.t = Theory.currentTuningId;
      const res = await ExportTools.shareState(params);
      this.toast(res.ok ? 'Link copiado para a área de transferência!' : 'URL atualizada na barra de endereço!');
    });

    document.getElementById('btn-studio-toggle')?.addEventListener('click', () => {
      this.setStudioOpen(!this.studioOpen);
    });

    document.getElementById('btn-close-studio')?.addEventListener('click', () => {
      this.setStudioOpen(false);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.modal-overlay, .stage-overlay')) return;
      if (this._mobileMenuOpen) {
        this.toggleMobileMenu(false);
        return;
      }
      if (this.studioOpen) {
        this.setStudioOpen(false);
      }
    });
  },

  initStudioDock() {
    const metroBtn = document.getElementById('studio-metro-btn');
    const metroRhythmSel = document.getElementById('studio-metro-rhythm');
    const drumBtn = document.getElementById('studio-drum-btn');
    const stopBtn = document.getElementById('studio-stop-btn');
    const bpmRange = document.getElementById('studio-bpm-range');
    const bpmVal = document.getElementById('studio-bpm-val');
    const tapBtn = document.getElementById('studio-tap-btn');
    const humanizeBtn = document.getElementById('studio-humanize-btn');
    const presetSel = document.getElementById('studio-drum-preset');
    const gridEl = document.getElementById('drum-sequencer-grid');
    const ledsEl = document.getElementById('beat-leds');

    if (metroRhythmSel) {
      metroRhythmSel.innerHTML = METRONOME_RHYTHMS
        .map((r) => `<option value="${escapeHtml(r.id)}" ${r.id === RhythmEngine.metroRhythmId ? 'selected' : ''}>${escapeHtml(r.name)}</option>`)
        .join('');
    }

    if (presetSel) {
      presetSel.innerHTML = Object.entries(DRUM_PRESETS)
        .map(([k, v]) => `<option value="${escapeHtml(k)}">${escapeHtml(v.name)} (${v.bpm} BPM)</option>`)
        .join('');
    }

    const renderBeatLeds = () => {
      if (!ledsEl) return;
      const useDrum4 = RhythmEngine.drumsOn && !RhythmEngine.metronomeOn;
      if (useDrum4) {
        ledsEl.innerHTML = Array.from({ length: 4 }, (_, idx) =>
          `<span class="beat-led ${idx === 0 ? 'accent' : ''}" title="Tempo ${idx + 1}"></span>`
        ).join('');
        return;
      }
      const r = RhythmEngine.getMetronomeRhythm();
      ledsEl.innerHTML = Array.from({ length: r.beats }, (_, idx) => {
        const isAccent = r.accents.includes(idx);
        return `<span class="beat-led ${isAccent ? 'accent' : ''}" title="Tempo ${idx + 1}"></span>`;
      }).join('');
    };

    const renderGrid = () => {
      if (!gridEl) return;
      const tracks = [['kick', 'Bumbo'], ['snare', 'Caixa'], ['hihat', 'Chimbal'], ['ride', 'Ride/Prato']];
      gridEl.innerHTML = tracks.map(([key, label]) => `
        <div class="drum-row">
          <span class="drum-label">${label}</span>
          <div class="drum-steps">
            ${RhythmEngine.pattern[key].map((val, idx) => `
              <button type="button" class="drum-step ${val ? 'on' : ''} ${idx % 4 === 0 ? 'beat-start' : ''}" data-track="${key}" data-step="${idx}" aria-label="${label} passo ${idx + 1}" aria-pressed="${Boolean(val)}"></button>
            `).join('')}
          </div>
        </div>
      `).join('');

      gridEl.querySelectorAll('.drum-step').forEach((btn) => {
        btn.addEventListener('click', () => {
          const track = btn.dataset.track;
          const step = Number(btn.dataset.step);
          RhythmEngine.toggleStep(track, step);
          const isOn = Boolean(RhythmEngine.pattern[track]?.[step]);
          btn.classList.toggle('on', isOn);
          btn.setAttribute('aria-pressed', String(isOn));
        });
      });
    };

    const syncUi = () => {
      if (bpmRange) bpmRange.value = RhythmEngine.bpm;
      if (bpmVal) bpmVal.textContent = `${RhythmEngine.bpm} BPM`;
      if (metroRhythmSel) metroRhythmSel.value = RhythmEngine.metroRhythmId;
      if (metroBtn) {
        metroBtn.classList.toggle('btn-gold-active', RhythmEngine.metronomeOn);
        metroBtn.setAttribute('aria-pressed', String(RhythmEngine.metronomeOn));
      }
      if (drumBtn) {
        drumBtn.classList.toggle('btn-accent-active', RhythmEngine.drumsOn);
        drumBtn.setAttribute('aria-pressed', String(RhythmEngine.drumsOn));
      }
      syncAllHumanizeButtons();
    };

    renderBeatLeds();
    renderGrid();
    syncUi();

    metroBtn?.addEventListener('click', () => {
      RhythmEngine.toggleMetronome();
      renderBeatLeds();
      syncUi();
    });
    metroRhythmSel?.addEventListener('change', (e) => {
      RhythmEngine.setMetronomeRhythm(e.target.value);
      Storage.savePrefs({ metroRhythm: e.target.value });
      renderBeatLeds();
      syncUi();
    });
    drumBtn?.addEventListener('click', () => {
      RhythmEngine.toggleDrums();
      renderBeatLeds();
      syncUi();
    });
    stopBtn?.addEventListener('click', () => {
      RhythmEngine.stop();
      AudioEngine.stopSequence();
      ModJam.stopJam();
      this.stopActiveModulePlayback();
      renderBeatLeds();
      syncUi();
    });

    bpmRange?.addEventListener('input', (e) => {
      RhythmEngine.setBpm(Number(e.target.value));
      syncUi();
    });
    bpmRange?.addEventListener('change', () => {
      Storage.savePrefs({ bpm: RhythmEngine.bpm });
    });

    tapBtn?.addEventListener('click', () => {
      RhythmEngine.tapTempo();
      Storage.savePrefs({ bpm: RhythmEngine.bpm });
      syncUi();
    });

    humanizeBtn?.addEventListener('click', () => {
      const on = AudioEngine.toggleHumanize();
      Storage.savePrefs({ humanize: on });
      syncAllHumanizeButtons();
      this.toast(on ? 'Humanização de BPM ativada (micro-variações orgânicas).' : 'Humanização de BPM desativada (tempo exato).');
    });

    AudioEngine.subscribeHumanize(() => syncAllHumanizeButtons());

    presetSel?.addEventListener('change', (e) => {
      RhythmEngine.loadPreset(e.target.value);
      Storage.savePrefs({ bpm: RhythmEngine.bpm });
      renderGrid();
      syncUi();
    });

    RhythmEngine.subscribe((type, payload) => {
      if (type === 'bpm') {
        if (bpmRange) bpmRange.value = payload;
        if (bpmVal) bpmVal.textContent = `${payload} BPM`;
      }
      if (type === 'metroBeat' && ledsEl) {
        ledsEl.querySelectorAll('.beat-led').forEach((led, idx) => led.classList.toggle('lit', idx === payload));
      }
      if (type === 'step') {
        const step = payload;
        if (!RhythmEngine.metronomeOn && ledsEl) {
          const activeBeat = step >= 0 ? Math.floor(step / 4) : -1;
          ledsEl.querySelectorAll('.beat-led').forEach((led, idx) => led.classList.toggle('lit', idx === activeBeat));
        }
        if (gridEl) {
          gridEl.querySelectorAll('.drum-step').forEach((el) => el.classList.toggle('current', Number(el.dataset.step) === step));
        }
      }
    });
  },

  initPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const installBtn = document.getElementById('btn-pwa-install');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (installBtn) installBtn.hidden = false;
    });

    installBtn?.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      installBtn.hidden = true;
    });

    const updateNet = () => {
      const badge = document.getElementById('offline-badge');
      if (badge) badge.hidden = navigator.onLine;
    };
    window.addEventListener('online', updateNet);
    window.addEventListener('offline', updateNet);
    updateNet();
  },

  navigate(moduleId, externalOpts = null) {
    const nextMod = this.getModule(moduleId);
    if (!nextMod) return;
    DialogModal.close();
    this.cleanupCurrentModule();
    this.currentModuleId = moduleId;
    if (externalOpts && typeof nextMod.applyExternal === 'function') {
      nextMod.applyExternal(externalOpts);
    }
    try {
      const nextHash = `#m=${encodeURIComponent(moduleId)}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
    } catch {
      // ignore history API errors under restricted origins
    }
    this.updateActiveNav();
    this.renderCurrentModule();
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  },

  updateActiveNav() {
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      const isActive = btn.dataset.nav === this.currentModuleId;
      btn.classList.toggle('active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
  },

  renderCurrentModule() {
    const stage = document.getElementById('module-stage');
    const mod = this.getModule(this.currentModuleId);
    if (!stage || !mod) return;
    stage.classList.remove('fade-in');
    void stage.offsetWidth;
    mod.render(stage, this);
    stage.classList.add('fade-in');
  },

  toast(message) {
    const host = document.getElementById('toast-host');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 260);
    }, 2800);
  },

  alert(optionsOrMessage, title = 'Aviso') {
    return DialogModal.alert(optionsOrMessage, title);
  },

  confirm(optionsOrMessage, title = 'Confirmar ação') {
    return DialogModal.confirm(optionsOrMessage, title);
  },

  prompt(optionsOrMessage, defaultValue = '') {
    return DialogModal.prompt(optionsOrMessage, defaultValue);
  },
};

document.addEventListener('DOMContentLoaded', () => {
  App.boot().catch((err) => {
    console.error('Erro ao iniciar Chord & Scale Library:', err);
    const stage = document.getElementById('module-stage');
    if (stage) {
      stage.innerHTML = `
        <div class="card empty-state">
          <h3>Erro ao carregar os dados musicais</h3>
          <p class="muted-text">Para carregar os arquivos JSON modulares, execute a aplicação através de um servidor local.</p>
        </div>
      `;
    }
  });
});
