/**
 * Hardcore Music Theory, Chinese Pentatonic/Heptatonic Modes,
 * and Four-Part Voice-Leading Verification Engine.
 */

export const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const SOLFEGE_FIXED = ['Do', '#Do', 'Re', 'bMi', 'Mi', 'Fa', '#Fa', 'Sol', 'bLa', 'La', 'bSi', 'Si'] as const;

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq: number): number {
  if (freq <= 0) return 0;
  return 69 + 12 * Math.log2(freq / 440);
}

export function centsBetweenFreqAndMidi(freq: number, targetMidi: number): number {
  const targetFreq = midiToFreq(targetMidi);
  if (freq <= 0 || targetFreq <= 0) return 0;
  return 1200 * Math.log2(freq / targetFreq);
}

export function midiToNoteName(midi: number, preferFlats = false): string {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  const table = preferFlats ? FLAT_NAMES : SHARP_NAMES;
  return `${table[pc]}${octave}`;
}

export function midiToFixedSolfege(midi: number): string {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  return SOLFEGE_FIXED[pc];
}

/**
 * Chinese conservatory Helmholtz pitch notation:
 * C4 (MIDI 60) -> c1, A4 (MIDI 69) -> a1, B3 (MIDI 59) -> b, C2 (MIDI 36) -> C
 */
export function midiToChinesePitchName(midi: number, preferFlats = false): string {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  const raw = (preferFlats ? FLAT_NAMES : SHARP_NAMES)[pc];
  const letter = raw[0];
  const acc = raw.slice(1);

  if (octave >= 4) {
    return `${acc}${letter.toLowerCase()}${octave - 3}`;
  }
  if (octave === 3) {
    return `${acc}${letter.toLowerCase()}`;
  }
  if (octave === 2) {
    return `${acc}${letter.toUpperCase()}`;
  }
  return `${acc}${letter.toUpperCase()}${2 - octave}`;
}

export interface IntervalDef {
  id: string;
  semitones: number;
  shortName: string;
  zhName: string;
  category: 'consonant' | 'imperfect' | 'dissonant';
  gradeMin: number;
  acousticRatio: string;
}

export const INTERVALS: IntervalDef[] = [
  { id: 'm2', semitones: 1, shortName: 'm2', zhName: '小二度', category: 'dissonant', gradeMin: 2, acousticRatio: '16:15' },
  { id: 'M2', semitones: 2, shortName: 'M2', zhName: '大二度', category: 'dissonant', gradeMin: 1, acousticRatio: '9:8' },
  { id: 'm3', semitones: 3, shortName: 'm3', zhName: '小三度', category: 'imperfect', gradeMin: 2, acousticRatio: '6:5' },
  { id: 'M3', semitones: 4, shortName: 'M3', zhName: '大三度', category: 'imperfect', gradeMin: 1, acousticRatio: '5:4' },
  { id: 'P4', semitones: 5, shortName: 'P4', zhName: '纯四度', category: 'consonant', gradeMin: 2, acousticRatio: '4:3' },
  { id: 'TT', semitones: 6, shortName: 'A4/d5', zhName: '增四/减五度（三全音）', category: 'dissonant', gradeMin: 3, acousticRatio: '45:32' },
  { id: 'P5', semitones: 7, shortName: 'P5', zhName: '纯五度', category: 'consonant', gradeMin: 1, acousticRatio: '3:2' },
  { id: 'm6', semitones: 8, shortName: 'm6', zhName: '小六度', category: 'imperfect', gradeMin: 2, acousticRatio: '8:5' },
  { id: 'M6', semitones: 9, shortName: 'M6', zhName: '大六度', category: 'imperfect', gradeMin: 2, acousticRatio: '5:3' },
  { id: 'm7', semitones: 10, shortName: 'm7', zhName: '小七度', category: 'dissonant', gradeMin: 4, acousticRatio: '9:5' },
  { id: 'M7', semitones: 11, shortName: 'M7', zhName: '大七度', category: 'dissonant', gradeMin: 4, acousticRatio: '15:8' },
  { id: 'P8', semitones: 12, shortName: 'P8', zhName: '纯八度', category: 'consonant', gradeMin: 1, acousticRatio: '2:1' },
];

export interface ChordQualityDef {
  id: string;
  zhName: string;
  figuredBass: string;
  intervals: number[]; // semitones above bass
  gradeMin: number;
  levelTag: 'G5' | 'provincial' | 'ccomB';
  hint: string;
}

