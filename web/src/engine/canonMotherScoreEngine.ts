/**
 * OpusCore AI — Canon Mother Score Engine (V1 Deterministic Score + Instrument Edition)
 *
 * Architecture designed for clean V1 -> V2 evolution:
 *   - Layer 1 (Immutable Contract): CanonMotherScore defines the shared 8-chord harmonic
 *     convergence points (I - V - vi - iii - IV - I - IV - V), barline timing grid,
 *     event-level anticipation/ties, and key signature (C major starter / D major Urtext).
 *   - Layer 2 (Pluggable Provider): CanonStemProvider produces scheduled notes per layer.
 *     V1 ships deterministic conservatory score providers; V2 can plug in AI-generated
 *     MIDI/audio stem providers obeying the exact same CanonMotherScore contract.
 */

import {
  computeConsonanceIndex,
  midiToNoteName,
} from './musicTheory';
import {
  MIXER_LAYERS,
  type CardStarLevel,
  type GrammarTraitBadge,
  type MixerInstrumentId,
  type MixerLayerId,
  type MixPracticePhase,
  type ResolvedEnsemblePlan,
  type ScheduledMixerEvent,
  type WorkMelodyNote,
} from './ensembleRulesEngine';

export type CanonKeyId = 'C' | 'D';
export type CanonActId = 1 | 2;
export type CanonRhythmTimingMode = 'on_beat' | 'anticipation';
export type CanonBassRouteId = 'baroque' | 'passing_convergence' | 'pentatonic_drone';
export type CanonOffsetBeats = 0 | 2 | 16; // 0=unison, +2=misalign clash (research exp 3), +16=strict 1-round Canon!
export type CanonStemSourceKind = 'score_rule' | 'ai_generated';

export interface CanonHarmonyEvent {
  index: number; // 0..7 within a 4-bar (16-beat) round
  round: 1 | 2;
  measureInRound: number; // 1..4
  roman: string;
  chordSymbol: string; // e.g. 'C', 'G', 'Am' or 'D', 'A', 'Bm'
  functionTag: 'T' | 'S' | 'D';
  /** Start beat relative to round start [0, 16) — may start at x.5 for anticipation */
  startBeat: number;
  durationBeats: number;
  /** True when the chord anticipates an upcoming barline and ties across it */
  tiesAcrossBarline?: boolean;
  rootMidi: number; // bass register (C major base: C3=48 .. E2=40)
  chordMidis: number[]; // treble/mid register triad
}

export interface CanonMotherScore {
  id: 'pachelbel_canon';
  key: CanonKeyId;
  keySignature: number; // 0 for C, 2 for D
  transposeSemitones: number; // 0 for C, +2 for D
  act: CanonActId;
  bpm: number;
  timeSignature: [number, number];
  beatsPerBar: number;
  roundBeats: number; // 16 beats = 4 bars = one full 8-chord ground bass round
  totalBeats: number; // 32 beats = 8 bars = two rounds (enables true 2-voice strict Canon!)
  timingMode: CanonRhythmTimingMode;
  bassRoute: CanonBassRouteId;
  harmonyEvents: CanonHarmonyEvent[]; // 16 events across the 2 rounds (8 per round)
}

export interface CanonLayerSlotConfig {
  enabled: boolean;
  instrument: MixerInstrumentId;
  stars: CardStarLevel;
  styleTag: 'baroque' | 'classical' | 'gufeng' | 'pop' | 'choral';
  sourceKind: CanonStemSourceKind;
}

export interface CanonMixState {
  key: CanonKeyId;
  act: CanonActId;
  bpm: number;
  timingMode: CanonRhythmTimingMode;
  bassRoute: CanonBassRouteId;
  /** Circular beat offset applied to Counterpoint/Harmony layer (0 / +2 clash / +16 strict Canon) */
  canonOffsetBeats: CanonOffsetBeats;
  phase: MixPracticePhase;
  layers: Record<MixerLayerId, CanonLayerSlotConfig>;
  mutedLayers: MixerLayerId[];
  soloLayer: MixerLayerId | null;
}

/**
 * Pluggable stem provider interface:
 * V1 uses deterministic conservatory score rules; V2 AI generator plugs in cleanly here.
 */
export interface CanonStemProvider {
  readonly id: string;
  readonly sourceKind: CanonStemSourceKind;
  readonly label: string;
  generateLayerEvents(
    mother: CanonMotherScore,
    layer: MixerLayerId,
    config: CanonLayerSlotConfig,
    canonOffsetBeats: CanonOffsetBeats,
  ): ScheduledMixerEvent[];
}

export interface CanonPresetSpec {
  id: string;
  label: string;
  subtitle: string;
  badge: string;
  state: CanonMixState;
}

export interface CanonInstrumentChoice {
  id: MixerInstrumentId;
  name: string;
  shortName: string;
  defaultStyle: CanonLayerSlotConfig['styleTag'];
  badge: string;
}

export const CANON_LAYER_INSTRUMENTS: Record<MixerLayerId, readonly CanonInstrumentChoice[]> = {
  melody: [
    { id: 'violin', name: '独奏小提琴', shortName: '小提琴', defaultStyle: 'baroque', badge: '巴洛克原典' },
    { id: 'piano', name: '音乐厅钢琴', shortName: '钢琴', defaultStyle: 'classical', badge: '古典清晰' },
    { id: 'guzheng', name: '丝竹古筝', shortName: '古筝', defaultStyle: 'gufeng', badge: '国风五声' },
    { id: 'flute', name: '交响长笛', shortName: '长笛', defaultStyle: 'baroque', badge: '木管抒情' },
    { id: 'vocal', name: '学院童声', shortName: '童声', defaultStyle: 'choral', badge: '视唱示范' },
  ],
  harmony: [
    { id: 'piano', name: '钢琴 · 织体/阿尔贝蒂', shortName: '钢琴', defaultStyle: 'classical', badge: '古典和声' },
    { id: 'violin', name: '小提琴二声部（卡农追逐）', shortName: '小提琴', defaultStyle: 'baroque', badge: '严格复调' },
    { id: 'guitar', name: '古典尼龙吉他', shortName: '吉他', defaultStyle: 'pop', badge: '分解琶音' },
    { id: 'guzheng', name: '古筝和声呼应', shortName: '古筝', defaultStyle: 'gufeng', badge: '五声空五度' },
    { id: 'vocal', name: '人声和声铺底', shortName: '人声', defaultStyle: 'choral', badge: '四声部合唱' },
  ],
  bass: [
    { id: 'piano', name: '钢琴低音支柱', shortName: '钢琴低音', defaultStyle: 'baroque', badge: '通奏低音' },
    { id: 'guitar', name: '吉他根音贝斯', shortName: '吉他低音', defaultStyle: 'pop', badge: '民谣低音' },
    { id: 'guzheng', name: '古筝低音托底', shortName: '古筝低音', defaultStyle: 'gufeng', badge: '宫徵持续' },
  ],
  extra: [
    { id: 'percussion', name: '学院轻打击乐', shortName: '节拍鼓组', defaultStyle: 'pop', badge: '强弱拍/切分' },
    { id: 'flute', name: '高八度长笛回声', shortName: '长笛色彩', defaultStyle: 'baroque', badge: '高音装饰' },
    { id: 'guzheng', name: '古筝清角偏音点缀', shortName: '古筝点缀', defaultStyle: 'gufeng', badge: '偏音润饰' },
  ],
};

