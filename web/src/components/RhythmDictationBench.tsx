import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Play, RotateCcw, Trash2, Volume2 } from 'lucide-react';
import { NoteGlyph } from './NoteGlyph';
import { pianoSynth } from '../engine/audioSynth';
import {
  evaluateRhythmDictation,
  type DictationEvaluation,
  type DictationPatternSpec,
  type RhythmDictationBrick,
} from '../engine/unit2Drills';

interface RhythmDictationBenchProps {
  patterns: DictationPatternSpec[];
  bpm?: number;
  onAllSolved?: (stats: { solvedCount: number; totalCount: number; accuracyPct: number }) => void;
}

const BRICK_PALETTE: Array<{
  kind: RhythmDictationBrick;
  name: string;
  syllable: string;
  desc: string;
}> = [
  { kind: 'quarter', name: '四分音符', syllable: 'Ta (1拍)', desc: '稳走一拍' },
  { kind: 'eighth-pair', name: '双八分均分', syllable: 'Ti-Ti (½+½)', desc: '一拍切两半' },
  { kind: 'quarter-rest', name: '四分休止', syllable: '嘘 (空1拍)', desc: '无声收手' },
];

/**
 * 2-Bar 2/4 Conservatory Rhythm Dictation Bench (Blind Listen -> Assemble Engraved Bricks on Parchment).
 * Uses cross-platform crisp SVG NoteGlyph for quarter, beamed eighth-pair, and quarter-rest!
 */