export const CHORD_QUALITIES: ChordQualityDef[] = [
  { id: 'maj_root', zhName: '大三和弦原位', figuredBass: '5/3', intervals: [0, 4, 7], gradeMin: 2, levelTag: 'G5', hint: '下方大三 + 上方小三，明亮稳定' },
  { id: 'min_root', zhName: '小三和弦原位', figuredBass: '5/3', intervals: [0, 3, 7], gradeMin: 2, levelTag: 'G5', hint: '下方小三 + 上方大三，柔和暗淡' },
  { id: 'dim_root', zhName: '减三和弦原位', figuredBass: '5/3', intervals: [0, 3, 6], gradeMin: 3, levelTag: 'G5', hint: '两个小三度叠置，外音为减五度收缩感' },
  { id: 'aug_root', zhName: '增三和弦原位', figuredBass: '5/3', intervals: [0, 4, 8], gradeMin: 4, levelTag: 'provincial', hint: '两个大三度叠置，悬浮扩张感' },
  { id: 'maj_6', zhName: '大三六和弦（一转）', figuredBass: '6', intervals: [0, 3, 8], gradeMin: 3, levelTag: 'G5', hint: '下方小三 + 上方纯四，顶部主音明朗' },
  { id: 'min_6', zhName: '小三六和弦（一转）', figuredBass: '6', intervals: [0, 4, 9], gradeMin: 3, levelTag: 'G5', hint: '下方大三 + 上方纯四，易与大三原位混淆，听顶部纯四度' },
  { id: 'maj_64', zhName: '大三四六和弦（二转）', figuredBass: '6/4', intervals: [0, 5, 9], gradeMin: 4, levelTag: 'provincial', hint: '下方纯四 + 上方大三，典型终止四六稳定预示感' },
  { id: 'min_64', zhName: '小三四六和弦（二转）', figuredBass: '6/4', intervals: [0, 5, 8], gradeMin: 4, levelTag: 'provincial', hint: '下方纯四 + 上方小三，底部空旷而顶部微暗' },
  { id: 'dom7_root', zhName: '大小七和弦原位（V7）', figuredBass: '7', intervals: [0, 4, 7, 10], gradeMin: 4, levelTag: 'provincial', hint: '大三和弦 + 小七度，强烈指向主和弦解决' },
  { id: 'min7_root', zhName: '小小七和弦原位', figuredBass: '7', intervals: [0, 3, 7, 10], gradeMin: 5, levelTag: 'provincial', hint: '小三和弦 + 小七度，色彩融合柔和' },
  { id: 'dom7_65', zhName: '大小五六和弦（V65）', figuredBass: '6/5', intervals: [0, 3, 6, 8], gradeMin: 5, levelTag: 'ccomB', hint: '底部减三 + 顶部大二度撞击，极强导音上行倾向' },
  { id: 'dom7_43', zhName: '大小三四和弦（V43）', figuredBass: '4/3', intervals: [0, 3, 5, 9], gradeMin: 6, levelTag: 'ccomB', hint: '中声部藏大二度（小三+大二+大三）' },
  { id: 'dom7_2', zhName: '大小二和弦（V2）', figuredBass: '2', intervals: [0, 2, 6, 9], gradeMin: 5, levelTag: 'ccomB', hint: '最底部紧贴大二度撞击，低音强烈下行解决至 I6' },
  { id: 'hdim7_root', zhName: '减小七和弦原位（ø7）', figuredBass: 'ø7', intervals: [0, 3, 6, 10], gradeMin: 5, levelTag: 'ccomB', hint: '减三和弦 + 小七度，常作小调 iiø7 或大调 viiø7' },
  { id: 'dim7_root', zhName: '减减七和弦原位（°7）', figuredBass: '°7', intervals: [0, 3, 6, 9], gradeMin: 5, levelTag: 'ccomB', hint: '三个小三度等距叠置，高度戏剧化紧张' },
];

export interface ModeDef {
  id: string;
  zhName: string;
  system: 'western' | 'chinese_pentatonic' | 'chinese_heptatonic';
  intervals: number[]; // ascending semitones from tonic to octave
  pianYinIndices?: number[]; // indices in intervals array that are 偏音
  levelTag: 'G5' | 'provincial' | 'ccomB';
  characteristic: string;
}

