import { describe, expect, it } from 'vitest';
import {
  detectPitchYIN,
  evaluateSightSingingTake,
  generateSimulatedVocalTake,
  type TargetNoteSpec,
} from '../pitchDetector';

function synthesizeSineWave(freqHz: number, sampleRate: number, length: number, amp = 0.5): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    // Include light 2nd harmonic to simulate realistic vocal timbre
    buf[i] =
      amp * Math.sin((2 * Math.PI * freqHz * i) / sampleRate) +
      amp * 0.25 * Math.sin((2 * Math.PI * freqHz * 2 * i) / sampleRate);
  }
  return buf;
}

describe('pitchDetector YIN & sight-singing diagnostics', () => {
  const sr = 44100;

  it('detects synthetic pitches C4 (261.63Hz), A4 (440Hz), D5 (587.33Hz) within 5 cents', () => {
    const cases = [
      { freq: 261.6256, midi: 60 },
      { freq: 440.0, midi: 69 },
      { freq: 587.3295, midi: 74 },
    ];
    for (const c of cases) {
      const buf = synthesizeSineWave(c.freq, sr, 2048);
      const res = detectPitchYIN(buf, sr);
      expect(res).not.toBeNull();
      const centsErr = Math.abs(1200 * Math.log2(res!.frequency / c.freq));
      expect(centsErr).toBeLessThan(5);
      expect(Math.round(res!.midi)).toBe(c.midi);
    }
  });

  it('returns null for silence or sub-threshold noise', () => {
    const silent = new Float32Array(2048);
    expect(detectPitchYIN(silent, sr)).toBeNull();
  });

  it('distinguishes accurate singing from attack-glide habit and flat upward leaps', () => {
    const targets: TargetNoteSpec[] = [
      { index: 0, midi: 60, startSec: 0, durationSec: 0.75, measure: 1 },
      { index: 1, midi: 64, startSec: 0.75, durationSec: 0.75, measure: 1 },
      { index: 2, midi: 67, startSec: 1.5, durationSec: 0.75, measure: 1 },
      { index: 3, midi: 72, startSec: 2.25, durationSec: 0.75, measure: 2 },
      { index: 4, midi: 69, startSec: 3.0, durationSec: 0.75, measure: 2 },
    ];

    const accurateFrames = generateSimulatedVocalTake(targets, 'accurate');
    const accurateReport = evaluateSightSingingTake(targets, accurateFrames);
    expect(accurateReport.rmsCentsError).toBeLessThanOrEqual(12);
    expect(accurateReport.glideCount).toBe(0);
    expect(accurateReport.overallScore).toBeGreaterThanOrEqual(88);

    const glideFrames = generateSimulatedVocalTake(targets, 'glide_habit');
    const glideReport = evaluateSightSingingTake(targets, glideFrames);
    expect(glideReport.glideCount).toBeGreaterThanOrEqual(2);
    expect(glideReport.prescriptions.some((p) => p.includes('滑音'))).toBe(true);

    const flatFrames = generateSimulatedVocalTake(targets, 'leap_flat');
    const flatReport = evaluateSightSingingTake(targets, flatFrames);
    expect(flatReport.rmsCentsError).toBeGreaterThan(20);
    expect(flatReport.noteEvaluations[3].steadyCentsError).toBeLessThanOrEqual(-30);
  });
});
