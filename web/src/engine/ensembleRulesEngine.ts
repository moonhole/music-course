/**
 * OpusCore AI — Polyphonic Ensemble & Texture Rules Engine
 * Pure deterministic engine inspired by interactive multi-stem mixers, re-engineered
 * for conservatory ear-separation, modal acoustics, and Sposobin voice-leading pedagogy.
 */

import {
  analyzeFourPartProgression,
  computeConsonanceIndex,
  MODES,
  type FourPartChord,
  type VoiceLeadingIssue,
} from './musicTheory';

export type MixerLayerId = 'melody' | 'harmony' | 'bass' | 'extra';
export type CardStarLevel = 1 | 2 | 3;
export type MixStructureVariant = 'original' | 'variation' | 'broken';
export type MixPracticePhase = 'full' | 'minus_one';

export type MixerInstrumentId =
  | 'piano'
  | 'violin'
  | 'guitar'
  | 'guzheng'
  | 'flute'
  | 'vocal'
  | 'percussion';

export const MIXER_LAYERS: readonly MixerLayerId[] = ['melody', 'harmony', 'bass', 'extra'] as const;

export const LAYER_META: Record<
  MixerLayerId,
  { zhName: string; latinName: string; shortRole: string; colorHex: string }
> = {
  melody: {
    zhName: '主旋律层',
    latinName: 'Melody / Soprano',
    shortRole: '主题线条 · 留白时由你演/唱',
    colorHex: '#e4c686',
  },
  harmony: {
    zhName: '和声对位层',
    latinName: 'Harmony / Inner Voices',
    shortRole: '三/七和弦色彩与内声部织体',
    colorHex: '#5ce0a8',
  },
  bass: {
    zhName: '低音骨架层',
    latinName: 'Bass & Foundation',
    shortRole: '转位根音 · 阿尔贝蒂 · 反向低音',
    colorHex: '#7fb3f5',
  },
  extra: {
    zhName: '色彩与节拍层',
    latinName: 'Color & Pulse',
    shortRole: '强弱拍律动 · 切分 · 偏音润饰',
    colorHex: '#e898a2',
  },
};

export interface EnsembleCardDef {
  id: string;
  name: string;
  shortDesc: string;
  familyLabel: string;
  instrument: MixerInstrumentId;
  preferredRoles: MixerLayerId[];
  roleWeights: Record<MixerLayerId, number>;
  starLabels: Record<CardStarLevel, string>;
  unlockMilestone?: {
    star2LessonKey?: string;
    star3LessonKey?: string;
    hint: string;
  };
}

export const ENSEMBLE_CARDS: readonly EnsembleCardDef[] = [
  {
    id: 'piano_lead',
    name: '音乐厅钢琴 · 主题',
    shortDesc: 'Yamaha C5 真声采样 · 清晰歌唱主题与穿花变奏',
    familyLabel: '键盘主线',
    instrument: 'piano',
    preferredRoles: ['melody', 'harmony', 'bass', 'extra'],
    roleWeights: { melody: 95, harmony: 52, bass: 35, extra: 25 },
    starLabels: {
      1: '强拍骨干主题',
      2: '完整歌唱旋律 + 三度烘托',
      3: '莫扎特八分穿花变奏',
    },
    unlockMilestone: {
      star2LessonKey: 'ep12',
      star3LessonKey: 'ep24',
      hint: '一年级结业印章认证',
    },
  },
  {
    id: 'piano_alberti',
    name: '钢琴 · 阿尔贝蒂织体',
    shortDesc: '古典柱式和弦 → 维也纳分解伴奏 → 转位平稳连接',
    familyLabel: '键盘和声',
    instrument: 'piano',
    preferredRoles: ['harmony', 'bass', 'melody', 'extra'],
    roleWeights: { melody: 30, harmony: 92, bass: 78, extra: 28 },
    starLabels: {
      1: '柱式三和弦骨架',
      2: '阿尔贝蒂低音（低高中高）',
      3: '古典转位和弦平稳流动',
    },
    unlockMilestone: {
      star2LessonKey: 'g2-ep15',
      star3LessonKey: 'g2-ep18',
      hint: '二年级三和弦印章认证',
    },
  },
  {
    id: 'piano_bach',
    name: '钢琴 · 巴赫复调低音',
    shortDesc: '根音支柱 → 巴洛克反向进行对位 → 级进穿花低音',
    familyLabel: '复调低音',
    instrument: 'piano',
    preferredRoles: ['bass', 'harmony', 'melody', 'extra'],
    roleWeights: { melody: 24, harmony: 62, bass: 98, extra: 20 },
    starLabels: {
      1: '每小节强拍根音支柱',
      2: '巴赫反向进行独立低音',
      3: '巴洛克通奏低音级进对位',
    },
    unlockMilestone: {
      star2LessonKey: 'g2-ep20',
      star3LessonKey: 'g2-ep22',
      hint: '巴赫小步舞曲解剖印章',
    },
  },
  {
    id: 'violin_solo',
    name: '独奏小提琴',
    shortDesc: '真声弓弦多采样 · 连弓歌唱 / 分弓推进 / 跳弓华彩',
    familyLabel: '弓弦乐器',
    instrument: 'violin',
    preferredRoles: ['melody', 'harmony', 'extra', 'bass'],
    roleWeights: { melody: 94, harmony: 74, bass: 18, extra: 65 },
    starLabels: {
      1: '连弓抒情长线',
      2: '分弓推进 + 句法呼吸',
      3: '高八度跳弓复调呼应',
    },
    unlockMilestone: {
      star2LessonKey: 'ep08',
      star3LessonKey: 'g2-ep10',
      hint: '音程与弓弦印章认证',
    },
  },
  {
    id: 'guitar_nylon',
    name: '古典尼龙吉他',
    shortDesc: '真声尼龙弦采样 · 柱式拨弦 / p-i-m-a 琶音 / 低音过渡',
    familyLabel: '弹拨和声',
    instrument: 'guitar',
    preferredRoles: ['harmony', 'bass', 'melody', 'extra'],
    roleWeights: { melody: 45, harmony: 90, bass: 72, extra: 40 },
    starLabels: {
      1: '温和柱式和弦伴奏',
      2: 'p-i-m-a 分解琶音织体',
      3: '带低音经过音的室乐伴奏',
    },
    unlockMilestone: {
      star2LessonKey: 'g2-ep14',
      star3LessonKey: 'g2-ep16',
      hint: '三和弦连接印章认证',
    },
  },
  {
    id: 'guzheng_pent',
    name: '丝竹古筝 · 五声偏音',
    shortDesc: '宫商角徵羽东方线条 · 3★ 激活清角/变宫按音润饰',
    familyLabel: '中国民乐',
    instrument: 'guzheng',
    preferredRoles: ['melody', 'harmony', 'extra', 'bass'],
    roleWeights: { melody: 92, harmony: 80, bass: 46, extra: 78 },
    starLabels: {
      1: '纯净五声骨干拨奏',
      2: '八度托劈 + 五声琶音呼应',
      3: '清角/变宫按音微颤润饰',
    },
    unlockMilestone: {
      star2LessonKey: 'g2-ep17',
      star3LessonKey: 'g2-ep23',
      hint: '中国五声宫徵印章认证',
    },
  },
  {
    id: 'flute_silver',
    name: '交响长笛',
    shortDesc: '清亮木管音色 · 乐句回声与高八度色彩装饰层',
    familyLabel: '木管色彩',
    instrument: 'flute',
    preferredRoles: ['extra', 'melody', 'harmony', 'bass'],
    roleWeights: { melody: 76, harmony: 60, bass: 10, extra: 92 },
    starLabels: {
      1: '长音呼吸与尾音漂浮',
      2: '强拍主属回声对答',
      3: '高八度华彩经过音装饰',
    },
    unlockMilestone: {
      star2LessonKey: 'g2-ep06',
      star3LessonKey: 'g2-ep19',
      hint: '全八度视唱印章认证',
    },
  },
  {
    id: 'vocal_choir',
    name: '学院童声合唱',
    shortDesc: '共振峰人声引擎 · 零滑音清唱示范 / 温暖声部铺底',
    familyLabel: '人声声乐',
    instrument: 'vocal',
    preferredRoles: ['melody', 'harmony', 'extra', 'bass'],
    roleWeights: { melody: 88, harmony: 84, bass: 20, extra: 48 },
    starLabels: {
      1: '零滑音纯净单声部',
      2: '平行三/六度温暖合唱',
      3: '复调支声部轮唱呼应',
    },
    unlockMilestone: {
      star2LessonKey: 'ep06',
      star3LessonKey: 'g2-ep12',
      hint: '无伴奏视唱达标认证',
    },
  },
  {
    id: 'perc_pulse',
    name: '学院节拍打击组',
    shortDesc: '低音鼓 + 学院木鱼 + 轻沙锤 · 显化拍号与切分重力',
    familyLabel: '节奏律动',
    instrument: 'percussion',
    preferredRoles: ['extra', 'bass', 'harmony', 'melody'],
    roleWeights: { melody: 5, harmony: 10, bass: 32, extra: 99 },
    starLabels: {
      1: '标准强弱拍基础脉冲',
      2: '附点与小切分重音偏移',
      3: '十六分细分立体室乐律动',
    },
    unlockMilestone: {
      star2LessonKey: 'g2-ep08',
      star3LessonKey: 'g2-ep09',
      hint: '切分与附点节奏印章',
    },
  },
] as const;

export const ENSEMBLE_CARD_MAP: Record<string, EnsembleCardDef> = Object.fromEntries(
  ENSEMBLE_CARDS.map((c) => [c.id, c]),
);

export interface BoardSlotState {
  cardId: string;
  stars: CardStarLevel;
  lockedLayer?: MixerLayerId;
}

export interface CustomMelodyNote {
  midi: number;
  beats: number;
}

export interface EnsembleMixState {
  workId: string;
  modeId: string;
  /** Original mode of a custom melody so Mode Modulator can cleanly remap pitches away from it */
  baseModeId?: string;
  /** Original tonic pitch class (0=C, 7=G, 9=A) for custom melodies */
  baseTonicPc?: number;
  bpm: number;
  timeSignature: [number, number];
  variant: MixStructureVariant;
  phase: MixPracticePhase;
  slots: BoardSlotState[];
  mutedLayers: MixerLayerId[];
  soloLayer: MixerLayerId | null;
  customMelody?: CustomMelodyNote[];
  customTitle?: string;
}

export interface WorkMeasureHarmony {
  measure: number;
  roman: string;
  functionTag: 'T' | 'S' | 'D';
  rootMidi: number; // bass octave root (e.g. C3 = 48)
  chordMidis: number[]; // treble/mid chord tones (e.g. [60, 64, 67])
  /** Optional intra-measure harmonic resolution split offset (beats from bar start) */
  splitAtBeat?: number;
  secondHalf?: {
    roman: string;
    rootMidi: number;
    chordMidis: number[];
  };
  skipSecondHalfOnBroken?: boolean;
}

export interface WorkMelodyNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  measure: number;
  label?: string;
  highlight?: 'normal' | 'tonic' | 'pianYin' | 'warning';
  /** Optional explicit round attribution for multi-round scores with barline-crossing anticipations */
  displayRound?: 1 | 2;
  /** True when this note enters early before a barline and ties into the next measure */
  tiesAcrossBarline?: boolean;
}

export interface EnsembleWorkSpec {
  id: string;
  shortTitle: string;
  title: string;
  gradeTag: string;
  subtitle: string;
  pedagogyNote: string;
  tonicPc: number; // 0 = C, 7 = G
  keySignature: number;
  timeSignature: [number, number];
  defaultBpm: number;
  defaultModeId: string;
  totalBeats: number;
  defaultSlots: BoardSlotState[];
  variantLabels: Record<MixStructureVariant, string>;
  variantDescriptions: Record<MixStructureVariant, string>;
  harmonies: WorkMeasureHarmony[];
  melodyOriginal: WorkMelodyNote[];
  melodyVariation: WorkMelodyNote[];
  melodyBroken: WorkMelodyNote[];
  bassOriginal?: WorkMelodyNote[];
  bassBroken?: WorkMelodyNote[];
  satbOriginal?: FourPartChord[];
  satbVariation?: FourPartChord[];
  satbBroken?: FourPartChord[];
}

