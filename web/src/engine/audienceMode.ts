/**
 * Pure B2C Audience Mode & Role-Separation Engine (Route A: Student Main Stage + Parent Portal).
 * Keeps the 6–12 year-old student interface focused, jargon-free, and joyful,
 * while routing 9-year roadmap, Art-Exam ROI, Harmony Anatomy, and Archival Dossier into Parent Mode.
 */

export type AudienceMode = 'student' | 'parent';

export type StudentTabId = 'discover' | 'course' | 'mixer' | 'teacher' | 'sight' | 'ear';
export type ParentTabId = 'talent' | 'curriculum' | 'harmony' | 'dossier';
export type AnyStudioTabId = StudentTabId | ParentTabId;

export const STUDENT_TAB_IDS: readonly StudentTabId[] = [
  'discover',
  'course',
  'mixer',
  'teacher',
  'sight',
  'ear',
] as const;
export const PARENT_TAB_IDS: readonly ParentTabId[] = ['talent', 'curriculum', 'harmony', 'dossier'] as const;

export function isStudentTab(tab: string | null | undefined): tab is StudentTabId {
  return Boolean(tab && (STUDENT_TAB_IDS as readonly string[]).includes(tab));
}

export function isParentTab(tab: string | null | undefined): tab is ParentTabId {
  return Boolean(tab && (PARENT_TAB_IDS as readonly string[]).includes(tab));
}

export interface InitialRouteState {
  audience: AudienceMode;
  studentTab: StudentTabId;
  parentTab: ParentTabId;
}

/**
 * Resolves initial Student vs Parent mode cleanly from URL query params (?mode=parent&tab=talent).
 * Defaults to Student Mode -> 'course' (today's interactive lesson) so children land directly on learning.
 */
export function resolveInitialAudienceState(
  modeParam: string | null | undefined,
  tabParam: string | null | undefined,
): InitialRouteState {
  if (isParentTab(tabParam)) {
    return { audience: 'parent', studentTab: 'course', parentTab: tabParam };
  }
  if (modeParam === 'parent') {
    return { audience: 'parent', studentTab: 'course', parentTab: 'talent' };
  }
  if (isStudentTab(tabParam)) {
    return { audience: 'student', studentTab: tabParam, parentTab: 'talent' };
  }
  return { audience: 'student', studentTab: 'course', parentTab: 'talent' };
}

export interface ParentGateChallenge {
  prompt: string;
  answer: number;
  options: number[];
}

const GATE_BANK: Array<{ a: number; b: number }> = [
  { a: 7, b: 8 },
  { a: 6, b: 9 },
  { a: 8, b: 9 },
  { a: 7, b: 6 },
  { a: 9, b: 7 },
  { a: 8, b: 6 },
];

/**
 * Generates a lightweight 1-second adult-friendly multiplication verification (0 typing, 3 click choices)
 * so young children stay immersed in their own studio without stumbling into Art-Exam ROI dashboards.
 */
export function createParentGateChallenge(seed = Math.floor(Math.random() * GATE_BANK.length)): ParentGateChallenge {
  const pick = GATE_BANK[Math.abs(seed) % GATE_BANK.length];
  const answer = pick.a * pick.b;
  const distractorLow = answer - (pick.a > 7 ? 7 : 6);
  const distractorHigh = answer + (pick.b > 7 ? 8 : 9);
  const options = [answer, distractorLow, distractorHigh].sort((x, y) => x - y);
  return {
    prompt: `${pick.a} × ${pick.b} = ?`,
    answer,
    options,
  };
}

export function verifyParentGateAnswer(challenge: ParentGateChallenge, selected: number): boolean {
  return selected === challenge.answer;
}