export const CANON_STAR_DESCRIPTIONS: Record<MixerLayerId, Record<CardStarLevel, string>> = {
  melody: {
    1: '二分音符骨干（帕赫贝尔主题 A）',
    2: '四分音符歌唱进行（主题 A → B）',
    3: '八分音符巴洛克穿花华彩',
  },
  harmony: {
    1: '柱式三和弦骨架（清晰听级数）',
    2: '阿尔贝蒂 / p-i-m-a 分解织体',
    3: '严格卡农二声部追逐复调',
  },
  bass: {
    1: '每和弦根音二分音符（通奏低音）',
    2: '根音 + 纯五度推进脉冲',
    3: '带过门走句的立体低音线',
  },
  extra: {
    1: '4/4 标准强弱拍轻脉冲',
    2: '弱拍切分 / 提前半拍律动呼应',
    3: '十六分细分立体室乐呼吸',
  },
};

interface BaseCanonChord {
  roman: string;
  cSymbol: string;
  dSymbol: string;
  functionTag: 'T' | 'S' | 'D';
  rootMidiC: number;
  chordMidisC: number[];
}

const CANON_8_CHORDS: readonly BaseCanonChord[] = [
  { roman: 'I', cSymbol: 'C', dSymbol: 'D', functionTag: 'T', rootMidiC: 48, chordMidisC: [60, 64, 67] },
  { roman: 'V', cSymbol: 'G', dSymbol: 'A', functionTag: 'D', rootMidiC: 43, chordMidisC: [59, 62, 67] },
  { roman: 'vi', cSymbol: 'Am', dSymbol: 'Bm', functionTag: 'T', rootMidiC: 45, chordMidisC: [60, 64, 69] },
  { roman: 'iii', cSymbol: 'Em', dSymbol: 'F#m', functionTag: 'T', rootMidiC: 40, chordMidisC: [59, 64, 67] },
  { roman: 'IV', cSymbol: 'F', dSymbol: 'G', functionTag: 'S', rootMidiC: 41, chordMidisC: [60, 65, 69] },
  { roman: 'I', cSymbol: 'C', dSymbol: 'D', functionTag: 'T', rootMidiC: 48, chordMidisC: [60, 64, 67] },
  { roman: 'IV', cSymbol: 'F', dSymbol: 'G', functionTag: 'S', rootMidiC: 41, chordMidisC: [60, 65, 69] },
  { roman: 'V', cSymbol: 'G', dSymbol: 'A', functionTag: 'D', rootMidiC: 43, chordMidisC: [59, 62, 67] },
];

/**
 * Builds the canonical 8-bar (32-beat, two 4-bar rounds) Canon Mother Score contract.
 * Supports event-level anticipation (even-indexed chords entering 0.5 beat early and tying across beats/barlines).
 */
export function buildCanonMotherScore(
  state: Pick<CanonMixState, 'key' | 'act' | 'bpm' | 'timingMode' | 'bassRoute'>,
): CanonMotherScore {
  const transpose = state.key === 'D' ? 2 : 0;
  const roundBeats = 16;
  const totalBeats = 32;
  const harmonyEvents: CanonHarmonyEvent[] = [];

  for (let round = 0; round < 2; round += 1) {
    const roundOffset = round * roundBeats;
    CANON_8_CHORDS.forEach((ch, idx) => {
      const baseStart = idx * 2;
      const isEvenChord = idx % 2 === 1; // chords 1(V), 3(iii), 5(I), 7(V)
      let startBeat = baseStart;
      let durationBeats = 2;
      let tiesAcrossBarline = false;

      if (state.timingMode === 'anticipation') {
        // Classic modern push: chords 2, 4, 6, 8 enter 0.5 beat early (beat 1.5, 5.5, 9.5, 13.5)
        // AND chord 0 of Round 2 anticipates bar 5 by 0.5 beat across the barline!
        if (isEvenChord) {
          startBeat = baseStart - 0.5;
          durationBeats = 2.5;
          // Last chord (idx 7) shortened by 0.5 ONLY on round 0 to leave room for bar 5's anticipated tonic at beat 15.5;
          // Round 2's final chord (29.5 + 2.5 = 32.0) fills cleanly through the end of the 32-beat loop.
          if (idx === 7 && round === 0) {
            durationBeats = 2.0;
          }
        } else {
          // Odd chords shorten to 1.5 beats to leave room for the anticipated even chord
          if (idx === 0 && round === 1) {
            startBeat = -0.5;
            durationBeats = 2.0;
            tiesAcrossBarline = true;
          } else {
            durationBeats = 1.5;
          }
        }
      }

      const absStart = (roundOffset + startBeat + totalBeats) % totalBeats;
      harmonyEvents.push({
        index: idx,
        round: (round + 1) as 1 | 2,
        measureInRound: Math.floor(idx / 2) + 1,
        roman: ch.roman,
        chordSymbol: state.key === 'D' ? ch.dSymbol : ch.cSymbol,
        functionTag: ch.functionTag,
        startBeat: absStart,
        durationBeats,
        tiesAcrossBarline,
        rootMidi: ch.rootMidiC + transpose,
        chordMidis: ch.chordMidisC.map((m) => m + transpose),
      });
    });
  }

  harmonyEvents.sort((a, b) => a.startBeat - b.startBeat);

  return {
    id: 'pachelbel_canon',
    key: state.key,
    keySignature: state.key === 'D' ? 2 : 0,
    transposeSemitones: transpose,
    act: state.act,
    bpm: Math.max(56, Math.min(144, Math.round(state.bpm))),
    timeSignature: [4, 4],
    beatsPerBar: 4,
    roundBeats,
    totalBeats,
    timingMode: state.timingMode,
    bassRoute: state.bassRoute,
    harmonyEvents,
  };
}

/**
 * Resolves which Canon chord index (0..7) is actively sounding at `currentBeat`,
 * honoring event-level anticipation boundaries (e.g. beats 1.5, 5.5, 15.5).
 */
export function getActiveCanonChordIndex(
  mother: CanonMotherScore,
  currentBeat: number,
): number {
  const norm = ((currentBeat % mother.totalBeats) + mother.totalBeats) % mother.totalBeats;
  const active = mother.harmonyEvents.find(
    (ev) => norm >= ev.startBeat - 1e-4 && norm < ev.startBeat + ev.durationBeats - 1e-4,
  );
  if (active) return active.index;
  return Math.floor((norm % mother.roundBeats) / 2) % 8;
}

