import React, { useState } from 'react';
import { CheckCircle2, Sparkles, Volume2 } from 'lucide-react';
import { StaffNotation } from './StaffNotation';
import { pianoSynth } from '../engine/audioSynth';

export type AnatomyWorkId =
  | 'mozart-twinkle-qa'
  | 'mozart-twinkle-xray'
  | 'bach-minuet-rhythm'
  | 'bach-minuet-contrary';

interface ScoreAnatomyBenchProps {
  workId: AnatomyWorkId;
  onComplete: () => void;
  onJumpToTeacher?: () => void;
}

const ANATOMY_SPECS: Record<
  AnatomyWorkId,
  {
    title: string;
    subtitle: string;
    timeSig: [number, number];
    originalLabel: string;
    contrastLabel: string;
    originalNotes: Array<{ midi: number; beats: number; measure: number; label?: string; highlight?: 'active' | 'pianYin' | 'tonic' | 'normal' }>;
    contrastNotes: Array<{ midi: number; beats: number; measure: number; label?: string }>;
    originalBass?: Array<{ midi: number; beats: number }>;
    question: string;
    options: Array<{ id: string; label: string; ok: boolean; explain: string }>;
  }
> = {
  'mozart-twinkle-qa': {
    title: '总谱解剖：莫扎特《小星星》4+4 问答终止结构',
    subtitle: '一键切换「原版完满终止」vs「悬空破坏版」，听出句号与问号的建筑力量！',
    timeSig: [4, 4],
    originalLabel: '原版：第 4 小节问号(半终止) → 第 8 小节句号(落 c1)',
    contrastLabel: '破坏实验：第 8 小节故意不回 c1（悬空停在 d1）',
    originalNotes: [
      { midi: 60, beats: 1, measure: 1, label: '起' },
      { midi: 67, beats: 1, measure: 1 },
      { midi: 69, beats: 1, measure: 1 },
      { midi: 67, beats: 1, measure: 1, label: '问号?', highlight: 'pianYin' },
      { midi: 65, beats: 1, measure: 2 },
      { midi: 64, beats: 1, measure: 2 },
      { midi: 62, beats: 1, measure: 2 },
      { midi: 60, beats: 1, measure: 2, label: '句号!', highlight: 'tonic' },
    ],
    contrastNotes: [
      { midi: 60, beats: 1, measure: 1 },
      { midi: 67, beats: 1, measure: 1 },
      { midi: 69, beats: 1, measure: 1 },
      { midi: 67, beats: 1, measure: 1 },
      { midi: 65, beats: 1, measure: 2 },
      { midi: 64, beats: 1, measure: 2 },
      { midi: 62, beats: 1, measure: 2 },
      { midi: 62, beats: 1, measure: 2, label: '悬空!' },
    ],
    question: '为什么破坏版听完让人“浑身难受、像话没说完”？',
    options: [
      { id: 'a', label: '因为最后停在属音倾向的 d1 上，没有解决回稳定主音 c1', ok: true, explain: '★ 一针见血！古典乐句下句必须落回主音 c1 形成完满终止（句号）！' },
      { id: 'b', label: '因为破坏版的速度变慢了', ok: false, explain: '两版速度一模一样，真正决定“是否说完”的是尾音有没有回到主音 c1！' },
    ],
  },
  'mozart-twinkle-xray': {
    title: '总谱 X 光机：透视《小星星变奏曲》强拍骨干音',
    subtitle: '对比主题骨架与八分音符穿花变奏——强拍上的金色核心音始终纹丝不动！',
    timeSig: [4, 4],
    originalLabel: 'X 光骨架版（仅留强拍核心音）',
    contrastLabel: '莫扎特八分音符穿花变奏版',
    originalNotes: [
      { midi: 60, beats: 1, measure: 1, label: '骨 c1', highlight: 'tonic' },
      { midi: 67, beats: 1, measure: 1, label: '骨 g1', highlight: 'tonic' },
      { midi: 69, beats: 1, measure: 1, label: '骨 a1', highlight: 'tonic' },
      { midi: 67, beats: 1, measure: 1, label: '骨 g1', highlight: 'tonic' },
    ],
    contrastNotes: [
      { midi: 60, beats: 0.5, measure: 1, label: '骨' },
      { midi: 62, beats: 0.5, measure: 1 },
      { midi: 64, beats: 0.5, measure: 1 },
      { midi: 67, beats: 0.5, measure: 1, label: '骨' },
      { midi: 69, beats: 0.5, measure: 1, label: '骨' },
      { midi: 71, beats: 0.5, measure: 1 },
      { midi: 69, beats: 0.5, measure: 1 },
      { midi: 67, beats: 0.5, measure: 1, label: '骨' },
    ],
    question: '莫扎特写华丽变奏曲时，保持哪一部分不变才能让听众一眼认出原曲？',
    options: [
      { id: 'a', label: '保持每小节强拍上的核心骨干音与和声骨架不变', ok: true, explain: '★ 专业洞察！变奏不是胡乱改写，而是在稳固骨干音之间编织经过音与装饰音！' },
      { id: 'b', label: '把所有音符都改成同样的音高', ok: false, explain: '保留强拍骨干音轮廓与和声骨架才是古典变奏曲的核心法则。' },
    ],
  },
  'bach-minuet-rhythm': {
    title: '巴赫《G 大调小步舞曲 BWV Anh.114》3/4 拍舞步与附点推进剖析',
    subtitle: '试听原版 3/4 优雅三拍子 vs 删去八分流动性扁平版，体会巴洛克宫廷舞曲的呼吸！',
    timeSig: [3, 4],
    originalLabel: '巴赫原版（强-弱-弱 + 流动性八分连接）',
    contrastLabel: '扁平化实验（削平八分流动，失去舞步推进力）',
    originalNotes: [
      { midi: 74, beats: 1, measure: 1, label: '强 D5', highlight: 'tonic' },
      { midi: 67, beats: 0.5, measure: 1, label: '流动' },
      { midi: 69, beats: 0.5, measure: 1 },
      { midi: 71, beats: 0.5, measure: 1 },
      { midi: 72, beats: 0.5, measure: 1 },
      { midi: 74, beats: 1, measure: 2, label: '强 D5', highlight: 'tonic' },
      { midi: 67, beats: 1, measure: 2 },
      { midi: 67, beats: 1, measure: 2 },
    ],
    contrastNotes: [
      { midi: 74, beats: 1, measure: 1 },
      { midi: 67, beats: 1, measure: 1 },
      { midi: 71, beats: 1, measure: 1 },
      { midi: 74, beats: 1, measure: 2 },
      { midi: 67, beats: 1, measure: 2 },
      { midi: 67, beats: 1, measure: 2 },
    ],
    question: '《小步舞曲》第 1 小节为什么第 1 拍长、第 2–3 拍用流动的八分音符上行？',
    options: [
      { id: 'a', label: '先以第一拍重音稳立舞步，再用级进八分音符丝滑推向第 2 小节强拍', ok: true, explain: '★ 准确！这就是巴洛克 3/4 拍「立步 → 滑行推进 → 落地」的黄金律动！' },
      { id: 'b', label: '因为巴赫忘记写休止符了', ok: false, explain: '八分音符级进是为了把能量自然推向下一小节第一强拍！' },
    ],
  },
  'bach-minuet-contrary': {
    title: '巴赫复调显微镜：高声部与低声部的「反向进行 (Contrary Motion)」',
    subtitle: '同时聆听双声部原版 vs 平行呆板版，听懂复调音乐独立呼吸的最高智慧！',
    timeSig: [3, 4],
    originalLabel: '巴赫复调原版（高声部下行 ↔ 低声部稳健上行）',
    contrastLabel: '单调平行版（两声部挤在一起同向移动）',
    originalNotes: [
      { midi: 74, beats: 1, measure: 1, label: '高 ↘', highlight: 'active' },
      { midi: 72, beats: 1, measure: 1, label: '反向' },
      { midi: 71, beats: 1, measure: 1, label: '呼应', highlight: 'pianYin' },
      { midi: 69, beats: 1, measure: 2, label: '收敛' },
      { midi: 67, beats: 2, measure: 2, label: '归主', highlight: 'tonic' },
    ],
    contrastNotes: [
      { midi: 74, beats: 1, measure: 1 },
      { midi: 72, beats: 1, measure: 1 },
      { midi: 71, beats: 1, measure: 1 },
      { midi: 69, beats: 1, measure: 2 },
      { midi: 67, beats: 2, measure: 2 },
    ],
    originalBass: [
      { midi: 55, beats: 1 },
      { midi: 57, beats: 1 },
      { midi: 59, beats: 1 },
      { midi: 60, beats: 1 },
      { midi: 55, beats: 2 },
    ],
    question: '为什么巴赫极少让左右手完全同向平行，而酷爱“一上一下”反向进行？',
    options: [
      { id: 'a', label: '反向进行让两条旋律各自独立清晰，像两位歌手立体对话', ok: true, explain: '★ 复调精髓！反向进行是巴赫构建多声部透明空间感的王牌技法！' },
      { id: 'b', label: '因为反向进行声音更吵闹', ok: false, explain: '反向进行让左右两只手的声音边界更清晰、彼此不粘连！' },
    ],
  },
};

