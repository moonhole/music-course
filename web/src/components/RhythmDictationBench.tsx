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

const ALL_BRICK_META: Record<
  RhythmDictationBrick,
  { kind: RhythmDictationBrick; name: string; syllable: string; desc: string }
> = {
  quarter: { kind: 'quarter', name: '四分音符', syllable: 'Ta (1拍)', desc: '稳走一拍' },
  'eighth-pair': { kind: 'eighth-pair', name: '双八分均分', syllable: 'Ti-Ti (½+½)', desc: '一拍切两半' },
  'quarter-rest': { kind: 'quarter-rest', name: '四分休止', syllable: '嘘 (空1拍)', desc: '无声收手' },
  'sixteenth-quad': { kind: 'sixteenth-quad', name: '四十六分均分', syllable: 'Ti-ri-ti-ri (¼×4)', desc: '一拍切四份' },
  'dotted-quarter-eighth': {
    kind: 'dotted-quarter-eighth',
    name: '附点四分+八分',
    syllable: 'Ta-a Ti (1.5+0.5)',
    desc: '前长后短两拍',
  },
  syncopation: {
    kind: 'syncopation',
    name: '小切分节奏',
    syllable: 'Ti Ta Ti (½+1+½)',
    desc: '重音抢占中间',
  },
  half: { kind: 'half', name: '二分长音', syllable: 'Ta-a (2拍)', desc: '拖满两拍' },
  'dotted-half': { kind: 'dotted-half', name: '附点二分', syllable: 'Ta-a-a (3拍)', desc: '拖满三拍' },
};

const DEFAULT_PALETTE: RhythmDictationBrick[] = ['quarter', 'eighth-pair', 'quarter-rest'];

/**
 * Conservatory Rhythm Dictation Bench (Blind Listen -> Assemble Engraved Bricks on Parchment).
 * Supports Grade 1 2/4 2-bar beat slots AND Grade 2 3/4 waltz, 16th-quads, dotted-quarter (1.5+0.5) & syncopation (0.5+1+0.5)!
 */