/**
 * Generates authentic Pachelbel Canon melody lines in C major (transposed cleanly to D major).
 * Round 1 (bars 1-4) = Theme A; Round 2 (bars 5-8) = Theme B.
 * Both rounds harmonize strictly with one another when offset by +16 beats (4 bars)!
 */
function buildCanonMelodyTemplate(
  stars: CardStarLevel,
  style: CanonLayerSlotConfig['styleTag'],
  transpose: number,
): WorkMelodyNote[] {
  const t = (m: number) => m + transpose;

  // Chinese Gu Feng pentatonic overlay over Canon (omits half-step tension, keeps authentic pentatonic contour,
  // with subtle Qingjue F passing highlight on 3★!)
  if (style === 'gufeng') {
    const round1: WorkMelodyNote[] = [
      { midi: t(76), startBeat: 0, durationBeats: 2, measure: 1, label: '角 E', highlight: 'tonic' },
      { midi: t(74), startBeat: 2, durationBeats: 2, measure: 1, label: '商 D' },
      { midi: t(72), startBeat: 4, durationBeats: 2, measure: 2, label: '宫 C', highlight: 'tonic' },
      { midi: t(67), startBeat: 6, durationBeats: 2, measure: 2, label: '徵 G' },
      { midi: t(69), startBeat: 8, durationBeats: 2, measure: 3, label: '羽 A' },
      { midi: t(67), startBeat: 10, durationBeats: 2, measure: 3, label: '徵 G' },
      { midi: t(69), startBeat: 12, durationBeats: 2, measure: 4, label: '羽 A' },
      { midi: t(74), startBeat: 14, durationBeats: 2, measure: 4, label: '商 D' },
    ];
    if (stars === 1) {
      return [
        ...round1,
        ...round1.map((n) => ({ ...n, startBeat: n.startBeat + 16, measure: n.measure + 4 })),
      ];
    }
    const round2: WorkMelodyNote[] = [
      { midi: t(76), startBeat: 16, durationBeats: 1, measure: 5, label: '角' },
      { midi: t(79), startBeat: 17, durationBeats: 1, measure: 5, label: '徵' },
      { midi: t(74), startBeat: 18, durationBeats: 1.5, measure: 5, label: '商' },
      { midi: t(76), startBeat: 19.5, durationBeats: 0.5, measure: 5 },
      { midi: t(72), startBeat: 20, durationBeats: 1, measure: 6, label: '宫', highlight: 'tonic' },
      { midi: t(69), startBeat: 21, durationBeats: 1, measure: 6, label: '羽' },
      { midi: t(67), startBeat: 22, durationBeats: 2, measure: 6, label: '徵' },
      { midi: t(69), startBeat: 24, durationBeats: 1, measure: 7, label: '羽' },
      {
        midi: t(stars === 3 ? 65 : 67),
        startBeat: 25,
        durationBeats: 1,
        measure: 7,
        label: stars === 3 ? '清角' : '徵',
        highlight: stars === 3 ? 'pianYin' : 'normal',
      },
      { midi: t(64), startBeat: 26, durationBeats: 1, measure: 7, label: '角' },
      { midi: t(67), startBeat: 27, durationBeats: 1, measure: 7, label: '徵' },
      { midi: t(69), startBeat: 28, durationBeats: 1, measure: 8, label: '羽' },
      { midi: t(72), startBeat: 29, durationBeats: 1, measure: 8, label: '宫' },
      { midi: t(74), startBeat: 30, durationBeats: 2, measure: 8, label: '商→归宫' },
    ];
    return [...round1, ...round2];
  }

  // Classic Pachelbel Theme A (Bars 1-4: E5 - D5 - C5 - B4 - A4 - G4 - A4 - B4)
  const themeA: WorkMelodyNote[] = [
    { midi: t(76), startBeat: 0, durationBeats: 2, measure: 1, label: 'I 三音', highlight: 'tonic' },
    { midi: t(74), startBeat: 2, durationBeats: 2, measure: 1, label: 'V 五音' },
    { midi: t(72), startBeat: 4, durationBeats: 2, measure: 2, label: 'vi 三音' },
    { midi: t(71), startBeat: 6, durationBeats: 2, measure: 2, label: 'iii 五音' },
    { midi: t(69), startBeat: 8, durationBeats: 2, measure: 3, label: 'IV 三音' },
    { midi: t(67), startBeat: 10, durationBeats: 2, measure: 3, label: 'I 五音' },
    { midi: t(69), startBeat: 12, durationBeats: 2, measure: 4, label: 'IV 三音' },
    { midi: t(71), startBeat: 14, durationBeats: 2, measure: 4, label: 'V 导音', highlight: 'pianYin' },
  ];

  // Classic Pachelbel Theme B (Bars 5-8: strictly consonant quarter-note counterpoint against Theme A!)
  const themeB: WorkMelodyNote[] = [
    { midi: t(72), startBeat: 16, durationBeats: 1, measure: 5, label: 'I', highlight: 'tonic' },
    { midi: t(76), startBeat: 17, durationBeats: 1, measure: 5 },
    { midi: t(67), startBeat: 18, durationBeats: 1, measure: 5, label: 'V' },
    { midi: t(71), startBeat: 19, durationBeats: 1, measure: 5 },
    { midi: t(69), startBeat: 20, durationBeats: 1, measure: 6, label: 'vi' },
    { midi: t(72), startBeat: 21, durationBeats: 1, measure: 6 },
    { midi: t(67), startBeat: 22, durationBeats: 1, measure: 6, label: 'iii' },
    { midi: t(64), startBeat: 23, durationBeats: 1, measure: 6 },
    { midi: t(65), startBeat: 24, durationBeats: 1, measure: 7, label: 'IV' },
    { midi: t(72), startBeat: 25, durationBeats: 1, measure: 7 },
    { midi: t(64), startBeat: 26, durationBeats: 1, measure: 7, label: 'I' },
    { midi: t(76), startBeat: 27, durationBeats: 1, measure: 7 },
    { midi: t(65), startBeat: 28, durationBeats: 1, measure: 8, label: 'IV' },
    { midi: t(72), startBeat: 29, durationBeats: 1, measure: 8 },
    { midi: t(67), startBeat: 30, durationBeats: 1, measure: 8, label: 'V' },
    { midi: t(74), startBeat: 31, durationBeats: 1, measure: 8 },
  ];

  if (stars === 1) {
    // 1★: Pure half-note Theme A across both rounds (cleanest sight-reading entry for G1-G2)
    return [
      ...themeA,
      ...themeA.map((n) => ({ ...n, startBeat: n.startBeat + 16, measure: n.measure + 4 })),
    ];
  }

  if (stars === 2) {
    return [...themeA, ...themeB];
  }

  // 3★: Round 1 = iconic running 8th-note Pachelbel diminution; Round 2 = Theme B counterpoint
  const runningPatterns: Array<{ skeleton: number; lower: number; pass: number; chordIdx: number }> = [
    { skeleton: 76, lower: 72, pass: 74, chordIdx: 0 }, // I: E C D E
    { skeleton: 74, lower: 71, pass: 72, chordIdx: 1 }, // V: D B C D
    { skeleton: 72, lower: 69, pass: 71, chordIdx: 2 }, // vi: C A B C
    { skeleton: 71, lower: 67, pass: 69, chordIdx: 3 }, // iii: B G A B
    { skeleton: 69, lower: 65, pass: 67, chordIdx: 4 }, // IV: A F G A
    { skeleton: 67, lower: 64, pass: 65, chordIdx: 5 }, // I: G E F G
    { skeleton: 69, lower: 65, pass: 67, chordIdx: 6 }, // IV: A F G A
    { skeleton: 71, lower: 67, pass: 69, chordIdx: 7 }, // V: B G A B
  ];
  const themeC: WorkMelodyNote[] = [];
  runningPatterns.forEach((p, idx) => {
    const baseBeat = idx * 2;
    const measure = Math.floor(idx / 2) + 1;
    themeC.push(
      { midi: t(p.skeleton), startBeat: baseBeat, durationBeats: 0.5, measure, label: idx === 0 ? '华彩' : undefined, highlight: idx === 0 ? 'tonic' : 'normal' },
      { midi: t(p.lower), startBeat: baseBeat + 0.5, durationBeats: 0.5, measure },
      { midi: t(p.pass), startBeat: baseBeat + 1, durationBeats: 0.5, measure },
      { midi: t(p.skeleton), startBeat: baseBeat + 1.5, durationBeats: 0.5, measure },
    );
  });

  return [...themeC, ...themeB];
}

