import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Hand, Play, RotateCcw, Volume2, VolumeX, Wand2 } from 'lucide-react';
import { pianoSynth } from '../engine/audioSynth';
import {
  evaluateRestDiscipline,
  evaluateRhythmTaps,
  type RestDisciplineReport,
  type RhythmTapReport,
} from '../engine/unit1Drills';
import { NoteGlyph } from './NoteGlyph';

export type RhythmBenchMode = 'pulse' | 'silent_drift' | 'rest_discipline';

interface RhythmTapBenchProps {
  mode: RhythmBenchMode;
  bpm?: number;
  onComplete?: (summary: { passed: boolean; avgAbsErrorMs?: number; silentDriftPct?: number }) => void;
}

// 4 bars of 2/4 = 8 beats; in rest_discipline mode beats 3 & 7 are quarter rests!
const REST_PATTERN: Array<0 | 1> = [1, 1, 1, 0, 1, 1, 1, 0];

/**
 * Interactive Walnut & Brass Mechanical Pendulum Metronome + Millisecond Micro-Timing Tap Bench.
 * Supports:
 * - 'pulse': 2/4 strong-weak tap accuracy (< 65ms)
 * - 'silent_drift': 2 bars audible + 2 bars COMPLETELY SILENT internal pulse drift check (< 10%)
 * - 'rest_discipline': 2/4 quarter-note + quarter-rest (𝄽) freeze discipline (0 rest violations)
 */