export const ENSEMBLE_WORKS: readonly EnsembleWorkSpec[] = [
  {
    id: 'mozart_twinkle_alberti',
    shortTitle: '莫扎特 × 阿尔贝蒂',
    title: '莫扎特《小星星》主题与阿尔贝蒂变奏工坊',
    gradeTag: 'G1–G2 标杆',
    subtitle: '4+4 问答终止结构 · 强拍骨干音 vs 八分穿花变奏',
    pedagogyNote:
      '点击右侧「破坏对比」听末尾故意悬空停在 d1（属音倾向）不回主音 c1 的失重感；切到「变奏」听莫扎特如何锁死强拍骨干音编织穿花音符。',
    tonicPc: 0,
    keySignature: 0,
    timeSignature: [4, 4],
    defaultBpm: 96,
    defaultModeId: 'nat_major',
    totalBeats: 16,
    defaultSlots: [
      { cardId: 'piano_lead', stars: 2 },
      { cardId: 'piano_alberti', stars: 2 },
      { cardId: 'perc_pulse', stars: 1 },
    ],
    variantLabels: {
      original: '原版主题',
      variation: '八分穿花变奏',
      broken: '破坏：悬空终止',
    },
    variantDescriptions: {
      original: '经典 4 小节问答乐句，第 4 小节平稳落回主音 C5 形成完满终止（句号）。',
      variation: '强拍骨干音纹丝不动，弱拍插入级进经过音与阿尔贝蒂永动机推动。',
      broken: '刻意让结尾停在 D5（V 级属音倾向）拒绝回家，瞬间感受终止式塌陷。',
    },
    harmonies: [
      { measure: 1, roman: 'I', functionTag: 'T', rootMidi: 48, chordMidis: [60, 64, 67] },
      { measure: 2, roman: 'IV–I', functionTag: 'S', rootMidi: 53, chordMidis: [60, 65, 69] },
      { measure: 3, roman: 'IV–I', functionTag: 'S', rootMidi: 53, chordMidis: [60, 64, 67] },
      {
        measure: 4,
        roman: 'V7–I',
        functionTag: 'D',
        rootMidi: 55,
        chordMidis: [59, 62, 65],
        splitAtBeat: 2,
        secondHalf: { roman: 'I', rootMidi: 48, chordMidis: [60, 64, 67] },
        skipSecondHalfOnBroken: true,
      },
    ],
    melodyOriginal: [
      { midi: 72, startBeat: 0, durationBeats: 1, measure: 1, label: '起 C', highlight: 'tonic' },
      { midi: 72, startBeat: 1, durationBeats: 1, measure: 1 },
      { midi: 79, startBeat: 2, durationBeats: 1, measure: 1, label: '纯五 G' },
      { midi: 79, startBeat: 3, durationBeats: 1, measure: 1 },
      { midi: 81, startBeat: 4, durationBeats: 1, measure: 2, label: '上扬 A' },
      { midi: 81, startBeat: 5, durationBeats: 1, measure: 2 },
      { midi: 79, startBeat: 6, durationBeats: 2, measure: 2, label: '问号?', highlight: 'pianYin' },
      { midi: 77, startBeat: 8, durationBeats: 1, measure: 3 },
      { midi: 77, startBeat: 9, durationBeats: 1, measure: 3 },
      { midi: 76, startBeat: 10, durationBeats: 1, measure: 3 },
      { midi: 76, startBeat: 11, durationBeats: 1, measure: 3 },
      { midi: 74, startBeat: 12, durationBeats: 1, measure: 4, label: '属准备' },
      { midi: 74, startBeat: 13, durationBeats: 1, measure: 4 },
      { midi: 72, startBeat: 14, durationBeats: 2, measure: 4, label: '句号!', highlight: 'tonic' },
    ],
    melodyVariation: [
      { midi: 72, startBeat: 0, durationBeats: 0.5, measure: 1, label: '骨', highlight: 'tonic' },
      { midi: 74, startBeat: 0.5, durationBeats: 0.5, measure: 1 },
      { midi: 76, startBeat: 1, durationBeats: 0.5, measure: 1 },
      { midi: 77, startBeat: 1.5, durationBeats: 0.5, measure: 1 },
      { midi: 79, startBeat: 2, durationBeats: 1, measure: 1, label: '骨 G' },
      { midi: 79, startBeat: 3, durationBeats: 1, measure: 1 },
      { midi: 81, startBeat: 4, durationBeats: 0.5, measure: 2, label: '骨 A' },
      { midi: 83, startBeat: 4.5, durationBeats: 0.5, measure: 2 },
      { midi: 81, startBeat: 5, durationBeats: 0.5, measure: 2 },
      { midi: 79, startBeat: 5.5, durationBeats: 0.5, measure: 2 },
      { midi: 79, startBeat: 6, durationBeats: 2, measure: 2, label: '半停', highlight: 'pianYin' },
      { midi: 77, startBeat: 8, durationBeats: 0.5, measure: 3, label: '骨' },
      { midi: 79, startBeat: 8.5, durationBeats: 0.5, measure: 3 },
      { midi: 77, startBeat: 9, durationBeats: 0.5, measure: 3 },
      { midi: 76, startBeat: 9.5, durationBeats: 0.5, measure: 3 },
      { midi: 76, startBeat: 10, durationBeats: 1, measure: 3, label: '骨 E' },
      { midi: 76, startBeat: 11, durationBeats: 1, measure: 3 },
      { midi: 74, startBeat: 12, durationBeats: 0.5, measure: 4, label: '骨 D' },
      { midi: 76, startBeat: 12.5, durationBeats: 0.5, measure: 4 },
      { midi: 74, startBeat: 13, durationBeats: 0.5, measure: 4 },
      { midi: 71, startBeat: 13.5, durationBeats: 0.5, measure: 4, label: '导音', highlight: 'pianYin' },
      { midi: 72, startBeat: 14, durationBeats: 2, measure: 4, label: '归主!', highlight: 'tonic' },
    ],
    melodyBroken: [
      { midi: 72, startBeat: 0, durationBeats: 1, measure: 1 },
      { midi: 72, startBeat: 1, durationBeats: 1, measure: 1 },
      { midi: 79, startBeat: 2, durationBeats: 1, measure: 1 },
      { midi: 79, startBeat: 3, durationBeats: 1, measure: 1 },
      { midi: 81, startBeat: 4, durationBeats: 1, measure: 2 },
      { midi: 81, startBeat: 5, durationBeats: 1, measure: 2 },
      { midi: 79, startBeat: 6, durationBeats: 2, measure: 2 },
      { midi: 77, startBeat: 8, durationBeats: 1, measure: 3 },
      { midi: 77, startBeat: 9, durationBeats: 1, measure: 3 },
      { midi: 76, startBeat: 10, durationBeats: 1, measure: 3 },
      { midi: 76, startBeat: 11, durationBeats: 1, measure: 3 },
      { midi: 74, startBeat: 12, durationBeats: 1, measure: 4 },
      { midi: 74, startBeat: 13, durationBeats: 1, measure: 4 },
      { midi: 74, startBeat: 14, durationBeats: 2, measure: 4, label: '悬空!', highlight: 'warning' },
    ],
  },
  {
    id: 'bach_minuet_contrary',
    shortTitle: '巴赫 × 反向复调',
    title: '巴赫《G 大调小步舞曲 BWV Anh.114》双声部复调',
    gradeTag: 'G2–G4 标杆',
    subtitle: '3/4 宫廷舞步 · 高低声部反向进行（Contrary Motion）立体对话',
    pedagogyNote:
      '试着把右侧「主旋律」静音单听左手低音线条，再切换「破坏：平行八度」——瞬间听懂为什么巴赫用一上一下的反向进行塑造空间感。',
    tonicPc: 7,
    keySignature: 1,
    timeSignature: [3, 4],
    defaultBpm: 108,
    defaultModeId: 'nat_major',
    totalBeats: 12,
    defaultSlots: [
      { cardId: 'violin_solo', stars: 2 },
      { cardId: 'piano_bach', stars: 2 },
      { cardId: 'flute_silver', stars: 1 },
    ],
    variantLabels: {
      original: '巴赫反向原版',
      variation: '高声部加花对位',
      broken: '破坏：呆板平行',
    },
    variantDescriptions: {
      original: '高声部流动八分音符上行时，低音稳步反向呼应，两条声部各自独立呼吸。',
      variation: '在 3/4 舞步骨架上加入装饰经过音与高音木管回声，织体更富层次。',
      broken: '强行把低音改成跟着高声部同向平行八度移动，复调立体空间瞬间变扁平。',
    },
    harmonies: [
      { measure: 1, roman: 'I', functionTag: 'T', rootMidi: 55, chordMidis: [62, 67, 71] },
      { measure: 2, roman: 'I6', functionTag: 'T', rootMidi: 59, chordMidis: [62, 67, 71] },
      { measure: 3, roman: 'IV', functionTag: 'S', rootMidi: 60, chordMidis: [64, 67, 72] },
      { measure: 4, roman: 'V–I', functionTag: 'D', rootMidi: 57, chordMidis: [62, 66, 69] },
    ],
    melodyOriginal: [
      { midi: 74, startBeat: 0, durationBeats: 1, measure: 1, label: '强 D5', highlight: 'tonic' },
      { midi: 67, startBeat: 1, durationBeats: 0.5, measure: 1, label: '↗' },
      { midi: 69, startBeat: 1.5, durationBeats: 0.5, measure: 1 },
      { midi: 71, startBeat: 2, durationBeats: 0.5, measure: 1 },
      { midi: 72, startBeat: 2.5, durationBeats: 0.5, measure: 1 },
      { midi: 74, startBeat: 3, durationBeats: 1, measure: 2, label: '立步 D5', highlight: 'tonic' },
      { midi: 67, startBeat: 4, durationBeats: 1, measure: 2 },
      { midi: 67, startBeat: 5, durationBeats: 1, measure: 2 },
      { midi: 76, startBeat: 6, durationBeats: 1, measure: 3, label: '强 E5' },
      { midi: 72, startBeat: 7, durationBeats: 0.5, measure: 3, label: '↗' },
      { midi: 74, startBeat: 7.5, durationBeats: 0.5, measure: 3 },
      { midi: 76, startBeat: 8, durationBeats: 0.5, measure: 3 },
      { midi: 78, startBeat: 8.5, durationBeats: 0.5, measure: 3, label: '#F导音', highlight: 'pianYin' },
      { midi: 79, startBeat: 9, durationBeats: 1, measure: 4, label: '归主 G5', highlight: 'tonic' },
      { midi: 67, startBeat: 10, durationBeats: 1, measure: 4 },
      { midi: 67, startBeat: 11, durationBeats: 1, measure: 4 },
    ],
    melodyVariation: [
      { midi: 74, startBeat: 0, durationBeats: 0.5, measure: 1, label: '强 D5', highlight: 'tonic' },
      { midi: 76, startBeat: 0.5, durationBeats: 0.5, measure: 1 },
      { midi: 67, startBeat: 1, durationBeats: 0.5, measure: 1 },
      { midi: 69, startBeat: 1.5, durationBeats: 0.5, measure: 1 },
      { midi: 71, startBeat: 2, durationBeats: 0.5, measure: 1 },
      { midi: 72, startBeat: 2.5, durationBeats: 0.5, measure: 1 },
      { midi: 74, startBeat: 3, durationBeats: 1, measure: 2, label: '立步', highlight: 'tonic' },
      { midi: 71, startBeat: 4, durationBeats: 0.5, measure: 2 },
      { midi: 69, startBeat: 4.5, durationBeats: 0.5, measure: 2 },
      { midi: 67, startBeat: 5, durationBeats: 1, measure: 2 },
      { midi: 76, startBeat: 6, durationBeats: 1, measure: 3, label: '强 E5' },
      { midi: 72, startBeat: 7, durationBeats: 0.5, measure: 3 },
      { midi: 74, startBeat: 7.5, durationBeats: 0.5, measure: 3 },
      { midi: 76, startBeat: 8, durationBeats: 0.5, measure: 3 },
      { midi: 78, startBeat: 8.5, durationBeats: 0.5, measure: 3, label: '#F', highlight: 'pianYin' },
      { midi: 79, startBeat: 9, durationBeats: 1.5, measure: 4, label: '归主', highlight: 'tonic' },
      { midi: 74, startBeat: 10.5, durationBeats: 0.5, measure: 4 },
      { midi: 67, startBeat: 11, durationBeats: 1, measure: 4 },
    ],
    melodyBroken: [
      { midi: 74, startBeat: 0, durationBeats: 1, measure: 1, label: '平行!' },
      { midi: 67, startBeat: 1, durationBeats: 1, measure: 1 },
      { midi: 71, startBeat: 2, durationBeats: 1, measure: 1 },
      { midi: 74, startBeat: 3, durationBeats: 1, measure: 2 },
      { midi: 67, startBeat: 4, durationBeats: 1, measure: 2 },
      { midi: 67, startBeat: 5, durationBeats: 1, measure: 2 },
      { midi: 76, startBeat: 6, durationBeats: 1, measure: 3 },
      { midi: 72, startBeat: 7, durationBeats: 1, measure: 3 },
      { midi: 76, startBeat: 8, durationBeats: 1, measure: 3 },
      { midi: 79, startBeat: 9, durationBeats: 1, measure: 4, highlight: 'warning' },
      { midi: 67, startBeat: 10, durationBeats: 1, measure: 4 },
      { midi: 67, startBeat: 11, durationBeats: 1, measure: 4 },
    ],
    bassOriginal: [
      { midi: 55, startBeat: 0, durationBeats: 2, measure: 1, label: '低 G3' },
      { midi: 54, startBeat: 2, durationBeats: 1, measure: 1, label: '↘ 反向' },
      { midi: 59, startBeat: 3, durationBeats: 2, measure: 2, label: 'B3' },
      { midi: 55, startBeat: 5, durationBeats: 1, measure: 2 },
      { midi: 60, startBeat: 6, durationBeats: 2, measure: 3, label: 'C4' },
      { midi: 59, startBeat: 8, durationBeats: 1, measure: 3, label: '↘ 反向' },
      { midi: 59, startBeat: 9, durationBeats: 1, measure: 4, label: '收敛' },
      { midi: 57, startBeat: 10, durationBeats: 1, measure: 4 },
      { midi: 55, startBeat: 11, durationBeats: 1, measure: 4, label: '归主' },
    ],
    bassBroken: [
      { midi: 62, startBeat: 0, durationBeats: 1, measure: 1, label: '//8', highlight: 'warning' },
      { midi: 55, startBeat: 1, durationBeats: 1, measure: 1, highlight: 'warning' },
      { midi: 59, startBeat: 2, durationBeats: 1, measure: 1, highlight: 'warning' },
      { midi: 62, startBeat: 3, durationBeats: 1, measure: 2, highlight: 'warning' },
      { midi: 55, startBeat: 4, durationBeats: 1, measure: 2 },
      { midi: 55, startBeat: 5, durationBeats: 1, measure: 2 },
      { midi: 64, startBeat: 6, durationBeats: 1, measure: 3, label: '//8', highlight: 'warning' },
      { midi: 60, startBeat: 7, durationBeats: 1, measure: 3, highlight: 'warning' },
      { midi: 64, startBeat: 8, durationBeats: 1, measure: 3, highlight: 'warning' },
      { midi: 67, startBeat: 9, durationBeats: 1, measure: 4, highlight: 'warning' },
      { midi: 55, startBeat: 10, durationBeats: 1, measure: 4 },
      { midi: 55, startBeat: 11, durationBeats: 1, measure: 4 },
    ],
  },
  {
    id: 'chunjiang_qingyue',
    shortTitle: '春江花月夜 · 偏音',
    title: '《春江花月夜》清乐偏音密码（清乐 vs 雅乐 vs 纯五声）',
    gradeTag: 'G5–G8 标杆',
    subtitle: '摘除清角 F 与变宫 B，踩拍瞬间听懂中式线条的精密张力开关',
    pedagogyNote:
      '循环中直接切换「原版清乐」→「变奏雅乐(#F)」→「破坏：去偏音纯五声」——无需背诵唐诗形容词，用耳朵实证中国七声偏音如何制造起承转合。',
    tonicPc: 0,
    keySignature: 0,
    timeSignature: [4, 4],
    defaultBpm: 76,
    defaultModeId: 'hept_qingyue',
    totalBeats: 16,
    defaultSlots: [
      { cardId: 'guzheng_pent', stars: 3 },
      { cardId: 'piano_alberti', stars: 1 },
      { cardId: 'flute_silver', stars: 2 },
    ],
    variantLabels: {
      original: '原韵：清乐偏音',
      variation: '变奏：雅乐变徵#4',
      broken: '破坏：摘除偏音',
    },
    variantDescriptions: {
      original: '第 2 小节清角(F)下行经过、第 4 小节变宫(B)半音引力收束宫音，婉转含蓄。',
      variation: '将清角替换为雅乐变徵(#F)，立现苍凉古朴的钟磬雅乐色彩。',
      broken: '强行删去 F 与 B 退化为直白纯五声，旋律呼吸感与跌宕张力立刻变平。',
    },
    harmonies: [
      { measure: 1, roman: '宫(C5)', functionTag: 'T', rootMidi: 48, chordMidis: [60, 67, 72] },
      { measure: 2, roman: '羽(A5)', functionTag: 'S', rootMidi: 45, chordMidis: [57, 64, 69] },
      { measure: 3, roman: '徵(G5)', functionTag: 'D', rootMidi: 55, chordMidis: [62, 67, 74] },
      { measure: 4, roman: '宫(C5)', functionTag: 'T', rootMidi: 48, chordMidis: [60, 67, 72] },
    ],
    melodyOriginal: [
      { midi: 64, startBeat: 0, durationBeats: 1, measure: 1, label: '角' },
      { midi: 67, startBeat: 1, durationBeats: 1, measure: 1, label: '徵' },
      { midi: 69, startBeat: 2, durationBeats: 1, measure: 1, label: '羽' },
      { midi: 72, startBeat: 3, durationBeats: 1, measure: 1, label: '宫', highlight: 'tonic' },
      { midi: 69, startBeat: 4, durationBeats: 1, measure: 2, label: '羽' },
      { midi: 67, startBeat: 5, durationBeats: 1, measure: 2, label: '徵' },
      { midi: 65, startBeat: 6, durationBeats: 1, measure: 2, label: '清角 F', highlight: 'pianYin' },
      { midi: 64, startBeat: 7, durationBeats: 1, measure: 2, label: '角' },
      { midi: 62, startBeat: 8, durationBeats: 1.5, measure: 3, label: '商' },
      { midi: 64, startBeat: 9.5, durationBeats: 0.5, measure: 3, label: '角' },
      { midi: 67, startBeat: 10, durationBeats: 2, measure: 3, label: '徵' },
      { midi: 71, startBeat: 12, durationBeats: 1, measure: 4, label: '变宫 B', highlight: 'pianYin' },
      { midi: 72, startBeat: 13, durationBeats: 3, measure: 4, label: '宫', highlight: 'tonic' },
    ],
    melodyVariation: [
      { midi: 64, startBeat: 0, durationBeats: 1, measure: 1, label: '角' },
      { midi: 67, startBeat: 1, durationBeats: 1, measure: 1, label: '徵' },
      { midi: 69, startBeat: 2, durationBeats: 1, measure: 1, label: '羽' },
      { midi: 72, startBeat: 3, durationBeats: 1, measure: 1, label: '宫', highlight: 'tonic' },
      { midi: 69, startBeat: 4, durationBeats: 1, measure: 2, label: '羽' },
      { midi: 67, startBeat: 5, durationBeats: 1, measure: 2, label: '徵' },
      { midi: 66, startBeat: 6, durationBeats: 1, measure: 2, label: '变徵 #F', highlight: 'pianYin' },
      { midi: 64, startBeat: 7, durationBeats: 1, measure: 2, label: '角' },
      { midi: 62, startBeat: 8, durationBeats: 1.5, measure: 3, label: '商' },
      { midi: 64, startBeat: 9.5, durationBeats: 0.5, measure: 3, label: '角' },
      { midi: 67, startBeat: 10, durationBeats: 2, measure: 3, label: '徵' },
      { midi: 71, startBeat: 12, durationBeats: 1, measure: 4, label: '变宫 B', highlight: 'pianYin' },
      { midi: 72, startBeat: 13, durationBeats: 3, measure: 4, label: '宫', highlight: 'tonic' },
    ],
    melodyBroken: [
      { midi: 64, startBeat: 0, durationBeats: 1, measure: 1, label: '角' },
      { midi: 67, startBeat: 1, durationBeats: 1, measure: 1, label: '徵' },
      { midi: 69, startBeat: 2, durationBeats: 1, measure: 1, label: '羽' },
      { midi: 72, startBeat: 3, durationBeats: 1, measure: 1, label: '宫', highlight: 'tonic' },
      { midi: 69, startBeat: 4, durationBeats: 1, measure: 2, label: '羽' },
      { midi: 67, startBeat: 5, durationBeats: 1, measure: 2, label: '徵' },
      { midi: 67, startBeat: 6, durationBeats: 1, measure: 2, label: '去偏音', highlight: 'warning' },
      { midi: 64, startBeat: 7, durationBeats: 1, measure: 2, label: '角' },
      { midi: 62, startBeat: 8, durationBeats: 1.5, measure: 3, label: '商' },
      { midi: 64, startBeat: 9.5, durationBeats: 0.5, measure: 3, label: '角' },
      { midi: 67, startBeat: 10, durationBeats: 2, measure: 3, label: '徵' },
      { midi: 69, startBeat: 12, durationBeats: 1, measure: 4, label: '去偏音', highlight: 'warning' },
      { midi: 72, startBeat: 13, durationBeats: 3, measure: 4, label: '宫', highlight: 'tonic' },
    ],
  },
  {
    id: 'mozart_k545_modulation',
    shortTitle: '莫扎特 K.545 转调',
    title: '莫扎特 K.545 主题句与 #F 属调转调枢轴',
    gradeTag: 'G5 标杆',
    subtitle: '第 4 小节临时 #F 导音强力牵引转入 G 属调 + 阿尔贝蒂永动机',
    pedagogyNote:
      '保持循环播放，一键把第 4 小节的临时升 F 导音抹成还原 F——立刻听懂古典奏鸣曲“主调 → 属调远征”的调性位移密码。',
    tonicPc: 0,
    keySignature: 0,
    timeSignature: [4, 4],
    defaultBpm: 98,
    defaultModeId: 'nat_major',
    totalBeats: 16,
    defaultSlots: [
      { cardId: 'piano_lead', stars: 2 },
      { cardId: 'piano_alberti', stars: 3 },
      { cardId: 'violin_solo', stars: 1 },
    ],
    variantLabels: {
      original: '原版：#F 属调转调',
      variation: '室内乐展开织体',
      broken: '破坏：抹除 #F 塌陷',
    },
    variantDescriptions: {
      original: '前两小节确立 C 大调 I–V43–I6，第 4 小节引入新导音 #F 强力转入 G 属调。',
      variation: '高声部叠入八分音符优雅推进，阿尔贝蒂织体与弦乐托底构建维也纳室乐感。',
      broken: '把临时 #F 强行改为还原 F，丧失向 G 大调迈进的导音引力，副部转调彻底塌陷。',
    },
    harmonies: [
      { measure: 1, roman: 'I', functionTag: 'T', rootMidi: 48, chordMidis: [60, 64, 67] },
      { measure: 2, roman: 'V43–I6', functionTag: 'D', rootMidi: 50, chordMidis: [59, 62, 65] },
      { measure: 3, roman: 'ii6', functionTag: 'S', rootMidi: 53, chordMidis: [57, 62, 65] },
      {
        measure: 4,
        roman: 'V/V→V',
        functionTag: 'D',
        rootMidi: 50,
        chordMidis: [62, 66, 69],
        splitAtBeat: 1.5,
        secondHalf: { roman: 'V (G)', rootMidi: 43, chordMidis: [59, 62, 67] },
      },
    ],
    melodyOriginal: [
      { midi: 72, startBeat: 0, durationBeats: 2, measure: 1, label: 'I 根', highlight: 'tonic' },
      { midi: 76, startBeat: 2, durationBeats: 1, measure: 1, label: 'I 三' },
      { midi: 79, startBeat: 3, durationBeats: 1, measure: 1, label: 'I 五' },
      { midi: 71, startBeat: 4, durationBeats: 1.5, measure: 2, label: 'V 导音', highlight: 'pianYin' },
      { midi: 72, startBeat: 5.5, durationBeats: 0.5, measure: 2, label: '解决' },
      { midi: 74, startBeat: 6, durationBeats: 1, measure: 2, label: 'V43' },
      { midi: 72, startBeat: 7, durationBeats: 1, measure: 2, label: 'I6' },
      { midi: 69, startBeat: 8, durationBeats: 1, measure: 3, label: 'ii6' },
      { midi: 71, startBeat: 9, durationBeats: 1, measure: 3 },
      { midi: 72, startBeat: 10, durationBeats: 1, measure: 3 },
      { midi: 74, startBeat: 11, durationBeats: 1, measure: 3, label: '属准备' },
      { midi: 78, startBeat: 12, durationBeats: 1.5, measure: 4, label: '升F导音', highlight: 'pianYin' },
      { midi: 79, startBeat: 13.5, durationBeats: 2.5, measure: 4, label: '转G属调', highlight: 'tonic' },
    ],
    melodyVariation: [
      { midi: 72, startBeat: 0, durationBeats: 1.5, measure: 1, label: 'I', highlight: 'tonic' },
      { midi: 74, startBeat: 1.5, durationBeats: 0.5, measure: 1 },
      { midi: 76, startBeat: 2, durationBeats: 1, measure: 1 },
      { midi: 79, startBeat: 3, durationBeats: 1, measure: 1 },
      { midi: 71, startBeat: 4, durationBeats: 1, measure: 2, label: '导音', highlight: 'pianYin' },
      { midi: 72, startBeat: 5, durationBeats: 0.5, measure: 2 },
      { midi: 74, startBeat: 5.5, durationBeats: 0.5, measure: 2 },
      { midi: 74, startBeat: 6, durationBeats: 1, measure: 2 },
      { midi: 72, startBeat: 7, durationBeats: 1, measure: 2 },
      { midi: 69, startBeat: 8, durationBeats: 0.5, measure: 3 },
      { midi: 71, startBeat: 8.5, durationBeats: 0.5, measure: 3 },
      { midi: 72, startBeat: 9, durationBeats: 1, measure: 3 },
      { midi: 74, startBeat: 10, durationBeats: 1, measure: 3 },
      { midi: 76, startBeat: 11, durationBeats: 1, measure: 3 },
      { midi: 78, startBeat: 12, durationBeats: 1.5, measure: 4, label: '#F→G', highlight: 'pianYin' },
      { midi: 79, startBeat: 13.5, durationBeats: 2.5, measure: 4, label: 'G属调', highlight: 'tonic' },
    ],
    melodyBroken: [
      { midi: 72, startBeat: 0, durationBeats: 2, measure: 1, label: 'I', highlight: 'tonic' },
      { midi: 76, startBeat: 2, durationBeats: 1, measure: 1 },
      { midi: 79, startBeat: 3, durationBeats: 1, measure: 1 },
      { midi: 71, startBeat: 4, durationBeats: 1.5, measure: 2 },
      { midi: 72, startBeat: 5.5, durationBeats: 0.5, measure: 2 },
      { midi: 74, startBeat: 6, durationBeats: 1, measure: 2 },
      { midi: 72, startBeat: 7, durationBeats: 1, measure: 2 },
      { midi: 69, startBeat: 8, durationBeats: 1, measure: 3 },
      { midi: 71, startBeat: 9, durationBeats: 1, measure: 3 },
      { midi: 72, startBeat: 10, durationBeats: 1, measure: 3 },
      { midi: 74, startBeat: 11, durationBeats: 1, measure: 3 },
      { midi: 77, startBeat: 12, durationBeats: 1.5, measure: 4, label: '还原F塌陷', highlight: 'warning' },
      { midi: 79, startBeat: 13.5, durationBeats: 2.5, measure: 4, label: '无转调感' },
    ],
  },
  {
    id: 'sposobin_cadence_lab',
    shortTitle: '四声部避坑台',
    title: '斯波索宾四声部黄金终止式 vs 平行五八度红笔对照',
    gradeTag: 'G5–G7 标杆',
    subtitle: 'SATB 四声部实时联动大谱表 · 用耳朵+红笔抓捕平行五八度',
    pedagogyNote:
      '本例同步渲染四声部大谱表：点击「破坏：平行五八度」会直接触发真实斯波索宾红笔警报（// 5、// 8），同时拆开各层听辨内声部走向。',
    tonicPc: 0,
    keySignature: 0,
    timeSignature: [4, 4],
    defaultBpm: 80,
    defaultModeId: 'nat_major',
    totalBeats: 16,
    defaultSlots: [
      { cardId: 'vocal_choir', stars: 2 },
      { cardId: 'violin_solo', stars: 1 },
      { cardId: 'guitar_nylon', stars: 1 },
      { cardId: 'piano_bach', stars: 1 },
    ],
    variantLabels: {
      original: '典范：I–ii6–V7–I',
      variation: '展开：含 K64 终止',
      broken: '破坏：触发平行五度',
    },
    variantDescriptions: {
      original: '严格零违规四声部进行：低音与外声部反向平衡，V7 导音上行、七音下行解决。',
      variation: '加入古典终止四六和弦 K64 铺垫属和弦，听出音乐会终曲般的庄重仪式感。',
      broken: '故意写入 IV → V 原位同向平行上行，实时触发红笔「平行五度/八度」告警！',
    },
    harmonies: [
      { measure: 1, roman: 'I', functionTag: 'T', rootMidi: 48, chordMidis: [60, 64, 67] },
      { measure: 2, roman: 'ii6', functionTag: 'S', rootMidi: 53, chordMidis: [57, 62, 65] },
      { measure: 3, roman: 'V7', functionTag: 'D', rootMidi: 55, chordMidis: [59, 62, 65] },
      { measure: 4, roman: 'I', functionTag: 'T', rootMidi: 48, chordMidis: [60, 60, 64] },
    ],
    satbOriginal: [
      { roman: 'I', functionTag: 'T', voices: [48, 60, 64, 67] },
      { roman: 'ii6', functionTag: 'S', voices: [53, 57, 62, 65] },
      { roman: 'V7', functionTag: 'D', voices: [55, 59, 62, 65] },
      { roman: 'I', functionTag: 'T', voices: [48, 60, 60, 64] },
    ],
    satbVariation: [
      { roman: 'I', functionTag: 'T', voices: [48, 60, 64, 67] },
      { roman: 'K64', functionTag: 'D', voices: [55, 60, 64, 67] },
      { roman: 'V7', functionTag: 'D', voices: [55, 59, 62, 65] },
      { roman: 'I', functionTag: 'T', voices: [48, 60, 60, 64] },
    ],
    satbBroken: [
      { roman: 'I', functionTag: 'T', voices: [48, 60, 64, 67] },
      { roman: 'IV', functionTag: 'S', voices: [53, 60, 65, 69] },
      { roman: 'V', functionTag: 'D', voices: [55, 62, 67, 71] },
      { roman: 'I', functionTag: 'T', voices: [48, 60, 60, 64] },
    ],
    melodyOriginal: [
      { midi: 67, startBeat: 0, durationBeats: 4, measure: 1, label: 'I 高音 G4', highlight: 'tonic' },
      { midi: 65, startBeat: 4, durationBeats: 4, measure: 2, label: 'ii6 F4' },
      { midi: 65, startBeat: 8, durationBeats: 4, measure: 3, label: 'V7 七音 F4', highlight: 'pianYin' },
      { midi: 64, startBeat: 12, durationBeats: 4, measure: 4, label: '下行解决 E4', highlight: 'tonic' },
    ],
    melodyVariation: [
      { midi: 67, startBeat: 0, durationBeats: 4, measure: 1, label: 'I', highlight: 'tonic' },
      { midi: 67, startBeat: 4, durationBeats: 4, measure: 2, label: 'K64 保持' },
      { midi: 65, startBeat: 8, durationBeats: 4, measure: 3, label: 'V7 七音', highlight: 'pianYin' },
      { midi: 64, startBeat: 12, durationBeats: 4, measure: 4, label: '解决至 I', highlight: 'tonic' },
    ],
    melodyBroken: [
      { midi: 67, startBeat: 0, durationBeats: 4, measure: 1, label: 'I' },
      { midi: 69, startBeat: 4, durationBeats: 4, measure: 2, label: 'IV' },
      { midi: 71, startBeat: 8, durationBeats: 4, measure: 3, label: 'V //5 //8!', highlight: 'warning' },
      { midi: 64, startBeat: 12, durationBeats: 4, measure: 4, label: 'I' },
    ],
  },
  {
    id: 'pentatonic_meets_chamber',
    shortTitle: '国风五声 × 室内乐',
    title: 'G 徵中国五声 × 西方室内乐跨界合奏',
    gradeTag: '全学段跨界',
    subtitle: '古筝 G 徵五声 + 吉他琶音 + 小提琴副线 + 切分打击乐',
    pedagogyNote:
      '体验如何用空五度与非三度伴奏优雅托举中国五声旋律；切到上方「调式染色器」试试把同一套乐团秒切为燕乐七声或和声小调！',
    tonicPc: 7,
    keySignature: 0,
    timeSignature: [4, 4],
    defaultBpm: 92,
    defaultModeId: 'pent_zhi',
    totalBeats: 16,
    defaultSlots: [
      { cardId: 'guzheng_pent', stars: 2 },
      { cardId: 'guitar_nylon', stars: 2 },
      { cardId: 'violin_solo', stars: 2 },
      { cardId: 'perc_pulse', stars: 2 },
    ],
    variantLabels: {
      original: '原韵：G 徵五声',
      variation: '切分织体展开',
      broken: '破坏：生硬半音撞击',
    },
    variantDescriptions: {
      original: 'G 徵主落音明朗热烈，西方吉他与小提琴以五声空五度呼应，零违和跨界。',
      variation: '加入切分推进与八度呼应，提升室内乐声部对话密度。',
      broken: '强行引入非五声强半音撞击音破坏纯五声透明协和感，对比调式边界。',
    },
    harmonies: [
      { measure: 1, roman: '徵(G5)', functionTag: 'T', rootMidi: 55, chordMidis: [62, 67, 74] },
      { measure: 2, roman: '羽(A5)', functionTag: 'S', rootMidi: 45, chordMidis: [57, 64, 69] },
      { measure: 3, roman: '宫(C5)', functionTag: 'S', rootMidi: 48, chordMidis: [60, 67, 72] },
      { measure: 4, roman: '徵(G5)', functionTag: 'T', rootMidi: 55, chordMidis: [62, 67, 74] },
    ],
    melodyOriginal: [
      { midi: 67, startBeat: 0, durationBeats: 1, measure: 1, label: '徵 G', highlight: 'tonic' },
      { midi: 69, startBeat: 1, durationBeats: 0.5, measure: 1, label: '羽' },
      { midi: 72, startBeat: 1.5, durationBeats: 0.5, measure: 1, label: '宫' },
      { midi: 74, startBeat: 2, durationBeats: 2, measure: 1, label: '商 D' },
      { midi: 76, startBeat: 4, durationBeats: 1, measure: 2, label: '角 E' },
      { midi: 74, startBeat: 5, durationBeats: 1, measure: 2, label: '商' },
      { midi: 72, startBeat: 6, durationBeats: 2, measure: 2, label: '宫 C' },
      { midi: 69, startBeat: 8, durationBeats: 1, measure: 3, label: '羽 A' },
      { midi: 72, startBeat: 9, durationBeats: 0.5, measure: 3 },
      { midi: 74, startBeat: 9.5, durationBeats: 0.5, measure: 3 },
      { midi: 72, startBeat: 10, durationBeats: 1, measure: 3 },
      { midi: 69, startBeat: 11, durationBeats: 1, measure: 3 },
      { midi: 67, startBeat: 12, durationBeats: 4, measure: 4, label: '落徵 G', highlight: 'tonic' },
    ],
    melodyVariation: [
      { midi: 67, startBeat: 0, durationBeats: 0.5, measure: 1, label: '徵', highlight: 'tonic' },
      { midi: 74, startBeat: 0.5, durationBeats: 1, measure: 1, label: '切分' },
      { midi: 72, startBeat: 1.5, durationBeats: 0.5, measure: 1 },
      { midi: 74, startBeat: 2, durationBeats: 1, measure: 1 },
      { midi: 76, startBeat: 3, durationBeats: 1, measure: 1 },
      { midi: 79, startBeat: 4, durationBeats: 1, measure: 2, label: '高徵', highlight: 'tonic' },
      { midi: 76, startBeat: 5, durationBeats: 1, measure: 2 },
      { midi: 74, startBeat: 6, durationBeats: 1, measure: 2 },
      { midi: 72, startBeat: 7, durationBeats: 1, measure: 2 },
      { midi: 69, startBeat: 8, durationBeats: 1, measure: 3 },
      { midi: 72, startBeat: 9, durationBeats: 1, measure: 3 },
      { midi: 74, startBeat: 10, durationBeats: 1, measure: 3 },
      { midi: 69, startBeat: 11, durationBeats: 1, measure: 3 },
      { midi: 67, startBeat: 12, durationBeats: 4, measure: 4, label: '归徵', highlight: 'tonic' },
    ],
    melodyBroken: [
      { midi: 67, startBeat: 0, durationBeats: 1, measure: 1 },
      { midi: 68, startBeat: 1, durationBeats: 1, measure: 1, label: '撞击!', highlight: 'warning' },
      { midi: 73, startBeat: 2, durationBeats: 2, measure: 1, label: '三全音!', highlight: 'warning' },
      { midi: 76, startBeat: 4, durationBeats: 1, measure: 2 },
      { midi: 73, startBeat: 5, durationBeats: 1, measure: 2, highlight: 'warning' },
      { midi: 71, startBeat: 6, durationBeats: 2, measure: 2 },
      { midi: 69, startBeat: 8, durationBeats: 2, measure: 3 },
      { midi: 73, startBeat: 10, durationBeats: 2, measure: 3, highlight: 'warning' },
      { midi: 67, startBeat: 12, durationBeats: 4, measure: 4 },
    ],
  },
] as const;

