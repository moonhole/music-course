import { describe, expect, it } from 'vitest';
import {
  compileCustomTeacherProgram,
  evaluateGuitarFrame,
  evaluatePianoFrame,
  evaluateViolinFrame,
  getGuitarFretPressX,
  getGuitarFretWireX,
  getPianoKeyGeometry,
  getViolinStopX,
  GUITAR_FRET12_X,
  parseProgrammableScoreText,
  solveGuitarFingering,
  solvePianoFingering,
  solveViolinFingering,
  TEACHER_REPERTOIRE,
  VIOLIN_BRIDGE_X,
  VIOLIN_NUT_X,
} from '../teacherPlayerEngine';

describe('Programmable Digital Music Teacher Engine (Score-to-Motion IR & Kinematics)', () => {
  it('solves canonical C-major ascending & descending piano scale fingerings via Viterbi DP', () => {
    const asc = solvePianoFingering([60, 62, 64, 65, 67, 69, 71, 72], 'R');
    expect(asc.map((s) => s.finger)).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
    expect(asc[3].crossing).toBe('thumb-under');

    const desc = solvePianoFingering([72, 71, 69, 67, 65, 64, 62, 60], 'R');
    expect(desc.map((s) => s.finger)).toEqual([5, 4, 3, 2, 1, 3, 2, 1]);
    expect(desc[5].crossing).toBe('finger-over');

    // Ode to Joy 5-finger position: E-E-F-G-G-F-E-D-C -> exact textbook 3-3-4-5-5-4-3-2-1!
    const ode = solvePianoFingering([64, 64, 65, 67, 67, 65, 64, 62, 60], 'R');
    expect(ode.map((s) => s.finger)).toEqual([3, 3, 4, 5, 5, 4, 3, 2, 1]);
  });

  it('locks piano fingertips to exact millimeter MIDI key coordinates during thumb-under passage', () => {
    const scaleProg = TEACHER_REPERTOIRE.find((p) => p.id === 'piano-c-major-scale');
    expect(scaleProg).toBeDefined();

    // At beat 3.2, Right hand Finger 1 executes thumb-under onto F4 (MIDI 65)
    const frame = evaluatePianoFrame(scaleProg!, 3.2, 'both');
    const thumb = frame.rightHand.fingers.find((f) => f.finger === 1);
    const f4Geom = getPianoKeyGeometry(65);
    expect(thumb).toBeDefined();
    expect(thumb!.activeMidi).toBe(65);
    expect(thumb!.crossing).toBe('thumb-under');
    expect(Math.abs(thumb!.tipX - f4Geom.centerX)).toBeLessThan(0.01);
    expect(frame.pressedMidis.get(65)?.finger).toBe(1);
    expect(frame.pressedMidis.get(48)?.hand).toBe('L');
  });

  it('models logarithmic 12-TET guitar fretwires, barre chord posture, and live string vibration', () => {
    expect(Math.abs(getGuitarFretWireX(12) - GUITAR_FRET12_X)).toBeLessThan(0.01);
    // Fret 1 bay must be physically wider than Fret 12 bay
    const w1 = getGuitarFretWireX(1) - getGuitarFretWireX(0);
    const w12 = getGuitarFretWireX(12) - getGuitarFretWireX(11);
    expect(w1).toBeGreaterThan(w12 * 1.7);

    // At beat 8.15 in guitar-pima-cadence, F Major barre chord (Fret 1) is active with bass string 6 plucked by thumb 'p'
    const guitarProg = TEACHER_REPERTOIRE.find((p) => p.id === 'guitar-pima-cadence')!;
    const gFrame = evaluateGuitarFrame(guitarProg, 8.15, 'both');
    expect(gFrame.barreFret).toBe(1);
    expect(gFrame.stringVibrations[6]).toBeGreaterThan(0.5);
    expect(gFrame.pickActions.some((a) => a.rightFinger === 'p' && a.string === 6)).toBe(true);
    const pressX1 = getGuitarFretPressX(1);
    expect(pressX1).toBeGreaterThan(getGuitarFretWireX(0));
    expect(pressX1).toBeLessThan(getGuitarFretWireX(1));
  });

  it('compiles user-written notation into executable Piano & Guitar TeacherScorePrograms', () => {
    const parsed = parseProgrammableScoreText('c1 d1 e1 f1 g1:2 C5');
    expect(parsed.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67, 72]);
    expect(parsed[4].beats).toBe(2);

    const pianoProg = compileCustomTeacherProgram('c1 d1 e1 f1 g1 a1 b1 c2', 'piano', 88);
    expect(pianoProg.pianoEvents?.map((e) => e.finger)).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
    expect(pianoProg.totalBeats).toBe(8);

    const guitarSolved = solveGuitarFingering([40, 47, 52, 55, 59, 64]);
    expect(guitarSolved).toHaveLength(6);
    expect(guitarSolved[0].string).toBe(6);
    expect(guitarSolved[0].fret).toBe(0);
    expect(guitarSolved[0].rightFinger).toBe('p');
    expect(guitarSolved[5].string).toBe(1);
    expect(guitarSolved[5].rightFinger).toBe('a');
  });

  it('models Mersenne fretless violin fingerboard, Viterbi 4-string position shifts, and Π/V bowing kinematics', () => {
    // Octave (12 semitones) must land at exact midpoint between nut and bridge!
    const midX = (VIOLIN_NUT_X + VIOLIN_BRIDGE_X) / 2;
    expect(Math.abs(getViolinStopX(12) - midX)).toBeLessThan(0.01);
    // Low semitone spacing must be wider than high octave spacing
    const stepLow = getViolinStopX(2) - getViolinStopX(0);
    const stepHigh = getViolinStopX(14) - getViolinStopX(12);
    expect(stepLow).toBeGreaterThan(stepHigh * 1.8);

    // Climbing from G3 (55) across all 4 strings up to C6 (84) must auto-shift upward cleanly
    const scaleMidis = [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74, 76, 78, 79, 81, 83, 84];
    const solved = solveViolinFingering(
      scaleMidis.map((midi, i) => ({ midi, startBeat: i, durationBeats: 0.9 })),
    );
    expect(solved).toHaveLength(scaleMidis.length);
    expect(solved[0].string).toBe(4); // Open G3 string
    expect(solved[0].leftFinger).toBe(0);
    expect(solved[0].bowDirection).toBe('down');
    expect(solved[1].bowDirection).toBe('up');
    expect(solved[solved.length - 1].position).toBeGreaterThanOrEqual(3);

    // Evaluate curated Vivaldi Op.3 No.6 at beat 9.6 (I -> III shift on E string A5, up-bow)
    const vivaldi = TEACHER_REPERTOIRE.find((p) => p.id === 'violin-vivaldi-am')!;
    expect(vivaldi).toBeDefined();
    const shiftFrame = evaluateViolinFrame(vivaldi, 9.6, 'both');
    expect(shiftFrame.activePosition).toBe(3);
    expect(shiftFrame.activeString).toBe(1);
    expect(shiftFrame.activeFinger).toBe(1);
    expect(shiftFrame.isShifting).toBe(true);
    expect(shiftFrame.bowDirection).toBe('up');
    expect(shiftFrame.bowActive).toBe(true);

    // Custom Violin text compilation
    const customVln = compileCustomTeacherProgram('G3 A3 B3 C4 D4 E4 F#4 G4', 'violin', 80);
    expect(customVln.instrument).toBe('violin');
    expect(customVln.violinEvents).toHaveLength(8);
  });
});
