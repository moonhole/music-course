import { freqToMidi, midiToChinesePitchName, midiToFixedSolfege } from './musicTheory';

export const OPEN_C4_HZ = 261.6256;

/**
 * Mersenne's Law for a vibrating string at fixed tension and linear density:
 * f(L) = f0 / L, where L in [0.45, 1.0] is the active sounding string length ratio.
 */
export function stringLengthToFreq(lengthRatio: number, openFreqHz = OPEN_C4_HZ): number {
  const clamped = Math.max(0.45, Math.min(1.0, lengthRatio));
  return Number((openFreqHz / clamped).toFixed(2));
}

export interface StringLandmark {
  label: string;
  ratioLabel: string;
  targetLength: number;
  noteName: string;
  solfege: string;
  isExact: boolean;
}

const LANDMARKS: Array<{ len: number; ratio: string; label: string }> = [
  { len: 1.0, ratio: '1 : 1', label: '满弦空弦基准音' },
  { len: 0.8, ratio: '5 : 4', label: '五分之四弦 · 纯律大三度' },
  { len: 2 / 3, ratio: '3 : 2', label: '三分之二弦 · 纯五度共鸣点' },
  { len: 0.5, ratio: '2 : 1', label: '琴弦折半 · 纯八度倍频点' },
];

export function describeStringState(lengthRatio: number, openFreqHz = OPEN_C4_HZ): StringLandmark {
  const freq = stringLengthToFreq(lengthRatio, openFreqHz);
  const midi = Math.round(freqToMidi(freq));
  const hit = LANDMARKS.find((lm) => Math.abs(lm.len - lengthRatio) <= 0.025);
  return {
    label: hit ? hit.label : lengthRatio < 0.7 ? '短弦高频区（振动加速）' : '长弦低频区（振动舒缓）',
    ratioLabel: hit ? hit.ratio : `${(1 / lengthRatio).toFixed(2)} : 1`,
    targetLength: lengthRatio,
    noteName: midiToChinesePitchName(midi),
    solfege: midiToFixedSolfege(midi),
    isExact: Boolean(hit),
  };
}

export interface JndTrialSpec {
  step: number;
  deltaCents: number;
  label: string;
  baseHz: number;
  direction: 'higher' | 'lower';
  secondHz: number;
}

export const JND_DELTAS_CENTS = [400, 200, 100, 50, 25, 15] as const;

const JND_STEP_LABELS: Record<number, string> = {
  400: '大三度（400 音分）',
  200: '大二度（200 音分）',
  100: '小二度半音（100 音分）',
  50: '四分之一微音（50 音分）',
  25: '高敏微音差（25 音分）',
  15: '附小苗子级微音差（15 音分）',
};

export function createJndSessionTrials(rng: () => number = Math.random): JndTrialSpec[] {
  const baseChoices = [392.0, 415.3, 440.0, 466.16, 493.88];
  return JND_DELTAS_CENTS.map((deltaCents, idx) => {
    const baseHz = baseChoices[idx % baseChoices.length];
    const direction: 'higher' | 'lower' = rng() >= 0.5 ? 'higher' : 'lower';
    const signedCents = direction === 'higher' ? deltaCents : -deltaCents;
    const secondHz = Number((baseHz * Math.pow(2, signedCents / 1200)).toFixed(2));
    return {
      step: idx + 1,
      deltaCents,
      label: JND_STEP_LABELS[deltaCents] ?? `${deltaCents} 音分`,
      baseHz,
      direction,
      secondHz,
    };
  });
}

export interface JndAssessment {
  correctCount: number;
  totalCount: number;
  estimatedJndCents: number;
  tierBadge: string;
  parentScienceNote: string;
  radarPitchScore: number;
}

/**
 * Computes an objective initial Pitch JND (Just Noticeable Difference) threshold
 * from the 6-stage progressively narrower staircase results.
 */
export function evaluateJndTrials(
  results: Array<{ deltaCents: number; correct: boolean }>,
): JndAssessment {
  const totalCount = results.length;
  const correctCount = results.filter((r) => r.correct).length;

  // Walk from widest to narrowest; threshold is the narrowest delta passed continuously
  // (allowing a single slip only if the child clearly passes a narrower step cleanly? Keep conservative!)
  let bestPassed = 400;
  let consecutivePass = true;
  for (const r of results) {
    if (r.correct && consecutivePass) {
      bestPassed = r.deltaCents;
    } else if (!r.correct) {
      consecutivePass = false;
    }
  }
  if (correctCount === 0) bestPassed = 500;

  if (bestPassed <= 15 && correctCount === totalCount) {
    return {
      correctCount,
      totalCount,
      estimatedJndCents: 15,
      tierBadge: '≤ 15¢ · 极高敏听觉好苗子',
      parentScienceNote:
        '孩子在 6-7 岁阶段即可分辨仅 15 音分（不到六分之一个半音）的微小音差，听觉耳蜗频率分辨力显著高于同龄平均水平，具备极佳的专业音乐素养与弦乐/声乐精微音准潜质。',
      radarPitchScore: 95,
    };
  }
  if (bestPassed <= 25) {
    return {
      correctCount,
      totalCount,
      estimatedJndCents: 25,
      tierBadge: '≤ 25¢ · 优秀听觉潜质',
      parentScienceNote:
        '孩子能够稳定分辨 25 音分（四分之一个半音）以内的音高微差，远超日常听歌所需精度，非常适合循序推进五线谱固定调视唱与专业听觉训练。',
      radarPitchScore: 87,
    };
  }
  if (bestPassed <= 50) {
    return {
      correctCount,
      totalCount,
      estimatedJndCents: 50,
      tierBadge: '≤ 50¢ · 良好专业筑基起点',
      parentScienceNote:
        '孩子已稳定过关全部半音及四分之一音分辨（50 音分），听觉分辨基线健康扎实。接下来通过零滑音单音模唱即可把音准精度进一步压缩至 20 音分以内。',
      radarPitchScore: 79,
    };
  }
  return {
    correctCount,
    totalCount,
    estimatedJndCents: bestPassed,
    tierBadge: `≈ ${bestPassed}¢ · 听觉启蒙塑形期`,
    parentScienceNote:
      '6-7 岁正处于听觉皮层可塑性最强的黄金期。当前对大音程方向感知明确，建议坚持每日 10 分钟音高微差对比微练，4-8 周内即可明显收窄分辨阈值。',
    radarPitchScore: 68,
  };
}
