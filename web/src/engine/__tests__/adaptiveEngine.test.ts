import { describe, expect, it } from 'vitest';
import {
  createInitialAdaptiveState,
  generateAdaptiveQuestion,
  getItemWeight,
  getPoolForPreset,
  getTopConfusions,
  recordEarAnswer,
  telemetryToRadarScores,
} from '../adaptiveEngine';

describe('adaptiveEngine BKT & confusion matrix', () => {
  it('increases mastery on correct answers and increases sampling weight on mistakes', () => {
    const init = createInitialAdaptiveState();
    const wBefore = getItemWeight(init, 'chord', 'min_6');

    const afterCorrect = recordEarAnswer(init, 'chord', 'min_6', 'min_6');
    expect(afterCorrect.mastery['chord:min_6']).toBeGreaterThan(init.mastery['chord:min_6']);
    expect(afterCorrect.recentStreak).toBe(1);

    const afterWrong = recordEarAnswer(init, 'chord', 'min_6', 'maj_root');
    expect(afterWrong.mastery['chord:min_6']).toBeLessThan(init.mastery['chord:min_6']);
    expect(getItemWeight(afterWrong, 'chord', 'min_6')).toBeGreaterThan(wBefore);

    const confusions = getTopConfusions(afterWrong, 3);
    expect(confusions).toHaveLength(1);
    expect(confusions[0].count).toBe(1);
  });

  it('filters question pools monotonically across G5 -> provincial -> ccomB presets', () => {
    const g5Chords = getPoolForPreset('chord', 'G5');
    const provChords = getPoolForPreset('chord', 'provincial');
    const ccomChords = getPoolForPreset('chord', 'ccomB');
    expect(g5Chords.length).toBeLessThan(provChords.length);
    expect(provChords.length).toBeLessThan(ccomChords.length);

    const q = generateAdaptiveQuestion(createInitialAdaptiveState(), 'mode', 'ccomB', () => 0.42);
    expect(q.options).toHaveLength(4);
    expect(q.options.some((o) => o.id === q.targetId)).toBe(true);
  });

  it('maps student telemetry into bounded 6-dimensional radar scores', () => {
    const radar = telemetryToRadarScores({
      sightSingingRmsCents: 9,
      sightSingingGlideRate: 0,
      sightSingingOnsetMs: 18,
      sightSingingAttempts: 3,
      earAccuracyPct: 92,
      earTotalAnswered: 12,
      earMasteryAvg: 84,
      harmonyExperimentsRun: 4,
    });
    for (const v of Object.values(radar)) {
      expect(v).toBeGreaterThanOrEqual(35);
      expect(v).toBeLessThanOrEqual(98);
    }
    expect(radar.pitchDiscrimination).toBeGreaterThan(80);
  });
});
