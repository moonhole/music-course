import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Download,
  Eye,
  FileMusic,
  Guitar,
  Hand,
  Mic,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { FollowAlongControlPanel } from '../components/FollowAlongControlPanel';
import { GuitarTeacherStage } from '../components/GuitarTeacherStage';
import { PianoTeacherStage } from '../components/PianoTeacherStage';
import { RoomAtmosphereBanner } from '../components/RoomAtmosphereBanner';
import { StaffNotation, type StaffNoteItem } from '../components/StaffNotation';
import { ViolinTeacherStage } from '../components/ViolinTeacherStage';
import { pianoSynth } from '../engine/audioSynth';
import {
  computeStepTimingDeltaMs,
  evaluateLivePitchForStep,
  extractFollowAlongSteps,
  STRICTNESS_CENTS_LIMIT,
  summarizeFollowAlongSession,
  type FollowAlongSessionReport,
  type FollowAlongStepResult,
  type FollowAlongStrictness,
} from '../engine/followAlongEngine';
import { midiToNoteName } from '../engine/musicTheory';
import { detectPitchYIN } from '../engine/pitchDetector';
import {
  buildSampleMidiBytes,
  buildSampleMusicXmlString,
  compileImportedScoreToProgram,
  parseScoreFileBytes,
  type ParsedScoreDocument,
} from '../engine/scoreImporter';
import {
  compileCustomTeacherProgram,
  evaluateGuitarFrame,
  evaluatePianoFrame,
  evaluateViolinFrame,
  TEACHER_REPERTOIRE,
  VIOLIN_POSITION_ROMAN,
  VIOLIN_STRING_LABELS,
  type InstrumentMode,
  type TeacherScoreProgram,
} from '../engine/teacherPlayerEngine';

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1.0] as const;

const INSTRUMENT_LABELS: Record<InstrumentMode, string> = {
  piano: '钢琴',
  guitar: '古典吉他',
  violin: '小提琴',
};

const CUSTOM_PRESETS: Array<{ label: string; instrument: InstrumentMode; script: string; bpm: number }> = [
  {
    label: 'C大调穿指音阶 (钢琴)',
    instrument: 'piano',
    script: 'c1 d1 e1 f1 g1 a1 b1 c2 b1 a1 g1 f1 e1 d1 c1:2',
    bpm: 78,
  },
  {
    label: '《欢乐颂》旋律 (钢琴)',
    instrument: 'piano',
    script: 'e1 e1 f1 g1 g1 f1 e1 d1 c1 c1 d1 e1 e1:1.5 d1:0.5 d1:2',
    bpm: 92,
  },
  {
    label: '古典吉他分解琶音 (吉他)',
    instrument: 'guitar',
    script: 'E3 B3 E4 G4 B4 G4 E4 B3 A2 E3 A3 C4 E4 C4 A3 E3',
    bpm: 88,
  },
  {
    label: 'G大调双八度换把 (小提琴)',
    instrument: 'violin',
    script: 'G3 A3 B3 C4 D4 E4 F#4 G4 A4 B4 C5 D5 E5 F#5 G5:2',
    bpm: 76,
  },
  {
    label: '《梁祝》爱情主题 (小提琴)',
    instrument: 'violin',
    script: 'B4 D5 E5:1.5 G5:0.5 A5 B5 A5 G5 E5 D5 E5 G5 E5 D5 B4:2',
    bpm: 72,
  },
];

