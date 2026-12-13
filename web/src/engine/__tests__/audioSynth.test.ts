import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { findNearestSampleAnchor, type SampleManifest } from '../audioSynth';

describe('Conservatory Real Multi-Sample Acoustic Engine (Yamaha C5, Classical Guitar & Solo Violin)', () => {
  const publicDir = path.resolve(__dirname, '../../../public');
  const manifestPath = path.join(publicDir, 'assets/samples/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as SampleManifest;

  it('ships complete local MP3 multi-samples for Piano, Classical Guitar & Solo Violin', () => {
    expect(manifest.instruments.piano.anchors.length).toBeGreaterThanOrEqual(20);
    expect(manifest.instruments['guitar-nylon'].anchors.length).toBeGreaterThanOrEqual(20);
    expect(manifest.instruments.violin.anchors.length).toBeGreaterThanOrEqual(15);

    for (const instId of ['piano', 'guitar-nylon', 'violin'] as const) {
      for (const anchor of manifest.instruments[instId].anchors) {
        const filePath = path.join(publicDir, anchor.url.replace(/^\//, ''));
        expect(fs.existsSync(filePath)).toBe(true);
        expect(fs.statSync(filePath).size).toBeGreaterThan(4000);
      }
    }
  });

  it('keeps tight pitch-shift across full piano (C2..C7), guitar (E2..E5), and violin (G3..C7) ranges', () => {
    const pianoAnchors = manifest.instruments.piano.anchors;
    for (let midi = 36; midi <= 96; midi += 1) {
      const m = findNearestSampleAnchor(midi, pianoAnchors);
      expect(m).not.toBeNull();
      expect(Math.abs(m!.semitoneShift)).toBeLessThanOrEqual(1.5);
    }

    const guitarAnchors = manifest.instruments['guitar-nylon'].anchors;
    for (let midi = 40; midi <= 76; midi += 1) {
      const m = findNearestSampleAnchor(midi, guitarAnchors);
      expect(m).not.toBeNull();
      expect(Math.abs(m!.semitoneShift)).toBeLessThanOrEqual(1.5);
    }

    const violinAnchors = manifest.instruments.violin.anchors;
    for (let midi = 55; midi <= 96; midi += 1) {
      const m = findNearestSampleAnchor(midi, violinAnchors);
      expect(m).not.toBeNull();
      expect(Math.abs(m!.semitoneShift)).toBeLessThanOrEqual(2.0);
    }
  });

  it('computes exact playbackRate for integer semitones and fractional microtonal Hz', () => {
    const anchors = [{ midi: 60 }, { midi: 63 }];
    const exact = findNearestSampleAnchor(60, anchors)!;
    expect(exact.playbackRate).toBeCloseTo(1.0, 6);

    const upOneSemi = findNearestSampleAnchor(61, anchors)!;
    expect(upOneSemi.anchor.midi).toBe(60);
    expect(upOneSemi.playbackRate).toBeCloseTo(Math.pow(2, 1 / 12), 6);

    // +15 cents microtonal shift above C4
    const micro = findNearestSampleAnchor(60.15, anchors)!;
    expect(micro.playbackRate).toBeCloseTo(Math.pow(2, 15 / 1200), 6);
  });
});