export const ENSEMBLE_WORK_MAP: Record<string, EnsembleWorkSpec> = Object.fromEntries(
  ENSEMBLE_WORKS.map((w) => [w.id, w]),
);

export const MIXER_MODES_OPTIONS: ReadonlyArray<{ id: string; label: string; shortTag: string }> = [
  { id: 'nat_major', label: '自然大调', shortTag: '大调' },
  { id: 'nat_minor', label: '自然小调', shortTag: '自然小' },
  { id: 'harm_minor', label: '和声小调（#VII导音）', shortTag: '和声小' },
  { id: 'pent_gong', label: '中国五声 · 宫调式', shortTag: '五声宫' },
  { id: 'pent_zhi', label: '中国五声 · 徵调式', shortTag: '五声徵' },
  { id: 'hept_qingyue', label: '民族七声 · 清乐（清角/变宫）', shortTag: '清乐七声' },
  { id: 'hept_yayue', label: '民族七声 · 雅乐（变徵#4）', shortTag: '雅乐七声' },
  { id: 'hept_yanyue', label: '民族七声 · 燕乐（闰b7）', shortTag: '燕乐七声' },
];

export interface ScheduledMixerEvent {
  layer: MixerLayerId;
  instrument: MixerInstrumentId;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  measure: number;
  label?: string;
  highlight?: 'normal' | 'tonic' | 'pianYin' | 'warning';
  bendCents?: number;
  violinArticulation?: 'detache' | 'legato' | 'staccato' | 'spiccato';
  accent?: boolean;
  /** Optional explicit round attribution for multi-round scores with barline-crossing anticipations */
  displayRound?: 1 | 2;
  /** True when this event enters early before a barline and ties into the next measure */
  tiesAcrossBarline?: boolean;
}

