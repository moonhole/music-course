/**
 * Pure, unit-testable acoustic, rhythm, measure-builder, 120ms attack-glide,
 * and Unit 1 Baseline Assessment scoring engines for Grade 1 Lessons 03–06.
 */

export interface RhythmTapReport {
  totalExpected: number;
  matchedCount: number;
  avgAbsErrorMs: number;
  silentDriftPct: number; // % tempo speed-up/slow-down during silent continuation bars
  perBeatErrorsMs: Array<number | null>;
  passed: boolean;
  verdict: string;
}

/**
 * Evaluates student beat taps against an ideal metronome grid, including
 * silent continuation bars (e.g., bars 1-2 audible beats 0..3, bars 3-4 silent beats 4..7).
 * Pass thresholds match docs/07-grade1-interactive-video-syllabus.md:
 * avgAbsErrorMs < 65ms and silentDriftPct < 10%.
 */
export function evaluateRhythmTaps(
  tapTimesMs: number[],
  bpm: number,
  totalBeats = 8,
  silentStartBeat = 4,
): RhythmTapReport {
  const beatMs = 60000 / bpm;
  const maxMatchWindow = beatMs * 0.45;
  const perBeatErrorsMs: Array<number | null> = Array(totalBeats).fill(null);
  const matchedTimes: Array<number | null> = Array(totalBeats).fill(null);

  for (let b = 0; b < totalBeats; b += 1) {
    const ideal = b * beatMs;
    let bestErr: number | null = null;
    let bestTime: number | null = null;
    for (const t of tapTimesMs) {
      const err = t - ideal;
      if (Math.abs(err) <= maxMatchWindow) {
        if (bestErr === null || Math.abs(err) < Math.abs(bestErr)) {
          bestErr = err;
          bestTime = t;
        }
      }
    }
    perBeatErrorsMs[b] = bestErr !== null ? Math.round(bestErr) : null;
    matchedTimes[b] = bestTime;
  }

  const validErrors = perBeatErrorsMs.filter((e): e is number => e !== null);
  const matchedCount = validErrors.length;
  const avgAbsErrorMs =
    matchedCount > 0
      ? Math.round(validErrors.reduce((acc, e) => acc + Math.abs(e), 0) / matchedCount)
      : 999;

  // Compute true internal tempo drift during silent bars using inter-onset intervals
  const silentIntervals: number[] = [];
  for (let b = Math.max(1, silentStartBeat); b < totalBeats; b += 1) {
    const prev = matchedTimes[b - 1];
    const curr = matchedTimes[b];
    if (prev !== null && curr !== null) {
      silentIntervals.push(curr - prev);
    }
  }

  let silentDriftPct = 0;
  if (silentIntervals.length > 0) {
    const meanInterval = silentIntervals.reduce((a, b) => a + b, 0) / silentIntervals.length;
    silentDriftPct = Number((Math.abs((meanInterval - beatMs) / beatMs) * 100).toFixed(1));
  } else if (silentStartBeat < totalBeats) {
    silentDriftPct = 100;
  }

  const coverageOk = matchedCount >= Math.ceil(totalBeats * 0.75);
  const passed = coverageOk && avgAbsErrorMs < 65 && silentDriftPct < 10;

  let verdict: string;
  if (!coverageOk) {
    verdict = `仅捕捉到 ${matchedCount}/${totalBeats} 个有效拍点，请跟着节拍器完整敲完 4 小节。`;
  } else if (passed) {
    verdict = `✓ 内心恒拍达标！平均起拍误差仅 ${avgAbsErrorMs}ms（红线 <65ms），静音续拍漂移 ${silentDriftPct}%（红线 <10%）。`;
  } else if (silentDriftPct >= 10) {
    verdict = `静音后内心拍速漂移 ${silentDriftPct}%（超过 10% 红线）——建议嘴里轻声念“一、二”稳住内心时钟再测一次！`;
  } else {
    verdict = `平均起拍偏差 ${avgAbsErrorMs}ms（目标 <65ms），试着提前眼睛跟随摆锤最低点落下敲击！`;
  }

  return {
    totalExpected: totalBeats,
    matchedCount,
    avgAbsErrorMs,
    silentDriftPct,
    perBeatErrorsMs,
    passed,
    verdict,
  };
}

