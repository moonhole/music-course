import { midiToNoteName } from './musicTheory';

export type InstrumentMode = 'piano' | 'guitar' | 'violin';
export type PianoHand = 'L' | 'R';
export type PianoFinger = 1 | 2 | 3 | 4 | 5;
export type GuitarLeftFinger = 0 | 1 | 2 | 3 | 4; // 0 = open string
export type GuitarRightFinger = 'p' | 'i' | 'm' | 'a';
export type ViolinString = 1 | 2 | 3 | 4; // 1 = E5 (76), 2 = A4 (69), 3 = D4 (62), 4 = G3 (55)
export type ViolinLeftFinger = 0 | 1 | 2 | 3 | 4; // 0 = open string (空弦)
export type ViolinPosition = 1 | 2 | 3 | 4 | 5;
export type ViolinBowDirection = 'down' | 'up';
export type ViolinArticulation = 'detache' | 'legato' | 'staccato' | 'spiccato';

export interface PianoNoteEvent {
  id: string;
  startBeat: number;
  durationBeats: number;
  midi: number;
  hand: PianoHand;
  finger: PianoFinger;
  velocity?: number;
  crossing?: 'thumb-under' | 'finger-over';
  tip?: string;
}

export interface GuitarNoteEvent {
  id: string;
  startBeat: number;
  durationBeats: number;
  midi: number;
  string: 1 | 2 | 3 | 4 | 5 | 6; // 1 = high E4, 6 = low E2
  fret: number; // 0..12
  leftFinger: GuitarLeftFinger;
  rightFinger: GuitarRightFinger;
  barreFret?: number;
  chordName?: string;
  velocity?: number;
  tip?: string;
}

export interface ViolinNoteEvent {
  id: string;
  startBeat: number;
  durationBeats: number;
  midi: number;
  string: ViolinString;
  semitoneOffset: number; // 0..24 semitones above open string
  position: ViolinPosition;
  leftFinger: ViolinLeftFinger;
  bowDirection: ViolinBowDirection;
  articulation?: ViolinArticulation;
  slurGroup?: string;
  shift?: 'up' | 'down';
  velocity?: number;
  tip?: string;
}

export interface TeacherScoreProgram {
  id: string;
  title: string;
  subtitle: string;
  instrument: InstrumentMode;
  gradeTag: string;
  bpm: number;
  timeSignature: [number, number];
  totalBeats: number;
  teacherIntro: string;
  pedagogyFocus: string;
  pianoEvents?: PianoNoteEvent[];
  guitarEvents?: GuitarNoteEvent[];
  violinEvents?: ViolinNoteEvent[];
  importMeta?: {
    sourceFormat: 'midi' | 'musicxml';
    fileName: string;
    trackCount: number;
    noteCount: number;
  };
}

// ============================================================================
// 1. PIANO KEYBOARD GEOMETRY (C3 = MIDI 48 .. C6 = MIDI 84 -> 3 Full Octaves)
// ============================================================================

export const PIANO_MIN_MIDI = 48; // C3
export const PIANO_MAX_MIDI = 84; // C6
export const PIANO_WHITE_KEY_W = 42;
export const PIANO_WHITE_KEY_H = 196;
export const PIANO_BLACK_KEY_W = 25;
export const PIANO_BLACK_KEY_H = 118;
export const PIANO_MARGIN_X = 18;
export const PIANO_KEYBED_TOP = 38;

const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);
const PC_TO_WHITE_OFFSET: Record<number, number> = {
  0: 0,
  2: 1,
  4: 2,
  5: 3,
  7: 4,
  9: 5,
  11: 6,
};
// Authentic concert grand black-key center offsets relative to the start of its octave
const BLACK_PC_CENTER_UNITS: Record<number, number> = {
  1: 0.88,  // C# slightly left of C|D boundary
  3: 2.12,  // D# slightly right of D|E boundary
  6: 3.86,  // F# slightly left of F|G boundary
  8: 5.0,   // G# centered on G|A boundary
  10: 6.14, // A# slightly right of A|B boundary
};

export interface PianoKeyGeometry {
  midi: number;
  isBlack: boolean;
  x: number;       // left edge of key
  centerX: number; // strike center X
  strikeY: number; // exact vertical contact point for fingertips
  width: number;
  height: number;
  label: string;
}

export function isBlackKeyMidi(midi: number): boolean {
  return !WHITE_PCS.has(((midi % 12) + 12) % 12);
}

export function getPianoKeyGeometry(midi: number): PianoKeyGeometry {
  const clamped = Math.max(PIANO_MIN_MIDI, Math.min(PIANO_MAX_MIDI, Math.round(midi)));
  const pc = ((clamped % 12) + 12) % 12;
  const octave = Math.floor(clamped / 12) - 1;
  const octaveBaseWhiteIdx = (octave - 3) * 7; // C3 is white index 0

  if (WHITE_PCS.has(pc)) {
    const whiteIdx = octaveBaseWhiteIdx + PC_TO_WHITE_OFFSET[pc];
    const x = PIANO_MARGIN_X + whiteIdx * PIANO_WHITE_KEY_W;
    return {
      midi: clamped,
      isBlack: false,
      x,
      centerX: x + PIANO_WHITE_KEY_W / 2,
      strikeY: PIANO_KEYBED_TOP + PIANO_WHITE_KEY_H - 36,
      width: PIANO_WHITE_KEY_W,
      height: PIANO_WHITE_KEY_H,
      label: midiToNoteName(clamped),
    };
  }

  const centerUnits = octaveBaseWhiteIdx + BLACK_PC_CENTER_UNITS[pc];
  const centerX = PIANO_MARGIN_X + centerUnits * PIANO_WHITE_KEY_W;
  return {
    midi: clamped,
    isBlack: true,
    x: centerX - PIANO_BLACK_KEY_W / 2,
    centerX,
    strikeY: PIANO_KEYBED_TOP + PIANO_BLACK_KEY_H - 28,
    width: PIANO_BLACK_KEY_W,
    height: PIANO_BLACK_KEY_H,
    label: midiToNoteName(clamped),
  };
}

export const ALL_PIANO_KEYS: PianoKeyGeometry[] = Array.from(
  { length: PIANO_MAX_MIDI - PIANO_MIN_MIDI + 1 },
  (_, i) => getPianoKeyGeometry(PIANO_MIN_MIDI + i),
);

export const PIANO_STAGE_WIDTH = PIANO_MARGIN_X * 2 + 22 * PIANO_WHITE_KEY_W; // 960

// ============================================================================
// 2. DYNAMIC PROGRAMMING (VITERBI) AUTOMATIC PIANO FINGERING SOLVER
// ============================================================================

const FINGERS: PianoFinger[] = [1, 2, 3, 4, 5];

function fingerSpanTransitionCost(
  prevMidi: number,
  prevFinger: PianoFinger,
  currMidi: number,
  currFinger: PianoFinger,
  hand: PianoHand,
): number {
  const rawDm = currMidi - prevMidi;
  // Mirror for left hand so positive dm always means moving from thumb toward pinky
  const dm = hand === 'R' ? rawDm : -rawDm;
  const df = currFinger - prevFinger;

  let cost = 0;

  // Classic conservatory rule: avoid thumb on black key unless strongly forced
  if (currFinger === 1 && isBlackKeyMidi(currMidi)) cost += 3.8;
  if (currFinger === 5 && isBlackKeyMidi(currMidi)) cost += 1.1;

  if (dm === 0) {
    return cost + (df === 0 ? 0.25 : 0.65);
  }

  if (dm > 0) {
    // Moving toward pinky direction
    if (df > 0) {
      const idealSemitones = df * 1.85;
      cost += Math.abs(dm - idealSemitones) * 0.9;
      // Penalize excessive stretch between adjacent weak fingers (3-4, 4-5)
      if (prevFinger >= 3 && dm > df * 2.5 + 1) cost += 2.6;
      if (dm > df * 3.5 + 2) cost += 5.5;
    } else if (currFinger === 1 && (prevFinger === 3 || prevFinger === 4) && dm >= 1 && dm <= 3) {
      // Natural thumb-under passage (e.g. C-D-E-F -> 1-2-3-1!)
      cost += prevFinger === 3 ? 1.15 : 1.85;
    } else {
      // Unnatural crossing
      cost += 12 + Math.abs(dm) * 1.5;
    }
  } else {
    // Moving toward thumb direction (dm < 0)
    const absDm = Math.abs(dm);
    if (df < 0) {
      const absDf = Math.abs(df);
      const idealSemitones = absDf * 1.85;
      cost += Math.abs(absDm - idealSemitones) * 0.9;
      if (currFinger >= 3 && absDm > absDf * 2.5 + 1) cost += 2.6;
    } else if (prevFinger === 1 && (currFinger === 3 || currFinger === 4) && absDm >= 1 && absDm <= 3) {
      // Natural finger-over passage (descending scale 5-4-3-2-1-3-2-1!)
      cost += currFinger === 3 ? 1.15 : 1.85;
    } else {
      cost += 12 + absDm * 1.5;
    }
  }

  return cost;
}

/**
 * Computes optimal conservatory piano fingering (1..5) for any monophonic MIDI line
 * via Viterbi dynamic programming, naturally discovering thumb-under (3->1) and
 * finger-over (1->3) scale crossings.
 */
export function solvePianoFingering(
  midiList: number[],
  hand: PianoHand = 'R',
): Array<{ finger: PianoFinger; crossing?: 'thumb-under' | 'finger-over' }> {
  const n = midiList.length;
  if (n === 0) return [];
  if (n === 1) return [{ finger: hand === 'R' ? 1 : 5 }];

  const dp: number[][] = Array.from({ length: n }, () => Array(5).fill(Infinity));
  const back: number[][] = Array.from({ length: n }, () => Array(5).fill(0));

  // Initial finger preference:
  // If the phrase fits in a comfortable 5-finger hand span (<= 8 semitones), bias the opening finger
  // proportionally to its position within [minMidi..maxMidi] (so Ode to Joy E-E-F-G-G-F-E-D-C starts on 3!).
  // Otherwise bias toward thumb (1) on rising starts and pinky (5) on falling starts.
  const windowSlice = midiList.slice(0, Math.min(n, 10));
  const minW = Math.min(...windowSlice);
  const maxW = Math.max(...windowSlice);
  const spanW = maxW - minW;
  const firstDelta = midiList.find((m) => m !== midiList[0]);
  const initialDir = firstDelta !== undefined ? firstDelta - midiList[0] : 0;
  const risingForHand = hand === 'R' ? initialDir >= 0 : initialDir <= 0;

  for (let fi = 0; fi < 5; fi += 1) {
    const finger = FINGERS[fi];
    let initCost: number;
    if (spanW > 0 && spanW <= 8) {
      const idealFinger =
        hand === 'R'
          ? 1 + ((midiList[0] - minW) / Math.max(1, spanW)) * 4
          : 5 - ((midiList[0] - minW) / Math.max(1, spanW)) * 4;
      initCost = Math.abs(finger - idealFinger) * 0.45;
    } else {
      initCost = risingForHand ? (finger - 1) * 0.45 : (5 - finger) * 0.45;
    }
    if (finger === 1 && isBlackKeyMidi(midiList[0])) initCost += 3.5;
    dp[0][fi] = initCost;
  }

  for (let i = 1; i < n; i += 1) {
    for (let currFi = 0; currFi < 5; currFi += 1) {
      const currFinger = FINGERS[currFi];
      let bestCost = Infinity;
      let bestPrev = 0;
      for (let prevFi = 0; prevFi < 5; prevFi += 1) {
        const prevFinger = FINGERS[prevFi];
        const c =
          dp[i - 1][prevFi] +
          fingerSpanTransitionCost(midiList[i - 1], prevFinger, midiList[i], currFinger, hand);
        if (c < bestCost) {
          bestCost = c;
          bestPrev = prevFi;
        }
      }
      dp[i][currFi] = bestCost;
      back[i][currFi] = bestPrev;
    }
  }

  // Pick optimal terminal state
  let bestLastFi = 0;
  for (let fi = 1; fi < 5; fi += 1) {
    if (dp[n - 1][fi] < dp[n - 1][bestLastFi]) {
      bestLastFi = fi;
    }
  }

  const fingerIndices = new Array<number>(n);
  fingerIndices[n - 1] = bestLastFi;
  for (let i = n - 2; i >= 0; i -= 1) {
    fingerIndices[i] = back[i + 1][fingerIndices[i + 1]];
  }

  return fingerIndices.map((fi, idx) => {
    const finger = FINGERS[fi];
    let crossing: 'thumb-under' | 'finger-over' | undefined;
    if (idx > 0) {
      const prevFinger = FINGERS[fingerIndices[idx - 1]];
      const dm = hand === 'R' ? midiList[idx] - midiList[idx - 1] : midiList[idx - 1] - midiList[idx];
      if (dm > 0 && finger === 1 && prevFinger >= 3) crossing = 'thumb-under';
      if (dm < 0 && prevFinger === 1 && finger >= 3) crossing = 'finger-over';
    }
    return { finger, crossing };
  });
}

