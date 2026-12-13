import React, { useMemo, useState } from 'react';
import { CheckCircle2, Play, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { pianoSynth } from '../engine/audioSynth';
import {
  DURATION_BRICKS,
  evaluateMeasureBricks,
  type DurationBrickKind,
} from '../engine/unit1Drills';
import { NoteGlyph } from './NoteGlyph';

interface MeasureBuilderBenchProps {
  onAllThreeSolved?: (recipes: string[]) => void;
}

const BRICK_ORDER: DurationBrickKind[] = ['whole', 'half', 'quarter', 'qrest'];

/**
 * Henle-Urtext Interactive 4/4 Measure Duration Brick Builder (Grade 1 Lesson 04).
 * Students assemble 3 distinct valid 4/4 measures (each strictly summing to 4.0 beats)
 * and audition their constructed measure live on real Yamaha C5 Grand Piano + Woodblock.
 */
export const MeasureBuilderBench: React.FC<MeasureBuilderBenchProps> = ({ onAllThreeSolved }) => {
  const [bricks, setBricks] = useState<DurationBrickKind[]>([]);
  const [savedBars, setSavedBars] = useState<Array<{ bricks: DurationBrickKind[]; sig: string }>>([]);
  const [hint, setHint] = useState<string | null>(null);

  const validation = useMemo(() => evaluateMeasureBricks(bricks, 4), [bricks]);

  const handleAddBrick = (kind: DurationBrickKind) => {
    const spec = DURATION_BRICKS[kind];
    if (!spec.isRest) {
      pianoSynth.playNote(kind === 'whole' ? 60 : kind === 'half' ? 64 : 67, 0.35 * spec.beats, 0, 0.72, 'piano');
    } else {
      pianoSynth.playNote(64, 0.08, 0, 0.55, 'woodblock');
    }
    setBricks((prev) => [...prev, kind]);
    setHint(null);
  };

  const handleAudition = (barBricks: DurationBrickKind[] = bricks) => {
    if (!barBricks.length) return;
    pianoSynth.stopAll();
    const beatSec = 60 / 84;
    // Play 4 woodblock beats underneath so the student hears exact 4/4 pulse alignment
    for (let b = 0; b < 4; b += 1) {
      pianoSynth.playNote(b === 0 ? 76 : 64, 0.08, b * beatSec, b === 0 ? 0.85 : 0.48, 'woodblock');
    }
    let cursor = 0;
    const pitches = [60, 64, 67, 72];
    barBricks.forEach((k, idx) => {
      const spec = DURATION_BRICKS[k];
      if (!spec.isRest) {
        pianoSynth.playNote(pitches[idx % pitches.length], spec.beats * beatSec * 0.94, cursor * beatSec, 0.76, 'piano');
      }
      cursor += spec.beats;
    });
  };

  const handleSaveBar = () => {
    if (validation.status !== 'exact') {
      setHint(validation.message);
      return;
    }
    if (savedBars.some((b) => b.sig === validation.signature)) {
      setHint('这种 4 拍组合已经收集过了！试着换一种不同的音符拆分（例如 2+1+1 或 4 或 1+1+2）吧！');
      return;
    }
    handleAudition(bricks);
    const next = [...savedBars, { bricks: [...bricks], sig: validation.signature }];
    setSavedBars(next);
    setBricks([]);
    if (next.length >= 3) {
      setHint('★ 完美通关！你已拼出 3 种完全不同的 4/4 拍合规小节，彻底掌握全/二分/四分音值换算！');
      onAllThreeSolved?.(next.map((b) => b.sig));
    } else {
      setHint(`✓ 已收录第 ${next.length} 种合规 4/4 小节！再拼出 ${3 - next.length} 种不同组合即可通关。`);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#d4a853]/35 bg-[#15100c]/95 p-5 shadow-[0_18px_46px_rgba(4,2,1,0.7)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-base font-bold text-[#f6efe2]">
            ◆ 宣纸小节拼装台：拼出 3 种互不相同的 4/4 拍标准小节
          </div>
          <div className="text-xs text-[#b5a795]">
            点击下方音值砖块填满 4 拍，听真声钢琴与木鱼对齐检验后收录。
          </div>
        </div>
        <span className="rounded-sm border border-[#34a87a]/50 bg-[#163126] px-2.5 py-1 font-mono-num text-xs font-bold text-[#a9ebcf]">
          已收录 {savedBars.length} / 3 种组合
        </span>
      </div>

      {/* Brick Palette */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {BRICK_ORDER.map((kind) => {
          const spec = DURATION_BRICKS[kind];
          return (
            <button
              key={kind}
              type="button"
              onClick={() => handleAddBrick(kind)}
              className="cursor-pointer rounded-lg border border-[#d4a853]/35 bg-[#1e1712] px-3 py-2.5 text-center transition hover:border-[#d4a853] hover:bg-[#2a1f16]"
            >
              <div className={`flex justify-center ${spec.isRest ? 'text-[#e0727a]' : 'text-[#f4d794]'}`}>
                <NoteGlyph kind={kind} className="h-8 w-8" />
              </div>
              <div className="mt-1.5 text-xs font-bold text-[#f6efe2]">{spec.label}</div>
            </button>
          );
        })}
      </div>

      {/* Urtext Parchment Measure Canvas */}
      <div className="urtext-sheet rounded-lg border border-[#c9b898] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6c7ac] pb-2">
          <span className="font-display text-xs font-bold text-[#1d1713]">
            当前 4/4 拍小节槽位（强 - 弱 - 次强 - 弱）
          </span>
          <span
            className={`font-mono-num text-xs font-bold ${
              validation.status === 'exact'
                ? 'text-[#1c694b]'
                : validation.status === 'over'
                  ? 'text-[#a62632]'
                  : 'text-[#8f5a12]'
            }`}
          >
            {validation.totalBeats} / 4 拍
          </span>
        </div>

        {/* Visual Proportional Beat Bar */}
        <div className="flex min-h-[62px] items-center gap-1.5 rounded-md border-2 border-dashed border-[#bfa989] bg-[#faf4e8] p-2">
          {bricks.length === 0 ? (
            <div className="w-full text-center text-xs text-[#8a765f]">
              点击上方音符砖块填入本小节（目标刚好等于 4 拍）
            </div>
          ) : (
            bricks.map((k, idx) => {
              const spec = DURATION_BRICKS[k];
              return (
                <div
                  key={`${k}-${idx}`}
                  style={{ flexGrow: spec.beats }}
                  className={`flex flex-col items-center justify-center rounded border px-2 py-2 ${
                    spec.isRest
                      ? 'border-[#b84b54]/50 bg-[#f6e3e3] text-[#8f2026]'
                      : 'border-[#bfa57a] bg-[#f1e4cb] text-[#1d1713]'
                  }`}
                >
                  <NoteGlyph kind={k} className="h-6 w-6" />
                  <span className="mt-0.5 font-mono-num text-[10px] font-bold">{spec.beats}拍</span>
                </div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleAudition()}
              disabled={bricks.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#1d1713] px-3 py-1.5 text-xs font-bold text-[#f6efe2] disabled:opacity-40"
            >
              <Play className="h-3 w-3 fill-current" /> 试听本小节
            </button>
            <button
              type="button"
              onClick={() => setBricks((prev) => prev.slice(0, -1))}
              disabled={bricks.length === 0}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#9e8c74] px-2.5 py-1.5 text-xs text-[#3c3024] disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" /> 撤回一块
            </button>
            <button
              type="button"
              onClick={() => setBricks([])}
              disabled={bricks.length === 0}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#9e8c74] px-2.5 py-1.5 text-xs text-[#3c3024] disabled:opacity-40"
            >
              <Trash2 className="h-3 w-3" /> 清空
            </button>
          </div>

          <button
            type="button"
            onClick={handleSaveBar}
            disabled={validation.status !== 'exact'}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#1c694b] px-4 py-1.5 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b] disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" /> 检验并收录本小节
          </button>
        </div>
      </div>

      {/* Saved Measures Showcase */}
      {savedBars.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {savedBars.map((bar, i) => (
            <button
              key={bar.sig}
              type="button"
              onClick={() => handleAudition(bar.bricks)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#34a87a]/50 bg-[#163126]/80 px-3 py-1.5 text-xs text-[#d3efe2] hover:bg-[#1e4234]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#5ce0a8]" />
              <span className="inline-flex items-center gap-1">
                组合 {i + 1}：
                {bar.bricks.map((k, bi) => (
                  <NoteGlyph key={bi} kind={k} className="inline-block h-4 w-4" />
                ))}
                （{bar.bricks.map((k) => DURATION_BRICKS[k].beats).join('+')}）
              </span>
            </button>
          ))}
        </div>
      )}

      {hint && (
        <div className="rounded-lg border border-[#d4a853]/35 bg-[#1d1611] px-4 py-2.5 text-xs text-[#f2d89f]">
          {hint}
        </div>
      )}
    </div>
  );
};