export const RhythmDictationBench: React.FC<RhythmDictationBenchProps> = ({
  patterns,
  bpm = 84,
  onAllSolved,
}) => {
  const [patIdx, setPatIdx] = useState(0);
  const currentPattern = patterns[patIdx] ?? patterns[0];
  const slotCount = currentPattern.slots.length;
  const mode = currentPattern.mode ?? 'beat-24';
  const paletteBricks = currentPattern.palette ?? DEFAULT_PALETTE;

  const [slots, setSlots] = useState<Array<RhythmDictationBrick | null>>(() =>
    Array.from({ length: slotCount }, () => null),
  );
  const [activePlayBeat, setActivePlayBeat] = useState<number | null>(null);
  const [evaluation, setEvaluation] = useState<DictationEvaluation | null>(null);
  const [solvedMap, setSolvedMap] = useState<Record<string, number>>({});
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    setSlots(Array.from({ length: currentPattern.slots.length }, () => null));
    setEvaluation(null);
  }, [currentPattern.id, currentPattern.slots.length]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setActivePlayBeat(null);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const playSingleBrickSound = useCallback(
    (brick: RhythmDictationBrick | null, startSec: number, beatSec: number, isDownbeat: boolean) => {
      if (brick === 'quarter') {
        pianoSynth.playNote(isDownbeat ? 67 : 64, beatSec * 0.82, startSec, 0.78, 'piano');
      } else if (brick === 'eighth-pair') {
        pianoSynth.playNote(67, beatSec * 0.42, startSec, 0.78, 'piano');
        pianoSynth.playNote(64, beatSec * 0.42, startSec + beatSec * 0.5, 0.68, 'piano');
      } else if (brick === 'sixteenth-quad') {
        [0, 0.25, 0.5, 0.75].forEach((off, i) => {
          pianoSynth.playNote(i === 0 ? 67 : 64, beatSec * 0.2, startSec + beatSec * off, i === 0 ? 0.8 : 0.66, 'piano');
        });
      } else if (brick === 'dotted-quarter-eighth') {
        pianoSynth.playNote(67, beatSec * 1.4, startSec, 0.82, 'piano');
        pianoSynth.playNote(69, beatSec * 0.42, startSec + beatSec * 1.5, 0.74, 'piano');
      } else if (brick === 'syncopation') {
        pianoSynth.playNote(64, beatSec * 0.42, startSec, 0.68, 'piano');
        pianoSynth.playNote(67, beatSec * 0.9, startSec + beatSec * 0.5, 0.86, 'piano');
        pianoSynth.playNote(64, beatSec * 0.42, startSec + beatSec * 1.5, 0.68, 'piano');
      } else if (brick === 'half') {
        pianoSynth.playNote(60, beatSec * 1.85, startSec, 0.8, 'piano');
      } else if (brick === 'dotted-half') {
        pianoSynth.playNote(60, beatSec * 2.8, startSec, 0.8, 'piano');
      }
    },
    [],
  );

  const playSequence = useCallback(
    (seq: Array<RhythmDictationBrick | null>, isTarget: boolean) => {
      clearTimers();
      pianoSynth.stopAll();
      const beatSec = 60 / bpm;
      const beatsPerSlot = mode === 'bar-24' ? 2 : 1;
      const beatsPerMeasure = mode === 'beat-34' ? 3 : 2;

      const countInBeats = isTarget ? beatsPerMeasure : 0;
      for (let c = 0; c < countInBeats; c += 1) {
        pianoSynth.playNote(c === 0 ? 76 : 64, 0.08, c * beatSec, c === 0 ? 0.85 : 0.5, 'woodblock');
      }

      seq.forEach((brick, idx) => {
        const startBeat = countInBeats + idx * beatsPerSlot;
        const startSec = startBeat * beatSec;
        for (let b = 0; b < beatsPerSlot; b += 1) {
          const isDownbeat = (idx * beatsPerSlot + b) % beatsPerMeasure === 0;
          pianoSynth.playNote(isDownbeat ? 76 : 64, 0.05, (startBeat + b) * beatSec, 0.24, 'woodblock');
        }
        playSingleBrickSound(brick, startSec, beatSec, (idx * beatsPerSlot) % beatsPerMeasure === 0);

        const t = window.setTimeout(() => setActivePlayBeat(idx), startSec * 1000);
        timersRef.current.push(t);
      });

      const totalSec = (countInBeats + seq.length * beatsPerSlot) * beatSec;
      const endT = window.setTimeout(() => setActivePlayBeat(null), totalSec * 1000 + 80);
      timersRef.current.push(endT);
    },
    [bpm, clearTimers, mode, playSingleBrickSound],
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
    const beatSec = 60 / Math.max(80, bpm);
    if (brick === 'quarter-rest') {
      pianoSynth.playNote(64, 0.05, 0, 0.3, 'woodblock');
    } else {
      playSingleBrickSound(brick, 0, beatSec * 0.8, true);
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
    if (solvedCount === patterns.length || (patterns.length === 1 && res.correctSlots >= Math.max(3, slotCount - 1))) {
      onAllSolved?.({ solvedCount, totalCount: patterns.length, accuracyPct: avgAcc });
    }
  };

  const handleSwitchPattern = (idx: number) => {
    clearTimers();
    setPatIdx(idx);
    setSlots(Array.from({ length: (patterns[idx] ?? patterns[0]).slots.length }, () => null));
    setEvaluation(null);
  };

  const filledCount = slots.filter(Boolean).length;
  const timeSigTop = mode === 'beat-34' ? '3' : '2';
  const headerCaption =
    mode === 'beat-34'
      ? '宣纸 3/4 拍圆舞曲节奏听记槽（2 小节 × 3 拍 = 6 拍）'
      : mode === 'bar-24'
        ? '宣纸 2/4 拍 4 小节进阶节奏听记槽（每槽 = 1 完整小节 · 2 拍）'
        : '宣纸 2/4 拍节奏听记槽（2 小节 × 2 拍 = 4 拍）';

  const renderSlotButton = (slotIdx: number, emptyLabel: string) => {
    const brick = slots[slotIdx];
    const isPlayingHere = activePlayBeat === slotIdx;
    const matchState = evaluation ? evaluation.slotMatches[slotIdx] : null;
    return (
      <button
        key={`slot-${slotIdx}`}
        type="button"
        onClick={() => handleClearSlot(slotIdx)}
        className={`flex h-20 cursor-pointer flex-col items-center justify-center rounded-md border-2 px-1 transition ${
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
            <NoteGlyph kind={brick} className="h-8 w-12 text-[#1c1511]" />
            <span className="mt-1 text-[10px] font-bold text-[#5a4938]">
              {ALL_BRICK_META[brick]?.syllable}
            </span>
          </>
        ) : (
          <span className="text-[11px] font-medium text-[#8a755c]">{emptyLabel}</span>
        )}
      </button>
    );
  };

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
          盲听标准考题（含预备拍）
        </button>
      </div>

      {/* Urtext Dictation Parchment Staff */}
      <div className="urtext-sheet rounded-lg border border-[#c9b898] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b3b2c]">
          <span className="font-display font-bold">{headerCaption}</span>
          <span className="text-[11px] text-[#7a644b]">点击已填入槽位可撤销修改</span>
        </div>

        {mode === 'bar-24' ? (
          <div className="grid grid-cols-[auto_1fr_auto_1fr_auto_1fr_auto_1fr] items-center gap-1.5">
            <div className="flex flex-col items-center justify-center pr-1.5 font-display text-xl font-black leading-none text-[#1e1713]">
              <span>2</span>
              <span className="mt-0.5 border-t border-[#1e1713]/40 pt-0.5">4</span>
            </div>
            {renderSlotButton(0, '第 1 小节')}
            <div className="h-16 w-0.5 bg-[#2a2018]" />
            {renderSlotButton(1, '第 2 小节')}
            <div className="h-16 w-0.5 bg-[#2a2018]" />
            {renderSlotButton(2, '第 3 小节')}
            <div className="h-16 w-0.5 bg-[#2a2018]" />
            {renderSlotButton(3, '第 4 小节')}
          </div>
        ) : mode === 'beat-34' ? (
          <div className="grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2">
            <div className="flex flex-col items-center justify-center pr-2 font-display text-xl font-black leading-none text-[#1e1713]">
              <span>{timeSigTop}</span>
              <span className="mt-0.5 border-t border-[#1e1713]/40 pt-0.5">4</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((s) => renderSlotButton(s, `M1·拍${s + 1}`))}
            </div>
            <div className="h-16 w-0.5 bg-[#2a2018]" />
            <div className="grid grid-cols-3 gap-1.5">
              {[3, 4, 5].map((s) => renderSlotButton(s, `M2·拍${s - 2}`))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2">
            <div className="flex flex-col items-center justify-center pr-2 font-display text-xl font-black leading-none text-[#1e1713]">
              <span>2</span>
              <span className="mt-0.5 border-t border-[#1e1713]/40 pt-0.5">4</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[0, 1].map((s) => renderSlotButton(s, `第 1 小节 · 第 ${s + 1} 拍`))}
            </div>
            <div className="h-16 w-0.5 bg-[#2a2018]" />
            <div className="grid grid-cols-2 gap-2">
              {[2, 3].map((s) => renderSlotButton(s, `第 2 小节 · 第 ${s - 1} 拍`))}
            </div>
          </div>
        )}
      </div>

      {/* Engraved Rhythm Brick Palette + Verify Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {paletteBricks.map((kind) => {
            const b = ALL_BRICK_META[kind];
            return (
              <button
                key={b.kind}
                type="button"
                disabled={filledCount >= slotCount}
                onClick={() => handlePlaceBrick(b.kind)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#d4a853]/45 bg-[#1f1711] px-3 py-2 text-left text-xs text-[#f6efe2] transition hover:border-[#d4a853] hover:bg-[#2b2016] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <NoteGlyph kind={b.kind} className="h-6 w-10 text-[#e4c686]" />
                <div>
                  <div className="font-bold leading-tight">{b.name}</div>
                  <div className="text-[10px] text-[#a99b88]">{b.desc}</div>
                </div>
              </button>
            );
          })}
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
              setSlots(Array.from({ length: slotCount }, () => null));
              setEvaluation(null);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/25 bg-[#15100c] px-2.5 py-2 text-xs text-[#a99b88] hover:text-[#f6efe2]"
          >
            <Trash2 className="h-3.5 w-3.5" /> 清空
          </button>
          <button
            type="button"
            disabled={filledCount < slotCount}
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
                setSlots(Array.from({ length: slotCount }, () => null));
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
