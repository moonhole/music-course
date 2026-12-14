/**
 * Interactive Instrument & Vocal Discovery Engine (寻音选器引擎)
 *
 * Powers a 4-stage interactive onboarding & major-selection experience for first-time
 * students (G1–G9), combining:
 *   1. Blind-box acoustic timbre reactions (unbiased listening first)
 *   2. Hands-on interactive instrument play / vocal microphone humming signals
 *   3. Playful musical role, tactile feel, and home-practice practicality choices
 *   4. Transparent multi-factor conservatory matching & vocal voice-change safety advice
 */

import type { InstrumentMode } from './teacherPlayerEngine';

export type MajorTrackId = 'piano' | 'violin' | 'guitar' | 'vocal' | 'guzheng' | 'flute';

export type MajorFamily = 'keyboard' | 'bowed-string' | 'plucked-string' | 'vocal' | 'woodwind';

export type BlindBoxRating = 'love' | 'like' | 'pass';

export type AgeBandId = 'g1_g2' | 'g3_g5' | 'g6_g9';

export type ExperienceLevelId = 'beginner' | 'some' | 'continuing';

export type StageRoleChoiceId = 'architect' | 'soloist' | 'storyteller' | 'poet';

export type TactileStyleChoiceId = 'fixed_keys' | 'continuous_bow' | 'plucked_strings' | 'breath_voice';

export type HomeFitChoiceId = 'home_grand' | 'portable_ensemble' | 'voice_anywhere';

export interface SignaturePhraseNote {
  midi: number;
  beats: number;
  chordMidis?: number[];
  bendCents?: number;
}

export interface InstrumentTrackSpec {
  id: MajorTrackId;
  name: string;
  latinName: string;
  family: MajorFamily;
  familyLabel: string;
  badge: string;
  tagline: string;
  kidDescription: string;
  soundCharacter: string;
  difficultyCurve: string;
  dailyPracticeHint: string;
  conservatoryTip: string;
  voiceProtectionNote?: string;
  platformEntryTab: 'teacher' | 'sight' | 'course' | 'ear';
  platformEntryLabel: string;
  teacherInstrumentMode?: InstrumentMode;
  tryOutPrompt: string;
  roomImage: string;
  accentHex: string;
  bpm: number;
  signaturePhrase: SignaturePhraseNote[];
}

export interface OtherMajorOption {
  id: string;
  label: string;
  familyLabel: string;
  linkedTrackId: MajorTrackId;
  note: string;
}

export interface DiscoverySessionInput {
  blindRatings: Partial<Record<MajorTrackId, BlindBoxRating>>;
  handsOnCounts: Partial<Record<MajorTrackId, number>>;
  vocalMicTested: boolean;
  vocalComfortNote?: string | null;
  stageRole: StageRoleChoiceId | null;
  tactileStyle: TactileStyleChoiceId | null;
  homeFit: HomeFitChoiceId | null;
  ageBand: AgeBandId;
  experienceLevel: ExperienceLevelId;
}

export interface MatchBreakdown {
  timbreScore: number;      // 0..100
  handsOnScore: number;     // 0..100
  personalityScore: number; // 0..100
  practicalScore: number;   // 0..100
}

export interface InstrumentMatchResult {
  track: InstrumentTrackSpec;
  totalScore: number; // 0..100
  breakdown: MatchBreakdown;
  reasons: string[];
  vocalCareNotice?: string;
}

export interface SelectedMajorProfile {
  trackId: MajorTrackId;
  customInstrumentLabel?: string;
  ageBand: AgeBandId;
  experienceLevel: ExperienceLevelId;
  matchScore: number;
  blindBoxFavorites: MajorTrackId[];
  triedTracks: MajorTrackId[];
  vocalRangeTested: boolean;
  chosenAt: string;
}

