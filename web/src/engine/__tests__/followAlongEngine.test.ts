import { describe, expect, it } from 'vitest';
import {
  computeStepTimingDeltaMs,
  evaluateLivePitchForStep,
  extractFollowAlongSteps,
  summarizeFollowAlongSession,
} from '../followAlongEngine';
import { midiToFreq } from '../musicTheory';
import { TEACHER_REPERTOIRE } from '../teacherPlayerEngine';

describe('AI Follow-Along (Wait Mode) Real-Time Pitch & Rhythm Judge Engine', () => {
  it('extracts ordered Wait-Mode steps across Piano, Guitar, and Violin repertoire', () => {
    const piano = TEACHER_REPERTOIRE.find((p) => p.id === 'piano-c-major-scale')!;
    const pianoSteps = extractFollowAlongSteps(piano, 'R');
    expect(pianoSteps).toHaveLength(16);
    expect(pianoSteps[0].targetMidi).toBe(60);
    expect(pianoSteps[3].targetMidi).toBe(65); // Thumb-under F4

    const guitar = TEACHER_REPERTOIRE.find((p) => p.id === 'guitar-pima-cadence')!;
    const guitarSteps = extractFollowAlongSteps(guitar, 'both');
    expect(guitarSteps.length).toBeGreaterThanOrEqual(24);
    expect(guitarSteps[0].actionHint).toContain('弦');

    const violin = TEACHER_REPERTOIRE.find((p) => p.id === 'violin-vivaldi-am')!;
    const violinSteps = extractFollowAlongSteps(violin, 'both');
    expect(violinSteps).toHaveLength(23);
    expect(violinSteps[0].actionHint).toContain('Π下弓');
  });

  it('matches live YIN pitch within strictness window and diagnoses flat/sharp/wrong notes', () => {
    const step = {
      index: 0,
      startBeat: 0,
      durationBeats: 1,
      measure: 1,
      targetMidi: 69, // A4 = 440 Hz
      acceptableMidis: [69],
      actionHint: '2弦 A 空弦',
    };

    const exact = evaluateLivePitchForStep(440, step, 'conservatory');
    expect(exact.matched).toBe(true);
    expect(exact.centsError).toBe(0);
    expect(exact.direction).toBe('in-tune');

    // +22¢ passes conservatory (±28¢) but fails virtuoso (±16¢)
    const slightSharpHz = midiToFreq(69) * Math.pow(2, 22 / 1200);
    expect(evaluateLivePitchForStep(slightSharpHz, step, 'conservatory').matched).toBe(true);
    const virt = evaluateLivePitchForStep(slightSharpHz, step, 'virtuoso');
    expect(virt.matched).toBe(false);
    expect(virt.direction).toBe('sharp');

    // -55¢ is clearly flat
    const flatHz = midiToFreq(69) * Math.pow(2, -55 / 1200);
    const flatRes = evaluateLivePitchForStep(flatHz, step, 'conservatory');
    expect(flatRes.matched).toBe(false);
    expect(flatRes.direction).toBe('flat');

    // Whole different pitch C5 (MIDI 72) is wrong-note
    expect(evaluateLivePitchForStep(midiToFreq(72), step, 'conservatory').direction).toBe('wrong-note');
  });

  it('computes onset timing deltas and generates end-of-piece conservatory scores with weakest measure', () => {
    // At 60 BPM, 1 beat = 1000ms. Actual hit after 1045ms -> +45ms late
    expect(computeStepTimingDeltaMs(0, 1, 1000, 2045, 60)).toBe(45);
    expect(computeStepTimingDeltaMs(null, 0, null, 1000, 60)).toBe(0);

    const violin = TEACHER_REPERTOIRE.find((p) => p.id === 'violin-g-major-shift')!;
    const report = summarizeFollowAlongSession(
      violin,
      [
        { stepIndex: 0, targetMidi: 55, measure: 1, centsError: 4, timingDeltaMs: 0, firstTryClean: true, skipped: false, status: 'accurate' },
        { stepIndex: 1, targetMidi: 57, measure: 1, centsError: -8, timingDeltaMs: 28, firstTryClean: true, skipped: false, status: 'accurate' },
        { stepIndex: 2, targetMidi: 74, measure: 3, centsError: -26, timingDeltaMs: 185, firstTryClean: false, skipped: false, status: 'warning' },
        { stepIndex: 3, targetMidi: 76, measure: 3, centsError: 0, timingDeltaMs: 0, firstTryClean: false, skipped: true, status: 'error' },
      ],
      2,
    );
    expect(report.completedSteps).toBe(3);
    expect(report.skippedSteps).toBe(1);
    expect(report.weakestMeasure).toBe(3);
    expect(report.overallScore).toBeGreaterThan(40);
    expect(report.overallScore).toBeLessThan(95);
  });
});
