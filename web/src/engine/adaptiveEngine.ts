import {
  CHORD_QUALITIES,
  INTERVALS,
  MODES,
  buildChordNotes,
  buildModeNotes,
} from './musicTheory';
import type { StudentTelemetry, TalentRadarScores } from '../types/curriculum';

export type EarCategory = 'interval' | 'chord' | 'mode';
export type DifficultyPreset = 'G5' | 'provincial' | 'ccomB';

export interface EarQuestionOption {
  id: string;
  label: string;
  subLabel: string;
  previewNotes: number[];
  playStyle: 'harmonic_and_melodic' | 'chord' | 'scale';
}

export interface EarQuestion {
  id: string;
  category: EarCategory;
  targetId: string;
  targetLabel: string;
  rootMidi: number;
  notes: number[];
  playStyle: 'harmonic_and_melodic' | 'chord' | 'scale';
  options: EarQuestionOption[];
  explanation: string;
  isTargetedDrill: boolean;
}

export interface AdaptiveState {
  /** BKT mastery probability P(L) per item id (0.05 to 0.99) */
  mastery: Record<string, number>;
  /** Confusion counts: key = `${actualId}__${guessedId}` */
  confusion: Record<string, number>;
  totalAnswered: number;
  totalCorrect: number;
  recentStreak: number;
}

export function createInitialAdaptiveState(): AdaptiveState {
  const mastery: Record<string, number> = {};
  INTERVALS.forEach((i) => {
    mastery[`interval:${i.id}`] = 0.45;
  });
  CHORD_QUALITIES.forEach((c) => {
    mastery[`chord:${c.id}`] = 0.4;
  });
  MODES.forEach((m) => {
    mastery[`mode:${m.id}`] = 0.42;
  });
  return {
    mastery,
    confusion: {},
    totalAnswered: 0,
    totalCorrect: 0,
    recentStreak: 0,
  };
}

/**
 * Updates BKT mastery probability and directional confusion matrix after an answer.
 */
export function recordEarAnswer(
  state: AdaptiveState,
  category: EarCategory,
  actualId: string,
  guessedId: string,
): AdaptiveState {
  const key = `${category}:${actualId}`;
  const prior = state.mastery[key] ?? 0.42;
  const correct = actualId === guessedId;

  // Classic BKT parameters: slip = 0.08, guess = 0.20, transit = 0.18
  const pSlip = 0.08;
  const pGuess = 0.2;
  const pTransit = 0.18;

  let posterior: number;
  if (correct) {
    const num = prior * (1 - pSlip);
    const den = num + (1 - prior) * pGuess;
    posterior = den > 0 ? num / den : prior;
  } else {
    const num = prior * pSlip;
    const den = num + (1 - prior) * (1 - pGuess);
    posterior = den > 0 ? num / den : prior;
  }
  const updated = Math.max(0.05, Math.min(0.99, posterior + (1 - posterior) * (correct ? pTransit : 0.02)));

  const nextConfusion = { ...state.confusion };
  if (!correct) {
    const pairKey = `${category}:${actualId}__${guessedId}`;
    nextConfusion[pairKey] = (nextConfusion[pairKey] ?? 0) + 1;
  }

  return {
    mastery: { ...state.mastery, [key]: Number(updated.toFixed(3)) },
    confusion: nextConfusion,
    totalAnswered: state.totalAnswered + 1,
    totalCorrect: state.totalCorrect + (correct ? 1 : 0),
    recentStreak: correct ? state.recentStreak + 1 : 0,
  };
}

export function getItemWeight(state: AdaptiveState, category: EarCategory, itemId: string): number {
  const key = `${category}:${itemId}`;
  const mastery = state.mastery[key] ?? 0.45;
  let confusionHits = 0;
  for (const [pairKey, count] of Object.entries(state.confusion)) {
    if (pairKey.startsWith(`${key}__`) || pairKey.endsWith(`__${itemId}`)) {
      confusionHits += count;
    }
  }
  // Low mastery and high confusion dramatically boost selection priority
  return Math.max(0.15, (1.15 - mastery) * 2.2 + confusionHits * 1.45);
}