function clampRegister(midi: number, inst: MixerInstrumentId, layer: MixerLayerId): number {
  let m = Math.round(midi);
  const bounds: Record<MixerInstrumentId, [number, number]> = {
    piano: layer === 'bass' ? [36, 58] : [52, 86],
    violin: [55, 88],
    guitar: layer === 'bass' ? [40, 56] : [48, 76],
    guzheng: layer === 'bass' ? [43, 60] : [52, 84],
    flute: [60, 88],
    vocal: [55, 79],
    percussion: [48, 84],
  };
  const [lo, hi] = bounds[inst];
  while (m < lo) m += 12;
  while (m > hi) m -= 12;
  return m;
}

/**
 * V1 Deterministic Score Provider for the Canon Mother Score.
 * Every generated event obeys the CanonMotherScore harmonic grid, anticipation timing,
 * bass convergence route, and circular Canon offset.
 */
export const deterministicCanonScoreProvider: CanonStemProvider = {
  id: 'canon-score-v1',
  sourceKind: 'score_rule',
  label: '确定性学院乐谱引擎 (V1)',

  generateLayerEvents(
    mother: CanonMotherScore,
    layer: MixerLayerId,
    config: CanonLayerSlotConfig,
    canonOffsetBeats: CanonOffsetBeats,
  ): ScheduledMixerEvent[] {
    if (!config.enabled) return [];
    const events: ScheduledMixerEvent[] = [];
    const { totalBeats, beatsPerBar, transposeSemitones: tr } = mother;

    if (layer === 'melody') {
      const notes = buildCanonMelodyTemplate(config.stars, config.styleTag, tr);
      notes.forEach((n) => {
        const midi = clampRegister(n.midi, config.instrument, 'melody');
        events.push({
          layer: 'melody',
          instrument: config.instrument,
          midi,
          startBeat: n.startBeat,
          durationBeats: n.durationBeats,
          velocity: 0.84,
          measure: n.measure,
          displayRound: n.startBeat >= 16 ? 2 : 1,
          label: n.label,
          highlight: n.highlight,
          bendCents: config.instrument === 'guzheng' && config.stars === 3 && n.highlight === 'pianYin' ? 35 : 0,
          violinArticulation:
            config.instrument === 'violin'
              ? config.stars === 3
                ? 'detache'
                : 'legato'
              : undefined,
        });
      });
      return events;
    }

    if (layer === 'harmony') {
      // 3★ OR explicit Canon chase (+16 beats) plays the strict 2nd Canon melodic voice!
      if (config.stars === 3 || canonOffsetBeats === 16 || config.instrument === 'violin') {
        const canonSource = buildCanonMelodyTemplate(
          config.stars === 3 ? 2 : 1,
          config.styleTag,
          tr,
        );
        canonSource.forEach((n) => {
          const shiftedStart = (n.startBeat + canonOffsetBeats) % totalBeats;
          const midi = clampRegister(
            config.instrument === 'violin' ? n.midi : n.midi - 12,
            config.instrument,
            'harmony',
          );
          events.push({
            layer: 'harmony',
            instrument: config.instrument,
            midi,
            startBeat: shiftedStart,
            durationBeats: n.durationBeats,
            velocity: 0.66,
            measure: Math.floor(shiftedStart / beatsPerBar) + 1,
            violinArticulation: config.instrument === 'violin' ? 'legato' : undefined,
          });
        });
        return events;
      }

      // 1★ block chords or 2★ Alberti / p-i-m-a arpeggio anchored strictly to CanonHarmonyEvent
      mother.harmonyEvents.forEach((ev) => {
        const tones =
          config.styleTag === 'gufeng'
            ? [ev.chordMidis[0], ev.chordMidis[ev.chordMidis.length - 1]] // open fifth for Gu Feng
            : ev.chordMidis;
        const shiftedStart = (ev.startBeat + canonOffsetBeats) % totalBeats;

        if (config.stars === 1) {
          tones.forEach((m) => {
            events.push({
              layer: 'harmony',
              instrument: config.instrument,
              midi: clampRegister(m, config.instrument, 'harmony'),
              startBeat: shiftedStart,
              durationBeats: ev.durationBeats * 0.94,
              velocity: 0.5,
              measure: Math.floor(shiftedStart / beatsPerBar) + 1,
            });
          });
        } else {
          // 2★ Alberti / Guitar p-i-m-a pattern
          const pattern =
            tones.length >= 3
              ? [tones[0], tones[2], tones[1], tones[2]]
              : [tones[0], tones[1], tones[0] + 12, tones[1]];
          const step = 0.5;
          const count = Math.max(1, Math.round(ev.durationBeats / step));
          for (let i = 0; i < count; i += 1) {
            const b = (shiftedStart + i * step) % totalBeats;
            events.push({
              layer: 'harmony',
              instrument: config.instrument,
              midi: clampRegister(pattern[i % pattern.length], config.instrument, 'harmony'),
              startBeat: b,
              durationBeats: step * 0.92,
              velocity: i === 0 ? 0.58 : 0.44,
              measure: Math.floor(b / beatsPerBar) + 1,
            });
          }
        }
      });
      return events;
    }

    if (layer === 'bass') {
      // Builds ground bass honoring:
      //  - timingMode (on_beat vs anticipation)
      //  - bassRoute (baroque / passing_convergence / pentatonic_drone) -> Research Experiment 1!
      mother.harmonyEvents.forEach((ev) => {
        const root = clampRegister(ev.rootMidi, config.instrument, 'bass');
        const isLastChordOfRound = ev.index === 7; // V before converging back to I on downbeat!
        const isPreLastChord = ev.index === 6; // IV
        const bassMeasure = ev.tiesAcrossBarline ? 5 : Math.floor(ev.startBeat / beatsPerBar) + 1;
        const bassDisplayRound: 1 | 2 = ev.tiesAcrossBarline || ev.round === 2 ? 2 : 1;
        const tonicLabel = ev.tiesAcrossBarline
          ? `←½ 会合 ${ev.chordSymbol}`
          : `会合 ${ev.chordSymbol}`;

        if (mother.bassRoute === 'passing_convergence' && (isPreLastChord || isLastChordOfRound)) {
          // Research Experiment 1: Divergent stepwise bass line in bar 4/8 that converges cleanly to I on beat 1!
          if (isPreLastChord) {
            // F -> F# chromatic passing approach into G (or G -> G# -> A in D major)
            const steps = [
              { midi: root, off: 0, dur: 1, lbl: '分岔起' },
              { midi: root + 1, off: 1, dur: Math.max(0.5, ev.durationBeats - 1), lbl: '半音经过' },
            ];
            steps.forEach((s) => {
              const b = (ev.startBeat + s.off) % totalBeats;
              events.push({
                layer: 'bass',
                instrument: config.instrument,
                midi: clampRegister(s.midi, config.instrument, 'bass'),
                startBeat: b,
                durationBeats: s.dur * 0.94,
                velocity: 0.74,
                measure: Math.floor(b / beatsPerBar) + 1,
                displayRound: bassDisplayRound,
                label: s.lbl,
                highlight: 'pianYin',
              });
            });
            return;
          }
          if (isLastChordOfRound) {
            // G -> A -> B leading straight into C (or A -> B -> C# -> D) on beat 1 of next round!
            const walk = [
              { midi: root, off: 0, dur: 0.5, lbl: '走句' },
              { midi: root + 2, off: 0.5, dur: 0.5 },
              { midi: root + 4, off: 1.0, dur: Math.max(0.5, ev.durationBeats - 1.0), lbl: '导向I' },
            ];
            walk.forEach((w) => {
              const b = (ev.startBeat + w.off) % totalBeats;
              events.push({
                layer: 'bass',
                instrument: config.instrument,
                midi: clampRegister(w.midi, config.instrument, 'bass'),
                startBeat: b,
                durationBeats: w.dur * 0.94,
                velocity: 0.76,
                measure: Math.floor(b / beatsPerBar) + 1,
                displayRound: bassDisplayRound,
                label: w.lbl,
                highlight: 'pianYin',
              });
            });
            return;
          }
        }

        if (mother.bassRoute === 'pentatonic_drone') {
          // Chinese open-fifth drone foundation converging on tonic I
          events.push({
            layer: 'bass',
            instrument: config.instrument,
            midi: root,
            startBeat: ev.startBeat,
            durationBeats: ev.durationBeats * 0.96,
            velocity: 0.74,
            measure: bassMeasure,
            displayRound: bassDisplayRound,
            tiesAcrossBarline: ev.tiesAcrossBarline,
            label: ev.index === 0 ? (ev.tiesAcrossBarline ? '←½ 会合 I' : '会合 I') : ev.chordSymbol,
            highlight: ev.index === 0 ? 'tonic' : 'normal',
          });
          events.push({
            layer: 'bass',
            instrument: config.instrument,
            midi: clampRegister(root + 7, config.instrument, 'bass'),
            startBeat: (ev.startBeat + 0.04) % totalBeats,
            durationBeats: ev.durationBeats * 0.88,
            velocity: 0.45,
            measure: bassMeasure,
            displayRound: bassDisplayRound,
            tiesAcrossBarline: ev.tiesAcrossBarline,
          });
          return;
        }

        // Standard Baroque ground bass (1★ sustained, 2★ root+5th pulse, 3★ Baroque walking octave)
        if (config.stars === 1) {
          events.push({
            layer: 'bass',
            instrument: config.instrument,
            midi: root,
            startBeat: ev.startBeat,
            durationBeats: ev.durationBeats * 0.95,
            velocity: 0.76,
            measure: bassMeasure,
            displayRound: bassDisplayRound,
            tiesAcrossBarline: ev.tiesAcrossBarline,
            label: ev.index === 0 ? tonicLabel : ev.chordSymbol,
            highlight: ev.index === 0 ? 'tonic' : 'normal',
          });
        } else if (config.stars === 2) {
          events.push({
            layer: 'bass',
            instrument: config.instrument,
            midi: root,
            startBeat: ev.startBeat,
            durationBeats: Math.min(1, ev.durationBeats * 0.6),
            velocity: 0.78,
            measure: bassMeasure,
            displayRound: bassDisplayRound,
            tiesAcrossBarline: ev.tiesAcrossBarline,
            label: ev.index === 0 ? tonicLabel : ev.chordSymbol,
            highlight: ev.index === 0 ? 'tonic' : 'normal',
          });
          if (ev.durationBeats >= 1.5) {
            const secondBeat = (ev.startBeat + 1) % totalBeats;
            events.push({
              layer: 'bass',
              instrument: config.instrument,
              midi: clampRegister(root + 7, config.instrument, 'bass'),
              startBeat: secondBeat,
              durationBeats: Math.max(0.5, ev.durationBeats - 1) * 0.92,
              velocity: 0.62,
              measure: Math.floor(secondBeat / beatsPerBar) + 1,
              displayRound: bassDisplayRound,
            });
          }
        } else {
          // 3★ active Baroque bass with octave & stepwise connector
          const pts = [
            { m: root, off: 0, dur: 0.75 },
            { m: root + 12, off: 0.75, dur: 0.25 },
            { m: root + 7, off: 1.0, dur: Math.max(0.5, ev.durationBeats - 1.0) },
          ];
          pts.forEach((p, idx) => {
            if (p.off >= ev.durationBeats) return;
            const b = (ev.startBeat + p.off) % totalBeats;
            events.push({
              layer: 'bass',
              instrument: config.instrument,
              midi: clampRegister(p.m, config.instrument, 'bass'),
              startBeat: b,
              durationBeats: p.dur * 0.92,
              velocity: idx === 0 ? 0.78 : 0.6,
              measure: idx === 0 ? bassMeasure : Math.floor(b / beatsPerBar) + 1,
              displayRound: bassDisplayRound,
              tiesAcrossBarline: idx === 0 ? ev.tiesAcrossBarline : undefined,
              label: idx === 0 ? (ev.index === 0 ? tonicLabel : ev.chordSymbol) : undefined,
              highlight: idx === 0 && ev.index === 0 ? 'tonic' : 'normal',
            });
          });
        }
      });
      return events;
    }

    // EXTRA LAYER: Percussion pulse / Anticipation accent / Flute high echo
    if (config.instrument === 'percussion') {
      const totalBars = totalBeats / beatsPerBar;
      for (let bar = 0; bar < totalBars; bar += 1) {
        const barStart = bar * beatsPerBar;
        for (let b = 0; b < beatsPerBar; b += 1) {
          const isDownbeat = b === 0;
          events.push({
            layer: 'extra',
            instrument: 'percussion',
            midi: isDownbeat ? 52 : b === 2 ? 64 : 68,
            startBeat: barStart + b,
            durationBeats: 0.25,
            velocity: isDownbeat ? 0.76 : b === 2 ? 0.56 : 0.42,
            measure: bar + 1,
            accent: isDownbeat,
          });
          if (config.stars >= 2 && (b === 1 || b === 3)) {
            events.push({
              layer: 'extra',
              instrument: 'percussion',
              midi: 72,
              startBeat: barStart + b + 0.5,
              durationBeats: 0.2,
              velocity: mother.timingMode === 'anticipation' ? 0.62 : 0.46,
              measure: bar + 1,
            });
          }
          if (config.stars === 3) {
            events.push({
              layer: 'extra',
              instrument: 'percussion',
              midi: 80,
              startBeat: barStart + b + 0.5,
              durationBeats: 0.14,
              velocity: 0.36,
              measure: bar + 1,
            });
          }
        }
      }
      return events;
    }

    // Melodic color layer (Flute / Guzheng accent)
    mother.harmonyEvents.forEach((ev, idx) => {
      if (config.stars === 1 && idx % 2 === 1) return;
      const topNote = clampRegister(ev.chordMidis[ev.chordMidis.length - 1] + 12, config.instrument, 'extra');
      events.push({
        layer: 'extra',
        instrument: config.instrument,
        midi: topNote,
        startBeat: ev.startBeat,
        durationBeats: config.stars === 3 ? 0.75 : ev.durationBeats * 0.85,
        velocity: 0.42,
        measure: Math.floor(ev.startBeat / beatsPerBar) + 1,
      });
    });
    return events;
  },
};

