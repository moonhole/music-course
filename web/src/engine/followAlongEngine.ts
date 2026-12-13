/**
 * AI Follow-Along ("Wait Mode") Real-Time Pitch & Rhythm Judge Engine
 * Bridges the Programmable Digital Music Teacher Player (Piano / Guitar / Violin + MIDI / MusicXML)
 * with live YIN microphone detection (or direct interactive instrument input):
 * - Extracts deterministic ordered target steps from any TeacherScoreProgram
 * - Waits until the student plays the exact target pitch(es) cleanly inside the strictness window
 * - Tracks per-note intonation cents, onset timing delta (ms), streak, first-try accuracy & red-pencil report
 */

import { centsBetweenFreqAndMidi, midiToNoteName } from './musicTheory';
import {
  VIOLIN_POSITION_ROMAN,
  VIOLIN_STRING_LABELS,
  type InstrumentMode,
  type TeacherScoreProgram,
} from './teacherPlayerEngine';

export type FollowAlongStrictness = 'beginner' | 'conservatory' | 'virtuoso';

export const STRICTNESS_CENTS_LIMIT: Record<FollowAlongStrictness, { cents: number; holdMs: number; label: string }> = {
  beginner: { cents: 45, holdMs: 90, label: '启蒙宽容 (±45¢)' },
  conservatory: { cents: 28, holdMs: 120, label: '附小标准 (±28¢)' },
  virtuoso: { cents: 16, holdMs: 150, label: '独奏家级 (±16¢)' },
};

export interface FollowAlongStep {
  index: number;
  startBeat: number;
  durationBeats: number;
  measure: number;
  /** Primary target MIDI pitch (highest melodic voice when chord) */
  targetMidi: number;
  /** All simultaneous MIDI notes in this step (any note in chord can satisfy monophonic YIN mic!) */
  acceptableMidis: number[];
  /** Human-readable conservatory action instruction (e.g. "右手 3指 · e1", "1弦 3指 A5 · Π下弓") */
  actionHint: string;
}

export interface FollowAlongStepResult {
  stepIndex: number;
  targetMidi: number;
  measure: number;
  centsError: number;
  timingDeltaMs: number;
  firstTryClean: boolean;
  skipped: boolean;
  status: 'accurate' | 'warning' | 'error';
}

export interface FollowAlongSessionReport {
  programId: string;
  programTitle: string;
  instrument: InstrumentMode;
  totalSteps: number;
  completedSteps: number;
  skippedSteps: number;
  pitchScore: number;       // 0..100
  rhythmScore: number;      // 0..100
  overallScore: number;     // 0..100
  avgAbsCents: number;
  avgAbsTimingMs: number;
  firstTryRatePct: number;
  maxStreak: number;
  weakestMeasure: number | null;
  gradeLabel: string;
  feedback: string;
  stepResults: FollowAlongStepResult[];
}

/**
 * Extracts ordered Wait-Mode target steps from any Piano, Guitar, or Violin TeacherScoreProgram
 * (including user-uploaded MIDI / MusicXML scores!), grouping simultaneous notes within 0.06 beats.
 */