/**
 * Interactive Masterwork Score Anatomy Bench (Mozart Twinkle & Bach Minuet BWV Anh.114).
 * Provides real A/B acoustic comparison between Master Original vs Flattened/Broken Version!
 */
export const ScoreAnatomyBench: React.FC<ScoreAnatomyBenchProps> = ({
  workId,
  onComplete,
  onJumpToTeacher,
}) => {
  const spec = ANATOMY_SPECS[workId];
  const [viewMode, setViewMode] = useState<'original' | 'contrast'>('original');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const playVersion = (which: 'original' | 'contrast') => {
    setViewMode(which);
    pianoSynth.stopAll();
    const seq = which === 'original' ? spec.originalNotes : spec.contrastNotes;
    const bpm = 92;
    const beatSec = 60 / bpm;

    if (spec.originalBass) {
      let t = 0;
      spec.originalBass.forEach((b, i) => {
        const bassMidi = which === 'original' ? b.midi : seq[Math.min(i, seq.length - 1)].midi - 12;
        pianoSynth.playNote(bassMidi, b.beats * beatSec * 0.92, t, 0.56, 'piano');
        t += b.beats * beatSec;
      });
    }

    pianoSynth.playMelody(
      seq.map((n) => ({ midi: n.midi, beats: n.beats })),
      bpm,
      (idx) => setActiveIdx(idx),
      () => setActiveIdx(null),
    );
  };

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{spec.title}</div>
          <div className="text-xs text-[#b5a795]">{spec.subtitle}</div>
        </div>
        {onJumpToTeacher && (
          <button
            type="button"
            onClick={onJumpToTeacher}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/50 bg-[#132920] px-3 py-1.5 text-[11px] font-bold text-[#a9ebd0] hover:border-[#5ce0a8]"
          >
            <Sparkles className="h-3.5 w-3.5" /> 去数字老师播放器 AI 跟奏 →
          </button>
        )}
      </div>

      {/* A/B Audition Switcher */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => playVersion('original')}
          className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs font-bold transition ${
            viewMode === 'original'
              ? 'border-[#d4a853] bg-[#2a1f15] text-[#f6efe2]'
              : 'border-[#d4a853]/30 bg-[#1a140f] text-[#cfc2b0]'
          }`}
        >
          <span>{spec.originalLabel}</span>
          <Volume2 className="h-4 w-4 shrink-0 text-[#d4a853]" />
        </button>
        <button
          type="button"
          onClick={() => playVersion('contrast')}
          className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs font-bold transition ${
            viewMode === 'contrast'
              ? 'border-[#c44b3b] bg-[#281412] text-[#f6efe2]'
              : 'border-[#d4a853]/30 bg-[#1a140f] text-[#cfc2b0]'
          }`}
        >
          <span>{spec.contrastLabel}</span>
          <Volume2 className="h-4 w-4 shrink-0 text-[#e06d5b]" />
        </button>
      </div>

      <StaffNotation
        notes={viewMode === 'original' ? spec.originalNotes : spec.contrastNotes}
        timeSignature={spec.timeSig}
        activeIndex={activeIdx}
        showSolfege={false}
        height={160}
        editionTitle={viewMode === 'original' ? '大师原版结构总谱' : '破坏对比实验谱'}
      />

      {/* Analytical Question */}
      <div className="space-y-2 rounded-lg border border-[#d4a853]/28 bg-[#19130e] p-3.5">
        <div className="text-xs font-bold text-[#e4c686]">{spec.question}</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {spec.options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setFeedback({ ok: opt.ok, text: opt.explain });
                if (opt.ok) onComplete();
              }}
              className="cursor-pointer rounded-md border border-[#d4a853]/35 bg-[#221912] px-3 py-2.5 text-left text-xs text-[#f6efe2] hover:border-[#d4a853]"
            >
              {opt.label}
            </button>
          ))}
        </div>
        {feedback && (
          <div
            className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
              feedback.ok
                ? 'border-[#34a87a]/55 bg-[#12261d] text-[#c3f2dc]'
                : 'border-[#c43140]/55 bg-[#2a1316] text-[#f8c1c7]'
            }`}
          >
            {feedback.ok && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ce0a8]" />}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>
    </div>
  );
};
