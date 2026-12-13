import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { GrandStaffHarmony } from '../components/GrandStaffHarmony';
import { MiniKeyboard } from '../components/MiniKeyboard';
import { RoomAtmosphereBanner } from '../components/RoomAtmosphereBanner';
import { StaffNotation, type StaffNoteItem } from '../components/StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import {
  analyzeFourPartProgression,
  type FourPartChord,
} from '../engine/musicTheory';

interface AnatomyCase {
  id: string;
  title: string;
  gradeTag: string;
  tempoLabel: string;
  antiAppreciationContrast: string;
  keySignature: number;
  timeSignature: [number, number];
  bpm: number;
  originalLabel: string;
  flattenedLabel: string;
  structuralInsight: string;
  originalNotes: StaffNoteItem[];
  flattenedNotes: StaffNoteItem[];
  accentPitchClasses: number[];
}

const ANATOMY_CASES: AnatomyCase[] = [
  {
    id: 'chunjiang_pianyin',
    title: '《春江花月夜》五声偏音密码（清乐 vs 纯五声）',
    gradeTag: '八年级标杆 · 中国民族调式解剖',
    tempoLabel: 'Lento cantabile · ♩ = 74',
    antiAppreciationContrast:
      '传统鉴赏只背唐诗说“诗情画意”；拿手术刀摘除经过偏音清角 (F) 与变宫 (B)，立刻听出中式线条张力的坍塌。',
    keySignature: 0,
    timeSignature: [4, 4],
    bpm: 74,
    originalLabel: 'A 版：原韵（含清角 F 与变宫 B 经过张力）',
    flattenedLabel: 'B 版：摘除偏音（退化为直白纯五声）',
    structuralInsight:
      '第 2 小节清角（Fa）作为大二度下行经过音连接 Sol 到 Mi，第 4 小节变宫（Si）以半音引力润饰宫主音。偏音绝非杂音，而是中式线条起承转合的精密开关。',
    originalNotes: [
      { midi: 64, beats: 1, measure: 1, label: '角' },
      { midi: 67, beats: 1, measure: 1, label: '徵' },
      { midi: 69, beats: 1, measure: 1, label: '羽' },
      { midi: 72, beats: 1, measure: 1, label: '宫', highlight: 'tonic' },
      { midi: 69, beats: 1, measure: 2, label: '羽' },
      { midi: 67, beats: 1, measure: 2, label: '徵' },
      { midi: 65, beats: 1, measure: 2, label: '清角', highlight: 'pianYin' },
      { midi: 64, beats: 1, measure: 2, label: '角' },
      { midi: 62, beats: 1.5, measure: 3, label: '商' },
      { midi: 64, beats: 0.5, measure: 3, label: '角' },
      { midi: 67, beats: 2, measure: 3, label: '徵' },
      { midi: 71, beats: 1, measure: 4, label: '变宫', highlight: 'pianYin' },
      { midi: 72, beats: 3, measure: 4, label: '宫', highlight: 'tonic' },
    ],
    flattenedNotes: [
      { midi: 64, beats: 1, measure: 1, label: '角' },
      { midi: 67, beats: 1, measure: 1, label: '徵' },
      { midi: 69, beats: 1, measure: 1, label: '羽' },
      { midi: 72, beats: 1, measure: 1, label: '宫', highlight: 'tonic' },
      { midi: 69, beats: 1, measure: 2, label: '羽' },
      { midi: 67, beats: 1, measure: 2, label: '徵' },
      { midi: 67, beats: 1, measure: 2, label: '去偏音' },
      { midi: 64, beats: 1, measure: 2, label: '角' },
      { midi: 62, beats: 1.5, measure: 3, label: '商' },
      { midi: 64, beats: 0.5, measure: 3, label: '角' },
      { midi: 67, beats: 2, measure: 3, label: '徵' },
      { midi: 69, beats: 1, measure: 4, label: '去偏音' },
      { midi: 72, beats: 3, measure: 4, label: '宫', highlight: 'tonic' },
    ],
    accentPitchClasses: [5, 11],
  },
  {
    id: 'mozart_k545',
    title: '莫扎特 K.545 主题句与属调转调枢轴（升 F 导音）',
    gradeTag: '五年级标杆 · 古典曲式解剖',
    tempoLabel: 'Allegro · ♩ = 96',
    antiAppreciationContrast:
      '传统鉴赏只说“天真欢快”；我们直接圈出第 4 小节临时升 F 导音如何触发向 G 大调的属调远征。',
    keySignature: 0,
    timeSignature: [4, 4],
    bpm: 96,
    originalLabel: 'A 版：莫扎特原版（含升 F 属调导音张力）',
    flattenedLabel: 'B 版：抹除升 F 改为还原 F（转调塌陷）',
    structuralInsight:
      '前两小节在 C 大调确立 I-V43-I6 骨架，第 4 小节引入不属于 C 大调的临时升四级 #F（G 大调新导音）强力牵引至属调主音 G，构成古典奏鸣曲最核心的调性空间位移。',
    originalNotes: [
      { midi: 72, beats: 2, measure: 1, label: 'I 根', highlight: 'tonic' },
      { midi: 76, beats: 1, measure: 1, label: 'I 三' },
      { midi: 79, beats: 1, measure: 1, label: 'I 五' },
      { midi: 71, beats: 1.5, measure: 2, label: 'V 导音', highlight: 'pianYin' },
      { midi: 72, beats: 0.5, measure: 2, label: '解决' },
      { midi: 74, beats: 1, measure: 2, label: 'V43' },
      { midi: 72, beats: 1, measure: 2, label: 'I6' },
      { midi: 69, beats: 1, measure: 3, label: 'ii6' },
      { midi: 71, beats: 1, measure: 3, label: '经过' },
      { midi: 72, beats: 1, measure: 3, label: '经过' },
      { midi: 74, beats: 1, measure: 3, label: '属准备' },
      { midi: 78, beats: 1.5, measure: 4, label: '升F导音', highlight: 'pianYin' },
      { midi: 79, beats: 2.5, measure: 4, label: '转G属调', highlight: 'tonic' },
    ],
    flattenedNotes: [
      { midi: 72, beats: 2, measure: 1, label: 'I 根', highlight: 'tonic' },
      { midi: 76, beats: 1, measure: 1, label: 'I 三' },
      { midi: 79, beats: 1, measure: 1, label: 'I 五' },
      { midi: 71, beats: 1.5, measure: 2, label: 'V' },
      { midi: 72, beats: 0.5, measure: 2, label: 'I' },
      { midi: 74, beats: 1, measure: 2, label: 'V43' },
      { midi: 72, beats: 1, measure: 2, label: 'I6' },
      { midi: 69, beats: 1, measure: 3, label: 'ii6' },
      { midi: 71, beats: 1, measure: 3, label: '经过' },
      { midi: 72, beats: 1, measure: 3, label: '经过' },
      { midi: 74, beats: 1, measure: 3, label: '停滞' },
      { midi: 77, beats: 1.5, measure: 4, label: '还原F塌陷' },
      { midi: 79, beats: 2.5, measure: 4, label: '无转调感' },
    ],
    accentPitchClasses: [6, 11],
  },
];