function weightedPick<T extends { id: string }>(
  items: T[],
  state: AdaptiveState,
  category: EarCategory,
  rng: () => number,
): { item: T; isTargeted: boolean } {
  const weights = items.map((it) => getItemWeight(state, category, it.id));
  const avgWeight = weights.reduce((a, b) => a + b, 0) / weights.length;
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      return { item: items[i], isTargeted: weights[i] > avgWeight * 1.18 };
    }
  }
  return { item: items[items.length - 1], isTargeted: false };
}

export function getPoolForPreset(category: EarCategory, preset: DifficultyPreset) {
  if (category === 'interval') {
    if (preset === 'G5') return INTERVALS.filter((i) => i.gradeMin <= 3);
    if (preset === 'provincial') return INTERVALS.filter((i) => i.gradeMin <= 4);
    return INTERVALS;
  }
  if (category === 'chord') {
    if (preset === 'G5') return CHORD_QUALITIES.filter((c) => c.levelTag === 'G5');
    if (preset === 'provincial') {
      return CHORD_QUALITIES.filter((c) => c.levelTag === 'G5' || c.levelTag === 'provincial');
    }
    return CHORD_QUALITIES;
  }
  if (preset === 'G5') return MODES.filter((m) => m.levelTag === 'G5');
  if (preset === 'provincial') return MODES.filter((m) => m.levelTag === 'G5' || m.levelTag === 'provincial');
  return MODES;
}

export function generateAdaptiveQuestion(
  state: AdaptiveState,
  category: EarCategory,
  preset: DifficultyPreset,
  rng: () => number = Math.random,
): EarQuestion {
  const rootMidi = 57 + Math.floor(rng() * 10); // A3 to F#4 comfortable hearing range

  if (category === 'interval') {
    const pool = getPoolForPreset('interval', preset) as typeof INTERVALS;
    const { item: target, isTargeted } = weightedPick(pool, state, 'interval', rng);
    const distractors = pool
      .filter((p) => p.id !== target.id)
      .sort((a, b) => Math.abs(a.semitones - target.semitones) - Math.abs(b.semitones - target.semitones))
      .slice(0, 5)
      .sort(() => rng() - 0.5)
      .slice(0, 3);

    const options: EarQuestionOption[] = [target, ...distractors]
      .sort((a, b) => a.semitones - b.semitones)
      .map((it) => ({
        id: it.id,
        label: it.zhName,
        subLabel: `${it.shortName} · ${it.semitones}半音 · 频率比 ${it.acousticRatio}`,
        previewNotes: [rootMidi, rootMidi + it.semitones],
        playStyle: 'harmonic_and_melodic',
      }));

    return {
      id: `q-${Date.now()}-${Math.floor(rng() * 1e5)}`,
      category,
      targetId: target.id,
      targetLabel: target.zhName,
      rootMidi,
      notes: [rootMidi, rootMidi + target.semitones],
      playStyle: 'harmonic_and_melodic',
      options,
      explanation: `${target.zhName}（${target.shortName}）含 ${target.semitones} 个半音，声学泛音比约 ${target.acousticRatio}。`,
      isTargetedDrill: isTargeted,
    };
  }

  if (category === 'chord') {
    const pool = getPoolForPreset('chord', preset) as typeof CHORD_QUALITIES;
    const { item: target, isTargeted } = weightedPick(pool, state, 'chord', rng);
    const distractors = pool
      .filter((p) => p.id !== target.id)
      .sort(() => rng() - 0.5)
      .slice(0, 3);

    const options: EarQuestionOption[] = [target, ...distractors]
      .sort(() => rng() - 0.5)
      .map((c) => ({
        id: c.id,
        label: c.zhName,
        subLabel: `标记 ${c.figuredBass} · 结构 [${c.intervals.join('-')}]`,
        previewNotes: buildChordNotes(rootMidi, c.id),
        playStyle: 'chord',
      }));

    return {
      id: `q-${Date.now()}-${Math.floor(rng() * 1e5)}`,
      category,
      targetId: target.id,
      targetLabel: target.zhName,
      rootMidi,
      notes: buildChordNotes(rootMidi, target.id),
      playStyle: 'chord',
      options,
      explanation: `${target.zhName}（${target.figuredBass}）：${target.hint}。`,
      isTargetedDrill: isTargeted,
    };
  }

  const pool = getPoolForPreset('mode', preset) as typeof MODES;
  const { item: target, isTargeted } = weightedPick(pool, state, 'mode', rng);
  const distractors = pool
    .filter((p) => p.id !== target.id)
    .sort(() => rng() - 0.5)
    .slice(0, 3);

  const options: EarQuestionOption[] = [target, ...distractors]
    .sort(() => rng() - 0.5)
    .map((m) => ({
      id: m.id,
      label: m.zhName,
      subLabel: m.system === 'western' ? '西洋大小调体系' : m.system === 'chinese_pentatonic' ? '中国五声调式' : '中国七声含偏音',
      previewNotes: buildModeNotes(rootMidi, m.id),
      playStyle: 'scale',
    }));

  return {
    id: `q-${Date.now()}-${Math.floor(rng() * 1e5)}`,
    category,
    targetId: target.id,
    targetLabel: target.zhName,
    rootMidi,
    notes: buildModeNotes(rootMidi, target.id),
    playStyle: 'scale',
    options,
    explanation: `${target.zhName}特征：${target.characteristic}。`,
    isTargetedDrill: isTargeted,
  };
}

