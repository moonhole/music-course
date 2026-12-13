import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import rawGrade1 from '../../../../data/grade1-lessons.json';
import rawGrade2 from '../../../../data/grade2-lessons.json';
import { LESSON_COURSES, STRUCTURED_LESSONS } from '../../data/grade1LessonScripts';
import type { EpisodeAudioKey } from '../narrationPlayer';

const ALL_G1_KEYS = Array.from({ length: 24 }, (_, i) => `ep${String(i + 1).padStart(2, '0')}`) as EpisodeAudioKey[];
const ALL_G2_KEYS = Array.from(
  { length: 24 },
  (_, i) => `g2-ep${String(i + 1).padStart(2, '0')}`,
) as EpisodeAudioKey[];
const ALL_48_KEYS: EpisodeAudioKey[] = [...ALL_G1_KEYS, ...ALL_G2_KEYS];

describe('Grade 1 & Grade 2 Full 48-Lesson Conservatory Curriculum Integrity', () => {
  it('registers all 48 lessons (G1 L01–L24 + G2 L01–L24) with 6 beats each and existing backdrop assets', () => {
    const publicDir = path.resolve(__dirname, '../../../public');
    expect(Object.keys(LESSON_COURSES)).toHaveLength(48);

    for (const key of ALL_48_KEYS) {
      const spec = LESSON_COURSES[key];
      expect(spec, `missing course spec for ${key}`).toBeDefined();
      expect(spec.key).toBe(key);
      expect(spec.beats).toHaveLength(6);
      expect(spec.title.trim().length).toBeGreaterThan(4);

      for (const beat of spec.beats) {
        expect(beat.actTitle.trim().length).toBeGreaterThan(2);
        expect(beat.narration.trim().length).toBeGreaterThan(8);
        const backdropPath = path.join(publicDir, beat.backdrop.replace(/^\//, ''));
        expect(fs.existsSync(backdropPath), `missing backdrop ${beat.backdrop} in ${key}`).toBe(true);
      }
    }
  });

  it('keeps grade1-lessons.json and grade2-lessons.json 100% playable (24 + 24 = 48 playable lessons)', () => {
    const g1Lessons = rawGrade1.units.flatMap((u) => u.lessons);
    const g2Lessons = rawGrade2.units.flatMap((u) => u.lessons);

    expect(rawGrade1.units).toHaveLength(4);
    expect(rawGrade2.units).toHaveLength(4);
    expect(g1Lessons).toHaveLength(24);
    expect(g2Lessons).toHaveLength(24);

    for (const l of [...g1Lessons, ...g2Lessons]) {
      expect(l.status, `${l.id} must be playable`).toBe('playable');
    }
  });

  it('verifies all 36 structured lessons (G1 Sem 2 + G2 Full Year) cover every conservatory bench with valid links', () => {
    const structuredKeys = Object.keys(STRUCTURED_LESSONS) as EpisodeAudioKey[];
    expect(structuredKeys).toHaveLength(36);

    const observedPayloadKinds = new Set<string>();
    for (const key of structuredKeys) {
      const spec = STRUCTURED_LESSONS[key]!;
      expect(spec.beats).toHaveLength(6);
      for (const beat of spec.beats) {
        observedPayloadKinds.add(beat.payload.kind);
        if (
          (beat.payload.kind === 'completion-seal' || beat.payload.kind === 'archival-whitepaper') &&
          beat.payload.nextLesson
        ) {
          expect(LESSON_COURSES[beat.payload.nextLesson]).toBeDefined();
        }
      }
    }

    // Confirm every specialized conservatory interactive bench is exercised in the live curriculum
    for (const requiredKind of [
      'audio-quiz',
      'grand-staff',
      'pentatonic-improv',
      'interval-ear',
      'flashcard',
      'rhythm-dictation',
      'sight-singing',
      'three-note-memory',
      'dynamics-envelope',
      'mini-composer',
      'triad-harmony',
      'score-anatomy',
      'keyboard-drill',
      'teacher-demo',
      'exam-briefing',
      'completion-seal',
      'archival-whitepaper',
    ]) {
      expect(observedPayloadKinds.has(requiredKind), `expected payload kind ${requiredKind}`).toBe(true);
    }
  });
});