// Strict Sposobin C-major SATB chord palette
const CHORD_PALETTE: Record<string, FourPartChord> = {
  I: { roman: 'I', functionTag: 'T', voices: [48, 60, 64, 67] },
  vi: { roman: 'vi', functionTag: 'T', voices: [45, 60, 64, 69] },
  IV: { roman: 'IV', functionTag: 'S', voices: [53, 60, 65, 69] },
  ii6: { roman: 'ii6', functionTag: 'S', voices: [53, 57, 62, 65] },
  K64: { roman: 'K64', functionTag: 'D', voices: [55, 60, 64, 67] },
  V: { roman: 'V', functionTag: 'D', voices: [55, 59, 62, 67] },
  V_parallel: { roman: 'V', functionTag: 'D', voices: [55, 62, 67, 71] },
  V7: { roman: 'V7', functionTag: 'D', voices: [55, 59, 62, 65] },
  I_res: { roman: 'I', functionTag: 'T', voices: [48, 60, 60, 64] },
};

const SLOT_CHOICES: Array<{ key: string; label: string }> = [
  { key: 'I', label: 'I' },
  { key: 'vi', label: 'vi' },
  { key: 'ii6', label: 'ii6' },
  { key: 'IV', label: 'IV' },
  { key: 'K64', label: 'K64' },
  { key: 'V', label: 'V' },
  { key: 'V_parallel', label: 'V(平五)' },
  { key: 'V7', label: 'V7' },
  { key: 'I_res', label: 'I(解决)' },
];