export interface ConfusionHighlight {
  category: EarCategory;
  actualLabel: string;
  guessedLabel: string;
  count: number;
}

export function getTopConfusions(state: AdaptiveState, limit = 4): ConfusionHighlight[] {
  const lookupName = (cat: EarCategory, id: string): string => {
    if (cat === 'interval') return INTERVALS.find((i) => i.id === id)?.zhName ?? id;
    if (cat === 'chord') return CHORD_QUALITIES.find((c) => c.id === id)?.zhName ?? id;
    return MODES.find((m) => m.id === id)?.zhName ?? id;
  };

  return Object.entries(state.confusion)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, count]) => {
      const [catAndActual, guessedId] = key.split('__');
      const [catRaw, actualId] = catAndActual.split(':');
      const category = catRaw as EarCategory;
      return {
        category,
        actualLabel: lookupName(category, actualId),
        guessedLabel: lookupName(category, guessedId),
        count,
      };
    });
}

/**
 * Converts real telemetry from the Sight-Singing, Ear Training, and Harmony labs
 * into the 6-Dimensional Music Cognition Talent Radar.
 */
export function telemetryToRadarScores(telemetry: StudentTelemetry): TalentRadarScores {
  const pitchScore =
    telemetry.sightSingingRmsCents !== null
      ? Math.max(35, Math.min(98, Math.round(102 - telemetry.sightSingingRmsCents * 1.65)))
      : 74;

  const audiationScore =
    telemetry.sightSingingGlideRate !== null && telemetry.sightSingingRmsCents !== null
      ? Math.max(
          35,
          Math.min(98, Math.round(96 - telemetry.sightSingingRmsCents * 1.1 - telemetry.sightSingingGlideRate * 0.42)),
        )
      : 70;

  const rhythmScore =
    telemetry.sightSingingOnsetMs !== null
      ? Math.max(40, Math.min(98, Math.round(98 - Math.max(0, telemetry.sightSingingOnsetMs - 15) * 0.65)))
      : 76;

  const earScore =
    telemetry.earAccuracyPct !== null && telemetry.earTotalAnswered > 0
      ? Math.max(35, Math.min(98, Math.round(telemetry.earAccuracyPct * 0.72 + (telemetry.earMasteryAvg ?? 55) * 0.3)))
      : 72;

  const harmonyScore = Math.min(
    96,
    Math.round((earScore * 0.6 + 68 * 0.4) + Math.min(12, telemetry.harmonyExperimentsRun * 3)),
  );

  const structuralScore = Math.min(
    96,
    Math.round(66 + Math.min(18, telemetry.harmonyExperimentsRun * 4) + (telemetry.earTotalAnswered > 0 ? 6 : 0)),
  );

  return {
    pitchDiscrimination: pitchScore,
    auditoryMemory: earScore,
    rhythmicPrecision: rhythmScore,
    harmonicSyntax: harmonyScore,
    audiationTransfer: audiationScore,
    structuralAnalysis: structuralScore,
  };
}
