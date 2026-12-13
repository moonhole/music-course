import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { StaffNotation } from './StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import {
  evaluateFlashcardSession,
  type FlashcardReport,
  type FlashcardTrialResult,
} from '../engine/unit2Drills';

export interface FlashcardOption {
  midi: number;
  helmholtz: string;
  solfege: string;
  anchorHint: string;
}

export const C1_G1_FLASHCARD_OPTIONS: FlashcardOption[] = [
  { midi: 60, helmholtz: 'c1', solfege: 'Do', anchorHint: '下加一线' },
  { midi: 62, helmholtz: 'd1', solfege: 'Re', anchorHint: '下加一间' },
  { midi: 64, helmholtz: 'e1', solfege: 'Mi', anchorHint: '第一线' },
  { midi: 65, helmholtz: 'f1', solfege: 'Fa', anchorHint: '第一间' },
  { midi: 67, helmholtz: 'g1', solfege: 'Sol', anchorHint: '第二线（G 谱号中心）' },
  { midi: 69, helmholtz: 'a1', solfege: 'La', anchorHint: '第二间（440 Hz 标准音）' },
  { midi: 71, helmholtz: 'b1', solfege: 'Si', anchorHint: '第三线（谱表正中线）' },
  { midi: 72, helmholtz: 'c2', solfege: 'Do2', anchorHint: '第三间（高八度 c2）' },
];

interface StaffFlashcardBenchProps {
  title: string;
  subtitle: string;
  /** Pool of MIDI notes to test (e.g. [60, 62, 64] in Ep07, [60, 62, 64, 65, 67] in Ep09/Ep12) */
  notePool: number[];
  /** Deterministic sequence of target MIDIs for each round */
  sequence: number[];
  timeLimitMs?: number;
  passAccuracyPct?: number;
  onComplete: (report: FlashcardReport) => void;
}

/**
 * Zero-Jianpu-Crutch Timed Treble Staff Fixed-Do Reflex Bench (3-second brass countdown).
 * Trains instant visual-to-pitch reflex on Henle-Urtext parchment staff.
 */
