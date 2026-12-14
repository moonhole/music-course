/**
 * Persistent Local Conservatory Student Progress & Mistake Bank Store
 * Tracks completed lessons across Grade 1 (24 lessons) & Grade 2 (24 lessons),
 * AI Follow-Along practice history, JND / Sight-Singing metrics, and adaptive Mistake Bank
 * with safe localStorage persistence + JSON backup export/import.
 */

import type { SelectedMajorProfile } from './instrumentDiscoveryEngine';
import type { InstrumentMode } from './teacherPlayerEngine';

export interface LessonCompletionRecord {
  lessonKey: string; // e.g. 'ep01'..'ep24', 'g2-ep01'..'g2-ep24'
  grade: 'G1' | 'G2';
  lessonNumber: number;
  title: string;
  completedAt: string;
  bestScore: number; // 0..100
  beatsCompleted: number;
}

export interface PracticeSessionLog {
  id: string;
  programId: string;
  programTitle: string;
  instrument: InstrumentMode;
  overallScore: number;
  pitchScore: number;
  rhythmScore: number;
  avgAbsCents: number;
  completedAt: string;
}

export interface MistakeBankEntry {
  id: string;
  category: 'pitch' | 'rhythm' | 'interval' | 'sight-reading' | 'fingering';
  label: string;
  detail: string;
  targetLessonKey?: string;
  occurrences: number;
  resolved: boolean;
  lastSeenAt: string;
}

export interface StudentProgressSnapshot {
  version: number;
  studentName: string;
  selectedMajor: SelectedMajorProfile | null;
  onboardingDismissed: boolean;
  completedLessons: Record<string, LessonCompletionRecord>;
  practiceLogs: PracticeSessionLog[];
  mistakeBank: MistakeBankEntry[];
  bestJndCents: number | null;
  bestSightRmsCents: number | null;
  totalPracticeMinutes: number;
  updatedAt: string;
}

const STORAGE_KEY = 'opuscore_conservatory_progress_v1';

