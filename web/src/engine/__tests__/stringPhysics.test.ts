import { describe, expect, it } from 'vitest';
import grade1Data from '@data/grade1-lessons.json';
import {
  createJndSessionTrials,
  describeStringState,
  evaluateJndTrials,
  OPEN_C4_HZ,
  stringLengthToFreq,
} from '../stringPhysics';

describe('stringPhysics & Grade 1 JND baseline engine', () => {
  it('follows Mersenne inverse-length law accurately for octave (1/2) and pure fifth (2/3)', () => {
    expect(stringLengthToFreq(1.0, OPEN_C4_HZ)).toBeCloseTo(261.63, 1);
    expect(stringLengthToFreq(0.5, OPEN_C4_HZ)).toBeCloseTo(OPEN_C4_HZ * 2, 1);
    expect(stringLengthToFreq(2 / 3, OPEN_C4_HZ)).toBeCloseTo(OPEN_C4_HZ * 1.5, 1);

    const fifth = describeStringState(2 / 3);
    expect(fifth.isExact).toBe(true);
    expect(fifth.ratioLabel).toBe('3 : 2');
    expect(fifth.solfege).toBe('Sol');

    const octave = describeStringState(0.5);
    expect(octave.isExact).toBe(true);
    expect(octave.ratioLabel).toBe('2 : 1');
    expect(octave.noteName).toBe('c2');
  });

  it('builds 6 progressively narrower JND trials and evaluates developmental thresholds', () => {
    const trials = createJndSessionTrials(() => 0.7);
    expect(trials).toHaveLength(6);
    expect(trials[0].deltaCents).toBe(400);
    expect(trials[5].deltaCents).toBe(15);
    expect(trials[0].secondHz).toBeGreaterThan(trials[0].baseHz);

    const prodigy = evaluateJndTrials(trials.map((t) => ({ deltaCents: t.deltaCents, correct: true })));
    expect(prodigy.estimatedJndCents).toBe(15);
    expect(prodigy.radarPitchScore).toBeGreaterThanOrEqual(90);

    const mid = evaluateJndTrials([
      { deltaCents: 400, correct: true },
      { deltaCents: 200, correct: true },
      { deltaCents: 100, correct: true },
      { deltaCents: 50, correct: true },
      { deltaCents: 25, correct: false },
      { deltaCents: 15, correct: false },
    ]);
    expect(mid.estimatedJndCents).toBe(50);
    expect(mid.correctCount).toBe(4);
  });

  it('contains all 24 ordered Grade 1 lessons with Lesson 01 marked playable', () => {
    const allLessons = grade1Data.units.flatMap((u) => u.lessons);
    expect(grade1Data.units).toHaveLength(4);
    expect(allLessons).toHaveLength(24);
    allLessons.forEach((l, idx) => {
      expect(l.number).toBe(idx + 1);
    });
    expect(allLessons[0].status).toBe('playable');
  });
});