export interface RestDisciplineReport {
  hitsOnNotes: number;
  totalNotes: number;
  restViolations: number;
  passed: boolean;
  verdict: string;
}

/**
 * Evaluates a 2/4 pattern containing quarter notes (1) and quarter rests (0),
 * e.g. [1, 1, 1, 0, 1, 1, 1, 0]. Flags any accidental tap during a rest beat!
 */
export function evaluateRestDiscipline(
  tapTimesMs: number[],
  bpm: number,
  pattern: Array<0 | 1>,
): RestDisciplineReport {
  const beatMs = 60000 / bpm;
  const win = beatMs * 0.42;
  let hitsOnNotes = 0;
  let totalNotes = 0;
  let restViolations = 0;

  pattern.forEach((isNote, idx) => {
    const ideal = idx * beatMs;
    const hasTap = tapTimesMs.some((t) => Math.abs(t - ideal) <= win);
    if (isNote === 1) {
      totalNotes += 1;
      if (hasTap) hitsOnNotes += 1;
    } else if (hasTap) {
      restViolations += 1;
    }
  });

  const passed = restViolations === 0 && hitsOnNotes >= Math.max(1, totalNotes - 1);
  const verdict = passed
    ? `✓ 休止符控制完美！精准敲响 ${hitsOnNotes}/${totalNotes} 个音符拍，休止拍 0 次误敲！`
    : restViolations > 0
      ? `⚠ 在四分休止符（𝄽）处误敲了 ${restViolations} 次！遇到休止符要稳稳“屏息收手”，再挑战一次！`
      : `音符拍仅敲中 ${hitsOnNotes}/${totalNotes} 拍，请跟准节拍敲响音符拍、只在休止符停手！`;

  return { hitsOnNotes, totalNotes, restViolations, passed, verdict };
}

// ============================================================================
// LESSON 04: 4/4 MEASURE DURATION BRICK BUILDER ENGINE
// ============================================================================

export type DurationBrickKind = 'whole' | 'half' | 'quarter' | 'qrest';

export interface DurationBrickSpec {
  kind: DurationBrickKind;
  label: string;
  symbol: string;
  beats: number;
  isRest: boolean;
}

export const DURATION_BRICKS: Record<DurationBrickKind, DurationBrickSpec> = {
  whole: { kind: 'whole', label: '全音符 (4拍)', symbol: '𝅝', beats: 4, isRest: false },
  half: { kind: 'half', label: '二分音符 (2拍)', symbol: '𝅗𝅥', beats: 2, isRest: false },
  quarter: { kind: 'quarter', label: '四分音符 (1拍)', symbol: '♩', beats: 1, isRest: false },
  qrest: { kind: 'qrest', label: '四分休止 (1拍)', symbol: '𝄽', beats: 1, isRest: true },
};

export interface MeasureValidation {
  totalBeats: number;
  status: 'under' | 'exact' | 'over';
  signature: string;
  message: string;
}

export function evaluateMeasureBricks(
  bricks: DurationBrickKind[],
  targetBeats = 4,
): MeasureValidation {
  const totalBeats = bricks.reduce((acc, k) => acc + DURATION_BRICKS[k].beats, 0);
  const signature = bricks.join('+');
  if (totalBeats === targetBeats) {
    return {
      totalBeats,
      status: 'exact',
      signature,
      message: `✓ 严丝合缝！本小节刚好满 ${targetBeats} 拍（${bricks.map((k) => DURATION_BRICKS[k].beats).join(' + ')} = ${targetBeats}）。`,
    };
  }
  if (totalBeats < targetBeats) {
    return {
      totalBeats,
      status: 'under',
      signature,
      message: `当前 ${totalBeats} / ${targetBeats} 拍，还差 ${targetBeats - totalBeats} 拍即可填满一小节。`,
    };
  }
  return {
    totalBeats,
    status: 'over',
    signature,
    message: `超出小节容量！当前共 ${totalBeats} 拍（超过 ${targetBeats} 拍），请撤回最后一块音值砖。`,
  };
}

