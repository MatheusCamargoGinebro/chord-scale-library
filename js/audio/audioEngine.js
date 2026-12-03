/**
 * Advanced Multi-Engine Web Audio Synthesizer — Chord & Scale Library
 *
 * High-performance, zero-stutter audio architecture:
 * 1. Physical Modeling Engine (Extended Karplus-Strong with 3-semitone anchor bank,
 *    24kHz synthesis, fractional-delay tuning, pick-position comb & soft pick attack).
 * 2. Persistent Shared Tone FX Bus (Tube Overdrive + Acoustic Body / Amp Cabinet EQ)
 *    rebuilt only on tone switch — zero per-note filter/WaveShaper leaks.
 * 3. Lightweight Algorithmic Stereo Room Ambience (zero heavy ConvolverNode stalls).
 * 4. 7 Digital Synthesizer Engines (Rhodes FM, Analog Pad, EDM Pluck, DX7 Bell,
 *    Hammond B3 Organ, Lo-Fi Tape Keys, 8-Bit Chiptune) + Polyphony Voice Manager.
 */

import { Theory } from '../core/theory.js';

export const TONE_PRESETS = [
  // --- Acústicos & Orgânicos (Modelagem Física Karplus-Strong) ---
  { id: 'nylon', name: 'Violão Nylon (Clássico)', group: 'Acústicos & Orgânicos', engine: 'ks', brightness: 0.42, damping: 0.9958, pickPos: 0.28, body: 'nylon', reverb: 0.24, drive: 0 },
  { id: 'acoustic', name: 'Violão Aço (Folk)', group: 'Acústicos & Orgânicos', engine: 'ks', brightness: 0.72, damping: 0.9964, pickPos: 0.16, body: 'steel', reverb: 0.20, drive: 0 },
  { id: 'twelve_string', name: 'Violão 12 Cordas', group: 'Acústicos & Orgânicos', engine: 'ks12', brightness: 0.78, damping: 0.9966, pickPos: 0.14, body: 'steel', reverb: 0.26, drive: 0 },
  { id: 'clean', name: 'Guitarra Clean (Strat)', group: 'Acústicos & Orgânicos', engine: 'ks', brightness: 0.68, damping: 0.9972, pickPos: 0.20, body: 'fender', reverb: 0.18, drive: 0 },
  { id: 'jazz', name: 'Jazz Hollowbody', group: 'Acústicos & Orgânicos', engine: 'ks', brightness: 0.32, damping: 0.9960, pickPos: 0.36, body: 'jazz', reverb: 0.22, drive: 0 },
  { id: 'overdrive', name: 'Blues Crunch (Valvulado)', group: 'Acústicos & Orgânicos', engine: 'ks', brightness: 0.74, damping: 0.9975, pickPos: 0.15, body: 'cab', reverb: 0.15, drive: 14 },
  { id: 'metal_lead', name: 'Rock / Metal High-Gain', group: 'Acústicos & Orgânicos', engine: 'ks', brightness: 0.85, damping: 0.9980, pickPos: 0.11, body: 'metal', reverb: 0.12, drive: 34 },
  { id: 'bass_finger', name: 'Baixo Elétrico (Finger)', group: 'Acústicos & Orgânicos', engine: 'ks', brightness: 0.35, damping: 0.9968, pickPos: 0.30, body: 'bass', reverb: 0.08, drive: 0, octaveShift: -12 },

  // --- Especiais & Modulados ---
  { id: 'chorus_dream', name: 'Clean Chorus Ambient', group: 'Modulados & Especiais', engine: 'ks', brightness: 0.70, damping: 0.9976, pickPos: 0.22, body: 'fender', reverb: 0.38, chorus: true, drive: 0 },
  { id: 'tremolo_surf', name: 'Vintage Surf Tremolo', group: 'Modulados & Especiais', engine: 'ks', brightness: 0.76, damping: 0.9970, pickPos: 0.14, body: 'fender', reverb: 0.36, tremolo: true, drive: 4 },
  { id: 'harp_pluck', name: 'Harpa / Koto Acústico', group: 'Modulados & Especiais', engine: 'ks', brightness: 0.62, damping: 0.9978, pickPos: 0.42, body: 'harp', reverb: 0.35, drive: 0 },

  // --- Digitais & Sintetizadores ---
  { id: 'epiano', name: 'Rhodes / Piano Elétrico', group: 'Digitais & Sintetizadores', engine: 'fm_epiano', reverb: 0.24 },
  { id: 'synth_pad', name: 'Synth Pad Analógico', group: 'Digitais & Sintetizadores', engine: 'analog_pad', reverb: 0.38 },
  { id: 'synth_pluck', name: 'Synth Pluck (EDM)', group: 'Digitais & Sintetizadores', engine: 'synth_pluck', reverb: 0.22 },
  { id: 'fm_bell', name: 'FM Crystal Bell (DX7)', group: 'Digitais & Sintetizadores', engine: 'fm_bell', reverb: 0.34 },
  { id: 'organ_b3', name: 'Órgão Hammond B3', group: 'Digitais & Sintetizadores', engine: 'organ_b3', reverb: 0.18 },
  { id: 'lofi_keys', name: 'Lo-Fi Tape Keys', group: 'Digitais & Sintetizadores', engine: 'lofi_keys', reverb: 0.26 },
  { id: 'chiptune', name: '8-Bit Chiptune (Retro)', group: 'Digitais & Sintetizadores', engine: 'chiptune', reverb: 0.05 },
];

export const CHORD_CADENCES = [
  { id: 'down', label: 'Para Baixo', steps: ['D', '-', '-', '-', '-', '-', '-', '-'] },
  { id: 'up', label: 'Para Cima', steps: ['U', '-', '-', '-', '-', '-', '-', '-'] },
  { id: 'down_up', label: 'Cima / Baixo (Pop-Rock)', steps: ['D', '-', 'D', 'U', '-', 'U', 'D', 'U'] },
  { id: 'palm_mute', label: 'Palm Mute (Rock/Metal)', steps: ['PM', 'PM', 'PM', 'PM', 'PM', 'PM', 'PM', 'PM'] },
  { id: 'arpeggio', label: 'Dedilhado / Arpejo', steps: ['ARP', 'ARP', 'ARP', 'ARP', 'ARP', 'ARP', 'ARP', 'ARP'] },
  { id: 'skank', label: 'Contratempo (Funk/Reggae)', steps: ['-', 'X', '-', 'U', '-', 'X', '-', 'U'] },
  { id: 'bossa', label: 'Sincopado (Bossa/Jazz)', steps: ['D', '-', 'U', 'D', '-', 'U', '-', 'U'] },
];

export const MELODIC_CADENCES = [
  { id: 'asc_desc', label: 'Subindo e Descendo' },
  { id: 'asc', label: 'Ascendente' },
  { id: 'desc', label: 'Descendente' },
  { id: 'palm_mute', label: 'Palm Mute (Palhetada)' },
  { id: 'legato', label: 'Legato (Ligado Suave)' },
  { id: 'alternate_thirds', label: 'Salto em Terças' },
];

export const STEP_STROKES = [
  { code: 'D', short: '↓', label: 'Baixo' },
  { code: 'U', short: '↑', label: 'Cima' },
  { code: 'PM', short: 'PM', label: 'Palm Mute' },
  { code: 'ARP', short: 'Arp', label: 'Dedilhado' },
  { code: 'X', short: '×', label: 'Abafado' },
  { code: '-', short: '·', label: 'Pausa' },
];

export function getPresetSteps(cadenceId) {
  const found = CHORD_CADENCES.find((c) => c.id === cadenceId) || CHORD_CADENCES[2];
  return found.steps.slice();
}

export function getTonePreset(id) {
  return TONE_PRESETS.find((t) => t.id === id) || TONE_PRESETS[1];
}

const KS_SYNTH_SAMPLE_RATE = 24000; // Nyquist 12kHz — well above guitar body rolloff, 2x faster & lighter
const MAX_ACTIVE_VOICES = 20;
const SCHEDULE_LOOKAHEAD_SEC = 0.018;

/**
 * Pure-JS Extended Karplus-Strong Physical Plucked String Synthesizer.
 * Branch-wrapped ring buffer (zero modulo divisions in hot loop) with exact
 * fractional-delay phase compensation (< 0.5 cents pitch accuracy across all frets).
 */
