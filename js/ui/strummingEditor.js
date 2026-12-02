/**
 * Visual Strumming Pattern Indicator & Per-Chord Cadence Customizer
 * XSS-safe, null-safe step handling, clean CSS class names, and full form label association.
 */

import { CHORD_CADENCES, STEP_STROKES } from '../audio/audioEngine.js';
import { escapeHtml, safeInt } from '../core/sanitize.js';
import { icon } from './icons.js';

function safeSteps(steps) {
  return Array.isArray(steps) && steps.length ? steps.map((s) => (typeof s === 'string' ? s : '-')) : ['D', '-', 'D', 'U', '-', 'U', 'D', 'U'];
}

function strokeCssClass(code) {
  const c = String(code || '-');
  if (c === '-') return 'stroke-type-rest';
  return `stroke-type-${c.toLowerCase().replace(/[^a-z0-9]/g, '') || 'rest'}`;
}

export function getBeatLabel(stepIdx) {
  return stepIdx % 2 === 0 ? String(Math.floor(stepIdx / 2) + 1) : 'e';
}

export function formatStepsSummary(steps) {
  const len = (Array.isArray(steps) ? steps.length : 0) || 8;
  const beats = len / 2;
  const beatStr = Number.isInteger(beats) ? `${beats}t` : `${beats.toFixed(1)}t`;
  return `${len} batidas (${beatStr})`;
}

export function resizeCadenceSteps(steps, targetLen) {
  const cleanLen = Math.max(2, Math.min(16, Math.round(Number(targetLen) || 8)));
  const out = (Array.isArray(steps) ? steps : []).slice(0, cleanLen);
  while (out.length < cleanLen) {
    out.push(out.length % 2 === 0 ? 'D' : '-');
  }
  return out;
}

export function strokeDisplayHTML(code) {
  if (code === 'D') return `<span class="stroke-glyph stroke-d" title="Para Baixo">${icon('arrowDown', 13)}</span>`;
  if (code === 'U') return `<span class="stroke-glyph stroke-u" title="Para Cima">${icon('arrowUp', 13)}</span>`;
  if (code === 'PM') return `<span class="stroke-glyph stroke-pm" title="Palm Mute">PM</span>`;
  if (code === 'ARP') return `<span class="stroke-glyph stroke-arp" title="Dedilhado">Arp</span>`;
  if (code === 'X') return `<span class="stroke-glyph stroke-x" title="Abafado">${icon('close', 12)}</span>`;
  return `<span class="stroke-glyph stroke-rest" title="Pausa">·</span>`;
}

export function cycleStroke(currentCode) {
  const idx = STEP_STROKES.findIndex((s) => s.code === currentCode);
  return STEP_STROKES[(idx + 1) % STEP_STROKES.length].code;
}

export function getCadenceLabel(steps) {
  const list = Array.isArray(steps) ? steps : [];
  const sig = list.join(',');
  const match = CHORD_CADENCES.find((c) => c.steps.join(',') === sig);
  if (match) return match.label;
  const len = list.length;
  return len && len !== 8 ? `Custom (${len}p)` : 'Cadência Custom';
}

export function renderInlineCadenceIconsHTML(steps) {
  const list = safeSteps(steps);
  return `
    <span class="inline-cadence-icons" title="Cadência do trecho: ${escapeHtml(getCadenceLabel(list))}">
      ${list.map((code, i) => `
        <span class="ici-step ${code === '-' ? 'is-rest' : ''}" data-ic-step="${i}">${strokeDisplayHTML(code)}</span>
      `).join('')}
    </span>
  `;
}

