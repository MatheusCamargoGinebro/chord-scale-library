/**
 * Visual Strumming Pattern Indicator & Momentary Per-Chord Cadence Customizer
 * - Supports variable step/beat counts per chord (2..16 eighth-note steps, i.e., 1 to 8 beats)
 * - Shows dynamic beat labels (1 e 2 e 3 e 4 e 5 e 6 e 7 e 8 e) with SVG stroke icons
 * - Live active-step pulse synced with AudioEngine playback
 * - Allows per-chord stroke customization, step/beat count +/- adjustment, momentary BPM, and replicate
 */

import { CHORD_CADENCES, STEP_STROKES } from '../audio/audioEngine.js';
import { icon } from './icons.js';

export function getBeatLabel(stepIdx) {
  return stepIdx % 2 === 0 ? String(Math.floor(stepIdx / 2) + 1) : 'e';
}

export function formatStepsSummary(steps) {
  const len = (steps || []).length || 8;
  const beats = len / 2;
  const beatStr = Number.isInteger(beats) ? `${beats}t` : `${beats.toFixed(1)}t`;
  return `${len} batidas (${beatStr})`;
}

/**
 * Safely resizes a chord's cadence step array (clamped 2..16 eighth-note steps).
 * When extending, adds musical pulse ('D' on downbeats, '-' on offbeats) so the new beats are immediately editable & audible.
 */