export interface GrammarTraitBadge {
  id: string;
  label: string;
  category: 'mode' | 'texture' | 'harmony' | 'counterpoint' | 'rhythm' | 'warning';
  detail: string;
  severity: 'info' | 'gold' | 'error';
  relatedMeasures?: number[];
}

export interface ResolvedEnsemblePlan {
  signature: string;
  /** Signature covering only musical content (excludes bpm & gain-only mixer state) */
  musicalSignature: string;
  workId: string;
  workTitle: string;
  keySignature: number;
  timeSignature: [number, number];
  totalBeats: number;
  beatsPerBar: number;
  bpm: number;
  modeId: string;
  variant: MixStructureVariant;
  phase: MixPracticePhase;
  layerAssignments: Record<MixerLayerId, BoardSlotState | null>;
  events: ScheduledMixerEvent[];
  melodyScoreNotes: WorkMelodyNote[];
  bassScoreNotes: WorkMelodyNote[];
  traits: GrammarTraitBadge[];
  voiceLeadingIssues: VoiceLeadingIssue[];
  consonanceAvg: number;
  fourPartPreview?: FourPartChord[];
}

export function createInitialMixState(workId = 'bach_minuet_contrary'): EnsembleMixState {
  const work = ENSEMBLE_WORK_MAP[workId] ?? ENSEMBLE_WORKS[0];
  return {
    workId: work.id,
    modeId: work.defaultModeId,
    bpm: work.defaultBpm,
    timeSignature: work.timeSignature,
    variant: 'original',
    phase: 'full',
    slots: work.defaultSlots.map((s) => ({ ...s })),
    mutedLayers: [],
    soloLayer: null,
  };
}