export const StaffFlashcardBench: React.FC<StaffFlashcardBenchProps> = ({
  title,
  subtitle,
  notePool,
  sequence,
  timeLimitMs = 3000,
  passAccuracyPct = 75,
  onComplete,
}) => {
  const [started, setStarted] = useState(false);
  const [roundIdx, setRoundIdx] = useState(0);
  const [remainingMs, setRemainingMs] = useState(timeLimitMs);
  const [results, setResults] = useState<FlashcardTrialResult[]>([]);
  const [lastFeedback, setLastFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [report, setReport] = useState<FlashcardReport | null>(null);

  const roundStartRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const lockedRef = useRef<boolean>(false);

  const options = useMemo(
    () => C1_G1_FLASHCARD_OPTIONS.filter((opt) => notePool.includes(opt.midi)),
    [notePool],
  );

  const currentMidi = sequence[roundIdx] ?? notePool[0];

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      cancelAnimationFrame(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const commitRound = useCallback(
    (selectedMidi: number, timedOut: boolean) => {
      if (lockedRef.current) return;
      lockedRef.current = true;
      clearTimer();

      const elapsed = timedOut ? timeLimitMs : Math.max(150, Math.round(performance.now() - roundStartRef.current));
      const isCorrect = !timedOut && selectedMidi === currentMidi;
      const targetMeta = C1_G1_FLASHCARD_OPTIONS.find((o) => o.midi === currentMidi);

      pianoSynth.playNote(currentMidi, 0.72, 0, isCorrect ? 0.78 : 0.62, 'piano');

      const entry: FlashcardTrialResult = {
        targetMidi: currentMidi,
        selectedMidi,
        reactionMs: elapsed,
        timedOut,
      };
      const nextResults = [...results, entry];
      setResults(nextResults);

      setLastFeedback({
        ok: isCorrect,
        text: isCorrect
          ? `✓ 命中 ${targetMeta?.helmholtz} (${targetMeta?.solfege}) · 反应 ${(elapsed / 1000).toFixed(2)}s！`
          : timedOut
            ? `超时！该音位位于「${targetMeta?.anchorHint}」，固定唱名 ${targetMeta?.helmholtz} (${targetMeta?.solfege})。`
            : `差一点！这是「${targetMeta?.anchorHint}」的 ${targetMeta?.helmholtz} (${targetMeta?.solfege})。`,
      });

      if (roundIdx + 1 < sequence.length) {
        window.setTimeout(() => {
          lockedRef.current = false;
          setRoundIdx((i) => i + 1);
          setRemainingMs(timeLimitMs);
          roundStartRef.current = performance.now();
        }, 560);
      } else {
        const finalReport = evaluateFlashcardSession(nextResults, timeLimitMs, passAccuracyPct);
        setReport(finalReport);
        setStarted(false);
        onComplete(finalReport);
      }
    },
    [clearTimer, currentMidi, onComplete, passAccuracyPct, results, roundIdx, sequence.length, timeLimitMs],
  );

  // Smooth 60fps 3-second brass sandglass countdown loop while active
  useEffect(() => {
    if (!started || report) return;
    roundStartRef.current = performance.now();
    lockedRef.current = false;

    const tick = (now: number) => {
      if (lockedRef.current) return;
      const elapsed = now - roundStartRef.current;
      const left = Math.max(0, timeLimitMs - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        commitRound(-1, true);
        return;
      }
      timerRef.current = requestAnimationFrame(tick);
    };
    timerRef.current = requestAnimationFrame(tick);
    return clearTimer;
  }, [clearTimer, commitRound, report, roundIdx, started, timeLimitMs]);

  const handleStart = () => {
    clearTimer();
    lockedRef.current = false;
    setResults([]);
    setRoundIdx(0);
    setReport(null);
    setLastFeedback(null);
    setRemainingMs(timeLimitMs);
    setStarted(true);
  };

  const pctLeft = Math.max(0, Math.min(100, (remainingMs / timeLimitMs) * 100));

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4 shadow-[0_18px_46px_rgba(4,2,1,0.65)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-sm border border-[#d4a853]/35 bg-[#1e1610] px-2.5 py-1 font-mono-num text-[#e4c686]">
            进度：{Math.min(results.length, sequence.length)} / {sequence.length} 题
          </span>
          {started && !report && (
            <span
              className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 font-mono-num font-bold ${
                pctLeft < 35 ? 'bg-[#a62632] text-[#fff8ee]' : 'bg-[#2a2015] text-[#f2d699]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {(remainingMs / 1000).toFixed(1)}s
            </span>
          )}
        </div>
      </div>

      {/* Urtext Single-Note Flashcard Window (STRICTLY ZERO SOLFEGE CRUTCH!) */}
      <div className="urtext-sheet overflow-hidden rounded-lg border border-[#c9b898] p-3">
        <div className="mb-2 flex items-center justify-between text-[11px] text-[#5a4938]">
          <span className="font-semibold">无简谱直读卡片 · 仅凭线间坐标瞬时识别</span>
          {started && !report && (
            <button
              type="button"
              onClick={() => pianoSynth.playNote(currentMidi, 0.75, 0, 0.7, 'piano')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#b8a588] bg-[#f4ebda] px-2 py-0.5 text-[10.5px] font-semibold text-[#3c2f23] hover:bg-[#ebe0ca]"
            >
              <Volume2 className="h-3 w-3" /> 听音参考
            </button>
          )}
        </div>

        {/* 3-Second Brass Countdown Bar */}
        <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e3d6be]">
          <div
            className={`h-full transition-[width] duration-75 ${
              pctLeft < 35 ? 'bg-[#a62632]' : 'bg-gradient-to-r from-[#b88934] to-[#d4a853]'
            }`}
            style={{ width: started && !report ? `${pctLeft}%` : '100%' }}
          />
        </div>

        <StaffNotation
          notes={[
            {
              midi: currentMidi,
              beats: 4,
              measure: 1,
              highlight: started && !report ? 'active' : 'normal',
            },
          ]}
          timeSignature={[4, 4]}
          showSolfege={false}
          height={152}
          editionTitle="固定调视觉反射闪卡（严禁标简谱）"
          tempoText={started ? `第 ${roundIdx + 1} / ${sequence.length} 题` : '点击下方开始挑战'}
        />
      </div>

      {/* Action / Response Deck */}
      {!started && !report ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#cbbda9]">
            限时规则：每题 <strong className="text-[#e4c686]">{(timeLimitMs / 1000).toFixed(0)} 秒</strong>，准确率 ≥ {passAccuracyPct}% 即通过！
          </div>
          <button
            type="button"
            onClick={handleStart}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-5 py-2.5 text-xs font-bold text-[#17110c] shadow hover:bg-[#e5be70]"
          >
            <Sparkles className="h-4 w-4" />
            开始 {sequence.length} 轮三秒限时闪卡
          </button>
        </div>
      ) : started && !report ? (
        <div className="space-y-2.5">
          <div className={`grid gap-2 ${options.length <= 3 ? 'grid-cols-3' : options.length <= 5 ? 'grid-cols-5' : 'grid-cols-4 sm:grid-cols-8'}`}>
            {options.map((opt) => (
              <button
                key={opt.midi}
                type="button"
                onClick={() => commitRound(opt.midi, false)}
                className="cursor-pointer rounded-lg border border-[#d4a853]/45 bg-[#1e1711] px-3 py-3 text-center transition hover:border-[#d4a853] hover:bg-[#2c2117] active:scale-[0.98]"
              >
                <div className="font-display text-base font-bold text-[#f6efe2]">{opt.solfege}</div>
                <div className="font-mono-num text-xs font-semibold text-[#d4a853]">{opt.helmholtz}</div>
              </button>
            ))}
          </div>
          {lastFeedback && (
            <div
              className={`rounded-md border px-3 py-2 text-xs ${
                lastFeedback.ok
                  ? 'border-[#34a87a]/55 bg-[#12261d] text-[#bdf0d8]'
                  : 'border-[#c43140]/55 bg-[#2a1316] text-[#f8c1c7]'
              }`}
            >
              {lastFeedback.text}
            </div>
          )}
        </div>
      ) : report ? (
        <div className="space-y-3 rounded-lg border border-[#d4a853]/35 bg-[#19130e] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className={`h-4 w-4 ${report.passed ? 'text-[#5ce0a8]' : 'text-[#d4a853]'}`} />
              <span className="font-display text-sm font-bold text-[#f6efe2]">{report.gradeLabel}</span>
            </div>
            <div className="flex items-center gap-3 font-mono-num text-xs">
              <span className="text-[#9be4c5]">准确率 {report.accuracyPct}%</span>
              <span className="text-[#e4c686]">均速 {(report.avgReactionMs / 1000).toFixed(2)}s</span>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/40 bg-[#231a13] px-2.5 py-1 text-[11px] text-[#f5eee2] hover:border-[#d4a853]"
              >
                <RotateCcw className="h-3 w-3" /> 再测一遍
              </button>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[#dfd4c3]">{report.feedback}</p>
        </div>
      ) : null}
    </div>
  );
};