// ============================================================================
// 3. PIANO 10-FINGER ARTICULATED HAND KINEMATICS EVALUATOR
// ============================================================================

export interface FingerJointChain {
  finger: PianoFinger;
  mcpX: number;
  mcpY: number;
  pipX: number;
  pipY: number;
  tipX: number;
  tipY: number;
  pressAmount: number; // 0 = resting, 1 = fully depressed
  liftAmount: number;  // 0..1 anticipatory pre-strike raise
  activeMidi: number | null;
  crossing?: 'thumb-under' | 'finger-over';
}

export interface PianoHandPose {
  hand: PianoHand;
  visible: boolean;
  wristX: number;
  wristY: number;
  palmCenterX: number;
  palmCenterY: number;
  wristTiltDeg: number;
  isCrossing: boolean;
  fingers: FingerJointChain[];
}

export interface PianoFrameState {
  activeEvents: PianoNoteEvent[];
  pressedMidis: Map<number, { hand: PianoHand; finger: PianoFinger; pressAmount: number }>;
  leftHand: PianoHandPose;
  rightHand: PianoHandPose;
  activeTip: string | null;
  beatPulse: number;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// Natural horizontal offset of each finger relative to palm center (in px)
const RIGHT_FINGER_OFFSETS: Record<PianoFinger, { dx: number; len: number; mcpDy: number }> = {
  1: { dx: -56, len: 52, mcpDy: -8 },
  2: { dx: -26, len: 74, mcpDy: -34 },
  3: { dx: 0, len: 80, mcpDy: -38 },
  4: { dx: 26, len: 74, mcpDy: -34 },
  5: { dx: 52, len: 60, mcpDy: -26 },
};

function computeSingleHandPose(
  hand: PianoHand,
  events: PianoNoteEvent[],
  beat: number,
  defaultAnchorMidi: number,
): PianoHandPose {
  const handEvents = events.filter((e) => e.hand === hand).sort((a, b) => a.startBeat - b.startBeat);
  if (handEvents.length === 0) {
    const defaultGeom = getPianoKeyGeometry(defaultAnchorMidi);
    const palmX = defaultGeom.centerX;
    const palmY = 278;
    return {
      hand,
      visible: false,
      wristX: palmX,
      wristY: 342,
      palmCenterX: palmX,
      palmCenterY: palmY,
      wristTiltDeg: 0,
      isCrossing: false,
      fingers: FINGERS.map((finger) => {
        const spec = RIGHT_FINGER_OFFSETS[finger];
        const dx = hand === 'R' ? spec.dx : -spec.dx;
        const mcpX = palmX + dx * 0.78;
        const mcpY = palmY + spec.mcpDy;
        const tipX = palmX + dx;
        const tipY = mcpY - spec.len * 0.72;
        return {
          finger,
          mcpX,
          mcpY,
          pipX: (mcpX + tipX) / 2,
          pipY: (mcpY + tipY) / 2 - 8,
          tipX,
          tipY,
          pressAmount: 0,
          liftAmount: 0,
          activeMidi: null,
        };
      }),
    };
  }

  // Group simultaneous events (chords) by startBeat
  const activeNow = handEvents.filter((e) => beat >= e.startBeat && beat < e.startBeat + e.durationBeats);
  const upcoming = handEvents.find((e) => e.startBeat > beat);
  const previous = [...handEvents].reverse().find((e) => e.startBeat <= beat);

  const idealPalmXForEvent = (ev: PianoNoteEvent): number => {
    const geom = getPianoKeyGeometry(ev.midi);
    const spec = RIGHT_FINGER_OFFSETS[ev.finger];
    const fingerOffset = hand === 'R' ? spec.dx : -spec.dx;
    return geom.centerX - fingerOffset;
  };

  let palmX: number;
  let palmY = 276;
  let wristTiltDeg = 0;
  let isCrossing = false;

  if (activeNow.length > 0) {
    palmX = activeNow.reduce((acc, ev) => acc + idealPalmXForEvent(ev), 0) / activeNow.length;
    const anyBlack = activeNow.some((ev) => isBlackKeyMidi(ev.midi));
    palmY = anyBlack ? 248 : 276;
    const crossingEv = activeNow.find((ev) => ev.crossing);
    if (crossingEv) {
      isCrossing = true;
      wristTiltDeg =
        crossingEv.crossing === 'thumb-under'
          ? hand === 'R'
            ? 9
            : -9
          : hand === 'R'
            ? -8
            : 8;
    }
    // Look ahead slightly in the final 0.28 beats before next event for smooth hand glide
    if (upcoming && upcoming.startBeat - beat < 0.28) {
      const nextPalmX = idealPalmXForEvent(upcoming);
      const t = smoothstep(1 - (upcoming.startBeat - beat) / 0.28) * 0.35;
      palmX = palmX + (nextPalmX - palmX) * t;
    }
  } else if (previous && upcoming) {
    const prevX = idealPalmXForEvent(previous);
    const nextX = idealPalmXForEvent(upcoming);
    const gap = Math.max(0.01, upcoming.startBeat - (previous.startBeat + previous.durationBeats));
    const progress = (beat - (previous.startBeat + previous.durationBeats)) / gap;
    palmX = prevX + (nextX - prevX) * smoothstep(progress);
    const nextBlack = isBlackKeyMidi(upcoming.midi);
    palmY = nextBlack ? 254 : 276;
  } else {
    const ref = upcoming ?? previous ?? handEvents[0];
    palmX = idealPalmXForEvent(ref);
    palmY = isBlackKeyMidi(ref.midi) ? 252 : 276;
  }

  // Clamp hand comfortably within keyboard bounds
  palmX = Math.max(76, Math.min(PIANO_STAGE_WIDTH - 76, palmX));

  const wristX = palmX + (hand === 'R' ? 8 : -8);
  const wristY = palmY + 62;

  const fingers: FingerJointChain[] = FINGERS.map((finger) => {
    const spec = RIGHT_FINGER_OFFSETS[finger];
    const dx = hand === 'R' ? spec.dx : -spec.dx;
    const mcpX = palmX + dx * 0.78;
    const mcpY = palmY + spec.mcpDy;

    const activeForFinger = activeNow.find((e) => e.finger === finger);
    const upcomingForFinger = handEvents.find(
      (e) => e.finger === finger && e.startBeat > beat && e.startBeat - beat <= 0.32,
    );

    if (activeForFinger) {
      const geom = getPianoKeyGeometry(activeForFinger.midi);
      const elapsed = beat - activeForFinger.startBeat;
      const remaining = activeForFinger.startBeat + activeForFinger.durationBeats - beat;
      const attack = smoothstep(elapsed / 0.06);
      const release = remaining < 0.08 ? smoothstep(remaining / 0.08) : 1;
      const pressAmount = Math.max(0.15, Math.min(1, attack * release));

      const tipX = geom.centerX;
      const tipY = geom.strikeY + pressAmount * 5;
      // Arched PIP middle joint ("握鸡蛋" conservatory bridge posture)
      const pipX = mcpX * 0.48 + tipX * 0.52;
      const pipY = mcpY * 0.46 + tipY * 0.54 - (12 - pressAmount * 5);

      return {
        finger,
        mcpX,
        mcpY,
        pipX,
        pipY,
        tipX,
        tipY,
        pressAmount,
        liftAmount: 0,
        activeMidi: activeForFinger.midi,
        crossing: activeForFinger.crossing,
      };
    }

    if (upcomingForFinger) {
      // Smooth anticipatory hover + gentle finger lift right before striking
      const geom = getPianoKeyGeometry(upcomingForFinger.midi);
      const prepT = smoothstep(1 - (upcomingForFinger.startBeat - beat) / 0.32);
      const restTipX = palmX + dx;
      const restTipY = mcpY - spec.len * 0.68;
      const tipX = restTipX + (geom.centerX - restTipX) * prepT;
      const liftAmount = Math.sin(prepT * Math.PI) * 0.85;
      const tipY = restTipY + (geom.strikeY - 12 - restTipY) * prepT - liftAmount * 6;
      const pipX = mcpX * 0.48 + tipX * 0.52;
      const pipY = mcpY * 0.48 + tipY * 0.52 - 14 - liftAmount * 4;
      return {
        finger,
        mcpX,
        mcpY,
        pipX,
        pipY,
        tipX,
        tipY,
        pressAmount: 0,
        liftAmount,
        activeMidi: null,
      };
    }

    // Natural relaxed conservatory arch hovering over nearby keys
    const tipX = palmX + dx;
    const tipY = mcpY - spec.len * 0.68;
    return {
      finger,
      mcpX,
      mcpY,
      pipX: mcpX * 0.5 + tipX * 0.5,
      pipY: mcpY * 0.5 + tipY * 0.5 - 11,
      tipX,
      tipY,
      pressAmount: 0,
      liftAmount: 0,
      activeMidi: null,
    };
  });

  return {
    hand,
    visible: true,
    wristX,
    wristY,
    palmCenterX: palmX,
    palmCenterY: palmY,
    wristTiltDeg,
    isCrossing,
    fingers,
  };
}

export function evaluatePianoFrame(
  program: TeacherScoreProgram,
  beat: number,
  handFilter: 'both' | 'R' | 'L' = 'both',
): PianoFrameState {
  const allEvents = program.pianoEvents ?? [];
  const filtered =
    handFilter === 'both' ? allEvents : allEvents.filter((ev) => ev.hand === handFilter);

  const activeEvents = filtered.filter(
    (e) => beat >= e.startBeat && beat < e.startBeat + e.durationBeats,
  );
  const pressedMidis = new Map<number, { hand: PianoHand; finger: PianoFinger; pressAmount: number }>();

  for (const ev of activeEvents) {
    const elapsed = beat - ev.startBeat;
    const remaining = ev.startBeat + ev.durationBeats - beat;
    const press = Math.max(0.2, Math.min(1, smoothstep(elapsed / 0.06) * (remaining < 0.08 ? smoothstep(remaining / 0.08) : 1)));
    pressedMidis.set(ev.midi, { hand: ev.hand, finger: ev.finger, pressAmount: press });
  }

  const leftHand = computeSingleHandPose(
    'L',
    handFilter === 'R' ? [] : allEvents,
    beat,
    55,
  );
  const rightHand = computeSingleHandPose(
    'R',
    handFilter === 'L' ? [] : allEvents,
    beat,
    64,
  );

  const tipped = activeEvents.find((e) => e.tip) ??
    [...filtered].reverse().find((e) => e.startBeat <= beat && e.tip);

  const beatFrac = ((beat % 1) + 1) % 1;
  const beatPulse = Math.exp(-beatFrac * 5.2);

  return {
    activeEvents,
    pressedMidis,
    leftHand,
    rightHand,
    activeTip: tipped?.tip ?? null,
    beatPulse,
  };
}

// ============================================================================
// 4. CLASSICAL / ACOUSTIC GUITAR GEOMETRY & KINEMATICS ENGINE
// ============================================================================

// Standard guitar tuning (string 1 = High E4, string 6 = Low E2)
export const GUITAR_OPEN_MIDI: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
  1: 64, // e4
  2: 59, // b3
  3: 55, // g3
  4: 50, // d3
  5: 45, // A2
  6: 40, // E2
};