export function createCustomMelodyMixState(
  notes: CustomMelodyNote[],
  options?: { modeId?: string; title?: string; timeSignature?: [number, number]; bpm?: number },
): EnsembleMixState {
  const sanitized = notes
    .filter((n) => Number.isFinite(n.midi) && Number.isFinite(n.beats) && n.beats > 0)
    .slice(0, 32)
    .map((n) => ({
      midi: Math.max(48, Math.min(88, Math.round(n.midi))),
      beats: Math.max(0.25, Math.min(4, Math.round(n.beats * 4) / 4)),
    }));
  const modeId = options?.modeId ?? 'pent_gong';
  const baseTonicPc =
    modeId === 'pent_zhi' ? 7 : modeId === 'nat_minor' || modeId === 'harm_minor' ? 9 : 0;
  const isPent = modeId.startsWith('pent_') || modeId.startsWith('hept_');
  return {
    workId: 'custom',
    modeId,
    baseModeId: modeId,
    baseTonicPc,
    bpm: options?.bpm ?? 92,
    timeSignature: options?.timeSignature ?? [2, 4],
    variant: 'original',
    phase: 'full',
    slots: isPent
      ? [
          { cardId: 'guzheng_pent', stars: 2 },
          { cardId: 'piano_alberti', stars: 1 },
          { cardId: 'flute_silver', stars: 1 },
        ]
      : [
          { cardId: 'piano_lead', stars: 2 },
          { cardId: 'piano_alberti', stars: 2 },
          { cardId: 'perc_pulse', stars: 1 },
        ],
    mutedLayers: [],
    soloLayer: null,
    customMelody: sanitized.length > 0 ? sanitized : [{ midi: 60, beats: 1 }, { midi: 64, beats: 1 }, { midi: 67, beats: 1 }, { midi: 72, beats: 1 }],
    customTitle: options?.title ?? '我的原创旋律合奏',
  };
}

/**
 * Quantizes any MIDI pitch smoothly into a target scale/mode relative to tonicPc
 * so the Mode Modulator transforms melodies & accompaniments live on the beat.
 */
export function remapMidiToMode(midi: number, tonicPc: number, modeId: string): number {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) return midi;
  const intervals = mode.intervals.filter((iv) => iv < 12);
  const rel = ((Math.round(midi) - tonicPc) % 12 + 12) % 12;
  if (intervals.includes(rel)) return Math.round(midi);

  let bestDelta = 12;
  for (const iv of intervals) {
    let diff = iv - rel;
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;
    if (Math.abs(diff) < Math.abs(bestDelta)) {
      bestDelta = diff;
    }
  }
  return Math.round(midi) + bestDelta;
}

/**
 * Assigns board slots across the 4 polyphonic layers using role weights and
 * PreferNoRepeat anti-collision allocation (matching TFT mixer's clean layering).
 */
export function assignCardsToLayers(
  slots: BoardSlotState[],
): Record<MixerLayerId, BoardSlotState | null> {
  const assignments: Record<MixerLayerId, BoardSlotState | null> = {
    melody: null,
    harmony: null,
    bass: null,
    extra: null,
  };
  const validSlots = slots.filter((s) => Boolean(ENSEMBLE_CARD_MAP[s.cardId]));
  if (validSlots.length === 0) return assignments;

  const usedIndices = new Set<number>();

  // 1) Honor explicit manual layer locks first
  validSlots.forEach((slot, idx) => {
    if (slot.lockedLayer && !assignments[slot.lockedLayer]) {
      assignments[slot.lockedLayer] = slot;
      usedIndices.add(idx);
    }
  });

  // 2) Assign remaining slots to open layers by global highest musical role fit
  //    (PreferNoRepeat + natural register affinity so treble instruments never get pulled into bass).
  const candidatePairs: Array<{ slotIdx: number; layer: MixerLayerId; score: number }> = [];
  validSlots.forEach((slot, slotIdx) => {
    if (usedIndices.has(slotIdx)) return;
    const def = ENSEMBLE_CARD_MAP[slot.cardId];
    if (!def) return;
    for (const layer of MIXER_LAYERS) {
      if (assignments[layer]) continue;
      const baseWeight = def.roleWeights[layer] ?? 0;
      if (baseWeight < 25) continue;
      if (def.instrument === 'percussion' && (layer === 'melody' || layer === 'harmony')) {
        continue;
      }
      const prefBonus =
        def.preferredRoles[0] === layer ? 16 : def.preferredRoles[1] === layer ? 6 : 0;
      const starBonus = slot.stars * 2;
      candidatePairs.push({ slotIdx, layer, score: baseWeight + prefBonus + starBonus });
    }
  });

  candidatePairs.sort((a, b) => b.score - a.score);
  for (const pair of candidatePairs) {
    if (usedIndices.has(pair.slotIdx) || assignments[pair.layer]) continue;
    assignments[pair.layer] = validSlots[pair.slotIdx];
    usedIndices.add(pair.slotIdx);
  }

  return assignments;
}