export const MAJOR_TRACKS: readonly InstrumentTrackSpec[] = [
  {
    id: 'piano',
    name: '钢琴',
    latinName: 'Pianoforte · Keyboard',
    family: 'keyboard',
    familyLabel: '键盘类主项',
    badge: '和声与多声部指挥官',
    tagline: '十根手指同时弹出主旋律与立体伴奏，一眼看懂全部乐理与和声。',
    kidDescription:
      '轻轻一按就是晶莹准确的音高，既能温柔讲故事，也能像小型交响乐团一样气势磅礴。',
    soundCharacter: '颗粒晶莹 · 音域最广 · 立体和声',
    difficultyCurve: '入门友好，识谱与左右手独立配合需要循序渐进',
    dailyPracticeHint: '每天 20–25 分钟 · 5 分钟先唱旋律 + 15 分钟分手慢练与和弦连接',
    conservatoryTip:
      '键盘是整个音乐素养体系的“视觉算盘”，选钢琴作主项可直接打通「数字老师 10 指 AI 跟奏」与键盘和声训练。',
    platformEntryTab: 'teacher',
    platformEntryLabel: '去数字老师弹第一首钢琴曲',
    teacherInstrumentMode: 'piano',
    tryOutPrompt: '试试用右手点弹象牙白键，再按下左侧「伴奏和弦」，感受一个人当整支乐队！',
    roomImage: '/assets/layers/s1-scene-3840.webp',
    accentHex: '#d4a853',
    bpm: 108,
    signaturePhrase: [
      { midi: 60, beats: 0.5, chordMidis: [48, 55] },
      { midi: 64, beats: 0.5 },
      { midi: 67, beats: 0.5 },
      { midi: 72, beats: 1.0, chordMidis: [52, 55] },
      { midi: 71, beats: 0.5 },
      { midi: 69, beats: 0.5, chordMidis: [53, 57] },
      { midi: 67, beats: 1.0, chordMidis: [55, 59] },
      { midi: 64, beats: 0.5 },
      { midi: 62, beats: 0.5, chordMidis: [50, 55] },
      { midi: 60, beats: 1.5, chordMidis: [48, 52, 55] },
    ],
  },
  {
    id: 'violin',
    name: '小提琴',
    latinName: 'Violino · Bowed Strings',
    family: 'bowed-string',
    familyLabel: '弓弦类主项',
    badge: '像人声一样歌唱的乐器皇后',
    tagline: '没有固定琴格，全靠你的好耳朵和灵巧左指拉出细腻动人的歌唱线条。',
    kidDescription:
      '拉长弓时温暖悠扬，跳弓时像精灵蹦跳；小巧轻便，去学校管弦乐团合奏超受欢迎！',
    soundCharacter: '如歌婉转 · 银亮富张力 · 情感细腻',
    difficultyCurve: '起步考验耳朵辨音与持弓松弛，练出好耳朵后越拉越迷人',
    dailyPracticeHint: '每天 20–30 分钟 · 先用视唱台唱准音高，再跟着数字老师核对把位与运弓',
    conservatoryTip:
      '小提琴与「音枢」的无伴奏音分监测和数字老师 4 弦无品把位/Π·V 运弓示范天生绝配，能把耳朵练成精准“音高雷达”。',
    platformEntryTab: 'teacher',
    platformEntryLabel: '去数字老师看小提琴运弓示范',
    teacherInstrumentMode: 'violin',
    tryOutPrompt: '切换连弓 / 跳弓并拉动 4 根琴弦，感受丝滑连续的歌唱音色！',
    roomImage: '/assets/layers/s2-scene-3840.webp',
    accentHex: '#d97a4a',
    bpm: 92,
    signaturePhrase: [
      { midi: 69, beats: 1.0 },
      { midi: 71, beats: 0.5 },
      { midi: 73, beats: 0.5 },
      { midi: 76, beats: 1.5 },
      { midi: 74, beats: 0.5 },
      { midi: 73, beats: 0.75 },
      { midi: 71, beats: 0.25 },
      { midi: 69, beats: 1.5 },
    ],
  },
  {
    id: 'guitar',
    name: '古典吉他',
    latinName: 'Chitarra Classica · Plucked',
    family: 'plucked-string',
    familyLabel: '弹拨类主项',
    badge: '抱在怀里的迷你交响乐团',
    tagline: '温暖尼龙弦贴近胸口共鸣，指尖轻拨就能同时织出低音、和声与旋律。',
    kidDescription:
      '不用插电也温暖动听，可以独奏古典名曲，也能随时背起琴盒和朋友一起合奏弹唱！',
    soundCharacter: '暖木松香 · 亲近松弛 · 独奏伴奏兼修',
    difficultyCurve: '左手按弦起步需适应指尖发力，很快就能弹出好听的分解和弦',
    dailyPracticeHint: '每天 20 分钟 · 右手 p-i-m-a 分解节奏 + 左手清晰按品不打品',
    conservatoryTip:
      '平台内置「古典吉他 6 弦 p-i-m-a 数字老师」与真实尼龙吉他采样，非常适合兼顾古典底子与流行弹唱。',
    platformEntryTab: 'teacher',
    platformEntryLabel: '去数字老师练古典吉他指法',
    teacherInstrumentMode: 'guitar',
    tryOutPrompt: '拨动 6 根尼龙弦，或点一下「分解琶音 / 温暖扫弦」，听听木箱共振！',
    roomImage: '/assets/layers/s3-scene-3840.webp',
    accentHex: '#c99352',
    bpm: 108,
    signaturePhrase: [
      { midi: 52, beats: 0.5 },
      { midi: 59, beats: 0.5 },
      { midi: 64, beats: 0.5 },
      { midi: 67, beats: 0.5 },
      { midi: 71, beats: 0.5 },
      { midi: 67, beats: 0.5 },
      { midi: 64, beats: 0.5 },
      { midi: 59, beats: 0.5 },
      { midi: 57, beats: 0.5 },
      { midi: 64, beats: 0.5 },
      { midi: 69, beats: 0.5 },
      { midi: 72, beats: 1.5 },
    ],
  },
  {
    id: 'vocal',
    name: '声乐歌唱',
    latinName: 'Canto · Vocal Arts',
    family: 'vocal',
    familyLabel: '声乐类主项',
    badge: '身体就是最珍贵的天然乐器',
    tagline: '不用背沉重琴盒，用科学呼吸、共鸣腔和清澈嗓音直接站上舞台中心。',
    kidDescription:
      '从童声合唱、美声民歌到音乐剧，随时随地都能开口练习，更能同步把听觉和音准练到极致！',
    soundCharacter: '清澈直击人心 · 零器材门槛 · 舞台表现力强',
    difficultyCurve: '人人都能开口唱，专业核心在于科学用气、起音零滑音与保护嗓音',
    dailyPracticeHint: '每天 15 分钟轻声练声与无伴奏视唱（绝不喊高音，保持喉咙松弛）',
    conservatoryTip:
      '声乐主项在「音枢」可直接搭配「AI 零滑音视唱台」实时看音分曲线，并辅修基础键盘练耳，为合唱团与声乐方向打牢底子。',
    voiceProtectionNote:
      '科学护嗓提示：6–14 岁正处童声发展与变声前/变声期，严禁硬喊高音；变声阶段以舒适中声区轻声用气 + 强化练耳/识谱为主，待平稳过渡后声线会自然绽放。',
    platformEntryTab: 'sight',
    platformEntryLabel: '去视唱练声台唱第一条旋律',
    tryOutPrompt: '听一下温暖标准音，打开麦克风（或一键仿真）轻轻哼唱，点亮你的音准光环！',
    roomImage: '/assets/layers/s5-scene-3840.webp',
    accentHex: '#d96b78',
    bpm: 86,
    signaturePhrase: [
      { midi: 60, beats: 1.0 },
      { midi: 62, beats: 0.5 },
      { midi: 64, beats: 0.5 },
      { midi: 67, beats: 1.5 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1.0 },
      { midi: 64, beats: 0.5 },
      { midi: 62, beats: 0.5 },
      { midi: 60, beats: 1.5 },
    ],
  },
  {
    id: 'guzheng',
    name: '古筝',
    latinName: 'Guzheng · Chinese Zither',
    family: 'plucked-string',
    familyLabel: '民族弹拨主项',
    badge: '指尖流淌的东方山水画卷',
    tagline: '二十一弦宫商角徵羽，轻轻一划便如高山流水，东方气韵与现代跨界兼收。',
    kidDescription:
      '五声音阶怎么拨都和谐悦耳，成就感来得特别快，左手按音还能弹出婉转细腻的东方韵味！',
    soundCharacter: '清亮如泉 · 余韵悠长 · 东方五声韵致',
    difficultyCurve: '初学最容易弹出优美旋律，进阶精髓在摇指颗粒感与左手按音音准',
    dailyPracticeHint: '每天 20 分钟 · 五声音阶手型与托劈勾抹基本功 + 听辨按音音准',
    conservatoryTip:
      '音枢一二年级专门内置「中国五声 C 宫 / G 徵」与偏音听辨训练，能帮你把古筝左手按音练得既准又有韵味。',
    platformEntryTab: 'course',
    platformEntryLabel: '开启今日闯关课打牢听觉底座',
    tryOutPrompt: '轻拨宫商角徵羽五声丝弦，或者点一下「流水刮奏」，听听指尖山水！',
    roomImage: '/assets/layers/s4-scene-3840.webp',
    accentHex: '#4cb58b',
    bpm: 112,
    signaturePhrase: [
      { midi: 62, beats: 0.5 },
      { midi: 64, beats: 0.5 },
      { midi: 66, beats: 0.5 },
      { midi: 69, beats: 0.5 },
      { midi: 71, beats: 0.5 },
      { midi: 74, beats: 1.0 },
      { midi: 71, beats: 0.5, bendCents: 35 },
      { midi: 69, beats: 1.0 },
      { midi: 66, beats: 0.5 },
      { midi: 64, beats: 0.5 },
      { midi: 62, beats: 1.5 },
    ],
  },
  {
    id: 'flute',
    name: '长笛',
    latinName: 'Flauto · Concert Woodwind',
    family: 'woodwind',
    familyLabel: '西洋管乐主项',
    badge: '用气息吹出银色云朵的精灵',
    tagline: '像把清风变成银色旋律，小巧便携，在交响乐团和管乐团里永远闪耀。',
    kidDescription:
      '清澈空灵像清晨的鸟鸣，拆开装进细长小盒就能随身带走，还能练出沉稳流畅的好气息！',
    soundCharacter: '银亮空灵 · 轻盈灵动 · 气韵悠长',
    difficultyCurve: '第一步是找到轻松吹响笛头的口型，吹响后音阶指法规律清晰',
    dailyPracticeHint: '每天 15–20 分钟 · 长音气息稳态（不掉音高）+ 吐音节奏清晰度',
    conservatoryTip:
      '管乐最怕“尾音气短掉音高”，用音枢的「视唱/长音音准监测」和节奏稳拍训练可以一眼看清每口气的稳定度。',
    platformEntryTab: 'ear',
    platformEntryLabel: '去听音闯关室练出管乐金耳朵',
    tryOutPrompt: '按住或轻点银色音孔按键，感受清澈气息化作流动旋律！',
    roomImage: '/assets/layers/s3-scene-3840.webp',
    accentHex: '#7eb6e6',
    bpm: 96,
    signaturePhrase: [
      { midi: 79, beats: 0.75 },
      { midi: 81, beats: 0.25 },
      { midi: 83, beats: 1.0 },
      { midi: 86, beats: 1.0 },
      { midi: 83, beats: 0.5 },
      { midi: 81, beats: 0.5 },
      { midi: 79, beats: 1.0 },
      { midi: 76, beats: 0.5 },
      { midi: 79, beats: 1.5 },
    ],
  },
];

