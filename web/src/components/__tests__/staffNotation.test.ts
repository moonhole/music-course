import { describe, expect, it } from 'vitest';
import { getKeySignatureSteps } from '../StaffNotation';

describe('StaffNotation Bass & Treble Key Signature Engraving', () => {
  it('places treble-clef sharps and flats on standard Urtext lines/spaces', () => {
    // Treble: F#5(8), C#5(5), G#5(9), D#5(6), A#4(3)
    expect(getKeySignatureSteps(2, 'treble')).toEqual([8, 5]);
    // Treble: Bb4(4), Eb5(7), Ab4(3), Db5(6)
    expect(getKeySignatureSteps(-2, 'treble')).toEqual([4, 7]);
    expect(getKeySignatureSteps(0, 'treble')).toEqual([]);
  });

  it('offsets bass-clef sharps and flats down by 2 diatonic steps (F#3/C#3 and Bb2/Eb3)', () => {
    // Bass: F#3 = 4th line (step 6), C#3 = 2nd space (step 3)
    expect(getKeySignatureSteps(2, 'bass')).toEqual([6, 3]);
    expect(getKeySignatureSteps(1, 'bass')).toEqual([6]);
    // Bass: Bb2 = 2nd line (step 2), Eb3 = 3rd space (step 5)
    expect(getKeySignatureSteps(-2, 'bass')).toEqual([2, 5]);
    expect(getKeySignatureSteps(-4, 'bass')).toEqual([2, 5, 1, 4]);
  });
});
