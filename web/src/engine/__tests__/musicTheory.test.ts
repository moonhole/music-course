import { describe, expect, it } from 'vitest';
import {
  analyzeFourPartProgression,
  buildChordNotes,
  buildModeNotes,
  computeConsonanceIndex,
  midiToChinesePitchName,
  midiToFreq,
  type FourPartChord,
} from '../musicTheory';

describe('musicTheory engine', () => {
  it('computes accurate equal-temperament frequencies and Chinese Helmholtz names', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 4);
    expect(midiToFreq(60)).toBeCloseTo(261.6256, 3);
    expect(midiToChinesePitchName(60)).toBe('c1');
    expect(midiToChinesePitchName(69)).toBe('a1');
    expect(midiToChinesePitchName(59)).toBe('b');
    expect(midiToChinesePitchName(76)).toBe('e2');
    expect(midiToChinesePitchName(36)).toBe('C');
  });

  it('constructs exact triad and seventh chord inversions', () => {
    expect(buildChordNotes(60, 'maj_root')).toEqual([60, 64, 67]);
    expect(buildChordNotes(64, 'maj_6')).toEqual([64, 67, 72]); // E-G-C
    expect(buildChordNotes(67, 'maj_64')).toEqual([67, 72, 76]); // G-C-E
    expect(buildChordNotes(67, 'dom7_root')).toEqual([67, 71, 74, 77]); // G-B-D-F
    expect(buildChordNotes(71, 'dom7_65')).toEqual([71, 74, 77, 79]); // B-D-F-G
    expect(buildChordNotes(65, 'dom7_2')).toEqual([65, 67, 71, 74]); // F-G-B-D
  });

  it('constructs accurate Western & Chinese pentatonic/heptatonic modes', () => {
    // C Gong pentatonic: C D E G A C
    expect(buildModeNotes(60, 'pent_gong')).toEqual([60, 62, 64, 67, 69, 72]);
    // D Shang pentatonic: D E G A C D
    expect(buildModeNotes(62, 'pent_shang')).toEqual([62, 64, 67, 69, 72, 74]);
    // C Yayue heptatonic: C D E F# G A B C (+变徵#4, +变宫7)
    expect(buildModeNotes(60, 'hept_yayue')).toEqual([60, 62, 64, 66, 67, 69, 71, 72]);
    // C Yanyue heptatonic: C D E F G A Bb C (+清角4, +闰b7)
    expect(buildModeNotes(60, 'hept_yanyue')).toEqual([60, 62, 64, 65, 67, 69, 70, 72]);
    // A Harmonic Minor: A B C D E F G# A
    expect(buildModeNotes(57, 'harm_minor')).toEqual([57, 59, 60, 62, 64, 65, 68, 69]);
  });

  it('scores acoustic consonance higher for pure 5ths and major triads than tritones/dim7', () => {
    const p5 = computeConsonanceIndex([60, 67]);
    const maj = computeConsonanceIndex([60, 64, 67]);
    const tritone = computeConsonanceIndex([60, 66]);
    const minor2nd = computeConsonanceIndex([60, 61]);
    expect(p5).toBeGreaterThan(maj);
    expect(maj).toBeGreaterThan(tritone);
    expect(tritone).toBeGreaterThan(minor2nd);
  });

  it('detects parallel fifths and octaves accurately in four-part voice leading', () => {
    const faulty: FourPartChord[] = [
      { roman: 'IV', functionTag: 'S', voices: [53, 60, 65, 69] }, // F3 C4 F4 A4 (Bass-Tenor P5, Bass-Alto P8)
      { roman: 'V', functionTag: 'D', voices: [55, 62, 67, 71] },  // G3 D4 G4 B4 (parallel P5 & P8!)
    ];
    const issues = analyzeFourPartProgression(faulty);
    expect(issues.some((i) => i.type === 'parallel_fifths')).toBe(true);
    expect(issues.some((i) => i.type === 'parallel_octaves')).toBe(true);

    const clean: FourPartChord[] = [
      { roman: 'I', functionTag: 'T', voices: [48, 60, 64, 67] },
      { roman: 'ii6', functionTag: 'S', voices: [53, 57, 62, 65] },
      { roman: 'V7', functionTag: 'D', voices: [55, 59, 62, 65] },
      { roman: 'I', functionTag: 'T', voices: [48, 60, 60, 64] },
    ];
    const cleanIssues = analyzeFourPartProgression(clean);
    expect(cleanIssues).toHaveLength(0);
  });
});
