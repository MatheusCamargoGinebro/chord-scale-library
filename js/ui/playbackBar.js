/**
 * Reusable Inline Playback Controls (BPM + Humanize Toggle + Cadence Selector + Visual Strumming Indicator)
 */

import { AudioEngine, CHORD_CADENCES, MELODIC_CADENCES, getPresetSteps } from '../audio/audioEngine.js';
import { RhythmEngine } from '../audio/rhythmEngine.js';
import { Storage } from '../core/storage.js';
import { escapeHtml, safeInt } from '../core/sanitize.js';
import { icon } from './icons.js';
import { renderStrumStripHTML, getCadenceLabel } from './strummingEditor.js';

let globalBpmSyncBound = false;

function ensureGlobalBpmSync() {
  if (globalBpmSyncBound) return;
  globalBpmSyncBound = true;
  RhythmEngine.subscribe((type, payload) => {
    if (type !== 'bpm') return;
    document.querySelectorAll('.inline-playback-wrap[data-pb-momentary="false"]').forEach((wrap) => {
      const r = wrap.querySelector('.pb-range');
      const n = wrap.querySelector('.pb-num');
      if (r && document.activeElement !== r) r.value = payload;
      if (n && document.activeElement !== n) n.value = payload;
    });
  });
}

export function renderPlaybackControlsHTML({
  mode = 'chord',
  bpm = RhythmEngine.bpm,
  cadence = mode === 'chord' ? AudioEngine.chordCadence : AudioEngine.melodicCadence,
  idPrefix = 'pb',
  showStrumStrip = mode === 'chord',
  customSteps = null,
  activeStep = -1,
  momentaryOnly = false,
  extraActionHtml = '',
} = {}) {
  const safeMode = mode === 'melodic' ? 'melodic' : 'chord';
  const safeBpm = safeInt(bpm, RhythmEngine.bpm || 104, 40, 220);
  const safePrefix = escapeHtml(String(idPrefix).replace(/[^a-zA-Z0-9_-]/g, ''));
  const options = safeMode === 'chord' ? CHORD_CADENCES : MELODIC_CADENCES;
  const hasCustomSteps = safeMode === 'chord' && Array.isArray(customSteps) && customSteps.length >= 2;
  const steps = hasCustomSteps ? customSteps : (safeMode === 'chord' ? getPresetSteps(cadence) : null);
  const matchedPreset = hasCustomSteps
    ? CHORD_CADENCES.find((c) => c.steps.join(',') === customSteps.join(','))
    : null;
  const effectiveSelCadence = hasCustomSteps ? (matchedPreset?.id || '__custom__') : cadence;
  const humanOn = AudioEngine.humanize;

  return `
    <div class="inline-playback-wrap" data-pb-mode="${safeMode}" data-pb-momentary="${momentaryOnly ? 'true' : 'false'}">
      <div class="inline-playback-bar">
        <div class="pb-field">
          <label class="pb-label" for="${safePrefix}-bpm">${icon('metronome', 13)} BPM</label>
          <div class="pb-bpm-group">
            <input type="range" id="${safePrefix}-bpm-range" class="pb-range" min="40" max="220" value="${safeBpm}" aria-label="Andamento em BPM">
            <input type="number" id="${safePrefix}-bpm" class="pb-num mono-text" min="40" max="220" value="${safeBpm}" aria-label="Valor de BPM">
          </div>
        </div>
        <div class="pb-field">
          <label class="pb-label" for="${safePrefix}-cadence">${icon('sliders', 13)} Cadência</label>
          <select id="${safePrefix}-cadence" class="select-control select-xs">
            ${effectiveSelCadence === '__custom__' ? `<option value="__custom__" selected>${escapeHtml(getCadenceLabel(customSteps))} (${customSteps.length}p)</option>` : ''}
            ${options.map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === effectiveSelCadence ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
          </select>
        </div>
        <div class="pb-field">
          <button type="button" id="${safePrefix}-humanize" class="btn ${humanOn ? 'btn-gold-active' : 'btn-ghost'} btn-xs pb-humanize-btn" aria-pressed="${humanOn}" title="Ativar micro-variações orgânicas de tempo e dinâmica para soar mais humano">
            ${icon('activity', 13)}<span>Humanizar</span>
          </button>
        </div>
        ${extraActionHtml ? `<div class="pb-field">${extraActionHtml}</div>` : ''}
      </div>
      ${showStrumStrip && steps ? `
        <div class="pb-strum-row">
          <span class="pb-label" style="min-width:68px;">Levada</span>
          ${renderStrumStripHTML(steps, { activeStep, stripId: `${safePrefix}-strum-strip` })}
        </div>
      ` : ''}
    </div>
  `;
}