export const RhythmTapBench: React.FC<RhythmTapBenchProps> = ({
  mode,
  bpm = 80,
  onComplete,
}) => {
  const totalBeats = 8;
  const silentStartBeat = mode === 'silent_drift' ? 4 : 99;
  const beatMs = 60000 / bpm;

  const [phase, setPhase] = useState<'idle' | 'countin' | 'running' | 'done'>('idle');
  const [currentBeatIdx, setCurrentBeatIdx] = useState<number>(-1);
  const [countInNum, setCountInNum] = useState<number>(0);
  const [pendulumAngle, setPendulumAngle] = useState<number>(0);
  const [tapCount, setTapCount] = useState<number>(0);
  const [tapFlash, setTapFlash] = useState<boolean>(false);
  const [pulseReport, setPulseReport] = useState<RhythmTapReport | null>(null);
  const [restReport, setRestReport] = useState<RestDisciplineReport | null>(null);

  const startTsRef = useRef<number>(0);
  const tapsRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastSoundedRef = useRef<number>(-99);
  const timersRef = useRef<number[]>([]);

  const cleanup = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const finishRun = useCallback(
    (recordedTaps: number[]) => {
      cleanup();
      setPhase('done');
      setPendulumAngle(0);
      if (mode === 'rest_discipline') {
        const rep = evaluateRestDiscipline(recordedTaps, bpm, REST_PATTERN);
        setRestReport(rep);
        setPulseReport(null);
        onComplete?.({ passed: rep.passed });
      } else {
        const rep = evaluateRhythmTaps(recordedTaps, bpm, totalBeats, silentStartBeat);
        setPulseReport(rep);
        setRestReport(null);
        onComplete?.({
          passed: rep.passed,
          avgAbsErrorMs: rep.avgAbsErrorMs,
          silentDriftPct: rep.silentDriftPct,
        });
      }
    },
    [bpm, cleanup, mode, onComplete, silentStartBeat, totalBeats],
  );

  const startSession = useCallback(() => {
    cleanup();
    tapsRef.current = [];
    setTapCount(0);
    setPulseReport(null);
    setRestReport(null);
    setCurrentBeatIdx(-1);
    setPhase('countin');
    setCountInNum(1);

    // 2-beat 2/4 count-in ("一、二、开始")
    pianoSynth.playNote(76, 0.08, 0.02, 0.9, 'woodblock');
    pianoSynth.playNote(64, 0.08, beatMs / 1000 + 0.02, 0.65, 'woodblock');

    const t1 = window.setTimeout(() => setCountInNum(2), beatMs);
    const tStart = window.setTimeout(() => {
      setPhase('running');
      startTsRef.current = performance.now();
      lastSoundedRef.current = -1;

      const loop = (now: number) => {
        const elapsed = now - startTsRef.current;
        const beatPos = elapsed / beatMs;
        const idx = Math.floor(beatPos);

        // Smooth sinusoidal pendulum swing alternating left/right each beat
        const swing = Math.sin(beatPos * Math.PI) * 28;
        setPendulumAngle(swing);

        if (idx >= 0 && idx < totalBeats && idx !== lastSoundedRef.current) {
          lastSoundedRef.current = idx;
          setCurrentBeatIdx(idx);
          const isSilent = idx >= silentStartBeat;
          if (!isSilent) {
            const isDownbeat = idx % 2 === 0;
            pianoSynth.playNote(isDownbeat ? 76 : 64, 0.08, 0, isDownbeat ? 0.92 : 0.62, 'woodblock');
          }
        }

        if (elapsed >= totalBeats * beatMs + beatMs * 0.42) {
          finishRun(tapsRef.current);
          return;
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    }, beatMs * 2);

    timersRef.current.push(t1, tStart);
  }, [beatMs, cleanup, finishRun, silentStartBeat, totalBeats]);

  const recordTap = useCallback(() => {
    if (phase !== 'running') return;
    const relMs = performance.now() - startTsRef.current;
    tapsRef.current.push(relMs);
    setTapCount(tapsRef.current.length);
    setTapFlash(true);
    pianoSynth.playNote(60, 0.25, 0, 0.52, 'piano');
    window.setTimeout(() => setTapFlash(false), 110);
  }, [phase]);

  // Allow pressing Spacebar to tap naturally like a drum pad!
  useEffect(() => {
    if (phase !== 'running') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        recordTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, recordTap]);

  const handleSimulate = (quality: 'steady' | 'rush') => {
    cleanup();
    setCurrentBeatIdx(totalBeats - 1);
    if (mode === 'rest_discipline') {
      const synthTaps: number[] = [];
      REST_PATTERN.forEach((v, i) => {
        if (v === 1) {
          synthTaps.push(i * beatMs + (i % 2 === 0 ? 14 : -18));
        } else if (quality === 'rush') {
          synthTaps.push(i * beatMs + 22); // Accidental rest tap!
        }
      });
      finishRun(synthTaps);
    } else {
      const synthTaps: number[] = [];
      for (let i = 0; i < totalBeats; i += 1) {
        if (quality === 'steady') {
          const jitter = (i % 2 === 0 ? 1 : -1) * (12 + (i % 3) * 6);
          synthTaps.push(i * beatMs + jitter);
        } else {
          // Rush progressively by -14% during silent continuation bars
          const drift = i >= silentStartBeat ? -(i - silentStartBeat + 1) * beatMs * 0.14 : 18;
          synthTaps.push(i * beatMs + drift);
        }
      }
      finishRun(synthTaps);
    }
  };

  const isSilentNow = phase === 'running' && currentBeatIdx >= silentStartBeat;

  return (
    <div className="space-y-4 rounded-xl border border-[#d4a853]/35 bg-[#15100c]/95 p-5 shadow-[0_18px_46px_rgba(4,2,1,0.7)]">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-base font-bold text-[#f6efe2]">
            {mode === 'pulse'
              ? '◆ 2/4 拍强弱律动敲击台（80 BPM · 4 小节）'
              : mode === 'silent_drift'
                ? '◆ 静音续拍漂移盲测（前 2 小节有声 → 后 2 小节节拍器静音！）'
                : '◆ 四分休止符（𝄽）屏息纪律挑战'}
          </div>
          <div className="text-xs text-[#b5a795]">
            {mode === 'rest_discipline'
              ? '遇音符（♩）稳敲，遇红色休止符（𝄽）绝对停手屏息！支持点击下方黄铜敲击盘或按空格键。'
              : '按 2/4 拍「强 - 弱」节奏点击黄铜敲击盘或按键盘空格键（Space），实时测算毫秒级拍点精度。'}
          </div>
        </div>
        <span className="rounded-sm border border-[#d4a853]/40 bg-[#221912] px-2.5 py-1 font-mono-num text-xs font-bold text-[#e4c686]">
          2/4 · ♩ = {bpm}
        </span>
      </div>

      {/* Main Split: Mechanical Pendulum + 8-Beat Strip & Brass Tap Pad */}
      <div className="grid gap-4 lg:grid-cols-12 items-center">
        {/* Left: Engraved Walnut & Brass Mechanical Pendulum Metronome */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#d4a853]/25 bg-[#110c09] p-3 lg:col-span-4">
          <svg viewBox="0 0 180 156" className="h-auto w-full max-w-[168px] select-none" role="img" aria-label="机械节拍器摆锤">
            {/* Walnut pyramid cabinet */}
            <path d="M 46 144 L 74 16 L 106 16 L 134 144 Z" fill="#2c1d13" stroke="#6c4d2e" strokeWidth={1.6} />
            {/* Recessed brushed-brass tempo scale plate */}
            <path d="M 78 24 L 102 24 L 114 134 L 66 134 Z" fill="#18120e" stroke="#b88d3e" strokeWidth={1.1} />
            {[42, 62, 82, 102, 120].map((y) => (
              <line key={y} x1={82} x2={98} y1={y} y2={y} stroke="#d4a853" strokeOpacity={0.4} strokeWidth={1} />
            ))}
            {/* Swinging brass pendulum rod */}
            <g transform={`rotate(${pendulumAngle.toFixed(1)} 90 132)`}>
              <line x1={90} y1={132} x2={90} y2={28} stroke="#e4c686" strokeWidth={2.6} strokeLinecap="round" />
              <polygon points="81,68 99,68 95,86 85,86" fill="#d4a853" stroke="#17110c" strokeWidth={1.2} />
            </g>
            {/* Base */}
            <rect x={36} y={138} width={108} height={11} rx={3} fill="#1f140d" stroke="#805e36" strokeWidth={1.2} />
          </svg>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold">
            {isSilentNow ? (
              <span className="inline-flex items-center gap-1 text-[#e87979]">
                <VolumeX className="h-3.5 w-3.5" /> 静音续拍区（靠内心数拍！）
              </span>
            ) : phase === 'countin' ? (
              <span className="text-[#f2d699]">预备拍：{countInNum} ...</span>
            ) : phase === 'running' ? (
              <span className="inline-flex items-center gap-1 text-[#6fd0a7]">
                <Volume2 className="h-3.5 w-3.5" /> 节拍器领拍中
              </span>
            ) : (
              <span className="text-[#9e907f]">点击右侧「开始测试」起摆</span>
            )}
          </div>
        </div>

        {/* Right: 4-Bar 2/4 Beat Grid + Huge Brass Tap Pad */}
        <div className="space-y-3.5 lg:col-span-8">
          {/* 8-beat visual score grid (4 bars of 2/4) */}
          <div className="urtext-sheet rounded-lg border border-[#c9b898] p-3">
            <div className="grid grid-cols-8 gap-1.5 text-center">
              {Array.from({ length: totalBeats }, (_, i) => {
                const isDownbeat = i % 2 === 0;
                const isSilentBeat = i >= silentStartBeat;
                const isRest = mode === 'rest_discipline' && REST_PATTERN[i] === 0;
                const isCur = phase === 'running' && currentBeatIdx === i;
                const err = pulseReport?.perBeatErrorsMs[i];

                return (
                  <div
                    key={i}
                    className={`rounded-md border px-1 py-2 transition ${
                      isCur
                        ? 'border-[#8f2026] bg-[#f4d794] shadow-sm scale-[1.03]'
                        : isRest
                          ? 'border-[#b84b54]/50 bg-[#f6e3e3]'
                          : isSilentBeat
                            ? 'border-dashed border-[#8a765f] bg-[#efe5d4]'
                            : 'border-[#d3c3a6] bg-[#faf4e8]'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-[#6d5943]">
                      {isDownbeat ? '强' : '弱'}
                    </div>
                    <div
                      className={`my-0.5 flex justify-center ${
                        isRest ? 'text-[#a62632]' : 'text-[#1d1713]'
                      }`}
                    >
                      <NoteGlyph kind={isRest ? 'qrest' : 'quarter'} className="h-5 w-5" />
                    </div>
                    <div className="font-mono-num text-[9.5px] text-[#5a4938]">
                      {err !== undefined && err !== null
                        ? `${err >= 0 ? '+' : ''}${err}ms`
                        : isSilentBeat
                          ? '静音'
                          : isRest
                            ? '停手'
                            : `拍${i + 1}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Controls + Tactile Brass Tap Pad */}
          <div className="flex flex-wrap items-center gap-2.5">
            {phase === 'running' ? (
              <button
                type="button"
                onMouseDown={recordTap}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 py-3.5 text-sm font-bold tracking-wider transition ${
                  tapFlash
                    ? 'border-[#fff2d0] bg-[#f0cb75] text-[#17110c] scale-[0.99]'
                    : 'border-[#d4a853] bg-gradient-to-b from-[#d4a853] to-[#b58732] text-[#17110c] shadow-lg'
                }`}
              >
                <Hand className="h-4 w-4" />
                点击此处或按空格敲击（已敲 {tapCount} 拍）
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={startSession}
                  disabled={phase === 'countin'}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#d4a853] px-4 py-2.5 text-xs font-bold text-[#17110c] hover:bg-[#e5be70] disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {phase === 'countin' ? '预备拍倒数中...' : phase === 'done' ? '重新实测一次' : '启动节拍器开始实测'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSimulate('steady')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#34a87a]/55 bg-[#163126]/80 px-3 py-2.5 text-xs font-semibold text-[#c8ebd9] hover:bg-[#1f4435]"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {mode === 'rest_discipline' ? '演练：精准停休止' : '演练：稳拍达标'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSimulate('rush')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/40 bg-[#2b1f15] px-3 py-2.5 text-xs text-[#f2d699] hover:border-[#d4a853]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {mode === 'rest_discipline' ? '对比：休止误敲' : '对比：静音抢拍漂移'}
                </button>
              </>
            )}
          </div>

          {/* Quantitative Telemetry Verdict */}
          {(pulseReport || restReport) && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${
                (pulseReport?.passed ?? restReport?.passed)
                  ? 'border-[#34a87a]/60 bg-[#163126]/90 text-[#d3efe2]'
                  : 'border-[#d4a853]/50 bg-[#2a1f14]/90 text-[#f2d89f]'
              }`}
            >
              <span className="flex items-center gap-2">
                {(pulseReport?.passed ?? restReport?.passed) && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#49b88b]" />
                )}
                {pulseReport ? pulseReport.verdict : restReport?.verdict}
              </span>
              {pulseReport && (
                <span className="font-mono-num font-bold text-[#e4c686]">
                  均差 {pulseReport.avgAbsErrorMs}ms · 漂移 {pulseReport.silentDriftPct}%
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
