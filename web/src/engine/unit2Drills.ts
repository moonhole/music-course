/**
 * Pure conservatory evaluation algorithms for Grade 1 Unit 2 (Lessons 07–12):
 * - Lesson 07 & 09: Timed Treble Staff Fixed-Do Flashcard Reflex Evaluator (c1-e1 & c1-g1)
 * - Lesson 08: Eighth-Note Subdivision Evenness & 2-Bar Rhythm Dictation Evaluator
 * - Lesson 09 & 12: 4-Bar Unaccompanied c1-g1 Sight-Singing Red-Pencil Grader
 * - Lesson 10 & 11: Pure 5th (3:2), Major 3rd (5:4) & Major 2nd Blind Interval Confusion Evaluator
 * - Lesson 12: Semester 1 Midterm Dual-Curve 6-Axis Progress Dossier (Unit 1 Baseline vs Midterm)
 */

import { midiToNoteName } from './musicTheory';

// ============================================================================
// 1. TIMED TREBLE STAFF FIXED-DO FLASHCARD REFLEX EVALUATOR (Ep07, Ep09, Ep12)
// ============================================================================

export interface FlashcardTrialResult {
  targetMidi: number;
  selectedMidi: number;
  reactionMs: number;
  timedOut: boolean;
}

export interface FlashcardReport {
  total: number;
  correctCount: number;
  withinReflexCount: number; // Correct AND <= 3000ms
  accuracyPct: number;
  avgReactionMs: number;
  weakestMidi: number | null;
  passed: boolean;
  gradeLabel: string;
  feedback: string;
}

export function evaluateFlashcardSession(
  results: FlashcardTrialResult[],
  reflexLimitMs = 3000,
  passAccuracyPct = 75,
): FlashcardReport {
  if (results.length === 0) {
    return {
      total: 0,
      correctCount: 0,
      withinReflexCount: 0,
      accuracyPct: 0,
      avgReactionMs: 0,
      weakestMidi: null,
      passed: false,
      gradeLabel: '待测',
      feedback: '请完成全部限时读谱闪卡以计算固定调条件反射速度。',
    };
  }

  let correctCount = 0;
  let withinReflexCount = 0;
  let reactionSum = 0;
  const missCountByMidi = new Map<number, number>();

  for (const r of results) {
    const isCorrect = !r.timedOut && r.selectedMidi === r.targetMidi;
    if (isCorrect) {
      correctCount += 1;
      if (r.reactionMs <= reflexLimitMs) withinReflexCount += 1;
    } else {
      missCountByMidi.set(r.targetMidi, (missCountByMidi.get(r.targetMidi) ?? 0) + 1);
    }
    reactionSum += Math.min(reflexLimitMs + 500, Math.max(120, r.reactionMs));
  }

  const accuracyPct = Math.round((correctCount / results.length) * 100);
  const avgReactionMs = Math.round(reactionSum / results.length);

  let weakestMidi: number | null = null;
  let worstMisses = 0;
  for (const [m, cnt] of missCountByMidi.entries()) {
    if (cnt > worstMisses) {
      worstMisses = cnt;
      weakestMidi = m;
    }
  }

  const passed = accuracyPct >= passAccuracyPct && avgReactionMs <= reflexLimitMs;
  const gradeLabel =
    accuracyPct >= 95 && avgReactionMs <= 1600
      ? '附小闪电反射（A+）'
      : passed
        ? '固定调达标（A）'
        : '仍需巩固线间锚点';

  const weakestNote = weakestMidi !== null ? midiToNoteName(weakestMidi) : null;
  const feedback = passed
    ? `无简谱直读准确率 ${accuracyPct}%（平均反应 ${(avgReactionMs / 1000).toFixed(2)} 秒），已摆脱简谱拐杖，建立稳定的高音谱表视觉条件反射！`
    : `本次直读准确率 ${accuracyPct}%（均速 ${(avgReactionMs / 1000).toFixed(2)} 秒）${weakestNote ? `，其中 ${weakestNote} 最易犹豫` : ''}。盯住下加一线 c1 与螺旋中心第二线 g1 再冲一次！`;

  return {
    total: results.length,
    correctCount,
    withinReflexCount,
    accuracyPct,
    avgReactionMs,
    weakestMidi,
    passed,
    gradeLabel,
    feedback,
  };
}

// ============================================================================
// 2. EIGHTH-NOTE SUBDIVISION EVENNESS & 2-BAR RHYTHM DICTATION (Ep08, Ep12)
// ============================================================================