export const MODES: ModeDef[] = [
  { id: 'nat_major', zhName: '自然大调', system: 'western', intervals: [0, 2, 4, 5, 7, 9, 11, 12], levelTag: 'G5', characteristic: '全全半全全全半，III–IV 与 VII–I 为半音' },
  { id: 'nat_minor', zhName: '自然小调', system: 'western', intervals: [0, 2, 3, 5, 7, 8, 10, 12], levelTag: 'G5', characteristic: '全半全全半全全，主三和弦为小三，无半音导音' },
  { id: 'harm_minor', zhName: '和声小调', system: 'western', intervals: [0, 2, 3, 5, 7, 8, 11, 12], levelTag: 'provincial', characteristic: '升高第 VII 级，VI–#VII 形成标志性增二度' },
  { id: 'mel_minor', zhName: '旋律小调（上行）', system: 'western', intervals: [0, 2, 3, 5, 7, 9, 11, 12], levelTag: 'provincial', characteristic: '上行同时升高 VI、VII 级，消除增二度兼顾大调导音' },
  { id: 'pent_gong', zhName: '民族五声·宫调式', system: 'chinese_pentatonic', intervals: [0, 2, 4, 7, 9, 12], levelTag: 'G5', characteristic: '1-2-3-5-6-1，明亮开阔（宫角大三度核心）' },
  { id: 'pent_shang', zhName: '民族五声·商调式', system: 'chinese_pentatonic', intervals: [0, 2, 5, 7, 10, 12], levelTag: 'provincial', characteristic: '2-3-5-6-1-2，刚毅苍劲（无三音，含大二+纯四骨架）' },
  { id: 'pent_jue', zhName: '民族五声·角调式', system: 'chinese_pentatonic', intervals: [0, 3, 5, 8, 10, 12], levelTag: 'ccomB', characteristic: '3-5-6-1-2-3，幽深古雅（小三+纯四+小六）' },
  { id: 'pent_zhi', zhName: '民族五声·徵调式', system: 'chinese_pentatonic', intervals: [0, 2, 5, 7, 9, 12], levelTag: 'provincial', characteristic: '5-6-1-2-3-5，明朗热烈，中国民歌最高频调式之一' },
  { id: 'pent_yu', zhName: '民族五声·羽调式', system: 'chinese_pentatonic', intervals: [0, 3, 5, 7, 10, 12], levelTag: 'G5', characteristic: '6-1-2-3-5-6，抒情婉转（主音上方小三+纯五）' },
  { id: 'hept_qingyue', zhName: '民族七声·清乐宫调式', system: 'chinese_heptatonic', intervals: [0, 2, 4, 5, 7, 9, 11, 12], pianYinIndices: [3, 6], levelTag: 'ccomB', characteristic: '五声骨干 + 清角(4) + 变宫(7)，清雅流畅' },
  { id: 'hept_yayue', zhName: '民族七声·雅乐宫调式', system: 'chinese_heptatonic', intervals: [0, 2, 4, 6, 7, 9, 11, 12], pianYinIndices: [3, 6], levelTag: 'ccomB', characteristic: '五声骨干 + 变徵(#4) + 变宫(7)，古朴典雅（类利底亚色彩）' },
  { id: 'hept_yanyue', zhName: '民族七声·燕乐宫调式', system: 'chinese_heptatonic', intervals: [0, 2, 4, 5, 7, 9, 10, 12], pianYinIndices: [3, 6], levelTag: 'ccomB', characteristic: '五声骨干 + 清角(4) + 闰(b7)，浓郁西北/宫廷燕乐色彩' },
];

export function buildChordNotes(bassMidi: number, chordId: string): number[] {
  const def = CHORD_QUALITIES.find((c) => c.id === chordId);
  if (!def) return [bassMidi];
  return def.intervals.map((semi) => bassMidi + semi);
}

export function buildModeNotes(tonicMidi: number, modeId: string): number[] {
  const def = MODES.find((m) => m.id === modeId);
  if (!def) return [tonicMidi];
  return def.intervals.map((semi) => tonicMidi + semi);
}

/**
 * Acoustic consonance score (0 - 100) for a set of simultaneous MIDI notes
 * based on classical harmonic ratio simplicity & critical-band roughness.
 */
const PAIR_CONSONANCE: Record<number, number> = {
  0: 100, // unison / octave
  1: 12,  // minor 2nd (strong roughness)
  2: 36,  // major 2nd
  3: 74,  // minor 3rd
  4: 80,  // major 3rd
  5: 86,  // perfect 4th
  6: 22,  // tritone
  7: 96,  // perfect 5th (3:2)
  8: 76,  // minor 6th
  9: 78,  // major 6th
  10: 38, // minor 7th
  11: 15, // major 7th
};

export function computeConsonanceIndex(midiNotes: number[]): number {
  if (midiNotes.length < 2) return 100;
  let sum = 0;
  let pairs = 0;
  for (let i = 0; i < midiNotes.length; i++) {
    for (let j = i + 1; j < midiNotes.length; j++) {
      const semi = Math.abs(midiNotes[j] - midiNotes[i]) % 12;
      sum += PAIR_CONSONANCE[semi] ?? 50;
      pairs++;
    }
  }
  return Math.round(sum / pairs);
}