export const OTHER_MAJOR_OPTIONS: readonly OtherMajorOption[] = [
  { id: 'cello', label: '大提琴', familyLabel: '弓弦类', linkedTrackId: 'violin', note: '温暖浑厚的低音弦乐伙伴，音准与运弓素养与弓弦主项同源' },
  { id: 'erhu', label: '二胡', familyLabel: '民族弓弦', linkedTrackId: 'violin', note: '中国弓弦代表，重点训练精细听觉辨音与润腔风格保护' },
  { id: 'pipa', label: '琵琶', familyLabel: '民族弹拨', linkedTrackId: 'guzheng', note: '颗粒感与轮指节奏极强，搭配节奏稳拍与五声调式训练' },
  { id: 'clarinet', label: '单簧管', familyLabel: '木管类', linkedTrackId: 'flute', note: '音域宽广温润，适合气息稳态与乐团视奏培养' },
  { id: 'bamboo_flute', label: '竹笛', familyLabel: '民族吹管', linkedTrackId: 'flute', note: '清越悠扬的东方吹管，衔接五声调式与长音音准训练' },
  { id: 'percussion', label: '打击乐 / 架子鼓', familyLabel: '打击乐类', linkedTrackId: 'piano', note: '超强节拍引擎，配合节拍听记与基础键盘和声建立全面音乐感' },
];