interface HarmonyAnatomyLabProps {
  onExperimentRun: () => void;
}

export const HarmonyAnatomyLab: React.FC<HarmonyAnatomyLabProps> = ({ onExperimentRun }) => {
  const [subMode, setSubMode] = useState<'sandbox' | 'anatomy'>('sandbox');
  const [caseId, setCaseId] = useState<string>(ANATOMY_CASES[0].id);
  const [variant, setVariant] = useState<'original' | 'flattened'>('original');
  const [activeNoteIdx, setActiveNoteIdx] = useState<number | null>(null);

  const [slotKeys, setSlotKeys] = useState<string[]>(['I', 'ii6', 'V7', 'I_res']);
  const [activeSlotIdx, setActiveSlotIdx] = useState<number | null>(null);

  const curCase = ANATOMY_CASES.find((c) => c.id === caseId) ?? ANATOMY_CASES[0];
  const displayNotes = variant === 'original' ? curCase.originalNotes : curCase.flattenedNotes;

  const progression = useMemo(
    () => slotKeys.map((k) => CHORD_PALETTE[k] ?? CHORD_PALETTE.I),
    [slotKeys],
  );
  const voiceLeadingIssues = useMemo(() => analyzeFourPartProgression(progression), [progression]);

  const handlePlayAnatomy = (v: 'original' | 'flattened') => {
    setVariant(v);
    pianoSynth.stopAll();
    const targetNotes = v === 'original' ? curCase.originalNotes : curCase.flattenedNotes;
    pianoSynth.playMelody(
      targetNotes.map((n) => ({ midi: n.midi, beats: n.beats })),
      curCase.bpm,
      (idx) => setActiveNoteIdx(idx),
      () => setActiveNoteIdx(null),
      false,
    );
    onExperimentRun();
  };

  const handlePlayProgression = () => {
    pianoSynth.stopAll();
    progression.forEach((ch, idx) => {
      pianoSynth.playChord(ch.voices, 1.08, idx * 1.15, 0, 0.66);
      window.setTimeout(() => setActiveSlotIdx(idx), idx * 1150);
    });
    window.setTimeout(() => setActiveSlotIdx(null), progression.length * 1150 + 80);
    onExperimentRun();
  };

  const handleLoadSandboxPreset = (keys: string[]) => {
    setSlotKeys(keys);
    onExperimentRun();
    pianoSynth.stopAll();
    keys.forEach((k, idx) => {
      const ch = CHORD_PALETTE[k] ?? CHORD_PALETTE.I;
      pianoSynth.playChord(ch.voices, 0.9, idx * 0.95, 0, 0.6);
    });
  };

  const keyboardHighlight =
    subMode === 'anatomy'
      ? [...new Set(displayNotes.map((n) => n.midi))]
      : activeSlotIdx !== null
        ? progression[activeSlotIdx].voices
        : progression[0].voices;

  const keyboardAccents =
    subMode === 'anatomy'
      ? displayNotes.filter((n) => curCase.accentPitchClasses.includes(n.midi % 12)).map((n) => n.midi)
      : [];

  return (
    <div className="space-y-6">
      {/* Real Heritage Score Library Atmosphere Header */}
      <RoomAtmosphereBanner
        imageSrc="/assets/layers/s3-scene-3840.webp"
        latinSubtitle="Atelier III · Urtext Score Anatomy & SATB Voice Leading"
        title="大师总谱解剖与四声部大谱表工坊"
        description="告别感性小作文：直接在雕版四声部大谱表上用红铅笔抓捕平行五八度，或用手术刀摘除民族偏音与转调导音，用耳朵实证音乐语法。"
        rightSlot={
          <div className="inline-flex rounded-sm border border-[#d4a853]/35 bg-[#120e0b]/90 p-1">
            <button
              type="button"
              onClick={() => setSubMode('sandbox')}
              className={`cursor-pointer rounded-sm px-3.5 py-2 text-xs font-semibold tracking-wider transition ${
                subMode === 'sandbox'
                  ? 'bg-[#d4a853] text-[#17110c]'
                  : 'text-[#d6cab8] hover:text-[#f5eee2]'
              }`}
            >
              四声部大谱表沙盒
            </button>
            <button
              type="button"
              onClick={() => setSubMode('anatomy')}
              className={`cursor-pointer rounded-sm px-3.5 py-2 text-xs font-semibold tracking-wider transition ${
                subMode === 'anatomy'
                  ? 'bg-[#d4a853] text-[#17110c]'
                  : 'text-[#d6cab8] hover:text-[#f5eee2]'
              }`}
            >
              大师总谱 A/B 解剖
            </button>
          </div>
        }
      />

      {subMode === 'sandbox' ? (
        <div className="space-y-5">
          {/* Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d4a853]/22 bg-[#17120e] px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handlePlayProgression}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold tracking-wider text-[#17110c] hover:bg-[#e5be70]"
              >
                <Volume2 className="h-4 w-4" />
                演奏四声部大谱表进行
              </button>
              <button
                type="button"
                onClick={() => handleLoadSandboxPreset(['I', 'ii6', 'V7', 'I_res'])}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#2c7a5b]/60 bg-[#193b2d]/55 px-3.5 py-2 text-xs font-medium text-[#c8ebd9] hover:bg-[#22523e]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                典范终止式（零违规）
              </button>
              <button
                type="button"
                onClick={() => handleLoadSandboxPreset(['I', 'IV', 'V_parallel', 'I_res'])}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#a6343f]/65 bg-[#3d171c]/65 px-3.5 py-2 text-xs font-medium text-[#f3c2c7] hover:bg-[#522027]"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                故意触发平行五八度红笔批注
              </button>
            </div>
            <span className="text-xs text-[#a99b88]">点击大谱表任意和弦柱试听 · 下方切换每小节功能级数</span>
          </div>

          {/* TRUE ENGRAVED SATB GRAND STAFF WITH CRIMSON PROFESSOR PENCIL MARKINGS */}
          <GrandStaffHarmony
            chords={progression}
            issues={voiceLeadingIssues}
            activeSlotIndex={activeSlotIdx}
            onSlotClick={(idx) => {
              setActiveSlotIdx(idx);
              pianoSynth.playChord(progression[idx].voices, 1.0, 0, 0, 0.65);
            }}
          />

          {/* Compact tactile Roman-numeral selector strip directly aligned under the 4 columns */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {slotKeys.map((selectedKey, slotIdx) => (
              <div
                key={slotIdx}
                className="rounded-lg border border-[#d4a853]/20 bg-[#17120e] px-3.5 py-3 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold text-[#e5dac9]">第 {slotIdx + 1} 和弦配置</span>
                  <span className="font-latin text-sm font-bold text-[#d4a853]">
                    {progression[slotIdx].roman}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SLOT_CHOICES.map((ch) => {
                    const isPicked = selectedKey === ch.key;
                    return (
                      <button
                        key={ch.key}
                        type="button"
                        onClick={() => {
                          const next = [...slotKeys];
                          next[slotIdx] = ch.key;
                          setSlotKeys(next);
                          setActiveSlotIdx(slotIdx);
                          const targetChord = CHORD_PALETTE[ch.key] ?? CHORD_PALETTE.I;
                          pianoSynth.playChord(targetChord.voices, 0.85, 0, 0, 0.62);
                          onExperimentRun();
                        }}
                        className={`cursor-pointer rounded-sm border px-2 py-1 font-latin text-xs font-semibold transition ${
                          isPicked
                            ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                            : 'border-[#d4a853]/20 bg-[#120e0b] text-[#cfc2b0] hover:border-[#d4a853]/55'
                        }`}
                      >
                        {ch.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Professor's Voice-Leading Verdict + Grand Piano Keybed */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-xl border border-[#d4a853]/22 bg-[#17120e] p-4 lg:col-span-5 space-y-2.5">
              <div className="font-display text-sm font-bold text-[#e4c686]">斯波索宾声部进行诊断</div>
              {voiceLeadingIssues.length === 0 ? (
                <div className="flex items-start gap-2 rounded-lg border border-[#2c7a5b]/45 bg-[#162d23]/60 p-3 text-xs leading-relaxed text-[#c8ebd9]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#49b88b]" />
                  <span>
                    完美通关。大谱表四声部进行无平行五度、无平行八度、无声部超越，七音与导音解决完全符合专业学院规范。
                  </span>
                </div>
              ) : (
                <div className="space-y-2">
                  {voiceLeadingIssues.map((iss, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-[#a6343f]/50 bg-[#2d1417]/75 px-3 py-2 text-xs leading-relaxed text-[#f4ccd0]"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#e07a84]" />
                      <span>{iss.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-2">
              <div className="text-xs text-[#b5a795]">
                三角钢琴键盘和声映射（点击上方大谱表任意和弦柱，同步点亮其四声部音位）：
              </div>
              <MiniKeyboard startMidi={48} endMidi={76} highlightedMidis={keyboardHighlight} />
            </div>
          </div>
        </div>
      ) : (
        /* Mode 2: Master Urtext Score A/B Destruction Lab */
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-2">
            {ANATOMY_CASES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  pianoSynth.stopAll();
                  setCaseId(c.id);
                  setVariant('original');
                  setActiveNoteIdx(null);
                }}
                className={`cursor-pointer rounded-xl border p-4 text-left transition ${
                  c.id === curCase.id
                    ? 'border-[#d4a853] bg-[#241b14]'
                    : 'border-[#d4a853]/18 bg-[#17120e] hover:border-[#d4a853]/45'
                }`}
              >
                <div className="text-xs font-medium text-[#d4a853]">{c.gradeTag}</div>
                <div className="font-display mt-1 text-base font-bold text-[#f5eee2]">{c.title}</div>
                <div className="mt-1.5 text-xs leading-relaxed text-[#bfb2a0]">{c.antiAppreciationContrast}</div>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-[#d4a853]/25 bg-[#17120e] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => handlePlayAnatomy('original')}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-sm px-4 py-2.5 text-xs font-bold tracking-wider transition ${
                    variant === 'original'
                      ? 'bg-[#d4a853] text-[#17110c]'
                      : 'border border-[#d4a853]/45 bg-[#1b1410] text-[#f5eee2] hover:border-[#d4a853]'
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {curCase.originalLabel}
                </button>
                <button
                  type="button"
                  onClick={() => handlePlayAnatomy('flattened')}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-sm px-4 py-2.5 text-xs font-bold tracking-wider transition ${
                    variant === 'flattened'
                      ? 'bg-[#9e2a35] text-[#f8f1e5]'
                      : 'border border-[#a6343f]/50 bg-[#2a1417] text-[#f2cfd3] hover:border-[#c9414d]'
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {curCase.flattenedLabel}
                </button>
              </div>
              <span className="text-xs text-[#b5a795]">红笔虚线圆圈标出偏音与转调导音枢轴</span>
            </div>

            <StaffNotation
              notes={displayNotes}
              keySignature={curCase.keySignature}
              timeSignature={curCase.timeSignature}
              activeIndex={activeNoteIdx}
              showSolfege={false}
              editionTitle={curCase.title}
              tempoText={curCase.tempoLabel}
              onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.72)}
            />

            <div className="rounded-lg border border-[#d4a853]/25 bg-[#120e0b] p-4 text-xs leading-relaxed text-[#e5dac9]">
              <div className="font-display mb-1 flex items-center gap-1.5 text-sm font-bold text-[#e4c686]">
                <BookOpenCheck className="h-4 w-4" />
                总谱结构实证解析
              </div>
              {curCase.structuralInsight}
            </div>

            <MiniKeyboard
              startMidi={60}
              endMidi={84}
              highlightedMidis={keyboardHighlight}
              accentMidis={keyboardAccents}
            />
          </div>
        </div>
      )}
    </div>
  );
};