export function renderStageCadenceBoxHTML(steps, { activeStep = -1, cardKey = '' } = {}) {
  const list = safeSteps(steps);
  const label = getCadenceLabel(list);
  return `
    <div class="stage-cadence-box" data-stage-cad-key="${escapeHtml(cardKey)}">
      <div class="stage-cad-label">${escapeHtml(label)}</div>
      <div class="mini-strum-strip" style="--ms-cols:${Math.min(8, Math.max(2, list.length))}">
        ${list.map((code, i) => `
          <div class="mini-strum-cell ${code === '-' ? 'is-rest' : ''} ${activeStep === i ? 'is-now' : ''}" data-ms-step="${i}">
            <span class="mini-beat">${getBeatLabel(i)}</span>
            ${strokeDisplayHTML(code)}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

export function renderStrumStripHTML(steps, { activeStep = -1, stripId = '' } = {}) {
  const list = safeSteps(steps);
  return `
    <div class="strum-strip" ${stripId ? `id="${escapeHtml(stripId)}"` : ''} aria-label="Padrão visual da levada">
      ${list.map((code, i) => `
        <div class="strum-cell ${code === '-' ? 'is-rest' : ''} ${activeStep === i ? 'is-now' : ''}" data-sstep="${i}">
          <span class="strum-beat">${getBeatLabel(i)}</span>
          ${strokeDisplayHTML(code)}
        </div>
      `).join('')}
    </div>
  `;
}

export function renderChordCadenceEditorHTML({
  chordLabel,
  steps,
  bpm,
  activeStep = -1,
  canReplicate = true,
  replicateLabel = 'Replicar para todos',
  editorId = 'cadence-editor',
  durationLabel = 'Duração deste Acorde',
  previewLabel = 'Testar Acorde',
  presetPlaceholder = 'Aplicar preset...',
} = {}) {
  const list = safeSteps(steps);
  const len = list.length;
  const safeId = escapeHtml(String(editorId || 'cadence-editor').replace(/[^a-zA-Z0-9_-]/g, ''));
  const safeBpm = safeInt(bpm, 104, 40, 220);

  return `
    <div class="cadence-editor-panel subcard" id="${safeId}">
      <div class="cadence-editor-head">
        <div>
          <strong class="icon-label">${icon('sliders', 14)} Editar Cadência de <span class="text-gold">${escapeHtml(chordLabel)}</span></strong>
        </div>
        <div class="action-bar">
          ${canReplicate ? `<button type="button" class="btn btn-secondary btn-xs ce-replicate">${icon('copy', 12)} ${escapeHtml(replicateLabel)}</button>` : ''}
          <button type="button" class="btn btn-ghost btn-xs ce-close">${icon('close', 12)} Fechar</button>
        </div>
      </div>

      <div class="cadence-editor-row">
        <div class="pb-field">
          <label class="pb-label" for="${safeId}-bpm-num">${icon('metronome', 13)} BPM da Cadência</label>
          <div class="pb-bpm-group">
            <input type="range" id="${safeId}-bpm-range" class="pb-range ce-bpm-range" min="40" max="220" value="${safeBpm}" aria-label="BPM da cadência">
            <input type="number" id="${safeId}-bpm-num" class="pb-num mono-text ce-bpm-num" min="40" max="220" value="${safeBpm}" aria-label="Valor de BPM da cadência">
          </div>
        </div>

        <div class="pb-field">
          <span class="pb-label">${escapeHtml(durationLabel)}</span>
          <div class="ce-steps-stepper">
            <button type="button" class="btn btn-ghost btn-xs ce-steps-adj" data-delta="-2" ${len <= 2 ? 'disabled' : ''} title="Remover 2 batidas (-1 tempo)">-2</button>
            <button type="button" class="btn btn-ghost btn-xs ce-steps-adj" data-delta="-1" ${len <= 2 ? 'disabled' : ''} title="Remover 1 batida">-1</button>
            <span class="badge badge-gold mono-text ce-steps-badge">${formatStepsSummary(list)}</span>
            <button type="button" class="btn btn-ghost btn-xs ce-steps-adj" data-delta="1" ${len >= 16 ? 'disabled' : ''} title="Adicionar 1 batida">+1</button>
            <button type="button" class="btn btn-ghost btn-xs ce-steps-adj" data-delta="2" ${len >= 16 ? 'disabled' : ''} title="Adicionar 2 batidas (+1 tempo)">+2</button>
          </div>
        </div>

        <div class="pb-field">
          <label class="pb-label" for="${safeId}-preset">Base Rápida</label>
          <select id="${safeId}-preset" class="select-control select-xs ce-preset-sel">
            <option value="">${escapeHtml(presetPlaceholder)}</option>
            ${CHORD_CADENCES.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`).join('')}
          </select>
        </div>

        <button type="button" class="btn btn-primary btn-xs ce-preview">${icon('play', 12)} ${escapeHtml(previewLabel)}</button>
      </div>

      <p class="small muted-text" style="margin:8px 0 6px;">Clique em cada batida abaixo para alternar o toque, ou ajuste acima quantas batidas serão tocadas (2 a 16 passos):</p>

      <div class="strum-editor-grid">
        ${list.map((code, i) => `
          <button type="button" class="strum-edit-btn ${code === '-' ? 'is-rest' : ''} ${strokeCssClass(code)} ${activeStep === i ? 'is-now' : ''}" data-ce-step="${i}" title="Clique para alternar batida no tempo ${getBeatLabel(i)}">
            <span class="strum-beat">${getBeatLabel(i)}</span>
            ${strokeDisplayHTML(code)}
            <span class="strum-code-lbl">${escapeHtml(STEP_STROKES.find((s) => s.code === code)?.label || 'Pausa')}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}
