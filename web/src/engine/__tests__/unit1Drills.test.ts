import { describe, expect, it } from 'vitest';
import {
  computeUnit1BaselineDossier,
  evaluateMeasureBricks,
  evaluateRestDiscipline,
  evaluateRhythmTaps,
  evaluateSingleNoteGlide,
} from '../unit1Drills';

describe('Grade 1 Unit 1 Drills (Ep03–Ep06 Rhythm, Measure Builder, 120ms Glide & Checkup)', () => {
  it('evaluates 2/4 silent continuation drift and flags rushing tempos > 10%', () => {
    const bpm = 80;
    const beatMs = 60000 / bpm; // 750ms

    // Steady taps within ±18ms
    const steadyTaps = Array.from({ length: 8 }, (_, i) => i * beatMs + (i % 2 === 0 ? 15 : -12));
    const steadyRep = evaluateRhythmTaps(steadyTaps, bpm, 8, 4);
    expect(steadyRep.passed).toBe(true);
    expect(steadyRep.avgAbsErrorMs).toBeLessThan(25);
    expect(steadyRep.silentDriftPct).toBeLessThan(3);

    // Rushing silent bars by -16% per interval
    const rushingTaps = [0, 750, 1500, 2250, 2880, 3510, 4140, 4770];
    const rushRep = evaluateRhythmTaps(rushingTaps, bpm, 8, 4);
    expect(rushRep.passed).toBe(false);
    expect(rushRep.silentDriftPct).toBeGreaterThan(10);
  });

  it('enforces quarter-rest freeze discipline with zero accidental rest taps', () => {
    const pattern: Array<0 | 1> = [1, 1, 1, 0, 1, 1, 1, 0];

    const cleanTaps = [0, 760, 1490, 3010, 3740, 4520];
    const ok = evaluateRestDiscipline(cleanTaps, 80, pattern);
    expect(ok.passed).toBe(true);
    expect(ok.restViolations).toBe(0);

    const dirtyTaps = [...cleanTaps, 2260]; // Tapped on rest beat 3!
    const bad = evaluateRestDiscipline(dirtyTaps, 80, pattern);
    expect(bad.passed).toBe(false);
    expect(bad.restViolations).toBe(1);
  });

  it('validates 4/4 duration brick combinations accurately', () => {
    expect(evaluateMeasureBricks(['whole']).status).toBe('exact');
    expect(evaluateMeasureBricks(['half', 'quarter', 'qrest']).status).toBe('exact');
    expect(evaluateMeasureBricks(['half', 'quarter']).status).toBe('under');
    expect(evaluateMeasureBricks(['whole', 'quarter']).status).toBe('over');
  });

  it('intercepts 120ms attack-glide scooping while passing clean zero-glide onsets', () => {
    const clean = [
      { tMs: 0, cents: 4 },
      { tMs: 60, cents: 2 },
      { tMs: 120, cents: -3 },
      { tMs: 300, cents: 5 },
      { tMs: 600, cents: -4 },
    ];
    const cleanRes = evaluateSingleNoteGlide(clean);
    expect(cleanRes.glideDetected).toBe(false);
    expect(cleanRes.passed).toBe(true);

    const scooped = [
      { tMs: 0, cents: -48 },
      { tMs: 60, cents: -34 },
      { tMs: 120, cents: -16 },
      { tMs: 300, cents: -2 },
      { tMs: 600, cents: 3 },
    ];
    const scoopRes = evaluateSingleNoteGlide(scooped);
    expect(scoopRes.glideDetected).toBe(true);
    expect(scoopRes.passed).toBe(false);
  });

  it('computes Unit 1 6-axis baseline dossier accurately from exam station inputs', () => {
    const topStudent = computeUnit1BaselineDossier({
      keyboardFoundCount: 3,
      earCorrectCount: 4,
      rhythmDriftPct: 2.1,
      rhythmAvgMs: 22,
      vocalRmsCents: 8,
      vocalGlideFree: true,
    });
    expect(topStudent.overallScore).toBeGreaterThanOrEqual(85);
    expect(topStudent.radarAxes).toHaveLength(6);
    expect(topStudent.tierTitle).toContain('附小拔尖');
  });
});