export type RhythmDictationBrick =
  | 'quarter'
  | 'eighth-pair'
  | 'quarter-rest'
  | 'sixteenth-quad'
  | 'dotted-quarter-eighth'
  | 'syncopation'
  | 'half'
  | 'dotted-half';

export interface DictationPatternSpec {
  id: string;
  label: string;
  hint: string;
  /**
   * 'beat-24' (default): 4 one-beat slots = 2 bars of 2/4
   * 'beat-34': 6 one-beat slots = 2 bars of 3/4
   * 'bar-24': 4 two-beat macro slots = 4 bars of 2/4 (supports dotted-quarter-eighth & syncopation!)
   */
  mode?: 'beat-24' | 'beat-34' | 'bar-24';
  /** Custom brick palette override when teaching Grade 2 advanced rhythms */
  palette?: RhythmDictationBrick[];
  slots: RhythmDictationBrick[];
}

export const EP08_DICTATION_PATTERNS: DictationPatternSpec[] = [
  {
    id: 'pat-1',
    label: '听写考题 1 · 稳步切分',
    hint: '第 1 小节「走 - 跑跑」，第 2 小节「跑跑 - 走」',
    slots: ['quarter', 'eighth-pair', 'eighth-pair', 'quarter'],
  },
  {
    id: 'pat-2',
    label: '听写考题 2 · 休止急刹',
    hint: '注意第 2 小节第 2 拍藏着一个无声的闪电休止符',
    slots: ['eighth-pair', 'quarter', 'eighth-pair', 'quarter-rest'],
  },
  {
    id: 'pat-3',
    label: '听写考题 3 · 附小进阶双八分',
    hint: '第 1 小节全双八分急促跑动，第 2 小节先静默再收束',
    slots: ['eighth-pair', 'eighth-pair', 'quarter-rest', 'quarter'],
  },
];

export const EP12_MIDTERM_DICTATION_PATTERN: DictationPatternSpec = {
  id: 'midterm-pat',
  label: '上学期结业节奏听记（2/4 拍 · 2 小节）',
  hint: '综合考查双八分均分型、四分音符与四分休止符的精准捕捉',
  slots: ['eighth-pair', 'quarter', 'quarter-rest', 'eighth-pair'],
};

export interface DictationEvaluation {
  slotMatches: boolean[];
  correctSlots: number;
  totalSlots: number;
  accuracyPct: number;
  passed: boolean;
  feedback: string;
}

export function evaluateRhythmDictation(
  target: RhythmDictationBrick[],
  answer: Array<RhythmDictationBrick | null>,
): DictationEvaluation {
  const totalSlots = target.length;
  const slotMatches = target.map((t, idx) => answer[idx] === t);
  const correctSlots = slotMatches.filter(Boolean).length;
  const accuracyPct = totalSlots > 0 ? Math.round((correctSlots / totalSlots) * 100) : 0;
  const passed = correctSlots === totalSlots;

  const wrongBeats = slotMatches
    .map((ok, i) => (ok ? null : `第 ${Math.floor(i / 2) + 1} 小节第 ${(i % 2) + 1} 拍`))
    .filter(Boolean);

  const feedback = passed
    ? '完全正确！你准确区分了每拍的一拍四分、半拍均分双八分与休止符，音值组合完全符合标准总谱规范！'
    : `已还原 ${correctSlots}/${totalSlots} 拍，请重新复听并核对：${wrongBeats.join('、')}。`;

  return {
    slotMatches,
    correctSlots,
    totalSlots,
    accuracyPct,
    passed,
    feedback,
  };
}

export interface EighthEvennessReport {
  pairCount: number;
  avgSplitRatio: number; // ideal = 0.50 (50% : 50%)
  meanErrorMs: number;
  passed: boolean;
  feedback: string;
}

/**
 * Evaluates whether consecutive paired eighth-note taps split one beat evenly (~50% / 50%)
 * instead of swinging into uneven 65%/35% triplets.
 */