function buildCustomWorkSpec(state: EnsembleMixState): EnsembleWorkSpec {
  const rawNotes =
    state.customMelody && state.customMelody.length > 0
      ? state.customMelody
      : [
          { midi: 60, beats: 1 },
          { midi: 64, beats: 1 },
          { midi: 67, beats: 1 },
          { midi: 64, beats: 1 },
          { midi: 69, beats: 1 },
          { midi: 67, beats: 1 },
          { midi: 64, beats: 1 },
          { midi: 60, beats: 1 },
        ];
  const beatsPerBar = Math.max(2, state.timeSignature[0] || 4);
  let cursor = 0;
  const melodyOriginal: WorkMelodyNote[] = rawNotes.map((n, idx) => {
    const startBeat = cursor;
    cursor += n.beats;
    const measure = Math.floor(startBeat / beatsPerBar) + 1;
    return {
      midi: n.midi,
      startBeat,
      durationBeats: n.beats,
      measure,
      label: idx === rawNotes.length - 1 ? '收束' : undefined,
      highlight: idx === rawNotes.length - 1 ? 'tonic' : 'normal',
    };
  });
  const totalBars = Math.max(1, Math.ceil(cursor / beatsPerBar));
  const totalBeats = totalBars * beatsPerBar;
  const baseModeId = state.baseModeId ?? state.modeId;
  const tonicPc =
    state.baseTonicPc ??
    (baseModeId === 'pent_zhi' ? 7 : baseModeId === 'nat_minor' || baseModeId === 'harm_minor' ? 9 : 0);
  const baseRoot = tonicPc === 7 ? 43 : tonicPc === 9 ? 45 : 48; // G2, A2, or C3
  const isMinor = state.modeId === 'nat_minor' || state.modeId === 'harm_minor';
  const isHarmMinor = state.modeId === 'harm_minor';
  const isPent = state.modeId.startsWith('pent_') || state.modeId.startsWith('hept_');

  const harmonies: WorkMeasureHarmony[] = Array.from({ length: totalBars }, (_, i) => {
    const pos = i % 4;
    if (isPent) {
      const roots = [baseRoot, baseRoot + 7, baseRoot + 5, baseRoot];
      const romans =
        state.modeId === 'pent_zhi'
          ? tonicPc === 7
            ? ['徵(G5)', '商(D5)', '宫(C5)', '徵(G5)']
            : ['徵(I)', '商(V)', '宫(IV)', '徵(I)']
          : ['宫(I)', '徵(V)', '角/下属', '宫(I)'];
      const r = roots[pos];
      return {
        measure: i + 1,
        roman: romans[pos],
        functionTag: pos === 1 ? 'D' : pos === 2 ? 'S' : 'T',
        rootMidi: r,
        chordMidis: [r + 12, r + 19, r + 24],
      };
    }
    const roots = [baseRoot, baseRoot + 5, baseRoot + 7, baseRoot];
    const romans = isMinor
      ? isHarmMinor
        ? ['i', 'iv', 'V', 'i']
        : ['i', 'iv', 'v', 'i']
      : ['I', 'IV', 'V', 'I'];
    const r = roots[pos];
    const third = isMinor && pos === 2 && isHarmMinor ? 4 : isMinor ? 3 : 4;
    return {
      measure: i + 1,
      roman: romans[pos],
      functionTag: pos === 2 ? 'D' : pos === 1 ? 'S' : 'T',
      rootMidi: r,
      chordMidis: [r + 12, r + 12 + third, r + 19],
    };
  });

  // Variation adds upbeat octave/passing echo; broken shifts last note away from tonic
  const melodyVariation: WorkMelodyNote[] = [];
  melodyOriginal.forEach((n, idx) => {
    if (n.durationBeats >= 1 && idx < melodyOriginal.length - 1) {
      const nextMidi = melodyOriginal[idx + 1].midi;
      const midMidi = Math.round((n.midi + nextMidi) / 2);
      melodyVariation.push({ ...n, durationBeats: n.durationBeats * 0.5 });
      melodyVariation.push({
        midi: midMidi,
        startBeat: n.startBeat + n.durationBeats * 0.5,
        durationBeats: n.durationBeats * 0.5,
        measure: n.measure,
      });
    } else {
      melodyVariation.push(n);
    }
  });

  const melodyBroken = melodyOriginal.map((n, idx) =>
    idx === melodyOriginal.length - 1
      ? { ...n, midi: n.midi + 2, label: '未归主!', highlight: 'warning' as const }
      : n,
  );

  return {
    id: 'custom',
    shortTitle: '我的原创旋律',
    title: state.customTitle ?? '我的原创旋律 · 室内乐自动编配合奏',
    gradeTag: '原创工坊',
    subtitle: '把你在课堂创作台写的旋律直接交给多声部乐团，自由配器与切调式！',
    pedagogyNote:
      '系统已为你的原创旋律自动匹配功能低音骨架；试着更换右侧调式或升星织体，听同一段旋律的不同编配魔力。',
    tonicPc,
    keySignature: 0,
    timeSignature: state.timeSignature,
    defaultBpm: state.bpm,
    defaultModeId: baseModeId,
    totalBeats,
    defaultSlots: state.slots,
    variantLabels: {
      original: '原创原版',
      variation: '八分经过加花',
      broken: '破坏：结尾悬空',
    },
    variantDescriptions: {
      original: '完整保留你亲手写下的旋律线条，配以多声部室内乐伴奏。',
      variation: '在强拍骨干音之间自动织入级进经过音，呈现莫扎特式变奏感。',
      broken: '故意把尾音抬高离开主音，对比完满终止的收束力量。',
    },
    harmonies,
    melodyOriginal,
    melodyVariation,
    melodyBroken,
  };
}

function clampToInstrumentRange(midi: number, inst: MixerInstrumentId, layer: MixerLayerId): number {
  let m = Math.round(midi);
  const ranges: Record<MixerInstrumentId, [number, number]> = {
    piano: layer === 'bass' ? [36, 62] : [48, 86],
    violin: [55, 88],
    guitar: [40, 74],
    guzheng: [48, 84],
    flute: [60, 88],
    vocal: [55, 79],
    percussion: [48, 84],
  };
  const [lo, hi] = ranges[inst];
  while (m < lo) m += 12;
  while (m > hi) m -= 12;
  return m;
}

/**
 * Resolves an EnsembleMixState into deterministic multi-layer scheduled note events,
 * active conservatory grammar badges, voice-leading diagnostics, and synced staff arrays.
 */