export function resizeCadenceSteps(steps, targetLen) {
  const cleanLen = Math.max(2, Math.min(16, Math.round(targetLen)));
  const out = (steps || []).slice(0, cleanLen);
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

/**
 * Returns the preset label matching a step pattern, or "Cadência Custom" if user-edited or custom length.
 */
export function getCadenceLabel(steps) {
  const sig = (steps || []).join(',');
  const match = CHORD_CADENCES.find((c) => c.steps.join(',') === sig);
  if (match) return match.label;
  const len = (steps || []).length;
  return len && len !== 8 ? `Custom (${len}p)` : 'Cadência Custom';
}

/**
 * Inline compact icon-only cadence preview (shown next to section chord summary when uniform).
 */
export function renderInlineCadenceIconsHTML(steps) {
  return `
    <span class="inline-cadence-icons" title="Cadência do trecho: ${getCadenceLabel(steps)}">
      ${steps.map((code, i) => `
        <span class="ici-step ${code === '-' ? 'is-rest' : ''}" data-ic-step="${i}">${strokeDisplayHTML(code)}</span>
      `).join('')}
    </span>
  `;
}

/**
 * Stage Mode per-chord cadence box shown right below each chord diagram,
 * displaying the cadence name and live-highlighted rhythm indicator (supports 2..16 steps).
 */
export function renderStageCadenceBoxHTML(steps, { activeStep = -1, cardKey = '' } = {}) {
  const label = getCadenceLabel(steps);
  return `
    <div class="stage-cadence-box" data-stage-cad-key="${cardKey}">
      <div class="stage-cad-label">${label}</div>
      <div class="mini-strum-strip" style="--ms-cols:${Math.min(8, Math.max(2, steps.length))}">
        ${steps.map((code, i) => `
          <div class="mini-strum-cell ${code === '-' ? 'is-rest' : ''} ${activeStep === i ? 'is-now' : ''}" data-ms-step="${i}">
            <span class="mini-beat">${getBeatLabel(i)}</span>
            ${strokeDisplayHTML(code)}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

/**
 * Compact read-only visual strumming strip (for inline playback bars & chord cards).
 */
export function renderStrumStripHTML(steps, { activeStep = -1, stripId = '' } = {}) {
  return `
    <div class="strum-strip" ${stripId ? `id="${stripId}"` : ''} aria-label="Padrão visual da levada">
      ${steps.map((code, i) => `
        <div class="strum-cell ${code === '-' ? 'is-rest' : ''} ${activeStep === i ? 'is-now' : ''}" data-sstep="${i}">
          <span class="strum-beat">${getBeatLabel(i)}</span>
          ${strokeDisplayHTML(code)}
        </div>
      `).join('')}
    </div>
  `;
}

/**
 * Full Interactive Momentary Cadence Editor for a specific chord (in Progressions or Composer).
 * Now includes variable step/beat count control (2..16 steps) so each chord can have more or fewer beats!
 */
export function renderChordCadenceEditorHTML({
  chordLabel,
  steps,
  bpm,
  activeStep = -1,
  canReplicate = true,
  replicateLabel = 'Replicar para todos',
  editorId = 'cadence-editor',
}) {
  const len = steps.length;
  return `
    <div class="cadence-editor-panel subcard" id="${editorId}">
      <div class="cadence-editor-head">
        <div>
          <strong class="icon-label">${icon('sliders', 14)} Editar Cadência de <span class="text-gold">${chordLabel}</span></strong>
          <span class="badge badge-muted" style="margin-left:6px;">Alteração momentânea (não salva)</span>
        </div>
        <div class="action-bar">
          ${canReplicate ? `<button type="button" class="btn btn-secondary btn-xs ce-replicate">${icon('copy', 12)} ${replicateLabel}</button>` : ''}
          <button type="button" class="btn btn-ghost btn-xs ce-close">${icon('close', 12)} Fechar</button>
        </div>
      </div>

      <div class="cadence-editor-row">
        <div class="pb-field">
          <label class="pb-label">${icon('metronome', 13)} BPM da Cadência</label>
          <div class="pb-bpm-group">
            <input type="range" class="pb-range ce-bpm-range" min="40" max="220" value="${bpm}">
            <input type="number" class="pb-num mono-text ce-bpm-num" min="40" max="220" value="${bpm}">
          </div>
        </div>

        <div class="pb-field">
          <label class="pb-label">Duração deste Acorde</label>
          <div class="ce-steps-stepper">
            <button type="button" class="btn btn-ghost btn-xs ce-steps-adj" data-delta="-2" ${len <= 2 ? 'disabled' : ''} title="Remover 2 batidas (-1 tempo)">-2</button>
            <button type="button" class="btn btn-ghost btn-xs ce-steps-adj" data-delta="-1" ${len <= 2 ? 'disabled' : ''} title="Remover 1 batida">-1</button>
            <span class="badge badge-gold mono-text ce-steps-badge">${formatStepsSummary(steps)}</span>
            <button type="button" class="btn btn-ghost btn-xs ce-steps-adj" data-delta="1" ${len >= 16 ? 'disabled' : ''} title="Adicionar 1 batida">+1</button>
            <button type="button" class="btn btn-ghost btn-xs ce-steps-adj" data-delta="2" ${len >= 16 ? 'disabled' : ''} title="Adicionar 2 batidas (+1 tempo)">+2</button>
          </div>
        </div>

        <div class="pb-field">
          <label class="pb-label">Base Rápida</label>
          <select class="select-control select-xs ce-preset-sel">
            <option value="">Aplicar preset neste acorde...</option>
            ${CHORD_CADENCES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}
          </select>
        </div>

        <button type="button" class="btn btn-primary btn-xs ce-preview">${icon('play', 12)} Testar Acorde</button>
      </div>

      <p class="small muted-text" style="margin:8px 0 6px;">Clique em cada batida abaixo para alternar o toque, ou ajuste acima quantas batidas este acorde terá (2 a 16 passos):</p>

      <div class="strum-editor-grid">
        ${steps.map((code, i) => `
          <button type="button" class="strum-edit-btn ${code === '-' ? 'is-rest' : ''} stroke-type-${code.toLowerCase()} ${activeStep === i ? 'is-now' : ''}" data-ce-step="${i}" title="Clique para alternar batida no tempo ${getBeatLabel(i)}">
            <span class="strum-beat">${getBeatLabel(i)}</span>
            ${strokeDisplayHTML(code)}
            <span class="strum-code-lbl">${STEP_STROKES.find((s) => s.code === code)?.label || 'Pausa'}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}
