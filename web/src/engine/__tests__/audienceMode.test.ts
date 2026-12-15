import { describe, expect, it } from 'vitest';
import {
  createParentGateChallenge,
  isParentTab,
  isStudentTab,
  PARENT_TAB_IDS,
  resolveInitialAudienceState,
  STUDENT_TAB_IDS,
  verifyParentGateAnswer,
} from '../audienceMode';

describe('B2C Route A Student / Parent Audience Mode Engine', () => {
  it('strictly partitions student tabs and parent tabs with zero overlap', () => {
    const overlap = STUDENT_TAB_IDS.filter((t) => (PARENT_TAB_IDS as readonly string[]).includes(t));
    expect(overlap).toHaveLength(0);
    expect(STUDENT_TAB_IDS).toEqual(['discover', 'course', 'mixer', 'teacher', 'sight', 'ear']);
    expect(PARENT_TAB_IDS).toEqual(['talent', 'curriculum', 'harmony', 'dossier']);
    expect(isStudentTab('discover')).toBe(true);
    expect(isStudentTab('mixer')).toBe(true);
    expect(isStudentTab('course')).toBe(true);
    expect(isStudentTab('talent')).toBe(false);
    expect(isParentTab('talent')).toBe(true);
    expect(isParentTab('course')).toBe(false);
  });

  it('defaults to student mode on today course and honors parent & discovery deep links cleanly', () => {
    expect(resolveInitialAudienceState(null, null)).toEqual({
      audience: 'student',
      studentTab: 'course',
      parentTab: 'talent',
    });
    expect(resolveInitialAudienceState(null, 'discover')).toEqual({
      audience: 'student',
      studentTab: 'discover',
      parentTab: 'talent',
    });
    expect(resolveInitialAudienceState(null, 'mixer')).toEqual({
      audience: 'student',
      studentTab: 'mixer',
      parentTab: 'talent',
    });
    expect(resolveInitialAudienceState(null, 'teacher')).toEqual({
      audience: 'student',
      studentTab: 'teacher',
      parentTab: 'talent',
    });
    expect(resolveInitialAudienceState('parent', null)).toEqual({
      audience: 'parent',
      studentTab: 'course',
      parentTab: 'talent',
    });
    expect(resolveInitialAudienceState(null, 'curriculum')).toEqual({
      audience: 'parent',
      studentTab: 'course',
      parentTab: 'curriculum',
    });
    expect(resolveInitialAudienceState(null, 'dossier')).toEqual({
      audience: 'parent',
      studentTab: 'course',
      parentTab: 'dossier',
    });
  });

  it('generates valid 3-choice parent soft gate challenges and verifies answers accurately', () => {
    for (let seed = 0; seed < 6; seed += 1) {
      const ch = createParentGateChallenge(seed);
      expect(ch.options).toHaveLength(3);
      expect(new Set(ch.options).size).toBe(3);
      expect(ch.options).toContain(ch.answer);
      expect(verifyParentGateAnswer(ch, ch.answer)).toBe(true);
      const wrong = ch.options.find((o) => o !== ch.answer)!;
      expect(verifyParentGateAnswer(ch, wrong)).toBe(false);
    }
  });
});
