/**
 * Chromatic & Guided Guitar Tuner Modal
 * - Live microphone pitch detection (40 Hz – 1100 Hz, DC-removed autocorrelation past lag-0 lobe)
 * - Race-safe MediaStream lifecycle (never leaks mic in background)
 * - Non-destructive UI updates when locking strings or toggling Auto/Manual (no mic re-prompt!)
 * - Full keyboard accessibility (Escape, focus trap, focus restoration, keyboard string cards)
 */

import { Theory } from '../core/theory.js';
import { ChordEngine } from '../core/chordEngine.js';
import { Storage } from '../core/storage.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { escapeHtml, attachModalAccessibility } from '../core/sanitize.js';
import { icon } from './icons.js';

export const TunerModal = {
  isOpen: false,
  stream: null,
  analyser: null,
  source: null,
  rafId: null,
  listening: false,
  micStarting: false,
  micRequestId: 0,
  manualStringIdx: null, // null = Auto-detect string, 0..N-1 = locked string
  onTuningChangeCb: null,
  _cleanupModalA11y: null,
  _centeredBuf: null,
  _corrsBuf: null,
  _lastDetectedAt: 0,
  _muteDetectUntil: 0,

  open(onTuningChange = null) {
    this.onTuningChangeCb = onTuningChange;
    this.isOpen = true;
    this.manualStringIdx = null;
    this.render();
  },

  close() {
    this.micRequestId++;
    this.micStarting = false;
    this.isOpen = false;
    this.stopMic();
    if (this._cleanupModalA11y) {
      this._cleanupModalA11y();
      this._cleanupModalA11y = null;
    }
    document.getElementById('tuner-modal-overlay')?.remove();
  },

  stopMic() {
    this.listening = false;
    this.micStarting = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.source) {
      try { this.source.disconnect(); } catch {}
      this.source = null;
    }
    if (this.analyser) {
      try { this.analyser.disconnect(); } catch {}
      this.analyser = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      this.stream = null;
    }
  },

  /**
   * DC-removed normalized autocorrelation fundamental pitch detector (40 Hz – 1200 Hz).
   * Explicitly skips the lag-0 main lobe (waits for first zero crossing / dip) so low
   * guitar/7-string fundamentals (B1=61.7Hz, C2=65.4Hz, D2=73.4Hz, E2=82.4Hz) never lock at minLag.
   */
  detectPitch(buf, sampleRate) {
    const size = buf.length;
    if (!size || !sampleRate) return { freq: -1, rms: 0 };

    if (!this._centeredBuf || this._centeredBuf.length !== size) {
      this._centeredBuf = new Float32Array(size);
    }
    const centered = this._centeredBuf;

    let mean = 0;
    for (let i = 0; i < size; i++) mean += buf[i];
    mean /= size;

    let rmsSum = 0;
    for (let i = 0; i < size; i++) {
      const v = buf[i] - mean;
      centered[i] = v;
      rmsSum += v * v;
    }
    const rms = Math.sqrt(rmsSum / size);
    if (rms < 0.008) return { freq: -1, rms };

    const minLag = Math.max(8, Math.floor(sampleRate / 1200));
    const maxLag = Math.min(Math.floor(size / 2) - 1, Math.floor(sampleRate / 40));
    if (maxLag <= minLag + 2) return { freq: -1, rms };

    if (!this._corrsBuf || this._corrsBuf.length <= maxLag) {
      this._corrsBuf = new Float32Array(maxLag + 2);
    }
    const corrs = this._corrsBuf;

    const scanStart = Math.max(2, Math.floor(minLag / 4));
    for (let lag = scanStart; lag <= maxLag; lag++) {
      let corr = 0;
      let norm1 = 0;
      let norm2 = 0;
      for (let i = 0; i < size - lag; i += 2) {
        const a = centered[i];
        const b = centered[i + lag];
        corr += a * b;
        norm1 += a * a;
        norm2 += b * b;
      }
      corrs[lag] = corr / (Math.sqrt(norm1 * norm2) || 1);
    }

    // Advance past the lag-0 main lobe (first zero crossing or deep valley)
    let searchStart = minLag;
    let passedLobe = false;
    for (let lag = scanStart + 1; lag <= maxLag; lag++) {
      if (corrs[lag] <= 0) {
        passedLobe = true;
        searchStart = Math.max(minLag, lag);
        break;
      }
      if (corrs[lag] < 0.45 && corrs[lag] > corrs[lag - 1]) {
        passedLobe = true;
        searchStart = Math.max(minLag, lag);
        break;
      }
    }
    if (!passedLobe) return { freq: -1, rms };

    let maxCorr = -1;
    for (let lag = searchStart; lag <= maxLag; lag++) {
      if (corrs[lag] > maxCorr) maxCorr = corrs[lag];
    }
    if (maxCorr < 0.72) return { freq: -1, rms };

    const threshold = Math.max(0.72, maxCorr * 0.92);
    let inPeak = false;
    let peakLag = -1;
    let peakVal = -1;

    for (let lag = searchStart; lag <= maxLag; lag++) {
      const v = corrs[lag];
      if (v >= threshold) {
        inPeak = true;
        if (v > peakVal) {
          peakVal = v;
          peakLag = lag;
        }
      } else if (inPeak) {
        break;
      }
    }

    let freq = -1;
    if (peakLag > searchStart && peakLag < maxLag) {
      const y0 = corrs[peakLag - 1];
      const y1 = corrs[peakLag];
      const y2 = corrs[peakLag + 1];
      const denom = 2 * y1 - y0 - y2;
      const shift = denom !== 0 ? (y2 - y0) / (2 * denom) : 0;
      freq = sampleRate / (peakLag + shift);
    } else if (peakLag > 0) {
      freq = sampleRate / peakLag;
    }
    return { freq, rms };
  },

  matchTargetString(freq, tuning) {
    const midiFloat = 69 + 12 * Math.log2(freq / 440);
    let targetIdx = this.manualStringIdx;

    if (targetIdx === null || targetIdx < 0 || targetIdx >= tuning.strings) {
      let bestDist = Infinity;
      tuning.midi.forEach((m, idx) => {
        const d = Math.abs(midiFloat - m);
        if (d < bestDist) {
          bestDist = d;
          targetIdx = idx;
        }
      });
    }

    const targetMidi = tuning.midi[targetIdx];
    const targetFreq = Theory.midiToFreq(targetMidi);
    const cents = Math.round(1200 * Math.log2(freq / targetFreq));
    const stringNumber = tuning.strings - targetIdx;
    const targetNote = Theory.midiToNote(targetMidi, false);
    const heardNote = Theory.midiToNote(Math.round(midiFloat), false);

    let action = 'in-tune';
    let instruction = 'Corda Afinada!';
    if (cents < -4) {
      action = 'tighten';
      instruction = cents < -25 ? 'Apertar bastante a corda (muito baixa)' : 'Apertar levemente a corda (subir tom)';
    } else if (cents > 4) {
      action = 'loosen';
      instruction = cents > 25 ? 'Afrouxar bastante a corda (muito alta)' : 'Afrouxar levemente a corda (baixar tom)';
    }

    return {
      targetIdx,
      stringNumber,
      targetNote,
      targetFreq,
      heardNote,
      freq,
      cents,
      action,
      instruction,
    };
  },

  resetDisplayToIdle(overlay) {
    if (!overlay || !overlay.isConnected) return;
    const tuning = Theory.getTuning();
    const lockedStr = this.manualStringIdx !== null && this.manualStringIdx < tuning.strings
      ? {
          num: tuning.strings - this.manualStringIdx,
          note: Theory.midiToNote(tuning.midi[this.manualStringIdx], false),
          hz: Theory.midiToFreq(tuning.midi[this.manualStringIdx]),
        }
      : null;

    const targetPillEl = overlay.querySelector('#tuner-target-pill');
    const noteEl = overlay.querySelector('#tuner-note');
    const freqEl = overlay.querySelector('#tuner-freq-val');
    const targetFreqEl = overlay.querySelector('#tuner-target-freq');
    const actionEl = overlay.querySelector('#tuner-action-badge');
    const needleEl = overlay.querySelector('#tuner-needle');

    if (targetPillEl) {
      targetPillEl.textContent = lockedStr
        ? `Manual: ${lockedStr.num}ª Corda (${lockedStr.note})`
        : 'Modo Automático — toque qualquer corda';
    }
    if (noteEl) {
      noteEl.textContent = lockedStr ? lockedStr.note : '--';
      noteEl.className = 'tuner-big-note';
    }
    if (freqEl) freqEl.textContent = 'Tocada: -- Hz';
    if (targetFreqEl) {
      targetFreqEl.textContent = lockedStr ? `Alvo: ${lockedStr.hz.toFixed(1)} Hz` : 'Ref: A4 = 440.0 Hz';
    }
    if (actionEl) {
      actionEl.innerHTML = `${icon('mic', 14)}<span>${this.listening ? 'Aguardando som da corda...' : 'Ative o microfone para afinar'}</span>`;
      actionEl.className = 'tuner-action-badge';
    }
    if (needleEl) {
      needleEl.style.left = '50%';
      needleEl.className = 'tuner-needle';
    }
    overlay.querySelectorAll('.tuner-str-card').forEach((card) => card.classList.remove('detected'));
  },

  /**
   * Updates Auto/Manual buttons, active string card, and target readout WITHOUT destroying
   * the modal or interrupting the live MediaStream!
   */
  syncModeAndStringsUi(overlay) {
    if (!overlay || !overlay.isConnected) return;
    const isManual = this.manualStringIdx !== null;
    const autoBtn = overlay.querySelector('#tuner-mode-auto');
    const manBtn = overlay.querySelector('#tuner-mode-manual');
    if (autoBtn) {
      autoBtn.classList.toggle('active', !isManual);
      autoBtn.setAttribute('aria-selected', String(!isManual));
    }
    if (manBtn) {
      manBtn.classList.toggle('active', isManual);
      manBtn.setAttribute('aria-selected', String(isManual));
    }
    overlay.querySelectorAll('.tuner-str-card').forEach((card) => {
      const idx = Number(card.dataset.sidx);
      const isLocked = this.manualStringIdx === idx;
      card.classList.toggle('active', isLocked);
      card.querySelector('.tuner-str-select-btn')?.setAttribute('aria-pressed', String(isLocked));
    });
    this.resetDisplayToIdle(overlay);
  },

  renderStringsList(overlay) {
    const tuning = Theory.getTuning();
    const titleEl = overlay.querySelector('#tuner-strings-title');
    if (titleEl) titleEl.textContent = `Cordas de ${tuning.name}`;
    const row = overlay.querySelector('#tuner-strings-row');
    if (!row) return;

    row.innerHTML = tuning.midi.map((m, idx) => {
      const strNum = tuning.strings - idx;
      const isLocked = this.manualStringIdx === idx;
      const note = Theory.midiToNote(m, false);
      const hz = Theory.midiToFreq(m).toFixed(1);
      return `
        <div class="tuner-str-card ${isLocked ? 'active' : ''}" data-sidx="${idx}" data-tmidi="${m}">
          <button type="button" class="tuner-str-select-btn" data-sidx="${idx}" data-tmidi="${m}" aria-pressed="${isLocked}" aria-label="Travar ${strNum}ª corda ${note} (${hz} Hz)">
            <span class="small muted-text">${strNum}ª corda</span>
            <strong style="font-size:17px;">${escapeHtml(note)}</strong>
            <span class="mono-text" style="font-size:10.5px;color:var(--text-muted);">${hz} Hz</span>
          </button>
          <button type="button" class="btn btn-ghost btn-icon-xs tuner-ref-play" data-tmidi="${m}" title="Ouvir referência da ${strNum}ª corda" aria-label="Ouvir referência da ${strNum}ª corda (${note})">${icon('volumeOn', 12)}</button>
        </div>
      `;
    }).join('');

    const statusEl = overlay.querySelector('#tuner-status');

    row.querySelectorAll('.tuner-str-select-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.sidx);
        const locking = this.manualStringIdx !== idx;
        this.manualStringIdx = locking ? idx : null;
        this.syncModeAndStringsUi(overlay);
        if (locking && !this.listening) {
          this.playReferenceTone(Number(btn.dataset.tmidi), 1.8, 0.85, statusEl);
        }
      });
    });

    row.querySelectorAll('.tuner-ref-play').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.playReferenceTone(Number(btn.dataset.tmidi), 2.8, 0.9, statusEl);
      });
    });
  },

  playReferenceTone(midi, dur, vel, statusEl) {
    if (AudioEngine.muted) {
      if (statusEl) statusEl.textContent = 'O áudio global está silenciado. Desative o mudo no topo para ouvir o tom de referência.';
      return;
    }
    // Pause live mic pitch detection briefly so speaker output isn't misread as the guitar string
    this._muteDetectUntil = performance.now() + dur * 1000;
    AudioEngine.playNote(midi, dur, 0, vel);
  },

  async startMic(overlay) {
    const statusEl = overlay.querySelector('#tuner-status');
    const micBtn = overlay.querySelector('#tuner-mic-btn');

    if (this.listening) {
      this.micRequestId++;
      this.stopMic();
      if (micBtn) micBtn.innerHTML = `${icon('mic', 15)}<span>Ativar Microfone</span>`;
      if (statusEl) statusEl.textContent = 'Microfone pausado. Clique em Ativar Microfone ou selecione uma corda para ouvir a referência.';
      this.resetDisplayToIdle(overlay);
      return;
    }

    if (this.micStarting) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (statusEl) statusEl.textContent = 'Seu navegador bloqueou acesso ao microfone (requer HTTPS ou localhost). Use os tons de referência abaixo.';
      return;
    }

    const reqId = ++this.micRequestId;
    this.micStarting = true;
    if (micBtn) micBtn.disabled = true;
    if (statusEl) statusEl.textContent = 'Solicitando acesso ao microfone...';

    let acquiredStream = null;
    try {
      const ctx = AudioEngine.ensureContext();
      acquiredStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });

      // Guard against modal closed or superseded request while awaiting user permission
      if (!this.isOpen || !overlay.isConnected || reqId !== this.micRequestId) {
        acquiredStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
        return;
      }

      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      if (!this.isOpen || !overlay.isConnected || reqId !== this.micRequestId) {
        acquiredStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
        return;
      }

      this.stream = acquiredStream;
      this.source = ctx.createMediaStreamSource(this.stream);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = ctx.sampleRate >= 96000 ? 8192 : 4096;
      this.source.connect(this.analyser);
      this.listening = true;
      this.micStarting = false;
      this._lastDetectedAt = 0;

      if (micBtn) {
        micBtn.disabled = false;
        micBtn.innerHTML = `${icon('stop', 14)}<span>Parar Microfone</span>`;
      }
      if (statusEl) statusEl.textContent = 'Microfone ativo — toque uma corda solta próxima ao microfone.';

      const buf = new Float32Array(this.analyser.fftSize);
      const targetPillEl = overlay.querySelector('#tuner-target-pill');
      const noteEl = overlay.querySelector('#tuner-note');
      const freqEl = overlay.querySelector('#tuner-freq-val');
      const targetFreqEl = overlay.querySelector('#tuner-target-freq');
      const actionEl = overlay.querySelector('#tuner-action-badge');
      const needleEl = overlay.querySelector('#tuner-needle');
      const levelEl = overlay.querySelector('#tuner-level-bar');

      const tick = () => {
        if (!this.listening || !this.isOpen || !overlay.isConnected || !this.analyser) return;
        this.analyser.getFloatTimeDomainData(buf);
        const nowMs = performance.now();
        const { freq, rms } = nowMs < this._muteDetectUntil
          ? { freq: -1, rms: 0 }
          : this.detectPitch(buf, ctx.sampleRate);

        if (levelEl) {
          levelEl.style.width = `${Math.min(100, Math.round(rms * 600))}%`;
        }

        if (freq > 0) {
          this._lastDetectedAt = nowMs;
          const tuning = Theory.getTuning();
          const res = this.matchTargetString(freq, tuning);

          if (targetPillEl) {
            const modeTag = this.manualStringIdx !== null ? 'Manual' : 'Detectada';
            targetPillEl.textContent = `${modeTag}: ${res.stringNumber}ª Corda (${res.targetNote})`;
          }
          if (noteEl) {
            noteEl.textContent = res.heardNote;
            noteEl.className = `tuner-big-note ${res.action === 'in-tune' ? 'in-tune' : ''}`;
          }
          if (freqEl) freqEl.textContent = `Tocada: ${res.freq.toFixed(1)} Hz`;
          if (targetFreqEl) targetFreqEl.textContent = `Alvo: ${res.targetFreq.toFixed(1)} Hz (${res.cents > 0 ? '+' : ''}${res.cents}c)`;

          if (actionEl) {
            const arrow = res.action === 'tighten' ? icon('arrowUp', 14) : res.action === 'loosen' ? icon('arrowDown', 14) : icon('check', 14);
            actionEl.innerHTML = `${arrow}<span>${escapeHtml(res.instruction)}</span>`;
            actionEl.className = `tuner-action-badge ${res.action}`;
          }

          if (needleEl) {
            const clamped = Math.max(-50, Math.min(50, res.cents));
            needleEl.style.left = `${50 + clamped}%`;
            needleEl.className = `tuner-needle ${res.action === 'in-tune' ? 'in-tune' : ''}`;
          }

          overlay.querySelectorAll('.tuner-str-card').forEach((card) => {
            const idx = Number(card.dataset.sidx);
            card.classList.toggle('detected', idx === res.targetIdx && res.action === 'in-tune');
          });
        } else if (this._lastDetectedAt > 0 && nowMs - this._lastDetectedAt > 1200) {
          this._lastDetectedAt = 0;
          this.resetDisplayToIdle(overlay);
        }

        this.rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch (err) {
      if (acquiredStream) {
        acquiredStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
      }
      this.micStarting = false;
      if (micBtn) micBtn.disabled = false;
      if (statusEl && overlay.isConnected) {
        statusEl.textContent = `Não foi possível acessar o microfone (${err?.name || 'permissão negada'}). Você ainda pode ouvir o tom de referência de cada corda abaixo.`;
      }
    }
  },

  render() {
    this.stopMic();
    if (this._cleanupModalA11y) {
      this._cleanupModalA11y();
      this._cleanupModalA11y = null;
    }

    document.getElementById('tuner-modal-overlay')?.remove();
    const tuning = Theory.getTuning();
    const lockedStr = this.manualStringIdx !== null && this.manualStringIdx < tuning.strings
      ? {
          idx: this.manualStringIdx,
          num: tuning.strings - this.manualStringIdx,
          note: Theory.midiToNote(tuning.midi[this.manualStringIdx], false),
          hz: Theory.midiToFreq(tuning.midi[this.manualStringIdx]),
        }
      : null;

    const overlay = document.createElement('div');
    overlay.id = 'tuner-modal-overlay';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-card tuner-modal" role="dialog" aria-modal="true" aria-label="Afinador Cromático">
        <div class="card-header-row" style="margin-bottom:10px;">
          <h3 class="section-title icon-label">${icon('mic', 17, 'text-gold')} Afinador do Instrumento</h3>
          <button type="button" id="tuner-close" class="btn btn-ghost btn-icon-sm" aria-label="Fechar afinador">${icon('close', 16)}</button>
        </div>

        <div class="tuner-top-controls">
          <div class="pb-field">
            <label class="pb-label" for="tuner-tuning-sel">Afinação</label>
            <select id="tuner-tuning-sel" class="select-control select-sm">
              ${Theory.getTunings().map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === tuning.id ? 'selected' : ''}>${escapeHtml(t.name)} (${escapeHtml(t.short)})</option>`).join('')}
            </select>
          </div>
          <div class="segmented-tabs compact" role="tablist" aria-label="Modo de detecção">
            <button type="button" id="tuner-mode-auto" role="tab" aria-selected="${lockedStr === null}" class="seg-tab ${lockedStr === null ? 'active' : ''}">Detectar Corda (Auto)</button>
            <button type="button" id="tuner-mode-manual" role="tab" aria-selected="${lockedStr !== null}" class="seg-tab ${lockedStr !== null ? 'active' : ''}">Corda Manual</button>
          </div>
        </div>

        <div class="tuner-display">
          <div id="tuner-target-pill" class="tuner-target-pill">
            ${lockedStr ? `Manual: ${lockedStr.num}ª Corda (${escapeHtml(lockedStr.note)})` : 'Modo Automático — toque qualquer corda'}
          </div>
          <div id="tuner-note" class="tuner-big-note">${lockedStr ? escapeHtml(lockedStr.note) : '--'}</div>
          <div class="tuner-freq-row">
            <span id="tuner-freq-val">Tocada: -- Hz</span>
            <span id="tuner-target-freq">${lockedStr ? `Alvo: ${lockedStr.hz.toFixed(1)} Hz` : 'Ref: A4 = 440.0 Hz'}</span>
          </div>
          <div class="tuner-meter">
            <div class="tuner-meter-center"></div>
            <div id="tuner-needle" class="tuner-needle" style="left:50%"></div>
          </div>
          <div class="tuner-scale-labels">
            <span>-50c · Baixo (Apertar)</span><span>Afinado (0)</span><span>+50c · Alto (Afrouxar)</span>
          </div>
          <div id="tuner-action-badge" class="tuner-action-badge">
            ${icon('mic', 14)}<span>Ative o microfone para afinar</span>
          </div>
          <div class="tuner-level-wrap" title="Nível do microfone">
            <div id="tuner-level-bar" class="tuner-level-bar"></div>
          </div>
        </div>

        <div style="text-align:center;margin:14px 0;">
          <button type="button" id="tuner-mic-btn" class="btn btn-primary btn-play-toggle" style="min-width:170px;">${icon('mic', 15)}<span>Ativar Microfone</span></button>
          <p id="tuner-status" class="muted-text small" style="margin-top:8px;">Clique em uma corda abaixo para selecioná-la manualmente ou ouvir o som de referência.</p>
        </div>

        <div class="subcard">
          <div class="card-header-row" style="margin-bottom:8px;">
            <span id="tuner-strings-title" class="field-label" style="margin:0;">Cordas de ${escapeHtml(tuning.name)}</span>
            <span class="small muted-text">Clique na corda para travar · ícone de som para ouvir</span>
          </div>
          <div id="tuner-strings-row" class="tuner-strings-row"></div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.renderStringsList(overlay);

    this._cleanupModalA11y = attachModalAccessibility(overlay, {
      onClose: () => this.close(),
      initialFocusSelector: '#tuner-mic-btn',
    });

    overlay.querySelector('#tuner-close').addEventListener('click', () => this.close());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) this.close(); });
    overlay.querySelector('#tuner-mic-btn').addEventListener('click', () => this.startMic(overlay));

    overlay.querySelector('#tuner-tuning-sel').addEventListener('change', (e) => {
      const next = Theory.setTuning(e.target.value);
      Storage.savePrefs({ tuning: next.id });
      ChordEngine.clearCache();
      const globalSel = document.getElementById('global-tuning');
      if (globalSel) globalSel.value = next.id;
      this.manualStringIdx = null;
      if (this.onTuningChangeCb) this.onTuningChangeCb(next);
      // Update string cards in place without stopping or re-requesting microphone
      this.renderStringsList(overlay);
      this.syncModeAndStringsUi(overlay);
    });

    overlay.querySelector('#tuner-mode-auto').addEventListener('click', () => {
      if (this.manualStringIdx === null) return;
      this.manualStringIdx = null;
      this.syncModeAndStringsUi(overlay);
    });

    overlay.querySelector('#tuner-mode-manual').addEventListener('click', () => {
      if (this.manualStringIdx !== null) return;
      this.manualStringIdx = 0;
      this.syncModeAndStringsUi(overlay);
    });
  },
};
