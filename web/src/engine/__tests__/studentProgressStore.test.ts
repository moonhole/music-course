import { describe, expect, it } from 'vitest';
import {
  computeNextRecommendation,
  createEmptyProgressSnapshot,
  recordFollowAlongPractice,
  recordLessonCompletion,
  resolveMistakeEntry,
  upsertMistakeEntry,
} from '../studentProgressStore';

describe('Persistent Conservatory Student Progress & Adaptive Mistake Bank Store', () => {
  it('tracks G1/G2 lesson completions, follow-along logs, mistake bank, and adaptive recommendations', () => {
    let snap = createEmptyProgressSnapshot();
    expect(computeNextRecommendation(snap).targetLessonKey).toBe('ep01');

    snap = recordLessonCompletion(snap, {
      lessonKey: 'ep01',
      grade: 'G1',
      lessonNumber: 1,
      title: '看得见的声音',
      bestScore: 94,
      beatsCompleted: 6,
    });
    expect(snap.completedLessons.ep01.bestScore).toBe(94);
    expect(computeNextRecommendation(snap).targetLessonKey).toBe('ep02');

    // Add a weakness to Mistake Bank -> AI immediately prioritizes remedial drill!
    snap = upsertMistakeEntry(snap, {
      id: 'm3-vs-m3',
      category: 'interval',
      label: '大三度 vs 小三度色彩混淆',
      detail: '在第 14 课盲听中出现 2 次误判',
      targetLessonKey: 'ep14',
    });
    const rec = computeNextRecommendation(snap);
    expect(rec.headline).toContain('大三度 vs 小三度');
    expect(rec.targetLessonKey).toBe('ep14');

    // Resolve mistake -> resumes normal progression!
    snap = resolveMistakeEntry(snap, 'm3-vs-m3');
    expect(computeNextRecommendation(snap).targetLessonKey).toBe('ep02');

    // Log Follow-Along practice session
    snap = recordFollowAlongPractice(snap, {
      programId: 'violin-vivaldi-am',
      programTitle: '维瓦尔第《a 小调协奏曲》',
      instrument: 'violin',
      overallScore: 91,
      pitchScore: 94,
      rhythmScore: 88,
      avgAbsCents: 9,
    });
    expect(snap.practiceLogs).toHaveLength(1);
    expect(snap.bestSightRmsCents).toBe(9);
  });
});