export const CANON_PRESETS: readonly CanonPresetSpec[] = [
  {
    id: 'baroque_urtext',
    label: '巴洛克原典卡农',
    subtitle: '小提琴主旋律 + 钢琴和声 + 通奏低音，最清晰听懂 8 和弦骨架',
    badge: '入门首选',
    state: {
      key: 'C',
      act: 1,
      bpm: 80,
      timingMode: 'on_beat',
      bassRoute: 'baroque',
      canonOffsetBeats: 0,
      phase: 'full',
      layers: {
        melody: { enabled: true, instrument: 'violin', stars: 2, styleTag: 'baroque', sourceKind: 'score_rule' },
        harmony: { enabled: true, instrument: 'piano', stars: 2, styleTag: 'classical', sourceKind: 'score_rule' },
        bass: { enabled: true, instrument: 'piano', stars: 1, styleTag: 'baroque', sourceKind: 'score_rule' },
        extra: { enabled: false, instrument: 'percussion', stars: 1, styleTag: 'pop', sourceKind: 'score_rule' },
      },
      mutedLayers: [],
      soloLayer: null,
    },
  },
  {
    id: 'strict_canon_chase',
    label: '双小提琴严格卡农',
    subtitle: '第二声部晚 1 轮（+16 拍）进入，亲耳听两把小提琴严丝合缝追逐',
    badge: '复调实验',
    state: {
      key: 'D',
      act: 1,
      bpm: 84,
      timingMode: 'on_beat',
      bassRoute: 'baroque',
      canonOffsetBeats: 16,
      phase: 'full',
      layers: {
        melody: { enabled: true, instrument: 'violin', stars: 2, styleTag: 'baroque', sourceKind: 'score_rule' },
        harmony: { enabled: true, instrument: 'violin', stars: 3, styleTag: 'baroque', sourceKind: 'score_rule' },
        bass: { enabled: true, instrument: 'piano', stars: 2, styleTag: 'baroque', sourceKind: 'score_rule' },
        extra: { enabled: true, instrument: 'flute', stars: 1, styleTag: 'baroque', sourceKind: 'score_rule' },
      },
      mutedLayers: [],
      soloLayer: null,
    },
  },
  {
    id: 'gufeng_canon',
    label: '国风古筝 × 卡农母谱',
    subtitle: '古筝五声主线 + 钢琴空五度低音 + 长笛点缀，听懂国风与卡农的血缘',
    badge: '中西跨界',
    state: {
      key: 'C',
      act: 1,
      bpm: 84,
      timingMode: 'on_beat',
      bassRoute: 'pentatonic_drone',
      canonOffsetBeats: 0,
      phase: 'full',
      layers: {
        melody: { enabled: true, instrument: 'guzheng', stars: 3, styleTag: 'gufeng', sourceKind: 'score_rule' },
        harmony: { enabled: true, instrument: 'guitar', stars: 2, styleTag: 'gufeng', sourceKind: 'score_rule' },
        bass: { enabled: true, instrument: 'guzheng', stars: 2, styleTag: 'gufeng', sourceKind: 'score_rule' },
        extra: { enabled: true, instrument: 'flute', stars: 1, styleTag: 'gufeng', sourceKind: 'score_rule' },
      },
      mutedLayers: [],
      soloLayer: null,
    },
  },
  {
    id: 'modern_anticipation',
    label: '现代提前半拍 + 低音分岔',
    subtitle: 'Act 2 跃动 104 BPM · 偶数和弦提前半拍预入 + 第 4/8 小节低音走句会合回 I',
    badge: '调研实验',
    state: {
      key: 'C',
      act: 2,
      bpm: 104,
      timingMode: 'anticipation',
      bassRoute: 'passing_convergence',
      canonOffsetBeats: 0,
      phase: 'full',
      layers: {
        melody: { enabled: true, instrument: 'piano', stars: 3, styleTag: 'classical', sourceKind: 'score_rule' },
        harmony: { enabled: true, instrument: 'guitar', stars: 2, styleTag: 'pop', sourceKind: 'score_rule' },
        bass: { enabled: true, instrument: 'piano', stars: 2, styleTag: 'baroque', sourceKind: 'score_rule' },
        extra: { enabled: true, instrument: 'percussion', stars: 2, styleTag: 'pop', sourceKind: 'score_rule' },
      },
      mutedLayers: [],
      soloLayer: null,
    },
  },
];