export function highlightStrumStep(container, idPrefix, stepIdx) {
  const safePrefix = String(idPrefix).replace(/[^a-zA-Z0-9_-]/g, '');
  const strip = container.querySelector(`#${safePrefix}-strum-strip`);
  if (!strip) return;
  strip.querySelectorAll('.strum-cell').forEach((el) => {
    el.classList.toggle('is-now', Number(el.dataset.sstep) === stepIdx);
  });
}

export function syncAllHumanizeButtons() {
  const on = AudioEngine.humanize;
  document.querySelectorAll('.pb-humanize-btn, #studio-humanize-btn, #jam-tog-humanize').forEach((btn) => {
    btn.classList.toggle('btn-gold-active', on);
    btn.classList.toggle('btn-ghost', !on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

export function bindPlaybackControls(container, {
  mode = 'chord',
  idPrefix = 'pb',
  momentaryOnly = false,
  onBpmChange = null,
  onCadenceChange = null,
} = {}) {
  ensureGlobalBpmSync();
  const safePrefix = String(idPrefix).replace(/[^a-zA-Z0-9_-]/g, '');
  const rangeEl = container.querySelector(`#${safePrefix}-bpm-range`);
  const numEl = container.querySelector(`#${safePrefix}-bpm`);
  const cadEl = container.querySelector(`#${safePrefix}-cadence`);
  const humEl = container.querySelector(`#${safePrefix}-humanize`);

  const parseBpm = (val) => {
    const raw = String(val ?? '').trim();
    if (!raw) return 100;
    const n = Number(raw);
    if (!Number.isFinite(n)) return 100;
    return Math.max(40, Math.min(220, Math.round(n)));
  };

  const applyBpm = (val, { commit = true } = {}) => {
    const clean = parseBpm(val);
    if (rangeEl) rangeEl.value = clean;
    if (numEl) numEl.value = clean;
    if (!momentaryOnly) {
      RhythmEngine.setBpm(clean);
      if (commit) Storage.savePrefs({ bpm: clean });
    }
    if (commit && onBpmChange) onBpmChange(clean);
  };

  // On drag ('input'), update UI & live BPM smoothly without hammering localStorage or restarting playback every pixel
  rangeEl?.addEventListener('input', (e) => applyBpm(e.target.value, { commit: false }));
  rangeEl?.addEventListener('change', (e) => applyBpm(e.target.value, { commit: true }));
  numEl?.addEventListener('change', (e) => applyBpm(e.target.value, { commit: true }));

  humEl?.addEventListener('click', () => {
    const on = AudioEngine.toggleHumanize();
    if (!momentaryOnly) Storage.savePrefs({ humanize: on });
    syncAllHumanizeButtons();
  });

  cadEl?.addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === '__custom__') return;
    if (mode === 'chord') {
      if (!momentaryOnly) AudioEngine.setChordCadence(val);
      const strip = container.querySelector(`#${safePrefix}-strum-strip`);
      if (strip) {
        const wrapper = strip.parentElement;
        if (wrapper) {
          wrapper.innerHTML = `<span class="pb-label" style="min-width:68px;">Levada</span>${renderStrumStripHTML(getPresetSteps(val), { stripId: `${safePrefix}-strum-strip` })}`;
        }
      }
    } else {
      if (!momentaryOnly) AudioEngine.setMelodicCadence(val);
    }
    if (onCadenceChange) onCadenceChange(val);
  });
}