export function evaluateEighthSubdivisionTaps(
  expectedBeats: number[],
  tapTimestampsMs: number[],
  bpm: number,
): EighthEvennessReport {
  const beatMs = 60000 / bpm;
  if (tapTimestampsMs.length < 2 || expectedBeats.length === 0) {
    return {
      pairCount: 0,
      avgSplitRatio: 0,
      meanErrorMs: 999,
      passed: false,
      feedback: '请跟着节拍器敲完完整乐句（包含双八分跑动拍）。',
    };
  }

  const origin = tapTimestampsMs[0];
  const expectedMs = expectedBeats.map((b) => (b - expectedBeats[0]) * beatMs);
  const matchedAbsErrs: number[] = [];

  for (const exp of expectedMs) {
    let best = Infinity;
    for (const ts of tapTimestampsMs) {
      const err = Math.abs((ts - origin) - exp);
      if (err < best) best = err;
    }
    if (best < beatMs * 0.65) matchedAbsErrs.push(best);
  }

  // Measure split ratios strictly for on-beat paired eighths (integer beat -> +0.5 -> +1.0)
  // so consecutive swung pairs never cancel each other across beat boundaries!
  const ratios: number[] = [];
  for (let i = 0; i + 2 < expectedBeats.length; i += 1) {
    const isOnBeat = Math.abs(expectedBeats[i] - Math.round(expectedBeats[i])) < 0.05;
    const d1 = expectedBeats[i + 1] - expectedBeats[i];
    const d2 = expectedBeats[i + 2] - expectedBeats[i + 1];
    if (isOnBeat && Math.abs(d1 - 0.5) < 0.05 && Math.abs(d2 - 0.5) < 0.05 && i + 2 < tapTimestampsMs.length) {
      const t1 = tapTimestampsMs[i + 1] - tapTimestampsMs[i];
      const t2 = tapTimestampsMs[i + 2] - tapTimestampsMs[i + 1];
      if (t1 + t2 > 120) {
        ratios.push(t1 / (t1 + t2));
      }
    }
  }

  const avgSplitRatio =
    ratios.length > 0
      ? Number((ratios.reduce((s, r) => s + r, 0) / ratios.length).toFixed(3))
      : 0.5;
  const meanErrorMs =
    matchedAbsErrs.length > 0
      ? Math.round(matchedAbsErrs.reduce((s, v) => s + v, 0) / matchedAbsErrs.length)
      : 999;

  const splitDrift = Math.abs(avgSplitRatio - 0.5);
  const passed = matchedAbsErrs.length >= expectedBeats.length - 1 && meanErrorMs <= 82 && splitDrift <= 0.09;

  const feedback = passed
    ? `双八分均分比例 ${Math.round(avgSplitRatio * 100)}% : ${Math.round((1 - avgSplitRatio) * 100)}%（均差 ${meanErrorMs}ms），前后半拍干脆均匀，绝不拖泥带水！`
    : `当前均分比例 ${Math.round(avgSplitRatio * 100)}% : ${Math.round((1 - avgSplitRatio) * 100)}%（均差 ${meanErrorMs}ms）。记住把一拍精准对半切开（50% : 50%），再练一次！`;

  return {
    pairCount: ratios.length,
    avgSplitRatio,
    meanErrorMs,
    passed,
    feedback,
  };
}

// ============================================================================
// 3. INTERVAL EAR-TRAINING EVALUATOR (M2 / M3 / P5 — Ep10, Ep11, Ep12)
// ============================================================================

export type Unit2IntervalKind = 'm2' | 'M2' | 'm3' | 'M3' | 'P4' | 'P5' | 'm6' | 'M6' | 'P8';

export interface IntervalTrialSpec {
  id: number;
  rootMidi: number;
  topMidi: number;
  kind: Unit2IntervalKind;
  timbre: 'piano' | 'violin';
  acousticRatioLabel: string;
}

export const INTERVAL_META: Record<
  Unit2IntervalKind,
  { name: string; semitones: number; ratio: string; colorDesc: string }
> = {
  m2: { name: '小二度 (m2)', semitones: 1, ratio: '16:15', colorDesc: '紧贴半音、极强尖锐摩擦感' },
  M2: { name: '大二度 (M2)', semitones: 2, ratio: '9:8', colorDesc: '相邻全音、微微紧贴摩擦' },
  m3: { name: '小三度 (m3)', semitones: 3, ratio: '6:5', colorDesc: '柔和微暗、温柔忧郁色彩' },
  M3: { name: '大三度 (M3)', semitones: 4, ratio: '5:4', colorDesc: '阳光温暖、明亮甜美协和' },
  P4: { name: '纯四度 (P4)', semitones: 5, ratio: '4:3', colorDesc: '清亮号角上行、庄严昂扬' },
  P5: { name: '纯五度 (P5)', semitones: 7, ratio: '3:2', colorDesc: '宽广空灵、如古钟般极度稳固' },
  m6: { name: '小六度 (m6)', semitones: 8, ratio: '8:5', colorDesc: '深情叹息、缠绵抒情张力' },
  M6: { name: '大六度 (M6)', semitones: 9, ratio: '5:3', colorDesc: '开阔欢欣、明亮抒情桥梁' },
  P8: { name: '纯八度 (P8)', semitones: 12, ratio: '2:1', colorDesc: '倍频完全融合、双音合一' },
};