export function createInitialCanonMixState(presetId = 'baroque_urtext'): CanonMixState {
  const preset = CANON_PRESETS.find((p) => p.id === presetId) ?? CANON_PRESETS[0];
  return {
    ...preset.state,
    layers: {
      melody: { ...preset.state.layers.melody },
      harmony: { ...preset.state.layers.harmony },
      bass: { ...preset.state.layers.bass },
      extra: { ...preset.state.layers.extra },
    },
    mutedLayers: [...preset.state.mutedLayers],
  };
}

export interface ResolvedCanonPlan extends ResolvedEnsemblePlan {
  mother: CanonMotherScore;
  canonOffsetBeats: CanonOffsetBeats;
  downbeatIntervalSummary: Array<{
    chordIndex: number;
    chordSymbol: string;
    melodyNote: string;
    harmonyNote: string;
    bassNote: string;
    consonance: number;
  }>;
}

/**
 * Resolves CanonMixState through any CanonStemProvider (V1 score rules today,
 * V2 AI stem provider in the future) into a unified ResolvedCanonPlan ready for
 * stemMixerEngine playback and synchronized Urtext staff rendering.
 */
export function resolveCanonPlan(
  state: CanonMixState,
  provider: CanonStemProvider = deterministicCanonScoreProvider,
): ResolvedCanonPlan {
  const mother = buildCanonMotherScore(state);
  const events: ScheduledMixerEvent[] = [];

  for (const layer of MIXER_LAYERS) {
    const cfg = state.layers[layer];
    if (!cfg.enabled) continue;
    events.push(...provider.generateLayerEvents(mother, layer, cfg, state.canonOffsetBeats));
  }
  events.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Build synchronized staff arrays for Melody (Treble) and Bass (Bass Clef)
  const melodyScoreNotes: WorkMelodyNote[] = events
    .filter((e) => e.layer === 'melody')
    .map((e) => ({
      midi: e.midi,
      startBeat: e.startBeat,
      durationBeats: e.durationBeats,
      measure: e.measure,
      displayRound: e.displayRound ?? (e.startBeat >= 16 ? 2 : 1),
      tiesAcrossBarline: e.tiesAcrossBarline,
      label: e.label,
      highlight: e.highlight,
    }));

  const bassScoreNotes: WorkMelodyNote[] = events
    .filter((e) => e.layer === 'bass')
    .reduce<WorkMelodyNote[]>((acc, e) => {
      // Keep primary bass line (dedupe simultaneous fifth drone on staff readability)
      if (acc.length > 0 && Math.abs(acc[acc.length - 1].startBeat - e.startBeat) < 0.08) {
        return acc;
      }
      acc.push({
        midi: e.midi,
        startBeat: e.startBeat,
        durationBeats: e.durationBeats,
        measure: e.measure,
        displayRound: e.displayRound ?? (e.tiesAcrossBarline || e.startBeat >= 16 ? 2 : 1),
        tiesAcrossBarline: e.tiesAcrossBarline,
        label: e.label,
        highlight: e.highlight,
      });
      return acc;
    }, []);

  // Measure vertical consonance across the first 8 chord slots (Round 1)
  const round1Harmonies = mother.harmonyEvents.filter((h) => h.round === 1);
  const downbeatIntervalSummary = round1Harmonies.map((ch, idx) => {
    const probeBeat = idx * 2 + 0.05;
    const soundingAt = (layer: MixerLayerId) =>
      events.find(
        (e) =>
          e.layer === layer &&
          e.instrument !== 'percussion' &&
          e.startBeat <= probeBeat &&
          e.startBeat + e.durationBeats > probeBeat,
      );
    const mEv = soundingAt('melody');
    const hEv = soundingAt('harmony');
    const bEv = soundingAt('bass');
    const midis = [mEv?.midi, hEv?.midi, bEv?.midi].filter((v): v is number => typeof v === 'number');
    return {
      chordIndex: idx,
      chordSymbol: ch.chordSymbol,
      melodyNote: mEv ? midiToNoteName(mEv.midi) : '—',
      harmonyNote: hEv ? midiToNoteName(hEv.midi) : '—',
      bassNote: bEv ? midiToNoteName(bEv.midi) : '—',
      consonance: midis.length >= 2 ? computeConsonanceIndex(midis) : 95,
    };
  });

  const consonanceAvg = Math.round(
    downbeatIntervalSummary.reduce((sum, item) => sum + item.consonance, 0) /
      Math.max(1, downbeatIntervalSummary.length),
  );

  // Active pedagogical grammar badges
  const traits: GrammarTraitBadge[] = [
    {
      id: 'canon_mother_contract',
      label: `卡农母谱 · ${state.key} 大调（I–V–vi–iii–IV–I–IV–V）`,
      category: 'harmony',
      detail:
        state.key === 'C'
          ? '零升降号入门调性，8 个共同和声会合点让任意乐器与织体都能无缝合奏。'
          : '帕赫贝尔 1680 年原典 D 大调（2 升号），体验巴洛克室内乐标准音响。',
      severity: 'gold',
    },
  ];

  if (state.timingMode === 'anticipation') {
    const msShift = Math.round((30 / mother.bpm) * 1000);
    traits.push({
      id: 'canon_anticipation',
      label: `提前半拍预入（Anticipation · 约 ${msShift}ms）`,
      category: 'rhythm',
      detail: `偶数和弦与第 5 小节主和弦提前一个八分音符预入并跨拍延音，切回「正拍」可瞬间对比巴洛克 vs 现代律动。`,
      severity: 'gold',
      relatedMeasures: [1, 2, 3, 4],
    });
  }

  if (state.bassRoute === 'passing_convergence') {
    traits.push({
      id: 'canon_bass_divergence',
      label: '低音分岔走句 → 第 1 拍共同会合',
      category: 'counterpoint',
      detail: '第 4/8 小节低音走出半音与级进经过线，但在下一轮第 1 拍与上方声部稳稳会合回主音 I。',
      severity: 'gold',
      relatedMeasures: [4, 8],
    });
  } else if (state.bassRoute === 'pentatonic_drone') {
    traits.push({
      id: 'canon_pentatonic_drone',
      label: '中国五声空五度低音托底',
      category: 'mode',
      detail: '低音采用省略三音的空五度持续骨架，让古筝/长笛五声线条与卡农进行自然融合。',
      severity: 'gold',
    });
  }

  if (state.canonOffsetBeats === 16 && state.layers.harmony.enabled) {
    traits.push({
      id: 'canon_strict_chase',
      label: '严格卡农追逐（+1 轮 / 晚 4 小节对齐）',
      category: 'counterpoint',
      detail: '第二声部推迟整整 1 轮（16 拍）进入，与主旋律形成帕赫贝尔经典二声部复调对话，强拍全程协和。',
      severity: 'gold',
    });
  } else if (state.canonOffsetBeats === 2 && state.layers.harmony.enabled) {
    traits.push({
      id: 'canon_misalign_clash',
      label: '错位对照实验：和声/对位轨晚 2 拍',
      category: 'warning',
      detail: '速度、音色与音符完全不变，仅将第二轨循环推迟 2 拍——强拍纵向音程立刻错位撞击，直观证明“共同落点”的重要性。',
      severity: 'error',
    });
  }

  if (state.layers.melody.enabled && state.layers.melody.styleTag === 'gufeng') {
    traits.push({
      id: 'canon_gufeng_fusion',
      label: '国风五声 × 巴洛克卡农跨界',
      category: 'mode',
      detail:
        state.layers.melody.stars === 3
          ? '以宫商角徵羽为骨，在第 7 小节引入经过性「清角」偏音，呈现鲜明东方韵味。'
          : '用纯五声线条叠加卡农 8 和弦骨架，听懂当代国风编曲的底层密码。',
      severity: 'gold',
    });
  }

  const layerSig = MIXER_LAYERS.map((l) => {
    const c = state.layers[l];
    return `${l}:${c.enabled ? 1 : 0}.${c.instrument}.${c.stars}.${c.styleTag}`;
  }).join(',');

  const musicalSignature = [
    'canon',
    provider.id,
    state.key,
    state.act,
    state.timingMode,
    state.bassRoute,
    state.canonOffsetBeats,
    layerSig,
  ].join('|');

  const sig = [
    'canon',
    provider.id,
    state.key,
    state.act,
    mother.bpm,
    state.timingMode,
    state.bassRoute,
    state.canonOffsetBeats,
    layerSig,
  ].join('|');

  return {
    signature: sig,
    musicalSignature,
    workId: 'pachelbel_canon',
    workTitle: `卡农母谱合奏 · ${state.key} 大调（Act ${state.act}）`,
    keySignature: mother.keySignature,
    timeSignature: mother.timeSignature,
    totalBeats: mother.totalBeats,
    beatsPerBar: mother.beatsPerBar,
    bpm: mother.bpm,
    modeId: state.layers.melody.styleTag === 'gufeng' ? 'pent_gong' : 'nat_major',
    variant: state.timingMode === 'anticipation' ? 'variation' : 'original',
    phase: state.phase,
    layerAssignments: {
      melody: state.layers.melody.enabled ? { cardId: state.layers.melody.instrument, stars: state.layers.melody.stars } : null,
      harmony: state.layers.harmony.enabled ? { cardId: state.layers.harmony.instrument, stars: state.layers.harmony.stars } : null,
      bass: state.layers.bass.enabled ? { cardId: state.layers.bass.instrument, stars: state.layers.bass.stars } : null,
      extra: state.layers.extra.enabled ? { cardId: state.layers.extra.instrument, stars: state.layers.extra.stars } : null,
    },
    events,
    melodyScoreNotes,
    bassScoreNotes,
    traits,
    voiceLeadingIssues: [],
    consonanceAvg,
    mother,
    canonOffsetBeats: state.canonOffsetBeats,
    downbeatIntervalSummary,
  };
}

