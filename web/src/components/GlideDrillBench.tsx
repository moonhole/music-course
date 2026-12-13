import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mic, ShieldAlert, Volume2, Wand2 } from 'lucide-react';
import { pianoSynth } from '../engine/audioSynth';
import { midiToFreq } from '../engine/musicTheory';
import { detectPitchYIN } from '../engine/pitchDetector';
import {
  evaluateSingleNoteGlide,
  type SingleNoteGlideResult,
  type TimedPitchPoint,
} from '../engine/unit1Drills';

export interface GlideTargetSpec {
  id: string;
  midi: number;
  label: string;
}

export const EP05_GLIDE_TARGETS: GlideTargetSpec[] = [
  { id: 'c1', midi: 60, label: 'c1 (Do)' },
  { id: 'd1', midi: 62, label: 'd1 (Re)' },
  { id: 'e1', midi: 64, label: 'e1 (Mi)' },
  { id: 'g1', midi: 67, label: 'g1 (Sol)' },
];

export interface GlideAttemptRecord {
  target: GlideTargetSpec;
  result: SingleNoteGlideResult;
  contour: TimedPitchPoint[];
}

interface GlideDrillBenchProps {
  targets?: GlideTargetSpec[];
  onProgress?: (records: Record<string, GlideAttemptRecord>) => void;
}

/**
 * 120ms Attack-Glide Radar & Single-Note Zero-Glide Vocal Bench (Lesson 05 & Lesson 06 Exam).
 * Visualizes the critical 0..120ms conservatory onset window in crimson and the ±28¢
 * steady accuracy corridor in viridian, supporting both real YIN microphone tracking
 * and realistic clean/scoop contour simulations.
 */
