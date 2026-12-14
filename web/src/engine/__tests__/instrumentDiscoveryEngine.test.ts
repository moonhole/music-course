import { describe, expect, it } from 'vitest';
import {
  buildSelectedMajorProfile,
  computeInstrumentMatches,
  createInitialDiscoveryInput,
  getBlindBoxOrder,
  getDisplayMajorName,
  MAJOR_TRACKS,
} from '../instrumentDiscoveryEngine';
import {
  createEmptyProgressSnapshot,
  dismissOnboarding,
  isFirstTimeInstrumentOnboardingNeeded,
  recordLessonCompletion,
  saveSelectedMajor,
} from '../studentProgressStore';

describe('Interactive Instrument & Vocal Discovery Engine', () => {
  it('defines 6 complete acoustic/vocal tracks with deterministic blind-box shuffling', () => {
    expect(MAJOR_TRACKS).toHaveLength(6);
    const ids = MAJOR_TRACKS.map((t) => t.id);
    expect(ids).toEqual(['piano', 'violin', 'guitar', 'vocal', 'guzheng', 'flute']);

    const orderA = getBlindBoxOrder(2026);
    const orderB = getBlindBoxOrder(2026);
    expect(orderA).toEqual(orderB);
    expect(new Set(orderA).size).toBe(6);

    for (const track of MAJOR_TRACKS) {
      expect(track.signaturePhrase.length).toBeGreaterThanOrEqual(8);
      expect(track.bpm).toBeGreaterThanOrEqual(70);
      expect(track.conservatoryTip.length).toBeGreaterThan(10);
    }
  });

  it('ranks Vocal #1 with voice-change care notice for a G6–G9 student who loved vocal blind box & tested mic', () => {
    const input = {
      ...createInitialDiscoveryInput(),
      blindRatings: {
        vocal: 'love' as const,
        piano: 'like' as const,
        guitar: 'pass' as const,
      },
      handsOnCounts: { vocal: 5, piano: 2 },
      vocalMicTested: true,
      vocalComfortNote: 'G4 (sol)',
      stageRole: 'storyteller' as const,
      tactileStyle: 'breath_voice' as const,
      homeFit: 'voice_anywhere' as const,
      ageBand: 'g6_g9' as const,
    };

    const matches = computeInstrumentMatches(input);
    expect(matches[0].track.id).toBe('vocal');
    expect(matches[0].totalScore).toBeGreaterThanOrEqual(90);
    expect(matches[0].vocalCareNotice).toContain('变声');
    expect(matches[0].reasons.some((r) => r.includes('G4 (sol)'))).toBe(true);
  });

  it('ranks Violin #1 when student loves violin timbre, plays violin extensively, and prefers portable bowed strings', () => {
    const input = {
      ...createInitialDiscoveryInput(),
      blindRatings: {
        violin: 'love' as const,
        flute: 'like' as const,
        piano: 'pass' as const,
      },
      handsOnCounts: { violin: 9, flute: 2 },
      stageRole: 'soloist' as const,
      tactileStyle: 'continuous_bow' as const,
      homeFit: 'portable_ensemble' as const,
      ageBand: 'g3_g5' as const,
    };

    const matches = computeInstrumentMatches(input);
    expect(matches[0].track.id).toBe('violin');
    expect(matches[0].breakdown.timbreScore).toBe(98);
    expect(matches[0].breakdown.handsOnScore).toBeGreaterThanOrEqual(95);
  });

  it('persists selected major, custom extended instrument names, and first-time onboarding gate cleanly', () => {
    let snap = createEmptyProgressSnapshot();
    expect(isFirstTimeInstrumentOnboardingNeeded(snap)).toBe(true);

    // Dismissing onboarding suppresses auto-redirect for returning sessions
    const dismissed = dismissOnboarding(snap);
    expect(isFirstTimeInstrumentOnboardingNeeded(dismissed)).toBe(false);

    // Completing a lesson also suppresses first-time onboarding
    const withLesson = recordLessonCompletion(snap, {
      lessonKey: 'ep01',
      grade: 'G1',
      lessonNumber: 1,
      title: '看得见的声音',
      bestScore: 90,
      beatsCompleted: 6,
    });
    expect(isFirstTimeInstrumentOnboardingNeeded(withLesson)).toBe(false);

    // Confirming a major (including extended instrument like 大提琴) stores full profile & nickname
    const input = {
      ...createInitialDiscoveryInput(),
      blindRatings: { violin: 'love' as const },
      handsOnCounts: { violin: 4 },
      ageBand: 'g1_g2' as const,
    };
    const profile = buildSelectedMajorProfile('violin', input, '大提琴');
    expect(getDisplayMajorName(profile)).toBe('大提琴');

    snap = saveSelectedMajor(snap, profile, '小雅');
    expect(snap.studentName).toBe('小雅');
    expect(snap.selectedMajor?.trackId).toBe('violin');
    expect(snap.selectedMajor?.customInstrumentLabel).toBe('大提琴');
    expect(isFirstTimeInstrumentOnboardingNeeded(snap)).toBe(false);
  });
});