export const GUITAR_NUT_X = 76;
export const GUITAR_FRET12_X = 636;
export const GUITAR_SOUNDHOLE_X = 790;
export const GUITAR_BRIDGE_X = 918;

/**
 * Physical 12-TET logarithmic fret wire X coordinate (1 - 2^(-f/12)).
 */
export function getGuitarFretWireX(fret: number): number {
  if (fret <= 0) return GUITAR_NUT_X;
  const scaleLen = (GUITAR_FRET12_X - GUITAR_NUT_X) * 2; // Fret 12 is exact midpoint!
  const ratio = 1 - Math.pow(2, -fret / 12);
  return GUITAR_NUT_X + scaleLen * ratio;
}

/**
 * Authentic conservatory fingertip pressing position:
 * 72% across the fret bay (just behind the higher fretwire for clean buzz-free resonance).
 */
export function getGuitarFretPressX(fret: number): number {
  if (fret <= 0) return GUITAR_NUT_X - 14;
  const prevX = getGuitarFretWireX(fret - 1);
  const currX = getGuitarFretWireX(fret);
  return prevX + (currX - prevX) * 0.72;
}

/**
 * Vertical Y coordinate of guitar strings 1..6 (top = high E string 1?
 * Wait: In player/TAB/front-teacher view, looking at the teacher facing us,
 * string 6 (thick bass E) is at the TOP of the neck and string 1 (thin treble e) is at the BOTTOM!).
 */
export function getGuitarStringY(stringNum: 1 | 2 | 3 | 4 | 5 | 6): number {
  // string 6 -> y = 92 (top bass string), string 1 -> y = 212 (bottom treble string)
  return 92 + (6 - stringNum) * 24;
}

export interface GuitarFretContact {
  string: 1 | 2 | 3 | 4 | 5 | 6;
  fret: number;
  leftFinger: GuitarLeftFinger;
  x: number;
  y: number;
  barreFret?: number;
}

export interface GuitarPickAction {
  string: 1 | 2 | 3 | 4 | 5 | 6;
  rightFinger: GuitarRightFinger;
  x: number;
  y: number;
  pluckIntensity: number; // 0..1 decays smoothly after pluck
}

export interface GuitarFrameState {
  activeEvents: GuitarNoteEvent[];
  frettedContacts: GuitarFretContact[];
  barreFret: number | null;
  leftPalmX: number;
  leftPalmY: number;
  pickActions: GuitarPickAction[];
  stringVibrations: Record<1 | 2 | 3 | 4 | 5 | 6, number>; // 0..1 amplitude per string
  activeChordName: string | null;
  activeTip: string | null;
  beatPulse: number;
}

export function solveGuitarFingering(midiList: number[]): GuitarNoteEvent[] {
  const strings: Array<1 | 2 | 3 | 4 | 5 | 6> = [6, 5, 4, 3, 2, 1];
  let currentPositionFret = 1;

  return midiList.map((rawMidi, idx) => {
    // Keep within comfortable guitar solo range (E2=40 .. E5=76)
    let midi = rawMidi;
    while (midi > 76) midi -= 12;
    while (midi < 40) midi += 12;

    let best: { s: 1 | 2 | 3 | 4 | 5 | 6; f: number; cost: number } = { s: 1, f: 0, cost: Infinity };
    for (const s of strings) {
      const f = midi - GUITAR_OPEN_MIDI[s];
      if (f < 0 || f > 12) continue;
      // Prefer open strings or frets inside current 4-fret hand box
      const dist = f === 0 ? 0.4 : Math.abs(f - (currentPositionFret + 1.5));
      const highFretPenalty = f > 7 ? (f - 7) * 0.6 : 0;
      const cost = dist + highFretPenalty;
      if (cost < best.cost) best = { s, f, cost };
    }

    if (best.f > 0) {
      currentPositionFret = Math.max(1, Math.min(9, best.f - 1));
    }

    const leftFinger: GuitarLeftFinger =
      best.f === 0
        ? 0
        : (Math.max(1, Math.min(4, best.f - currentPositionFret + 1)) as GuitarLeftFinger);

    const rightFinger: GuitarRightFinger =
      best.s >= 4 ? 'p' : best.s === 3 ? 'i' : best.s === 2 ? 'm' : 'a';

    return {
      id: `custom-g-${idx}`,
      startBeat: idx,
      durationBeats: 0.95,
      midi,
      string: best.s,
      fret: best.f,
      leftFinger,
      rightFinger,
      tip:
        best.f === 0
          ? `${best.s}弦空弦，右手 ${rightFinger} 指自然拨响`
          : `左手 ${leftFinger} 指紧贴 ${best.s} 弦第 ${best.f} 品品丝后方，右手 ${rightFinger} 指拨弦`,
    };
  });
}

export function evaluateGuitarFrame(
  program: TeacherScoreProgram,
  beat: number,
  handFilter: 'both' | 'R' | 'L' = 'both',
): GuitarFrameState {
  const allEvents = program.guitarEvents ?? [];
  const activeEvents = allEvents.filter(
    (e) => beat >= e.startBeat && beat < e.startBeat + e.durationBeats,
  );

  // Determine the active chord/bar cleanly so previous bar's chord NEVER bleeds into the next chord!
  const currentBarAnchor =
    [...allEvents]
      .filter((e) => e.startBeat <= beat + 0.02)
      .sort((a, b) => b.startBeat - a.startBeat)[0] ?? allEvents[0];

  const currentChordName = currentBarAnchor?.chordName ?? null;
  const beatsPerBar = program.timeSignature[0];
  const currentBarIndex = Math.floor(beat / beatsPerBar);

  // Collect all fretted finger positions belonging to the current measure/chord so the left hand
  // holds the complete conservatory chord grip smoothly without bleeding from previous bars
  const chordGripEvents = currentChordName
    ? allEvents.filter(
        (e) =>
          e.chordName === currentChordName &&
          Math.floor(e.startBeat / beatsPerBar) === currentBarIndex,
      )
    : activeEvents;

  // Deduplicate by string (prioritize currently sounding event on that string, else chord grip event)
  const stringMap = new Map<1 | 2 | 3 | 4 | 5 | 6, GuitarNoteEvent>();
  for (const ev of chordGripEvents) {
    if (ev.fret > 0) stringMap.set(ev.string, ev);
  }
  for (const ev of activeEvents) {
    if (ev.fret > 0) stringMap.set(ev.string, ev);
  }

  const frettedContacts: GuitarFretContact[] = [];
  let barreFret: number | null = null;

  if (handFilter !== 'R') {
    for (const ev of stringMap.values()) {
      if (ev.barreFret) barreFret = ev.barreFret;
      if (ev.fret > 0 && ev.leftFinger > 0) {
        frettedContacts.push({
          string: ev.string,
          fret: ev.fret,
          leftFinger: ev.leftFinger,
          x: getGuitarFretPressX(ev.fret),
          y: getGuitarStringY(ev.string),
          barreFret: ev.barreFret,
        });
      }
    }
  }

  // Compute smooth left-hand palm center along the neck
  const leftPalmX =
    frettedContacts.length > 0
      ? frettedContacts.reduce((s, c) => s + c.x, 0) / frettedContacts.length
      : getGuitarFretPressX(2);
  const leftPalmY = 264;

  // Right-hand picking actions + live string vibration decay
  const stringVibrations: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  };
  const pickActions: GuitarPickAction[] = [];

  for (const ev of activeEvents) {
    const elapsed = Math.max(0, beat - ev.startBeat);
    const vib = Math.exp(-elapsed * 2.4);
    stringVibrations[ev.string] = Math.max(stringVibrations[ev.string], vib);

    if (handFilter !== 'L') {
      const pluckIntensity = Math.exp(-elapsed * 5.0);
      const rightXOffset: Record<GuitarRightFinger, number> = {
        p: -24,
        i: -4,
        m: 12,
        a: 28,
      };
      pickActions.push({
        string: ev.string,
        rightFinger: ev.rightFinger,
        x: GUITAR_SOUNDHOLE_X + rightXOffset[ev.rightFinger],
        y: getGuitarStringY(ev.string),
        pluckIntensity,
      });
    }
  }

  const currentTipEv =
    [...allEvents]
      .filter((e) => e.startBeat <= beat + 0.02 && e.tip)
      .sort((a, b) => b.startBeat - a.startBeat)[0];

  const beatFrac = ((beat % 1) + 1) % 1;
  const beatPulse = Math.exp(-beatFrac * 5.2);

  return {
    activeEvents,
    frettedContacts,
    barreFret,
    leftPalmX,
    leftPalmY,
    pickActions,
    stringVibrations,
    activeChordName: currentChordName,
    activeTip: currentTipEv?.tip ?? null,
    beatPulse,
  };
}

// ============================================================================
// 4B. CONSERVATORY VIOLIN 4-STRING GEOMETRY, VITERBI POSITION & BOWING ENGINE
// ============================================================================

/**
 * Standard concert violin 4-string tuning (String 1 = High E5, String 4 = Low G3).
 */
export const VIOLIN_OPEN_MIDI: Record<ViolinString, number> = {
  1: 76, // E5 (659.25 Hz)
  2: 69, // A4 (440.00 Hz)
  3: 62, // D4 (293.66 Hz)
  4: 55, // G3 (196.00 Hz)
};

export const VIOLIN_STRING_LABELS: Record<ViolinString, string> = {
  1: '1弦 E',
  2: '2弦 A',
  3: '3弦 D',
  4: '4弦 G',
};

export const VIOLIN_POSITION_ROMAN: Record<ViolinPosition, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
};

export const VIOLIN_NUT_X = 112;
export const VIOLIN_FINGERBOARD_END_X = 556;
export const VIOLIN_SOUNDING_POINT_X = 626;
export const VIOLIN_BRIDGE_X = 696;
export const VIOLIN_SCALE_LENGTH = VIOLIN_BRIDGE_X - VIOLIN_NUT_X; // 584px physical vibrating length

/**
 * Physical Mersenne logarithmic stop position along the fretless ebony fingerboard:
 * x(s) = nutX + L * (1 - 2^(-s / 12)), so s=12 is exact octave midpoint!
 */
export function getViolinStopX(semitoneOffset: number): number {
  if (semitoneOffset <= 0) return VIOLIN_NUT_X;
  const clamped = Math.max(0, Math.min(24, semitoneOffset));
  const ratio = 1 - Math.pow(2, -clamped / 12);
  return VIOLIN_NUT_X + VIOLIN_SCALE_LENGTH * ratio;
}

/**
 * Vertical Y coordinate of violin strings (90° CCW front-plate view:
 * 1弦 E5 high pitch on TOP, 4弦 G3 bass + chinrest on BOTTOM, matching staff pitch order!).
 */
export function getViolinStringY(stringNum: ViolinString): number {
  // string 1 (E5) -> y = 116, string 2 (A4) -> 146, string 3 (D4) -> 176, string 4 (G3) -> 206
  return 116 + (stringNum - 1) * 30;
}

/**
 * Nominal 1st-finger semitone anchor for each conservatory violin position (I..V).
 */
export const VIOLIN_POSITION_BASE_SEMI: Record<ViolinPosition, number> = {
  1: 2,  // I 把位：1 指基本位在全音（如 G 弦 A、D 弦 E、A 弦 B、E 弦 F#）
  2: 4,  // II 把位
  3: 5,  // III 把位：1 指在纯四度（如 G 弦 C、D 弦 G、A 弦 D、E 弦 A）
  4: 7,  // IV 把位：1 指在纯五度
  5: 9,  // V 把位：1 指在大六度
};

export interface ViolinInputNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity?: number;
  bowHint?: ViolinBowDirection;
  fingerHint?: ViolinLeftFinger;
  stringHint?: ViolinString;
  slurGroup?: string;
  articulation?: ViolinArticulation;
}