export function extractFollowAlongSteps(
  program: TeacherScoreProgram,
  handFilter: 'both' | 'R' | 'L' = 'both',
): FollowAlongStep[] {
  const beatsPerBar = Math.max(1, program.timeSignature[0]);
  const rawItems: Array<{
    startBeat: number;
    durationBeats: number;
    midi: number;
    hint: string;
    priority: number;
  }> = [];

  if (program.instrument === 'piano' && program.pianoEvents) {
    for (const ev of program.pianoEvents) {
      if (handFilter !== 'both' && ev.hand !== handFilter) continue;
      rawItems.push({
        startBeat: ev.startBeat,
        durationBeats: ev.durationBeats,
        midi: ev.midi,
        hint: `${ev.hand === 'R' ? '右手' : '左手'} ${ev.finger}指 · ${midiToNoteName(ev.midi)}`,
        priority: ev.hand === 'R' ? 2 : 1,
      });
    }
  } else if (program.instrument === 'guitar' && program.guitarEvents) {
    for (const ev of program.guitarEvents) {
      rawItems.push({
        startBeat: ev.startBeat,
        durationBeats: ev.durationBeats,
        midi: ev.midi,
        hint: `${ev.string}弦${ev.fret === 0 ? '空弦' : `${ev.fret}品(左${ev.leftFinger})`} · 右${ev.rightFinger} · ${midiToNoteName(ev.midi)}`,
        priority: ev.rightFinger === 'p' ? 1 : 2,
      });
    }
  } else if (program.instrument === 'violin' && program.violinEvents) {
    for (const ev of program.violinEvents) {
      rawItems.push({
        startBeat: ev.startBeat,
        durationBeats: ev.durationBeats,
        midi: ev.midi,
        hint: `第${VIOLIN_POSITION_ROMAN[ev.position]}把位 · ${VIOLIN_STRING_LABELS[ev.string]} ${ev.leftFinger === 0 ? '空弦' : `${ev.leftFinger}指`} · ${ev.bowDirection === 'down' ? 'Π下弓' : 'V上弓'}`,
        priority: 2,
      });
    }
  }

  rawItems.sort((a, b) => a.startBeat - b.startBeat || b.priority - a.priority || b.midi - a.midi);

  // Cluster simultaneous onsets within 0.06 beats into single Wait-Mode checkpoints
  const clusters: Array<typeof rawItems> = [];
  for (const item of rawItems) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(item.startBeat - last[0].startBeat) <= 0.06) {
      last.push(item);
    } else {
      clusters.push([item]);
    }
  }

  return clusters.map((cl, idx) => {
    // Lead voice is highest-priority / highest-MIDI voice in the cluster
    const lead = [...cl].sort((a, b) => b.priority - a.priority || b.midi - a.midi)[0];
    const acceptableMidis = Array.from(new Set(cl.map((c) => c.midi)));
    const actionHint =
      cl.length > 1
        ? `${lead.hint}（合奏共 ${acceptableMidis.length} 音）`
        : lead.hint;

    return {
      index: idx,
      startBeat: lead.startBeat,
      durationBeats: lead.durationBeats,
      measure: Math.floor(lead.startBeat / beatsPerBar) + 1,
      targetMidi: lead.midi,
      acceptableMidis,
      actionHint,
    };
  });
}

export interface LivePitchMatchResult {
  matched: boolean;
  matchedMidi: number;
  centsError: number;
  direction: 'in-tune' | 'flat' | 'sharp' | 'wrong-note';
}

/**
 * Evaluates a live detected fundamental frequency (Hz) from the microphone against
 * the current Wait-Mode target step (supporting octave-exact matching across chord notes).
 */
export function evaluateLivePitchForStep(
  detectedFreqHz: number,
  step: FollowAlongStep,
  strictness: FollowAlongStrictness = 'conservatory',
): LivePitchMatchResult {
  const limit = STRICTNESS_CENTS_LIMIT[strictness].cents;
  let bestMidi = step.targetMidi;
  let bestCents = centsBetweenFreqAndMidi(detectedFreqHz, step.targetMidi);

  for (const m of step.acceptableMidis) {
    const c = centsBetweenFreqAndMidi(detectedFreqHz, m);
    if (Math.abs(c) < Math.abs(bestCents)) {
      bestCents = c;
      bestMidi = m;
    }
  }

  const roundedCents = Math.round(bestCents);
  const absC = Math.abs(roundedCents);

  if (absC <= limit) {
    return {
      matched: true,
      matchedMidi: bestMidi,
      centsError: roundedCents,
      direction: 'in-tune',
    };
  }

  if (absC <= 130) {
    return {
      matched: false,
      matchedMidi: bestMidi,
      centsError: roundedCents,
      direction: roundedCents < 0 ? 'flat' : 'sharp',
    };
  }

  return {
    matched: false,
    matchedMidi: bestMidi,
    centsError: roundedCents,
    direction: 'wrong-note',
  };
}

/**
 * Computes onset timing error (ms) relative to the previous step's actual hit timestamp
 * and the expected beat delta at (program.bpm * speed).
 */
export function computeStepTimingDeltaMs(
  prevStepBeat: number | null,
  currStepBeat: number,
  prevHitTsMs: number | null,
  currHitTsMs: number,
  effectiveBpm: number,
): number {
  if (prevStepBeat === null || prevHitTsMs === null || effectiveBpm <= 0) return 0;
  const expectedBeats = Math.max(0.125, currStepBeat - prevStepBeat);
  const expectedMs = expectedBeats * (60000 / effectiveBpm);
  const actualMs = Math.max(0, currHitTsMs - prevHitTsMs);
  // Clamp extreme Wait-Mode pauses cleanly to ±600ms so one long pause doesn't zero out an entire session
  return Math.max(-600, Math.min(600, Math.round(actualMs - expectedMs)));
}

