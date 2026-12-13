import React from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  Mic,
  MicOff,
  RotateCcw,
  SkipForward,
  Volume2,
  Wand2,
} from 'lucide-react';
import { midiToFreq, midiToNoteName } from '../engine/musicTheory';
import {
  STRICTNESS_CENTS_LIMIT,
  type FollowAlongSessionReport,
  type FollowAlongStep,
  type FollowAlongStrictness,
} from '../engine/followAlongEngine';

interface FollowAlongControlPanelProps {
  steps: FollowAlongStep[];
  currentStepIdx: number;
  strictness: FollowAlongStrictness;
  onChangeStrictness: (s: FollowAlongStrictness) => void;
  micActive: boolean;
  onToggleMic: () => void;
  liveDetectedMidi: number | null;
  liveCents: number | null;
  liveLockPct: number;
  liveStatusText: string;
  streak: number;
  lastTimingMs: number | null;
  report: FollowAlongSessionReport | null;
  onPlayTargetCue: () => void;
  onSkipStep: () => void;
  onRestart: () => void;
  onRunSimulation: () => void;
  isSimulating: boolean;
}

/**
 * AI Follow-Along ("Wait Mode") Real-Time Conservatory Judge Deck.
 * Freezes Linxi Teacher's stage on the exact next note, waits for the student's real microphone
 * pitch (or direct on-stage key/string click) to lock inside the strictness window, and scores
 * pitch accuracy + inter-onset rhythm timing!
 */