export function resolveEnsemblePlan(state: EnsembleMixState): ResolvedEnsemblePlan {
  const work =
    state.workId === 'custom'
      ? buildCustomWorkSpec(state)
      : ENSEMBLE_WORK_MAP[state.workId] ?? ENSEMBLE_WORKS[0];
  const beatsPerBar = work.timeSignature[0];
  const totalBeats = work.totalBeats;
  const totalBars = Math.max(1, Math.round(totalBeats / beatsPerBar));
  const bpm = Math.max(52, Math.min(160, Math.round(state.bpm || work.defaultBpm)));
  const shouldRemapMode = state.modeId !== work.defaultModeId;

  const mapPitch = (midi: number) =>
    shouldRemapMode ? remapMidiToMode(midi, work.tonicPc, state.modeId) : midi;

  const layerAssignments = assignCardsToLayers(state.slots);
  const events: ScheduledMixerEvent[] = [];

  // Select structural variant melody
  const rawMelody =
    state.variant === 'variation'
      ? work.melodyVariation
      : state.variant === 'broken'
        ? work.melodyBroken
        : work.melodyOriginal;

  const melodyScoreNotes: WorkMelodyNote[] = rawMelody.map((n) => ({
    ...n,
    midi: mapPitch(n.midi),
  }));

  // Select SATB chords if present
  const activeSatb: FourPartChord[] | undefined =
    state.variant === 'variation'
      ? work.satbVariation ?? work.satbOriginal
      : state.variant === 'broken'
        ? work.satbBroken ?? work.satbOriginal
        : work.satbOriginal;

  // 1) MELODY LAYER
  const melodySlot = layerAssignments.melody;
  if (melodySlot) {
    const def = ENSEMBLE_CARD_MAP[melodySlot.cardId];
    const inst = def.instrument;
    melodyScoreNotes.forEach((n) => {
      const pitch = clampToInstrumentRange(n.midi, inst, 'melody');
      const isPianYin = n.highlight === 'pianYin';
      events.push({
        layer: 'melody',
        instrument: inst,
        midi: pitch,
        startBeat: n.startBeat,
        durationBeats: n.durationBeats,
        velocity: 0.84,
        measure: n.measure,
        label: n.label,
        highlight: n.highlight,
        bendCents: inst === 'guzheng' && melodySlot.stars === 3 && isPianYin ? 38 : 0,
        violinArticulation:
          inst === 'violin'
            ? melodySlot.stars === 3
              ? 'spiccato'
              : melodySlot.stars === 2
                ? 'detache'
                : 'legato'
            : undefined,
      });

      // 2★ / 3★ melodic texture enrichments
      if (melodySlot.stars >= 2 && def.id === 'piano_lead' && n.startBeat % beatsPerBar === 0) {
        const lowerThird = mapPitch(pitch - 3);
        events.push({
          layer: 'melody',
          instrument: 'piano',
          midi: clampToInstrumentRange(lowerThird, 'piano', 'melody'),
          startBeat: n.startBeat,
          durationBeats: Math.min(n.durationBeats, 1),
          velocity: 0.42,
          measure: n.measure,
        });
      }
      if (melodySlot.stars === 3 && inst === 'guzheng' && n.durationBeats >= 1.5) {
        events.push({
          layer: 'melody',
          instrument: 'guzheng',
          midi: clampToInstrumentRange(pitch - 12, 'guzheng', 'melody'),
          startBeat: n.startBeat + 0.08,
          durationBeats: n.durationBeats * 0.85,
          velocity: 0.46,
          measure: n.measure,
        });
      }
      if (melodySlot.stars === 3 && inst === 'violin' && n.startBeat % beatsPerBar === 0) {
        events.push({
          layer: 'melody',
          instrument: 'violin',
          midi: clampToInstrumentRange(pitch + 12, 'violin', 'melody'),
          startBeat: n.startBeat,
          durationBeats: Math.min(0.65, n.durationBeats),
          velocity: 0.36,
          measure: n.measure,
          violinArticulation: 'spiccato',
        });
      }
    });
  }

  // 2) HARMONY LAYER
  const harmonySlot = layerAssignments.harmony;
  if (harmonySlot) {
    const def = ENSEMBLE_CARD_MAP[harmonySlot.cardId];
    const inst = def.instrument;

    if (activeSatb) {
      activeSatb.forEach((ch, idx) => {
        const barStart = idx * beatsPerBar;
        const innerVoices = [mapPitch(ch.voices[1]), mapPitch(ch.voices[2])];
        if (harmonySlot.stars === 1) {
          innerVoices.forEach((v) => {
            events.push({
              layer: 'harmony',
              instrument: inst,
              midi: clampToInstrumentRange(v, inst, 'harmony'),
              startBeat: barStart,
              durationBeats: beatsPerBar * 0.94,
              velocity: 0.56,
              measure: idx + 1,
            });
          });
        } else {
          // Arpeggiated / pulsed inner voices
          for (let b = 0; b < beatsPerBar; b += 1) {
            const voicePitch = innerVoices[b % innerVoices.length];
            events.push({
              layer: 'harmony',
              instrument: inst,
              midi: clampToInstrumentRange(voicePitch, inst, 'harmony'),
              startBeat: barStart + b,
              durationBeats: harmonySlot.stars === 3 ? 0.85 : 0.95,
              velocity: b === 0 ? 0.6 : 0.48,
              measure: idx + 1,
            });
          }
        }
      });
    } else {
      work.harmonies.forEach((h, barIdx) => {
        const barStart = barIdx * beatsPerBar;
        const useSplit =
          h.splitAtBeat !== undefined &&
          h.secondHalf !== undefined &&
          h.splitAtBeat > 0 &&
          h.splitAtBeat < beatsPerBar &&
          !(state.variant === 'broken' && h.skipSecondHalfOnBroken);
        const segments = useSplit
          ? [
              { offset: 0, dur: h.splitAtBeat!, chordMidis: h.chordMidis },
              {
                offset: h.splitAtBeat!,
                dur: beatsPerBar - h.splitAtBeat!,
                chordMidis: h.secondHalf!.chordMidis,
              },
            ]
          : [{ offset: 0, dur: beatsPerBar, chordMidis: h.chordMidis }];

        segments.forEach((seg) => {
          const tones = seg.chordMidis.map((m) =>
            clampToInstrumentRange(mapPitch(m), inst, 'harmony'),
          );
          const isBroken = state.variant === 'broken' && work.id === 'pentatonic_meets_chamber';
          const effectiveTones = isBroken ? [tones[0], tones[0] + 1, tones[0] + 6] : tones;

          if (harmonySlot.stars === 1) {
            const hits = !useSplit && beatsPerBar === 4 ? [0, 2] : [0];
            const hitDur = !useSplit && beatsPerBar === 4 ? 1.85 : seg.dur * 0.9;
            hits.forEach((off) => {
              effectiveTones.forEach((tone) => {
                events.push({
                  layer: 'harmony',
                  instrument: inst,
                  midi: tone,
                  startBeat: barStart + seg.offset + off,
                  durationBeats: hitDur,
                  velocity: 0.46,
                  measure: barIdx + 1,
                });
              });
            });
          } else if (harmonySlot.stars === 2) {
            // Classical Alberti (low-high-mid-high) or Guitar p-i-m-a arpeggio
            const pattern =
              effectiveTones.length >= 3
                ? [effectiveTones[0], effectiveTones[2], effectiveTones[1], effectiveTones[2]]
                : [effectiveTones[0], effectiveTones[effectiveTones.length - 1]];
            const step = 0.5;
            const totalSteps = Math.max(1, Math.round(seg.dur / step));
            for (let s = 0; s < totalSteps; s += 1) {
              events.push({
                layer: 'harmony',
                instrument: inst,
                midi: pattern[s % pattern.length],
                startBeat: barStart + seg.offset + s * step,
                durationBeats: step * 0.92,
                velocity: s % 2 === 0 ? 0.56 : 0.44,
                measure: barIdx + 1,
              });
            }
          } else {
            // 3★ rich rolling texture with passing shimmer
            const pattern =
              effectiveTones.length >= 3
                ? [
                    effectiveTones[0],
                    effectiveTones[1],
                    effectiveTones[2],
                    effectiveTones[1],
                    effectiveTones[2],
                    effectiveTones[0],
                  ]
                : effectiveTones;
            const step = 0.5;
            const totalSteps = Math.max(1, Math.round(seg.dur / step));
            for (let s = 0; s < totalSteps; s += 1) {
              events.push({
                layer: 'harmony',
                instrument: inst,
                midi: pattern[s % pattern.length],
                startBeat: barStart + seg.offset + s * step,
                durationBeats: step * 1.15,
                velocity: s === 0 ? 0.62 : 0.48,
                measure: barIdx + 1,
              });
            }
          }
        });
      });
    }
  }

  // 3) BASS LAYER (also generates bassScoreNotes for Grand Staff / Bass Staff preview)
  const bassSlot = layerAssignments.bass;
  const bassScoreNotes: WorkMelodyNote[] = [];

  if (activeSatb) {
    activeSatb.forEach((ch, idx) => {
      const p = mapPitch(ch.voices[0]);
      bassScoreNotes.push({
        midi: p,
        startBeat: idx * beatsPerBar,
        durationBeats: beatsPerBar,
        measure: idx + 1,
        label: ch.roman,
        highlight: state.variant === 'broken' && idx === 2 ? 'warning' : 'normal',
      });
    });
  } else if (state.variant === 'broken' && work.bassBroken) {
    work.bassBroken.forEach((b) => bassScoreNotes.push({ ...b, midi: mapPitch(b.midi) }));
  } else if (work.bassOriginal) {
    work.bassOriginal.forEach((b) => bassScoreNotes.push({ ...b, midi: mapPitch(b.midi) }));
  } else {
    work.harmonies.forEach((h, barIdx) => {
      const barStart = barIdx * beatsPerBar;
      const root = mapPitch(h.rootMidi);
      const fifth = mapPitch(h.rootMidi + 7);
      const stars = bassSlot?.stars ?? 1;
      const useSplit =
        h.splitAtBeat !== undefined &&
        h.secondHalf !== undefined &&
        h.splitAtBeat > 0 &&
        h.splitAtBeat < beatsPerBar &&
        !(state.variant === 'broken' && h.skipSecondHalfOnBroken);

      if (useSplit) {
        const secondRoot = mapPitch(h.secondHalf!.rootMidi);
        bassScoreNotes.push({
          midi: root,
          startBeat: barStart,
          durationBeats: h.splitAtBeat!,
          measure: barIdx + 1,
          label: h.roman.split(/[–→]/)[0] || h.roman,
        });
        bassScoreNotes.push({
          midi: secondRoot,
          startBeat: barStart + h.splitAtBeat!,
          durationBeats: beatsPerBar - h.splitAtBeat!,
          measure: barIdx + 1,
          label: h.secondHalf!.roman,
          highlight: 'tonic',
        });
        return;
      }

      if (stars === 1) {
        bassScoreNotes.push({
          midi: root,
          startBeat: barStart,
          durationBeats: beatsPerBar,
          measure: barIdx + 1,
          label: h.roman,
        });
      } else if (stars === 2) {
        const firstDur = beatsPerBar === 2 ? 1 : 2;
        const secondDur = Math.max(1, beatsPerBar - firstDur);
        bassScoreNotes.push({
          midi: root,
          startBeat: barStart,
          durationBeats: firstDur,
          measure: barIdx + 1,
          label: h.roman,
        });
        bassScoreNotes.push({
          midi: fifth,
          startBeat: barStart + firstDur,
          durationBeats: secondDur,
          measure: barIdx + 1,
        });
      } else {
        // 3★ stepwise walking / contrapuntal bass
        const nextRoot = mapPitch(work.harmonies[(barIdx + 1) % work.harmonies.length].rootMidi);
        const approach = nextRoot > root ? nextRoot - 1 : nextRoot + 2;
        for (let b = 0; b < beatsPerBar; b += 1) {
          const pitch =
            b === 0
              ? root
              : b === beatsPerBar - 1
                ? mapPitch(approach)
                : b === 1
                  ? fifth
                  : mapPitch(root + 4);
          bassScoreNotes.push({
            midi: pitch,
            startBeat: barStart + b,
            durationBeats: 1,
            measure: barIdx + 1,
            label: b === 0 ? h.roman : undefined,
          });
        }
      }
    });
  }

  if (bassSlot) {
    const def = ENSEMBLE_CARD_MAP[bassSlot.cardId];
    const inst = def.instrument;
    bassScoreNotes.forEach((b) => {
      const p = clampToInstrumentRange(b.midi, inst, 'bass');
      events.push({
        layer: 'bass',
        instrument: inst,
        midi: p,
        startBeat: b.startBeat,
        durationBeats: b.durationBeats * 0.94,
        velocity: 0.72,
        measure: b.measure,
        label: b.label,
        highlight: b.highlight,
      });
      // Open-fifth Chinese drone enrichment for Guzheng / 2★+ bass on pentatonic modes
      if (
        (state.modeId.startsWith('pent_') || state.modeId.startsWith('hept_')) &&
        bassSlot.stars >= 2 &&
        b.startBeat % beatsPerBar === 0
      ) {
        events.push({
          layer: 'bass',
          instrument: inst,
          midi: clampToInstrumentRange(p + 7, inst, 'bass'),
          startBeat: b.startBeat + 0.04,
          durationBeats: Math.min(beatsPerBar * 0.9, b.durationBeats * 0.9),
          velocity: 0.44,
          measure: b.measure,
        });
      }
    });
  }

  // 4) EXTRA LAYER (Pulse / Syncopation / Flute & Color Counter-echo)
  const extraSlot = layerAssignments.extra;
  if (extraSlot) {
    const def = ENSEMBLE_CARD_MAP[extraSlot.cardId];
    const inst = def.instrument;

    if (inst === 'percussion') {
      for (let bar = 0; bar < totalBars; bar += 1) {
        const barStart = bar * beatsPerBar;
        for (let b = 0; b < beatsPerBar; b += 1) {
          const isDownbeat = b === 0;
          events.push({
            layer: 'extra',
            instrument: 'percussion',
            midi: isDownbeat ? 52 : 66,
            startBeat: barStart + b,
            durationBeats: 0.25,
            velocity: isDownbeat ? 0.78 : 0.46,
            measure: bar + 1,
            accent: isDownbeat,
          });
          // 2★ syncopated offbeat woodblock
          if (extraSlot.stars >= 2 && (b === 1 || (beatsPerBar === 4 && b === 2))) {
            events.push({
              layer: 'extra',
              instrument: 'percussion',
              midi: 72,
              startBeat: barStart + b + 0.5,
              durationBeats: 0.2,
              velocity: 0.52,
              measure: bar + 1,
            });
          }
          // 3★ subtle 16th-feel chamber shimmer
          if (extraSlot.stars === 3) {
            events.push({
              layer: 'extra',
              instrument: 'percussion',
              midi: 80,
              startBeat: barStart + b + 0.5,
              durationBeats: 0.15,
              velocity: 0.4,
              measure: bar + 1,
            });
          }
        }
      }
    } else {
      // Melodic color / echo instrument (e.g., Flute, Violin, Guzheng, Vocal)
      work.harmonies.forEach((h, barIdx) => {
        const barStart = barIdx * beatsPerBar;
        const topTone = clampToInstrumentRange(
          mapPitch(h.chordMidis[h.chordMidis.length - 1] + 12),
          inst,
          'extra',
        );
        if (extraSlot.stars === 1) {
          events.push({
            layer: 'extra',
            instrument: inst,
            midi: topTone,
            startBeat: barStart,
            durationBeats: beatsPerBar * 0.85,
            velocity: 0.44,
            measure: barIdx + 1,
          });
        } else if (extraSlot.stars === 2) {
          const midTone = clampToInstrumentRange(mapPitch(h.chordMidis[0] + 12), inst, 'extra');
          if (beatsPerBar === 2) {
            events.push({
              layer: 'extra',
              instrument: inst,
              midi: topTone,
              startBeat: barStart,
              durationBeats: 0.95,
              velocity: 0.48,
              measure: barIdx + 1,
            });
            events.push({
              layer: 'extra',
              instrument: inst,
              midi: midTone,
              startBeat: barStart + 1,
              durationBeats: 0.9,
              velocity: 0.42,
              measure: barIdx + 1,
            });
          } else {
            events.push({
              layer: 'extra',
              instrument: inst,
              midi: topTone,
              startBeat: barStart + 1,
              durationBeats: Math.min(1.5, beatsPerBar - 2),
              velocity: 0.48,
              measure: barIdx + 1,
            });
            events.push({
              layer: 'extra',
              instrument: inst,
              midi: midTone,
              startBeat: barStart + beatsPerBar - 1,
              durationBeats: 0.9,
              velocity: 0.42,
              measure: barIdx + 1,
            });
          }
        } else {
          // 3★ sparkling color arpeggio on upper register
          const chordTop = h.chordMidis.map((m) =>
            clampToInstrumentRange(mapPitch(m + 12), inst, 'extra'),
          );
          for (let b = 0; b < beatsPerBar; b += 1) {
            events.push({
              layer: 'extra',
              instrument: inst,
              midi: chordTop[b % chordTop.length],
              startBeat: barStart + b + 0.5,
              durationBeats: 0.45,
              velocity: 0.46,
              measure: barIdx + 1,
            });
          }
        }
      });
    }
  }

  // Sort events cleanly by startBeat
  events.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // 5) VOICE-LEADING & CONSERVATORY GRAMMAR TRAIT ANALYSIS
  const voiceLeadingIssues: VoiceLeadingIssue[] = activeSatb
    ? analyzeFourPartProgression(activeSatb)
    : [];

  const traits: GrammarTraitBadge[] = [];

  // Mode badge
  const modeDef = MODES.find((m) => m.id === state.modeId);
  if (modeDef) {
    if (state.modeId === 'hept_qingyue' && state.variant !== 'broken') {
      traits.push({
        id: 'trait_qingyue',
        label: '清乐偏音密码（清角/变宫）',
        category: 'mode',
        detail: '五声骨干叠加经过性清角(4)与变宫(7)，形成婉转线性引力。',
        severity: 'gold',
        relatedMeasures: [2, 4],
      });
    } else if (state.modeId === 'hept_yayue' || (work.id === 'chunjiang_qingyue' && state.variant === 'variation')) {
      traits.push({
        id: 'trait_yayue',
        label: '雅乐古韵（变徵 #4）',
        category: 'mode',
        detail: '引入升四级变徵(#4)，呈现古朴典雅的宫廷雅乐张力。',
        severity: 'gold',
        relatedMeasures: [2],
      });
    } else if (state.modeId === 'hept_yanyue') {
      traits.push({
        id: 'trait_yanyue',
        label: '燕乐色彩（清角 + 闰 b7）',
        category: 'mode',
        detail: '降七级「闰」赋予鲜明的西北与盛唐燕乐风貌。',
        severity: 'gold',
      });
    } else if (state.modeId.startsWith('pent_')) {
      traits.push({
        id: 'trait_pentatonic',
        label: `${modeDef.zhName} · 纯五声无半音`,
        category: 'mode',
        detail: '剔除尖锐小二度半音撞击，天然保持高声学协和度。',
        severity: 'gold',
      });
    } else {
      traits.push({
        id: `trait_mode_${modeDef.id}`,
        label: modeDef.zhName,
        category: 'mode',
        detail: modeDef.characteristic,
        severity: 'info',
      });
    }
  }

  // Texture & counterpoint traits
  const albertiSlot = state.slots.find((s) => s.cardId === 'piano_alberti' && s.stars >= 2);
  if (albertiSlot) {
    traits.push({
      id: 'trait_alberti',
      label: '维也纳阿尔贝蒂永动机',
      category: 'texture',
      detail: '低—高—中—高分解织体把静态柱式和弦转化为连续推进动能。',
      severity: 'gold',
    });
  }

  if (work.id === 'bach_minuet_contrary' && state.variant !== 'broken' && layerAssignments.bass) {
    traits.push({
      id: 'trait_contrary',
      label: '巴赫反向进行（Contrary Motion）',
      category: 'counterpoint',
      detail: '高声部与低声部呈一上一下立体反向运动，保证双声部独立清晰。',
      severity: 'gold',
      relatedMeasures: [1, 3, 4],
    });
  }

  if (work.id === 'mozart_k545_modulation' && state.variant !== 'broken') {
    traits.push({
      id: 'trait_dominant_mod',
      label: '属调转调枢轴（临时 #F 导音）',
      category: 'harmony',
      detail: '第 4 小节引入不属于 C 大调的 #F 导音，强力牵引转入 G 属调。',
      severity: 'gold',
      relatedMeasures: [4],
    });
  }

  if (beatsPerBar === 3) {
    traits.push({
      id: 'trait_waltz_34',
      label: '3/4 宫廷舞步律动（强-弱-弱）',
      category: 'rhythm',
      detail: '第一拍稳立舞步，第二三拍轻盈推进，构建三拍子优雅重心。',
      severity: 'info',
    });
  }

  const syncPerc = state.slots.find((s) => s.cardId === 'perc_pulse' && s.stars >= 2);
  if (syncPerc) {
    traits.push({
      id: 'trait_syncopation',
      label: '切分重力偏移律动',
      category: 'rhythm',
      detail: '弱拍重音跨拍推进，精准训练微时值内心稳拍。',
      severity: 'gold',
    });
  }

  const hasChinese = state.slots.some((s) => ENSEMBLE_CARD_MAP[s.cardId]?.instrument === 'guzheng');
  const hasWestern = state.slots.some((s) => {
    const inst = ENSEMBLE_CARD_MAP[s.cardId]?.instrument;
    return inst === 'piano' || inst === 'violin' || inst === 'guitar' || inst === 'flute';
  });
  if (hasChinese && hasWestern) {
    traits.push({
      id: 'trait_east_west',
      label: '中西声学跨界对话',
      category: 'texture',
      detail: '民族五声弹拨线条与西方室内乐共鸣，对比横向线性与纵向和声思维。',
      severity: 'gold',
    });
  }

  // Warnings & broken-experiment diagnostic badges
  if (voiceLeadingIssues.length > 0) {
    voiceLeadingIssues.forEach((iss, idx) => {
      traits.push({
        id: `warn_vl_${idx}`,
        label:
          iss.type === 'parallel_fifths'
            ? '红笔告警：平行五度冲突'
            : iss.type === 'parallel_octaves'
              ? '红笔告警：平行八度冲突'
              : '红笔告警：声部进行规范冲突',
        category: 'warning',
        detail: iss.message,
        severity: 'error',
        relatedMeasures: [iss.chordIndexFrom + 1, iss.chordIndexTo + 1],
      });
    });
  } else if (activeSatb) {
    traits.push({
      id: 'trait_sposobin_clean',
      label: '斯波索宾零违规黄金终止式',
      category: 'harmony',
      detail: '四声部无平行五八度、无声部超越，属七和弦导音与七音严格解决。',
      severity: 'gold',
    });
  }

  if (state.variant === 'broken' && voiceLeadingIssues.length === 0) {
    traits.push({
      id: 'warn_broken_contrast',
      label: `破坏对比实验中：${work.variantLabels.broken}`,
      category: 'warning',
      detail: work.variantDescriptions.broken,
      severity: 'error',
    });
  }

  // Average consonance across downbeats
  const barConsonances: number[] = [];
  for (let bar = 0; bar < totalBars; bar += 1) {
    const downbeatMidis = events
      .filter(
        (ev) =>
          ev.instrument !== 'percussion' &&
          ev.startBeat <= bar * beatsPerBar + 0.05 &&
          ev.startBeat + ev.durationBeats > bar * beatsPerBar,
      )
      .map((ev) => ev.midi);
    if (downbeatMidis.length >= 2) {
      barConsonances.push(computeConsonanceIndex(downbeatMidis));
    }
  }
  const consonanceAvg =
    barConsonances.length > 0
      ? Math.round(barConsonances.reduce((a, b) => a + b, 0) / barConsonances.length)
      : 92;

  const musicalSigParts = [
    work.id,
    state.modeId,
    state.baseModeId ?? '',
    state.baseTonicPc ?? '',
    state.timeSignature.join('/'),
    state.variant,
    state.slots.map((s) => `${s.cardId}.${s.stars}${s.lockedLayer ? `@${s.lockedLayer}` : ''}`).join(','),
    state.customMelody ? state.customMelody.map((n) => `${n.midi}:${n.beats}`).join(',') : '',
  ];
  const musicalSignature = musicalSigParts.join('|');
  const sigParts = [
    work.id,
    state.modeId,
    state.variant,
    bpm,
    state.slots.map((s) => `${s.cardId}.${s.stars}${s.lockedLayer ? `@${s.lockedLayer}` : ''}`).join(','),
    state.customMelody ? state.customMelody.map((n) => `${n.midi}:${n.beats}`).join(',') : '',
  ];

  return {
    signature: sigParts.join('|'),
    musicalSignature,
    workId: work.id,
    workTitle: work.title,
    keySignature: shouldRemapMode ? 0 : work.keySignature,
    timeSignature: work.timeSignature,
    totalBeats,
    beatsPerBar,
    bpm,
    modeId: state.modeId,
    variant: state.variant,
    phase: state.phase,
    layerAssignments,
    events,
    melodyScoreNotes,
    bassScoreNotes,
    traits,
    voiceLeadingIssues,
    consonanceAvg,
    fourPartPreview: activeSatb,
  };
}