export const RhythmDictationBench: React.FC<RhythmDictationBenchProps> = ({
  patterns,
  bpm = 84,
  onAllSolved,
}) => {
  const [patIdx, setPatIdx] = useState(0);
  const [slots, setSlots] = useState<Array<RhythmDictationBrick | null>>([null, null, null, null]);
  const [activePlayBeat, setActivePlayBeat] = useState<number | null>(null);
  const [evaluation, setEvaluation] = useState<DictationEvaluation | null>(null);
  const [solvedMap, setSolvedMap] = useState<Record<string, number>>({});
  const timersRef = useRef<number[]>([]);

  const currentPattern = patterns[patIdx] ?? patterns[0];

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setActivePlayBeat(null);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const playSequence = useCallback(
    (seq: Array<RhythmDictationBrick | null>, isTarget: boolean) => {
      clearTimers();
      pianoSynth.stopAll();
      const beatSec = 60 / bpm;

      // 2-beat woodblock count-in before target blind audition
      const countInBeats = isTarget ? 2 : 0;
      for (let c = 0; c < countInBeats; c += 1) {
        pianoSynth.playNote(c === 0 ? 76 : 64, 0.08, c * beatSec, c === 0 ? 0.85 : 0.52, 'woodblock');
      }

      seq.forEach((brick, idx) => {
        const startSec = (countInBeats + idx) * beatSec;
        const isDownbeat = idx % 2 === 0;
        // Soft steady woodblock beat reference behind piano rhythm
        pianoSynth.playNote(isDownbeat ? 76 : 64, 0.05, startSec, 0.24, 'woodblock');

        if (brick === 'quarter') {
          pianoSynth.playNote(isDownbeat ? 67 : 64, beatSec * 0.82, startSec, 0.78, 'piano');
        } else if (brick === 'eighth-pair') {
          pianoSynth.playNote(67, beatSec * 0.42, startSec, 0.78, 'piano');
          pianoSynth.playNote(64, beatSec * 0.42, startSec + beatSec * 0.5, 0.68, 'piano');
        }

        const t = window.setTimeout(() => setActivePlayBeat(idx), startSec * 1000);
        timersRef.current.push(t);
      });

      const endT = window.setTimeout(() => setActivePlayBeat(null), (countInBeats + seq.length) * beatSec * 1000 + 80);
      timersRef.current.push(endT);
    },
    [bpm, clearTimers],
  );

  const handlePlaceBrick = (brick: RhythmDictationBrick) => {
    setSlots((prev) => {
      const emptyIdx = prev.findIndex((s) => s === null);
      if (emptyIdx === -1) return prev;
      const next = [...prev];
      next[emptyIdx] = brick;
      return next;
    });
    setEvaluation(null);
    // Audition instant tactile click sound
    if (brick === 'quarter') pianoSynth.playNote(67, 0.35, 0, 0.72, 'piano');
    else if (brick === 'eighth-pair') {
      pianoSynth.playNote(67, 0.2, 0, 0.74, 'piano');
      pianoSynth.playNote(64, 0.2, 0.24, 0.66, 'piano');
    } else {
      pianoSynth.playNote(64, 0.05, 0, 0.3, 'woodblock');
    }
  };

  const handleClearSlot = (idx: number) => {
    const next = [...slots];
    next[idx] = null;
    setSlots(next);
    setEvaluation(null);
  };

  const handleVerify = () => {
    const res = evaluateRhythmDictation(currentPattern.slots, slots);
    setEvaluation(res);
    const nextSolved = {
      ...solvedMap,
      [currentPattern.id]: Math.max(solvedMap[currentPattern.id] ?? 0, res.accuracyPct),
    };
    setSolvedMap(nextSolved);

    const solvedCount = Object.values(nextSolved).filter((v) => v === 100).length;
    const avgAcc = Math.round(
      Object.values(nextSolved).reduce((s, v) => s + v, 0) / Math.max(1, patterns.length),
    );
    if (solvedCount === patterns.length || (patterns.length === 1 && res.correctSlots >= 3)) {
      onAllSolved?.({ solvedCount, totalCount: patterns.length, accuracyPct: avgAcc });
    }
  };

  const handleSwitchPattern = (idx: number) => {
    clearTimers();
    setPatIdx(idx);
    setSlots([null, null, null, null]);
    setEvaluation(null);
  };

  const filledCount = slots.filter(Boolean).length;

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4 shadow-[0_18px_46px_rgba(4,2,1,0.65)]">
      {/* Pattern Tabs & Blind Audition Control */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {patterns.map((p, idx) => {
            const isSolved = (solvedMap[p.id] ?? 0) === 100;
            const isCur = idx === patIdx;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSwitchPattern(idx)}
                className={`cursor-pointer rounded-sm border px-2.5 py-1.5 text-xs font-semibold transition ${
                  isCur
                    ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                    : isSolved
                      ? 'border-[#34a87a]/55 bg-[#142920] text-[#a9ebd0]'
                      : 'border-[#d4a853]/25 bg-[#1b140f] text-[#cfc2b0] hover:border-[#d4a853]/60'
                }`}
              >
                {isSolved ? '✓ ' : ''}
                {p.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => playSequence(currentPattern.slots, true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] shadow hover:bg-[#e5be70]"
        >
          <Volume2 className="h-3.5 w-3.5" />
          盲听标准考题（含 2 拍预备拍）
        </button>
      </div>

      {/* Urtext 2-Bar 2/4 Dictation Parchment Staff */}
      <div className="urtext-sheet rounded-lg border border-[#c9b898] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b3b2c]">
          <span className="font-display font-bold">宣纸 2/4 拍节奏听记槽（2 小节 × 2 拍 = 4 拍）</span>
          <span className="text-[11px] text-[#7a644b]">点击已填入槽位可撤销修改</span>
        </div>

        <div className="grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2">
          {/* 2/4 Time Signature */}
          <div className="flex flex-col items-center justify-center pr-2 font-display text-xl font-black leading-none text-[#1e1713]">
            <span>2</span>
            <span className="mt-0.5 border-t border-[#1e1713]/40 pt-0.5">4</span>
          </div>

          {/* Measure 1 (Beats 1 & 2) */}
          <div className="grid grid-cols-2 gap-2">
            {[0, 1].map((slotIdx) => {
              const brick = slots[slotIdx];
              const isPlayingHere = activePlayBeat === slotIdx;
              const matchState = evaluation ? evaluation.slotMatches[slotIdx] : null;
              return (
                <button
                  key={`slot-${slotIdx}`}
                  type="button"
                  onClick={() => handleClearSlot(slotIdx)}
                  className={`flex h-20 cursor-pointer flex-col items-center justify-center rounded-md border-2 transition ${
                    isPlayingHere
                      ? 'border-[#d4a853] bg-[#f7e9c7] shadow-md'
                      : matchState === true
                        ? 'border-[#1f7a56] bg-[#e5f5ec]'
                        : matchState === false
                          ? 'border-[#a62632] bg-[#fae8ea]'
                          : brick
                            ? 'border-[#7a644b] bg-[#fffaf0]'
                            : 'border-dashed border-[#bfa989] bg-[#f6eee0]/70 hover:border-[#8c6b3a]'
                  }`}
                >
                  {brick ? (
                    <>
                      <NoteGlyph kind={brick} className="h-8 w-9 text-[#1c1511]" />
                      <span className="mt-1 text-[10px] font-bold text-[#5a4938]">
                        {BRICK_PALETTE.find((b) => b.kind === brick)?.syllable}
                      </span>
                    </>
                  ) : (
                    <span className="text-[11px] font-medium text-[#8a755c]">第 1 小节 · 第 {slotIdx + 1} 拍</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Engraved Barline */}
          <div className="h-16 w-0.5 bg-[#2a2018]" />

          {/* Measure 2 (Beats 3 & 4) */}
          <div className="grid grid-cols-2 gap-2">
            {[2, 3].map((slotIdx) => {
              const brick = slots[slotIdx];
              const isPlayingHere = activePlayBeat === slotIdx;
              const matchState = evaluation ? evaluation.slotMatches[slotIdx] : null;
              return (
                <button
                  key={`slot-${slotIdx}`}
                  type="button"
                  onClick={() => handleClearSlot(slotIdx)}
                  className={`flex h-20 cursor-pointer flex-col items-center justify-center rounded-md border-2 transition ${
                    isPlayingHere
                      ? 'border-[#d4a853] bg-[#f7e9c7] shadow-md'
                      : matchState === true
                        ? 'border-[#1f7a56] bg-[#e5f5ec]'
                        : matchState === false
                          ? 'border-[#a62632] bg-[#fae8ea]'
                          : brick
                            ? 'border-[#7a644b] bg-[#fffaf0]'
                            : 'border-dashed border-[#bfa989] bg-[#f6eee0]/70 hover:border-[#8c6b3a]'
                  }`}
                >
                  {brick ? (
                    <>
                      <NoteGlyph kind={brick} className="h-8 w-9 text-[#1c1511]" />
                      <span className="mt-1 text-[10px] font-bold text-[#5a4938]">
                        {BRICK_PALETTE.find((b) => b.kind === brick)?.syllable}
                      </span>
                    </>
                  ) : (
                    <span className="text-[11px] font-medium text-[#8a755c]">第 2 小节 · 第 {slotIdx - 1} 拍</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Engraved Rhythm Brick Palette + Verify Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {BRICK_PALETTE.map((b) => (
            <button
              key={b.kind}
              type="button"
              disabled={filledCount >= 4}
              onClick={() => handlePlaceBrick(b.kind)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#d4a853]/45 bg-[#1f1711] px-3 py-2 text-left text-xs text-[#f6efe2] transition hover:border-[#d4a853] hover:bg-[#2b2016] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <NoteGlyph kind={b.kind} className="h-6 w-7 text-[#e4c686]" />
              <div>
                <div className="font-bold leading-tight">{b.name}</div>
                <div className="text-[10px] text-[#a99b88]">{b.desc}</div>
              </div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filledCount === 0}
            onClick={() => playSequence(slots, false)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/40 bg-[#1b140f] px-3 py-2 text-xs text-[#e5dac9] hover:border-[#d4a853] disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" /> 试听我写的
          </button>
          <button
            type="button"
            onClick={() => {
              setSlots([null, null, null, null]);
              setEvaluation(null);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/25 bg-[#15100c] px-2.5 py-2 text-xs text-[#a99b88] hover:text-[#f6efe2]"
          >
            <Trash2 className="h-3.5 w-3.5" /> 清空
          </button>
          <button
            type="button"
            disabled={filledCount < 4}
            onClick={handleVerify}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> 提交核对
          </button>
        </div>
      </div>

      {evaluation && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-xs ${
            evaluation.passed
              ? 'border-[#34a87a]/55 bg-[#12261d] text-[#c3f2dc]'
              : 'border-[#c43140]/55 bg-[#2a1316] text-[#f8c1c7]'
          }`}
        >
          <span>{evaluation.feedback}</span>
          {evaluation.passed && patIdx + 1 < patterns.length ? (
            <button
              type="button"
              onClick={() => handleSwitchPattern(patIdx + 1)}
              className="cursor-pointer rounded-sm bg-[#d4a853] px-3 py-1 text-[11px] font-bold text-[#17110c]"
            >
              下一道听写题 →
            </button>
          ) : !evaluation.passed ? (
            <button
              type="button"
              onClick={() => {
                setSlots([null, null, null, null]);
                setEvaluation(null);
                playSequence(currentPattern.slots, true);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#f8c1c7]/40 px-2.5 py-1 text-[11px] font-semibold"
            >
              <RotateCcw className="h-3 w-3" /> 重听重填
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
};