export function synthesizeKarplusStrongSamples(freq, sampleRate, durationSec, {
  brightness = 0.65,
  damping = 0.9964,
  pickPos = 0.18,
  palmMute = false,
  legato = false,
} = {}) {
  const safeFreq = Math.max(28, Math.min(4200, freq));
  const totalSamples = Math.max(128, Math.floor(sampleRate * durationSec));
  const out = new Float32Array(totalSamples);

  const pitchFactor = Math.min(1, Math.max(0, (safeFreq - 80) / 700));
  const decay = palmMute
    ? Math.min(0.955, 0.945 - pitchFactor * 0.03)
    : damping - pitchFactor * 0.0022;
  const blend = palmMute ? 0.25 : (0.36 + brightness * 0.34);
  const oneMinusBlend = 1 - blend;

  // Compensate for both the 2-point averaging filter phase shift AND the extra palm-mute IIR group delay (~1.222 samples)
  const pmGroupDelay = palmMute ? (0.55 / 0.45) : 0;
  const compensatedPeriod = Math.max(8, (sampleRate / safeFreq) + oneMinusBlend - pmGroupDelay);
  const N = Math.max(8, Math.floor(compensatedPeriod));
  const frac = compensatedPeriod - N;
  const oneMinusFrac = 1 - frac;
  const L = N + 1;

  // 1. Exciter: warm shaped noise burst + pluck body impulse
  const ring = new Float32Array(L);
  let lp = 0;
  const excAlpha = palmMute ? 0.18 : (0.14 + brightness * 0.62);
  let seed = ((Math.round(safeFreq * 100) * 1664525 + 1013904223) >>> 0) || 1234567;
  for (let i = 0; i < L; i++) {
    // Fast deterministic LCG noise (faster than Math.random & consistent attack!)
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 2147483648) - 1;
    lp = lp + excAlpha * (white - lp);
    const tri = 1 - Math.abs((2 * i) / L - 1);
    ring[i] = lp * 0.78 + (tri - 0.5) * 0.45;
  }

  // Remove DC offset from exciter
  let mean = 0;
  for (let i = 0; i < L; i++) mean += ring[i];
  mean /= L;
  for (let i = 0; i < L; i++) ring[i] -= mean;

  // 2. Pick-position comb filter (models where along the string the pick/finger strikes)
  const pickDelay = Math.max(1, Math.min(L - 1, Math.round(L * pickPos)));
  const combed = new Float32Array(L);
  for (let i = 0; i < L; i++) {
    let pIdx = i + pickDelay;
    if (pIdx >= L) pIdx -= L;
    combed[i] = ring[i] - 0.68 * ring[pIdx];
  }
  ring.set(combed);

  // 3. Karplus-Strong feedback loop (zero modulo ops in hot loop)
  let idx = 0;
  let prev = 0;
  const attackSamples = Math.max(1, Math.floor(sampleRate * (legato ? 0.022 : 0.0028)));
  const fadeOutSamples = Math.min(900, Math.floor(totalSamples * 0.25));
  const fadeOutStart = totalSamples - fadeOutSamples;

  let peak = 0;
  for (let i = 0; i < totalSamples; i++) {
    let nextIdx = idx + 1;
    if (nextIdx === L) nextIdx = 0;
    let nextIdx2 = nextIdx + 1;
    if (nextIdx2 === L) nextIdx2 = 0;

    const curr = ring[idx] * frac + ring[nextIdx] * oneMinusFrac;
    const next = ring[nextIdx] * frac + ring[nextIdx2] * oneMinusFrac;

    const filtered = decay * (blend * curr + oneMinusBlend * next);
    const sampleOut = palmMute ? (0.45 * filtered + 0.55 * prev) : filtered;
    prev = sampleOut;
    ring[idx] = sampleOut;

    let env = 1;
    if (i < attackSamples) env = i / attackSamples;
    else if (i > fadeOutStart) env = (totalSamples - i) / fadeOutSamples;

    const val = curr * env;
    out[i] = val;
    const absV = val < 0 ? -val : val;
    if (absV > peak) peak = absV;
    idx = nextIdx;
  }

  // Normalize peak softly so every string has consistent musical presence
  if (peak > 0.0001) {
    const norm = 0.85 / peak;
    for (let i = 0; i < totalSamples; i++) out[i] *= norm;
  }

  return out;
}

class GuitarAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.dryGain = null;
    this.reverbSend = null;
    this.reverbGain = null;
    this.compressor = null;

    // Persistent shared Tone FX bus (rebuilt ONLY on setTone, never per note!)
    this.toneBusInput = null;
    this.toneBusNodes = [];
    this.toneBusToneId = null;
    this.synthBusInput = null;
    this.muteNoiseBuffer = null;

    this.tone = 'acoustic';
    this.volume = 0.76;
    this.muted = false;
    this.humanize = false;
    this.humanDriftMs = 0;
    this.humanizeListeners = new Set();
    this.activeTimers = new Set();
    this.activeVoices = [];
    this.isLooping = false;
    this.chordCadence = 'down_up';
    this.melodicCadence = 'asc_desc';
    this.playbackSessionId = 0;
    this.ksBufferCache = new Map(); // Bounded LRU cache of synthesized KS anchor AudioBuffers
    this.tubeCurveCache = new Map();
  }

  setHumanize(enabled) {
    this.humanize = Boolean(enabled);
    if (!this.humanize) this.humanDriftMs = 0;
    this.humanizeListeners.forEach((fn) => {
      try { fn(this.humanize); } catch {}
    });
  }

  toggleHumanize() {
    this.setHumanize(!this.humanize);
    return this.humanize;
  }

  subscribeHumanize(fn) {
    this.humanizeListeners.add(fn);
    return () => this.humanizeListeners.delete(fn);
  }

  /**
   * Generates organic, subtle human micro-timing variation (smooth breathing drift + soft groove jitter).
   * Always returns 0 when humanize is disabled.
   */
  getHumanizeDelayMs(stepDurMs = 250) {
    if (!this.humanize) return 0;
    // Gentle random-walk tempo breathing (clamped to +/-13ms)
    this.humanDriftMs = Math.max(-13, Math.min(13, this.humanDriftMs * 0.82 + (Math.random() - Math.random()) * 5.2));
    // Soft triangular-distribution micro-jitter (proportional to step duration so fast notes stay tight)
    const maxJitter = Math.min(10, stepDurMs * 0.045);
    const jitter = (Math.random() - Math.random()) * maxJitter;
    const total = this.humanDriftMs + jitter;
    return Math.max(-stepDurMs * 0.11, Math.min(stepDurMs * 0.13, total));
  }

  getHumanizeVelocity(vel) {
    if (!this.humanize) return vel;
    return Math.max(0.22, Math.min(1.38, vel * (1 + (Math.random() - 0.5) * 0.14)));
  }

  getHumanizeStrumMs(strumMs) {
    if (!this.humanize) return strumMs;
    return Math.max(6, strumMs + (Math.random() - 0.5) * 7);
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1.0;

      // Ultra-lightweight Algorithmic Stereo Room Ambience (zero ConvolverNode stalls!)
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 1.0;

      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.20;

      const roomLp = this.ctx.createBiquadFilter();
      roomLp.type = 'lowpass';
      roomLp.frequency.value = 2600;

      const delayL = this.ctx.createDelay(0.2);
      delayL.delayTime.value = 0.037;
      const delayR = this.ctx.createDelay(0.2);
      delayR.delayTime.value = 0.053;

      const fbL = this.ctx.createGain();
      fbL.gain.value = 0.26;
      const fbR = this.ctx.createGain();
      fbR.gain.value = 0.24;

      this.reverbSend.connect(roomLp);
      roomLp.connect(delayL);
      roomLp.connect(delayR);

      // Gentle cross-coupled early reflections for natural stereo room width
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);

      if (typeof this.ctx.createStereoPanner === 'function') {
        const panL = this.ctx.createStereoPanner();
        panL.pan.value = -0.65;
        const panR = this.ctx.createStereoPanner();
        panR.pan.value = 0.65;
        delayL.connect(panL);
        panL.connect(this.reverbGain);
        delayR.connect(panR);
        panR.connect(this.reverbGain);
      } else {
        delayL.connect(this.reverbGain);
        delayR.connect(this.reverbGain);
      }

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3.0;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.14;

      this.dryGain.connect(this.compressor);
      this.reverbGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Shared Synth Bus (direct to dry + room ambience)
      this.synthBusInput = this.ctx.createGain();
      this.synthBusInput.gain.value = 1.0;
      this.synthBusInput.connect(this.dryGain);
      this.synthBusInput.connect(this.reverbSend);

      // Shared Physical Guitar/Body Bus
      this.toneBusInput = this.ctx.createGain();
      this.toneBusInput.gain.value = 1.0;
      this.rebuildToneBus(getTonePreset(this.tone));

      // Pre-compute one tiny percussive-mute buffer so "X" strokes allocate nothing
      const bufSize = Math.floor(this.ctx.sampleRate * 0.055);
      this.muteNoiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.muteNoiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.22));
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Builds the SINGLE shared Tone FX chain (Drive + Body/Cab EQ + optional Tremolo)
   * once per tone selection instead of allocating new filters/WaveShapers per string!
   */
  rebuildToneBus(preset) {
    if (!this.ctx || !this.toneBusInput) return;
    if (this.toneBusToneId === preset.id) return;

    // Tear down previous tone bus nodes cleanly
    try { this.toneBusInput.disconnect(); } catch {}
    for (const node of this.toneBusNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
        node.disconnect();
      } catch {}
    }
    this.toneBusNodes = [];
    this.toneBusToneId = preset.id;

    const ctx = this.ctx;
    let stage = this.toneBusInput;
    const track = (node) => { this.toneBusNodes.push(node); return node; };

    // Optional Tube Overdrive (shared like a real guitar amp!)
    if (preset.drive && preset.drive > 0) {
      const preEq = track(ctx.createBiquadFilter());
      preEq.type = 'highpass';
      preEq.frequency.value = 135;

      const preGain = track(ctx.createGain());
      preGain.gain.value = preset.drive > 20 ? 1.35 : 1.15;

      const shaper = track(ctx.createWaveShaper());
      shaper.curve = this.getTubeCurve(preset.drive);
      shaper.oversample = '2x'; // Clean harmonics at half the CPU of 4x

      const postTrim = track(ctx.createGain());
      postTrim.gain.value = preset.drive > 20 ? 0.62 : 0.82;

      stage.connect(preEq);
      preEq.connect(preGain);
      preGain.connect(shaper);
      shaper.connect(postTrim);
      stage = postTrim;
    }

    const bodyType = preset.body;
    if (bodyType === 'nylon') {
      const cavity = track(ctx.createBiquadFilter());
      cavity.type = 'peaking'; cavity.frequency.value = 115; cavity.Q.value = 1.9; cavity.gain.value = 4.0;
      const wood = track(ctx.createBiquadFilter());
      wood.type = 'peaking'; wood.frequency.value = 240; wood.Q.value = 1.5; wood.gain.value = 2.4;
      const soften = track(ctx.createBiquadFilter());
      soften.type = 'lowpass'; soften.frequency.value = 3400;
      stage.connect(cavity); cavity.connect(wood); wood.connect(soften);
      stage = soften;
    } else if (bodyType === 'steel') {
      const cavity = track(ctx.createBiquadFilter());
      cavity.type = 'peaking'; cavity.frequency.value = 105; cavity.Q.value = 1.8; cavity.gain.value = 3.0;
      const sparkle = track(ctx.createBiquadFilter());
      sparkle.type = 'highshelf'; sparkle.frequency.value = 3200; sparkle.gain.value = 2.4;
      const air = track(ctx.createBiquadFilter());
      air.type = 'lowpass'; air.frequency.value = 6800;
      stage.connect(cavity); cavity.connect(sparkle); sparkle.connect(air);
      stage = air;
    } else if (bodyType === 'fender') {
      const scoop = track(ctx.createBiquadFilter());
      scoop.type = 'peaking'; scoop.frequency.value = 500; scoop.Q.value = 1.0; scoop.gain.value = -2.4;
      const chime = track(ctx.createBiquadFilter());
      chime.type = 'peaking'; chime.frequency.value = 2600; chime.Q.value = 1.2; chime.gain.value = 2.8;
      const cab = track(ctx.createBiquadFilter());
      cab.type = 'lowpass'; cab.frequency.value = 5400;
      stage.connect(scoop); scoop.connect(chime); chime.connect(cab);
      stage = cab;
    } else if (bodyType === 'jazz') {
      const warm = track(ctx.createBiquadFilter());
      warm.type = 'peaking'; warm.frequency.value = 280; warm.Q.value = 1.2; warm.gain.value = 3.4;
      const roll = track(ctx.createBiquadFilter());
      roll.type = 'lowpass'; roll.frequency.value = 2050;
      stage.connect(warm); warm.connect(roll);
      stage = roll;
    } else if (bodyType === 'cab' || bodyType === 'metal') {
      const lowPunch = track(ctx.createBiquadFilter());
      lowPunch.type = 'peaking'; lowPunch.frequency.value = 130; lowPunch.Q.value = 1.4; lowPunch.gain.value = bodyType === 'metal' ? 4.2 : 2.4;
      const midShape = track(ctx.createBiquadFilter());
      midShape.type = 'peaking'; midShape.frequency.value = bodyType === 'metal' ? 680 : 900; midShape.Q.value = 1.1; midShape.gain.value = bodyType === 'metal' ? -3.8 : 2.0;
      const cabRoll = track(ctx.createBiquadFilter());
      cabRoll.type = 'lowpass'; cabRoll.frequency.value = bodyType === 'metal' ? 4300 : 4000; cabRoll.Q.value = 1.3;
      stage.connect(lowPunch); lowPunch.connect(midShape); midShape.connect(cabRoll);
      stage = cabRoll;
    } else if (bodyType === 'bass') {
      const sub = track(ctx.createBiquadFilter());
      sub.type = 'lowshelf'; sub.frequency.value = 140; sub.gain.value = 5.2;
      const lp = track(ctx.createBiquadFilter());
      lp.type = 'lowpass'; lp.frequency.value = 1450;
      stage.connect(sub); sub.connect(lp);
      stage = lp;
    } else if (bodyType === 'harp') {
      const shimmer = track(ctx.createBiquadFilter());
      shimmer.type = 'highshelf'; shimmer.frequency.value = 2800; shimmer.gain.value = 2.8;
      stage.connect(shimmer);
      stage = shimmer;
    }

    // Shared Vintage Surf Tremolo LFO (1 LFO total instead of 1 per string!)
    if (preset.tremolo) {
      const tremGain = track(ctx.createGain());
      tremGain.gain.value = 0.78;
      const lfo = track(ctx.createOscillator());
      lfo.frequency.value = 5.4;
      const lfoDepth = track(ctx.createGain());
      lfoDepth.gain.value = 0.22;
      lfo.connect(lfoDepth);
      lfoDepth.connect(tremGain.gain);
      lfo.start();
      stage.connect(tremGain);
      stage = tremGain;
    }

    stage.connect(this.dryGain);
    stage.connect(this.reverbSend);

    if (this.reverbGain) {
      this.reverbGain.gain.setTargetAtTime(preset.reverb ?? 0.20, ctx.currentTime, 0.04);
    }
  }

  getTubeCurve(amount) {
    if (this.tubeCurveCache.has(amount)) return this.tubeCurveCache.get(amount);
    // Odd length (513) with (n - 1) divisor ensures curve[256] maps to exact x = 0 -> 0.0 (zero DC offset)
    const n = 513;
    const curve = new Float32Array(n);
    const k = amount;
    const bias = Math.tanh(0.08 * (1 + k * 0.14));
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh((x + 0.08) * (1 + k * 0.14)) - bias;
    }
    this.tubeCurveCache.set(amount, curve);
    return curve;
  }

  setTone(toneId) {
    const preset = getTonePreset(toneId);
    this.tone = preset.id;
    if (this.ctx) {
      this.rebuildToneBus(preset);
      if (this.reverbGain) {
        this.reverbGain.gain.setTargetAtTime(preset.reverb ?? 0.20, this.ctx.currentTime, 0.04);
      }
    }
  }

  setChordCadence(cadenceId) {
    if (CHORD_CADENCES.some((c) => c.id === cadenceId)) this.chordCadence = cadenceId;
  }

  setMelodicCadence(cadenceId) {
    if (MELODIC_CADENCES.some((c) => c.id === cadenceId)) this.melodicCadence = cadenceId;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && !this.muted && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  /**
   * Tracks active voices and smoothly steals the oldest voice if polyphony exceeds MAX_ACTIVE_VOICES.
   * Prevents CPU spikes, buffer underruns, and distortion during fast strumming.
   */
  registerVoice(voice) {
    this.activeVoices.push(voice);
    while (this.activeVoices.length > MAX_ACTIVE_VOICES) {
      const oldest = this.activeVoices.shift();
      this.releaseVoiceQuickly(oldest, 0.018);
    }
  }

  unregisterVoice(voice) {
    const idx = this.activeVoices.indexOf(voice);
    if (idx >= 0) this.activeVoices.splice(idx, 1);
  }

  releaseVoiceQuickly(voice, fadeSec = 0.02) {
    if (!voice || voice.released || !this.ctx) return;
    voice.released = true;
    const t = this.ctx.currentTime;
    try {
      if (voice.env) {
        const g = voice.env.gain;
        if (typeof g.cancelAndHoldAtTime === 'function') {
          g.cancelAndHoldAtTime(t);
        } else {
          const curVal = Math.max(0.0001, Math.min(1, g.value || 0.0001));
          g.cancelScheduledValues(t);
          g.setValueAtTime(curVal, t);
        }
        g.setTargetAtTime(0.0001, t, fadeSec * 0.35);
      }
      for (const s of voice.sources) {
        try { s.stop(t + fadeSec + 0.015); } catch {}
      }
    } catch {}
  }

  scheduleTimer(fn, delayMs) {
    let id;
    id = setTimeout(() => {
      this.activeTimers.delete(id);
      fn();
    }, Math.max(0, Number.isFinite(delayMs) ? delayMs : 0));
    this.activeTimers.add(id);
    return id;
  }

  fadeOutAllVoices(fadeSec = 0.035) {
    const copy = this.activeVoices.slice();
    this.activeVoices = [];
    for (const v of copy) this.releaseVoiceQuickly(v, fadeSec);
  }

  /**
   * Retrieves (or synthesizes in <1ms) a Karplus-Strong anchor AudioBuffer at 24kHz.
   * Uses a 3-semitone anchor grid so playbackRate shifts at most +/-1 semitone (exact 0.00 cents pitch,
   * 3x fewer buffer syntheses, instant chord changes).
   */
  getCachedKSBuffer(ctx, preset, midi, palmMute, legato) {
    const anchorMidi = Math.round(midi / 3) * 3;
    const key = `${preset.id}:${anchorMidi}:${palmMute ? 1 : 0}:${legato ? 1 : 0}`;
    let buffer = this.ksBufferCache.get(key);

    if (!buffer) {
      const freq = Theory.midiToFreq(anchorMidi);
      const dur = palmMute ? 0.36 : 2.4;
      const samples = synthesizeKarplusStrongSamples(freq, KS_SYNTH_SAMPLE_RATE, dur, {
        brightness: preset.brightness,
        damping: preset.damping,
        pickPos: preset.pickPos,
        palmMute,
        legato,
      });

      buffer = ctx.createBuffer(1, samples.length, KS_SYNTH_SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);

      if (this.ksBufferCache.size >= 96) {
        const oldest = this.ksBufferCache.keys().next().value;
        this.ksBufferCache.delete(oldest);
      }
      this.ksBufferCache.set(key, buffer);
    }

    const playbackRate = Math.pow(2, (midi - anchorMidi) / 12);
    return { buffer, playbackRate };
  }

  /**
   * Plays a single note using the active tone preset (Physical Modeling OR Digital Synth).
   * Supports guitar tab articulations: '' | 'h' | 'p' | 't' | 'pm' | '/' | '\\' | 'b' | '~'.
   */
  playNote(midi, duration = 1.8, delaySec = 0, velocity = 0.82, {
    palmMute = false,
    legato = false,
    absTime = null,
    tech = '',
    entry = '',
    bendSemitones = null,
    slideSemitones = null,
    exitSlide = '',
    vib = 0,
    trillSemitones = 2,
    strictDuration = false,
  } = {}) {
    if (this.muted || midi === null || midi === undefined) return [];
    const ctx = this.ensureContext();
    const preset = getTonePreset(this.tone);
    if (this.toneBusToneId !== preset.id) {
      this.rebuildToneBus(preset);
    }

    const now = absTime !== null
      ? Math.max(ctx.currentTime + 0.004, absTime + delaySec)
      : ctx.currentTime + SCHEDULE_LOOKAHEAD_SEC + Math.max(0, delaySec);

    // Pitch shifts for harmonics (Natural Harmonic: crystal octave chime; Pinch Harmonic: +12/+19 scream)
    let harmonicShift = 0;
    if (tech === 'nh') harmonicShift = 12;
    else if (tech === 'ph') harmonicShift = 19;

    const shiftedMidi = midi + (preset.octaveShift || 0) + harmonicShift;
    const effPalmMute = palmMute || tech === 'pm' || tech === 'g';
    const effLegato = legato || tech === 'h' || tech === 'p' || tech === 't' || tech === 'r' || tech === 'nh' || entry === 'h' || entry === 'p' || entry === 't';
    const effVib = vib === true ? 1 : (Number(vib) || (tech === '~~' ? 2 : (tech === '~' || tech === 'ph' ? 1 : 0)));
    const effExit = exitSlide || (tech === 'su' ? 'up' : (tech === '\\' ? 'down' : ''));

    let baseVel = velocity;
    if (tech === 't' || entry === 't') baseVel = Math.min(1.0, velocity * 1.08);
    else if (tech === 'g') baseVel = velocity * 0.42;
    else if (tech === 'nh') baseVel = velocity * 0.78;
    const effVelocity = this.getHumanizeVelocity(baseVel);

    const artOpts = {
      palmMute: effPalmMute,
      legato: effLegato,
      tech,
      entry,
      bendSemitones,
      slideSemitones,
      exitSlide: effExit,
      vib: effVib,
      trillSemitones,
      strictDuration,
    };

    if (preset.engine === 'ks' || preset.engine === 'ks12') {
      const voices = [];
      const v1 = this.playPhysicalPluck(ctx, preset, shiftedMidi, duration, now, effVelocity, artOpts);
      if (v1) voices.push(v1);
      if (preset.engine === 'ks12') {
        const pairMidi = shiftedMidi < 57 ? shiftedMidi + 12 : shiftedMidi;
        const v2 = this.playPhysicalPluck(ctx, preset, pairMidi, duration * 0.92, now + 0.007, effVelocity * 0.52, {
          ...artOpts,
          detuneCents: shiftedMidi < 57 ? 4 : 9,
        });
        if (v2) voices.push(v2);
      }
      return voices;
    }

    const v = this.playDigitalSynth(ctx, preset, shiftedMidi, duration, now, effVelocity, artOpts);
    return v ? [v] : [];
  }

  /**
   * Applies pitch/modulation articulations to a Web Audio detune AudioParam:
   * - Hammer-on (h), Pull-off (p), Tapping (t)
   * - Slide Up In (/), Slide Down In (sd), Slide Up Out (su / exitSlide='up'), Slide Down Out (\ / exitSlide='down')
   * - Exact Semitone Bend (b), Pre-Bend Release (r)
   * - Normal Vibrato (~, vib=1) & Wide Vibrato (~~, vib=2) — composable with entry slides AND exit slides (e.g. 10~~\, /17~~)!
   * - Trill (tr)
   */
  applyArticulationToDetune(ctx, detuneParam, baseCents, tech, now, dur, sources, extras, {
    entry = '',
    bendSemitones = null,
    slideSemitones = null,
    exitSlide = '',
    vib = 0,
    trillSemitones = 2,
  } = {}) {
    const attachVibrato = (delaySec = 0.06, level = 1) => {
      const vibOsc = ctx.createOscillator();
      vibOsc.type = 'sine';
      vibOsc.frequency.value = level >= 2 ? 6.1 : 5.5;
      const vibG = ctx.createGain();
      const depth = level >= 2 ? 36 : 21;
      const rampStart = now + Math.min(delaySec, dur * 0.35);
      vibG.gain.setValueAtTime(0, now);
      vibG.gain.setValueAtTime(0, rampStart);
      vibG.gain.linearRampToValueAtTime(depth, Math.min(now + dur, rampStart + 0.08));
      vibOsc.connect(vibG);
      vibG.connect(detuneParam);
      vibOsc.start(now);
      vibOsc.stop(now + dur + 0.04);
      sources.push(vibOsc);
      extras.push(vibG);
    };

    // Stage 1: Entry Contour (supports standalone / , sd, h, p, t OR combined entry + bend like /7(9)\)
    const activeEntry = entry || ((tech === '/' || tech === 'sd' || tech === 'h' || tech === 'p' || tech === 't') ? tech : '');
    let endCents = baseCents;
    let cursorSec = 0;

    if (activeEntry === 'h') {
      detuneParam.setValueAtTime(baseCents - 150, now);
      cursorSec = Math.min(0.032, dur * 0.22);
      detuneParam.linearRampToValueAtTime(baseCents, now + cursorSec);
    } else if (activeEntry === 'p') {
      detuneParam.setValueAtTime(baseCents + 150, now);
      cursorSec = Math.min(0.032, dur * 0.22);
      detuneParam.linearRampToValueAtTime(baseCents, now + cursorSec);
    } else if (activeEntry === 't') {
      detuneParam.setValueAtTime(baseCents + 35, now);
      cursorSec = 0.016;
      detuneParam.linearRampToValueAtTime(baseCents, now + cursorSec);
    } else if (activeEntry === '/') {
      const deltaCents = Number.isFinite(slideSemitones) ? Math.max(100, Math.min(1200, Math.abs(slideSemitones) * 100)) : 300;
      detuneParam.setValueAtTime(baseCents - deltaCents, now);
      cursorSec = Math.min(tech === 'b' ? 0.075 : 0.09, dur * 0.32);
      detuneParam.linearRampToValueAtTime(baseCents, now + cursorSec);
    } else if (activeEntry === 'sd') {
      const deltaCents = Number.isFinite(slideSemitones) ? Math.max(100, Math.min(1200, Math.abs(slideSemitones) * 100)) : 300;
      detuneParam.setValueAtTime(baseCents + deltaCents, now);
      cursorSec = Math.min(tech === 'b' ? 0.075 : 0.09, dur * 0.32);
      detuneParam.linearRampToValueAtTime(baseCents, now + cursorSec);
    } else {
      detuneParam.setValueAtTime(baseCents, now);
    }

    // Stage 2: Body Contour (Bend, Pre-Bend Release, or Trill — chains cleanly AFTER Stage 1!)
    if (tech === 'b') {
      const centsDelta = Number.isFinite(bendSemitones) ? Math.max(50, Math.min(500, bendSemitones * 100)) : 200;
      const bendStartSec = cursorSec > 0 ? cursorSec + 0.01 : 0;
      const bendEndSec = Math.min(dur * 0.72, bendStartSec + Math.min(0.14, dur * 0.38));
      detuneParam.setValueAtTime(baseCents, now + bendStartSec);
      detuneParam.linearRampToValueAtTime(baseCents + centsDelta, now + Math.max(bendStartSec + 0.03, bendEndSec));
      endCents = baseCents + centsDelta;
      cursorSec = Math.max(bendStartSec + 0.03, bendEndSec);
    } else if (tech === 'r') {
      const centsDelta = Number.isFinite(bendSemitones) ? Math.max(50, Math.min(500, bendSemitones * 100)) : 200;
      const relStartSec = cursorSec > 0 ? cursorSec + 0.005 : 0;
      const relEndSec = Math.min(dur, relStartSec + Math.min(0.16, dur * 0.5));
      detuneParam.setValueAtTime(baseCents + centsDelta, now + relStartSec);
      detuneParam.linearRampToValueAtTime(baseCents, now + Math.max(relStartSec + 0.025, relEndSec));
      cursorSec = Math.max(relStartSec + 0.025, relEndSec);
    } else if (tech === 'tr') {
      const stepCents = Math.max(100, Math.min(500, Math.abs(trillSemitones || 2) * 100));
      const stepSec = 0.055;
      let t = now;
      let up = false;
      while (t < now + dur - 0.03) {
        t += stepSec;
        up = !up;
        detuneParam.setValueAtTime(up ? baseCents + stepCents : baseCents, Math.min(now + dur, t));
      }
      return;
    }

    // Stage 3: Composable Exit Slide Out (e.g., /7(9)\, 10~~\, 15/17\, 8/--, 13\-)
    if ((exitSlide === 'down' || exitSlide === 'up') && dur > 0.08) {
      const slideStartSec = Math.min(dur - 0.03, Math.max(cursorSec + 0.02, Math.min(dur * 0.65, Math.max(0.05, dur - 0.14))));
      const slideEndSec = Math.max(slideStartSec + 0.03, dur);
      const slideDelta = exitSlide === 'up' ? 400 : -400;
      detuneParam.setValueAtTime(endCents, now + slideStartSec);
      detuneParam.linearRampToValueAtTime(endCents + slideDelta, now + slideEndSec);
    }

    // Stage 4: Composable Vibrato (~ or ~~)
    if (vib >= 1) {
      attachVibrato(Math.max(0.05, cursorSec + 0.02), vib);
    }
  }

  playPhysicalPluck(ctx, preset, midi, duration, now, velocity, {
    palmMute = false,
    legato = false,
    detuneCents = 0,
    tech = '',
    entry = '',
    bendSemitones = null,
    slideSemitones = null,
    exitSlide = '',
    vib = 0,
    trillSemitones = 2,
    strictDuration = false,
  } = {}) {
    const { buffer, playbackRate } = this.getCachedKSBuffer(ctx, preset, midi, palmMute, legato);
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const humanDetune = (Math.random() - 0.5) * 2.0 + detuneCents;
    src.playbackRate.setValueAtTime(playbackRate, now);

    const maxBufDur = buffer.duration / playbackRate;
    const actualDur = strictDuration
      ? Math.max(0.06, Math.min(duration + 0.045, maxBufDur))
      : Math.max(0.12, palmMute ? Math.min(duration, 0.30, maxBufDur) : Math.min(duration + 0.35, maxBufDur));
    const holdEnd = strictDuration
      ? Math.max(now + 0.015, now + Math.min(duration, actualDur - 0.02))
      : Math.max(now + 0.02, now + actualDur - Math.min(0.14, actualDur * 0.45));

    const env = ctx.createGain();
    const gainLevel = 0.46 * velocity;
    env.gain.setValueAtTime(gainLevel, now);
    env.gain.setValueAtTime(gainLevel, holdEnd);
    env.gain.exponentialRampToValueAtTime(0.0008, now + actualDur);

    src.connect(env);
    env.connect(this.toneBusInput);

    const sources = [src];
    const extras = [];

    this.applyArticulationToDetune(ctx, src.detune, humanDetune, tech, now, actualDur, sources, extras, {
      entry,
      bendSemitones,
      slideSemitones,
      exitSlide,
      vib,
      trillSemitones,
    });

    // Lightweight Chorus doubling voice (also receives full articulation so bends/slides stay in tune!)
    if (preset.chorus) {
      const src2 = ctx.createBufferSource();
      src2.buffer = buffer;
      src2.playbackRate.setValueAtTime(playbackRate, now);
      this.applyArticulationToDetune(ctx, src2.detune, humanDetune + 10, tech, now + 0.011, actualDur, sources, extras, {
        entry,
        bendSemitones,
        slideSemitones,
        exitSlide,
        vib,
        trillSemitones,
      });
      const g2 = ctx.createGain();
      g2.gain.value = 0.48;
      src2.connect(g2);
      g2.connect(env);
      src2.start(now + 0.011);
      src2.stop(now + actualDur + 0.03);
      sources.push(src2);
      extras.push(g2);
    }

    const voice = { env, sources, released: false };
    this.registerVoice(voice);

    src.onended = () => {
      this.unregisterVoice(voice);
      try { env.disconnect(); } catch {}
      for (const n of extras) { try { n.disconnect(); } catch {} }
    };

    src.start(now);
    src.stop(now + actualDur + 0.035);
    return voice;
  }

  /**
   * Rich Digital Synthesizer Engines (Rhodes FM, Analog Pad, EDM Pluck, DX7 Bell, Organ B3, Lo-Fi, Chiptune).
   * All routed cleanly through shared synthBusInput with automatic onended cleanup & polyphony capping.
   */
  playDigitalSynth(ctx, preset, midi, duration, now, velocity, {
    palmMute = false,
    legato = false,
    tech = '',
    entry = '',
    bendSemitones = null,
    slideSemitones = null,
    exitSlide = '',
    vib = 0,
    trillSemitones = 2,
    strictDuration = false,
  } = {}) {
    const safeVel = Math.max(0.02, Math.min(1.5, Number(velocity) || 0.8));
    const freq = Theory.midiToFreq(midi);
    const dur = strictDuration
      ? Math.max(0.06, Math.min(duration, 4.0))
      : Math.max(0.18, palmMute ? Math.min(duration, 0.26) : Math.max(0.45, Math.min(duration, 2.2)));
    const env = ctx.createGain();
    env.connect(this.synthBusInput);

    const sources = [];
    const pitchedOscs = []; // { osc, baseDetune }
    const cleanupNodes = [env];

    const finalize = (primaryOsc, stopAt, effDur = dur) => {
      const hasArticulation = Boolean((tech && tech !== 'pm' && tech !== 'g') || entry || vib || exitSlide);
      const lfoSources = [];
      if (hasArticulation) {
        const targets = pitchedOscs.length ? pitchedOscs : [{ osc: primaryOsc, baseDetune: 0 }];
        for (const t of targets) {
          if (t.osc && t.osc.detune) {
            this.applyArticulationToDetune(ctx, t.osc.detune, t.baseDetune || 0, tech, now, effDur, lfoSources, cleanupNodes, {
              entry,
              bendSemitones,
              slideSemitones,
              exitSlide,
              vib,
              trillSemitones,
            });
          }
        }
      }
      // Start only unstarted tone/mod oscillators; lfoSources (vibOsc) were already started by applyArticulationToDetune
      for (const o of sources) {
        try {
          o.start(now);
          o.stop(stopAt);
        } catch {}
      }
      const allSources = [...sources, ...lfoSources];
      const voice = { env, sources: allSources, released: false };
      this.registerVoice(voice);
      primaryOsc.onended = () => {
        this.unregisterVoice(voice);
        for (const n of cleanupNodes) { try { n.disconnect(); } catch {} }
      };
      return voice;
    };

    if (preset.engine === 'fm_epiano') {
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const body2 = ctx.createOscillator();
      const body2Gain = ctx.createGain();

      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(freq, now);
      mod.type = 'sine';
      mod.frequency.setValueAtTime(freq * 7, now);
      modGain.gain.setValueAtTime(freq * (palmMute ? 0.5 : 1.7), now);
      modGain.gain.exponentialRampToValueAtTime(0.5, now + Math.min(0.22, dur));

      body2.type = 'triangle';
      body2.frequency.setValueAtTime(freq * 2, now);
      body2Gain.gain.setValueAtTime(0.12, now);
      body2Gain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.45, dur));

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(env);
      body2.connect(body2Gain);
      body2Gain.connect(env);

      const peak = 0.28 * safeVel;
      const atk = Math.min(legato ? 0.024 : 0.006, dur * 0.2);
      const midT = Math.min(0.25, dur * 0.5);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + atk);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak * 0.45), now + Math.max(atk + 0.01, midT));
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      sources.push(carrier, mod, body2);
      pitchedOscs.push({ osc: carrier, baseDetune: 0 }, { osc: mod, baseDetune: 0 }, { osc: body2, baseDetune: 0 });
      cleanupNodes.push(modGain, body2Gain);
      return finalize(carrier, now + dur + 0.04, dur);
    }

    if (preset.engine === 'analog_pad') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.4;
      const swellT = Math.max(0.05, Math.min(0.42, dur * 0.45));
      filter.frequency.setValueAtTime(palmMute ? 550 : 420, now);
      filter.frequency.exponentialRampToValueAtTime(palmMute ? 300 : 2100, now + swellT);
      filter.frequency.exponentialRampToValueAtTime(650, now + dur);
      filter.connect(env);
      cleanupNodes.push(filter);

      [-8, 8].forEach((dt) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, now);
        o.detune.setValueAtTime(dt, now);
        const g = ctx.createGain();
        g.gain.value = 0.45;
        o.connect(g);
        g.connect(filter);
        sources.push(o);
        pitchedOscs.push({ osc: o, baseDetune: dt });
        cleanupNodes.push(g);
      });

      const peak = 0.20 * safeVel;
      const atk = Math.min(palmMute ? 0.015 : 0.12, dur * 0.35);
      const holdT = Math.max(atk + 0.02, dur * 0.72);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + atk);
      env.gain.linearRampToValueAtTime(peak * 0.85, now + holdT);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur + 0.04);

      return finalize(sources[0], now + dur + 0.06, dur);
    }

    if (preset.engine === 'synth_pluck') {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(freq, now);
      o2.type = 'square'; o2.frequency.setValueAtTime(freq, now); o2.detune.setValueAtTime(7, now);

      const pluckDur = Math.min(dur, 0.9);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 3.8;
      filter.frequency.setValueAtTime(palmMute ? 1200 : 5200, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 1.15), now + Math.min(palmMute ? 0.12 : 0.30, pluckDur));

      const g2 = ctx.createGain(); g2.gain.value = 0.35;
      o1.connect(filter); o2.connect(g2); g2.connect(filter);
      filter.connect(env);

      const peak = 0.24 * safeVel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0008, now + pluckDur);

      sources.push(o1, o2);
      pitchedOscs.push({ osc: o1, baseDetune: 0 }, { osc: o2, baseDetune: 7 });
      cleanupNodes.push(filter, g2);
      return finalize(o1, now + pluckDur + 0.04, pluckDur);
    }

    if (preset.engine === 'fm_bell') {
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modG = ctx.createGain();
      car.type = 'sine'; car.frequency.setValueAtTime(freq, now);
      mod.type = 'sine'; mod.frequency.setValueAtTime(freq * 3.5, now);
      modG.gain.setValueAtTime(freq * 3.6, now);
      modG.gain.exponentialRampToValueAtTime(1, now + Math.min(1.0, dur));

      mod.connect(modG); modG.connect(car.frequency); car.connect(env);
      const peak = 0.25 * safeVel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      sources.push(car, mod);
      pitchedOscs.push({ osc: car, baseDetune: 0 }, { osc: mod, baseDetune: 0 });
      cleanupNodes.push(modG);
      return finalize(car, now + dur + 0.04, dur);
    }

    if (preset.engine === 'organ_b3') {
      const drawbars = [
        { mult: 0.5, gain: 0.28 },
        { mult: 1.0, gain: 0.44 },
        { mult: 1.5, gain: 0.16 },
        { mult: 2.0, gain: 0.24 },
      ];
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = palmMute ? 1200 : 3200;
      lp.connect(env);
      cleanupNodes.push(lp);

      drawbars.forEach((db) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq * db.mult, now);
        const g = ctx.createGain(); g.gain.value = db.gain;
        o.connect(g); g.connect(lp);
        sources.push(o);
        pitchedOscs.push({ osc: o, baseDetune: 0 });
        cleanupNodes.push(g);
      });

      const peak = 0.24 * safeVel;
      const holdT = Math.max(0.015, dur - Math.min(0.08, dur * 0.35));
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.012);
      env.gain.linearRampToValueAtTime(peak * 0.9, now + holdT);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      return finalize(sources[0], now + dur + 0.04, dur);
    }

    if (preset.engine === 'lofi_keys') {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'triangle'; o1.frequency.setValueAtTime(freq, now);
      o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, now);

      const wow = ctx.createOscillator();
      wow.frequency.value = 2.4;
      const wowG = ctx.createGain(); wowG.gain.value = 9;
      wow.connect(wowG); wowG.connect(o1.detune); wowG.connect(o2.detune);

      const g2 = ctx.createGain(); g2.gain.value = 0.15;
      const tapeFilter = ctx.createBiquadFilter();
      tapeFilter.type = 'lowpass';
      tapeFilter.frequency.setValueAtTime(palmMute ? 680 : 1450, now);
      tapeFilter.Q.value = 1.6;

      o1.connect(tapeFilter); o2.connect(g2); g2.connect(tapeFilter);
      tapeFilter.connect(env);

      const peak = 0.28 * safeVel;
      const atk = Math.min(0.020, dur * 0.25);
      const midT = Math.max(atk + 0.01, Math.min(0.35, dur * 0.5));
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + atk);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak * 0.55), now + midT);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      sources.push(o1, o2, wow);
      pitchedOscs.push({ osc: o1, baseDetune: 0 }, { osc: o2, baseDetune: 0 });
      cleanupNodes.push(wowG, g2, tapeFilter);
      return finalize(o1, now + dur + 0.04, dur);
    }

    // 8-Bit Chiptune (Retro NES Pulse/Square wave)
    const sq = ctx.createOscillator();
    sq.type = 'square';
    sq.frequency.setValueAtTime(freq, now);
    const bitFilter = ctx.createBiquadFilter();
    bitFilter.type = 'lowpass';
    bitFilter.frequency.value = palmMute ? 1100 : 4800;
    sq.connect(bitFilter);
    bitFilter.connect(env);

    const chipDur = Math.min(dur, 0.85);
    const peak = 0.15 * safeVel;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.005);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak * 0.5), now + Math.min(0.14, chipDur * 0.5));
    env.gain.exponentialRampToValueAtTime(0.0008, now + chipDur);

    sources.push(sq);
    pitchedOscs.push({ osc: sq, baseDetune: 0 });
    cleanupNodes.push(bitFilter);
    return finalize(sq, now + chipDur + 0.04, chipDur);
  }

  /**
   * Percussive muted guitar chuck ("X") sound — uses pre-cached buffer (zero allocation).
   */
  playPercussiveMute({ absTime = null, delaySec = 0, gainScale = 1 } = {}) {
    if (this.muted) return;
    const safeScale = Math.max(0.1, Math.min(1.5, Number(gainScale) || 1));
    const ctx = this.ensureContext();
    const now = absTime !== null
      ? Math.max(ctx.currentTime + 0.004, absTime + Math.max(0, delaySec))
      : ctx.currentTime + SCHEDULE_LOOKAHEAD_SEC + Math.max(0, delaySec);
    const src = ctx.createBufferSource();
    src.buffer = this.muteNoiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1350;
    filter.Q.value = 1.5;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24 * safeScale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.toneBusInput || this.dryGain);
    src.onended = () => {
      try { filter.disconnect(); gain.disconnect(); } catch {}
    };
    src.start(now);
  }

  playChord(midis, { strumMs = 30, direction = 'down', duration = 2.0, arpeggiate = false, palmMute = false, delaySec = 0, gainScale = 1 } = {}) {
    const valid = (Array.isArray(midis) ? midis : []).filter((m) => m !== null && m !== undefined && Number.isFinite(Number(m)));
    if (!valid.length || this.muted) return;
    const safeScale = Math.max(0.1, Math.min(1.5, Number(gainScale) || 1));
    const ctx = this.ensureContext();
    const ordered = direction === 'up' ? valid.slice().reverse() : valid.slice();
    const effStrum = arpeggiate ? 120 : this.getHumanizeStrumMs(strumMs);
    const stepSec = effStrum / 1000;
    const baseTime = ctx.currentTime + SCHEDULE_LOOKAHEAD_SEC + Math.max(0, Number(delaySec) || 0);
    ordered.forEach((m, i) => {
      this.playNote(Number(m), duration, i * stepSec, (0.84 - i * 0.03) * safeScale, { palmMute, absTime: baseTime });
    });
  }

  triggerStroke(midis, stroke, stepIdx, eighthSec, { gainScale = 1 } = {}) {
    if (!midis.length || stroke === '-') return;
    const safeScale = Math.max(0.1, Math.min(1.5, Number(gainScale) || 1));
    if (stroke === 'D') {
      this.playChord(midis, { direction: 'down', strumMs: 22, duration: Math.max(0.55, eighthSec * 2.2), gainScale: safeScale });
    } else if (stroke === 'U') {
      this.playChord(midis.slice(-4), { direction: 'up', strumMs: 16, duration: Math.max(0.45, eighthSec * 1.8), gainScale: safeScale });
    } else if (stroke === 'PM') {
      const chunk = stepIdx % 4 === 0 ? midis : midis.slice(0, Math.min(4, midis.length));
      this.playChord(chunk, { direction: 'down', strumMs: 12, duration: 0.24, palmMute: true, gainScale: safeScale });
    } else if (stroke === 'ARP') {
      const seq = [...midis, ...midis.slice(1, -1).reverse()];
      const target = seq[stepIdx % seq.length];
      this.playNote(target, Math.max(0.65, eighthSec * 2.8), 0, (stepIdx === 0 ? 0.9 : 0.78) * safeScale);
    } else if (stroke === 'X') {
      this.playPercussiveMute({ gainScale: safeScale });
    }
  }

  /**
   * Schedules a variable-length chord bar (2..16 eighth-note steps) with optional BPM humanization.
   * Returns total nominal duration in milliseconds.
   */
  scheduleChordBar(midis, { bpm = 104, cadence = this.chordCadence, customSteps = null, baseDelayMs = 0, sessionId = this.playbackSessionId, onBeatStep = null, gainScale = 1 } = {}) {
    const safeBpm = Math.max(30, Math.min(260, Number(bpm) || 104));
    const valid = (Array.isArray(midis) ? midis : []).filter((m) => m !== null && m !== undefined && Number.isFinite(Number(m)));
    const steps = Array.isArray(customSteps) && customSteps.length >= 1
      ? customSteps
      : getPresetSteps(cadence);

    const eighthMs = (60000 / safeBpm) / 2;
    const eighthSec = eighthMs / 1000;
    if (!valid.length) return steps.length * eighthMs;

    steps.forEach((stroke, sIdx) => {
      const humanOffset = this.getHumanizeDelayMs(eighthMs);
      const fireMs = Math.max(0, baseDelayMs + sIdx * eighthMs + humanOffset);
      this.scheduleTimer(() => {
        if (sessionId !== this.playbackSessionId) return;
        this.triggerStroke(valid, stroke, sIdx, eighthSec, { gainScale });
        if (onBeatStep) onBeatStep(sIdx, Math.floor(sIdx / 2), eighthMs);
      }, fireMs);
    });

    return steps.length * eighthMs;
  }

  /**
   * Schedules a Guitar Tablature / Riff block with per-column durations, silent intervals (gaps),
   * per-tab muteMode ('same_string' | 'any_note' | 'none') & articulations.
   * Accepts an optional shared `voiceState` so muteMode carries cleanly across loop/bar boundaries.
   */
  scheduleTabBar(tab, tuning = Theory.getTuning(), { bpm = 104, baseDelayMs = 0, sessionId = this.playbackSessionId, onCol = null, voiceState = null, gainScale = 1 } = {}) {
    const safeScale = Math.max(0.1, Math.min(1.5, Number(gainScale) || 1));
    const safeBpm = Math.max(30, Math.min(260, Number(bpm) || 104));
    const cols = tab?.cols || [];
    const beatMs = 60000 / safeBpm;
    if (!cols.length) return beatMs * 2;

    const strCount = tuning.strings || tuning.midi.length;
    const muteMode = tab?.muteMode === 'any_note' || tab?.muteMode === 'none' ? tab.muteMode : 'same_string';

    const state = voiceState || { activeVoicesByString: new Map(), allTabVoices: [] };
    const { activeVoicesByString, allTabVoices } = state;

    const parseOptNum = (val) => {
      if (val === null || val === undefined || val === '') return null;
      const n = Number(val);
      return Number.isFinite(n) ? n : null;
    };

    const releaseList = (list, fadeSec = 0.022) => {
      if (!list || !list.length) return;
      for (const v of list) this.releaseVoiceQuickly(v, fadeSec);
      list.length = 0;
    };

    const muteAllTabVoices = (fadeSec = 0.022) => {
      releaseList(allTabVoices, fadeSec);
      activeVoicesByString.forEach((list) => { list.length = 0; });
    };

    const muteStringVoices = (vStr, fadeSec = 0.020) => {
      const list = activeVoicesByString.get(vStr);
      if (list && list.length) releaseList(list, fadeSec);
    };

    let cursorMs = 0;

    cols.forEach((col, colIdx) => {
      const colBeats = Math.max(0.06, Number(col.dur) || 0.5);
      const gapBeats = Math.max(0, Number(col.gap) || 0);
      const colMs = colBeats * beatMs;
      const gapMs = gapBeats * beatMs;
      const colSec = colMs / 1000;
      const gapSec = gapMs / 1000;
      const stepStartMs = cursorMs;
      const hasGap = gapBeats > 0.001;
      const humanOffset = this.getHumanizeDelayMs(colMs + gapMs);
      const fireMs = Math.max(0, baseDelayMs + stepStartMs + humanOffset);

      this.scheduleTimer(() => {
        if (sessionId !== this.playbackSessionId) return;
        const notesMap = col.notes || {};
        const entries = Object.entries(notesMap)
          .map(([sKey, val]) => ({ vStr: Number(sKey), val }))
          .filter((e) => e.vStr >= 0 && e.vStr < strCount && e.val !== null && e.val !== undefined)
          .sort((a, b) => b.vStr - a.vStr);

        if (entries.length) {
          if (muteMode === 'any_note') {
            muteAllTabVoices(0.022);
          } else if (muteMode === 'same_string') {
            entries.forEach((entry) => muteStringVoices(entry.vStr, 0.020));
          }

          const ctx = this.ensureContext();
          const baseTime = ctx.currentTime + SCHEDULE_LOOKAHEAD_SEC;
          entries.forEach((entry, idx) => {
            const noteObj = typeof entry.val === 'object' ? entry.val : { fret: entry.val, tech: '' };
            const { fret, tech = '', entry: entryArt = '', bendTo, bendFrom, slideFrom, exitSlide = '', vib = 0, trillTo } = noteObj;
            const spreadSec = entries.length > 1 ? idx * 0.011 : 0;
            if (fret === 'x' || fret === 'X') {
              this.playPercussiveMute({ absTime: baseTime, delaySec: spreadSec, gainScale: safeScale });
              return;
            }
            const fretNum = parseOptNum(fret);
            if (fretNum === null || fretNum < 0) return;
            const openMidi = tuning.midi[strCount - 1 - entry.vStr];
            if (openMidi === undefined) return;
            const midi = openMidi + fretNum;

            const bendToNum = parseOptNum(bendTo);
            const bendFromNum = parseOptNum(bendFrom);
            const slideFromNum = parseOptNum(slideFrom);
            const trillToNum = parseOptNum(trillTo);

            let bendSemitones = null;
            if (tech === 'b' && bendToNum !== null) bendSemitones = Math.max(0.5, bendToNum - fretNum);
            else if (tech === 'r' && bendFromNum !== null) bendSemitones = Math.max(0.5, bendFromNum - fretNum);
            const slideSemitones = slideFromNum !== null ? Math.abs(fretNum - slideFromNum) : null;
            const trillSemitones = trillToNum !== null ? Math.max(1, Math.abs(trillToNum - fretNum)) : 2;

            const isMutedTech = tech === 'pm' || tech === 'g';
            let noteDurSec;
            let strictDur = false;

            if (muteMode === 'none') {
              strictDur = false;
              noteDurSec = isMutedTech
                ? Math.max(0.14, colSec)
                : Math.max(1.85, colSec + gapSec + 0.35);
            } else if (muteMode === 'any_note') {
              strictDur = hasGap;
              noteDurSec = hasGap
                ? Math.max(0.06, colSec)
                : Math.max(0.22, colSec * 1.25);
            } else {
              strictDur = hasGap;
              noteDurSec = hasGap
                ? Math.max(0.06, colSec)
                : (isMutedTech ? Math.max(0.14, colSec) : Math.max(1.6, colSec * 1.35));
            }

            const voices = this.playNote(midi, noteDurSec, spreadSec, 0.86 * safeScale, {
              palmMute: tech === 'pm',
              legato: tech === 'h' || tech === 'p' || tech === 't' || tech === 'r' || entryArt === 'h' || entryArt === 'p' || entryArt === 't',
              tech,
              entry: entryArt,
              bendSemitones,
              slideSemitones,
              exitSlide,
              vib,
              trillSemitones,
              strictDuration: strictDur,
              absTime: baseTime,
            });

            if (Array.isArray(voices) && voices.length) {
              allTabVoices.push(...voices);
              let strList = activeVoicesByString.get(entry.vStr);
              if (!strList) {
                strList = [];
                activeVoicesByString.set(entry.vStr, strList);
              }
              strList.push(...voices);
            }
          });
        }
        if (onCol) onCol(colIdx, Math.floor((stepStartMs / beatMs) % 4), colMs);
      }, fireMs);

      if (hasGap && onCol && gapMs > 12) {
        const nextColStartMs = baseDelayMs + stepStartMs + colMs + gapMs;
        const silenceStartMs = Math.min(nextColStartMs - 10, fireMs + colMs);
        if (silenceStartMs > fireMs + 5) {
          this.scheduleTimer(() => {
            if (sessionId !== this.playbackSessionId) return;
            onCol(-1, Math.floor(((stepStartMs + colMs) / beatMs) % 4), gapMs);
          }, silenceStartMs);
        }
      }

      cursorMs += colMs + gapMs;
    });

    return cursorMs;
  }

  playTab(tab, { bpm = 104, tuning = Theory.getTuning(), loop = false, onCol = null, onEnd = null } = {}) {
    this.stopSequence();
    if (!tab || !tab.cols || !tab.cols.length) return;
    const sessionId = this.playbackSessionId;
    const sharedVoiceState = { activeVoicesByString: new Map(), allTabVoices: [] };

    const runPass = () => {
      if (sessionId !== this.playbackSessionId) return;
      const totalMs = this.scheduleTabBar(tab, tuning, { bpm, baseDelayMs: 0, sessionId, onCol, voiceState: sharedVoiceState });
      this.scheduleTimer(() => {
        if (sessionId !== this.playbackSessionId) return;
        if (this.isLooping && loop) runPass();
        else if (onEnd) onEnd();
      }, totalMs);
    };
    this.isLooping = loop;
    runPass();
  }

  playChordWithCadence(midis, { bpm = 104, cadence = this.chordCadence, customSteps = null, loop = false, onBeatStep = null, onEnd = null } = {}) {
    this.stopSequence();
    const sessionId = this.playbackSessionId;

    const runPass = () => {
      if (sessionId !== this.playbackSessionId) return;
      const barMs = this.scheduleChordBar(midis, { bpm, cadence, customSteps, baseDelayMs: 0, sessionId, onBeatStep });
      this.scheduleTimer(() => {
        if (sessionId !== this.playbackSessionId) return;
        if (this.isLooping && loop) runPass();
        else if (onEnd) onEnd();
      }, barMs);
    };
    this.isLooping = loop;
    runPass();
  }

  playSequence(midis, { bpm = 120, subdivision = 2, cadence = this.melodicCadence, loop = false, onStep = null, onEnd = null } = {}) {
    this.stopSequence();
    if (!midis || !midis.length) return;
    const safeBpm = Math.max(30, Math.min(260, Number(bpm) || 120));
    const sessionId = this.playbackSessionId;

    let seq = midis.slice();
    if (cadence === 'asc_desc') {
      seq = [...midis, ...midis.slice(0, -1).reverse()];
    } else if (cadence === 'desc') {
      seq = midis.slice().reverse();
    } else if (cadence === 'alternate_thirds' && midis.length >= 3) {
      seq = [];
      for (let i = 0; i < midis.length - 2; i++) seq.push(midis[i], midis[i + 2]);
      seq.push(midis[midis.length - 2], midis[midis.length - 1]);
    }

    const palmMute = cadence === 'palm_mute';
    const legato = cadence === 'legato';
    const stepMs = (60000 / safeBpm) / Math.max(1, Number(subdivision) || 2);

    const runPass = () => {
      if (sessionId !== this.playbackSessionId) return;
      seq.forEach((midi, idx) => {
        const humanOffset = this.getHumanizeDelayMs(stepMs);
        this.scheduleTimer(() => {
          if (sessionId !== this.playbackSessionId) return;
          this.playNote(midi, Math.max(0.45, (stepMs / 1000) * (legato ? 2.2 : 1.7)), 0, 0.85, { palmMute, legato });
          if (onStep) onStep(midi, idx);
        }, Math.max(0, idx * stepMs + humanOffset));
      });

      this.scheduleTimer(() => {
        if (sessionId !== this.playbackSessionId) return;
        if (this.isLooping && loop) runPass();
        else if (onEnd) onEnd();
      }, seq.length * stepMs);
    };

    this.isLooping = loop;
    runPass();
  }

  /**
   * Plays a mixed progression of Chords (with variable step lengths), Guitar Tabs/Riffs,
   * and simultaneous Backing Chords + Lead Solo Tabs ('solo_layer') seamlessly!
   */
  playProgression(chordItems, { bpm = 104, cadence = this.chordCadence, loop = false, onChord = null, onBackingChord = null, onBeatStep = null, onTabCol = null, onEnd = null } = {}) {
    this.stopSequence();
    if (!Array.isArray(chordItems) || !chordItems.length) return;

    const sessionId = this.playbackSessionId;
    const sharedTabVoiceState = { activeVoicesByString: new Map(), allTabVoices: [] };

    const runPass = () => {
      if (sessionId !== this.playbackSessionId) return;
      let cursorMs = 0;

      chordItems.forEach((item, idx) => {
        if (!item) return;
        const offset = cursorMs;
        let itemDurMs = 0;

        if (item.kind === 'solo_layer') {
          // Lead TABs sit clearly above simultaneous Backing Chords in the mix
          const leadGainScale = item.leadGainScale ?? 1.25;
          const backingGainScale = item.backingGainScale ?? 0.56;

          // Track B: Lead Solo TABs
          let tabCursorMs = 0;
          const tabs = Array.isArray(item.tabs) ? item.tabs : [];
          tabs.forEach((tItem, subTabIdx) => {
            if (!tItem || !tItem.tab) return;
            const tOffset = offset + tabCursorMs;
            const tDur = this.scheduleTabBar(tItem.tab, tItem.tuning || item.tuning || Theory.getTuning(), {
              bpm,
              baseDelayMs: tOffset,
              sessionId,
              voiceState: sharedTabVoiceState,
              gainScale: leadGainScale,
              onCol: (colIdx, beatIdx, colMs) => {
                if (onTabCol) onTabCol(idx, colIdx, beatIdx, colMs, subTabIdx);
                if (onBeatStep) onBeatStep(idx, colIdx, beatIdx, colMs);
              },
            });
            tabCursorMs += tDur;
          });

          // Track A: Simultaneous Backing Chords (softer harmonic bed underneath lead TABs)
          let backingCursorMs = 0;
          const backing = Array.isArray(item.backingChords) ? item.backingChords : [];
          if (backing.length) {
            const maxSafetyPasses = 6;
            let pass = 0;
            do {
              for (let cIdx = 0; cIdx < backing.length; cIdx++) {
                if (pass > 0 && tabCursorMs > 0 && backingCursorMs >= tabCursorMs) break;
                const bCh = backing[cIdx];
                const bOffset = offset + backingCursorMs;
                const bDur = this.scheduleChordBar(bCh.midis || [], {
                  bpm,
                  cadence: bCh.cadence || cadence,
                  customSteps: bCh.customSteps || null,
                  baseDelayMs: bOffset,
                  sessionId,
                  gainScale: backingGainScale,
                  onBeatStep: (stepIdx, beatIdx, eighthMs) => {
                    if (!tabs.length && onBeatStep) onBeatStep(idx, stepIdx, beatIdx, eighthMs);
                  },
                });
                this.scheduleTimer(() => {
                  if (sessionId !== this.playbackSessionId) return;
                  if (onBackingChord) onBackingChord(idx, cIdx, bDur);
                }, bOffset);
                backingCursorMs += bDur;
              }
              pass++;
            } while (tabCursorMs > 0 && backingCursorMs < tabCursorMs - 250 && pass < maxSafetyPasses);
          }

          itemDurMs = Math.max(tabCursorMs, backingCursorMs);
          cursorMs += itemDurMs;
        } else if (item.kind === 'tab') {
          itemDurMs = this.scheduleTabBar(item.tab, item.tuning || Theory.getTuning(), {
            bpm,
            baseDelayMs: offset,
            sessionId,
            voiceState: sharedTabVoiceState,
            onCol: (colIdx, beatIdx, colMs) => {
              if (onTabCol) onTabCol(idx, colIdx, beatIdx, colMs, 0);
              if (onBeatStep) onBeatStep(idx, colIdx, beatIdx, colMs);
            },
          });
          cursorMs += itemDurMs;
        } else {
          const midis = Array.isArray(item) ? item : (Array.isArray(item.midis) ? item.midis : []);
          const customSteps = Array.isArray(item) ? null : item.customSteps;
          const chordCadence = Array.isArray(item) ? cadence : (item.cadence || cadence);
          itemDurMs = this.scheduleChordBar(midis, {
            bpm,
            cadence: chordCadence,
            customSteps,
            baseDelayMs: offset,
            sessionId,
            onBeatStep: (stepIdx, beatIdx, eighthMs) => {
              if (onBeatStep) onBeatStep(idx, stepIdx, beatIdx, eighthMs);
            },
          });
          cursorMs += itemDurMs;
        }

        this.scheduleTimer(() => {
          if (sessionId !== this.playbackSessionId) return;
          if (onChord) onChord(idx, itemDurMs);
        }, offset);
      });

      this.scheduleTimer(() => {
        if (sessionId !== this.playbackSessionId) return;
        if (this.isLooping && loop) runPass();
        else if (onEnd) onEnd();
      }, cursorMs);
    };

    this.isLooping = loop;
    runPass();
  }

  stopSequence() {
    this.playbackSessionId++;
    this.isLooping = false;
    this.activeTimers.forEach((id) => clearTimeout(id));
    this.activeTimers.clear();
    this.fadeOutAllVoices(0.035);
  }
}

export const AudioEngine = new GuitarAudioEngine();