export const GlideDrillBench: React.FC<GlideDrillBenchProps> = ({
  targets = EP05_GLIDE_TARGETS,
  onProgress,
}) => {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [countdownText, setCountdownText] = useState<string | null>(null);
  const [liveContour, setLiveContour] = useState<TimedPitchPoint[]>([]);
  const [records, setRecords] = useState<Record<string, GlideAttemptRecord>>({});

  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const target = targets[activeIdx] ?? targets[0];
  const currentRecord = records[target.id] ?? null;

  const stopMic = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close();
      micCtxRef.current = null;
    }
    setIsRecording(false);
    setCountdownText(null);
  }, []);

  useEffect(() => stopMic, [stopMic]);

  const commitAttempt = useCallback(
    (tSpec: GlideTargetSpec, contour: TimedPitchPoint[]) => {
      const result = evaluateSingleNoteGlide(contour);
      setLiveContour(contour);
      setRecords((prev) => {
        const next = { ...prev, [tSpec.id]: { target: tSpec, result, contour } };
        onProgress?.(next);
        return next;
      });
    },
    [onProgress],
  );

  const handleMicCapture = async () => {
    stopMic();
    setLiveContour([]);
    pianoSynth.playNote(target.midi, 0.95, 0, 0.78, 'piano');
    setCountdownText('先闭嘴心里默唱 1 秒...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
      });
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      micStreamRef.current = stream;
      micCtxRef.current = ctx;

      timerRef.current = window.setTimeout(() => {
        setCountdownText('干脆发声！正在监测前 120ms 起音...');
        setIsRecording(true);
        const buf = new Float32Array(analyser.fftSize);
        const targetHz = midiToFreq(target.midi);
        const pts: TimedPitchPoint[] = [];
        let onsetTs: number | null = null;
        const listenStart = performance.now();

        const loop = (now: number) => {
          analyser.getFloatTimeDomainData(buf);
          const det = detectPitchYIN(buf, ctx.sampleRate, { threshold: 0.16, rmsMin: 0.015 });
          if (det && det.confidence >= 0.7 && det.frequency > 110 && det.frequency < 1100) {
            if (onsetTs === null) onsetTs = now;
            let cents = 1200 * Math.log2(det.frequency / targetHz);
            while (cents > 600) cents -= 1200;
            while (cents < -600) cents += 1200;
            const relMs = Math.round(now - onsetTs);
            pts.push({ tMs: relMs, cents: Math.max(-60, Math.min(60, Math.round(cents))) });
            setLiveContour([...pts]);
            if (relMs >= 950) {
              stopMic();
              commitAttempt(target, pts);
              return;
            }
          } else if (onsetTs === null && now - listenStart > 4500) {
            stopMic();
            commitAttempt(target, []);
            return;
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      }, 950);
    } catch {
      stopMic();
      setCountdownText('未检测到麦克风权限——请直接点右侧「无麦演练：零滑音命中 / 对比起音滑音」体验 120ms 雷达拦截！');
    }
  };

  const handleSimulate = (kind: 'clean' | 'glide') => {
    stopMic();
    pianoSynth.playNote(target.midi, 1.0, 0, 0.76, 'piano');
    const pts: TimedPitchPoint[] = [];
    for (let tMs = 0; tMs <= 900; tMs += 30) {
      if (kind === 'clean') {
        const cents = Math.round(Math.sin(tMs / 130) * 6 + 3);
        pts.push({ tMs, cents });
      } else {
        // Starts -46¢ flat during 0..120ms and scoops up toward 0¢!
        const cents =
          tMs <= 160
            ? Math.round(-48 + (tMs / 160) * 44)
            : Math.round(Math.sin(tMs / 120) * 7 - 2);
        pts.push({ tMs, cents });
      }
    }
    commitAttempt(target, pts);
  };

  const displayContour = liveContour.length > 0 ? liveContour : (currentRecord?.contour ?? []);
  const passedCount = Object.values(records).filter((r) => r.result.passed).length;

  // Build SVG polyline path for pitch contour (x: 0..900ms -> 48..540, y: +60¢..-60¢ -> 18..134)
  const pathPoints = displayContour
    .map((p) => {
      const x = 48 + (Math.min(900, p.tMs) / 900) * 492;
      const y = 76 - (Math.max(-60, Math.min(60, p.cents)) / 60) * 58;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-4 rounded-xl border border-[#d4a853]/35 bg-[#15100c]/95 p-5 shadow-[0_18px_46px_rgba(4,2,1,0.7)]">
      {/* Target Pitch Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {targets.map((t, idx) => {
            const rec = records[t.id];
            const isCur = idx === activeIdx;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  stopMic();
                  setActiveIdx(idx);
                  setLiveContour(records[t.id]?.contour ?? []);
                  pianoSynth.playNote(t.midi, 0.85, 0, 0.74, 'piano');
                }}
                className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-bold transition ${
                  isCur
                    ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                    : rec?.result.passed
                      ? 'border-[#34a87a]/60 bg-[#163126] text-[#a9ebcf]'
                      : rec
                        ? 'border-[#b0343f]/65 bg-[#331619] text-[#f4b3b8]'
                        : 'border-[#d4a853]/28 bg-[#1b1510] text-[#cfc2b0]'
                }`}
              >
                {t.label} {rec ? (rec.result.passed ? '✓' : '⚠') : ''}
              </button>
            );
          })}
        </div>

        <span className="font-mono-num text-xs font-bold text-[#e4c686]">
          零滑音通关：{passedCount} / {targets.length}
        </span>
      </div>

      {/* 120ms Attack-Glide Radar Oscilloscope */}
      <div className="rounded-lg border border-[#d4a853]/25 bg-[#0f0b08] p-3">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
          <span className="text-[#cfc2b0]">
            实时起音轮廓监测（目标：<strong className="text-[#f4d794]">{target.label}</strong>）
          </span>
          <div className="flex items-center gap-3">
            <span className="text-[#e0727a]">■ 红区：0–120ms 滑音拦截窗</span>
            <span className="text-[#6fd0a7]">■ 绿廊：±28¢ 附小音准线</span>
          </div>
        </div>
        <svg viewBox="0 0 560 152" className="h-auto w-full select-none" role="img" aria-label="120毫秒起音滑音监测曲线">
          {/* ±28¢ Green Corridor */}
          <rect x={48} y={49} width={492} height={54} fill="rgba(52, 168, 122, 0.14)" />
          {/* 0..120ms Attack Interception Zone (width = 120/900 * 492 = 65.6px) */}
          <rect x={48} y={18} width={66} height={116} fill="rgba(182, 46, 58, 0.18)" stroke="rgba(224, 114, 122, 0.5)" strokeDasharray="3 2" />
          {/* 0¢ Center Reference Line */}
          <line x1={48} y1={76} x2={540} y2={76} stroke="#d4a853" strokeOpacity={0.55} strokeDasharray="4 4" />
          {/* Y-Axis Labels */}
          <text x={42} y={24} textAnchor="end" fontSize="9.5" fill="#9e907f" className="font-mono-num">+60¢</text>
          <text x={42} y={79} textAnchor="end" fontSize="9.5" fill="#e4c686" className="font-mono-num">0¢</text>
          <text x={42} y={134} textAnchor="end" fontSize="9.5" fill="#9e907f" className="font-mono-num">-60¢</text>
          {/* X-Axis Labels */}
          <text x={48} y={146} fontSize="9" fill="#e0727a" className="font-mono-num">0ms</text>
          <text x={114} y={146} textAnchor="middle" fontSize="9" fill="#e0727a" className="font-mono-num">120ms</text>
          <text x={540} y={146} textAnchor="end" fontSize="9" fill="#9e907f" className="font-mono-num">900ms</text>

          {/* Pitch Contour Trace */}
          {pathPoints && (
            <polyline
              points={pathPoints}
              fill="none"
              stroke={currentRecord?.result.glideDetected ? '#e85a67' : '#5ce0a8'}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => pianoSynth.playNote(target.midi, 0.95, 0, 0.78, 'piano')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#221912] px-3 py-2 text-xs font-semibold text-[#e4c686]"
        >
          <Volume2 className="h-3.5 w-3.5" /> 听标准音 {target.label}
        </button>

        <button
          type="button"
          onClick={() => (isRecording ? stopMic() : void handleMicCapture())}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-4 py-2 text-xs font-bold ${
            isRecording
              ? 'bg-[#9e2a35] text-[#f8f1e5]'
              : 'bg-[#d4a853] text-[#17110c] hover:bg-[#e5be70]'
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          {isRecording ? '停止监测' : '开启麦克风测 120ms 起音'}
        </button>

        <button
          type="button"
          onClick={() => handleSimulate('clean')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#34a87a]/55 bg-[#163126]/80 px-3 py-2 text-xs font-semibold text-[#c8ebd9] hover:bg-[#1f4435]"
        >
          <Wand2 className="h-3.5 w-3.5" /> 无麦演练：零滑音命中
        </button>

        <button
          type="button"
          onClick={() => handleSimulate('glide')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#b0343f]/55 bg-[#331619]/80 px-3 py-2 text-xs font-semibold text-[#f4b3b8] hover:bg-[#471d22]"
        >
          <ShieldAlert className="h-3.5 w-3.5" /> 对比触发：起音滑音红牌
        </button>
      </div>

      {countdownText && (
        <div className="text-xs font-semibold text-[#e4c686]">{countdownText}</div>
      )}

      {currentRecord && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${
            currentRecord.result.passed
              ? 'border-[#34a87a]/60 bg-[#163126]/90 text-[#d3efe2]'
              : 'border-[#b0343f]/65 bg-[#331619]/90 text-[#f9c6cb]'
          }`}
        >
          <span className="flex items-center gap-2">
            {currentRecord.result.passed ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ce0a8]" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#f07580]" />
            )}
            {currentRecord.result.feedback}
          </span>
          {activeIdx + 1 < targets.length && currentRecord.result.passed && (
            <button
              type="button"
              onClick={() => {
                setActiveIdx(activeIdx + 1);
                setLiveContour(records[targets[activeIdx + 1].id]?.contour ?? []);
              }}
              className="cursor-pointer rounded-sm bg-[#d4a853] px-3 py-1 font-bold text-[#17110c]"
            >
              测下一个音 {targets[activeIdx + 1].label} →
            </button>
          )}
        </div>
      )}
    </div>
  );
};