export const STAGE_ROLE_OPTIONS: ReadonlyArray<{
  id: StageRoleChoiceId;
  title: string;
  subtitle: string;
  emoji: string;
}> = [
  {
    id: 'architect',
    title: '掌控全局的音乐魔法师',
    subtitle: '想用双手同时控制旋律与和声，一个人就是一支小乐队',
    emoji: '🏰',
  },
  {
    id: 'soloist',
    title: '拉出/吹出灵魂旋律的领奏者',
    subtitle: '偏爱悠扬动人的主角线条，还能加入学校乐团一起合奏',
    emoji: '✨',
  },
  {
    id: 'storyteller',
    title: '用声音直接讲故事的舞台主角',
    subtitle: '喜欢开口哼唱、把歌词和情绪直接唱进每个人心里',
    emoji: '🎤',
  },
  {
    id: 'poet',
    title: '指尖流淌诗意的清雅乐手',
    subtitle: '沉醉于温柔拨弦与高山流水的东方意境或暖木琴声',
    emoji: '🌿',
  },
];

export const TACTILE_STYLE_OPTIONS: ReadonlyArray<{
  id: TactileStyleChoiceId;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'fixed_keys',
    title: '清晰按键 · 像搭声学积木',
    subtitle: '每个音都有清楚的位置，按下就清脆发声，逻辑感拉满',
  },
  {
    id: 'continuous_bow',
    title: '拉弓滑音 · 用耳朵微雕音色',
    subtitle: '喜欢丝滑连贯的长音和细腻的情感起伏，越听越上瘾',
  },
  {
    id: 'plucked_strings',
    title: '指尖拨弦 · 感受琴弦真实震动',
    subtitle: '喜欢手指直接触碰琴弦的温润弹跳与流水般琶音',
  },
  {
    id: 'breath_voice',
    title: '呼吸与嗓音 · 随时随地自然发声',
    subtitle: '喜欢靠气息流动唱出或吹出旋律，与身体融为一体',
  },
];

