import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildBeatAudioUrl,
  formatMusicalSubtitle,
  formatPlaybackTime,
  getActiveCueIndex,
  type EpisodeAudioManifest,
} from '../narrationPlayer';

describe('Neural Studio Narration Player & Episode 01 Audio Assets', () => {
  it('tracks active sentence cue smoothly across boundaries without flicker', () => {
    const cues = [
      { start: 0.1, end: 2.9, text: '第一句。' },
      { start: 2.9, end: 7.8, text: '第二句。' },
      { start: 7.85, end: 13.1, text: '第三句。' },
    ];
    expect(getActiveCueIndex(cues, 0)).toBe(0);
    expect(getActiveCueIndex(cues, 1.5)).toBe(0);
    expect(getActiveCueIndex(cues, 2.86)).toBe(1);
    expect(getActiveCueIndex(cues, 8.2)).toBe(2);
    expect(getActiveCueIndex([], 1.0)).toBe(-1);
  });

  it('formats playback timestamps and conservatory musical subtitles cleanly', () => {
    expect(formatPlaybackTime(0)).toBe('0:00');
    expect(formatPlaybackTime(21.7)).toBe('0:21');
    expect(formatPlaybackTime(75)).toBe('1:15');
    expect(formatMusicalSubtitle('抓住的二百六十一点六赫兹，下加一线的中央多，也就是小字一组 C。')).toContain('261.6 Hz');
    expect(formatMusicalSubtitle('先听一遍标准中央多')).toContain('标准中央 Do (c1)');
    expect(buildBeatAudioUrl('xiaoxiao', 2)).toBe('/assets/audio/ep01/xiaoxiao/beat-2.mp3');
  });

  it('ships complete pre-rendered Azure Neural MP3s and valid manifests for ALL Grade 1 lessons (Unit 1–4: Ep01–Ep24 = 288 tracks)', () => {
    const publicDir = path.resolve(__dirname, '../../../public');
    const grade1Eps = Array.from({ length: 24 }, (_, idx) => `ep${String(idx + 1).padStart(2, '0')}`);
    for (const ep of grade1Eps) {
      const manifestPath = path.join(publicDir, `assets/audio/${ep}/manifest.json`);
      expect(fs.existsSync(manifestPath)).toBe(true);

      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as EpisodeAudioManifest;
      for (const voiceId of ['xiaoxiao', 'yunxi'] as const) {
        const voice = manifest.voices[voiceId];
        expect(voice).toBeDefined();
        expect(voice.tracks).toHaveLength(6);
        for (const track of voice.tracks) {
          expect(track.durationSec).toBeGreaterThan(6);
          expect(track.cues.length).toBeGreaterThanOrEqual(1);
          const mp3Path = path.join(publicDir, track.url.replace(/^\//, ''));
          expect(fs.existsSync(mp3Path)).toBe(true);
          expect(fs.statSync(mp3Path).size).toBeGreaterThan(25_000);
        }
      }
    }
    expect(buildBeatAudioUrl('yunxi', 3, 'ep06')).toBe('/assets/audio/ep06/yunxi/beat-3.mp3');
    expect(buildBeatAudioUrl('xiaoxiao', 5, 'ep12')).toBe('/assets/audio/ep12/xiaoxiao/beat-5.mp3');
    expect(buildBeatAudioUrl('xiaoxiao', 5, 'ep24')).toBe('/assets/audio/ep24/xiaoxiao/beat-5.mp3');
  });
});
