import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  Play,
  Square,
  Volume2,
  Wand2,
} from 'lucide-react';
import { BrassPitchGauge } from '../components/BrassPitchGauge';
import { RoomAtmosphereBanner } from '../components/RoomAtmosphereBanner';
import { StaffNotation, type StaffNoteItem } from '../components/StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import { midiToChinesePitchName, midiToFixedSolfege, midiToFreq } from '../engine/musicTheory';
import {
  detectPitchYIN,
  evaluateSightSingingTake,
  generateSimulatedVocalTake,
  type PitchFrame,
  type SightSingingReport,
  type TargetNoteSpec,
} from '../engine/pitchDetector';

interface SightSingingExercise {
  id: string;
  title: string;
  levelBadge: string;
  keySignature: number;
  timeSignature: [number, number];
  bpm: number;
  tempoLabel: string;
  tonicChord: number[];
  description: string;
  notes: Array<{ midi: number; beats: number; measure: number }>;
}

const EXERCISES: SightSingingExercise[] = [
  {
    id: 'g3_c_major',
    title: '三年级筑基 · C 大调主和弦骨架与切分',
    levelBadge: '附小预备 · 无升降号',
    keySignature: 0,
    timeSignature: [4, 4],
    bpm: 78,
    tempoLabel: 'Andante moderato · ♩ = 78',
    tonicChord: [60, 64, 67],
    description: '考查固定唱名级进与纯五度跳进的零滑音起音控制。',
    notes: [
      { midi: 60, beats: 1, measure: 1 },
      { midi: 64, beats: 1, measure: 1 },
      { midi: 67, beats: 2, measure: 1 },
      { midi: 69, beats: 1, measure: 2 },
      { midi: 67, beats: 1, measure: 2 },
      { midi: 65, beats: 1, measure: 2 },
      { midi: 64, beats: 1, measure: 2 },
      { midi: 62, beats: 1.5, measure: 3 },
      { midi: 64, beats: 0.5, measure: 3 },
      { midi: 67, beats: 2, measure: 3 },
      { midi: 65, beats: 1, measure: 4 },
      { midi: 62, beats: 1, measure: 4 },
      { midi: 60, beats: 2, measure: 4 },
    ],
  },
  {
    id: 'prov_g_major',
    title: '省统考标杆 · G 大调新谱视唱',
    levelBadge: '教育部省统考 · 一升号 · b-e2',
    keySignature: 1,
    timeSignature: [4, 4],
    bpm: 80,
    tempoLabel: 'Moderato cantabile · ♩ = 80',
    tonicChord: [67, 71, 74],
    description: '还原考评分离无伴奏流程，重点监测升 F 导音与大六度跳进音准。',
    notes: [
      { midi: 67, beats: 1, measure: 1 },
      { midi: 71, beats: 1, measure: 1 },
      { midi: 74, beats: 1.5, measure: 1 },
      { midi: 72, beats: 0.5, measure: 1 },
      { midi: 71, beats: 1, measure: 2 },
      { midi: 69, beats: 1, measure: 2 },
      { midi: 66, beats: 1, measure: 2 },
      { midi: 67, beats: 1, measure: 2 },
      { midi: 76, beats: 1, measure: 3 },
      { midi: 74, beats: 1, measure: 3 },
      { midi: 71, beats: 1, measure: 3 },
      { midi: 69, beats: 1, measure: 3 },
      { midi: 66, beats: 1, measure: 4 },
      { midi: 69, beats: 1, measure: 4 },
      { midi: 67, beats: 2, measure: 4 },
    ],
  },
  {
    id: 'prov_d_harm_minor',
    title: '省统考进阶 · d 和声小调',
    levelBadge: '教育部省统考 · 一降号含升 C 导音',
    keySignature: -1,
    timeSignature: [3, 4],
    bpm: 76,
    tempoLabel: 'Andante espressivo · ♩ = 76',
    tonicChord: [62, 65, 69],
    description: '检验小调降 B 到升 C 增二度特色音程与导音半音解决张力。',
    notes: [
      { midi: 62, beats: 1, measure: 1 },
      { midi: 65, beats: 1, measure: 1 },
      { midi: 69, beats: 1, measure: 1 },
      { midi: 70, beats: 1.5, measure: 2 },
      { midi: 69, beats: 0.5, measure: 2 },
      { midi: 67, beats: 1, measure: 2 },
      { midi: 65, beats: 1, measure: 3 },
      { midi: 64, beats: 1, measure: 3 },
      { midi: 61, beats: 1, measure: 3 },
      { midi: 62, beats: 3, measure: 4 },
    ],
  },
  {
    id: 'g8_pentatonic',
    title: '八年级双轨 · D 宫清乐五声性旋律',
    levelBadge: '初中双轨 · 两升号民族调式',
    keySignature: 2,
    timeSignature: [4, 4],
    bpm: 82,
    tempoLabel: 'Allegretto grazioso · ♩ = 82',
    tonicChord: [62, 66, 69],
    description: '考查中国民族五声骨干音与清乐经过偏音（清角、变宫）的自然衔接。',
    notes: [
      { midi: 62, beats: 1, measure: 1 },
      { midi: 64, beats: 1, measure: 1 },
      { midi: 66, beats: 1, measure: 1 },
      { midi: 69, beats: 1, measure: 1 },
      { midi: 71, beats: 1.5, measure: 2 },
      { midi: 69, beats: 0.5, measure: 2 },
      { midi: 67, beats: 1, measure: 2 },
      { midi: 66, beats: 1, measure: 2 },
      { midi: 64, beats: 1, measure: 3 },
      { midi: 66, beats: 1, measure: 3 },
      { midi: 69, beats: 1, measure: 3 },
      { midi: 73, beats: 1, measure: 3 },
      { midi: 74, beats: 2, measure: 4 },
      { midi: 69, beats: 1, measure: 4 },
      { midi: 62, beats: 1, measure: 4 },
    ],
  },
];