function triggerBlobDownload(data: BlobPart, fileName: string, mime: string): void {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface DigitalTeacherPlayerProps {
  preferredInstrument?: InstrumentMode;
  onPracticeReport?: (report: FollowAlongSessionReport) => void;
}

export const DigitalTeacherPlayer: React.FC<DigitalTeacherPlayerProps> = ({
  preferredInstrument,
  onPracticeReport,
}) => {
  const initialParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const pieceParam = initialParams?.get('piece');
  const workbenchParam = initialParams?.get('workbench');
  const modeParam = initialParams?.get('mode');
  const preferredDefaultPiece = preferredInstrument
    ? TEACHER_REPERTOIRE.find((p) => p.instrument === preferredInstrument)
    : undefined;
  const initialPieceId =
    pieceParam && TEACHER_REPERTOIRE.some((p) => p.id === pieceParam)
      ? pieceParam
      : preferredDefaultPiece?.id ?? TEACHER_REPERTOIRE[0].id;

  const [playerMode, setPlayerMode] = useState<'demo' | 'follow'>(
    modeParam === 'follow' ? 'follow' : 'demo',
  );
  const [repertoireFilter, setRepertoireFilter] = useState<'all' | InstrumentMode>(
    !pieceParam && preferredInstrument ? preferredInstrument : 'all',
  );
  const [selectedId, setSelectedId] = useState<string>(initialPieceId);
  const [customProgram, setCustomProgram] = useState<TeacherScoreProgram | null>(null);
  const [workbenchMode, setWorkbenchMode] = useState<'none' | 'import' | 'script'>(
    workbenchParam === 'import' ? 'import' : workbenchParam === 'script' ? 'script' : 'none',
  );

  // Text-based score programmer state
  const [customInstrument, setCustomInstrument] = useState<InstrumentMode>('violin');
  const [customScript, setCustomScript] = useState<string>(
    'G3 A3 B3 C4 D4 E4 F#4 G4 A4 B4 C5 D5 E5 F#5 G5:2',
  );
  const [customBpm, setCustomBpm] = useState<number>(80);

  // Standard MIDI / MusicXML importer state
  const [importedDoc, setImportedDoc] = useState<ParsedScoreDocument | null>(null);
  const [importInstrument, setImportInstrument] = useState<InstrumentMode>('piano');
  const [importError, setImportError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isParsingFile, setIsParsingFile] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Playback engine state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentBeat, setCurrentBeat] = useState<number>(0);
  const [speed, setSpeed] = useState<number>(0.75);
  const [handFilter, setHandFilter] = useState<'both' | 'R' | 'L'>('both');
  const [loopEnabled, setLoopEnabled] = useState<boolean>(true);
  const [metronomeOn, setMetronomeOn] = useState<boolean>(false);
  const [showFingerNumbers, setShowFingerNumbers] = useState<boolean>(true);
  const [showNoteNames, setShowNoteNames] = useState<boolean>(true);
  const [animTimeSec, setAnimTimeSec] = useState<number>(0);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const beatRef = useRef<number>(0);
  const triggeredIdsRef = useRef<Set<string>>(new Set());
  const lastMetronomeBeatRef = useRef<number>(-1);
  const autoPlayOnSwitchRef = useRef<boolean>(false);

  // AI Follow-Along ("Wait Mode") Real-Time Mic & Judge State
  const [followStepIdx, setFollowStepIdx] = useState<number>(0);
  const [followStrictness, setFollowStrictness] = useState<FollowAlongStrictness>('conservatory');
  const [followMicActive, setFollowMicActive] = useState<boolean>(false);
  const [followLiveMidi, setFollowLiveMidi] = useState<number | null>(null);
  const [followLiveCents, setFollowLiveCents] = useState<number | null>(null);
  const [followLockPct, setFollowLockPct] = useState<number>(0);
  const [followStatusText, setFollowStatusText] = useState<string>(
    '点击「开启麦克风实时跟奏」，或直接点击上方琴键 / 琴弦开始逐音评测',
  );
  const [followResults, setFollowResults] = useState<FollowAlongStepResult[]>([]);
  const [followStreak, setFollowStreak] = useState<number>(0);
  const [followLastTimingMs, setFollowLastTimingMs] = useState<number | null>(null);
  const [followReport, setFollowReport] = useState<FollowAlongSessionReport | null>(null);
  const [followSimulating, setFollowSimulating] = useState<boolean>(false);

  const followMicRafRef = useRef<number | null>(null);
  const followMicStreamRef = useRef<MediaStream | null>(null);
  const followMicCtxRef = useRef<AudioContext | null>(null);
  const followSimTimersRef = useRef<number[]>([]);
  const followStepIdxRef = useRef<number>(0);
  const followResultsRef = useRef<FollowAlongStepResult[]>([]);
  const followStreakRef = useRef<number>(0);
  const followMaxStreakRef = useRef<number>(0);
  const followPrevBeatRef = useRef<number | null>(null);
  const followPrevHitTsRef = useRef<number | null>(null);
  const followStepHadMissRef = useRef<boolean>(false);

  const filteredRepertoire = useMemo(
    () =>
      repertoireFilter === 'all'
        ? TEACHER_REPERTOIRE
        : TEACHER_REPERTOIRE.filter((item) => item.instrument === repertoireFilter),
    [repertoireFilter],
  );

  const program: TeacherScoreProgram = useMemo(() => {
    if (selectedId === 'custom' && customProgram) return customProgram;
    return TEACHER_REPERTOIRE.find((p) => p.id === selectedId) ?? TEACHER_REPERTOIRE[0];
  }, [customProgram, selectedId]);

  const followSteps = useMemo(
    () => extractFollowAlongSteps(program, handFilter),
    [handFilter, program],
  );

  const stopFollowMicAndSim = useCallback(() => {
    if (followMicRafRef.current !== null) {
      cancelAnimationFrame(followMicRafRef.current);
      followMicRafRef.current = null;
    }
    if (followMicStreamRef.current) {
      followMicStreamRef.current.getTracks().forEach((tr) => tr.stop());
      followMicStreamRef.current = null;
    }
    if (followMicCtxRef.current) {
      void followMicCtxRef.current.close();
      followMicCtxRef.current = null;
    }
    followSimTimersRef.current.forEach((t) => window.clearTimeout(t));
    followSimTimersRef.current = [];
    setFollowMicActive(false);
    setFollowSimulating(false);
  }, []);

  const resetFollowAlong = useCallback(
    (stepsToUse = followSteps) => {
      stopFollowMicAndSim();
      followStepIdxRef.current = 0;
      followResultsRef.current = [];
      followStreakRef.current = 0;
      followMaxStreakRef.current = 0;
      followPrevBeatRef.current = null;
      followPrevHitTsRef.current = null;
      followStepHadMissRef.current = false;
      setFollowStepIdx(0);
      setFollowResults([]);
      setFollowStreak(0);
      setFollowLastTimingMs(null);
      setFollowReport(null);
      setFollowLiveMidi(null);
      setFollowLiveCents(null);
      setFollowLockPct(0);
      setFollowStatusText('已就位第 1 音！对着麦克风奏响目标音，或点击舞台对应琴键/琴弦即可自动推进。');
      const firstBeat = stepsToUse[0]?.startBeat ?? 0;
      beatRef.current = firstBeat;
      setCurrentBeat(firstBeat);
    },
    [followSteps, stopFollowMicAndSim],
  );

  const playInstrumentCue = useCallback(
    (midi: number) => {
      if (program.instrument === 'piano') {
        pianoSynth.playNote(midi, 0.78, 0, 0.78, 'piano');
      } else if (program.instrument === 'guitar') {
        pianoSynth.playGuitarNote(midi, 1.0, 0, 0.78);
      } else {
        pianoSynth.playViolinNote(midi, 0.85, 0, 0.78, 'detache');
      }
    },
    [program.instrument],
  );

  const commitFollowStep = useCallback(
    (centsError: number, skipped: boolean, customTimingMs?: number) => {
      const idx = followStepIdxRef.current;
      const step = followSteps[idx];
      if (!step) return;

      const now = performance.now();
      const effectiveBpm = program.bpm * speed;
      const timingDeltaMs =
        customTimingMs !== undefined
          ? customTimingMs
          : computeStepTimingDeltaMs(
              followPrevBeatRef.current,
              step.startBeat,
              followPrevHitTsRef.current,
              now,
              effectiveBpm,
            );

      const firstTryClean = !skipped && !followStepHadMissRef.current && Math.abs(centsError) <= 22;
      const status: FollowAlongStepResult['status'] = skipped
        ? 'error'
        : Math.abs(centsError) <= 18 && Math.abs(timingDeltaMs) <= 140
          ? 'accurate'
          : 'warning';

      const entry: FollowAlongStepResult = {
        stepIndex: idx,
        targetMidi: step.targetMidi,
        measure: step.measure,
        centsError: skipped ? 0 : centsError,
        timingDeltaMs: skipped ? 0 : timingDeltaMs,
        firstTryClean,
        skipped,
        status,
      };

      const nextResults = [...followResultsRef.current, entry];
      followResultsRef.current = nextResults;
      setFollowResults(nextResults);

      const nextStreak = skipped ? 0 : followStreakRef.current + 1;
      followStreakRef.current = nextStreak;
      setFollowStreak(nextStreak);
      if (nextStreak > followMaxStreakRef.current) {
        followMaxStreakRef.current = nextStreak;
      }

      if (!skipped) {
        followPrevBeatRef.current = step.startBeat;
        followPrevHitTsRef.current = now;
        setFollowLastTimingMs(timingDeltaMs);
      }
      followStepHadMissRef.current = false;
      setFollowLockPct(0);

      const nextIdx = idx + 1;
      followStepIdxRef.current = nextIdx;
      setFollowStepIdx(nextIdx);

      if (nextIdx >= followSteps.length) {
        stopFollowMicAndSim();
        const summary = summarizeFollowAlongSession(
          program,
          nextResults,
          followMaxStreakRef.current,
        );
        setFollowReport(summary);
        setFollowStatusText(summary.feedback);
        onPracticeReport?.(summary);
      } else {
        const nextStep = followSteps[nextIdx];
        beatRef.current = nextStep.startBeat + 0.02;
        setCurrentBeat(nextStep.startBeat + 0.02);
        setFollowStatusText(
          skipped
            ? `已跳过，现在等待第 ${nextIdx + 1} 音：${nextStep.actionHint}`
            : `✓ 命中（${centsError >= 0 ? `+${centsError}` : centsError}¢）！自动推进至第 ${nextIdx + 1} 音：${nextStep.actionHint}`,
        );
      }
    },
    [followSteps, onPracticeReport, program, speed, stopFollowMicAndSim],
  );

  const handleToggleFollowMic = useCallback(async () => {
    if (followMicActive) {
      stopFollowMicAndSim();
      setFollowStatusText('麦克风已关闭。可随时重新开启或点击舞台琴键/琴弦交互跟奏。');
      return;
    }

    stopFollowMicAndSim();
    if (followReport) resetFollowAlong();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      followMicStreamRef.current = stream;
      const audioCtx = new AudioContext();
      followMicCtxRef.current = audioCtx;
      const src = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);

      setFollowMicActive(true);
      setFollowStatusText('麦克风 YIN 基频追踪已激活！请弹/拉响当前高亮音高...');

      let holdMs = 0;
      let lastTs = performance.now();
      let cooldownUntil = 0;

      const loop = (now: number) => {
        const dt = Math.min(80, now - lastTs);
        lastTs = now;
        const currStep = followSteps[followStepIdxRef.current];
        if (!currStep) return;

        if (now >= cooldownUntil) {
          analyser.getFloatTimeDomainData(buf);
          const det = detectPitchYIN(buf, audioCtx.sampleRate, { threshold: 0.16, rmsMin: 0.014 });
          if (det && det.confidence >= 0.72) {
            const match = evaluateLivePitchForStep(det.frequency, currStep, followStrictness);
            setFollowLiveMidi(Math.round(det.midi));
            setFollowLiveCents(match.centsError);

            if (match.matched) {
              const reqHold = STRICTNESS_CENTS_LIMIT[followStrictness].holdMs;
              holdMs += dt;
              const pct = Math.min(100, Math.round((holdMs / reqHold) * 100));
              setFollowLockPct(pct);
              if (holdMs >= reqHold) {
                holdMs = 0;
                cooldownUntil = now + 220;
                commitFollowStep(match.centsError, false);
              }
            } else {
              holdMs = Math.max(0, holdMs - dt * 0.7);
              setFollowLockPct(Math.round((holdMs / STRICTNESS_CENTS_LIMIT[followStrictness].holdMs) * 100));
              if (match.direction === 'wrong-note') {
                followStepHadMissRef.current = true;
                setFollowStatusText(
                  `检测到 ${midiToNoteName(Math.round(det.midi))}，当前等待目标音 ${midiToNoteName(currStep.targetMidi)}`,
                );
              } else {
                setFollowStatusText(
                  `音高接近！当前偏${match.direction === 'flat' ? '低' : '高'} ${Math.abs(match.centsError)}¢，请微调锁定目标音`,
                );
              }
            }
          } else {
            holdMs = Math.max(0, holdMs - dt * 0.5);
            setFollowLockPct(Math.round((holdMs / STRICTNESS_CENTS_LIMIT[followStrictness].holdMs) * 100));
          }
        }
        followMicRafRef.current = requestAnimationFrame(loop);
      };
      followMicRafRef.current = requestAnimationFrame(loop);
    } catch {
      setFollowStatusText('未获得麦克风权限——你可以直接点击上方 2.5D 舞台琴键/琴弦，或点「一键仿真跟奏演示」体验！');
    }
  }, [commitFollowStep, followMicActive, followReport, followSteps, followStrictness, resetFollowAlong, stopFollowMicAndSim]);

  const handleRunFollowSimulation = useCallback(() => {
    resetFollowAlong();
    setFollowSimulating(true);
    setFollowStatusText('AI 仿真跟奏运行中：模拟真实声学乐器逐音命中与微时值节奏...');

    const stepIntervalMs = 240;
    const total = followSteps.length;
    followSteps.forEach((st, idx) => {
      const t = window.setTimeout(() => {
        const simCents = [3, -6, 9, -4, 12, -8, 5, -14, 7, -5][idx % 10];
        const simTiming = [0, 22, -18, 34, -26, 48, -14, 30, -22, 16][idx % 10];
        setFollowLiveMidi(st.targetMidi);
        setFollowLiveCents(simCents);
        setFollowLockPct(100);
        playInstrumentCue(st.targetMidi);
        commitFollowStep(simCents, false, idx === 0 ? 0 : simTiming);
        if (idx === total - 1) setFollowSimulating(false);
      }, idx * stepIntervalMs + 120);
      followSimTimersRef.current.push(t);
    });
  }, [commitFollowStep, followSteps, playInstrumentCue, resetFollowAlong]);

  const handleStageNotePlayed = useCallback(
    (playedMidi: number) => {
      playInstrumentCue(playedMidi);
      if (playerMode !== 'follow' || followReport) return;
      const step = followSteps[followStepIdxRef.current];
      if (!step) return;
      setFollowLiveMidi(playedMidi);
      if (step.acceptableMidis.includes(playedMidi)) {
        setFollowLiveCents(0);
        setFollowLockPct(100);
        commitFollowStep(0, false);
      } else {
        followStepHadMissRef.current = true;
        setFollowLiveCents((playedMidi - step.targetMidi) * 100);
        setFollowStatusText(
          `点击了 ${midiToNoteName(playedMidi)}，当前需要演奏 ${step.actionHint}！`,
        );
      }
    },
    [commitFollowStep, followReport, followSteps, playInstrumentCue, playerMode],
  );

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
    setIsPlaying(false);
    pianoSynth.stopAll();
  }, []);

  const resetToBeat = useCallback(
    (targetBeat: number, keepPlaying = false) => {
      const clamped = Math.max(0, Math.min(program.totalBeats - 0.01, targetBeat));
      beatRef.current = clamped;
      setCurrentBeat(clamped);
      triggeredIdsRef.current.clear();
      lastMetronomeBeatRef.current = Math.floor(clamped) - 1;
      if (!keepPlaying) {
        stopPlayback();
      }
    },
    [program.totalBeats, stopPlayback],
  );

  // Reset cleanly when switching piece (preserve play if triggered by Live Compiler or Importer!)
  useEffect(() => {
    beatRef.current = 0;
    setCurrentBeat(0);
    triggeredIdsRef.current.clear();
    lastMetronomeBeatRef.current = -1;
    stopFollowMicAndSim();
    followStepIdxRef.current = 0;
    followResultsRef.current = [];
    followStreakRef.current = 0;
    followMaxStreakRef.current = 0;
    followPrevBeatRef.current = null;
    followPrevHitTsRef.current = null;
    setFollowStepIdx(0);
    setFollowResults([]);
    setFollowStreak(0);
    setFollowReport(null);
    if (autoPlayOnSwitchRef.current && playerMode === 'demo') {
      autoPlayOnSwitchRef.current = false;
      setIsPlaying(true);
    } else {
      autoPlayOnSwitchRef.current = false;
      stopPlayback();
    }
  }, [playerMode, program.id, stopFollowMicAndSim, stopPlayback]);

  // 60fps Deterministic Score-to-Motion Clock + Synchronized Multi-Sample Audio Trigger Loop
  useEffect(() => {
    if (!isPlaying) return;

    const beatsPerSec = (program.bpm / 60) * speed;

    const tick = (ts: number) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const dtSec = Math.min(0.08, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;

      const prevBeat = beatRef.current;
      let nextBeat = prevBeat + dtSec * beatsPerSec;

      if (nextBeat >= program.totalBeats) {
        if (loopEnabled) {
          nextBeat = nextBeat % program.totalBeats;
          triggeredIdsRef.current.clear();
          lastMetronomeBeatRef.current = -1;
        } else {
          beatRef.current = 0;
          setCurrentBeat(0);
          setIsPlaying(false);
          lastTsRef.current = null;
          return;
        }
      }

      beatRef.current = nextBeat;
      setCurrentBeat(nextBeat);
      setAnimTimeSec(ts / 1000);

      // Optional Conservatory Woodblock Metronome
      const wholeBeat = Math.floor(nextBeat);
      if (metronomeOn && wholeBeat !== lastMetronomeBeatRef.current) {
        lastMetronomeBeatRef.current = wholeBeat;
        const isDownbeat = wholeBeat % program.timeSignature[0] === 0;
        pianoSynth.playNote(isDownbeat ? 76 : 64, 0.08, 0, isDownbeat ? 0.8 : 0.45, 'woodblock');
      }

      // Trigger exact acoustic multi-sampled instrument notes crossing current beat
      if (program.instrument === 'piano' && program.pianoEvents) {
        for (const ev of program.pianoEvents) {
          if (handFilter !== 'both' && ev.hand !== handFilter) continue;
          if (
            !triggeredIdsRef.current.has(ev.id) &&
            ev.startBeat <= nextBeat + 0.015 &&
            ev.startBeat >= nextBeat - 0.35
          ) {
            triggeredIdsRef.current.add(ev.id);
            const durSec = Math.max(0.18, ev.durationBeats / beatsPerSec);
            pianoSynth.playNote(ev.midi, durSec, 0, ev.velocity ?? 0.72, 'piano');
          }
        }
      } else if (program.instrument === 'guitar' && program.guitarEvents) {
        for (const ev of program.guitarEvents) {
          if (
            !triggeredIdsRef.current.has(ev.id) &&
            ev.startBeat <= nextBeat + 0.015 &&
            ev.startBeat >= nextBeat - 0.35
          ) {
            triggeredIdsRef.current.add(ev.id);
            const durSec = Math.max(0.28, (ev.durationBeats / beatsPerSec) * 1.15);
            pianoSynth.playGuitarNote(ev.midi, durSec, 0, ev.velocity ?? 0.74);
          }
        }
      } else if (program.instrument === 'violin' && program.violinEvents) {
        for (const ev of program.violinEvents) {
          if (
            !triggeredIdsRef.current.has(ev.id) &&
            ev.startBeat <= nextBeat + 0.015 &&
            ev.startBeat >= nextBeat - 0.35
          ) {
            triggeredIdsRef.current.add(ev.id);
            const durSec = Math.max(0.18, ev.durationBeats / beatsPerSec);
            pianoSynth.playViolinNote(
              ev.midi,
              durSec,
              0,
              ev.velocity ?? 0.76,
              ev.articulation ?? 'detache',
            );
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTsRef.current = null;
    };
  }, [handFilter, isPlaying, loopEnabled, metronomeOn, program, speed]);

  // Subtle ambient breathing clock even when paused so teacher portrait feels gently alive
  useEffect(() => {
    if (isPlaying) return;
    const timer = window.setInterval(() => {
      setAnimTimeSec((t) => t + 0.12);
    }, 120);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      stopPlayback();
      stopFollowMicAndSim();
    };
  }, [stopFollowMicAndSim, stopPlayback]);

  // Evaluate deterministic kinematics at currentBeat
  const pianoFrame = useMemo(
    () => (program.instrument === 'piano' ? evaluatePianoFrame(program, currentBeat, handFilter) : null),
    [currentBeat, handFilter, program],
  );

  const guitarFrame = useMemo(
    () => (program.instrument === 'guitar' ? evaluateGuitarFrame(program, currentBeat, handFilter) : null),
    [currentBeat, handFilter, program],
  );

  const violinFrame = useMemo(
    () => (program.instrument === 'violin' ? evaluateViolinFrame(program, currentBeat, handFilter) : null),
    [currentBeat, handFilter, program],
  );

  // Synced Henle-Urtext Staff notes across Piano, Guitar & Violin (enriched with Follow-Along red-pencil marks!)
  const staffSyncData = useMemo(() => {
    const beatsPerBar = program.timeSignature[0];
    const applyFollowMarks = (items: StaffNoteItem[], rawEvs: Array<{ startBeat: number }>) => {
      if (playerMode !== 'follow' || followResults.length === 0) return items;
      return items.map((item, i) => {
        const evBeat = rawEvs[i]?.startBeat;
        const matchedStep = followSteps.find((st) => Math.abs(st.startBeat - evBeat) <= 0.08);
        const res = matchedStep ? followResults.find((r) => r.stepIndex === matchedStep.index) : undefined;
        if (!res) return item;
        return {
          ...item,
          status: res.status,
          label: res.skipped ? '跳过' : `${res.status === 'accurate' ? '✓' : '△'} ${item.label ?? ''}`.trim(),
        };
      });
    };

    if (program.instrument === 'piano' && program.pianoEvents) {
      const rightEvents = program.pianoEvents
        .filter((e) => e.hand === 'R')
        .sort((a, b) => a.startBeat - b.startBeat)
        .filter((_, idx, arr) => idx === 0 || Math.abs(arr[idx].startBeat - arr[idx - 1].startBeat) > 0.06)
        .slice(0, 16);
      const notes: StaffNoteItem[] = applyFollowMarks(
        rightEvents.map((e) => ({
          midi: e.midi,
          beats: Math.min(4, Math.max(0.5, e.durationBeats)),
          measure: Math.floor(e.startBeat / beatsPerBar) + 1,
          label: e.crossing ? `${e.finger}★` : `${e.finger}`,
          highlight: e.crossing ? 'pianYin' : 'normal',
        })),
        rightEvents,
      );
      const activeIdx = rightEvents.findIndex(
        (e) => currentBeat >= e.startBeat && currentBeat < e.startBeat + e.durationBeats,
      );
      return { notes, activeIdx: activeIdx >= 0 ? activeIdx : null, rawEvents: rightEvents };
    }

    if (program.instrument === 'guitar' && program.guitarEvents) {
      const circled = ['', '①', '②', '③', '④', '⑤', '⑥'];
      const guitarSeq = [...program.guitarEvents]
        .sort((a, b) => a.startBeat - b.startBeat)
        .filter((_, idx, arr) => idx === 0 || Math.abs(arr[idx].startBeat - arr[idx - 1].startBeat) > 0.12)
        .slice(0, 16);
      const notes: StaffNoteItem[] = applyFollowMarks(
        guitarSeq.map((e) => ({
          midi: Math.max(60, Math.min(79, e.midi + (e.midi < 58 ? 12 : 0))),
          beats: Math.min(2, Math.max(0.5, e.durationBeats)),
          measure: Math.floor(e.startBeat / beatsPerBar) + 1,
          label: `${circled[e.string]}${e.fret} ${e.rightFinger}`,
          highlight: e.barreFret ? 'pianYin' : 'normal',
        })),
        guitarSeq,
      );
      const activeIdx = guitarSeq.findIndex(
        (e) => currentBeat >= e.startBeat && currentBeat < e.startBeat + e.durationBeats,
      );
      return { notes, activeIdx: activeIdx >= 0 ? activeIdx : null, rawEvents: guitarSeq };
    }

    if (program.instrument === 'violin' && program.violinEvents) {
      const violinSeq = [...program.violinEvents]
        .sort((a, b) => a.startBeat - b.startBeat)
        .slice(0, 16);
      const notes: StaffNoteItem[] = applyFollowMarks(
        violinSeq.map((e) => ({
          midi: Math.max(55, Math.min(84, e.midi)),
          beats: Math.min(4, Math.max(0.5, e.durationBeats)),
          measure: Math.floor(e.startBeat / beatsPerBar) + 1,
          label: `${e.bowDirection === 'down' ? 'Π' : 'V'} ${e.leftFinger}${e.shift ? '★' : ''}`,
          highlight: e.shift ? 'pianYin' : 'normal',
        })),
        violinSeq,
      );
      const activeIdx = violinSeq.findIndex(
        (e) => currentBeat >= e.startBeat && currentBeat < e.startBeat + e.durationBeats,
      );
      return { notes, activeIdx: activeIdx >= 0 ? activeIdx : null, rawEvents: violinSeq };
    }
    return { notes: [], activeIdx: null, rawEvents: [] };
  }, [currentBeat, followResults, followSteps, playerMode, program]);

  const beatPulse = pianoFrame?.beatPulse ?? guitarFrame?.beatPulse ?? violinFrame?.beatPulse ?? 0;
  const activeTip =
    pianoFrame?.activeTip ?? guitarFrame?.activeTip ?? violinFrame?.activeTip ?? program.teacherIntro;
  const currentMeasure = Math.floor(currentBeat / program.timeSignature[0]) + 1;
  const totalMeasures = Math.max(1, Math.ceil(program.totalBeats / program.timeSignature[0]));

  // Compile & load a ParsedScoreDocument onto target instrument
  const activateImportedDocument = useCallback(
    (doc: ParsedScoreDocument, target: InstrumentMode, autoPlay = true) => {
      setImportedDoc(doc);
      setImportInstrument(target);
      setImportError(null);
      const compiled = compileImportedScoreToProgram(doc, target);
      autoPlayOnSwitchRef.current = autoPlay;
      setCustomProgram(compiled);
      setSelectedId('custom');
    },
    [],
  );

  const handleFileUpload = useCallback(
    async (file: File) => {
      setIsParsingFile(true);
      setImportError(null);
      try {
        const buffer = await file.arrayBuffer();
        const parsed = await parseScoreFileBytes(buffer, file.name);
        activateImportedDocument(parsed, importInstrument, true);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : '乐谱解析失败，请检查文件是否为标准 MIDI 或 MusicXML');
      } finally {
        setIsParsingFile(false);
      }
    },
    [activateImportedDocument, importInstrument],
  );

  const handleLoadBuiltInSample = useCallback(
    async (sampleType: 'midi-bach' | 'xml-butterfly') => {
      setIsParsingFile(true);
      setImportError(null);
      try {
        if (sampleType === 'midi-bach') {
          const { buffer, fileName } = buildSampleMidiBytes();
          const parsed = await parseScoreFileBytes(buffer, fileName);
          activateImportedDocument(parsed, 'piano', true);
        } else {
          const { xml, fileName } = buildSampleMusicXmlString();
          const bytes = new TextEncoder().encode(xml);
          const parsed = await parseScoreFileBytes(bytes.buffer, fileName);
          activateImportedDocument(parsed, 'violin', true);
        }
      } catch (err) {
        setImportError(err instanceof Error ? err.message : '示例乐谱解析异常');
      } finally {
        setIsParsingFile(false);
      }
    },
    [activateImportedDocument],
  );

  const handleRetargetImported = (nextInst: InstrumentMode) => {
    setImportInstrument(nextInst);
    if (importedDoc) {
      activateImportedDocument(importedDoc, nextInst, false);
    }
  };

  const handleCompileCustom = () => {
    const compiled = compileCustomTeacherProgram(customScript, customInstrument, customBpm);
    compiled.id = `custom-${customInstrument}-${Date.now()}`;
    autoPlayOnSwitchRef.current = true;
    setCustomProgram(compiled);
    setSelectedId('custom');
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      if (beatRef.current >= program.totalBeats - 0.05) {
        beatRef.current = 0;
        setCurrentBeat(0);
        triggeredIdsRef.current.clear();
      }
      setIsPlaying(true);
    }
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetBeat = ratio * program.totalBeats;
    resetToBeat(targetBeat, isPlaying);
  };

  // Active finger / bowing telemetry badges for crisp conservatory inspection
  const activeSummaryChips = useMemo(() => {
    if (program.instrument === 'piano' && pianoFrame) {
      return pianoFrame.activeEvents.map((ev) => ({
        id: ev.id,
        hand: ev.hand,
        text: `${ev.hand === 'R' ? '右手' : '左手'} ${ev.finger}指 · ${midiToNoteName(ev.midi)}`,
        highlight: Boolean(ev.crossing),
      }));
    }
    if (program.instrument === 'guitar' && guitarFrame) {
      return guitarFrame.activeEvents.map((ev) => ({
        id: ev.id,
        hand: ev.rightFinger === 'p' ? 'L' : 'R',
        text: `${ev.string}弦${ev.fret === 0 ? '空弦' : `${ev.fret}品(左${ev.leftFinger})`} · 右${ev.rightFinger}`,
        highlight: Boolean(ev.barreFret),
      }));
    }
    if (program.instrument === 'violin' && violinFrame?.activeEvent) {
      const ev = violinFrame.activeEvent;
      return [
        {
          id: `${ev.id}-lh`,
          hand: 'L' as const,
          text: `第${VIOLIN_POSITION_ROMAN[ev.position]}把位 · ${VIOLIN_STRING_LABELS[ev.string]} ${ev.leftFinger === 0 ? '空弦' : `${ev.leftFinger}指`}`,
          highlight: Boolean(ev.shift),
        },
        {
          id: `${ev.id}-rh`,
          hand: 'R' as const,
          text: `${ev.bowDirection === 'down' ? 'Π 下弓' : 'V 上弓'} · ${midiToNoteName(ev.midi)}`,
          highlight: false,
        },
      ];
    }
    return [];
  }, [guitarFrame, pianoFrame, program.instrument, violinFrame]);

  const handFilterLabels = useMemo(() => {
    if (program.instrument === 'violin') {
      return [
        { id: 'both' as const, label: '双手' },
        { id: 'R' as const, label: '仅右手运弓' },
        { id: 'L' as const, label: '仅左手把位' },
      ];
    }
    if (program.instrument === 'guitar') {
      return [
        { id: 'both' as const, label: '双手' },
        { id: 'R' as const, label: '仅右手拨弦' },
        { id: 'L' as const, label: '仅左手按品' },
      ];
    }
    return [
      { id: 'both' as const, label: '双手' },
      { id: 'R' as const, label: '仅右手' },
      { id: 'L' as const, label: '仅左手' },
    ];
  }, [program.instrument]);

  const portraitBreath = Math.sin(animTimeSec * 1.9) * 0.008;
  const portraitSway = isPlaying ? Math.sin((currentBeat / 2) * Math.PI) * 1.8 : Math.sin(animTimeSec * 0.9) * 0.5;
  const portraitNodY = isPlaying ? -beatPulse * 2.8 : 0;

  return (
    <div className="space-y-6">
      <RoomAtmosphereBanner
        imageSrc="/assets/layers/s1-scene-3840.webp"
        latinSubtitle="Programmable Digital Music Teacher · MIDI / MusicXML & Score-to-Motion Engine"
        title="可编程数字音乐老师播放器"
        description="支持上传任意标准 MIDI (.mid) 与 MusicXML (.musicxml/.xml/.mxl) 乐谱自动编排学院派指法；覆盖钢琴 10 指、古典吉他 6 弦 p-i-m-a 与小提琴 4 弦无品把位/Π·V 运弓，全部采用真实多采样录音驱动。"
        rightSlot={
          <div className="rounded-md border border-[#d4a853]/35 bg-[#120e0b]/85 px-3.5 py-2 text-xs text-[#e4c686]">
            MIDI / MusicXML 导入 · 三乐器自动求解 · 0.25x–1.0x 慢放
          </div>
        }
      />

      {/* Repertoire Selector, Instrument Filter & MIDI / MusicXML Workbench Bar */}
      <div className="rounded-xl border border-[#d4a853]/30 bg-[#17120e] p-4 shadow-[0_12px_32px_rgba(4,2,1,0.48)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d4a853]/18 pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <Music2 className="h-4 w-4 text-[#d4a853]" />
              <span className="font-display text-sm font-bold text-[#f6efe2]">示范曲目库</span>
            </div>
            {/* Instrument filter pills */}
            <div className="inline-flex rounded-sm border border-[#d4a853]/25 bg-[#110d0a] p-0.5 text-[11px]">
              {(
                [
                  { id: 'all', label: `全部 (${TEACHER_REPERTOIRE.length})` },
                  { id: 'piano', label: '钢琴 (3)' },
                  { id: 'guitar', label: '古典吉他 (2)' },
                  { id: 'violin', label: '小提琴 (2)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRepertoireFilter(f.id)}
                  className={`cursor-pointer rounded-sm px-2 py-0.5 font-medium transition ${
                    repertoireFilter === f.id
                      ? 'bg-[#d4a853] text-[#17110c] font-bold'
                      : 'text-[#b5a795] hover:text-[#f6efe2]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWorkbenchMode((m) => (m === 'import' ? 'none' : 'import'))}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-semibold transition ${
                workbenchMode === 'import' || (selectedId === 'custom' && Boolean(customProgram?.importMeta))
                  ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                  : 'border-[#d4a853]/55 bg-[#251b13] text-[#f5eee2] hover:border-[#d4a853]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              导入 MIDI / MusicXML 乐谱
            </button>

            <button
              type="button"
              onClick={() => setWorkbenchMode((m) => (m === 'script' ? 'none' : 'script'))}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-semibold transition ${
                workbenchMode === 'script' || (selectedId === 'custom' && !customProgram?.importMeta)
                  ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                  : 'border-[#d4a853]/35 bg-[#1b140f] text-[#dfd4c3] hover:border-[#d4a853]'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              文本快速编谱
            </button>
          </div>
        </div>

        {/* Curated 7-Piece Repertoire Grid (Piano + Guitar + Violin) */}
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {filteredRepertoire.map((item) => {
            const active = selectedId === item.id;
            const badgeStyle =
              item.instrument === 'piano'
                ? 'bg-[#d4a853]/20 text-[#e4c686]'
                : item.instrument === 'guitar'
                  ? 'bg-[#34a87a]/20 text-[#7fe0b8]'
                  : 'bg-[#c44b3b]/25 text-[#f7a899]';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`cursor-pointer rounded-lg border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-[#d4a853] bg-[#2a1f16] shadow-[0_0_0_1px_rgba(212,168,83,0.3)]'
                    : 'border-[#d4a853]/18 bg-[#120e0b] hover:border-[#d4a853]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10.5px]">
                  <span className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-bold ${badgeStyle}`}>
                    {item.instrument === 'guitar' ? (
                      <Guitar className="h-2.5 w-2.5" />
                    ) : (
                      <Music2 className="h-2.5 w-2.5" />
                    )}
                    {INSTRUMENT_LABELS[item.instrument]}
                  </span>
                  <span className="font-mono-num text-[#9e907f]">{item.bpm} BPM</span>
                </div>
                <div className={`mt-1.5 line-clamp-1 font-display text-xs font-bold ${active ? 'text-[#f6efe2]' : 'text-[#d9cebd]'}`}>
                  {item.title}
                </div>
                <div className="mt-0.5 line-clamp-1 text-[10.5px] text-[#9e907f]">{item.gradeTag}</div>
              </button>
            );
          })}
        </div>

        {/* ====================================================================
            WORKBENCH A: STANDARD MIDI (.mid) & MUSICXML (.musicxml/.xml/.mxl) IMPORTER
           ==================================================================== */}
        {workbenchMode === 'import' && (
          <div className="mt-4 rounded-xl border border-[#d4a853]/45 bg-[#110d0a] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#e4c686]">
                <FileMusic className="h-4 w-4 text-[#d4a853]" />
                标准乐谱文件导入（支持 .mid / .midi / .musicxml / .xml / .mxl 压缩谱）
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-[#9e907f]">目标演奏乐器：</span>
                <div className="inline-flex rounded-sm border border-[#d4a853]/35 bg-[#17120e] p-0.5">
                  {(
                    [
                      { id: 'piano', label: '钢琴 10 指' },
                      { id: 'guitar', label: '吉他 6 弦' },
                      { id: 'violin', label: '小提琴 4 弦' },
                    ] as const
                  ).map((inst) => (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => handleRetargetImported(inst.id)}
                      className={`cursor-pointer rounded-sm px-2.5 py-1 font-semibold transition ${
                        importInstrument === inst.id
                          ? 'bg-[#d4a853] text-[#17110c]'
                          : 'text-[#cfc2b0] hover:text-[#f6efe2]'
                      }`}
                    >
                      {inst.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Drag-and-Drop File Zone + One-Click Real Sample Importers */}
            <div className="grid gap-3 lg:grid-cols-[1.25fr_1fr]">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFileUpload(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-5 text-center transition ${
                  isDraggingFile
                    ? 'border-[#d4a853] bg-[#2a1f16]'
                    : 'border-[#d4a853]/35 bg-[#17120e] hover:border-[#d4a853]/70'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mid,.midi,.musicxml,.xml,.mxl"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileUpload(file);
                    e.target.value = '';
                  }}
                />
                <Upload className="h-5 w-5 text-[#d4a853]" />
                <div className="mt-1.5 text-xs font-bold text-[#f6efe2]">
                  {isParsingFile ? '正在解析乐谱并运行 Viterbi 指法求解...' : '拖拽或点击选择本地 MIDI / MusicXML 文件'}
                </div>
                <div className="mt-1 text-[11px] text-[#9e907f]">
                  自动识别多轨双手、速度 BPM、拍号、延音线、连弓与谱面指法标注，本地浏览器离线解析不上传云端
                </div>
              </div>

              {/* Instant Built-in Genuine MIDI & MusicXML Sample Tests */}
              <div className="flex flex-col justify-between gap-2 rounded-lg border border-[#d4a853]/22 bg-[#16110d] p-3">
                <div className="text-[11px] font-semibold text-[#d4a853]">
                  手头暂无乐谱文件？一键试跑真实标准文件解析管线：
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleLoadBuiltInSample('midi-bach')}
                      className="flex-1 cursor-pointer rounded-sm border border-[#d4a853]/45 bg-[#221912] px-3 py-2 text-left text-xs font-semibold text-[#f5eee2] hover:border-[#d4a853]"
                    >
                      <span className="mr-1.5 rounded-xs bg-[#d4a853]/25 px-1.5 py-0.5 font-mono-num text-[10px] text-[#e4c686]">
                        .MID
                      </span>
                      导入巴赫《G 大调小步舞曲》（双手双轨）
                    </button>
                    <button
                      type="button"
                      title="下载该标准 SMF Type 1 MIDI 示例文件"
                      onClick={() => {
                        const { buffer, fileName } = buildSampleMidiBytes();
                        triggerBlobDownload(buffer, fileName, 'audio/midi');
                      }}
                      className="cursor-pointer rounded-sm border border-[#d4a853]/30 bg-[#1a140f] p-2 text-[#d4a853] hover:border-[#d4a853]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleLoadBuiltInSample('xml-butterfly')}
                      className="flex-1 cursor-pointer rounded-sm border border-[#c44b3b]/55 bg-[#241411] px-3 py-2 text-left text-xs font-semibold text-[#f5eee2] hover:border-[#e06d5b]"
                    >
                      <span className="mr-1.5 rounded-xs bg-[#c44b3b]/30 px-1.5 py-0.5 font-mono-num text-[10px] text-[#f7a899]">
                        .XML
                      </span>
                      导入《梁祝》爱情主题（含连弓与 Π/V 弓法）
                    </button>
                    <button
                      type="button"
                      title="下载该标准 MusicXML 4.0 示例文件"
                      onClick={() => {
                        const { xml, fileName } = buildSampleMusicXmlString();
                        triggerBlobDownload(xml, fileName, 'application/vnd.recordare.musicxml+xml');
                      }}
                      className="cursor-pointer rounded-sm border border-[#d4a853]/30 bg-[#1a140f] p-2 text-[#d4a853] hover:border-[#d4a853]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {importError && (
              <div className="flex items-center gap-2 rounded-md border border-[#c43140]/55 bg-[#2a1216] px-3 py-2 text-xs text-[#f8b4bc]">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#e05262]" />
                <span>{importError}</span>
              </div>
            )}

            {importedDoc && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#34a87a]/45 bg-[#12241c] px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-[#c3f2dc]">
                  <CheckCircle2 className="h-4 w-4 text-[#5ce0a8]" />
                  <strong className="text-[#f6efe2]">{importedDoc.title}</strong>
                  <span className="font-mono-num text-[11px] text-[#9be4c5]">
                    [{importedDoc.sourceFormat.toUpperCase()}] {importedDoc.trackCount} 轨 · {importedDoc.notes.length} 音符 · {importedDoc.timeSignature[0]}/{importedDoc.timeSignature[1]} 拍 · {importedDoc.bpm} BPM
                  </span>
                  {importedDoc.warnings.length > 0 && (
                    <span className="text-[11px] text-[#f0d08a]">（{importedDoc.warnings[0]}）</span>
                  )}
                </div>
                <span className="text-[11px] text-[#9be4c5]">
                  可随时点击上方「钢琴 / 吉他 / 小提琴」按钮跨乐器重排指法！
                </span>
              </div>
            )}
          </div>
        )}

        {/* ====================================================================
            WORKBENCH B: LIVE TEXT PROGRAMMABLE SCORE COMPILER
           ==================================================================== */}
        {workbenchMode === 'script' && (
          <div className="mt-4 rounded-xl border border-[#d4a853]/40 bg-[#110d0a] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#e4c686]">
                <Sparkles className="h-3.5 w-3.5" />
                文本快速编谱（支持 c1 d1 e1 / G3 A3 B3 C4 / Do Mi Sol，冒号加时值如 G5:2）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CUSTOM_PRESETS.map((pr) => (
                  <button
                    key={pr.label}
                    type="button"
                    onClick={() => {
                      setCustomInstrument(pr.instrument);
                      setCustomScript(pr.script);
                      setCustomBpm(pr.bpm);
                    }}
                    className="cursor-pointer rounded-sm border border-[#d4a853]/30 bg-[#1d1610] px-2 py-1 text-[11px] text-[#e5dac9] hover:border-[#d4a853]"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-[1fr_auto]">
              <input
                type="text"
                value={customScript}
                onChange={(e) => setCustomScript(e.target.value)}
                placeholder="输入音符序列，例如：G3 A3 B3 C4 D4 E4 F#4 G4"
                className="w-full rounded-md border border-[#d4a853]/35 bg-[#19130e] px-3 py-2 font-mono-num text-xs text-[#f6efe2] focus:border-[#d4a853] focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-sm border border-[#d4a853]/35 bg-[#17120e] p-0.5 text-xs">
                  {(
                    [
                      { id: 'piano', label: '钢琴 10 指' },
                      { id: 'guitar', label: '吉他 6 弦' },
                      { id: 'violin', label: '小提琴 4 弦' },
                    ] as const
                  ).map((inst) => (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => setCustomInstrument(inst.id)}
                      className={`cursor-pointer rounded-sm px-2.5 py-1 font-semibold ${
                        customInstrument === inst.id ? 'bg-[#d4a853] text-[#17110c]' : 'text-[#cfc2b0]'
                      }`}
                    >
                      {inst.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs text-[#b5a795]">
                  BPM
                  <input
                    type="number"
                    min={40}
                    max={160}
                    value={customBpm}
                    onChange={(e) => setCustomBpm(Math.max(40, Math.min(160, Number(e.target.value) || 80)))}
                    className="w-14 rounded-sm border border-[#d4a853]/35 bg-[#19130e] px-2 py-1 font-mono-num text-xs text-[#f6efe2]"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleCompileCustom}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  自动解指法并演奏
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          MAIN 2.5D DIGITAL TEACHER STAGE (Director Portrait + Instrument Stage)
         ==================================================================== */}
      <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
        {/* Left Wing: 2.5D Conservatory Teacher Live Director Frame */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#d4a853]/35 bg-gradient-to-b from-[#1a140f] to-[#120d0a] p-4 shadow-[0_18px_46px_rgba(4,2,1,0.6)]">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-display font-bold text-[#f6efe2]">林汐老师 · 示范席</span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 font-semibold ${
                  isPlaying
                    ? 'border border-[#34a87a]/55 bg-[#163126] text-[#9be4c5]'
                    : 'border border-[#d4a853]/35 bg-[#221912] text-[#e4c686]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isPlaying ? 'animate-pulse bg-[#5ce0a8]' : 'bg-[#d4a853]'
                  }`}
                />
                {isPlaying ? '实时演奏中' : '待命示范'}
              </span>
            </div>

            {/* Animated 2.5D Teacher Portrait with Rhythmic Beat-Sync & Breathing */}
            <div className="relative mx-auto aspect-square w-full max-w-[232px] overflow-hidden rounded-xl border border-[#d4a853]/45 bg-[#16100c] shadow-inner">
              <img
                src="/assets/teacher/linxi-portrait.webp"
                alt="林汐老师 2.5D 学院派示范形象"
                className="h-full w-full object-cover will-change-transform"
                style={{
                  transform: `translate3d(0, ${portraitNodY.toFixed(2)}px, 0) rotate(${portraitSway.toFixed(2)}deg) scale(${(1.03 + portraitBreath).toFixed(4)})`,
                  transition: isPlaying ? 'transform 60ms linear' : 'transform 220ms ease-out',
                }}
              />
              <div
                className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[#d4a853]"
                style={{ opacity: isPlaying ? 0.18 + beatPulse * 0.55 : 0.14 }}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#120d09] via-[#120d09]/70 to-transparent px-3 pb-2.5 pt-8">
                <div>
                  <div className="font-display text-xs font-bold text-[#f6efe2]">
                    {program.instrument === 'piano'
                      ? '钢琴指法示范'
                      : program.instrument === 'guitar'
                        ? '古典吉他示范'
                        : '小提琴把位与弓法示范'}
                  </div>
                  <div className="font-mono-num text-[10px] text-[#d4a853]">
                    第 {currentMeasure} / {totalMeasures} 小节 · {Math.round(program.bpm * speed)} BPM
                  </div>
                </div>
                <div className="flex items-end gap-0.5 h-4">
                  {[0.55, 0.95, 0.72, 1.0, 0.62].map((mult, idx) => (
                    <span
                      key={idx}
                      className="w-1 rounded-full bg-[#d4a853]"
                      style={{
                        height: isPlaying
                          ? `${Math.max(25, Math.min(100, (0.28 + beatPulse * 0.72) * mult * 100))}%`
                          : '24%',
                        transition: 'height 80ms ease-out',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Live Active Finger & Bow Telemetry Chips */}
            <div className="flex flex-wrap gap-1.5 min-h-[26px]">
              {activeSummaryChips.length > 0 ? (
                activeSummaryChips.map((chip) => (
                  <span
                    key={chip.id}
                    className={`rounded-sm px-2 py-0.5 font-mono-num text-[11px] font-bold ${
                      chip.highlight
                        ? 'bg-[#a62632] text-[#fff8ee]'
                        : chip.hand === 'R'
                          ? 'border border-[#d4a853]/55 bg-[#2a2015] text-[#f2d699]'
                          : 'border border-[#5fa0d8]/55 bg-[#152433] text-[#b9dbf8]'
                    }`}
                  >
                    {chip.text}
                  </span>
                ))
              ) : (
                <span className="text-[11px] text-[#8d7f6e]">点击右侧「播放精准指法示范」观察同步手型</span>
              )}
            </div>

            {/* Real-time Pedagogical Fingering Callout Box */}
            <div className="rounded-lg border border-[#d4a853]/28 bg-[#120e0b] p-3 text-xs leading-relaxed text-[#e5dac9]">
              <div className="mb-1 flex items-center gap-1.5 font-display text-[11px] font-bold text-[#d4a853]">
                <Volume2 className="h-3.5 w-3.5" /> 实时指法与弓法要点
              </div>
              <p>{activeTip}</p>
            </div>
          </div>

          <div className="mt-3 border-t border-[#d4a853]/18 pt-2.5 text-[10.5px] leading-relaxed text-[#9e907f]">
            <strong className="text-[#d4a853]">教学聚焦：</strong>
            {program.pedagogyFocus}
          </div>
        </div>

        {/* Right Main Wing: Exact Procedural Instrument & Hand Stage + Controls */}
        <div className="space-y-4">
          {/* Mode Switcher: Teacher Demo vs AI Real-Time Wait-Mode Follow-Along Judge */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#f6efe2]">{program.title}</h3>
              <p className="text-xs text-[#b5a795]">{program.subtitle}</p>
            </div>

            <div className="inline-flex rounded-md border border-[#d4a853]/45 bg-[#120e0b] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  stopFollowMicAndSim();
                  setPlayerMode('demo');
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 font-bold transition ${
                  playerMode === 'demo'
                    ? 'bg-[#d4a853] text-[#17110c]'
                    : 'text-[#cfc2b0] hover:text-[#f6efe2]'
                }`}
              >
                <Play className="h-3.5 w-3.5" /> 教师示范模式
              </button>
              <button
                type="button"
                onClick={() => {
                  stopPlayback();
                  setPlayerMode('follow');
                  resetFollowAlong();
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 font-bold transition ${
                  playerMode === 'follow'
                    ? 'bg-[#34a87a] text-[#0c1712]'
                    : 'text-[#a9d8c3] hover:text-[#f6efe2]'
                }`}
              >
                <Mic className="h-3.5 w-3.5" /> AI 逐音跟奏评判 (Wait Mode)
              </button>
            </div>
          </div>

          {/* 60fps Deterministic Instrument + Articulated Hands Canvas */}
          {program.instrument === 'piano' && pianoFrame ? (
            <PianoTeacherStage
              frame={pianoFrame}
              showFingerNumbers={showFingerNumbers}
              showNoteNames={showNoteNames}
              handFilter={handFilter}
              onKeyClick={handleStageNotePlayed}
            />
          ) : program.instrument === 'guitar' && guitarFrame ? (
            <GuitarTeacherStage
              frame={guitarFrame}
              timeSec={animTimeSec}
              showFingerNumbers={showFingerNumbers}
              handFilter={handFilter}
              onStringPluck={handleStageNotePlayed}
            />
          ) : violinFrame ? (
            <ViolinTeacherStage
              frame={violinFrame}
              timeSec={animTimeSec}
              showFingerNumbers={showFingerNumbers}
              handFilter={handFilter}
              onStringBow={handleStageNotePlayed}
            />
          ) : null}

          {/* AI Follow-Along Wait-Mode Judge Deck OR Standard Demo Transport Controls */}
          {playerMode === 'follow' ? (
            <FollowAlongControlPanel
              steps={followSteps}
              currentStepIdx={followStepIdx}
              strictness={followStrictness}
              onChangeStrictness={setFollowStrictness}
              micActive={followMicActive}
              onToggleMic={() => void handleToggleFollowMic()}
              liveDetectedMidi={followLiveMidi}
              liveCents={followLiveCents}
              liveLockPct={followLockPct}
              liveStatusText={followStatusText}
              streak={followStreak}
              lastTimingMs={followLastTimingMs}
              report={followReport}
              onPlayTargetCue={() => {
                const st = followSteps[followStepIdx];
                if (st) playInstrumentCue(st.targetMidi);
              }}
              onSkipStep={() => commitFollowStep(0, true)}
              onRestart={() => resetFollowAlong()}
              onRunSimulation={handleRunFollowSimulation}
              isSimulating={followSimulating}
            />
          ) : (
            <div className="rounded-xl border border-[#d4a853]/30 bg-[#17120e] p-4 space-y-3.5 shadow-[0_12px_28px_rgba(4,2,1,0.45)]">
            {/* Seekable Timeline Scrubber with Measure Ticks */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#a99b88]">
                <span className="font-mono-num">
                  第 {currentMeasure} 小节 · 第 {((currentBeat % program.timeSignature[0]) + 1).toFixed(1)} 拍
                </span>
                <span className="font-mono-num">
                  进度 {Math.min(100, Math.round((currentBeat / program.totalBeats) * 100))}%（点击任意位置定格查指法）
                </span>
              </div>
              <div
                role="slider"
                aria-label="示范演奏进度条"
                aria-valuemin={0}
                aria-valuemax={program.totalBeats}
                aria-valuenow={Number(currentBeat.toFixed(2))}
                onClick={handleScrub}
                className="relative h-2.5 w-full cursor-pointer overflow-hidden rounded-full bg-[#292018]"
              >
                <div
                  className="h-full bg-gradient-to-r from-[#b88934] via-[#d4a853] to-[#f4d794]"
                  style={{ width: `${Math.min(100, (currentBeat / program.totalBeats) * 100)}%` }}
                />
                {Array.from({ length: totalMeasures - 1 }, (_, i) => i + 1).map((m) => (
                  <div
                    key={m}
                    className="pointer-events-none absolute top-0 h-full w-px bg-[#0e0a07]/80"
                    style={{ left: `${((m * program.timeSignature[0]) / program.totalBeats) * 100}%` }}
                  />
                ))}
              </div>
            </div>

            {/* Primary Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#d4a853] px-5 py-2 text-xs font-bold text-[#17110c] shadow hover:bg-[#e5be70]"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                  {isPlaying ? '暂停定格看手型' : '播放精准指法示范'}
                </button>
                <button
                  type="button"
                  onClick={() => resetToBeat(0, false)}
                  title="回到第 1 拍"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/35 bg-[#120e0b] px-3 py-2 text-xs text-[#e5dac9] hover:border-[#d4a853]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> 归零
                </button>
                <button
                  type="button"
                  onClick={() => setLoopEnabled((l) => !l)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-2 text-xs font-medium ${
                    loopEnabled
                      ? 'border-[#d4a853]/65 bg-[#2a1f16] text-[#f2d699]'
                      : 'border-[#d4a853]/25 bg-[#120e0b] text-[#9e907f]'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" /> 循环
                </button>
                <button
                  type="button"
                  onClick={() => setMetronomeOn((m) => !m)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-2 text-xs font-medium ${
                    metronomeOn
                      ? 'border-[#34a87a]/65 bg-[#163126] text-[#a9ebcf]'
                      : 'border-[#d4a853]/25 bg-[#120e0b] text-[#9e907f]'
                  }`}
                >
                  节拍器：{metronomeOn ? '开' : '关'}
                </button>
              </div>

              {/* Speed Selector & Hand Isolation */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-sm border border-[#d4a853]/30 bg-[#120e0b] p-0.5 text-[11px]">
                  <span className="px-2 text-[#9e907f]">倍速</span>
                  {SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`cursor-pointer rounded-sm px-2 py-1 font-mono-num font-bold transition ${
                        speed === sp ? 'bg-[#d4a853] text-[#17110c]' : 'text-[#cfc2b0] hover:text-[#f6efe2]'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center rounded-sm border border-[#d4a853]/30 bg-[#120e0b] p-0.5 text-[11px]">
                  <Hand className="mx-1.5 h-3.5 w-3.5 text-[#d4a853]" />
                  {handFilterLabels.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setHandFilter(h.id)}
                      className={`cursor-pointer rounded-sm px-2 py-1 font-semibold transition ${
                        handFilter === h.id ? 'bg-[#d4a853] text-[#17110c]' : 'text-[#cfc2b0] hover:text-[#f6efe2]'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowFingerNumbers((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-1.5 text-[11px] font-medium ${
                    showFingerNumbers
                      ? 'border-[#d4a853]/55 bg-[#221912] text-[#f2d699]'
                      : 'border-[#d4a853]/25 bg-[#120e0b] text-[#9e907f]'
                  }`}
                >
                  <Eye className="h-3 w-3" /> 指法号
                </button>
                {program.instrument === 'piano' && (
                  <button
                    type="button"
                    onClick={() => setShowNoteNames((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-1.5 text-[11px] font-medium ${
                      showNoteNames
                        ? 'border-[#d4a853]/55 bg-[#221912] text-[#f2d699]'
                        : 'border-[#d4a853]/25 bg-[#120e0b] text-[#9e907f]'
                    }`}
                  >
                    音名
                  </button>
                )}
              </div>
            </div>
          </div>
          )}
        </div>
      </div>

      {/* Synchronized Henle-Urtext Sheet Music Playhead */}
      {staffSyncData.notes.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#b5a795]">
            <span>
              <strong className="font-display text-[#f6efe2]">同步典藏五线谱与指法游标</strong>（点击任意音符可瞬间跳转定格该拍手型）
            </span>
            <span className="font-mono-num text-[11px] text-[#d4a853]">
              红色圈注 = 关键穿指 / 跨指 / 大横按 / 把位换把技术点
            </span>
          </div>
          <StaffNotation
            notes={staffSyncData.notes}
            timeSignature={program.timeSignature}
            activeIndex={staffSyncData.activeIdx}
            showSolfege={false}
            height={176}
            editionTitle={`${program.title} · 指法标定谱`}
            tempoText={`♩ = ${Math.round(program.bpm * speed)} (${speed}x)`}
            onNoteClick={(note, idx) => {
              const ev = staffSyncData.rawEvents[idx];
              if (ev) {
                resetToBeat(ev.startBeat, false);
                if (program.instrument === 'piano') {
                  pianoSynth.playNote(ev.midi, 0.85, 0, 0.78, 'piano');
                } else if (program.instrument === 'guitar') {
                  pianoSynth.playGuitarNote(ev.midi, 1.15, 0, 0.78);
                } else {
                  pianoSynth.playViolinNote(ev.midi, 0.95, 0, 0.78, 'detache');
                }
              } else {
                pianoSynth.playNote(note.midi, 0.8, 0, 0.75);
              }
            }}
          />
        </div>
      )}
    </div>
  );
};