export interface FourPartChord {
  roman: string;
  functionTag: 'T' | 'S' | 'D';
  /** Voices ordered [Bass, Tenor, Alto, Soprano] */
  voices: [number, number, number, number];
}

export interface VoiceLeadingIssue {
  chordIndexFrom: number;
  chordIndexTo: number;
  type: 'parallel_fifths' | 'parallel_octaves' | 'voice_crossing' | 'unresolved_leading_tone' | 'unresolved_seventh';
  severity: 'error' | 'warning';
  voicesInvolved: [number, number];
  message: string;
}

const VOICE_NAMES = ['低音 (Bass)', '次中音 (Tenor)', '中音 (Alto)', '高音 (Soprano)'] as const;

/**
 * Rigorous four-part voice-leading checker for C major harmony sandbox.
 */
export function analyzeFourPartProgression(chords: FourPartChord[]): VoiceLeadingIssue[] {
  const issues: VoiceLeadingIssue[] = [];

  for (let idx = 0; idx < chords.length; idx++) {
    const cur = chords[idx].voices;
    // Voice crossing check within single chord
    for (let v = 0; v < 3; v++) {
      if (cur[v] > cur[v + 1]) {
        issues.push({
          chordIndexFrom: idx,
          chordIndexTo: idx,
          type: 'voice_crossing',
          severity: 'error',
          voicesInvolved: [v, v + 1],
          message: `第 ${idx + 1} 和弦（${chords[idx].roman}）发生声部超越：${VOICE_NAMES[v]}高于${VOICE_NAMES[v + 1]}`,
        });
      }
    }

    if (idx === chords.length - 1) continue;
    const next = chords[idx + 1].voices;

    // Pairwise parallel 5ths and parallel 8ves
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const diff1 = next[i] - cur[i];
        const diff2 = next[j] - cur[j];
        if (diff1 === 0 || diff2 === 0) continue; // oblique/static motion cannot be parallel
        const sameDirection = (diff1 > 0 && diff2 > 0) || (diff1 < 0 && diff2 < 0);
        if (!sameDirection) continue;

        const int1 = Math.abs(cur[j] - cur[i]) % 12;
        const int2 = Math.abs(next[j] - next[i]) % 12;

        if (int1 === 7 && int2 === 7) {
          issues.push({
            chordIndexFrom: idx,
            chordIndexTo: idx + 1,
            type: 'parallel_fifths',
            severity: 'error',
            voicesInvolved: [i, j],
            message: `和弦 ${idx + 1}→${idx + 2}（${chords[idx].roman}→${chords[idx + 1].roman}）出现平行五度：${VOICE_NAMES[i]}与${VOICE_NAMES[j]}同向移动保持纯五度`,
          });
        } else if (int1 === 0 && int2 === 0) {
          issues.push({
            chordIndexFrom: idx,
            chordIndexTo: idx + 1,
            type: 'parallel_octaves',
            severity: 'error',
            voicesInvolved: [i, j],
            message: `和弦 ${idx + 1}→${idx + 2}（${chords[idx].roman}→${chords[idx + 1].roman}）出现平行八度：${VOICE_NAMES[i]}与${VOICE_NAMES[j]}同向移动丧失声部独立性`,
          });
        }
      }
    }

    // Dominant leading-tone (B -> C) & 7th (F -> E) resolution check in C major
    const isDom = chords[idx].roman === 'V' || chords[idx].roman === 'V7';
    const isTonic = chords[idx + 1].roman === 'I' || chords[idx + 1].roman === 'I (平五示范)';
    if (isDom && isTonic) {
      for (let v = 0; v < 4; v++) {
        const pcCur = ((cur[v] % 12) + 12) % 12;
        const pcNext = ((next[v] % 12) + 12) % 12;
        if (pcCur === 11 && v === 3 && pcNext !== 0) {
          issues.push({
            chordIndexFrom: idx,
            chordIndexTo: idx + 1,
            type: 'unresolved_leading_tone',
            severity: 'warning',
            voicesInvolved: [v, v],
            message: `和弦 ${idx + 1}→${idx + 2} 外声部导音（Si）未按半音引力上行解决至主音（Do）`,
          });
        }
        if (chords[idx].roman === 'V7' && pcCur === 5 && pcNext !== 4) {
          issues.push({
            chordIndexFrom: idx,
            chordIndexTo: idx + 1,
            type: 'unresolved_seventh',
            severity: 'warning',
            voicesInvolved: [v, v],
            message: `和弦 ${idx + 1}→${idx + 2} 属七和弦七音（Fa）未严格下行级进解决至三音（Mi）`,
          });
        }
      }
    }
  }

  return issues;
}