export const FollowAlongControlPanel: React.FC<FollowAlongControlPanelProps> = ({
  steps,
  currentStepIdx,
  strictness,
  onChangeStrictness,
  micActive,
  onToggleMic,
  liveDetectedMidi,
  liveCents,
  liveLockPct,
  liveStatusText,
  streak,
  lastTimingMs,
  report,
  onPlayTargetCue,
  onSkipStep,
  onRestart,
  onRunSimulation,
  isSimulating,
}) => {
  const step = steps[currentStepIdx] ?? null;
  const pctDone = steps.length > 0 ? Math.min(100, Math.round((currentStepIdx / steps.length) * 100)) : 0;

  return (
    <div className="rounded-xl border border-[#34a87a]/45 bg-gradient-to-b from-[#13221b] to-[#111512] p-4 space-y-3.5 shadow-[0_14px_34px_rgba(3,8,5,0.55)]">
      {/* Top Row: Progress, Strictness & Streak */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#34a87a]/22 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-[#1c694b] px-2.5 py-1 text-[11px] font-bold text-[#f6efe2]">
            <Mic className="h-3.5 w-3.5" /> AI 逐音跟奏模式 (Wait Mode)
          </span>
          <span className="font-mono-num text-xs text-[#9be4c5]">
            进度 {Math.min(currentStepIdx, steps.length)} / {steps.length} 音 ({pctDone}%)
          </span>
          {streak > 1 && (
            <span className="inline-flex items-center gap-1 rounded-sm bg-[#2b2013] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#f2d699]">
              <Flame className="h-3 w-3 text-[#e2b659]" /> {streak} 连击
            </span>
          )}
        </div>

        {/* Strictness Selector */}
        <div className="inline-flex items-center rounded-sm border border-[#34a87a]/35 bg-[#0e1713] p-0.5 text-[11px]">
          {(['beginner', 'conservatory', 'virtuoso'] as FollowAlongStrictness[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeStrictness(mode)}
              className={`cursor-pointer rounded-sm px-2 py-1 font-semibold transition ${
                strictness === mode ? 'bg-[#34a87a] text-[#0c1712]' : 'text-[#a9cab9] hover:text-[#f6efe2]'
              }`}
            >
              {STRICTNESS_CENTS_LIMIT[mode].label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Waiting Target Card OR Completed Session Report */}
      {!report && step ? (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
            {/* Target Step Guidance */}
            <div className="rounded-lg border border-[#d4a853]/35 bg-[#15110d] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#a99b88]">
                <span>第 {step.measure} 小节 · 等待演奏目标音</span>
                <span className="font-mono-num text-[#d4a853]">
                  {midiToFreq(step.targetMidi).toFixed(1)} Hz
                </span>
              </div>
              <div className="font-display text-base font-bold text-[#f6efe2]">
                {step.actionHint}
              </div>
              <div className="text-[11px] text-[#9be4c5]">
                提示：用真实乐器对着麦克风弹/拉响该音，或直接点击上方 2.5D 舞台对应琴键/琴弦即可推进！
              </div>
            </div>

            {/* Live YIN Intonation & Hold Lock Meter */}
            <div className="rounded-lg border border-[#34a87a]/35 bg-[#0f1a15] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#9be4c5]">
                  实时监听：{liveDetectedMidi !== null ? midiToNoteName(liveDetectedMidi) : '等待发声...'}
                </span>
                <span
                  className={`font-mono-num font-bold ${
                    liveCents === null
                      ? 'text-[#7f9d8e]'
                      : Math.abs(liveCents) <= STRICTNESS_CENTS_LIMIT[strictness].cents
                        ? 'text-[#5ce0a8]'
                        : 'text-[#f2a65a]'
                  }`}
                >
                  {liveCents !== null ? `${liveCents >= 0 ? `+${liveCents}` : liveCents}¢` : '--¢'}
                  {lastTimingMs !== null ? ` · 节奏 ${lastTimingMs >= 0 ? `+${lastTimingMs}` : lastTimingMs}ms` : ''}
                </span>
              </div>

              {/* Lock Hold Bar (fills to 100% over 120ms steady match) */}
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#1e2f27]">
                <div
                  className="h-full bg-gradient-to-r from-[#2e9c70] via-[#5ce0a8] to-[#f4d794] transition-[width] duration-75"
                  style={{ width: `${liveLockPct}%` }}
                />
              </div>
              <div className="truncate text-[11px] text-[#c7e6d6]">{liveStatusText}</div>
            </div>
          </div>

          {/* Wait Mode Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleMic}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-4 py-2 text-xs font-bold shadow transition ${
                  micActive
                    ? 'bg-[#a62632] text-[#fff8ee] hover:bg-[#be303d]'
                    : 'bg-[#34a87a] text-[#0c1712] hover:bg-[#49c090]'
                }`}
              >
                {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {micActive ? '关闭麦克风监听' : '开启麦克风实时跟奏'}
              </button>
              <button
                type="button"
                onClick={onPlayTargetCue}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/45 bg-[#1e1711] px-3 py-2 text-xs font-semibold text-[#e4c686] hover:border-[#d4a853]"
              >
                <Volume2 className="h-3.5 w-3.5" /> 听标准音高
              </button>
              <button
                type="button"
                onClick={onSkipStep}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/25 bg-[#14100d] px-3 py-2 text-xs text-[#cbbda9] hover:border-[#d4a853]"
              >
                <SkipForward className="h-3.5 w-3.5" /> 跳过本音
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSimulating}
                onClick={onRunSimulation}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/55 bg-[#241b13] px-3.5 py-2 text-xs font-bold text-[#f2d699] hover:border-[#d4a853] disabled:opacity-50"
              >
                <Wand2 className="h-3.5 w-3.5" />
                {isSimulating ? 'AI 仿真跟奏评测中...' : '一键仿真跟奏演示'}
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/35 bg-[#111c16] px-2.5 py-2 text-xs text-[#b5d6c5] hover:border-[#5ce0a8]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 重来
              </button>
            </div>
          </div>
        </div>
      ) : report ? (
        /* Completed Practice Session Urtext Report */
        <div className="urtext-sheet rounded-lg border-2 border-[#b99b6b] p-4 space-y-3 text-[#1d1713]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c9b898] pb-2.5">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#8f2026]" />
              <div>
                <div className="font-display text-sm font-bold">{report.gradeLabel}</div>
                <div className="text-[11px] text-[#5a4938]">
                  已自动存档至「学情档案与错题本」 · 下方五线谱已生成红铅笔逐音批注
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-sm bg-[#8f2026] px-3 py-1 font-mono-num text-sm font-black text-[#fff8ee]">
                总分 {report.overallScore}
              </span>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm bg-[#1c694b] px-3 py-1.5 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 再跟奏一遍
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
            <div className="rounded-md border border-[#d6c6aa] bg-[#faf3e5] p-2.5">
              <div className="text-[#6d5943]">音准精度分</div>
              <div className="font-mono-num mt-0.5 text-base font-black text-[#1c694b]">
                {report.pitchScore} 分 (±{report.avgAbsCents}¢)
              </div>
            </div>
            <div className="rounded-md border border-[#d6c6aa] bg-[#faf3e5] p-2.5">
              <div className="text-[#6d5943]">节拍稳态分</div>
              <div className="font-mono-num mt-0.5 text-base font-black text-[#8f5a12]">
                {report.rhythmScore} 分 (±{report.avgAbsTimingMs}ms)
              </div>
            </div>
            <div className="rounded-md border border-[#d6c6aa] bg-[#faf3e5] p-2.5">
              <div className="text-[#6d5943]">一次命中率</div>
              <div className="font-mono-num mt-0.5 text-base font-black text-[#1d1713]">
                {report.firstTryRatePct}%
              </div>
            </div>
            <div className="rounded-md border border-[#d6c6aa] bg-[#faf3e5] p-2.5">
              <div className="text-[#6d5943]">最高连击 / 难点</div>
              <div className="font-mono-num mt-0.5 text-sm font-bold text-[#8f2026]">
                {report.maxStreak} 连击{report.weakestMeasure ? ` · 第${report.weakestMeasure}小节` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#352920]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1c694b]" />
            <span>{report.feedback}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
};