// ============================================================================
// LESSON 05: 120ms ATTACK-GLIDE INTERCEPTOR ENGINE
// ============================================================================

export interface TimedPitchPoint {
  tMs: number;
  cents: number; // signed error vs target pitch
}

export interface SingleNoteGlideResult {
  rmsCents: number;
  attackMeanCents: number;
  steadyMeanCents: number;
  glideDetected: boolean;
  passed: boolean;
  feedback: string;
}

/**
 * Analyzes a single sung note's pitch trajectory across attack (0..120ms) and
 * steady-state (150..900ms) windows to intercept classic amateur pitch scooping.
 */
export function evaluateSingleNoteGlide(samples: TimedPitchPoint[]): SingleNoteGlideResult {
  if (!samples.length) {
    return {
      rmsCents: 99,
      attackMeanCents: 0,
      steadyMeanCents: 0,
      glideDetected: false,
      passed: false,
      feedback: '未捕捉到有效稳定发声，请对着麦克风清晰唱出目标音。',
    };
  }

  const attackPts = samples.filter((s) => s.tMs <= 120);
  const steadyPts = samples.filter((s) => s.tMs >= 150);
  const refSteady = steadyPts.length > 0 ? steadyPts : samples;

  const attackMean =
    attackPts.length > 0
      ? attackPts.reduce((a, b) => a + b.cents, 0) / attackPts.length
      : refSteady[0].cents;
  const steadyMean = refSteady.reduce((a, b) => a + b.cents, 0) / refSteady.length;

  const rmsCents = Math.round(
    Math.sqrt(refSteady.reduce((a, b) => a + b.cents * b.cents, 0) / refSteady.length),
  );

  // Classic conservatory scoop detection: attack deviates > 26¢ from steady-state center OR starts > 30¢ off
  const swing = Math.abs(attackMean - steadyMean);
  const glideDetected = (Math.abs(attackMean) > 28 && swing > 18) || swing > 26;
  const passed = !glideDetected && rmsCents <= 28;

  let feedback: string;
  if (passed) {
    feedback = `✓ 零滑音命中！前 120ms 偏差 ${Math.round(attackMean)}¢，稳态 RMS ±${rmsCents}¢，达到附小干脆起音线！`;
  } else if (glideDetected) {
    feedback = `⚠ 触发 120ms 滑音红牌：起音阶段先偏离 ${Math.round(attackMean)}¢ 再滑向 ${Math.round(steadyMean)}¢！请先闭嘴默唱两秒再直接发声。`;
  } else {
    feedback = `稳态音准偏差 ±${rmsCents}¢（红线 ≤ ±28¢），起音较干脆，再听一遍基准音把中心微调准即可过关！`;
  }

  return {
    rmsCents,
    attackMeanCents: Math.round(attackMean),
    steadyMeanCents: Math.round(steadyMean),
    glideDetected,
    passed,
    feedback,
  };
}

// ============================================================================
// LESSON 06: UNIT 1 CHECKUP BASELINE DOSSIER & 6-AXIS RADAR SCORER
// ============================================================================

export interface Unit1ExamInputs {
  keyboardFoundCount: number; // out of 3 targets
  earCorrectCount: number;    // out of 4 questions
  rhythmDriftPct: number | null;
  rhythmAvgMs: number | null;
  vocalRmsCents: number | null;
  vocalGlideFree: boolean;
}