export const HOME_FIT_OPTIONS: ReadonlyArray<{
  id: HomeFitChoiceId;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'home_grand',
    title: '家里有专属练琴角（或已有大件乐器）',
    subtitle: '方便摆放钢琴、电钢或古筝，每天在家稳稳练习',
  },
  {
    id: 'portable_ensemble',
    title: '想要轻巧好携带，能背去学校合奏',
    subtitle: '琴盒轻便不占地，出门旅游、社团排练都能随身带着',
  },
  {
    id: 'voice_anywhere',
    title: '想零负担起步，先用天然声音开启音乐路',
    subtitle: '不用立刻买大件乐器，随时随地科学开嗓、练出专业好耳朵',
  },
];

export const AGE_BAND_OPTIONS: ReadonlyArray<{ id: AgeBandId; label: string; hint: string }> = [
  { id: 'g1_g2', label: '6–8 岁（一二年级）', hint: '听觉启蒙黄金期' },
  { id: 'g3_g5', label: '9–11 岁（三至五年级）', hint: '习惯定型与主项深耕' },
  { id: 'g6_g9', label: '12–14 岁（六年级及初中）', hint: '变声期护嗓与双轨进阶' },
];

export const EXPERIENCE_OPTIONS: ReadonlyArray<{ id: ExperienceLevelId; label: string }> = [
  { id: 'beginner', label: '纯萌新 · 还没正式学过' },
  { id: 'some', label: '接触过一点 · 想重新确认' },
  { id: 'continuing', label: '已经在学 · 找对应AI陪练' },
];

export function getMajorTrackById(id: MajorTrackId): InstrumentTrackSpec {
  return MAJOR_TRACKS.find((t) => t.id === id) ?? MAJOR_TRACKS[0];
}

export function getDisplayMajorName(major: SelectedMajorProfile): string {
  if (major.customInstrumentLabel && major.customInstrumentLabel.trim()) {
    return major.customInstrumentLabel.trim();
  }
  return getMajorTrackById(major.trackId).name;
}

/**
 * Deterministic shuffle for the 6 Sound Blind Boxes so box #1 isn't always Piano,
 * encouraging authentic unbiased listening.
 */