/**
 * Encodes CanonMixState into a compact shareable URL query string.
 */
export function encodeCanonMixToUrlParams(state: CanonMixState): string {
  const params = new URLSearchParams();
  params.set('view', 'lab');
  params.set('mode', 'student');
  params.set('tab', 'mixer');
  params.set('engine', 'canon');
  params.set('key', state.key);
  params.set('act', String(state.act));
  params.set('bpm', String(Math.round(state.bpm)));
  params.set('timing', state.timingMode);
  params.set('bass', state.bassRoute);
  if (state.canonOffsetBeats !== 0) {
    params.set('offset', String(state.canonOffsetBeats));
  }
  if (state.phase !== 'full') {
    params.set('phase', state.phase);
  }
  const layerTokens = MIXER_LAYERS.map((l) => {
    const c = state.layers[l];
    return `${l}:${c.enabled ? 1 : 0}.${c.instrument}.${c.stars}.${c.styleTag}`;
  });
  params.set('layers', layerTokens.join(','));
  if (state.mutedLayers.length > 0) {
    params.set('mute', state.mutedLayers.join(','));
  }
  return params.toString();
}

const VALID_STYLES: readonly CanonLayerSlotConfig['styleTag'][] = [
  'baroque',
  'classical',
  'gufeng',
  'pop',
  'choral',
];