interface ViolinCandidateState {
  string: ViolinString;
  semitoneOffset: number;
  position: ViolinPosition;
  finger: ViolinLeftFinger;
  emissionCost: number;
}

const VIOLIN_POSITIONS: ViolinPosition[] = [1, 2, 3, 4, 5];
const VIOLIN_STRINGS: ViolinString[] = [4, 3, 2, 1];

// Valid finger semitone offsets for each position (relative to open string)
// Authentic conservatory hand frame: 4th finger spans exact Perfect 5th (7 semitones) in 1st pos;
// pitches >= C6 (8 semitones above E5) naturally trigger clean upward shifting to Pos III/V!
const POSITION_FINGER_RANGES: Record<ViolinPosition, Record<1 | 2 | 3 | 4, [number, number]>> = {
  1: { 1: [1, 2], 2: [3, 4], 3: [5, 6], 4: [7, 7] },
  2: { 1: [3, 4], 2: [5, 6], 3: [7, 8], 4: [9, 9] },
  3: { 1: [5, 6], 2: [7, 8], 3: [9, 10], 4: [11, 12] },
  4: { 1: [7, 8], 2: [9, 10], 3: [11, 12], 4: [13, 14] },
  5: { 1: [9, 10], 2: [11, 12], 3: [13, 14], 4: [15, 19] },
};

// Conservatory Flesch/Galamian pedagogy: odd anchor positions (I, III, V) are strongly
// preferred over even passing positions (II, IV) because III's 1st finger aligns with I's 3rd!
const POSITION_BASE_COST: Record<ViolinPosition, number> = {
  1: 0.0,
  2: 1.15,
  3: 0.2,
  4: 1.25,
  5: 0.55,
};

function enumerateViolinCandidates(
  rawMidi: number,
  stringHint?: ViolinString,
  fingerHint?: ViolinLeftFinger,
): { midi: number; states: ViolinCandidateState[] } {
  // Keep within playable solo violin register G3 (55) .. B6 (95)
  let midi = rawMidi;
  while (midi < 55) midi += 12;
  while (midi > 95) midi -= 12;

  const states: ViolinCandidateState[] = [];

  for (const s of VIOLIN_STRINGS) {
    if (stringHint && s !== stringHint) continue;
    const offset = midi - VIOLIN_OPEN_MIDI[s];
    if (offset < 0 || offset > 19) continue;

    // Open string option (always playable in 1st position; tiny bonus if matching hint)
    if (offset === 0) {
      if (fingerHint === undefined || fingerHint === 0) {
        states.push({
          string: s,
          semitoneOffset: 0,
          position: 1,
          finger: 0,
          emissionCost: 0.08,
        });
      }
      continue;
    }

    for (const pos of VIOLIN_POSITIONS) {
      const ranges = POSITION_FINGER_RANGES[pos];
      for (const f of [1, 2, 3, 4] as const) {
        if (fingerHint !== undefined && fingerHint !== f) continue;
        const [lo, hi] = ranges[f];
        if (offset >= lo && offset <= hi) {
          let cost = POSITION_BASE_COST[pos];
          if (f === 4) cost += 0.28; // Slight preference for open string / 3rd pos over stretched pinky
          if (pos === 5 && offset > 16) cost += (offset - 16) * 0.5;
          // Prefer staying on bright E/A strings above D5 rather than muddy high G-string positions
          if (s === 4 && offset > 7) cost += (offset - 7) * 0.45;
          if (s === 3 && offset > 9) cost += (offset - 9) * 0.3;
          states.push({
            string: s,
            semitoneOffset: offset,
            position: pos,
            finger: f,
            emissionCost: cost,
          });
        }
      }
    }
  }

  // Fallback if overly strict hints filtered everything out
  if (states.length === 0) {
    return enumerateViolinCandidates(midi);
  }
  return { midi, states };
}

function violinTransitionCost(prev: ViolinCandidateState, curr: ViolinCandidateState): number {
  let cost = 0;
  const stringJump = Math.abs(curr.string - prev.string);
  const posJump = Math.abs(curr.position - prev.position);

  // String crossing cost
  if (stringJump === 1) cost += 0.72;
  else if (stringJump >= 2) cost += 2.3 * stringJump;

  // Position shift cost (open strings allow nearly free shift preparation; I->III shift is idiomatic!)
  if (posJump > 0) {
    if (prev.finger === 0 || curr.finger === 0) {
      cost += 0.45 + posJump * 0.15;
    } else {
      cost += 1.5 + posJump * 0.25;
    }
  }

  // Avoid awkward same-finger semitone leap inside the same position on same string
  if (
    prev.string === curr.string &&
    prev.position === curr.position &&
    prev.finger === curr.finger &&
    prev.finger !== 0 &&
    Math.abs(prev.semitoneOffset - curr.semitoneOffset) > 1
  ) {
    cost += 2.4;
  }

  return cost;
}

/**
 * Solves optimal conservatory violin string selection, hand position (I–V),
 * left-hand fingering (0–4), and bowing (Π down-bow / V up-bow) via Viterbi DP.
 */
export function solveViolinFingering(inputs: ViolinInputNote[]): ViolinNoteEvent[] {
  const n = inputs.length;
  if (n === 0) return [];

  const noteCandidates = inputs.map((inp) =>
    enumerateViolinCandidates(inp.midi, inp.stringHint, inp.fingerHint),
  );

  const dp: number[][] = noteCandidates.map((c) => c.states.map(() => Infinity));
  const back: number[][] = noteCandidates.map((c) => c.states.map(() => 0));

  for (let s = 0; s < noteCandidates[0].states.length; s += 1) {
    dp[0][s] = noteCandidates[0].states[s].emissionCost;
  }

  for (let i = 1; i < n; i += 1) {
    const prevStates = noteCandidates[i - 1].states;
    const currStates = noteCandidates[i].states;
    for (let ci = 0; ci < currStates.length; ci += 1) {
      let bestCost = Infinity;
      let bestPrev = 0;
      for (let pi = 0; pi < prevStates.length; pi += 1) {
        const c = dp[i - 1][pi] + violinTransitionCost(prevStates[pi], currStates[ci]) + currStates[ci].emissionCost;
        if (c < bestCost) {
          bestCost = c;
          bestPrev = pi;
        }
      }
      dp[i][ci] = bestCost;
      back[i][ci] = bestPrev;
    }
  }

  // Backtrack optimal path
  let bestLast = 0;
  for (let i = 1; i < dp[n - 1].length; i += 1) {
    if (dp[n - 1][i] < dp[n - 1][bestLast]) bestLast = i;
  }
  const chosenIdx = new Array<number>(n);
  chosenIdx[n - 1] = bestLast;
  for (let i = n - 2; i >= 0; i -= 1) {
    chosenIdx[i] = back[i + 1][chosenIdx[i + 1]];
  }

  // Assign authentic bowing directions (Π down-bow / V up-bow), honoring slurs & hints
  let currentBow: ViolinBowDirection = 'down';
  const out: ViolinNoteEvent[] = [];

  for (let i = 0; i < n; i += 1) {
    const inp = inputs[i];
    const st = noteCandidates[i].states[chosenIdx[i]];
    const prevSt = i > 0 ? noteCandidates[i - 1].states[chosenIdx[i - 1]] : null;
    const prevInp = i > 0 ? inputs[i - 1] : null;

    if (inp.bowHint) {
      currentBow = inp.bowHint;
    } else if (i === 0) {
      currentBow = 'down';
    } else if (inp.slurGroup && prevInp?.slurGroup === inp.slurGroup) {
      // Same slur shares continuous bow stroke
    } else {
      currentBow = currentBow === 'down' ? 'up' : 'down';
    }

    let shift: 'up' | 'down' | undefined;
    if (prevSt && st.finger !== 0 && prevSt.finger !== 0 && st.position !== prevSt.position) {
      shift = st.position > prevSt.position ? 'up' : 'down';
    }

    const posRoman = VIOLIN_POSITION_ROMAN[st.position];
    const bowMark = currentBow === 'down' ? 'Π 下弓' : 'V 上弓';
    const strLabel = VIOLIN_STRING_LABELS[st.string];
    const tip = shift
      ? `★ 关键换把（${VIOLIN_POSITION_ROMAN[prevSt!.position]}→${posRoman} 把位）：左手整体滑移至 ${strLabel} ${st.finger}指，右手${bowMark}`
      : st.finger === 0
        ? `${strLabel}空弦（0指）共鸣，右手${bowMark}贴琴码与指板中段均匀拉响`
        : `${posRoman} 把位 · ${strLabel} ${st.finger}指垂直按弦（${midiToNoteName(noteCandidates[i].midi)}），右手${bowMark}`;

    out.push({
      id: `vln-auto-${i}`,
      startBeat: inp.startBeat,
      durationBeats: Math.max(0.2, inp.durationBeats),
      midi: noteCandidates[i].midi,
      string: st.string,
      semitoneOffset: st.semitoneOffset,
      position: st.position,
      leftFinger: st.finger,
      bowDirection: currentBow,
      articulation: inp.articulation ?? (inp.slurGroup ? 'legato' : 'detache'),
      slurGroup: inp.slurGroup,
      shift,
      velocity: inp.velocity ?? 0.76,
      tip,
    });
  }

  return out;
}

export interface ViolinFingerContact {
  string: ViolinString;
  semitoneOffset: number;
  finger: 1 | 2 | 3 | 4;
  x: number;
  y: number;
  isActive: boolean;
}

export interface ViolinFrameState {
  activeEvent: ViolinNoteEvent | null;
  activeString: ViolinString;
  activePosition: ViolinPosition;
  activeFinger: ViolinLeftFinger;
  stopX: number; // exact vibrating nut/finger stop X
  leftPalmX: number;
  leftPalmY: number;
  fingerContacts: ViolinFingerContact[];
  bowDirection: ViolinBowDirection;
  bowProgress: number; // 0 = Frog (弓根), 0.5 = Middle (中弓), 1 = Tip (弓尖)
  bowContactX: number; // sounding point X
  bowContactY: number; // active string Y
  bowTiltDeg: number;  // realistic arm-plane angle per string (G steepest, E flattest)
  bowActive: boolean;
  isShifting: boolean;
  stringVibrations: Record<ViolinString, number>;
  activeTip: string | null;
  beatPulse: number;
}

/**
 * Deterministic 60fps Violin Kinematics Evaluator (left-hand position & fretless stop
 * + right-hand bow frog-to-tip travel, slur bow-division, and string-plane angle).
 */