export function getBlindBoxOrder(seed = 2026): MajorTrackId[] {
  const arr: MajorTrackId[] = MAJOR_TRACKS.map((t) => t.id);
  let state = Math.abs(Math.floor(seed)) || 1337;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    state = (state * 1664525 + 1013904223) % 4294967296;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

const ROLE_WEIGHTS: Record<StageRoleChoiceId, Record<MajorTrackId, number>> = {
  architect: { piano: 100, guitar: 78, guzheng: 64, violin: 48, flute: 45, vocal: 42 },
  soloist: { violin: 100, flute: 92, vocal: 78, piano: 68, guzheng: 62, guitar: 60 },
  storyteller: { vocal: 100, guitar: 76, violin: 72, piano: 65, flute: 64, guzheng: 55 },
  poet: { guzheng: 100, guitar: 90, flute: 76, piano: 68, vocal: 62, violin: 64 },
};

const TACTILE_WEIGHTS: Record<TactileStyleChoiceId, Record<MajorTrackId, number>> = {
  fixed_keys: { piano: 100, guzheng: 72, guitar: 55, flute: 52, vocal: 45, violin: 42 },
  continuous_bow: { violin: 100, vocal: 82, flute: 76, guzheng: 62, piano: 48, guitar: 46 },
  plucked_strings: { guitar: 98, guzheng: 98, piano: 60, violin: 54, vocal: 44, flute: 42 },
  breath_voice: { vocal: 100, flute: 96, violin: 64, guitar: 52, piano: 48, guzheng: 45 },
};

const HOME_WEIGHTS: Record<HomeFitChoiceId, Record<MajorTrackId, number>> = {
  home_grand: { piano: 100, guzheng: 96, violin: 76, guitar: 76, flute: 72, vocal: 70 },
  portable_ensemble: { violin: 96, flute: 96, guitar: 94, vocal: 82, guzheng: 44, piano: 38 },
  voice_anywhere: { vocal: 100, flute: 76, guitar: 72, violin: 66, guzheng: 45, piano: 40 },
};

export function createInitialDiscoveryInput(): DiscoverySessionInput {
  return {
    blindRatings: {},
    handsOnCounts: {},
    vocalMicTested: false,
    vocalComfortNote: null,
    stageRole: null,
    tactileStyle: null,
    homeFit: null,
    ageBand: 'g1_g2',
    experienceLevel: 'beginner',
  };
}

/**
 * Pure, deterministic multi-factor conservatory matching engine.
 * Combines unbiased blind-box listening reactions, real hands-on play engagement,
 * musical personality/tactile preferences, and home practicality.
 */
export function computeInstrumentMatches(input: DiscoverySessionInput): InstrumentMatchResult[] {
  const maxHandsOn = Math.max(
    1,
    ...MAJOR_TRACKS.map((t) => input.handsOnCounts[t.id] ?? 0),
  );
  const totalHandsOn = MAJOR_TRACKS.reduce((sum, t) => sum + (input.handsOnCounts[t.id] ?? 0), 0);

  const results: InstrumentMatchResult[] = MAJOR_TRACKS.map((track) => {
    // 1. Blind-box timbre affinity (0..100)
    const rating = input.blindRatings[track.id];
    const timbreScore =
      rating === 'love' ? 98 : rating === 'like' ? 76 : rating === 'pass' ? 38 : 62;

    // 2. Hands-on play engagement (0..100)
    const plays = input.handsOnCounts[track.id] ?? 0;
    let handsOnScore = 58;
    if (totalHandsOn > 0) {
      if (plays > 0) {
        const relativeRatio = plays / maxHandsOn;
        handsOnScore = Math.min(100, Math.round(68 + relativeRatio * 30));
      } else {
        handsOnScore = 44;
      }
    }
    if (track.id === 'vocal' && input.vocalMicTested) {
      handsOnScore = Math.min(100, Math.max(handsOnScore, 92));
    }

    // 3. Stage role + tactile feel (0..100)
    const roleVal = input.stageRole ? ROLE_WEIGHTS[input.stageRole][track.id] : 66;
    const tactileVal = input.tactileStyle ? TACTILE_WEIGHTS[input.tactileStyle][track.id] : 66;
    const personalityScore = Math.round(roleVal * 0.5 + tactileVal * 0.5);

    // 4. Practicality & age-band fit (0..100)
    let practicalScore = input.homeFit ? HOME_WEIGHTS[input.homeFit][track.id] : 74;
    // Slight realistic physical-size bonus for young G1–G2 kids on piano/vocal/violin/guzheng
    if (input.ageBand === 'g1_g2' && track.id === 'flute') {
      practicalScore = Math.max(48, practicalScore - 8); // flute arm reach / curved headjoint consideration
    }

    // Weighted synthesis:
    // Timbre 36% + Personality/Tactile 32% + Hands-on 20% + Practical 12%
    const totalScore = Math.max(
      35,
      Math.min(
        99,
        Math.round(
          timbreScore * 0.36 +
            personalityScore * 0.32 +
            handsOnScore * 0.2 +
            practicalScore * 0.12,
        ),
      ),
    );

    const reasons: string[] = [];
    if (rating === 'love') {
      reasons.push(`在声音盲盒里还没揭晓身份时，你就给它的音色点了「超心动 ♥」`);
    } else if (rating === 'like') {
      reasons.push(`盲听试音阶段你很欣赏它「${track.soundCharacter}」的音色质感`);
    }

    if (track.id === 'vocal' && input.vocalMicTested) {
      reasons.push(
        input.vocalComfortNote
          ? `你亲自开口试唱并点亮了 ${input.vocalComfortNote} 音准光环，天然嗓音表现力很棒`
          : '你亲自完成了声乐试音互动，说明你很享受直接用声音表达音乐',
      );
    } else if (plays >= 3) {
      reasons.push(`在互动试玩台里你亲手探索了它 ${plays} 次，指尖互动热情很高`);
    }

    if (input.stageRole && ROLE_WEIGHTS[input.stageRole][track.id] >= 88) {
      const opt = STAGE_ROLE_OPTIONS.find((o) => o.id === input.stageRole);
      if (opt) reasons.push(`契合你向往的舞台角色：「${opt.title}」`);
    }
    if (input.tactileStyle && TACTILE_WEIGHTS[input.tactileStyle][track.id] >= 88) {
      const opt = TACTILE_STYLE_OPTIONS.find((o) => o.id === input.tactileStyle);
      if (opt) reasons.push(`发声手感高度符合你偏爱的「${opt.title}」`);
    }
    if (input.homeFit && HOME_WEIGHTS[input.homeFit][track.id] >= 90) {
      const opt = HOME_FIT_OPTIONS.find((o) => o.id === input.homeFit);
      if (opt) reasons.push(`非常适合你们家的练琴条件：「${opt.title}」`);
    }
    if (reasons.length === 0) {
      reasons.push(track.tagline);
    }

    let vocalCareNotice: string | undefined;
    if (track.id === 'vocal') {
      vocalCareNotice =
        input.ageBand === 'g6_g9'
          ? '⚠️ 变声期科学护嗓红线：11–14 岁正值生理变声窗口，系统将自动收窄高音负荷，以轻声科学用气 + 强化练耳/识谱/乐理护航平稳过渡。'
          : track.voiceProtectionNote;
    }

    return {
      track,
      totalScore,
      breakdown: {
        timbreScore,
        handsOnScore,
        personalityScore,
        practicalScore,
      },
      reasons: reasons.slice(0, 3),
      vocalCareNotice,
    };
  });

  // Stable descending sort by totalScore, then timbreScore, then handsOnScore
  return results.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.breakdown.timbreScore !== a.breakdown.timbreScore) {
      return b.breakdown.timbreScore - a.breakdown.timbreScore;
    }
    return b.breakdown.handsOnScore - a.breakdown.handsOnScore;
  });
}

export function buildSelectedMajorProfile(
  chosenTrackId: MajorTrackId,
  input: DiscoverySessionInput,
  customInstrumentLabel?: string,
): SelectedMajorProfile {
  const matches = computeInstrumentMatches(input);
  const found = matches.find((m) => m.track.id === chosenTrackId);
  const blindBoxFavorites = (Object.entries(input.blindRatings) as Array<[MajorTrackId, BlindBoxRating]>)
    .filter(([, r]) => r === 'love')
    .map(([id]) => id);
  const triedTracks = (Object.entries(input.handsOnCounts) as Array<[MajorTrackId, number]>)
    .filter(([, count]) => count > 0)
    .map(([id]) => id);
  if (input.vocalMicTested && !triedTracks.includes('vocal')) {
    triedTracks.push('vocal');
  }

  return {
    trackId: chosenTrackId,
    customInstrumentLabel: customInstrumentLabel?.trim() || undefined,
    ageBand: input.ageBand,
    experienceLevel: input.experienceLevel,
    matchScore: found?.totalScore ?? 88,
    blindBoxFavorites,
    triedTracks,
    vocalRangeTested: input.vocalMicTested,
    chosenAt: new Date().toISOString(),
  };
}
