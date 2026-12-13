import React, { useState } from 'react';
import { CheckCircle2, Volume2 } from 'lucide-react';
import { StaffNotation } from './StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import { midiToNoteName } from '../engine/musicTheory';

export interface GrandStaffAnchorTarget {
  midi: number;
  clef: 'treble' | 'bass';
  name: string;
  landmark: string;
}

interface GrandStaffBenchProps {
  title: string;
  subtitle: string;
  targets?: GrandStaffAnchorTarget[];
  onComplete?: () => void;
}

const DEFAULT_TARGETS: GrandStaffAnchorTarget[] = [
  { midi: 60, clef: 'treble', name: '中央 c1 (261.6 Hz)', landmark: '大谱表对称中轴 · 高音下加一线 / 低音上加一线' },
  { midi: 53, clef: 'bass', name: '低音 F3 (174.6 Hz)', landmark: '低音 F 谱号两点正中夹住的第四线' },
  { midi: 48, clef: 'bass', name: '低音 C3 (130.8 Hz)', landmark: '低音谱表第二间 · 中央 c1 往下整整纯八度' },
  { midi: 43, clef: 'bass', name: '低音 G2 (98.0 Hz)', landmark: '低音谱表最底部的第一线基石音' },
  { midi: 67, clef: 'treble', name: '高音 g1 (392.0 Hz)', landmark: '高音 G 谱号螺旋中心第二线' },
];

const TREBLE_BANK = [
  { midi: 60, beats: 1, measure: 1, label: 'c1' },
  { midi: 64, beats: 1, measure: 1, label: 'e1' },
  { midi: 67, beats: 1, measure: 1, label: 'g1' },
  { midi: 72, beats: 1, measure: 1, label: 'c2' },
];

const BASS_BANK = [
  { midi: 43, beats: 1, measure: 1, label: 'G2' },
  { midi: 48, beats: 1, measure: 1, label: 'C3' },
  { midi: 53, beats: 1, measure: 1, label: 'F3' },
  { midi: 60, beats: 1, measure: 1, label: 'c1' },
];

/**
 * Conservatory Grand Staff (Treble G-Clef + Bass F-Clef) Interactive Mirror-Axis Bench.
 * Used in Grade 2 Unit 1 (Lesson 01) & Midterm/Final exams to anchor F3 (Line 4) and Middle C mirror symmetry.
 */
export const GrandStaffBench: React.FC<GrandStaffBenchProps> = ({
  title,
  subtitle,
  targets = DEFAULT_TARGETS,
  onComplete,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [solved, setSolved] = useState<number[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const done = solved.length >= targets.length;
  const current = targets[Math.min(stepIdx, targets.length - 1)];

  const handleClickStaffNote = (clef: 'treble' | 'bass', midi: number) => {
    pianoSynth.playNote(midi, 0.95, 0, 0.78, 'piano');
    if (done) return;
    if (midi === current.midi && (clef === current.clef || midi === 60)) {
      const nextSolved = solved.includes(stepIdx) ? solved : [...solved, stepIdx];
      setSolved(nextSolved);
      setMsg(`★ 精准锚定 ${current.name}！${current.landmark}`);
      if (nextSolved.length >= targets.length) {
        onComplete?.();
      } else {
        setStepIdx(stepIdx + 1);
      }
    } else {
      setMsg(
        `你点中了${clef === 'bass' ? '低音谱表' : '高音谱表'}上的 ${midiToNoteName(midi)}——本关请找「${current.name}」（提示：${current.landmark}）！`,
      );
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              pianoSynth.stopAll();
              pianoSynth.playNote(current.midi, 1.0, 0, 0.78, 'piano');
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm bg-[#d4a853] px-3 py-1.5 text-xs font-bold text-[#17110c]"
          >
            <Volume2 className="h-3.5 w-3.5" /> 听目标音高
          </button>
          <span className="font-mono-num text-xs font-bold text-[#e4c686]">
            {solved.length} / {targets.length}
          </span>
        </div>
      </div>

      {/* Current Prompt Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${
          done
            ? 'border-[#34a87a]/55 bg-[#12261d] text-[#c3f2dc]'
            : 'border-[#d4a853]/45 bg-[#1f1711] text-[#f2d89f]'
        }`}
      >
        {done ? (
          <span className="inline-flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="h-4 w-4 text-[#5ce0a8]" /> 大谱表高低音五大地标全部锚定通关！中央 c1 正是上下两张谱表的对称桥！
          </span>
        ) : (
          <>
            <span>
              第 {stepIdx + 1} 题 · 请在大谱表上点击 <strong className="text-[#fff8ee]">{current.name}</strong>
            </span>
            <span className="text-[#c5b7a4]">{current.landmark}</span>
          </>
        )}
      </div>

      {/* Coupled Grand Staff (Treble over Bass with Engraved Brace Accent) */}
      <div className="relative pl-4 space-y-2">
        <div
          className="pointer-events-none absolute top-2 bottom-2 left-0 w-2 rounded-l-full border-y-2 border-l-4 border-[#d4a853]/75"
          aria-hidden="true"
        />
        <StaffNotation
          clef="treble"
          notes={TREBLE_BANK.map((n) => ({
            ...n,
            status: !done && current.midi === n.midi && current.clef === 'treble' ? undefined : solved.some((i) => targets[i]?.midi === n.midi && targets[i]?.clef === 'treble') ? 'accurate' : undefined,
            highlight: n.midi === 60 ? 'tonic' : 'normal',
          }))}
          timeSignature={[4, 4]}
          showSolfege={false}
          height={138}
          editionTitle="高音谱表（G 谱号 · 右手高音区 · 第二线 g1）"
          onNoteClick={(n) => handleClickStaffNote('treble', n.midi)}
        />
        <div className="flex items-center justify-center gap-2 text-[11px] font-semibold text-[#e4c686]">
          <span className="h-px flex-1 bg-[#d4a853]/30" />
          <span>✦ 对称中轴：中央 c1 (261.6 Hz) = 高音下加一线 = 低音上加一线 ✦</span>
          <span className="h-px flex-1 bg-[#d4a853]/30" />
        </div>
        <StaffNotation
          clef="bass"
          notes={BASS_BANK.map((n) => ({
            ...n,
            status: solved.some((i) => targets[i]?.midi === n.midi && targets[i]?.clef === 'bass') ? 'accurate' : undefined,
            highlight: n.midi === 53 ? 'active' : n.midi === 60 ? 'tonic' : 'normal',
          }))}
          timeSignature={[4, 4]}
          showSolfege={false}
          height={138}
          editionTitle="低音谱表（F 谱号 · 左手低音区 · 两点夹第四线 F3）"
          onNoteClick={(n) => handleClickStaffNote('bass', n.midi)}
        />
      </div>

      {msg && <div className="rounded-md border border-[#d4a853]/35 bg-[#1b140f] px-3.5 py-2 text-xs text-[#f2d89f]">{msg}</div>}
    </div>
  );
};