interface SightSingingLabProps {
  onReportGenerated: (report: SightSingingReport) => void;
}

export const SightSingingLab: React.FC<SightSingingLabProps> = ({ onReportGenerated }) => {
  const [exerciseId, setExerciseId] = useState<string>(EXERCISES[1].id);
  const [phase, setPhase] = useState<'idle' | 'playing_ref' | 'count_in' | 'recording' | 'done'>('idle');
  const [activeNoteIdx, setActiveNoteIdx] = useState<number | null>(null);
  const [liveFreq, setLiveFreq] = useState<number | null>(null);
  const [liveCents, setLiveCents] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [frames, setFrames] = useState<PitchFrame[]>([]);
  const [report, setReport] = useState<SightSingingReport | null>(null);

  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const framesBufRef = useRef<PitchFrame[]>([]);

  const exercise = EXERCISES.find((e) => e.id === exerciseId) ?? EXERCISES[0];

  const buildTargets = (ex: SightSingingExercise): TargetNoteSpec[] => {
    const beatSec = 60 / ex.bpm;
    let cur = 0;
    return ex.notes.map((n, index) => {
      const durationSec = n.beats * beatSec;
      const spec: TargetNoteSpec = {
        index,
        midi: n.midi,
        startSec: Number(cur.toFixed(3)),
        durationSec: Number(durationSec.toFixed(3)),
        measure: n.measure,
      };
      cur += durationSec;
      return spec;
    });
  };

  const cleanupTimersAndMic = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    pianoSynth.stopAll();
  };

  useEffect(() => {
    return () => cleanupTimersAndMic();
  }, []);

  const handleSelectExercise = (id: string) => {
    cleanupTimersAndMic();
    setExerciseId(id);
    setPhase('idle');
    setActiveNoteIdx(null);
    setLiveFreq(null);
    setLiveCents(null);
    setReport(null);
    setFrames([]);
    setMicError(null);
  };

  const handlePlayReference = () => {
    cleanupTimersAndMic();
    setPhase('playing_ref');
    setMicError(null);
    timersRef.current = pianoSynth.playMelody(
      exercise.notes,
      exercise.bpm,
      (idx) => {
        setActiveNoteIdx(idx);
        setLiveFreq(midiToFreq(exercise.notes[idx].midi));
        setLiveCents(0);
      },
      () => {
        setActiveNoteIdx(null);
        setPhase(report ? 'done' : 'idle');
      },
      true,
    );
  };

  const handleStartLiveMic = async () => {
    cleanupTimersAndMic();
    setMicError(null);
    setReport(null);
    setFrames([]);
    framesBufRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
      });
      streamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      setPhase('count_in');
      pianoSynth.playStandardA4();
      pianoSynth.playChord(exercise.tonicChord, 0.9, 0.9, 0.05);

      const tCount = window.setTimeout(() => {
        const countSec = pianoSynth.playMetronomeCountIn(exercise.timeSignature[0], exercise.bpm);

        const tRec = window.setTimeout(() => {
          setPhase('recording');
          const targets = buildTargets(exercise);
          const totalSec = targets[targets.length - 1].startSec + targets[targets.length - 1].durationSec;
          const startPerf = performance.now();
          const floatBuf = new Float32Array(analyser.fftSize);

          const loop = () => {
            const elapsedSec = (performance.now() - startPerf) / 1000;
            if (elapsedSec > totalSec + 0.15) {
              finishLiveMic(targets);
              return;
            }
            const curTarget = targets.find(
              (t) => elapsedSec >= t.startSec && elapsedSec < t.startSec + t.durationSec,
            );
            setActiveNoteIdx(curTarget ? curTarget.index : null);

            analyser.getFloatTimeDomainData(floatBuf);
            const res = detectPitchYIN(floatBuf, ctx.sampleRate, { minFreq: 110, maxFreq: 950 });
            if (res && res.confidence > 0.55) {
              setLiveFreq(res.frequency);
              if (curTarget) {
                const cDiff = Math.round(1200 * Math.log2(res.frequency / midiToFreq(curTarget.midi)));
                setLiveCents(Math.max(-50, Math.min(50, cDiff)));
              }
              framesBufRef.current.push({
                timeSec: Number(elapsedSec.toFixed(3)),
                frequency: res.frequency,
                midi: res.midi,
                confidence: res.confidence,
              });
            } else {
              setLiveFreq(null);
            }
            rafRef.current = requestAnimationFrame(loop);
          };
          rafRef.current = requestAnimationFrame(loop);
        }, countSec * 1000);
        timersRef.current.push(tRec);
      }, 2000);
      timersRef.current.push(tCount);
    } catch {
      setMicError('未获取到麦克风权限或当前设备无麦克风。你可以直接点击谱台下方的「仿真演唱样本」立刻体验完整 YIN 声学批改！');
      setPhase('idle');
    }
  };

  const finishLiveMic = (targets: TargetNoteSpec[]) => {
    const captured = [...framesBufRef.current];
    cleanupTimersAndMic();
    setActiveNoteIdx(null);
    setLiveFreq(null);
    setFrames(captured);
    const evalReport = evaluateSightSingingTake(targets, captured);
    setReport(evalReport);
    setLiveCents(evalReport.rmsCentsError);
    setPhase('done');
    onReportGenerated(evalReport);
  };

  const handleRunSimulation = (scenario: 'accurate' | 'glide_habit' | 'leap_flat') => {
    cleanupTimersAndMic();
    setMicError(null);
    const targets = buildTargets(exercise);
    const simulatedFrames = generateSimulatedVocalTake(targets, scenario);
    const evalReport = evaluateSightSingingTake(targets, simulatedFrames);

    pianoSynth.playStandardA4();
    setFrames(simulatedFrames);
    setReport(evalReport);
    setLiveFreq(440);
    setLiveCents(scenario === 'leap_flat' ? -evalReport.rmsCentsError : -evalReport.rmsCentsError);
    setPhase('done');
    onReportGenerated(evalReport);
  };

  const targets = buildTargets(exercise);
  const totalSec = targets[targets.length - 1].startSec + targets[targets.length - 1].durationSec;
  const minMidi = Math.min(...targets.map((t) => t.midi)) - 2;
  const maxMidi = Math.max(...targets.map((t) => t.midi)) + 2;

  const staffNotes: StaffNoteItem[] = exercise.notes.map((n, idx) => {
    const ev = report?.noteEvaluations[idx];
    return {
      midi: n.midi,
      beats: n.beats,
      measure: n.measure,
      status: ev?.status,
      centsError: ev?.steadyCentsError,
      glideDetected: ev?.glideDetected,
    };
  });

  return (
    <div className="space-y-6">
      {/* Real Luthier Workshop Atmosphere Header */}
      <RoomAtmosphereBanner
        imageSrc="/assets/layers/s2-scene-3840.webp"
        latinSubtitle="Atelier II · Unaccompanied Solfège & YIN Acoustics"
        title="无伴奏视唱与声学批改谱台"
        description="还原音乐学院附中与省统考考评分离流程：敲响 a1 (440Hz) 音叉定调，预备拍后静音无伴奏演唱。红铅笔批注将直接落在宣纸谱面上。"
        rightSlot={
          <>
            <button
              type="button"
              onClick={() => {
                pianoSynth.playStandardA4();
                setLiveFreq(440);
                setLiveCents(0);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/55 bg-[#1a1410]/88 px-3.5 py-2 text-xs font-semibold tracking-wider text-[#f5eee2] transition hover:border-[#e4c686] hover:bg-[#261d17]"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#d4a853]" />
              敲响音叉 a1 (440Hz)
            </button>
            <button
              type="button"
              onClick={() => pianoSynth.playChord(exercise.tonicChord, 1.15, 0, 0.06)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/40 bg-[#1a1410]/80 px-3.5 py-2 text-xs font-semibold tracking-wider text-[#e5dac9] transition hover:border-[#d4a853]"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#c8a96e]" />
              听主和弦定调
            </button>
          </>
        }
      />

      {/* Repertoire Sheet Tabs */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {EXERCISES.map((ex) => {
          const active = ex.id === exercise.id;
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => handleSelectExercise(ex.id)}
              className={`cursor-pointer rounded-lg border px-4 py-3 text-left transition ${
                active
                  ? 'border-[#d4a853] bg-[#241b14] shadow-md shadow-black/40'
                  : 'border-[#d4a853]/18 bg-[#17120e] hover:border-[#d4a853]/45'
              }`}
            >
              <div className="text-[11px] font-medium tracking-wide text-[#d4a853]">{ex.levelBadge}</div>
              <div className="font-display mt-1 text-sm font-bold text-[#f5eee2]">{ex.title}</div>
            </button>
          );
        })}
      </div>

      {/* Physical Walnut Music Desk + Urtext Parchment Score + Analog Brass Pitch Gauge */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#d4a853]/25 bg-gradient-to-b from-[#1d1611] to-[#140f0c] p-5 lg:col-span-9 space-y-4 shadow-[0_18px_42px_rgba(5,3,1,0.55)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-display text-base font-bold text-[#f5eee2]">{exercise.title}</div>
              <div className="text-xs text-[#b8aa97]">
                {exercise.description} · 点击谱面任意音符可单音校对基准音高
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {phase === 'recording' || phase === 'count_in' || phase === 'playing_ref' ? (
                <button
                  type="button"
                  onClick={() => {
                    cleanupTimersAndMic();
                    setPhase('idle');
                    setActiveNoteIdx(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#9e2a35] px-4 py-2 text-xs font-bold tracking-wider text-[#f8f1e5] hover:bg-[#b5333f]"
                >
                  <Square className="h-3.5 w-3.5" />
                  停止当前流程
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handlePlayReference}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#1b1410] px-3.5 py-2 text-xs font-semibold tracking-wider text-[#f5eee2] hover:border-[#d4a853]"
                  >
                    <Play className="h-3.5 w-3.5 text-[#d4a853]" />
                    钢琴示范
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleStartLiveMic()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold tracking-wider text-[#17110c] shadow hover:bg-[#e5be70]"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    开启麦克风无伴奏实测
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Real Henle-Urtext Cream Manuscript Sheet */}
          <StaffNotation
            notes={staffNotes}
            keySignature={exercise.keySignature}
            timeSignature={exercise.timeSignature}
            activeIndex={activeNoteIdx}
            showSolfege={true}
            editionTitle={exercise.title}
            tempoText={exercise.tempoLabel}
            onNoteClick={(note) => {
              pianoSynth.playNote(note.midi, 0.72);
              setLiveFreq(midiToFreq(note.midi));
              setLiveCents(0);
            }}
          />

          {/* Quick Vocal Simulation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d4a853]/18 bg-[#120e0b]/90 px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-[#cfc2b0]">
              <Wand2 className="h-4 w-4 text-[#d4a853]" />
              <span>无麦克风即时体验：注入三类典型考生声学样本，观察谱面红铅笔批注</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleRunSimulation('accurate')}
                className="cursor-pointer rounded-sm border border-[#2c7a5b]/60 bg-[#193b2d]/60 px-3 py-1.5 text-xs font-medium text-[#c8ebd9] hover:bg-[#22523e]"
              >
                附中级精准演唱
              </button>
              <button
                type="button"
                onClick={() => handleRunSimulation('glide_habit')}
                className="cursor-pointer rounded-sm border border-[#d4a853]/50 bg-[#3a2a14]/65 px-3 py-1.5 text-xs font-medium text-[#f2d89f] hover:bg-[#4d381b]"
              >
                典型起音滑音样本
              </button>
              <button
                type="button"
                onClick={() => handleRunSimulation('leap_flat')}
                className="cursor-pointer rounded-sm border border-[#a6343f]/60 bg-[#3d171c]/65 px-3 py-1.5 text-xs font-medium text-[#f3c2c7] hover:bg-[#522027]"
              >
                大跳音程偏低样本
              </button>
            </div>
          </div>

          {(phase === 'count_in' || phase === 'recording') && (
            <div className="flex items-center gap-3 rounded-lg border border-[#d4a853]/45 bg-[#261d14] px-4 py-3 text-xs text-[#f2d89f]">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#d4a853]" />
              <span>
                {phase === 'count_in'
                  ? '正在播报标准音 a1、主和弦与预备拍，准备无伴奏起唱...'
                  : '实时无伴奏收音评测中，请专注内心听觉与稳定划拍。'}
              </span>
            </div>
          )}

          {micError && (
            <div className="flex items-center gap-2 rounded-lg border border-[#a6343f]/50 bg-[#2e1518] px-4 py-3 text-xs text-[#f2cfd3]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#e07a84]" />
              {micError}
            </div>
          )}
        </div>

        {/* Right 3 cols: Physical Brass Strobe Pitch Tuner */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#d4a853]/25 bg-[#17120e] p-4 lg:col-span-3">
          <BrassPitchGauge
            cents={liveCents}
            frequencyHz={liveFreq}
            label={phase === 'recording' ? '实时基频偏差' : report ? '本轮 RMS 音准参考' : '黄铜指针校音仪'}
          />

          <div className="space-y-2.5 border-t border-[#d4a853]/18 pt-3 text-xs">
            <div className="font-display font-bold text-[#e4c686]">音乐学院批改红线</div>
            <div className="flex justify-between text-[#cfc2b0]">
              <span>附中 B 级稳态线</span>
              <span className="font-mono-num text-[#6fd0a7]">≤ ±14¢</span>
            </div>
            <div className="flex justify-between text-[#cfc2b0]">
              <span>起音滑音红牌阈值</span>
              <span className="font-mono-num text-[#e07a84]">&gt; 35¢ 滑入</span>
            </div>
            <div className="flex justify-between text-[#cfc2b0]">
              <span>省统考音域规范</span>
              <span className="font-mono-num text-[#e5dac9]">b - e2</span>
            </div>
          </div>
        </div>
      </div>

      {/* Conservatory Professor's Written Critique Sheet & Pitch Contour */}
      {report && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Pitch Contour Graph on Warm Walnut Acoustic Scope */}
          <div className="rounded-xl border border-[#d4a853]/25 bg-[#17120e] p-5 lg:col-span-7 space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-base font-bold text-[#f5eee2]">声学音高轮廓曲线</h3>
              <span className="text-xs text-[#a99b88]">目标音高框 vs 实测基频轨（秒）</span>
            </div>
            <div className="rounded-lg border border-[#d4a853]/18 bg-[#100c09] p-2.5">
              <svg viewBox="0 0 640 212" className="h-auto w-full">
                {targets.map((t) => {
                  const x = 36 + (t.startSec / totalSec) * 586;
                  const w = Math.max(4, (t.durationSec / totalSec) * 586 - 2);
                  const yCenter = 188 - ((t.midi - minMidi) / Math.max(1, maxMidi - minMidi)) * 164;
                  const ev = report.noteEvaluations[t.index];
                  const stroke =
                    ev?.status === 'accurate'
                      ? '#34a87a'
                      : ev?.status === 'warning'
                        ? '#d4a853'
                        : '#c9414d';
                  return (
                    <g key={t.index}>
                      <rect
                        x={x}
                        y={yCenter - 6}
                        width={w}
                        height={12}
                        rx={2.5}
                        fill="rgba(54, 42, 32, 0.55)"
                        stroke={stroke}
                        strokeWidth={1.2}
                      />
                      <text x={x + w / 2} y={yCenter + 3} textAnchor="middle" fontSize="8" fill="#e5dac9">
                        {midiToFixedSolfege(t.midi)}
                      </text>
                    </g>
                  );
                })}
                {frames.map((f, idx) => {
                  const x = 36 + (f.timeSec / totalSec) * 586;
                  const clampedMidi = Math.max(minMidi, Math.min(maxMidi, f.midi));
                  const y = 188 - ((clampedMidi - minMidi) / Math.max(1, maxMidi - minMidi)) * 164;
                  return <circle key={idx} cx={x} cy={y} r={1.85} fill="#e4c686" opacity={0.94} />;
                })}
                <text x={6} y={28} fontSize="10" fill="#9e907f" className="font-mono-num">
                  {midiToChinesePitchName(maxMidi)}
                </text>
                <text x={6} y={190} fontSize="10" fill="#9e907f" className="font-mono-num">
                  {midiToChinesePitchName(minMidi)}
                </text>
              </svg>
            </div>
          </div>

          {/* Archival Cream Parchment Professor Critique Slip */}
          <div className="urtext-sheet rounded-xl border border-[#c9b898] p-5 lg:col-span-5 space-y-4 shadow-[0_14px_34px_rgba(6,3,1,0.5)]">
            <div className="flex items-baseline justify-between border-b border-[#cbbba0] pb-2.5">
              <div>
                <div className="font-latin text-[11px] tracking-[0.2em] text-[#6d5943] uppercase">
                  Conservatory Jury Slip
                </div>
                <h3 className="font-display text-lg font-bold text-[#1d1713]">教授评语与声学批改单</h3>
              </div>
              <span className="rounded-sm border border-[#9f2a2b]/50 bg-[#9f2a2b]/10 px-2.5 py-0.5 text-xs font-bold text-[#8f2026]">
                {report.gradeRating}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 border-b border-[#d6c7ac] pb-3.5 text-xs">
              <div>
                <div className="text-[#6b5a48]">综合评定</div>
                <div className="font-display mt-0.5 text-2xl font-bold text-[#1d1713]">
                  {report.overallScore} <span className="text-xs font-normal text-[#7a6854]">/ 100</span>
                </div>
              </div>
              <div>
                <div className="text-[#6b5a48]">RMS 音准误差</div>
                <div
                  className={`font-mono-num mt-0.5 text-2xl font-bold ${
                    report.rmsCentsError <= 15 ? 'text-[#1c694b]' : 'text-[#a62632]'
                  }`}
                >
                  ±{report.rmsCentsError}¢
                </div>
              </div>
              <div>
                <div className="text-[#6b5a48]">起音滑音红牌</div>
                <div className="font-mono-num mt-0.5 text-sm font-bold text-[#8f2026]">
                  {report.glideCount} 处（{report.glideRatePct}%）
                </div>
              </div>
              <div>
                <div className="text-[#6b5a48]">起拍微时值误差</div>
                <div className="font-mono-num mt-0.5 text-sm font-bold text-[#2c221a]">
                  {report.avgAbsOnsetMs} ms
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-display text-xs font-bold tracking-wider text-[#5a4633]">
                红笔靶向练耳处方（已同步至评估档案）
              </div>
              {report.prescriptions.map((p, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-[#2c221a]">
                  {report.overallScore >= 88 && report.glideCount === 0 ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1c694b]" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#a62632]" />
                  )}
                  <span>{p}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