export interface Unit1BaselineDossier {
  overallScore: number;
  tierTitle: string;
  radarAxes: Array<{ label: string; score: number }>;
  parentSummary: string;
  nextStepAdvice: string;
}

export function computeUnit1BaselineDossier(inp: Unit1ExamInputs): Unit1BaselineDossier {
  const keyboardScore = Math.round(52 + (inp.keyboardFoundCount / 3) * 44);
  const earScore = Math.round(48 + (inp.earCorrectCount / 4) * 48);
  const rhythmScore =
    inp.rhythmDriftPct === null
      ? 68
      : Math.max(45, Math.min(98, Math.round(98 - inp.rhythmDriftPct * 2.4 - Math.max(0, (inp.rhythmAvgMs ?? 40) - 25) * 0.4)));
  const vocalScore =
    inp.vocalRmsCents === null
      ? 68
      : Math.max(48, Math.min(98, Math.round(96 - inp.vocalRmsCents * 1.1 - (inp.vocalGlideFree ? 0 : 18))));

  // Derive 6 conservatory axes aligned with OpusCore Talent Radar
  const pitchHearing = earScore;
  const innerPulse = rhythmScore;
  const zeroGlideVocal = vocalScore;
  const spatialTopology = keyboardScore;
  const workingMemory = Math.round((earScore + keyboardScore) * 0.5);
  const focusExecution = Math.round((rhythmScore + vocalScore + keyboardScore) / 3);

  const overallScore = Math.round(
    (pitchHearing + innerPulse + zeroGlideVocal + spatialTopology + workingMemory + focusExecution) / 6,
  );

  let tierTitle: string;
  let parentSummary: string;
  let nextStepAdvice: string;

  if (overallScore >= 85) {
    tierTitle = '附小拔尖潜力苗子（第一单元卓越通关）';
    parentSummary =
      '孩子在音高辨别、静音内心稳拍、键盘空间拓扑与零滑音起音四项硬核测试中均展现出突出的听觉与神经肌肉协调力，已具备走专业音乐素养快车道的扎实底座。';
    nextStepAdvice =
      '立即解锁第二单元《五线谱地图与 c1–g1 固定调条件反射》，保持每周 1 节互动课 + 每日 12 分钟 AI 碎片微练，为未来器乐主项与固定调视唱建立巨大先发优势。';
  } else if (overallScore >= 72) {
    tierTitle = '稳健进阶型学习者（第一单元良好通关）';
    parentSummary =
      '孩子已准确掌握声学倍频、黑键 2+3 门牌与基本节拍感，各项底层指标均衡达标，听觉皮层与内心恒拍正处于高速可塑上升期。';
    nextStepAdvice =
      '可顺利进入第二单元五线谱学习，同时针对四关中分数略低的一项安排每日 5 分钟靶向微练，预计 3–4 周即可跃升至优秀线。';
  } else {
    tierTitle = '启蒙塑形期（建议针对性复练后晋级）';
    parentSummary =
      '6–7 岁孩子首次面对静音续拍与无伴奏单音模唱出现波动完全正常。客观声学体检的价值正是早发现薄弱环节，而不是用模糊夸奖掩盖问题。';
    nextStepAdvice =
      '建议将第 03 课静音稳拍或第 05 课零滑音默唱微练再复盘 2 次，待漂移 <10% 且无滑音达标后自信开启第二单元！';
  }

  return {
    overallScore,
    tierTitle,
    radarAxes: [
      { label: '听觉分辨力', score: pitchHearing },
      { label: '内心恒拍', score: innerPulse },
      { label: '零滑音模唱', score: zeroGlideVocal },
      { label: '键盘拓扑', score: spatialTopology },
      { label: '音高工作记忆', score: workingMemory },
      { label: '考场执行力', score: focusExecution },
    ],
    parentSummary,
    nextStepAdvice,
  };
}