/**
 * Encodes an EnsembleMixState into a compact, human-readable URL query string
 * (inspired by OP.GG ?units=Zeri,Sona&act=2) for zero-backend instant sharing.
 */
export function encodeMixToUrlParams(state: EnsembleMixState): string {
  const params = new URLSearchParams();
  params.set('view', 'lab');
  params.set('mode', 'student');
  params.set('tab', 'mixer');
  params.set('work', state.workId);
  if (state.slots.length > 0) {
    params.set(
      'slots',
      state.slots
        .map((s) => `${s.cardId}.${s.stars}${s.lockedLayer ? `:${s.lockedLayer}` : ''}`)
        .join(','),
    );
  }
  params.set('scale', state.modeId);
  params.set('variant', state.variant);
  if (state.phase !== 'full') params.set('phase', state.phase);
  params.set('bpm', String(Math.round(state.bpm)));
  if (state.mutedLayers.length > 0) {
    params.set('mute', state.mutedLayers.join(','));
  }
  if (state.workId === 'custom' && state.customMelody && state.customMelody.length > 0) {
    params.set(
      'mel',
      state.customMelody
        .slice(0, 32)
        .map((n) => `${Math.round(n.midi)}:${n.beats}`)
        .join(','),
    );
    params.set('ts', `${state.timeSignature[0]}/${state.timeSignature[1]}`);
    if (state.baseModeId) {
      params.set('baseMode', state.baseModeId);
    }
  }
  return params.toString();
}

/**
 * Safely parses shared URL query params into a partial EnsembleMixState with strict
 * whitelist validation and graceful fallback on malformed inputs.
 */
export function decodeMixFromUrlParams(search: string): Partial<EnsembleMixState> | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const workParam = params.get('work');
  const slotsParam = params.get('slots');
  const melParam = params.get('mel');
  if (!workParam && !slotsParam && !melParam) return null;

  const result: Partial<EnsembleMixState> = {};

  if (workParam === 'custom' || (workParam && ENSEMBLE_WORK_MAP[workParam])) {
    result.workId = workParam;
  }

  if (slotsParam) {
    const parsedSlots: BoardSlotState[] = [];
    slotsParam.split(',').forEach((token) => {
      const [cardAndStar, lockedRaw] = token.split(':');
      const [cardId, starRaw] = cardAndStar.split('.');
      if (!cardId || !ENSEMBLE_CARD_MAP[cardId]) return;
      const starNum = Number(starRaw);
      const stars: CardStarLevel = starNum === 3 ? 3 : starNum === 2 ? 2 : 1;
      const lockedLayer =
        lockedRaw && (MIXER_LAYERS as readonly string[]).includes(lockedRaw)
          ? (lockedRaw as MixerLayerId)
          : undefined;
      if (parsedSlots.length < 6) {
        parsedSlots.push({ cardId, stars, ...(lockedLayer ? { lockedLayer } : {}) });
      }
    });
    if (parsedSlots.length > 0) {
      result.slots = parsedSlots;
    }
  }

  const scaleParam = params.get('scale');
  if (scaleParam && MODES.some((m) => m.id === scaleParam)) {
    result.modeId = scaleParam;
  }

  const variantParam = params.get('variant');
  if (variantParam === 'original' || variantParam === 'variation' || variantParam === 'broken') {
    result.variant = variantParam;
  }

  const phaseParam = params.get('phase');
  if (phaseParam === 'full' || phaseParam === 'minus_one') {
    result.phase = phaseParam;
  }

  const bpmParam = Number(params.get('bpm'));
  if (Number.isFinite(bpmParam) && bpmParam >= 40 && bpmParam <= 200) {
    result.bpm = Math.max(52, Math.min(160, Math.round(bpmParam)));
  }

  const muteParam = params.get('mute');
  if (muteParam) {
    const validMuted = muteParam
      .split(',')
      .filter((m): m is MixerLayerId => (MIXER_LAYERS as readonly string[]).includes(m));
    if (validMuted.length > 0) {
      result.mutedLayers = [...new Set(validMuted)];
    }
  }

  if (melParam) {
    const parsedMel: CustomMelodyNote[] = [];
    melParam.split(',').forEach((item) => {
      const [mRaw, bRaw] = item.split(':');
      const midi = Number(mRaw);
      const beats = Number(bRaw);
      if (Number.isFinite(midi) && Number.isFinite(beats) && beats > 0 && parsedMel.length < 32) {
        parsedMel.push({
          midi: Math.max(48, Math.min(88, Math.round(midi))),
          beats: Math.max(0.25, Math.min(4, Math.round(beats * 4) / 4)),
        });
      }
    });
    if (parsedMel.length > 0) {
      result.customMelody = parsedMel;
      result.workId = 'custom';
      const tsParam = params.get('ts');
      if (tsParam) {
        const [numRaw, denRaw] = tsParam.split('/');
        const num = Number(numRaw);
        const den = Number(denRaw);
        if ((num === 2 || num === 3 || num === 4) && (den === 4 || den === 8)) {
          result.timeSignature = [num, den];
        }
      }
      const baseModeParam = params.get('baseMode');
      if (baseModeParam && MODES.some((m) => m.id === baseModeParam)) {
        result.baseModeId = baseModeParam;
        result.baseTonicPc =
          baseModeParam === 'pent_zhi'
            ? 7
            : baseModeParam === 'nat_minor' || baseModeParam === 'harm_minor'
              ? 9
              : 0;
      }
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}