export function evaluateViolinFrame(
  program: TeacherScoreProgram,
  beat: number,
  handFilter: 'both' | 'R' | 'L' = 'both',
): ViolinFrameState {
  const allEvents = [...(program.violinEvents ?? [])].sort((a, b) => a.startBeat - b.startBeat);
  const activeEvent =
    allEvents.find((e) => beat >= e.startBeat && beat < e.startBeat + e.durationBeats) ?? null;
  const latestEvent =
    activeEvent ??
    [...allEvents].reverse().find((e) => e.startBeat <= beat) ??
    allEvents[0] ??
    null;
  const upcomingEvent = allEvents.find((e) => e.startBeat > beat) ?? null;

  const activeString: ViolinString = latestEvent?.string ?? 2;
  const activePosition: ViolinPosition = latestEvent?.position ?? 1;
  const activeFinger: ViolinLeftFinger = activeEvent?.leftFinger ?? latestEvent?.leftFinger ?? 0;

  // Smooth hand position X along ebony neck based on active position (with shift glide!)
  const positionAnchorX = (pos: ViolinPosition) => getViolinStopX(VIOLIN_POSITION_BASE_SEMI[pos] + 1.8);
  let leftPalmX = positionAnchorX(activePosition);
  let isShifting = Boolean(activeEvent?.shift);

  if (activeEvent && upcomingEvent && upcomingEvent.position !== activePosition) {
    const timeLeft = upcomingEvent.startBeat - beat;
    if (timeLeft > 0 && timeLeft < 0.25) {
      const t = smoothstep(1 - timeLeft / 0.25) * 0.45;
      leftPalmX = leftPalmX + (positionAnchorX(upcomingEvent.position) - leftPalmX) * t;
      isShifting = true;
    }
  } else if (!activeEvent && latestEvent && upcomingEvent) {
    const gap = Math.max(0.01, upcomingEvent.startBeat - (latestEvent.startBeat + latestEvent.durationBeats));
    const t = smoothstep((beat - (latestEvent.startBeat + latestEvent.durationBeats)) / gap);
    leftPalmX =
      positionAnchorX(latestEvent.position) +
      (positionAnchorX(upcomingEvent.position) - positionAnchorX(latestEvent.position)) * t;
  }

  const stopX =
    activeEvent && activeEvent.leftFinger > 0
      ? getViolinStopX(activeEvent.semitoneOffset)
      : VIOLIN_NUT_X;

  // Build resting & active left-hand finger contacts (1..4) in current position
  const fingerContacts: ViolinFingerContact[] = [];
  if (handFilter !== 'R') {
    const baseSemi = VIOLIN_POSITION_BASE_SEMI[activePosition];
    const activeStopOffset = activeEvent ? activeEvent.semitoneOffset : baseSemi;
    for (const f of [1, 2, 3, 4] as const) {
      const isThisActive = Boolean(activeEvent && activeEvent.leftFinger === f);
      const semi = isThisActive ? activeStopOffset : baseSemi + (f - 1) * 1.75;
      const x = getViolinStopX(semi);
      const y = isThisActive
        ? getViolinStringY(activeEvent!.string)
        : getViolinStringY(activeString) + 18 + (f % 2) * 3;
      fingerContacts.push({
        string: activeString,
        semitoneOffset: semi,
        finger: f,
        x,
        y,
        isActive: isThisActive,
      });
    }
  }

  // Right-hand bow frog-to-tip progress (0 = Frog, 1 = Tip), smoothly dividing slurred bow strokes
  let bowDirection: ViolinBowDirection = latestEvent?.bowDirection ?? 'down';
  let bowProgress = 0.22;
  let bowActive = false;

  if (activeEvent && handFilter !== 'L') {
    bowDirection = activeEvent.bowDirection;
    bowActive = true;

    let strokeStart = activeEvent.startBeat;
    let strokeEnd = activeEvent.startBeat + activeEvent.durationBeats;
    if (activeEvent.slurGroup) {
      const group = allEvents.filter((e) => e.slurGroup === activeEvent.slurGroup);
      if (group.length > 0) {
        strokeStart = Math.min(...group.map((g) => g.startBeat));
        strokeEnd = Math.max(...group.map((g) => g.startBeat + g.durationBeats));
      }
    }
    const rawFrac = Math.max(0, Math.min(1, (beat - strokeStart) / Math.max(0.05, strokeEnd - strokeStart)));
    // Short notes use crisp middle-to-upper bow; sustained notes sweep full frog-to-tip range!
    const strokeSpan = Math.min(0.84, 0.34 + (strokeEnd - strokeStart) * 0.24);
    const minPos = 0.5 - strokeSpan / 2;
    const maxPos = 0.5 + strokeSpan / 2;
    const eased = smoothstep(rawFrac);
    bowProgress = bowDirection === 'down' ? minPos + (maxPos - minPos) * eased : maxPos - (maxPos - minPos) * eased;
  } else if (latestEvent) {
    bowProgress = latestEvent.bowDirection === 'down' ? 0.75 : 0.25;
  }

  // Authentic violin bow plane tilt per string (G string = +5°, D = +1.5°, A = -1.5°, E = -5°)
  const tiltByString: Record<ViolinString, number> = { 1: -5, 2: -1.6, 3: 1.8, 4: 5.2 };
  const bowTiltDeg = tiltByString[activeString];

  const stringVibrations: Record<ViolinString, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  if (activeEvent) {
    const elapsed = Math.max(0, beat - activeEvent.startBeat);
    const attack = Math.min(1, elapsed / 0.08);
    stringVibrations[activeEvent.string] = 0.45 + 0.55 * attack;
  }

  const currentTipEv =
    [...allEvents]
      .filter((e) => e.startBeat <= beat + 0.02 && e.tip)
      .sort((a, b) => b.startBeat - a.startBeat)[0];

  const beatFrac = ((beat % 1) + 1) % 1;
  const beatPulse = Math.exp(-beatFrac * 5.2);

  return {
    activeEvent,
    activeString,
    activePosition,
    activeFinger,
    stopX,
    leftPalmX,
    leftPalmY: 266,
    fingerContacts,
    bowDirection,
    bowProgress,
    bowContactX: VIOLIN_SOUNDING_POINT_X,
    bowContactY: getViolinStringY(activeString),
    bowTiltDeg,
    bowActive,
    isShifting,
    stringVibrations,
    activeTip: currentTipEv?.tip ?? null,
    beatPulse,
  };
}

// ============================================================================
// 5. CURATED CONSERVATORY REPERTOIRE (PIANO, CLASSICAL GUITAR & SOLO VIOLIN)
// ============================================================================