export interface IntervalQuizReport {
  total: number;
  correct: number;
  accuracyPct: number;
  passed: boolean;
  confusedPair: string | null;
  feedback: string;
}

export function evaluateIntervalQuiz(
  answers: Array<{ expected: Unit2IntervalKind; selected: Unit2IntervalKind }>,
  passThresholdPct = 75,
): IntervalQuizReport {
  if (answers.length === 0) {
    return {
      total: 0,
      correct: 0,
      accuracyPct: 0,
      passed: false,
      confusedPair: null,
      feedback: '请完成全部音程盲听测验。',
    };
  }

  let correct = 0;
  const confusions = new Map<string, number>();

  for (const a of answers) {
    if (a.expected === a.selected) {
      correct += 1;
    } else {
      const pair = `${INTERVAL_META[a.expected].name} 误判为 ${INTERVAL_META[a.selected].name}`;
      confusions.set(pair, (confusions.get(pair) ?? 0) + 1);
    }
  }

  let confusedPair: string | null = null;
  let worstCount = 0;
  for (const [k, cnt] of confusions.entries()) {
    if (cnt > worstCount) {
      worstCount = cnt;
      confusedPair = k;
    }
  }

  const accuracyPct = Math.round((correct / answers.length) * 100);
  const passed = accuracyPct >= passThresholdPct;

  const feedback = passed
    ? `音程盲听准确率 ${accuracyPct}%（${correct}/${answers.length}）！耳朵已经牢牢区分出它们的物理泛音质感。`
    : `本次盲听准确率 ${accuracyPct}%${confusedPair ? `，主要混淆点：${confusedPair}` : ''}。先对比纯五度的空灵稳定与大三度的温暖明亮，再试一次！`;

  return {
    total: answers.length,
    correct,
    accuracyPct,
    passed,
    confusedPair,
    feedback,
  };
}

// ============================================================================
// 4. UNACCOMPANIED 4-BAR SIGHT-SINGING PHRASE GRADER (Ep09 & Ep12)
// ============================================================================

export interface SightPhraseNote {
  midi: number;
  beats: number;
  measure: number;
}

export interface SightNoteObservation {
  targetMidi: number;
  measuredCentsError: number;
  hasGlide: boolean;
}

export interface SightPhraseReport {
  noteStatuses: Array<'correct' | 'flat' | 'sharp' | 'glide'>;
  rmsCents: number;
  cleanNotesCount: number;
  totalNotes: number;
  accuracyPct: number;
  passed: boolean;
  redPencilSummary: string;
}

/**
 * First-year conservatory unaccompanied sight-singing grader:
 * ±28¢ intact pitch window + zero-glide enforcement -> red-pencil staff marks!
 */
export function evaluateSightSingingPhrase(
  observations: SightNoteObservation[],
  toleranceCents = 28,
): SightPhraseReport {
  if (observations.length === 0) {
    return {
      noteStatuses: [],
      rmsCents: 0,
      cleanNotesCount: 0,
      totalNotes: 0,
      accuracyPct: 0,
      passed: false,
      redPencilSummary: '请点击「给基准音 c1 并开始无伴奏视唱」完成 4 小节演唱。',
    };
  }

  let sqSum = 0;
  let cleanNotesCount = 0;
  const noteStatuses = observations.map((obs) => {
    sqSum += obs.measuredCentsError * obs.measuredCentsError;
    if (obs.hasGlide) return 'glide' as const;
    if (Math.abs(obs.measuredCentsError) <= toleranceCents) {
      cleanNotesCount += 1;
      return 'correct' as const;
    }
    return obs.measuredCentsError < 0 ? ('flat' as const) : ('sharp' as const);
  });

  const rmsCents = Math.round(Math.sqrt(sqSum / observations.length));
  const accuracyPct = Math.round((cleanNotesCount / observations.length) * 100);
  const passed = accuracyPct >= 75 && rmsCents <= 30;

  const problemIdx = noteStatuses
    .map((s, i) => (s === 'correct' ? null : `第 ${i + 1} 音(${midiToNoteName(observations[i].targetMidi)})`))
    .filter(Boolean);

  const redPencilSummary = passed
    ? `无伴奏视唱通过！全曲均方根音准误差仅 ±${rmsCents}¢，${cleanNotesCount}/${observations.length} 个音符精准落靶且零滑音。`
    : `红铅笔批注：均方根误差 ±${rmsCents}¢，${problemIdx.slice(0, 3).join('、')}存在偏音或滑音，点击谱面音符复听标准音高后再唱一遍！`;

  return {
    noteStatuses,
    rmsCents,
    cleanNotesCount,
    totalNotes: observations.length,
    accuracyPct,
    passed,
    redPencilSummary,
  };
}

