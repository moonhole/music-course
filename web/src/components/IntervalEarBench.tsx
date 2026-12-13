import React, { useCallback, useState } from 'react';
import { CheckCircle2, RotateCcw, Volume2 } from 'lucide-react';
import { pianoSynth } from '../engine/audioSynth';
import {
  evaluateIntervalQuiz,
  INTERVAL_META,
  type IntervalQuizReport,
  type IntervalTrialSpec,
  type Unit2IntervalKind,
} from '../engine/unit2Drills';

interface IntervalEarBenchProps {
  title: string;
  subtitle: string;
  choices: Unit2IntervalKind[];
  trials: IntervalTrialSpec[];
  passThresholdPct?: number;
  onComplete: (report: IntervalQuizReport) => void;
}

/**
 * Conservatory Harmonic & Melodic Interval Ear-Training Bench (M2 / M3 / P5)
 * powered by genuine Yamaha C5 Salamander Grand Piano & Concert Solo Violin multi-samples!
 */
export const IntervalEarBench: React.FC<IntervalEarBenchProps> = ({
  title,
  subtitle,
  choices,
  trials,
  passThresholdPct = 75,
  onComplete,
}) => {
  const [idx, setIdx] = useState(0);
  const [playMode, setPlayMode] = useState<'harmonic' | 'melodic'>('harmonic');
  const [answers, setAnswers] = useState<Array<{ expected: Unit2IntervalKind; selected: Unit2IntervalKind }>>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [report, setReport] = useState<IntervalQuizReport | null>(null);

  const currentTrial = trials[idx];

  const playTrial = useCallback(
    (trial: IntervalTrialSpec, mode: 'harmonic' | 'melodic' = playMode) => {
      pianoSynth.stopAll();
      if (trial.timbre === 'violin') {
        if (mode === 'harmonic') {
          pianoSynth.playViolinNote(trial.rootMidi, 1.35, 0.04, 0.72, 'legato');
          pianoSynth.playViolinNote(trial.topMidi, 1.35, 0.06, 0.72, 'legato');
        } else {
          pianoSynth.playViolinNote(trial.rootMidi, 0.72, 0.04, 0.74, 'detache');
          pianoSynth.playViolinNote(trial.topMidi, 0.85, 0.78, 0.74, 'detache');
        }
      } else if (mode === 'harmonic') {
        pianoSynth.playNote(trial.rootMidi, 1.45, 0.04, 0.72, 'piano');
        pianoSynth.playNote(trial.topMidi, 1.45, 0.06, 0.72, 'piano');
      } else {
        pianoSynth.playNote(trial.rootMidi, 0.75, 0.04, 0.75, 'piano');
        pianoSynth.playNote(trial.topMidi, 0.9, 0.72, 0.75, 'piano');
      }
    },
    [playMode],
  );

  const handleSelect = (choice: Unit2IntervalKind) => {
    if (!currentTrial || report) return;
    const isCorrect = choice === currentTrial.kind;
    const expectedMeta = INTERVAL_META[currentTrial.kind];
    const nextAnswers = [...answers, { expected: currentTrial.kind, selected: choice }];
    setAnswers(nextAnswers);

    setFeedback({
      ok: isCorrect,
      text: isCorrect
        ? `✓ 第 ${idx + 1} 题答对！${expectedMeta.name}（${expectedMeta.ratio} · ${expectedMeta.colorDesc}）`
        : `第 ${idx + 1} 题实为 ${expectedMeta.name}（${expectedMeta.ratio}），感受它「${expectedMeta.colorDesc}」的声学质感。`,
    });

    if (idx + 1 < trials.length) {
      const nextTrial = trials[idx + 1];
      setIdx(idx + 1);
      window.setTimeout(() => playTrial(nextTrial), 520);
    } else {
      const finalReport = evaluateIntervalQuiz(nextAnswers, passThresholdPct);
      setReport(finalReport);
      onComplete(finalReport);
    }
  };

  const handleRestart = () => {
    setIdx(0);
    setAnswers([]);
    setFeedback(null);
    setReport(null);
    if (trials[0]) playTrial(trials[0]);
  };

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4 shadow-[0_18px_46px_rgba(4,2,1,0.65)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <div className="inline-flex rounded-sm border border-[#d4a853]/30 bg-[#1a130e] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setPlayMode('harmonic')}
              className={`cursor-pointer rounded-sm px-2 py-0.5 font-semibold ${
                playMode === 'harmonic' ? 'bg-[#d4a853] text-[#17110c]' : 'text-[#cfc2b0]'
              }`}
            >
              和声双音
            </button>
            <button
              type="button"
              onClick={() => setPlayMode('melodic')}
              className={`cursor-pointer rounded-sm px-2 py-0.5 font-semibold ${
                playMode === 'melodic' ? 'bg-[#d4a853] text-[#17110c]' : 'text-[#cfc2b0]'
              }`}
            >
              旋律先后
            </button>
          </div>
          <span className="rounded-sm border border-[#d4a853]/35 bg-[#1e1610] px-2.5 py-1 font-mono-num text-[#e4c686]">
            第 {Math.min(answers.length + (report ? 0 : 1), trials.length)} / {trials.length} 题
          </span>
        </div>
      </div>

      {/* Progress dots */}
      <div className="flex items-center gap-1.5">
        {trials.map((t, i) => {
          const ans = answers[i];
          return (
            <div
              key={t.id}
              className={`h-2 flex-1 rounded-full ${
                ans
                  ? ans.expected === ans.selected
                    ? 'bg-[#34a87a]'
                    : 'bg-[#c43140]'
                  : i === idx && !report
                    ? 'bg-[#d4a853]'
                    : 'bg-[#2a2018]'
              }`}
            />
          );
        })}
      </div>

      {!report && currentTrial ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d4a853]/25 bg-[#1a140f] px-4 py-3">
            <div className="text-xs text-[#dfd4c3]">
              当前音源：
              <strong className="ml-1 text-[#e4c686]">
                {currentTrial.timbre === 'violin' ? '独奏小提琴真声（双弦共鸣）' : 'Yamaha C5 三角钢琴真声'}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => playTrial(currentTrial)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
            >
              <Volume2 className="h-3.5 w-3.5" />
              播放第 {idx + 1} 组音程
            </button>
          </div>

          <div className={`grid gap-2.5 ${choices.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {choices.map((k) => {
              const meta = INTERVAL_META[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleSelect(k)}
                  className="cursor-pointer rounded-lg border border-[#d4a853]/40 bg-[#1b1510] p-3.5 text-left transition hover:border-[#d4a853] hover:bg-[#2a1f16]"
                >
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="font-display text-sm font-bold text-[#f6efe2]">{meta.name}</span>
                    <span className="font-mono-num text-[11px] font-bold text-[#d4a853]">{meta.ratio}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#b5a795]">{meta.colorDesc}</div>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`rounded-md border px-3 py-2 text-xs ${
                feedback.ok
                  ? 'border-[#34a87a]/55 bg-[#12261d] text-[#bdf0d8]'
                  : 'border-[#c43140]/55 bg-[#2a1316] text-[#f8c1c7]'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      ) : report ? (
        <div className="space-y-2.5 rounded-lg border border-[#d4a853]/35 bg-[#19130e] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#f6efe2]">
              <CheckCircle2 className={`h-4 w-4 ${report.passed ? 'text-[#5ce0a8]' : 'text-[#d4a853]'}`} />
              <span>音程盲听结果：{report.correct} / {report.total}（{report.accuracyPct}%）</span>
            </div>
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/40 bg-[#231a13] px-2.5 py-1 text-[11px] text-[#f5eee2] hover:border-[#d4a853]"
            >
              <RotateCcw className="h-3 w-3" /> 再听一轮
            </button>
          </div>
          <p className="text-xs leading-relaxed text-[#dfd4c3]">{report.feedback}</p>
        </div>
      ) : null}
    </div>
  );
};
