import { describe, expect, it } from 'vitest';
import {
  computeSemesterMidtermDossier,
  EP08_DICTATION_PATTERNS,
  evaluateEighthSubdivisionTaps,
  evaluateFlashcardSession,
  evaluateIntervalQuiz,
  evaluateRhythmDictation,
  evaluateSightSingingPhrase,
} from '../unit2Drills';

describe('Grade 1 Unit 2 Pedagogy & Evaluation Engine (Lessons 07–12)', () => {
  it('evaluates timed c1-g1 fixed-do flashcard reflexes and pinpoints weakest pitch', () => {
    const fastPass = evaluateFlashcardSession([
      { targetMidi: 60, selectedMidi: 60, reactionMs: 1120, timedOut: false },
      { targetMidi: 64, selectedMidi: 64, reactionMs: 1380, timedOut: false },
      { targetMidi: 67, selectedMidi: 67, reactionMs: 1490, timedOut: false },
      { targetMidi: 65, selectedMidi: 65, reactionMs: 1620, timedOut: false },
    ]);
    expect(fastPass.passed).toBe(true);
    expect(fastPass.accuracyPct).toBe(100);
    expect(fastPass.gradeLabel).toContain('A+');

    const weakFa = evaluateFlashcardSession([
      { targetMidi: 65, selectedMidi: 64, reactionMs: 2400, timedOut: false },
      { targetMidi: 65, selectedMidi: 67, reactionMs: 3000, timedOut: true },
      { targetMidi: 60, selectedMidi: 60, reactionMs: 1200, timedOut: false },
      { targetMidi: 67, selectedMidi: 67, reactionMs: 1400, timedOut: false },
    ]);
    expect(weakFa.passed).toBe(false);
    expect(weakFa.weakestMidi).toBe(65);
  });

  it('scores paired eighth-note 50%:50% evenness and 2-bar 2/4 rhythm dictation accurately', () => {
    const beatMs = 60000 / 76;
    const expectedBeats = [0, 1, 1.5, 2, 2.5, 3];
    const evenTaps = expectedBeats.map((b) => 1000 + b * beatMs);
    const evenRes = evaluateEighthSubdivisionTaps(expectedBeats, evenTaps, 76);
    expect(evenRes.passed).toBe(true);
    expect(evenRes.avgSplitRatio).toBeCloseTo(0.5, 2);

    // Swung/uneven taps (70% / 30% split) must be rejected
    const swungTaps = [1000, 1000 + beatMs, 1000 + 1.72 * beatMs, 1000 + 2 * beatMs, 1000 + 2.72 * beatMs, 1000 + 3 * beatMs];
    const swungRes = evaluateEighthSubdivisionTaps(expectedBeats, swungTaps, 76);
    expect(swungRes.passed).toBe(false);

    const pat = EP08_DICTATION_PATTERNS[0];
    const perfectDict = evaluateRhythmDictation(pat.slots, [...pat.slots]);
    expect(perfectDict.passed).toBe(true);
    expect(perfectDict.accuracyPct).toBe(100);

    const partialDict = evaluateRhythmDictation(pat.slots, ['quarter', 'quarter', 'eighth-pair', 'quarter']);
    expect(partialDict.passed).toBe(false);
    expect(partialDict.correctSlots).toBe(3);
    expect(partialDict.slotMatches[1]).toBe(false);
  });

  it('grades M2/M3/P5 interval blind quizzes and detects primary confusion pair', () => {
    const pass = evaluateIntervalQuiz([
      { expected: 'P5', selected: 'P5' },
      { expected: 'M3', selected: 'M3' },
      { expected: 'M2', selected: 'M2' },
      { expected: 'P5', selected: 'P5' },
    ]);
    expect(pass.passed).toBe(true);
    expect(pass.confusedPair).toBeNull();

    const fail = evaluateIntervalQuiz([
      { expected: 'M3', selected: 'P5' },
      { expected: 'M3', selected: 'P5' },
      { expected: 'M2', selected: 'M2' },
      { expected: 'P5', selected: 'P5' },
    ]);
    expect(fail.passed).toBe(false);
    expect(fail.confusedPair).toContain('大三度');
    expect(fail.confusedPair).toContain('纯五度');
  });

  it('grades 4-bar unaccompanied sight-singing with red-pencil glide & cent diagnostics', () => {
    const clean = evaluateSightSingingPhrase([
      { targetMidi: 60, measuredCentsError: 5, hasGlide: false },
      { targetMidi: 62, measuredCentsError: -9, hasGlide: false },
      { targetMidi: 64, measuredCentsError: 11, hasGlide: false },
      { targetMidi: 65, measuredCentsError: -6, hasGlide: false },
    ]);
    expect(clean.passed).toBe(true);
    expect(clean.cleanNotesCount).toBe(4);
    expect(clean.noteStatuses).toEqual(['correct', 'correct', 'correct', 'correct']);

    const flawed = evaluateSightSingingPhrase([
      { targetMidi: 60, measuredCentsError: 4, hasGlide: false },
      { targetMidi: 64, measuredCentsError: -42, hasGlide: true },
      { targetMidi: 67, measuredCentsError: -38, hasGlide: false },
      { targetMidi: 60, measuredCentsError: 44, hasGlide: false },
    ]);
    expect(flawed.passed).toBe(false);
    expect(flawed.noteStatuses).toEqual(['correct', 'glide', 'flat', 'sharp']);
  });

  it('computes Semester 1 Midterm dual-curve progress dossier comparing Unit 1 baseline vs Midterm actuals', () => {
    const dossier = computeSemesterMidtermDossier({
      flashcardAccuracyPct: 95,
      flashcardAvgMs: 1450,
      intervalAccuracyPct: 92,
      dictationAccuracyPct: 100,
      sightAccuracyPct: 90,
      sightRmsCents: 11,
      unit1Baseline: [72, 70, 68, 69, 65, 73],
    });
    expect(dossier.radarAxes).toHaveLength(6);
    expect(dossier.compositeScore).toBeGreaterThanOrEqual(88);
    expect(dossier.compositeDelta).toBeGreaterThan(10);
    expect(dossier.parentProgressReport).toContain('第三单元');
  });
});