// ============================================================================
// 5. SEMESTER 1 MIDTERM DUAL-CURVE PROGRESS DOSSIER (Ep12 Finale)
// ============================================================================

export interface SemesterMidtermInput {
  flashcardAccuracyPct: number;
  flashcardAvgMs: number;
  intervalAccuracyPct: number;
  dictationAccuracyPct: number;
  sightAccuracyPct: number;
  sightRmsCents: number;
  /** Optional Unit 1 baseline vector (falls back to realistic G1 Unit 1 average) */
  unit1Baseline?: [number, number, number, number, number, number];
}

export interface SemesterMidtermDossier {
  radarAxes: Array<{
    label: string;
    unit1Value: number;
    midtermValue: number;
    delta: number;
  }>;
  compositeScore: number;
  compositeDelta: number;
  gradeLabel: string;
  parentProgressReport: string;
}

export function computeSemesterMidtermDossier(input: SemesterMidtermInput): SemesterMidtermDossier {
  const baseline = input.unit1Baseline ?? [74, 72, 68, 70, 66, 75];
  const clamp = (v: number) => Math.max(40, Math.min(99, Math.round(v)));

  const pitchScore = clamp(98 - input.sightRmsCents * 0.95);
  const earScore = clamp(input.intervalAccuracyPct * 0.96 + 4);
  const rhythmScore = clamp(input.dictationAccuracyPct * 0.95 + 4);
  const sightScore = clamp(input.sightAccuracyPct * 0.65 + input.flashcardAccuracyPct * 0.35);
  const reflexBonus = input.flashcardAvgMs <= 2000 ? 12 : input.flashcardAvgMs <= 2800 ? 6 : 0;
  const readingScore = clamp(input.flashcardAccuracyPct * 0.88 + reflexBonus);
  const stabilityScore = clamp((pitchScore + rhythmScore + earScore) / 3 + 2);

  const currentVals = [pitchScore, earScore, rhythmScore, sightScore, readingScore, stabilityScore];
  const labels = [
    '无伴奏音准',
    '音程听辨(M2/M3/P5)',
    '八分节奏听记',
    '固定调视唱',
    '五线谱反射速',
    '独奏厅考场稳态',
  ];

  const radarAxes = labels.map((label, idx) => ({
    label,
    unit1Value: baseline[idx],
    midtermValue: currentVals[idx],
    delta: currentVals[idx] - baseline[idx],
  }));

  const compositeScore = Math.round(currentVals.reduce((s, v) => s + v, 0) / currentVals.length);
  const baseAvg = Math.round(baseline.reduce((s, v) => s + v, 0) / baseline.length);
  const compositeDelta = compositeScore - baseAvg;

  const gradeLabel =
    compositeScore >= 90
      ? '上学期结业 · 附小卓越晋级（S）'
      : compositeScore >= 82
        ? '上学期结业 · 学院派优秀（A）'
        : '上学期结业 · 达标晋级（B+）';

  const bestGrowth = [...radarAxes].sort((a, b) => b.delta - a.delta)[0];

  const parentProgressReport = `对比第一单元初始基线，孩子上学期综合音乐认知分由 ${baseAvg} 分跃升至 ${compositeScore} 分（净提升 +${Math.max(0, compositeDelta)} 分），最大跃升维度为「${bestGrowth.label}」（+${bestGrowth.delta} 分）。孩子已彻底摆脱简谱拐杖，具备高音谱表 c1–g1 固定调直读、2 小节八分音符听写、M2/M3/P5 音程听辨及 4 小节无伴奏独立视唱能力，建议下学期正式进入第三单元《中国 C 宫五声与大小三度微距离》。`;

  return {
    radarAxes,
    compositeScore,
    compositeDelta,
    gradeLabel,
    parentProgressReport,
  };
}
