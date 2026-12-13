import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Mic, Play, Square, Volume2, Wand2 } from 'lucide-react';
import { StaffNotation, type StaffNoteItem } from './StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import { centsBetweenFreqAndMidi, midiToFreq, midiToNoteName } from '../engine/musicTheory';
import { detectPitchYIN } from '../engine/pitchDetector';
import {
  evaluateSightSingingPhrase,
  type SightNoteObservation,
  type SightPhraseNote,
  type SightPhraseReport,
} from '../engine/unit2Drills';

interface SightSingingPhraseBenchProps {
  title: string;
  subtitle: string;
  phrase: SightPhraseNote[];
  timeSignature?: [number, number];
  bpm?: number;
  onReport: (report: SightPhraseReport) => void;
}

/**
 * Conservatory Unaccompanied 4-Bar Sight-Singing Bench:
 * 1. Gives ONLY Standard Central c1 (261.6 Hz) + 2-beat woodblock count-in (NO piano accompaniment!)
 * 2. Tracks real-time YIN vocal pitch per beat (or realistic mic-free simulation for quick QA)
 * 3. Renders an authentic Henle-Urtext Red-Pencil Marked Staff upon completion!
 */
export const SightSingingPhraseBench: React.FC<SightSingingPhraseBenchProps> = ({
  title,
  subtitle,
  phrase,
  timeSignature = [2, 4],
  bpm = 72,
  onReport,
}) => {
  const [phase, setPhase] = useState<'idle' | 'countin' | 'singing' | 'done'>('idle');
  const [activeNoteIdx, setActiveNoteIdx] = useState<number | null>(null);
  const [liveCents, setLiveCents] = useState<number | null>(null);
  const [report, setReport] = useState<SightPhraseReport | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>(
    '点击「听基准音 c1」先默唱一遍，再点「无伴奏正式演唱」或体验无麦示范。',
  );

  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  const stopAll = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
  }, []);

  useEffect(() => stopAll, [stopAll]);

  const noteWindows = useMemo(() => {
    let cursor = 0;
    return phrase.map((n) => {
      const startBeat = cursor;
      cursor += n.beats;
      return { ...n, startBeat, endBeat: cursor };
    });
  }, [phrase]);
  const totalBeats = noteWindows.length > 0 ? noteWindows[noteWindows.length - 1].endBeat : 8;

  const handlePlayReferenceC = () => {
    pianoSynth.stopAll();
    pianoSynth.playNote(60, 1.35, 0, 0.78, 'piano');
    setStatusMsg('基准音 c1 (Do · 261.6 Hz) 已响起！闭嘴在心里默唱整条 4 小节，再开始无伴奏演唱。');
  };

  const handleStartLiveMicSing = async () => {
    stopAll();
    setReport(null);
    setLiveCents(null);
    setPhase('countin');

    const beatSec = 60 / bpm;
    const countBeats = timeSignature[0];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const audioCtx = new AudioContext();
      ctxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);

      // Give Reference C1, then 2-beat woodblock count-in (NO accompaniment during singing!)
      pianoSynth.playNote(60, 0.9, 0.02, 0.76, 'piano');
      setStatusMsg('先听基准音 c1 → 准备 2 拍木鱼预备拍（正式演唱全程无伴奏！）...');
      const countStartSec = 1.05;
      for (let c = 0; c < countBeats; c += 1) {
        pianoSynth.playNote(c === 0 ? 76 : 64, 0.08, countStartSec + c * beatSec, c === 0 ? 0.85 : 0.55, 'woodblock');
      }

      const singStartAtMs = performance.now() + (countStartSec + countBeats * beatSec) * 1000;
      const perNoteSamples: Array<Array<{ elapsedMs: number; cents: number }>> = phrase.map(() => []);

      const startTimer = window.setTimeout(() => {
        setPhase('singing');
        setStatusMsg('正在无伴奏录音评测中！盯住红光标平稳划拍唱完 4 小节...');

        const loop = (now: number) => {
          const elapsedBeats = (now - singStartAtMs) / (beatSec * 1000);
          if (elapsedBeats >= totalBeats) {
            stopAll();
            setActiveNoteIdx(null);
            setPhase('done');
            const observations: SightNoteObservation[] = phrase.map((n, idx) => {
              const samples = perNoteSamples[idx];
              if (samples.length < 3) {
                return { targetMidi: n.midi, measuredCentsError: -38, hasGlide: false };
              }
              const early = samples.filter((s) => s.elapsedMs <= 140);
              const steady = samples.filter((s) => s.elapsedMs > 140);
              const useSteady = steady.length >= 2 ? steady : samples;
              const avgSteady = useSteady.reduce((s, x) => s + x.cents, 0) / useSteady.length;
              const avgEarly = early.length > 0 ? early.reduce((s, x) => s + x.cents, 0) / early.length : avgSteady;
              const hasGlide = early.length >= 2 && avgEarly < -32 && avgSteady - avgEarly > 22;
              return {
                targetMidi: n.midi,
                measuredCentsError: Math.round(avgSteady),
                hasGlide,
              };
            });
            const graded = evaluateSightSingingPhrase(observations);
            setReport(graded);
            setStatusMsg(graded.redPencilSummary);
            onReport(graded);
            return;
          }

          const nIdx = noteWindows.findIndex((w) => elapsedBeats >= w.startBeat && elapsedBeats < w.endBeat);
          if (nIdx >= 0) {
            setActiveNoteIdx(nIdx);
            analyser.getFloatTimeDomainData(buf);
            const det = detectPitchYIN(buf, audioCtx.sampleRate, { threshold: 0.16, rmsMin: 0.015 });
            if (det && det.confidence >= 0.72) {
              const cents = centsBetweenFreqAndMidi(det.frequency, noteWindows[nIdx].midi);
              if (Math.abs(cents) < 180) {
                setLiveCents(Math.round(cents));
                const noteElapsedMs = (elapsedBeats - noteWindows[nIdx].startBeat) * beatSec * 1000;
                perNoteSamples[nIdx].push({ elapsedMs: noteElapsedMs, cents });
              }
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      }, (countStartSec + countBeats * beatSec) * 1000);
      timersRef.current.push(startTimer);
    } catch {
      setPhase('idle');
      setStatusMsg('未开启麦克风权限——你可以直接点击「无麦演练：精准无伴奏唱完」体验红铅笔逐音批改！');
    }
  };

  const handleSimulateSing = (mode: 'clean' | 'mistake') => {
    stopAll();
    setReport(null);
    setPhase('singing');
    setStatusMsg(
      mode === 'clean'
        ? '无麦演练：听基准音 c1 后，模拟附小优秀生无伴奏逐音演唱...'
        : '无麦演练：模拟第 3 小节上行时偏低与轻微滑音，查看红铅笔如何定位纠错...',
    );

    const stepMs = 360;
    phrase.forEach((n, idx) => {
      const t = window.setTimeout(() => {
        setActiveNoteIdx(idx);
        const simErr =
          mode === 'clean'
            ? [4, -6, 8, -5, 11, -7, 6, -3][idx % 8]
            : idx === 4
              ? -42
              : idx === 5
                ? -35
                : [5, -8, 10, -4, 6, -5, 9, -2][idx % 8];
        setLiveCents(simErr);
        const hz = midiToFreq(n.midi) * Math.pow(2, simErr / 1200);
        pianoSynth.playFrequency(hz, 0.34, 0, 'bowed', 0.62);
      }, idx * stepMs);
      timersRef.current.push(t);
    });

    const endT = window.setTimeout(() => {
      setActiveNoteIdx(null);
      setPhase('done');
      const observations: SightNoteObservation[] = phrase.map((n, idx) => ({
        targetMidi: n.midi,
        measuredCentsError:
          mode === 'clean'
            ? [4, -6, 8, -5, 11, -7, 6, -3][idx % 8]
            : idx === 4
              ? -42
              : idx === 5
                ? -35
                : [5, -8, 10, -4, 6, -5, 9, -2][idx % 8],
        hasGlide: mode === 'mistake' && idx === 4,
      }));
      const graded = evaluateSightSingingPhrase(observations);
      setReport(graded);
      setStatusMsg(graded.redPencilSummary);
      onReport(graded);
    }, phrase.length * stepMs + 160);
    timersRef.current.push(endT);
  };

  const staffNotes: StaffNoteItem[] = useMemo(
    () =>
      phrase.map((n, idx) => {
        const st = report?.noteStatuses[idx];
        const label = st
          ? st === 'correct'
            ? '✓'
            : st === 'glide'
              ? '滑音'
              : st === 'flat'
                ? '偏低'
                : '偏高'
          : undefined;
        return {
          midi: n.midi,
          beats: n.beats,
          measure: n.measure,
          label,
          glideDetected: st === 'glide',
          status:
            st === 'correct'
              ? ('accurate' as const)
              : st === 'glide' || st === 'flat' || st === 'sharp'
                ? ('error' as const)
                : undefined,
        };
      }),
    [phrase, report],
  );

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4 shadow-[0_18px_46px_rgba(4,2,1,0.65)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {liveCents !== null && (
            <span
              className={`rounded-sm px-2.5 py-1 font-mono-num font-bold ${
                Math.abs(liveCents) <= 28
                  ? 'bg-[#153126] text-[#9be4c5]'
                  : 'bg-[#361419] text-[#f8b4bc]'
              }`}
            >
              实时音分：{liveCents >= 0 ? `+${liveCents}` : liveCents}¢
            </span>
          )}
          <span className="rounded-sm border border-[#d4a853]/35 bg-[#1e1610] px-2.5 py-1 font-mono-num text-[#e4c686]">
            {timeSignature[0]}/{timeSignature[1]} 拍 · 无伴奏视唱
          </span>
        </div>
      </div>

      {/* Henle-Urtext Red-Pencil Sight-Singing Sheet */}
      <StaffNotation
        notes={staffNotes}
        timeSignature={timeSignature}
        activeIndex={activeNoteIdx}
        showSolfege={false}
        height={172}
        editionTitle={report ? '宣纸红铅笔逐音批改谱（点击任意音符复听标准音）' : '无伴奏新谱视唱（严禁标简谱）'}
        tempoText={`♩ = ${bpm} · 仅给基准音 c1`}
        onNoteClick={(note) => {
          pianoSynth.playNote(note.midi, 0.85, 0, 0.78, 'piano');
          setStatusMsg(`复听标准音高：${midiToNoteName(note.midi)}（${midiToFreq(note.midi).toFixed(1)} Hz）`);
        }}
      />

      {/* Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePlayReferenceC}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/50 bg-[#221912] px-3.5 py-2 text-xs font-semibold text-[#f5eee2] hover:border-[#d4a853]"
          >
            <Volume2 className="h-3.5 w-3.5 text-[#d4a853]" />
            听基准音 c1
          </button>

          {phase === 'singing' || phase === 'countin' ? (
            <button
              type="button"
              onClick={() => {
                stopAll();
                setPhase('idle');
                setActiveNoteIdx(null);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#a62632] px-4 py-2 text-xs font-bold text-[#fff8ee]"
            >
              <Square className="h-3.5 w-3.5 fill-current" /> 停止演唱
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleStartLiveMicSing()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] shadow hover:bg-[#e5be70]"
            >
              <Mic className="h-3.5 w-3.5" />
              开启麦克风无伴奏演唱
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSimulateSing('clean')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/55 bg-[#132920] px-3 py-2 text-[11px] font-semibold text-[#b2edd4] hover:border-[#5ce0a8]"
          >
            <Wand2 className="h-3.5 w-3.5" /> 无麦演练：精准唱完
          </button>
          <button
            type="button"
            onClick={() => handleSimulateSing('mistake')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#c43140]/50 bg-[#281317] px-3 py-2 text-[11px] font-semibold text-[#f7bcc3] hover:border-[#e05262]"
          >
            <Play className="h-3 w-3" /> 演练红笔批改（偏低示例）
          </button>
        </div>
      </div>

      {/* Red-Pencil Diagnostic Box */}
      <div
        className={`flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs leading-relaxed ${
          report?.passed
            ? 'border-[#34a87a]/55 bg-[#12261d] text-[#c3f2dc]'
            : report
              ? 'border-[#c43140]/55 bg-[#2a1316] text-[#f8c1c7]'
              : 'border-[#d4a853]/25 bg-[#19130e] text-[#dfd4c3]'
        }`}
      >
        {report?.passed && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5ce0a8]" />}
        <span>{statusMsg}</span>
      </div>
    </div>
  );
};
