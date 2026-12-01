/**
 * Musical AI & Voice Leading Engine
 * Suggests scales over chords, arpeggios over progressions,
 * harmonic substitutions, and optimal voice-leading shapes.
 */

import { Theory } from './theory.js';
import { ChordEngine } from './chordEngine.js';

function pairVoicesTopDown(prevNotes, nextNotes) {
  const topPrev = prevNotes.slice(-4);
  const topNext = nextNotes.slice(-4);
  const count = Math.min(topPrev.length, topNext.length);
  // Align from soprano downward so the highest voice always pairs with the highest voice
  const pAligned = topPrev.slice(topPrev.length - count);
  const nAligned = topNext.slice(topNext.length - count);
  const movements = [];
  let totalSemitones = 0;

  for (let v = 0; v < count; v++) {
    const delta = nAligned[v].midi - pAligned[v].midi;
    totalSemitones += Math.abs(delta);
    movements.push({
      from: pAligned[v].note,
      to: nAligned[v].note,
      delta,
      type: delta === 0 ? 'Nota Comum' : Math.abs(delta) <= 2 ? 'Grau Conjunto' : 'Salto',
    });
  }
  return { movements, totalSemitones };
}

export const HarmonyAI = {
  /**
   * Suggests the best scales to improvise over a given chord (rootPc, chordTypeId).
   * Supports root-shifted parent scales (e.g., Locrian #2 = Melodic Minor b3 above m7b5).
   */
  suggestScalesForChord(rootPc, chordTypeId) {
    const rPc = Theory.mod12(rootPc);
    const ct = Theory.getChordType(chordTypeId);
    const chordPcs = new Set(ct.intervals.map((iv) => Theory.mod12(rPc + iv)));

    const rules = {
      maj: ['major', 'lydian', 'pentatonic_major', 'mixolydian', 'bebop_major'],
      min: ['natural_minor', 'dorian', 'pentatonic_minor', 'phrygian', 'melodic_minor'],
      '5': ['pentatonic_minor', 'natural_minor', 'blues', 'dorian', 'phrygian'],
      '7': ['mixolydian', 'blues', 'bebop_dominant', 'lydian_dominant', 'pentatonic_minor'],
      maj7: ['major', 'lydian', 'pentatonic_major', 'bebop_major'],
      m7: ['dorian', 'natural_minor', 'pentatonic_minor', 'blues', 'phrygian'],
      mMaj7: ['melodic_minor', 'harmonic_minor', 'pentatonic_minor'],
      m7b5: ['locrian', { scaleId: 'melodic_minor', rootShift: 3, customLabel: 'Lócrio #2 (Menor Melódica b3 acima)' }],
      dim: ['diminished_wh', { scaleId: 'harmonic_minor', rootShift: 1, customLabel: 'Menor Harmônica (1 semitom acima)' }],
      dim7: ['diminished_wh', { scaleId: 'harmonic_minor', rootShift: 1, customLabel: 'Menor Harmônica (1 semitom acima)' }],
      aug: ['whole_tone', { scaleId: 'melodic_minor', rootShift: 9, customLabel: 'Lídio Aumentado (Menor Melódica 3ª abaixo)' }],
      '7#5': ['whole_tone', 'altered', 'phrygian_dominant'],
      '7b5': ['lydian_dominant', 'whole_tone', 'altered'],
      '7b9': ['diminished_hw', 'phrygian_dominant', 'altered'],
      '7#9': ['altered', 'blues', 'diminished_hw'],
      'maj7#11': ['lydian', 'pentatonic_major'],
      sus2: ['major', 'mixolydian', 'pentatonic_major', 'lydian'],
      sus4: ['mixolydian', 'dorian', 'major', 'pentatonic_minor'],
      '7sus4': ['mixolydian', 'dorian', 'pentatonic_minor'],
      add9: ['major', 'lydian', 'pentatonic_major'],
      madd9: ['dorian', 'natural_minor', 'melodic_minor', 'pentatonic_minor'],
      '69': ['major', 'lydian', 'pentatonic_major'],
      '9': ['mixolydian', 'bebop_dominant', 'lydian_dominant', 'blues'],
      m9: ['dorian', 'natural_minor', 'pentatonic_minor'],
      maj9: ['major', 'lydian', 'pentatonic_major'],
      '11': ['mixolydian', 'dorian', 'pentatonic_minor'],
      m11: ['dorian', 'natural_minor', 'pentatonic_minor'],
      '13': ['mixolydian', 'lydian_dominant', 'bebop_dominant'],
      '6': ['major', 'pentatonic_major', 'lydian'],
      m6: ['dorian', 'melodic_minor'],
    };

    const qualityFallback = {
      Maior: ['major', 'lydian', 'pentatonic_major'],
      Menor: ['dorian', 'natural_minor', 'pentatonic_minor'],
      Dominante: ['mixolydian', 'lydian_dominant', 'blues'],
      Alterado: ['altered', 'whole_tone', 'diminished_hw'],
      Diminuto: ['diminished_wh'],
      'Meio-Diminuto': ['locrian'],
      Aumentado: ['whole_tone'],
      Suspenso: ['mixolydian', 'dorian', 'major'],
      Neutro: ['pentatonic_minor', 'dorian', 'blues'],
    };

    const entries = rules[chordTypeId] || qualityFallback[ct.quality] || ['major', 'dorian', 'mixolydian'];
    const suggestions = [];

    for (const entry of entries) {
      const scId = typeof entry === 'string' ? entry : entry.scaleId;
      const shift = typeof entry === 'string' ? 0 : (entry.rootShift || 0);
      const customLabel = typeof entry === 'string' ? null : entry.customLabel;
      const sc = Theory.getScale(scId);
      if (!sc) continue;

      const scaleRoot = Theory.mod12(rPc + shift);
      const useFlats = Theory.useFlatsForRoot(scaleRoot, sc.intervals);
      const scaleRootName = Theory.pcToNote(scaleRoot, useFlats);
      const scPcs = new Set(sc.intervals.map((iv) => Theory.mod12(scaleRoot + iv)));

      let hits = 0;
      chordPcs.forEach((p) => {
        if (scPcs.has(p)) hits++;
      });
      const match = Math.round((hits / chordPcs.size) * 100);

      const tensions = sc.intervals
        .filter((iv) => !chordPcs.has(Theory.mod12(scaleRoot + iv)))
        .map((iv) => {
          const notePc = Theory.mod12(scaleRoot + iv);
          const relIv = Theory.mod12(notePc - rPc);
          return `${Theory.getIntervalInfo(relIv).short} (${Theory.pcToNote(notePc, useFlats)})`;
        });

      suggestions.push({
        scaleId: sc.id,
        rootPc: scaleRoot,
        title: customLabel ? `${scaleRootName} ${sc.name} — ${customLabel}` : `${scaleRootName} ${sc.name}`,
        match,
        mood: sc.mood,
        characteristic: sc.characteristic,
        tensions: tensions.slice(0, 4),
        reason: match === 100
          ? 'Contém 100% das notas do acorde com tensões musicais naturais.'
          : 'Cria contraste bluesy/modal expressivo sobre o acorde.',
      });
    }

    return suggestions;
  },

  /**
   * Suggests arpeggios (direct + upper-structure superimpositions) over a progression.
   */
  suggestArpeggiosForProgression(keyPc, progChords) {
    const useFlats = Theory.useFlatsForRoot(keyPc);
    const directMap = {
      maj: 'maj7', maj7: 'maj7', maj9: 'maj7', 'maj7#11': 'maj7', '6': 'maj7', '69': 'maj7', add9: 'maj',
      sus2: 'maj', sus4: 'maj',
      min: 'm7', m7: 'm7', m9: 'm7', m6: 'm7', m11: 'm7', madd9: 'min', mMaj7: 'min',
      '7': '7', '9': '7', '11': '7', '13': '7', '7sus4': '7', '7#9': '7', '7b9': '7', '7#5': 'aug', '7b5': '7',
      m7b5: 'm7b5', dim: 'dim7', dim7: 'dim7', aug: 'aug', '5': 'min',
    };

    return (progChords || []).map((ch) => {
      const cRoot = Theory.mod12(keyPc + ch.degree);
      const chordName = Theory.getChordDisplayName(cRoot, ch.type);
      const recs = [];

      // Diatonic V triad should suggest Dominant 7 arpeggio (b7 stays in key), not Maj7
      const isDiatonicV = ch.type === 'maj' && Theory.mod12(ch.degree) === 7;
      const primaryArp = isDiatonicV ? '7' : (directMap[ch.type] || 'maj');
      const arpObj = Theory.getArpeggio(primaryArp);
      const isTriadArp = arpObj.intervals.length <= 3;

      recs.push({
        label: `${Theory.pcToNote(cRoot, useFlats)}${arpObj.symbol}`,
        rootPc: cRoot,
        arpId: primaryArp,
        role: isTriadArp
          ? 'Arpejo Direto (Tríade 1-3-5)'
          : 'Arpejo Direto (Notas-alvo 1-3-5-7)',
      });

      if (['maj', 'maj7', 'maj9', 'maj7#11', '6', '69', 'add9'].includes(ch.type) && !isDiatonicV) {
        const thirdPc = Theory.mod12(cRoot + 4);
        recs.push({
          label: `${Theory.pcToNote(thirdPc, useFlats)}m7`,
          rootPc: thirdPc,
          arpId: 'm7',
          role: 'Superposição (destaca 3, 5, 7 e 9ª)',
        });
      } else if (['min', 'm7', 'm9', 'm11', 'madd9'].includes(ch.type)) {
        const b3Pc = Theory.mod12(cRoot + 3);
        recs.push({
          label: `${Theory.pcToNote(b3Pc, useFlats)}maj7`,
          rootPc: b3Pc,
          arpId: 'maj7',
          role: 'Superposição (destaca b3, 5, b7 e 9ª)',
        });
      } else if (['7', '9', '13', '11', '7sus4'].includes(ch.type) || isDiatonicV) {
        const thirdPc = Theory.mod12(cRoot + 4);
        recs.push({
          label: `${Theory.pcToNote(thirdPc, useFlats)}m7b5`,
          rootPc: thirdPc,
          arpId: 'm7b5',
          role: 'Superposição Dominante (destaca 3, 5, b7 e 9ª)',
        });
        const b9Dim = Theory.mod12(cRoot + 1);
        recs.push({
          label: `${Theory.pcToNote(b9Dim, useFlats)}dim7`,
          rootPc: b9Dim,
          arpId: 'dim7',
          role: 'Tensão b9 (resolução forte pro próximo acorde)',
        });
      } else if (ch.type === '7b9') {
        const thirdPc = Theory.mod12(cRoot + 4);
        recs.push({
          label: `${Theory.pcToNote(thirdPc, useFlats)}dim7`,
          rootPc: thirdPc,
          arpId: 'dim7',
          role: 'Superposição 7b9 (notas 3, 5, b7 e b9 — sem choque de 9ª natural)',
        });
      } else if (ch.type === '7#9') {
        const b3Pc = Theory.mod12(cRoot + 3);
        recs.push({
          label: `${Theory.pcToNote(b3Pc, useFlats)}maj7`,
          rootPc: b3Pc,
          arpId: 'maj7',
          role: 'Superposição Alterada (destaca #9, 5, b7 e 9ª alterada)',
        });
      }

      return { chordName, roman: ch.roman, recommendations: recs };
    });
  },

  /**
   * Suggests harmonic substitutions for a chord in context of keyPc.
   */
  suggestSubstitutions(rootPc, chordTypeId, keyPc = rootPc) {
    const rPc = Theory.mod12(rootPc);
    const ct = Theory.getChordType(chordTypeId);
    const useFlats = Theory.useFlatsForRoot(keyPc, ct);
    const subs = [];

    if (ct.quality === 'Dominante' || ct.quality === 'Alterado') {
      const tritonePc = Theory.mod12(rPc + 6);
      subs.push({
        type: 'Substituto Trítono (SubV7)',
        chord: `${Theory.pcToNote(tritonePc, useFlats)}7`,
        rootPc: tritonePc,
        chordTypeId: '7',
        explanation: 'Compartilha o mesmo trítono (3ª e b7ª invertidas), criando baixo cromático descendente.',
      });
      const dimPc = Theory.mod12(rPc + 4);
      subs.push({
        type: 'Diminuto sobre a 3ª',
        chord: `${Theory.pcToNote(dimPc, useFlats)}dim7`,
        rootPc: dimPc,
        chordTypeId: 'dim7',
        explanation: 'Equivale ao dominante com b9 sem a tônica — tensão elegante para resolução.',
      });
      subs.push({
        type: 'Dominante Alterado',
        chord: `${Theory.pcToNote(rPc, useFlats)}7#5`,
        rootPc: rPc,
        chordTypeId: '7#5',
        explanation: 'Adiciona a #5 puxando dramaticamente para a 3ª do acorde de resolução.',
      });
    } else if (ct.quality === 'Maior') {
      const relMin = Theory.mod12(rPc + 9);
      subs.push({
        type: 'Relativo Menor (vi)',
        chord: `${Theory.pcToNote(relMin, useFlats)}m7`,
        rootPc: relMin,
        chordTypeId: 'm7',
        explanation: 'Compartilha 3 notas em comum, mantendo a função tônica com cor mais emocional.',
      });
      const mediant = Theory.mod12(rPc + 4);
      subs.push({
        type: 'Mediante Menor (iii)',
        chord: `${Theory.pcToNote(mediant, useFlats)}m7`,
        rootPc: mediant,
        chordTypeId: 'm7',
        explanation: 'Substituição de tônica sofisticada (notas 3-5-7-9 do acorde original).',
      });
      subs.push({
        type: 'Cor Lídia / Extensão',
        chord: `${Theory.pcToNote(rPc, useFlats)}maj9`,
        rootPc: rPc,
        chordTypeId: 'maj9',
        explanation: 'Enriquece a tríade maior adicionando 7ª maior e 9ª sem mudar a função.',
      });
    } else if (ct.quality === 'Menor') {
      const relMaj = Theory.mod12(rPc + 3);
      subs.push({
        type: 'Relativo Maior (bIII)',
        chord: `${Theory.pcToNote(relMaj, useFlats)}maj7`,
        rootPc: relMaj,
        chordTypeId: 'maj7',
        explanation: 'Substituição diatônica direta com 3 notas compartilhadas.',
      });
      subs.push({
        type: 'Empréstimo Dórico (m6)',
        chord: `${Theory.pcToNote(rPc, useFlats)}m6`,
        rootPc: rPc,
        chordTypeId: 'm6',
        explanation: 'Traz o brilho da 6ª maior do modo Dórico — ideal para Funk, Jazz e Bossa.',
      });
      const secDom = Theory.mod12(rPc + 7);
      subs.push({
        type: 'Dominante Secundária (V7/alvo)',
        chord: `${Theory.pcToNote(secDom, useFlats)}7`,
        rootPc: secDom,
        chordTypeId: '7',
        explanation: 'Insira este acorde antes para preparar a chegada com forte atração harmônica.',
      });
    } else if (ct.quality === 'Meio-Diminuto') {
      const minorSub = Theory.mod12(rPc + 3);
      subs.push({
        type: 'Menor com 6ª (Inversão)',
        chord: `${Theory.pcToNote(minorSub, useFlats)}m6`,
        rootPc: minorSub,
        chordTypeId: 'm6',
        explanation: 'Meio-diminuto e menor com 6ª a uma terça menor acima possuem exatamente as mesmas 4 notas!',
      });
    } else if (ct.quality === 'Diminuto') {
      const symPc = Theory.mod12(rPc + 3);
      subs.push({
        type: 'Inversão Simétrica (+3 semitons)',
        chord: `${Theory.pcToNote(symPc, useFlats)}dim7`,
        rootPc: symPc,
        chordTypeId: 'dim7',
        explanation: 'O acorde diminuto 7 é simétrico: deslocar 3 semitons gera exatamente as mesmas 4 notas.',
      });
      const domBase = Theory.mod12(rPc + 8);
      subs.push({
        type: 'Dominante 7b9 Equivalente',
        chord: `${Theory.pcToNote(domBase, useFlats)}7b9`,
        rootPc: domBase,
        chordTypeId: '7b9',
        explanation: 'Um dim7 sobre a 3ª maior de um dominante corresponde exatamente ao acorde 7b9 sem fundamental.',
      });
    } else if (ct.quality === 'Aumentado') {
      const symAug = Theory.mod12(rPc + 4);
      subs.push({
        type: 'Inversão Simétrica (+4 semitons)',
        chord: `${Theory.pcToNote(symAug, useFlats)}aug`,
        rootPc: symAug,
        chordTypeId: 'aug',
        explanation: 'A tríade aumentada divide a oitava em 3 terças maiores iguais — mesmas notas a cada 4 semitons.',
      });
      subs.push({
        type: 'Dominante 7#5',
        chord: `${Theory.pcToNote(rPc, useFlats)}7#5`,
        rootPc: rPc,
        chordTypeId: '7#5',
        explanation: 'Adiciona a b7 criando atração dominante forte mantendo a 5ª aumentada.',
      });
    } else if (ct.quality === 'Suspenso') {
      subs.push({
        type: 'Dominante Suspenso (7sus4)',
        chord: `${Theory.pcToNote(rPc, useFlats)}7sus4`,
        rootPc: rPc,
        chordTypeId: '7sus4',
        explanation: 'Adiciona a b7 criando tensão modal moderna usada em Soul, Pop e Fusion.',
      });
      const fifthPc = Theory.mod12(rPc + 7);
      subs.push({
        type: 'Inversão Relativa (sus2 / sus4)',
        chord: `${Theory.pcToNote(fifthPc, useFlats)}${ct.id === 'sus4' ? 'sus2' : 'sus4'}`,
        rootPc: fifthPc,
        chordTypeId: ct.id === 'sus4' ? 'sus2' : 'sus4',
        explanation: 'Acordes sus4 e sus2 a uma 5ª/4ª de distância compartilham exatamente as mesmas 3 notas.',
      });
    } else {
      // Power chord ('5' / Neutro)
      subs.push({
        type: 'Enriquecimento Menor (m7)',
        chord: `${Theory.pcToNote(rPc, useFlats)}m7`,
        rootPc: rPc,
        chordTypeId: 'm7',
        explanation: 'Como o Power Chord não tem terça, adicionar b3 e b7 abre o riff para texturas menores/rock.',
      });
      subs.push({
        type: 'Enriquecimento Suspenso (sus2)',
        chord: `${Theory.pcToNote(rPc, useFlats)}sus2`,
        rootPc: rPc,
        chordTypeId: 'sus2',
        explanation: 'Adiciona a 9ª mantendo o caráter aberto sem definir modo maior ou menor.',
      });
    }

    return subs;
  },

  /**
   * Selects optimal voice-led shapes across a chord progression,
   * minimizing total fret/pitch movement between consecutive chords.
   */
  computeVoiceLeading(keyPc, progChords, tuning = Theory.getTuning()) {
    const selectedShapes = [];
    const transitions = [];

    for (let i = 0; i < progChords.length; i++) {
      const ch = progChords[i];
      const cRoot = Theory.mod12(keyPc + ch.degree);
      const voicings = ChordEngine.getVoicings(cRoot, ch.type, tuning);

      if (!voicings.length) {
        selectedShapes.push(null);
        if (i > 0) transitions.push(null);
        continue;
      }

      if (i === 0) {
        const starter = voicings.find((v) => v.minFret <= 7) || voicings[0];
        selectedShapes.push(starter);
      } else {
        const prev = selectedShapes[i - 1];
        if (!prev) {
          selectedShapes.push(voicings[0]);
          transitions.push(null);
          continue;
        }
        const prevMidis = prev.stringNotes.filter((n) => !n.muted).map((n) => n.midi);
        const prevAvgFret = (prev.minFret + prev.maxFret) / 2;

        let best = voicings[0];
        let bestCost = Infinity;

        for (const cand of voicings.slice(0, 18)) {
          const candMidis = cand.stringNotes.filter((n) => !n.muted).map((n) => n.midi);
          const candAvgFret = (cand.minFret + cand.maxFret) / 2;

          let pitchDist = 0;
          for (const pm of prevMidis) {
            let minD = 99;
            for (const cm of candMidis) {
              minD = Math.min(minD, Math.abs(cm - pm));
            }
            pitchDist += minD;
          }
          const avgPitchDist = pitchDist / Math.max(1, prevMidis.length);
          const fretJump = Math.abs(candAvgFret - prevAvgFret);
          const cost = avgPitchDist * 2.5 + fretJump * 1.8 - cand.score * 0.08;

          if (cost < bestCost) {
            bestCost = cost;
            best = cand;
          }
        }
        selectedShapes.push(best);

        const prevNotes = prev.stringNotes.filter((n) => !n.muted);
        const nextNotes = best.stringNotes.filter((n) => !n.muted);
        const commonNotes = [];
        const prevPcs = new Set(prevNotes.map((n) => n.pc));
        const nextPcs = new Set(nextNotes.map((n) => n.pc));
        const useFlats = Theory.useFlatsForRoot(keyPc);

        prevPcs.forEach((pc) => {
          if (nextPcs.has(pc)) commonNotes.push(Theory.pcToNote(pc, useFlats));
        });

        const { movements, totalSemitones } = pairVoicesTopDown(prevNotes, nextNotes);

        transitions.push({
          fromIndex: i - 1,
          toIndex: i,
          fromChord: prev.symbol,
          toChord: best.symbol,
          commonNotes,
          movements,
          smoothness: Math.max(40, Math.min(100, Math.round(100 - totalSemitones * 4))),
        });
      }
    }

    return { shapes: selectedShapes, transitions };
  },

  /**
   * Computes voice-leading transition metrics for any user-customized sequence of shapes.
   */
  analyzeTransitions(shapes, keyPc) {
    const transitions = [];
    const useFlats = Theory.useFlatsForRoot(keyPc);

    for (let i = 1; i < shapes.length; i++) {
      const prev = shapes[i - 1];
      const next = shapes[i];
      if (!prev || !next) continue;

      const prevNotes = prev.stringNotes.filter((n) => !n.muted);
      const nextNotes = next.stringNotes.filter((n) => !n.muted);
      const prevPcs = new Set(prevNotes.map((n) => n.pc));
      const nextPcs = new Set(nextNotes.map((n) => n.pc));
      const commonNotes = [];
      prevPcs.forEach((pc) => {
        if (nextPcs.has(pc)) commonNotes.push(Theory.pcToNote(pc, useFlats));
      });

      const { movements, totalSemitones } = pairVoicesTopDown(prevNotes, nextNotes);

      transitions.push({
        fromIndex: i - 1,
        toIndex: i,
        fromChord: prev.symbol,
        toChord: next.symbol,
        commonNotes,
        movements,
        smoothness: Math.max(40, Math.min(100, Math.round(100 - totalSemitones * 4))),
      });
    }

    return transitions;
  },
};
