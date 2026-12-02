/**
 * Module 8: Interactive Music Trainer / Quiz (Treinador Interativo)
 * Clean timer unmount, visible scale quiz dots, properly delayed interval harmony,
 * tuning-aware question regeneration, XSS-safe history & accessibility.
 */

import { Theory } from '../core/theory.js';
import { ChordEngine } from '../core/chordEngine.js';
import { ScaleEngine } from '../core/scaleEngine.js';
import { Storage } from '../core/storage.js';
import { escapeHtml } from '../core/sanitize.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { renderFretboard } from '../ui/fretboard.js';
import { renderVerticalChordSVG } from '../ui/chordDiagram.js';
import { icon } from '../ui/icons.js';
import { DialogModal } from '../ui/dialogModal.js';

const QUIZ_MODE_LABELS = {
  note: 'Notas',
  chord: 'Acordes',
  scale: 'Escalas',
  interval: 'Intervalos',
  mixed: 'Misto',
};

export const ModTrainer = {
  id: 'trainer',
  state: {
    quizType: 'note',
    question: null,
    questionTuningId: null,
    answered: null,
    correct: 0,
    wrong: 0,
    streak: 0,
    bestStreak: 0,
    startedAt: null,
    elapsedSec: 0,
    timerId: null,
  },

  unmount() {
    this.stopTimer();
    AudioEngine.stopSequence();
  },

  stopTimer() {
    if (this.state.timerId) {
      clearInterval(this.state.timerId);
      this.state.timerId = null;
    }
  },

  startTimer(container) {
    this.stopTimer();
    if (!this.state.startedAt) this.state.startedAt = Date.now();
    this.state.timerId = setInterval(() => {
      if (!container.isConnected) {
        this.stopTimer();
        return;
      }
      this.state.elapsedSec = Math.floor((Date.now() - this.state.startedAt) / 1000);
      const el = container.querySelector('#quiz-timer-val');
      if (el) el.textContent = this.formatTime(this.state.elapsedSec);
    }, 1000);
  },

  formatTime(sec) {
    const clean = Number.isFinite(Number(sec)) ? Math.max(0, Math.floor(Number(sec))) : 0;
    const m = String(Math.floor(clean / 60)).padStart(2, '0');
    const s = String(clean % 60).padStart(2, '0');
    return `${m}:${s}`;
  },

  pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  },

  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  generateQuestion() {
    const tuning = Theory.getTuning();
    this.state.questionTuningId = tuning.id;
    const types = ['note', 'chord', 'scale', 'interval'];
    const actualType = this.state.quizType === 'mixed' ? this.pickRandom(types) : this.state.quizType;

    if (actualType === 'note') {
      const stringIdx = Math.floor(Math.random() * tuning.strings);
      const fret = Math.floor(Math.random() * 13);
      const midi = Theory.getFretMidi(stringIdx, fret, tuning);
      const pc = Theory.mod12(midi);
      const correctLabel = Theory.pcToNote(pc, false);

      const distractors = new Set([correctLabel]);
      while (distractors.size < 4) distractors.add(Theory.pcToNote(Math.floor(Math.random() * 12), false));

      return {
        type: 'note',
        prompt: `Qual é esta nota na ${tuning.strings - stringIdx}ª corda, casa ${fret}?`,
        correctAnswer: correctLabel,
        options: this.shuffle([...distractors]),
        explanation: `Na afinação ${tuning.short}, a ${tuning.strings - stringIdx}ª corda solta é ${tuning.notes[stringIdx]} + ${fret} semitons = ${correctLabel}.`,
        visual: {
          kind: 'fretboard',
          positions: [{ stringIdx, fret, note: '?', short: '?', degree: '?', customColor: '#f59e0b', isRoot: true }],
        },
        play: () => {
          AudioEngine.stopSequence();
          AudioEngine.playNote(midi, 1.8);
        },
      };
    }

    if (actualType === 'chord') {
      const pool = ['maj', 'min', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug', 'add9'];
      let rootPc = Math.floor(Math.random() * 12);
      let typeId = this.pickRandom(pool);
      let voicing = ChordEngine.getVoicings(rootPc, typeId, tuning)[0] || null;
      // Retry to guarantee a playable voicing in alternative tunings
      for (let attempt = 0; !voicing && attempt < 12; attempt++) {
        rootPc = Math.floor(Math.random() * 12);
        typeId = this.pickRandom(pool);
        voicing = ChordEngine.getVoicings(rootPc, typeId, tuning)[0] || null;
      }
      const ct = Theory.getChordType(typeId);
      // Use identical spelling as the chord diagram (baseSymbol) to prevent A# vs Bb contradiction
      const correctLabel = Theory.getChordDisplayName(rootPc, typeId);

      const distractors = new Set([correctLabel]);
      while (distractors.size < 4) {
        const altType = this.pickRandom(pool);
        const altRoot = Math.random() > 0.4 ? rootPc : Math.floor(Math.random() * 12);
        distractors.add(Theory.getChordDisplayName(altRoot, altType));
      }

      const fallbackMidis = ct.intervals.map((iv) => 48 + rootPc + iv);
      return {
        type: 'chord',
        prompt: 'Qual é este acorde?',
        correctAnswer: correctLabel,
        options: this.shuffle([...distractors]),
        explanation: `${correctLabel} (${ct.name}) possui fórmula ${ct.formula} com notas ${Theory.getChordNotes(rootPc, typeId).map((n) => n.note).join(' - ')}.`,
        visual: { kind: 'chord', voicing },
        play: () => {
          AudioEngine.stopSequence();
          const midis = voicing ? voicing.stringNotes.filter((n) => !n.muted).map((n) => n.midi) : fallbackMidis;
          AudioEngine.playChord(midis, { strumMs: 32 });
        },
      };
    }

    if (actualType === 'scale') {
      const rootPc = this.pickRandom([0, 2, 4, 5, 7, 9]);
      const pool = ['major', 'natural_minor', 'pentatonic_minor', 'pentatonic_major', 'blues', 'dorian', 'mixolydian', 'phrygian', 'lydian', 'harmonic_minor'];
      const scId = this.pickRandom(pool);
      const sc = Theory.getScale(scId);
      const useFlats = Theory.useFlatsForRoot(rootPc, sc.intervals);
      const rootName = Theory.pcToNote(rootPc, useFlats);
      const correctLabel = `${rootName} ${sc.name}`;

      const distractors = new Set([correctLabel]);
      while (distractors.size < 4) {
        distractors.add(`${rootName} ${Theory.getScale(this.pickRandom(pool)).name}`);
      }

      return {
        type: 'scale',
        prompt: `Qual é esta escala com tônica em ${rootName} (marcada em dourado)?`,
        correctAnswer: correctLabel,
        options: this.shuffle([...distractors]),
        explanation: `${correctLabel} tem fórmula ${sc.formula}. Característica: ${sc.characteristic}.`,
        visual: { kind: 'fretboard_scale', positions: ScaleEngine.getFretboardPositions(rootPc, sc.intervals, tuning, 12) },
        play: () => {
          const base = 48 + rootPc;
          AudioEngine.playSequence([...sc.intervals.map((iv) => base + iv), base + 12], { bpm: 135, subdivision: 2, cadence: 'asc' });
        },
      };
    }

    // Interval question — guarantee both notes stay strictly within rendered fretboard (0..14)
    const s1 = Math.floor(Math.random() * Math.max(1, tuning.strings - 2));
    const targetIv = 1 + Math.floor(Math.random() * 11);
    const maxF1 = Math.max(1, 14 - targetIv);
    const f1 = 1 + Math.floor(Math.random() * Math.min(7, maxF1));
    const midi1 = Theory.getFretMidi(s1, f1, tuning);
    const midi2 = midi1 + targetIv;

    let s2 = s1 + 1;
    let f2 = midi2 - tuning.midi[s2];
    if (f2 < 0 || f2 > 14) {
      if (s1 + 2 < tuning.strings) {
        const f3 = midi2 - tuning.midi[s1 + 2];
        if (f3 >= 0 && f3 <= 14) {
          s2 = s1 + 2;
          f2 = f3;
        } else {
          s2 = s1;
          f2 = Math.min(14, f1 + targetIv);
        }
      } else {
        s2 = s1;
        f2 = Math.min(14, f1 + targetIv);
      }
    }

    const ivInfo = Theory.getIntervalInfo(targetIv);
    const correctLabel = `${ivInfo.short} — ${ivInfo.name}`;
    const distractors = new Set([correctLabel]);
    while (distractors.size < 4) {
      const alt = Theory.getIntervalInfo(1 + Math.floor(Math.random() * 11));
      distractors.add(`${alt.short} — ${alt.name}`);
    }

    return {
      type: 'interval',
      prompt: 'Qual é o intervalo entre a nota dourada (Tônica) e a nota azul?',
      correctAnswer: correctLabel,
      options: this.shuffle([...distractors]),
      explanation: `Distância de ${targetIv} semitom(ns): ${ivInfo.name} (${ivInfo.short}).`,
      visual: {
        kind: 'fretboard',
        positions: [
          { stringIdx: s1, fret: f1, note: 'R', short: 'R', degree: 'R', customColor: '#f59e0b', isRoot: true },
          { stringIdx: s2, fret: f2, note: '?', short: '?', degree: '?', customColor: '#38bdf8', isRoot: false },
        ],
      },
      play: () => {
        AudioEngine.stopSequence();
        // Melodic first (t=0s, t=0.45s), then harmonic dyad (t=1.05s) without overlapping t=0s!
        AudioEngine.playNote(midi1, 0.9, 0);
        AudioEngine.playNote(midi2, 0.9, 0.45);
        AudioEngine.playChord([midi1, midi2], { strumMs: 12, duration: 1.5, delaySec: 1.05 });
      },
    };
  },

  render(container, app) {
    const curTuning = Theory.getTuning();
    if (!this.state.question || this.state.questionTuningId !== curTuning.id) {
      this.state.question = this.generateQuestion();
      this.state.answered = null;
    }
    this.startTimer(container);

    const q = this.state.question;
    const total = this.state.correct + this.state.wrong;
    const acc = total ? Math.round((this.state.correct / total) * 100) : 0;
    const stats = Storage.getQuizStats();

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Treinador Interativo (Quiz)</h2>
          <p class="module-subtitle">Desenvolva leitura do braço e percepção auditiva com estatísticas salvas.</p>
        </div>
        <div class="action-bar">
          <button type="button" id="quiz-save-session" class="btn btn-secondary btn-sm" ${total === 0 ? 'disabled' : ''}>${icon('check', 14)} Salvar Sessão</button>
          <button type="button" id="quiz-reset-session" class="btn btn-ghost btn-sm">${icon('rotateCcw', 14)} Reiniciar</button>
        </div>
      </div>

      <section class="card">
        <div class="controls-split" style="margin-bottom:0;">
          <div class="segmented-tabs compact" role="tablist" aria-label="Tipo de exercício">
            ${[
              ['note', 'Notas'],
              ['chord', 'Acordes'],
              ['scale', 'Escalas'],
              ['interval', 'Intervalos'],
              ['mixed', 'Misto'],
            ].map(([id, label]) => `
              <button type="button" role="tab" aria-selected="${this.state.quizType === id}" class="seg-tab ${this.state.quizType === id ? 'active' : ''}" data-qtype="${id}">${id === 'mixed' ? icon('shuffle', 13) : ''} ${label}</button>
            `).join('')}
          </div>
          <div class="quiz-hud">
            <span class="hud-chip good icon-label" title="Acertos">${icon('check', 13)} ${this.state.correct}</span>
            <span class="hud-chip bad icon-label" title="Erros">${icon('close', 13)} ${this.state.wrong}</span>
            <span class="hud-chip info" title="Precisão">${acc}%</span>
            <span class="hud-chip gold icon-label" title="Sequência atual">${icon('flame', 13)} ${this.state.streak}</span>
            <span class="hud-chip mono-text icon-label" title="Tempo de sessão">${icon('clock', 13)} <span id="quiz-timer-val">${this.formatTime(this.state.elapsedSec)}</span></span>
          </div>
        </div>
      </section>

      <section class="card quiz-stage-card">
        <div class="quiz-stage-head">
          <h3 class="section-title">${escapeHtml(q.prompt)}</h3>
          <button type="button" id="quiz-replay-audio" class="btn btn-primary btn-sm">${icon('volumeOn', 14)} Ouvir Áudio</button>
        </div>

        <div class="quiz-visual-box" id="quiz-visual-mount"></div>

        <div class="quiz-options-grid">
          ${q.options.map((opt) => {
            let cls = '';
            if (this.state.answered) {
              if (opt === q.correctAnswer) cls = 'opt-correct';
              else if (opt === this.state.answered.selected) cls = 'opt-wrong';
            }
            return `
              <button type="button" class="quiz-opt-btn ${cls}" data-opt="${escapeHtml(opt)}" ${this.state.answered ? 'disabled' : ''}>${escapeHtml(opt)}</button>
            `;
          }).join('')}
        </div>

        ${this.state.answered ? `
          <div class="quiz-feedback ${this.state.answered.isCorrect ? 'good' : 'bad'}">
            <div>
              <strong class="icon-label">${icon(this.state.answered.isCorrect ? 'check' : 'close', 15)} ${this.state.answered.isCorrect ? 'Resposta Correta!' : `Correta: ${escapeHtml(q.correctAnswer)}`}</strong>
              <p class="small" style="margin-top:4px;">${escapeHtml(q.explanation)}</p>
            </div>
            <button type="button" id="quiz-next" class="btn btn-primary">Próxima ${icon('arrowRight', 14)}</button>
          </div>
        ` : ''}
      </section>

      <section class="card">
        <div class="card-header-row">
          <h3 class="section-title">Histórico de Desempenho</h3>
          ${stats.sessions.length ? `<button type="button" id="quiz-clear-hist" class="btn btn-ghost btn-xs">${icon('trash', 12)} Limpar</button>` : ''}
        </div>
        <div class="stats-summary-grid">
          <div class="stat-tile"><span>Acertos</span><strong class="text-green">${stats.totalCorrect}</strong></div>
          <div class="stat-tile"><span>Erros</span><strong class="text-red">${stats.totalWrong}</strong></div>
          <div class="stat-tile"><span>Precisão</span><strong>${stats.totalCorrect + stats.totalWrong ? Math.round((stats.totalCorrect / (stats.totalCorrect + stats.totalWrong)) * 100) : 0}%</strong></div>
          <div class="stat-tile"><span>Melhor Sequência</span><strong class="text-gold">${stats.bestStreak}</strong></div>
        </div>

        ${stats.sessions.length ? `
          <div class="table-scroll" style="margin-top:14px;">
            <table class="data-table">
              <thead>
                <tr><th>Data</th><th>Modo</th><th>Acertos</th><th>Erros</th><th>Precisão</th><th>Tempo</th></tr>
              </thead>
              <tbody>
                ${stats.sessions.slice(0, 8).map((s) => {
                  const d = new Date(Number(s.date) || Date.now());
                  const dateStr = Number.isNaN(d.getTime()) ? '—' : `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
                  const modeLabel = QUIZ_MODE_LABELS[s.mode] || String(s.mode || 'Quiz');
                  return `
                    <tr>
                      <td>${escapeHtml(dateStr)}</td>
                      <td><span class="badge badge-info">${escapeHtml(modeLabel)}</span></td>
                      <td class="text-green"><strong>${Number(s.correct) || 0}</strong></td>
                      <td class="text-red">${Number(s.wrong) || 0}</td>
                      <td><strong>${Number(s.accuracy) || 0}%</strong></td>
                      <td><code>${this.formatTime(s.durationSec)}</code></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `<p class="muted-text small" style="margin-top:12px;">Clique em <strong>Salvar Sessão</strong> após responder algumas perguntas para registrar seu progresso.</p>`}
      </section>
    `;

    const visMount = container.querySelector('#quiz-visual-mount');
    if (q.visual.kind === 'chord' && q.visual.voicing) {
      // Mask both the chord title AND bottom note names before answering so the answer isn't leaked!
      const masked = {
        ...q.visual.voicing,
        symbol: this.state.answered ? q.correctAnswer : '???',
        stringNotes: this.state.answered
          ? q.visual.voicing.stringNotes
          : q.visual.voicing.stringNotes.map((sn) => ({ ...sn, note: sn.muted ? 'X' : '•' })),
      };
      visMount.innerHTML = `<div class="svg-center">${renderVerticalChordSVG(masked)}</div>`;
    } else if (q.visual.kind === 'fretboard' || q.visual.kind === 'fretboard_scale') {
      visMount.innerHTML = `<div class="fretboard-scroll" id="quiz-fb-inner"></div>`;
      renderFretboard(visMount.querySelector('#quiz-fb-inner'), {
        id: 'quiz-fb-svg',
        tuning: curTuning,
        startFret: 0,
        endFret: 14,
        // Use 'notes' (NOT 'roots') before answering so all non-root scale tones render as blue '•' dots!
        displayMode: q.visual.kind === 'fretboard_scale' ? (this.state.answered ? 'intervals' : 'notes') : 'notes',
        positions: q.visual.kind === 'fretboard_scale'
          ? q.visual.positions.map((p) => ({
              ...p,
              note: this.state.answered ? p.note : (p.isRoot ? p.note : '•'),
              customColor: p.isRoot ? '#f59e0b' : '#38bdf8',
            }))
          : q.visual.positions,
        interactive: false,
      });
    }

    this.bindEvents(container, app, q);
  },

  bindEvents(container, app, q) {
    container.querySelectorAll('[data-qtype]').forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioEngine.stopSequence();
        this.state.quizType = btn.dataset.qtype;
        this.state.question = this.generateQuestion();
        this.state.answered = null;
        this.render(container, app);
        this.state.question.play();
      });
    });

    container.querySelector('#quiz-replay-audio')?.addEventListener('click', () => q.play());

    container.querySelectorAll('.quiz-opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.state.answered) return;
        const selected = btn.dataset.opt;
        const isCorrect = selected === q.correctAnswer;
        this.state.answered = { selected, isCorrect };
        if (isCorrect) {
          this.state.correct++;
          this.state.streak++;
          this.state.bestStreak = Math.max(this.state.bestStreak, this.state.streak);
        } else {
          this.state.wrong++;
          this.state.streak = 0;
        }
        this.render(container, app);
      });
    });

    container.querySelector('#quiz-next')?.addEventListener('click', () => {
      AudioEngine.stopSequence();
      this.state.question = this.generateQuestion();
      this.state.answered = null;
      this.render(container, app);
      this.state.question.play();
    });

    container.querySelector('#quiz-save-session')?.addEventListener('click', () => {
      const total = this.state.correct + this.state.wrong;
      if (!total) return;
      Storage.recordQuizSession({
        mode: this.state.quizType,
        correct: this.state.correct,
        wrong: this.state.wrong,
        accuracy: Math.round((this.state.correct / total) * 100),
        bestStreak: this.state.bestStreak,
        durationSec: this.state.elapsedSec,
      });
      this.state.correct = 0;
      this.state.wrong = 0;
      this.state.streak = 0;
      this.state.bestStreak = 0;
      this.state.startedAt = Date.now();
      this.state.elapsedSec = 0;
      app.toast('Sessão salva no histórico!');
      this.render(container, app);
    });

    container.querySelector('#quiz-reset-session')?.addEventListener('click', () => {
      AudioEngine.stopSequence();
      this.state.correct = 0;
      this.state.wrong = 0;
      this.state.streak = 0;
      this.state.bestStreak = 0;
      this.state.startedAt = Date.now();
      this.state.elapsedSec = 0;
      this.state.question = this.generateQuestion();
      this.state.answered = null;
      this.render(container, app);
    });

    container.querySelector('#quiz-clear-hist')?.addEventListener('click', async () => {
      const ok = await DialogModal.confirm({
        title: 'Limpar histórico do Quiz?',
        message: 'Todas as estatísticas e sessões salvas no Treinador serão apagadas permanentemente.',
        confirmLabel: 'Limpar Histórico',
        cancelLabel: 'Cancelar',
        danger: true,
      });
      if (!ok) return;
      Storage.clearQuizStats();
      app.toast('Histórico limpo.');
      this.render(container, app);
    });
  },
};