/**
 * Generates the final conservatory Follow-Along practice report once the student finishes
 * (or stops after playing >= 1 step).
 */
export function summarizeFollowAlongSession(
  program: TeacherScoreProgram,
  results: FollowAlongStepResult[],
  maxStreak: number,
): FollowAlongSessionReport {
  const totalSteps = results.length;
  if (totalSteps === 0) {
    return {
      programId: program.id,
      programTitle: program.title,
      instrument: program.instrument,
      totalSteps: 0,
      completedSteps: 0,
      skippedSteps: 0,
      pitchScore: 0,
      rhythmScore: 0,
      overallScore: 0,
      avgAbsCents: 0,
      avgAbsTimingMs: 0,
      firstTryRatePct: 0,
      maxStreak: 0,
      weakestMeasure: null,
      gradeLabel: '未完成',
      feedback: '请开启麦克风或在 2.5D 乐器舞台上点击琴键/琴弦完成逐音跟奏。',
      stepResults: [],
    };
  }

  const played = results.filter((r) => !r.skipped);
  const skippedSteps = totalSteps - played.length;
  const avgAbsCents =
    played.length > 0
      ? Math.round(played.reduce((s, r) => s + Math.abs(r.centsError), 0) / played.length)
      : 45;
  const timingSamples = played.filter((_, idx) => idx > 0);
  const avgAbsTimingMs =
    timingSamples.length > 0
      ? Math.round(timingSamples.reduce((s, r) => s + Math.abs(r.timingDeltaMs), 0) / timingSamples.length)
      : 35;

  const firstTryCount = played.filter((r) => r.firstTryClean).length;
  const firstTryRatePct = Math.round((firstTryCount / totalSteps) * 100);

  const completionPenalty = skippedSteps * (100 / Math.max(4, totalSteps)) * 0.7;
  const pitchScore = Math.max(25, Math.min(100, Math.round(100 - avgAbsCents * 1.15 - completionPenalty * 0.5)));
  const rhythmScore = Math.max(25, Math.min(100, Math.round(100 - avgAbsTimingMs * 0.16 - completionPenalty * 0.4)));
  const overallScore = Math.max(
    25,
    Math.min(100, Math.round(pitchScore * 0.55 + rhythmScore * 0.3 + firstTryRatePct * 0.15)),
  );

  // Locate weakest measure for targeted loop practice
  const errByMeasure = new Map<number, number>();
  for (const r of results) {
    const penalty = r.skipped ? 80 : Math.abs(r.centsError) + Math.abs(r.timingDeltaMs) * 0.1 + (r.firstTryClean ? 0 : 18);
    errByMeasure.set(r.measure, (errByMeasure.get(r.measure) ?? 0) + penalty);
  }
  let weakestMeasure: number | null = null;
  let worstErr = 0;
  for (const [m, e] of errByMeasure.entries()) {
    if (e > worstErr) {
      worstErr = e;
      weakestMeasure = m;
    }
  }

  const gradeLabel =
    overallScore >= 92
      ? '音乐会级精准跟奏 (S)'
      : overallScore >= 84
        ? '附小优秀演奏线 (A)'
        : overallScore >= 72
          ? '稳步达标 (B)'
          : '建议 0.5x 慢速拆解复练';

  const feedback =
    overallScore >= 84
      ? `出色！全曲 ${played.length}/${totalSteps} 音命中，平均音准偏差 ±${avgAbsCents}¢、节奏稳态 ±${avgAbsTimingMs}ms，一次命中率 ${firstTryRatePct}%！`
      : `已完成 ${played.length}/${totalSteps} 音（平均音准 ±${avgAbsCents}¢、节奏偏差 ±${avgAbsTimingMs}ms）${weakestMeasure ? `，重点建议将第 ${weakestMeasure} 小节切至 0.5x 倍速反复定格跟奏` : ''}。`;

  return {
    programId: program.id,
    programTitle: program.title,
    instrument: program.instrument,
    totalSteps,
    completedSteps: played.length,
    skippedSteps,
    pitchScore,
    rhythmScore,
    overallScore,
    avgAbsCents,
    avgAbsTimingMs,
    firstTryRatePct,
    maxStreak,
    weakestMeasure,
    gradeLabel,
    feedback,
    stepResults: results,
  };
}