export function decodeCanonMixFromUrlParams(search: string): CanonMixState | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  if (params.get('engine') !== 'canon') return null;

  const base = createInitialCanonMixState('baroque_urtext');
  const keyParam = params.get('key');
  if (keyParam === 'C' || keyParam === 'D') base.key = keyParam;

  const actParam = Number(params.get('act'));
  if (actParam === 1 || actParam === 2) base.act = actParam;

  const bpmParam = Number(params.get('bpm'));
  if (Number.isFinite(bpmParam) && bpmParam >= 40 && bpmParam <= 200) {
    base.bpm = Math.max(56, Math.min(144, Math.round(bpmParam)));
  }

  const timingParam = params.get('timing');
  if (timingParam === 'on_beat' || timingParam === 'anticipation') {
    base.timingMode = timingParam;
  }

  const bassParam = params.get('bass');
  if (
    bassParam === 'baroque' ||
    bassParam === 'passing_convergence' ||
    bassParam === 'pentatonic_drone'
  ) {
    base.bassRoute = bassParam;
  }

  const offsetParam = Number(params.get('offset'));
  if (offsetParam === 0 || offsetParam === 2 || offsetParam === 16) {
    base.canonOffsetBeats = offsetParam;
  }

  const phaseParam = params.get('phase');
  if (phaseParam === 'full' || phaseParam === 'minus_one') {
    base.phase = phaseParam;
  }

  const layersParam = params.get('layers');
  if (layersParam) {
    layersParam.split(',').forEach((entry) => {
      const [layerRaw, rest] = entry.split(':');
      if (!layerRaw || !(MIXER_LAYERS as readonly string[]).includes(layerRaw) || !rest) return;
      const layer = layerRaw as MixerLayerId;
      const [enRaw, instRaw, starRaw, styleRaw] = rest.split('.');
      const enabled = enRaw === '1';
      const allowedForLayer = CANON_LAYER_INSTRUMENTS[layer];
      const instrument = allowedForLayer.some((choice) => choice.id === instRaw)
        ? (instRaw as MixerInstrumentId)
        : base.layers[layer].instrument;
      const stars: CardStarLevel = starRaw === '3' ? 3 : starRaw === '2' ? 2 : 1;
      const styleTag = (VALID_STYLES as readonly string[]).includes(styleRaw)
        ? (styleRaw as CanonLayerSlotConfig['styleTag'])
        : base.layers[layer].styleTag;
      base.layers[layer] = {
        enabled,
        instrument,
        stars,
        styleTag,
        sourceKind: 'score_rule',
      };
    });
  }

  const muteParam = params.get('mute');
  if (muteParam) {
    const validMuted = muteParam
      .split(',')
      .filter((m): m is MixerLayerId => (MIXER_LAYERS as readonly string[]).includes(m));
    base.mutedLayers = [...new Set(validMuted)];
  }

  return base;
}