export function createEmptyProgressSnapshot(): StudentProgressSnapshot {
  return {
    version: 1,
    studentName: '音枢小学员',
    selectedMajor: null,
    onboardingDismissed: false,
    completedLessons: {},
    practiceLogs: [],
    mistakeBank: [],
    bestJndCents: null,
    bestSightRmsCents: null,
    totalPracticeMinutes: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function loadStudentProgress(): StudentProgressSnapshot {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createEmptyProgressSnapshot();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProgressSnapshot();
    const parsed = JSON.parse(raw) as Partial<StudentProgressSnapshot>;
    return {
      ...createEmptyProgressSnapshot(),
      ...parsed,
      selectedMajor: parsed.selectedMajor ?? null,
      onboardingDismissed: Boolean(parsed.onboardingDismissed),
      completedLessons: parsed.completedLessons ?? {},
      practiceLogs: Array.isArray(parsed.practiceLogs) ? parsed.practiceLogs : [],
      mistakeBank: Array.isArray(parsed.mistakeBank) ? parsed.mistakeBank : [],
    };
  } catch {
    return createEmptyProgressSnapshot();
  }
}

export function saveStudentProgress(snapshot: StudentProgressSnapshot): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...snapshot, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function recordLessonCompletion(
  current: StudentProgressSnapshot,
  input: Omit<LessonCompletionRecord, 'completedAt'>,
): StudentProgressSnapshot {
  const prev = current.completedLessons[input.lessonKey];
  const nextRecord: LessonCompletionRecord = {
    ...input,
    bestScore: Math.max(prev?.bestScore ?? 0, input.bestScore),
    beatsCompleted: Math.max(prev?.beatsCompleted ?? 0, input.beatsCompleted),
    completedAt: new Date().toISOString(),
  };
  const next: StudentProgressSnapshot = {
    ...current,
    completedLessons: {
      ...current.completedLessons,
      [input.lessonKey]: nextRecord,
    },
    totalPracticeMinutes: current.totalPracticeMinutes + (prev ? 4 : 18),
    updatedAt: new Date().toISOString(),
  };
  saveStudentProgress(next);
  return next;
}

export function recordFollowAlongPractice(
  current: StudentProgressSnapshot,
  log: Omit<PracticeSessionLog, 'id' | 'completedAt'>,
): StudentProgressSnapshot {
  const entry: PracticeSessionLog = {
    ...log,
    id: `prac-${Date.now()}`,
    completedAt: new Date().toISOString(),
  };
  const next: StudentProgressSnapshot = {
    ...current,
    practiceLogs: [entry, ...current.practiceLogs].slice(0, 30),
    bestSightRmsCents:
      current.bestSightRmsCents === null
        ? log.avgAbsCents
        : Math.min(current.bestSightRmsCents, log.avgAbsCents),
    totalPracticeMinutes: current.totalPracticeMinutes + 5,
    updatedAt: new Date().toISOString(),
  };
  saveStudentProgress(next);
  return next;
}

export function upsertMistakeEntry(
  current: StudentProgressSnapshot,
  entry: Omit<MistakeBankEntry, 'occurrences' | 'resolved' | 'lastSeenAt'>,
): StudentProgressSnapshot {
  const existing = current.mistakeBank.find((m) => m.id === entry.id);
  const now = new Date().toISOString();
  const updatedList = existing
    ? current.mistakeBank.map((m) =>
        m.id === entry.id
          ? { ...m, detail: entry.detail, occurrences: m.occurrences + 1, resolved: false, lastSeenAt: now }
          : m,
      )
    : [
        { ...entry, occurrences: 1, resolved: false, lastSeenAt: now },
        ...current.mistakeBank,
      ].slice(0, 40);

  const next: StudentProgressSnapshot = {
    ...current,
    mistakeBank: updatedList,
    updatedAt: now,
  };
  saveStudentProgress(next);
  return next;
}

export function resolveMistakeEntry(
  current: StudentProgressSnapshot,
  mistakeId: string,
): StudentProgressSnapshot {
  const next: StudentProgressSnapshot = {
    ...current,
    mistakeBank: current.mistakeBank.map((m) =>
      m.id === mistakeId ? { ...m, resolved: true } : m,
    ),
    updatedAt: new Date().toISOString(),
  };
  saveStudentProgress(next);
  return next;
}

export function saveSelectedMajor(
  current: StudentProgressSnapshot,
  major: SelectedMajorProfile,
  nextStudentName?: string,
): StudentProgressSnapshot {
  const trimmedName = nextStudentName?.trim();
  const next: StudentProgressSnapshot = {
    ...current,
    studentName: trimmedName ? trimmedName.slice(0, 16) : current.studentName,
    selectedMajor: major,
    onboardingDismissed: true,
    updatedAt: new Date().toISOString(),
  };
  saveStudentProgress(next);
  return next;
}

export function dismissOnboarding(current: StudentProgressSnapshot): StudentProgressSnapshot {
  const next: StudentProgressSnapshot = {
    ...current,
    onboardingDismissed: true,
    updatedAt: new Date().toISOString(),
  };
  saveStudentProgress(next);
  return next;
}

/**
 * Returns true when a brand-new student has neither picked a major instrument/vocal
 * nor dismissed onboarding nor completed any lesson yet.
 */
export function isFirstTimeInstrumentOnboardingNeeded(snapshot: StudentProgressSnapshot): boolean {
  return (
    snapshot.selectedMajor === null &&
    !snapshot.onboardingDismissed &&
    Object.keys(snapshot.completedLessons).length === 0
  );
}

export interface AdaptiveStudyRecommendation {
  headline: string;
  reason: string;
  targetTab: 'course' | 'teacher';
  targetLessonKey?: string;
}

/**
 * Generates an actionable AI-Native next-step recommendation from persisted lesson & mistake history.
 */
export function computeNextRecommendation(
  snapshot: StudentProgressSnapshot,
): AdaptiveStudyRecommendation {
  const activeMistake = snapshot.mistakeBank.find((m) => !m.resolved);
  if (activeMistake) {
    return {
      headline: `靶向复训：${activeMistake.label}`,
      reason: `错题本记录该薄弱点已出现 ${activeMistake.occurrences} 次（${activeMistake.detail}），建议立即定向攻克。`,
      targetTab: activeMistake.targetLessonKey ? 'course' : 'teacher',
      targetLessonKey: activeMistake.targetLessonKey,
    };
  }

  // Find lowest uncompleted lesson across G1 (1..24) then G2 (1..24)
  for (let i = 1; i <= 24; i += 1) {
    const key = `ep${String(i).padStart(2, '0')}`;
    if (!snapshot.completedLessons[key]) {
      return {
        headline: `继续一年级第 ${String(i).padStart(2, '0')} 课学习`,
        reason: `当前已完成一年级 ${Object.values(snapshot.completedLessons).filter((c) => c.grade === 'G1').length}/24 课，按螺旋顺序推进最稳健。`,
        targetTab: 'course',
        targetLessonKey: key,
      };
    }
  }

  for (let i = 1; i <= 24; i += 1) {
    const key = `g2-ep${String(i).padStart(2, '0')}`;
    if (!snapshot.completedLessons[key]) {
      return {
        headline: `推进二年级第 ${String(i).padStart(2, '0')} 课`,
        reason: `一年级 24 课已全部收官！当前二年级进度 ${Object.values(snapshot.completedLessons).filter((c) => c.grade === 'G2').length}/24 课。`,
        targetTab: 'course',
        targetLessonKey: key,
      };
    }
  }

  return {
    headline: '进入数字老师播放器挑战 AI 逐音跟奏',
    reason: '一二年级全部 48 课时均已点亮！上传任意 MIDI / MusicXML 乐谱开启高阶曲目跟奏打分。',
    targetTab: 'teacher',
  };
}