export const TEACHER_REPERTOIRE: TeacherScoreProgram[] = [
  {
    id: 'piano-c-major-scale',
    title: 'C 大调穿指音阶（1-2-3-1-2-3-4-5）',
    subtitle: '一年级必修 · 右手大拇指穿指与下行三指跨指示范',
    instrument: 'piano',
    gradeTag: 'G1–G2 钢琴基本功',
    bpm: 78,
    timeSignature: [4, 4],
    totalBeats: 16,
    teacherIntro:
      '注意看第 4 拍的 E→F：右手大拇指（1 指）从 3 指下方悄悄穿过去，手腕保持平稳微抬，绝不翻手腕！',
    pedagogyFocus: '3→1 大拇指穿指（Thumb-under）· 1→3 跨指（Finger-over）· 拱形手架',
    pianoEvents: [
      // Ascending C4..C5 (beats 0..7) + Left hand C-G foundation
      { id: 's-l0', startBeat: 0, durationBeats: 4, midi: 48, hand: 'L', finger: 5, velocity: 0.6 },
      { id: 's-l1', startBeat: 4, durationBeats: 4, midi: 55, hand: 'L', finger: 1, velocity: 0.6 },
      { id: 's-l2', startBeat: 8, durationBeats: 4, midi: 53, hand: 'L', finger: 2, velocity: 0.6 },
      { id: 's-l3', startBeat: 12, durationBeats: 4, midi: 48, hand: 'L', finger: 5, velocity: 0.66 },

      { id: 's-r0', startBeat: 0, durationBeats: 0.95, midi: 60, hand: 'R', finger: 1, tip: '1 指落中央 c1，手掌像轻握鸡蛋保持自然圆拱' },
      { id: 's-r1', startBeat: 1, durationBeats: 0.95, midi: 62, hand: 'R', finger: 2, tip: '2 指顺势落 d1，指尖第一关节站稳不折指' },
      { id: 's-r2', startBeat: 2, durationBeats: 0.95, midi: 64, hand: 'R', finger: 3, tip: '3 指落 e1 的同时，1 指开始提前向掌心下方准备穿指' },
      { id: 's-r3', startBeat: 3, durationBeats: 0.95, midi: 65, hand: 'R', finger: 1, crossing: 'thumb-under', tip: '★ 关键动作：1 指从 3 指下方平稳穿入 f1（Thumb-under）！' },
      { id: 's-r4', startBeat: 4, durationBeats: 0.95, midi: 67, hand: 'R', finger: 2, tip: '穿指完成！手腕平移归位，2 指自然接管 g1' },
      { id: 's-r5', startBeat: 5, durationBeats: 0.95, midi: 69, hand: 'R', finger: 3, tip: '3 指平稳弹响 a1，气息连贯不停顿' },
      { id: 's-r6', startBeat: 6, durationBeats: 0.95, midi: 71, hand: 'R', finger: 4, tip: '4 指（无名指）主动高抬发力，避免粘连' },
      { id: 's-r7', startBeat: 7, durationBeats: 0.95, midi: 72, hand: 'R', finger: 5, tip: '5 指立直触键 c2（纯八度顶点），不向外侧倒伏' },

      // Descending C5..C4 (beats 8..15)
      { id: 's-r8', startBeat: 8, durationBeats: 0.95, midi: 72, hand: 'R', finger: 5, tip: '下行开始：5 指由 c2 柔和下放' },
      { id: 's-r9', startBeat: 9, durationBeats: 0.95, midi: 71, hand: 'R', finger: 4, tip: '4 指清晰过渡 b1' },
      { id: 's-r10', startBeat: 10, durationBeats: 0.95, midi: 69, hand: 'R', finger: 3, tip: '3 指落 a1，重心随手臂平滑左移' },
      { id: 's-r11', startBeat: 11, durationBeats: 0.95, midi: 67, hand: 'R', finger: 2, tip: '2 指落 g1' },
      { id: 's-r12', startBeat: 12, durationBeats: 0.95, midi: 65, hand: 'R', finger: 1, tip: '1 指落 f1，准备 3 指跨指过桥' },
      { id: 's-r13', startBeat: 13, durationBeats: 0.95, midi: 64, hand: 'R', finger: 3, crossing: 'finger-over', tip: '★ 关键动作：3 指优雅跨越 1 指上方落 e1（Finger-over）！' },
      { id: 's-r14', startBeat: 14, durationBeats: 0.95, midi: 62, hand: 'R', finger: 2, tip: '2 指归位 d1，收尾渐柔' },
      { id: 's-r15', startBeat: 15, durationBeats: 1.0, midi: 60, hand: 'R', finger: 1, tip: '1 指稳收中央 c1，双手主音齐停！' },
    ],
  },
  {
    id: 'piano-mozart-twinkle',
    title: '莫扎特《小星星》双手主属织体合奏',
    subtitle: '一年级第四单元配套 · 右手骨干音 + 左手阿尔贝蒂伴奏',
    instrument: 'piano',
    gradeTag: 'G1 下学期总谱实演',
    bpm: 92,
    timeSignature: [4, 4],
    totalBeats: 16,
    teacherIntro:
      '观察右手如何在 C-G 五度跳进时用 1→5 指自然张开，同时左手用 5-1-3-1 轻柔托住和声底盘！',
    pedagogyFocus: '双手独立协作 · 1→5 纯五度手距扩张 · 主/下属/属功能低音',
    pianoEvents: [
      // Right hand melody (Twinkle A phrase: C C G G | A A G- | F F E E | D D C-)
      { id: 'tw-r0', startBeat: 0, durationBeats: 0.9, midi: 60, hand: 'R', finger: 1, tip: '主音 c1（1 指）平稳起音，建立 C 大调中心' },
      { id: 'tw-r1', startBeat: 1, durationBeats: 0.9, midi: 60, hand: 'R', finger: 1 },
      { id: 'tw-r2', startBeat: 2, durationBeats: 0.9, midi: 67, hand: 'R', finger: 5, tip: '1→5 指纯五度张开直达 g1，手掌不僵硬' },
      { id: 'tw-r3', startBeat: 3, durationBeats: 0.9, midi: 67, hand: 'R', finger: 5 },
      { id: 'tw-r4', startBeat: 4, durationBeats: 0.9, midi: 69, hand: 'R', finger: 5, tip: '下属和声色彩：5 指轻轻外移一白键触 a1' },
      { id: 'tw-r5', startBeat: 5, durationBeats: 0.9, midi: 69, hand: 'R', finger: 5 },
      { id: 'tw-r6', startBeat: 6, durationBeats: 1.9, midi: 67, hand: 'R', finger: 4, tip: '4 指回落 g1 延长两拍，形成第 4 小节半呼吸' },
      { id: 'tw-r7', startBeat: 8, durationBeats: 0.9, midi: 65, hand: 'R', finger: 4, tip: '答句开始：4 指落 f1，逐级向下收拢' },
      { id: 'tw-r8', startBeat: 9, durationBeats: 0.9, midi: 65, hand: 'R', finger: 4 },
      { id: 'tw-r9', startBeat: 10, durationBeats: 0.9, midi: 64, hand: 'R', finger: 3, tip: '3 指接力 e1，与左手主和弦三音呼应' },
      { id: 'tw-r10', startBeat: 11, durationBeats: 0.9, midi: 64, hand: 'R', finger: 3 },
      { id: 'tw-r11', startBeat: 12, durationBeats: 0.9, midi: 62, hand: 'R', finger: 2, tip: '2 指落属和弦核心音 d1，制造回家张力' },
      { id: 'tw-r12', startBeat: 13, durationBeats: 0.9, midi: 62, hand: 'R', finger: 2 },
      { id: 'tw-r13', startBeat: 14, durationBeats: 2.0, midi: 60, hand: 'R', finger: 1, tip: '完满终止：1 指回到中央 c1，问答句闭环！' },

      // Left hand Alberti-style accompaniment (C, E, G -> F, A -> G, B -> C)
      { id: 'tw-l0', startBeat: 0, durationBeats: 0.95, midi: 48, hand: 'L', finger: 5, velocity: 0.52 },
      { id: 'tw-l1', startBeat: 1, durationBeats: 0.95, midi: 55, hand: 'L', finger: 1, velocity: 0.45 },
      { id: 'tw-l2', startBeat: 2, durationBeats: 0.95, midi: 52, hand: 'L', finger: 3, velocity: 0.48 },
      { id: 'tw-l3', startBeat: 3, durationBeats: 0.95, midi: 55, hand: 'L', finger: 1, velocity: 0.45 },
      { id: 'tw-l4', startBeat: 4, durationBeats: 0.95, midi: 53, hand: 'L', finger: 2, velocity: 0.52 },
      { id: 'tw-l5', startBeat: 5, durationBeats: 0.95, midi: 57, hand: 'L', finger: 1, velocity: 0.45 },
      { id: 'tw-l6', startBeat: 6, durationBeats: 1.9, midi: 52, hand: 'L', finger: 3, velocity: 0.48 },
      { id: 'tw-l7', startBeat: 8, durationBeats: 0.95, midi: 53, hand: 'L', finger: 2, velocity: 0.5 },
      { id: 'tw-l8', startBeat: 9, durationBeats: 0.95, midi: 55, hand: 'L', finger: 1, velocity: 0.44 },
      { id: 'tw-l9', startBeat: 10, durationBeats: 0.95, midi: 48, hand: 'L', finger: 5, velocity: 0.5 },
      { id: 'tw-l10', startBeat: 11, durationBeats: 0.95, midi: 52, hand: 'L', finger: 3, velocity: 0.44 },
      { id: 'tw-l11', startBeat: 12, durationBeats: 0.95, midi: 55, hand: 'L', finger: 1, velocity: 0.52 },
      { id: 'tw-l12', startBeat: 13, durationBeats: 0.95, midi: 50, hand: 'L', finger: 4, velocity: 0.46 },
      { id: 'tw-l13', startBeat: 14, durationBeats: 2.0, midi: 48, hand: 'L', finger: 5, velocity: 0.58 },
    ],
  },
  {
    id: 'piano-bach-prelude-c',
    title: '巴赫《C 大调前奏曲 BWV 846》前 4 小节',
    subtitle: '双手流水分解和弦 · I → ii42 → V65 → I 声部连接实演',
    instrument: 'piano',
    gradeTag: 'G3–G5 复调与键盘和声',
    bpm: 80,
    timeSignature: [4, 4],
    totalBeats: 16,
    teacherIntro:
      '巴赫把四部和声拆成如流水般均匀的分解琶音：左手 5-2 固定托底，右手 1-2-5 保持稳定手型，每个小节只挪动一两根手指！',
    pedagogyFocus: '键盘和声声部平稳连接 · 左手保留低音 · 右手 1-2-5 琶音手架',
    pianoEvents: (() => {
      const bars: Array<{ notes: [number, number, number, number, number]; lF: [PianoFinger, PianoFinger]; rF: [PianoFinger, PianoFinger, PianoFinger]; tip: string }> = [
        { notes: [60, 64, 67, 72, 76], lF: [5, 2], rF: [1, 2, 5], tip: '第 1 小节 I 级（C 大三）：左手 5-2 托住 C-E，右手 1-2-5 展开 G-C-E' },
        { notes: [60, 62, 69, 74, 77], lF: [5, 3], rF: [1, 2, 5], tip: '第 2 小节 ii42（Dm7/C）：左手低音 C 保持不动，声部极简平稳！' },
        { notes: [59, 62, 67, 74, 77], lF: [5, 3], rF: [1, 2, 5], tip: '第 3 小节 V65（G7/B）：左手 5 指微降半音至导音 B，属七张力拉满' },
        { notes: [60, 64, 67, 72, 76], lF: [5, 2], rF: [1, 2, 5], tip: '第 4 小节回归 I 级（C 大三）：导音 B 上行解决回 C，呼吸圆满！' },
      ];
      const out: PianoNoteEvent[] = [];
      bars.forEach((bar, bIdx) => {
        const base = bIdx * 4;
        // Two 2-beat broken arpeggio waves per bar (8 eighth-notes per bar)
        [0, 2].forEach((half, hIdx) => {
          const t0 = base + half;
          out.push({ id: `bwv-${bIdx}-${hIdx}-0`, startBeat: t0, durationBeats: 1.9, midi: bar.notes[0], hand: 'L', finger: bar.lF[0], velocity: 0.62, tip: hIdx === 0 ? bar.tip : undefined });
          out.push({ id: `bwv-${bIdx}-${hIdx}-1`, startBeat: t0 + 0.25, durationBeats: 1.65, midi: bar.notes[1], hand: 'L', finger: bar.lF[1], velocity: 0.56 });
          out.push({ id: `bwv-${bIdx}-${hIdx}-2`, startBeat: t0 + 0.5, durationBeats: 0.5, midi: bar.notes[2], hand: 'R', finger: bar.rF[0], velocity: 0.64 });
          out.push({ id: `bwv-${bIdx}-${hIdx}-3`, startBeat: t0 + 0.75, durationBeats: 0.5, midi: bar.notes[3], hand: 'R', finger: bar.rF[1], velocity: 0.68 });
          out.push({ id: `bwv-${bIdx}-${hIdx}-4`, startBeat: t0 + 1.0, durationBeats: 0.5, midi: bar.notes[4], hand: 'R', finger: bar.rF[2], velocity: 0.72 });
          out.push({ id: `bwv-${bIdx}-${hIdx}-5`, startBeat: t0 + 1.25, durationBeats: 0.45, midi: bar.notes[2], hand: 'R', finger: bar.rF[0], velocity: 0.58 });
          out.push({ id: `bwv-${bIdx}-${hIdx}-6`, startBeat: t0 + 1.5, durationBeats: 0.45, midi: bar.notes[3], hand: 'R', finger: bar.rF[1], velocity: 0.62 });
          out.push({ id: `bwv-${bIdx}-${hIdx}-7`, startBeat: t0 + 1.75, durationBeats: 0.45, midi: bar.notes[4], hand: 'R', finger: bar.rF[2], velocity: 0.66 });
        });
      });
      return out;
    })(),
  },
  {
    id: 'guitar-pima-cadence',
    title: '古典吉他 p-i-m-a 分解和弦（C → Am → F → G7）',
    subtitle: '左手品丝精准按弦 + 右手 p-i-m-a-m-i 黄金指法示范',
    instrument: 'guitar',
    gradeTag: 'G1–G3 吉他指法底座',
    bpm: 84,
    timeSignature: [4, 4],
    totalBeats: 16,
    teacherIntro:
      '注意左手手指全部紧贴品丝右侧 72% 处垂直按下（杜绝打品杂音），右手大拇指 p 专管低音 4-5-6 弦，i-m-a 固定分管 3-2-1 弦！',
    pedagogyFocus: '左手垂直按品 · F 大横按（Barre 1品）· 右手 p-i-m-a 独立分工',
    guitarEvents: (() => {
      type ChordBar = {
        name: string;
        barreFret?: number;
        tip: string;
        bass: { s: 4 | 5 | 6; f: number; lf: GuitarLeftFinger };
        s3: { f: number; lf: GuitarLeftFinger };
        s2: { f: number; lf: GuitarLeftFinger };
        s1: { f: number; lf: GuitarLeftFinger };
      };
      const prog: ChordBar[] = [
        {
          name: 'C 大三和弦 (I)',
          tip: 'C 和弦：左手 3 指按 5 弦 3 品、2 指 4 弦 2 品、1 指 2 弦 1 品，右手 p 拨 5 弦根音 C',
          bass: { s: 5, f: 3, lf: 3 },
          s3: { f: 0, lf: 0 },
          s2: { f: 1, lf: 1 },
          s1: { f: 0, lf: 0 },
        },
        {
          name: 'Am 小三和弦 (vi)',
          tip: '换 Am 极简原则：1、2 指纹丝不动，仅把 3 指移到 3 弦 2 品，p 拨 5 弦空弦 A！',
          bass: { s: 5, f: 0, lf: 0 },
          s3: { f: 2, lf: 3 },
          s2: { f: 1, lf: 1 },
          s1: { f: 0, lf: 0 },
        },
        {
          name: 'F 大三和弦 (IV · 1品横按)',
          barreFret: 1,
          tip: '★ 关键技术：左手 1 指拉直横按第 1 品（Barre），2 指 3 弦 2 品、3 指 5 弦 3 品、p 拨 6 弦 1 品 F！',
          bass: { s: 6, f: 1, lf: 1 },
          s3: { f: 2, lf: 2 },
          s2: { f: 1, lf: 1 },
          s1: { f: 1, lf: 1 },
        },
        {
          name: 'G7 属七和弦 (V7)',
          tip: 'G7 属七张力：3 指 6 弦 3 品低音 G + 1 指 1 弦 1 品七音 F，随时准备解决回 C！',
          bass: { s: 6, f: 3, lf: 3 },
          s3: { f: 0, lf: 0 },
          s2: { f: 0, lf: 0 },
          s1: { f: 1, lf: 1 },
        },
      ];

      const events: GuitarNoteEvent[] = [];
      prog.forEach((ch, bIdx) => {
        const base = bIdx * 4;
        // Pattern: p (0), i (0.5), m (1.0), a (1.5), m (2.0), i (2.5), m (3.0), i (3.5)
        const steps: Array<{ off: number; s: 1 | 2 | 3 | 4 | 5 | 6; f: number; lf: GuitarLeftFinger; rf: GuitarRightFinger; dur: number }> = [
          { off: 0, s: ch.bass.s, f: ch.bass.f, lf: ch.bass.lf, rf: 'p', dur: 3.85 },
          { off: 0.5, s: 3, f: ch.s3.f, lf: ch.s3.lf, rf: 'i', dur: 0.85 },
          { off: 1.0, s: 2, f: ch.s2.f, lf: ch.s2.lf, rf: 'm', dur: 0.85 },
          { off: 1.5, s: 1, f: ch.s1.f, lf: ch.s1.lf, rf: 'a', dur: 0.95 },
          { off: 2.0, s: 2, f: ch.s2.f, lf: ch.s2.lf, rf: 'm', dur: 0.85 },
          { off: 2.5, s: 3, f: ch.s3.f, lf: ch.s3.lf, rf: 'i', dur: 0.85 },
          { off: 3.0, s: 2, f: ch.s2.f, lf: ch.s2.lf, rf: 'm', dur: 0.8 },
          { off: 3.5, s: 1, f: ch.s1.f, lf: ch.s1.lf, rf: 'a', dur: 0.45 },
        ];
        steps.forEach((st, sIdx) => {
          events.push({
            id: `gp-${bIdx}-${sIdx}`,
            startBeat: base + st.off,
            durationBeats: st.dur,
            midi: GUITAR_OPEN_MIDI[st.s] + st.f,
            string: st.s,
            fret: st.f,
            leftFinger: st.lf,
            rightFinger: st.rf,
            barreFret: ch.barreFret,
            chordName: ch.name,
            tip: sIdx === 0 ? ch.tip : undefined,
          });
        });
      });
      return events;
    })(),
  },
  {
    id: 'guitar-romance-anonimo',
    title: '《爱的罗曼史》经典三连音片段（e 小调）',
    subtitle: '高把位第 7 品换把 + 右手 p-a 齐拨与 m-i 内声部对位',
    instrument: 'guitar',
    gradeTag: 'G4–G7 古典吉他精讲',
    bpm: 76,
    timeSignature: [3, 4],
    totalBeats: 12,
    teacherIntro:
      '古典吉他必练名段！右手无名指 a 负责突出 1 弦高音歌唱旋律，大拇指 p 同时托住 6 弦空弦低音 E，体会左手从第 7 品丝滑换把到第 3 品。',
    pedagogyFocus: '高把位滑移换把（7品→5品→3品→2品→空弦）· p+a 双声部齐拨',
    guitarEvents: (() => {
      // 4 bars of 3/4 (12 beats), 3 triplets per beat -> simplified to crisp 0.333 beat steps
      const melodyFrets: Array<{ f: number; lf: GuitarLeftFinger; tip?: string }> = [
        { f: 7, lf: 4, tip: '第 1 小节：左手 4 指稳按 1 弦 7 品（b4），右手 p(6弦) + a(1弦) 同步拨响！' },
        { f: 7, lf: 4 },
        { f: 7, lf: 4 },
        { f: 7, lf: 4, tip: '第 2 小节开始下行换把：7 品 → 5 品 → 3 品，左手拇指在琴颈后方同步平移' },
        { f: 5, lf: 2 },
        { f: 3, lf: 1 },
        { f: 3, lf: 1, tip: '第 3 小节：低把位 3 品 → 2 品 → 空弦 e4，保持 2、3 弦伴奏柔和均匀' },
        { f: 2, lf: 1 },
        { f: 0, lf: 0 },
        { f: 0, lf: 0, tip: '第 4 小节：1 弦空弦 → 3 品 → 7 品大跳回峰，4 指提前瞄准 7 品品记点！' },
        { f: 3, lf: 1 },
        { f: 7, lf: 4 },
      ];
      const out: GuitarNoteEvent[] = [];
      melodyFrets.forEach((m, beatIdx) => {
        const isBarStart = beatIdx % 3 === 0;
        if (isBarStart) {
          out.push({
            id: `rom-b-${beatIdx}`,
            startBeat: beatIdx,
            durationBeats: 2.8,
            midi: GUITAR_OPEN_MIDI[6],
            string: 6,
            fret: 0,
            leftFinger: 0,
            rightFinger: 'p',
            chordName: 'Em (e 小调高把位)',
            velocity: 0.65,
          });
        }
        out.push({
          id: `rom-a-${beatIdx}`,
          startBeat: beatIdx,
          durationBeats: 0.92,
          midi: GUITAR_OPEN_MIDI[1] + m.f,
          string: 1,
          fret: m.f,
          leftFinger: m.lf,
          rightFinger: 'a',
          chordName: 'Em (e 小调)',
          velocity: 0.82,
          tip: m.tip,
        });
        out.push({
          id: `rom-m-${beatIdx}`,
          startBeat: beatIdx + 0.34,
          durationBeats: 0.55,
          midi: GUITAR_OPEN_MIDI[2],
          string: 2,
          fret: 0,
          leftFinger: 0,
          rightFinger: 'm',
          velocity: 0.48,
        });
        out.push({
          id: `rom-i-${beatIdx}`,
          startBeat: beatIdx + 0.67,
          durationBeats: 0.55,
          midi: GUITAR_OPEN_MIDI[3],
          string: 3,
          fret: 0,
          leftFinger: 0,
          rightFinger: 'i',
          velocity: 0.45,
        });
      });
      return out;
    })(),
  },
  {
    id: 'violin-g-major-shift',
    title: '小提琴《G 大调双八度音阶与 I→III 换把》',
    subtitle: '4 弦全音区贯通 · 1 把位过渡至 3 把位换把 + Π/V 分弓运弓示范',
    instrument: 'violin',
    gradeTag: 'G2–G5 小提琴换把基本功',
    bpm: 76,
    timeSignature: [4, 4],
    totalBeats: 16,
    teacherIntro:
      '小提琴没有品丝，全靠把位框架与耳听校准！注意观察第 11 拍在 A 弦上由第 I 把位平稳上滑到第 III 把位，以及右手弓根到弓尖的直弓轨道。',
    pedagogyFocus: 'G-D-A-E 四弦过弦平面 · I→III 滑指换把 · Π下弓 / V上弓均分',
    violinEvents: [
      // Bar 1: G string (G3 A3 B3 C4 -> 0 1 2 3 in Pos I)
      { id: 'vg-0', startBeat: 0, durationBeats: 0.94, midi: 55, string: 4, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', tip: '第 I 把位 · 4弦 G 空弦（0指），Π 下弓由弓根平稳发声，右肘略抬贴合 G 弦平面' },
      { id: 'vg-1', startBeat: 1, durationBeats: 0.94, midi: 57, string: 4, semitoneOffset: 2, position: 1, leftFinger: 1, bowDirection: 'up', tip: '4弦 1指按 A3，V 上弓均匀推回中弓' },
      { id: 'vg-2', startBeat: 2, durationBeats: 0.94, midi: 59, string: 4, semitoneOffset: 4, position: 1, leftFinger: 2, bowDirection: 'down', tip: '4弦高 2指按 B3（与 1指拉大二度全音）' },
      { id: 'vg-3', startBeat: 3, durationBeats: 0.94, midi: 60, string: 4, semitoneOffset: 5, position: 1, leftFinger: 3, bowDirection: 'up', tip: '4弦 3指紧靠 2指按 C4（半音贴紧！）' },
      // Bar 2: D string (D4 E4 F#4 G4 -> 0 1 2 3 in Pos I)
      { id: 'vg-4', startBeat: 4, durationBeats: 0.94, midi: 62, string: 3, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', tip: '右臂顺滑下沉切入 3弦 D 空弦，完成 G→D 过弦' },
      { id: 'vg-5', startBeat: 5, durationBeats: 0.94, midi: 64, string: 3, semitoneOffset: 2, position: 1, leftFinger: 1, bowDirection: 'up' },
      { id: 'vg-6', startBeat: 6, durationBeats: 0.94, midi: 66, string: 3, semitoneOffset: 4, position: 1, leftFinger: 2, bowDirection: 'down', tip: '注意 G 大调调号：3弦高 2指按升 F（F#4）！' },
      { id: 'vg-7', startBeat: 7, durationBeats: 0.94, midi: 67, string: 3, semitoneOffset: 5, position: 1, leftFinger: 3, bowDirection: 'up', tip: '3弦 3指紧贴高 2指按 G4，完成第一八度！' },
      // Bar 3: A string Pos I -> shift to Pos III on D5!
      { id: 'vg-8', startBeat: 8, durationBeats: 0.94, midi: 69, string: 2, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', tip: '过弦至 2弦 A 空弦（440 Hz 标准音高）' },
      { id: 'vg-9', startBeat: 9, durationBeats: 0.94, midi: 71, string: 2, semitoneOffset: 2, position: 1, leftFinger: 1, bowDirection: 'up' },
      { id: 'vg-10', startBeat: 10, durationBeats: 0.94, midi: 72, string: 2, semitoneOffset: 3, position: 1, leftFinger: 2, bowDirection: 'down', tip: '2弦低 2指紧靠 1指按还原 C5，准备向上换把！' },
      { id: 'vg-11', startBeat: 11, durationBeats: 0.94, midi: 74, string: 2, semitoneOffset: 5, position: 3, leftFinger: 1, bowDirection: 'up', shift: 'up', tip: '★ 关键换把（I→III 把位）：左手拇指随手掌整块上移，1指接管 2弦 D5！' },
      // Bar 4: E string in Pos III (E5=1? No: A string 2指 E5 -> E string Pos III: A5? Let's stay clean G5 top: E5(A2)->F#5(A3)->G5(A4) or E string Pos III! Wait: E string open is 76! So E5=76(A弦2指 in Pos III), F#5=78(A弦3指 in Pos III), G5=79(A弦4指 in Pos III -> or E string Pos I 1-2! Let's play A弦 Pos III 1=D5, 2=E5, 3=F#5, 4=G5!))
      { id: 'vg-12', startBeat: 12, durationBeats: 0.94, midi: 76, string: 2, semitoneOffset: 7, position: 3, leftFinger: 2, bowDirection: 'down', tip: '留在第 III 把位：2弦 2指按 E5（与 1弦空弦同高，可借双音验音准！）' },
      { id: 'vg-13', startBeat: 13, durationBeats: 0.94, midi: 78, string: 2, semitoneOffset: 9, position: 3, leftFinger: 3, bowDirection: 'up', tip: '第 III 把位 2弦高 3指按 F#5，指距比低把位更紧密（遵循梅森对数律）' },
      { id: 'vg-14', startBeat: 14, durationBeats: 1.9, midi: 79, string: 2, semitoneOffset: 10, position: 3, leftFinger: 4, bowDirection: 'down', articulation: 'legato', tip: '第 III 把位 2弦 4指轻贴 3指奏响双八度顶点 G5，Π 全弓拉满收束！' },
    ],
  },
  {
    id: 'violin-vivaldi-am',
    title: '维瓦尔第《a 小调协奏曲 Op.3 No.6》第一乐章主题',
    subtitle: '央音/上音考级与附中高频曲目 · 明快分弓与三弦快速切弦实演',
    instrument: 'violin',
    gradeTag: 'G4–G7 巴洛克小提琴名段',
    bpm: 104,
    timeSignature: [4, 4],
    totalBeats: 16,
    teacherIntro:
      '巴洛克协奏曲的灵魂在于饱满利落的分弓（Detaché）与干脆的过弦！注意第 1 拍 E 弦 3指 A5 下弓果断起音，以及 2–3 弦间的紧凑八分音符交替。',
    pedagogyFocus: '巴洛克分弓颗粒感 · A/E 弦快速切弦 · a 小调主属琶音骨架',
    violinEvents: [
      // Bar 1: Iconic opening A4(0) - C5(2) - E5(0) - A5(3) | E5 - C5 - A4 - E4
      { id: 'viv-0', startBeat: 0, durationBeats: 0.92, midi: 69, string: 2, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', articulation: 'detache', tip: 'a 小调主音 A4（2弦空弦）：中下弓 Π 下弓饱满切入，展现巴洛克协奏曲气势！' },
      { id: 'viv-1', startBeat: 1, durationBeats: 0.46, midi: 72, string: 2, semitoneOffset: 3, position: 1, leftFinger: 2, bowDirection: 'up', articulation: 'staccato', tip: '2弦低 2指 C5，V 上弓短促弹性推进' },
      { id: 'viv-2', startBeat: 1.5, durationBeats: 0.46, midi: 76, string: 1, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', articulation: 'detache', tip: '敏捷落臂切入 1弦 E5 空弦' },
      { id: 'viv-3', startBeat: 2, durationBeats: 0.92, midi: 81, string: 1, semitoneOffset: 5, position: 1, leftFinger: 3, bowDirection: 'up', articulation: 'detache', tip: '1弦 3指 A5（高八度主音），音头清亮不压死琴弦' },
      { id: 'viv-4', startBeat: 3, durationBeats: 0.46, midi: 79, string: 1, semitoneOffset: 3, position: 1, leftFinger: 2, bowDirection: 'down', articulation: 'detache' },
      { id: 'viv-5', startBeat: 3.5, durationBeats: 0.46, midi: 77, string: 1, semitoneOffset: 1, position: 1, leftFinger: 1, bowDirection: 'up', articulation: 'detache', tip: '1弦低 1指按还原 F5（紧靠弦枕！）' },

      // Bar 2: E5(0) - D5(3 on A) - C5(2) - B4(1) | A4(0) - G#4(3 on D) - A4 - B4
      { id: 'viv-6', startBeat: 4, durationBeats: 0.46, midi: 76, string: 1, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', articulation: 'detache', tip: '第 2 小节顺阶下行：1弦 E5 → 2弦 3指 D5 流畅过弦' },
      { id: 'viv-7', startBeat: 4.5, durationBeats: 0.46, midi: 74, string: 2, semitoneOffset: 5, position: 1, leftFinger: 3, bowDirection: 'up', articulation: 'detache' },
      { id: 'viv-8', startBeat: 5, durationBeats: 0.46, midi: 72, string: 2, semitoneOffset: 3, position: 1, leftFinger: 2, bowDirection: 'down', articulation: 'detache' },
      { id: 'viv-9', startBeat: 5.5, durationBeats: 0.46, midi: 71, string: 2, semitoneOffset: 2, position: 1, leftFinger: 1, bowDirection: 'up', articulation: 'detache' },
      { id: 'viv-10', startBeat: 6, durationBeats: 0.92, midi: 69, string: 2, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', articulation: 'detache', tip: '落回 2弦 A 空弦，右手准备切 3弦演奏和声小调导音 G#4' },
      { id: 'viv-11', startBeat: 7, durationBeats: 0.92, midi: 68, string: 3, semitoneOffset: 6, position: 1, leftFinger: 3, bowDirection: 'up', articulation: 'detache', tip: '★ 关键调性音：3弦高 3指升 G（G#4），制造强烈回归 A 的属功能张力！' },

      // Bar 3: Shift into 3rd position heroic phrase (A4 -> C5 -> E5 -> A5 -> B5 -> C6)
      { id: 'viv-12', startBeat: 8, durationBeats: 0.46, midi: 69, string: 2, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', articulation: 'detache', tip: '第 3 小节借 2弦空弦准备上行冲击第 III 把位！' },
      { id: 'viv-13', startBeat: 8.5, durationBeats: 0.46, midi: 72, string: 2, semitoneOffset: 3, position: 1, leftFinger: 2, bowDirection: 'up', articulation: 'detache' },
      { id: 'viv-14', startBeat: 9, durationBeats: 0.46, midi: 76, string: 1, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', articulation: 'detache' },
      { id: 'viv-15', startBeat: 9.5, durationBeats: 0.46, midi: 81, string: 1, semitoneOffset: 5, position: 3, leftFinger: 1, bowDirection: 'up', shift: 'up', articulation: 'detache', tip: '★ I→III 把位换把：1指精准落 1弦 A5，打开高把位辉煌音色！' },
      { id: 'viv-16', startBeat: 10, durationBeats: 0.92, midi: 83, string: 1, semitoneOffset: 7, position: 3, leftFinger: 2, bowDirection: 'down', articulation: 'legato', slurGroup: 'viv-slur1', tip: '第 III 把位 1弦 2指 B5 → 3指 C6 同弓连奏（Legato Slur）！' },
      { id: 'viv-17', startBeat: 11, durationBeats: 0.92, midi: 84, string: 1, semitoneOffset: 8, position: 3, leftFinger: 3, bowDirection: 'down', articulation: 'legato', slurGroup: 'viv-slur1' },

      // Bar 4: Cadence resolution down to Pos I A4 -> E5 -> A4
      { id: 'viv-18', startBeat: 12, durationBeats: 0.46, midi: 83, string: 1, semitoneOffset: 7, position: 3, leftFinger: 2, bowDirection: 'up', articulation: 'detache', tip: '第 4 小节高把位回落，准备滑回第 I 把位终止' },
      { id: 'viv-19', startBeat: 12.5, durationBeats: 0.46, midi: 81, string: 1, semitoneOffset: 5, position: 3, leftFinger: 1, bowDirection: 'down', articulation: 'detache' },
      { id: 'viv-20', startBeat: 13, durationBeats: 0.46, midi: 80, string: 1, semitoneOffset: 4, position: 1, leftFinger: 2, bowDirection: 'up', shift: 'down', articulation: 'detache', tip: '★ III→I 顺势回把：1弦高 2指 G#5 导音指向高音主音 A5！' },
      { id: 'viv-21', startBeat: 13.5, durationBeats: 0.46, midi: 76, string: 1, semitoneOffset: 0, position: 1, leftFinger: 0, bowDirection: 'down', articulation: 'detache' },
      { id: 'viv-22', startBeat: 14, durationBeats: 1.9, midi: 81, string: 1, semitoneOffset: 5, position: 1, leftFinger: 3, bowDirection: 'up', articulation: 'legato', tip: '饱满收束于 1弦 3指 A5，全弓舒展收尾！' },
    ],
  },
];

// ============================================================================
// 6. LIVE PROGRAMMABLE SCORE COMPILER (User text -> Auto-Solved Fingering IR)
// ============================================================================

const NOTE_TOKEN_MAP: Record<string, number> = {
  c: 0, 'c#': 1, db: 1, d: 2, 'd#': 3, eb: 3, e: 4, f: 5, 'f#': 6, gb: 6,
  g: 7, 'g#': 8, ab: 8, a: 9, 'a#': 10, bb: 10, b: 11,
  do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11,
};

/**
 * Parses conservatory note tokens (e.g. "c1 d1 e1 f1 g1:2" or "C4 E4 G4 C5" or "Do Mi Sol")
 * into MIDI + duration sequence.
 */
export function parseProgrammableScoreText(input: string): Array<{ midi: number; beats: number }> {
  const tokens = input
    .trim()
    .split(/[\s,，|]+/)
    .filter(Boolean);

  const parsed: Array<{ midi: number; beats: number }> = [];

  for (const raw of tokens) {
    const [pitchPart, durPart] = raw.split(':');
    const beats = durPart && Number.isFinite(Number(durPart)) ? Math.max(0.25, Math.min(4, Number(durPart))) : 1;
    const lower = pitchPart.toLowerCase();

    // Helmholtz Chinese conservatory style: c1 = C4 (60), c2 = C5 (72), c = C3 (48)
    const helmholtz = /^([a-g][#b]?)([1-4])$/.exec(lower);
    const scientific = /^([A-G][#b]?)([2-7])$/.exec(pitchPart);
    const solfege = /^(do|re|mi|fa|sol|la|si)([1-2])?$/.exec(lower);

    let midi: number | null = null;
    if (scientific) {
      const pc = NOTE_TOKEN_MAP[scientific[1].toLowerCase()];
      const oct = Number(scientific[2]);
      if (pc !== undefined) midi = (oct + 1) * 12 + pc;
    } else if (helmholtz) {
      const pc = NOTE_TOKEN_MAP[helmholtz[1]];
      const hOct = Number(helmholtz[2]); // c1 -> C4 (octave 4)
      if (pc !== undefined) midi = (hOct + 4) * 12 + pc;
    } else if (solfege) {
      const pc = NOTE_TOKEN_MAP[solfege[1]];
      const oct = solfege[2] ? Number(solfege[2]) + 3 : 4;
      if (pc !== undefined) midi = (oct + 1) * 12 + pc;
    } else if (NOTE_TOKEN_MAP[lower] !== undefined) {
      midi = 60 + NOTE_TOKEN_MAP[lower];
    }

    if (midi !== null) {
      parsed.push({ midi: Math.max(40, Math.min(96, midi)), beats });
    }
  }

  return parsed;
}

/**
 * Compiles arbitrary user-entered notation into a complete executable TeacherScoreProgram
 * with automatically solved conservatory fingerings!
 */
export function compileCustomTeacherProgram(
  scriptText: string,
  instrument: InstrumentMode,
  bpm = 84,
): TeacherScoreProgram {
  const parsed = parseProgrammableScoreText(scriptText);
  const safeNotes =
    parsed.length > 0
      ? parsed
      : [
          { midi: 60, beats: 1 },
          { midi: 62, beats: 1 },
          { midi: 64, beats: 1 },
          { midi: 65, beats: 1 },
          { midi: 67, beats: 1 },
          { midi: 69, beats: 1 },
          { midi: 71, beats: 1 },
          { midi: 72, beats: 1 },
        ];

  let cursor = 0;

  if (instrument === 'piano') {
    const midis = safeNotes.map((n) => Math.max(PIANO_MIN_MIDI, Math.min(PIANO_MAX_MIDI, n.midi)));
    const solved = solvePianoFingering(midis, 'R');
    const pianoEvents: PianoNoteEvent[] = safeNotes.map((n, idx) => {
      const ev: PianoNoteEvent = {
        id: `custom-p-${idx}`,
        startBeat: cursor,
        durationBeats: Math.max(0.2, n.beats * 0.94),
        midi: midis[idx],
        hand: 'R',
        finger: solved[idx].finger,
        crossing: solved[idx].crossing,
        tip:
          solved[idx].crossing === 'thumb-under'
            ? `自动求解穿指：1 指从下方穿入 ${midiToNoteName(midis[idx])}`
            : solved[idx].crossing === 'finger-over'
              ? `自动求解跨指：${solved[idx].finger} 指跨过 1 指落 ${midiToNoteName(midis[idx])}`
              : `Viterbi 自动规划：右手 ${solved[idx].finger} 指弹奏 ${midiToNoteName(midis[idx])}`,
      };
      cursor += n.beats;
      return ev;
    });

    return {
      id: 'custom-program-piano',
      title: '自定义编程演示（自动指法求解）',
      subtitle: '实时乐谱编译 → 动态规划 Viterbi 1-5 指法求解 → 60fps 关节手驱动',
      instrument: 'piano',
      gradeTag: '可编程引擎实时生成',
      bpm,
      timeSignature: [4, 4],
      totalBeats: Math.max(4, cursor),
      teacherIntro: '已根据你的自定义乐谱自动运行 Viterbi 指法求解器，现由林汐老师按最优学院派指法实时示范！',
      pedagogyFocus: '实时自动指法规划 · 任意乐谱可编程演示',
      pianoEvents,
    };
  }

  if (instrument === 'violin') {
    const violinInputs: ViolinInputNote[] = safeNotes.map((n) => {
      const item: ViolinInputNote = {
        midi: n.midi,
        startBeat: cursor,
        durationBeats: Math.max(0.22, n.beats * 0.94),
      };
      cursor += n.beats;
      return item;
    });
    const violinEvents = solveViolinFingering(violinInputs);
    return {
      id: 'custom-program-violin',
      title: '自定义编程小提琴演示（自动把位与弓法求解）',
      subtitle: '实时乐谱编译 → 4 弦 I–V 把位 Viterbi 求解 → 左手按音 + 右手 Π/V 运弓驱动',
      instrument: 'violin',
      gradeTag: '可编程引擎实时生成',
      bpm,
      timeSignature: [4, 4],
      totalBeats: Math.max(4, cursor),
      teacherIntro: '已自动完成 G-D-A-E 四弦选弦、I–V 把位换把规划与 Π/V 运弓编排，请观察无品指板的精确按弦音点！',
      pedagogyFocus: '4 弦最小过弦与换把求解 · Π/V 自动弓法编排',
      violinEvents,
    };
  }

  // Guitar compilation
  const rawGuitar = solveGuitarFingering(safeNotes.map((n) => n.midi));
  const guitarEvents: GuitarNoteEvent[] = rawGuitar.map((g, idx) => {
    const dur = safeNotes[idx].beats;
    const ev: GuitarNoteEvent = {
      ...g,
      startBeat: cursor,
      durationBeats: Math.max(0.25, dur * 0.94),
    };
    cursor += dur;
    return ev;
  });

  return {
    id: 'custom-program-guitar',
    title: '自定义编程吉他演示（自动把位与拨弦求解）',
    subtitle: '实时乐谱编译 → 6 弦 12 品最小换把求解 → 左手按品 + 右手 p-i-m-a 驱动',
    instrument: 'guitar',
    gradeTag: '可编程引擎实时生成',
    bpm,
    timeSignature: [4, 4],
    totalBeats: Math.max(4, cursor),
    teacherIntro: '已自动计算 6 弦 12 品最小换把指法与右手 p-i-m-a 分工，请观察左手按在品丝后方 72% 处的精确落点！',
    pedagogyFocus: '6 弦 12 品自动把位求解 · p-i-m-a 拨弦自动分配',
    guitarEvents,
  };
}
