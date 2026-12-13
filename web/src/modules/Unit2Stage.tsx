import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Mic,
  Play,
  Sparkles,
  TrendingUp,
  Volume2,
  Wand2,
} from 'lucide-react';
import { BrassPitchGauge } from '../components/BrassPitchGauge';
import { EmbeddedTeacherDemo } from '../components/EmbeddedTeacherDemo';
import { IntervalEarBench } from '../components/IntervalEarBench';
import { NoteGlyph } from '../components/NoteGlyph';
import { PianoTeacherStage } from '../components/PianoTeacherStage';
import { RadarChart } from '../components/RadarChart';
import { RhythmDictationBench } from '../components/RhythmDictationBench';
import { SightSingingPhraseBench } from '../components/SightSingingPhraseBench';
import { StaffFlashcardBench } from '../components/StaffFlashcardBench';
import { StaffNotation } from '../components/StaffNotation';
import { LESSON_COURSES } from '../data/grade1LessonScripts';
import {
  EP07_BEAT4_TEACHER_DEMOS,
  EP07_FLASHCARD_SEQ,
  EP08_BEAT4_TEACHER_DEMOS,
  EP09_BEAT4_TEACHER_DEMOS,
  EP09_FIRST_SIGHT_PHRASE,
  EP09_FLASHCARD_SEQ,
  EP10_BEAT4_TEACHER_DEMOS,
  EP10_INTERVAL_TRIALS,
  EP11_BEAT4_TEACHER_DEMOS,
  EP11_INTERVAL_TRIALS,
  EP11_PLAY_SING_TARGET,
  EP12_BEAT4_TEACHER_DEMOS,
  EP12_MIDTERM_FLASHCARD_SEQ,
  EP12_MIDTERM_INTERVAL_TRIALS,
  EP12_MIDTERM_SIGHT_PHRASE,
} from '../data/grade1Unit2Scripts';
import { pianoSynth } from '../engine/audioSynth';
import { centsBetweenFreqAndMidi, midiToNoteName } from '../engine/musicTheory';
import type { EpisodeAudioKey } from '../engine/narrationPlayer';
import { detectPitchYIN } from '../engine/pitchDetector';
import { evaluatePianoFrame, type TeacherScoreProgram } from '../engine/teacherPlayerEngine';
import {
  computeSemesterMidtermDossier,
  EP08_DICTATION_PATTERNS,
  EP12_MIDTERM_DICTATION_PATTERN,
  evaluateEighthSubdivisionTaps,
  type EighthEvennessReport,
  type FlashcardReport,
  type IntervalQuizReport,
  type SightPhraseReport,
} from '../engine/unit2Drills';

export type Unit2LessonKey = 'ep07' | 'ep08' | 'ep09' | 'ep10' | 'ep11' | 'ep12';

interface Unit2StageProps {
  activeLesson: Unit2LessonKey;
  beatIdx: number;
  isPlaying: boolean;
  completedBeats: Record<number, boolean>;
  markBeatDone: (idx: number) => void;
  goToBeat: (nextIdx: number, startNarration?: boolean) => void;
  switchLesson: (lesson: EpisodeAudioKey, autoPlay?: boolean) => void;
  onCourseTelemetry?: (jndCents: number, radarPitchScore: number) => void;
  onJumpToLab?: (tab: 'sight' | 'ear' | 'curriculum' | 'teacher') => void;
  onShowAllLessons: () => void;
  onRestartCourse: () => void;
}

const EMPTY_PIANO_PROG: TeacherScoreProgram = {
  id: 'u2-piano-pad',
  title: '三角钢琴',
  subtitle: '',
  instrument: 'piano',
  gradeTag: 'G1 U2',
  bpm: 80,
  timeSignature: [4, 4],
  totalBeats: 4,
  teacherIntro: '',
  pedagogyFocus: '',
  pianoEvents: [],
};

/**
 * Interactive conservatory centre-stage renderer for Grade 1 Unit 2 (Lessons 07–12):
 * Treble Staff Fixed-Do Reflexes (c1-g1), Eighth-Note Dictation, First Unaccompanied Sight-Singing,
 * 3:2 Pure Fifth Physical Resonance, 5:4 Major Third Five-Finger Play-Sing & Midterm Progress Dossier.
 */
export const Unit2Stage: React.FC<Unit2StageProps> = ({
  activeLesson,
  beatIdx,
  markBeatDone,
  goToBeat,
  switchLesson,
  onCourseTelemetry,
  onJumpToLab,
  onShowAllLessons,
  onRestartCourse,
}) => {
  const course = LESSON_COURSES[activeLesson];
  const [hookMsg, setHookMsg] = useState<string | null>(null);

  // Ep07 states
  const [ep07StaffClicked, setEp07StaffClicked] = useState<number[]>([]);
  const [ep07PianoClicked, setEp07PianoClicked] = useState<number[]>([]);
  const [ep07FlashReport, setEp07FlashReport] = useState<FlashcardReport | null>(null);
  const [ep07ContourActive, setEp07ContourActive] = useState<number | null>(null);

  // Ep08 states (Eighth-note tap evenness & beaming check)
  const [ep08TapActive, setEp08TapActive] = useState(false);
  const [ep08TapTimes, setEp08TapTimes] = useState<number[]>([]);
  const [ep08TapReport, setEp08TapReport] = useState<EighthEvennessReport | null>(null);
  const [ep08PulseIdx, setEp08PulseIdx] = useState<number | null>(null);
  const [ep08DictAcc, setEp08DictAcc] = useState<number | null>(null);
  const ep08TimersRef = useRef<number[]>([]);

  // Ep09 states (f1/g1 dual anchor, 10-round flashcard, first unaccompanied sight-singing)
  const [ep09Anchored, setEp09Anchored] = useState<number[]>([]);
  const [ep09FlashReport, setEp09FlashReport] = useState<FlashcardReport | null>(null);
  const [ep09SightReport, setEp09SightReport] = useState<SightPhraseReport | null>(null);

  // Ep10 states (2/3 string length 3:2 pure 5th resonance + c1->g1 unaccompanied singing target)
  const [ep10RatioPct, setEp10RatioPct] = useState<number>(85);
  const [ep10LockedFifth, setEp10LockedFifth] = useState<boolean>(false);
  const [ep10EarReport, setEp10EarReport] = useState<IntervalQuizReport | null>(null);
  const [ep10Cents, setEp10Cents] = useState<number | null>(null);
  const [ep10Hz, setEp10Hz] = useState<number | null>(null);
  const [ep10HoldPct, setEp10HoldPct] = useState<number>(0);
  const [ep10VocalMsg, setEp10VocalMsg] = useState<string | null>(null);
  const [ep10Listening, setEp10Listening] = useState<boolean>(false);
  const micRafRef = useRef<number | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);

  // Ep11 states (C-E-G triad stack + 7-note 5-finger play-sing)
  const [ep11EarReport, setEp11EarReport] = useState<IntervalQuizReport | null>(null);
  const [ep11TriadFound, setEp11TriadFound] = useState<number[]>([]);
  const [ep11PlayStep, setEp11PlayStep] = useState<number>(0);
  const [ep11PlayMsg, setEp11PlayMsg] = useState<string | null>(null);

  // Ep12 Semester 1 Midterm Exam telemetry
  const [ep12Flash, setEp12Flash] = useState<FlashcardReport | null>(null);
  const [ep12Ear, setEp12Ear] = useState<IntervalQuizReport | null>(null);
  const [ep12DictAcc, setEp12DictAcc] = useState<number | null>(null);
  const [ep12Sight, setEp12Sight] = useState<SightPhraseReport | null>(null);

  const stopMicAndTimers = useCallback(() => {
    ep08TimersRef.current.forEach((t) => window.clearTimeout(t));
    ep08TimersRef.current = [];
    if (micRafRef.current !== null) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close();
      micCtxRef.current = null;
    }
    setEp10Listening(false);
  }, []);

  useEffect(() => {
    setHookMsg(null);
    stopMicAndTimers();
  }, [activeLesson, beatIdx, stopMicAndTimers]);

  useEffect(() => stopMicAndTimers, [stopMicAndTimers]);

  // Ep08 Beat 1: Ta · Ti-Ti · Ti-Ti · Ta expected beat timestamps (6 taps over 4 beats at 76 BPM)
  const EP08_EXPECTED_BEATS = useMemo(() => [0, 1, 1.5, 2, 2.5, 3], []);

  const startEp08TapDrill = () => {
    stopMicAndTimers();
    setEp08TapTimes([]);
    setEp08TapReport(null);
    setEp08TapActive(true);
    const bpm = 76;
    const beatSec = 60 / bpm;

    // 2-beat count-in + 4-beat pattern guide
    for (let i = 0; i < 6; i += 1) {
      const isDown = i % 2 === 0;
      pianoSynth.playNote(isDown ? 76 : 64, 0.06, i * beatSec, i < 2 ? 0.78 : 0.45, 'woodblock');
      const t = window.setTimeout(() => setEp08PulseIdx(i), i * beatSec * 1000);
      ep08TimersRef.current.push(t);
    }
    const doneT = window.setTimeout(() => {
      setEp08PulseIdx(null);
      setEp08TapActive(false);
    }, 6.6 * beatSec * 1000);
    ep08TimersRef.current.push(doneT);
  };

  const registerEp08Tap = useCallback(() => {
    if (!ep08TapActive) return;
    const now = performance.now();
    pianoSynth.playNote(67, 0.16, 0, 0.72, 'piano');
    setEp08TapTimes((prev) => {
      const next = [...prev, now];
      if (next.length >= EP08_EXPECTED_BEATS.length) {
        const res = evaluateEighthSubdivisionTaps(EP08_EXPECTED_BEATS, next, 76);
        setEp08TapReport(res);
        setEp08TapActive(false);
        if (res.passed) markBeatDone(1);
      }
      return next;
    });
  }, [EP08_EXPECTED_BEATS, ep08TapActive, markBeatDone]);

  const simulateEp08EvenTap = () => {
    stopMicAndTimers();
    const beatMs = 60000 / 76;
    const base = performance.now();
    const simTaps = EP08_EXPECTED_BEATS.map((b, i) => base + b * beatMs + [0, 8, -10, 12, -7, 9][i]);
    const res = evaluateEighthSubdivisionTaps(EP08_EXPECTED_BEATS, simTaps, 76);
    setEp08TapTimes(simTaps);
    setEp08TapReport(res);
    setEp08TapActive(false);
    // Audition exact Ta · Ti-Ti · Ti-Ti · Ta playback
    EP08_EXPECTED_BEATS.forEach((b) => pianoSynth.playNote(67, 0.25, b * (60 / 76), 0.74, 'piano'));
    if (res.passed) markBeatDone(1);
  };

  // Ep10 Beat 3: Pure 5th (c1 -> g1, 392.0 Hz) unaccompanied singing check
  const handleStartEp10FifthMic = async () => {
    stopMicAndTimers();
    setEp10HoldPct(0);
    setEp10VocalMsg('听清低音 c1 (261.6 Hz)，闭嘴默唱纯五度高音 g1 (392.0 Hz)，随后开口稳稳唱准 g1！');
    pianoSynth.playNote(60, 1.0, 0.05, 0.78, 'piano');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const ctx = new AudioContext();
      micCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setEp10Listening(true);

      let holdMs = 0;
      let lastTs = performance.now();

      const loop = (now: number) => {
        const dt = Math.min(80, now - lastTs);
        lastTs = now;
        analyser.getFloatTimeDomainData(buf);
        const det = detectPitchYIN(buf, ctx.sampleRate, { threshold: 0.16, rmsMin: 0.015 });
        if (det && det.confidence >= 0.72) {
          const cents = centsBetweenFreqAndMidi(det.frequency, 67);
          if (Math.abs(cents) < 250) {
            setEp10Cents(Math.round(cents));
            setEp10Hz(det.frequency);
            if (Math.abs(cents) <= 28) {
              holdMs += dt;
              const pct = Math.min(100, Math.round((holdMs / 850) * 100));
              setEp10HoldPct(pct);
              if (pct >= 100) {
                stopMicAndTimers();
                setEp10VocalMsg('★ 构唱成功！你无伴奏精准命中纯五度 g1 (392.0 Hz)，3:2 内听觉音高桥梁已建立！');
                markBeatDone(3);
                return;
              }
            }
          }
        }
        micRafRef.current = requestAnimationFrame(loop);
      };
      micRafRef.current = requestAnimationFrame(loop);
    } catch {
      setEp10VocalMsg('未开启麦克风权限——点击「无麦演练：精准构唱 g1」即可体验纯五度校音锁定！');
    }
  };

  const handleSimulateEp10Fifth = () => {
    stopMicAndTimers();
    setEp10HoldPct(0);
    pianoSynth.playNote(60, 0.7, 0.02, 0.76, 'piano');
    pianoSynth.playViolinNote(67, 1.3, 0.85, 0.74, 'legato');
    const startTs = performance.now() + 820;
    const step = (now: number) => {
      if (now < startTs) {
        micRafRef.current = requestAnimationFrame(step);
        return;
      }
      const t = Math.min(1, (now - startTs) / 1000);
      const c = Math.round(Math.sin(t * Math.PI * 2.5) * 5 + 3);
      setEp10Cents(c);
      setEp10Hz(392.0 * Math.pow(2, c / 1200));
      setEp10HoldPct(Math.round(t * 100));
      if (t < 1) {
        micRafRef.current = requestAnimationFrame(step);
      } else {
        setEp10VocalMsg('★ 构唱成功！先听 c1 (261.6 Hz) 后无伴奏稳锁 g1 (392.7 Hz，仅 +3¢)，达到央音附小构唱标准！');
        markBeatDone(3);
      }
    };
    micRafRef.current = requestAnimationFrame(step);
  };

  // Interactive highlighted piano frame for Ep07 Beat 1, Ep09 Beat 0 & Ep11 Beat 3
  const interactivePianoFrame = useMemo(() => {
    const base = evaluatePianoFrame(EMPTY_PIANO_PROG, 0, 'both');
    if (activeLesson === 'ep07' && beatIdx === 1) {
      ep07PianoClicked.forEach((m) => base.pressedMidis.set(m, { hand: 'R', finger: 1, pressAmount: 1 }));
    } else if (activeLesson === 'ep09' && beatIdx === 0) {
      ep09Anchored.forEach((m) => base.pressedMidis.set(m, { hand: 'R', finger: 4, pressAmount: 1 }));
    } else if (activeLesson === 'ep11' && beatIdx === 3 && ep11PlayStep < EP11_PLAY_SING_TARGET.length) {
      const target = EP11_PLAY_SING_TARGET[ep11PlayStep];
      base.pressedMidis.set(target.midi, {
        hand: 'R',
        finger: target.finger,
        pressAmount: 0.9,
      });
    }
    return base;
  }, [activeLesson, beatIdx, ep07PianoClicked, ep09Anchored, ep11PlayStep]);

  // Ep12 Semester 1 Midterm Dossier (real-time computed from all 3 exam stations)
  const ep12Dossier = useMemo(
    () =>
      computeSemesterMidtermDossier({
        flashcardAccuracyPct: ep12Flash?.accuracyPct ?? 92,
        flashcardAvgMs: ep12Flash?.avgReactionMs ?? 1720,
        intervalAccuracyPct: ep12Ear?.accuracyPct ?? 90,
        dictationAccuracyPct: ep12DictAcc ?? 94,
        sightAccuracyPct: ep12Sight?.accuracyPct ?? 88,
        sightRmsCents: ep12Sight?.rmsCents ?? 13,
      }),
    [ep12DictAcc, ep12Ear, ep12Flash, ep12Sight],
  );

  // ============================================================================
  // LESSON 07: Treble G-Clef & c1-d1-e1 Fixed-Do Reflexes
  // ============================================================================
  if (activeLesson === 'ep07') {
    if (beatIdx === 0) {
      return (
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-base font-bold text-[#f6efe2]">
                破译历史密码：高音谱号（G 谱号）的螺旋圆心锁定哪一条线？
              </div>
              <div className="mt-1 text-xs text-[#b5a795]">
                提示：高音谱号由古老花体字母 G 演变而来，它围绕着代表 Sol (G) 的基准线盘旋画出！
              </div>
            </div>
            <button
              type="button"
              onClick={() => pianoSynth.playNote(67, 1.1, 0, 0.78, 'piano')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#221912] px-3 py-1.5 text-xs font-semibold text-[#e4c686]"
            >
              <Volume2 className="h-3.5 w-3.5" /> 听 G 谱号锚点音 g1
            </button>
          </div>

          <StaffNotation
            notes={[{ midi: 67, beats: 4, measure: 1, label: 'G 锚点？', highlight: 'active' }]}
            timeSignature={[4, 4]}
            showSolfege={false}
            height={146}
            editionTitle="仔细观察高音谱号螺旋圆心穿过的五线谱楼层"
          />

          <div className="grid gap-2.5 sm:grid-cols-4">
            {[
              { id: '1', label: '第一线（最底线）', ok: false },
              { id: '2', label: '第二线（从下往上第 2 条）', ok: true },
              { id: '3', label: '第三线（正中线）', ok: false },
              { id: '4', label: '第四线', ok: false },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  pianoSynth.playNote(opt.ok ? 67 : 62, 0.75, 0, 0.76, 'piano');
                  if (opt.ok) {
                    setHookMsg('★ 完全正确！高音谱号的螺旋圆心死死锁定「第二线 g1 (Sol)」，所有其他音高都以它为坐标推算！');
                    markBeatDone(0);
                  } else {
                    setHookMsg('再放大看谱号大肚子的正圆心——从最底下那条线往上数，它刚好抱住了第 2 条线！');
                  }
                }}
                className="cursor-pointer rounded-lg border border-[#d4a853]/35 bg-[#1c1510] px-3 py-3 text-xs font-bold text-[#f6efe2] hover:border-[#d4a853] hover:bg-[#2a1f16]"
              >
                {opt.label}
              </button>
            ))}
          </div>
          {hookMsg && <div className="rounded-md border border-[#d4a853]/40 bg-[#1e1711] px-3.5 py-2.5 text-xs text-[#f2d89f]">{hookMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 1) {
      const targetMidis = [60, 62, 64];
      const allFound =
        targetMidis.every((m) => ep07StaffClicked.includes(m)) &&
        targetMidis.every((m) => ep07PianoClicked.includes(m));
      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-display text-sm font-bold text-[#f6efe2]">
              任务：依次点击宣纸上 c1、d1、e1（{ep07StaffClicked.length}/3），并在下方钢琴按亮对应三键（{ep07PianoClicked.length}/3）
            </span>
            {allFound && <span className="font-bold text-[#6fd0a7]">✓ 三音门牌谱键联动完成！</span>}
          </div>

          <StaffNotation
            notes={[
              { midi: 60, beats: 1, measure: 1, label: ep07StaffClicked.includes(60) ? '✓ c1' : '下加一线', status: ep07StaffClicked.includes(60) ? 'accurate' : undefined, highlight: ep07StaffClicked.includes(60) ? 'tonic' : 'active' },
              { midi: 62, beats: 1, measure: 1, label: ep07StaffClicked.includes(62) ? '✓ d1' : '下加一间', status: ep07StaffClicked.includes(62) ? 'accurate' : undefined },
              { midi: 64, beats: 2, measure: 1, label: ep07StaffClicked.includes(64) ? '✓ e1' : '第一线', status: ep07StaffClicked.includes(64) ? 'accurate' : undefined },
            ]}
            timeSignature={[4, 4]}
            showSolfege={false}
            height={146}
            editionTitle="点击三个音符听声并建立线间位置直觉"
            onNoteClick={(note) => {
              pianoSynth.playNote(note.midi, 0.85, 0, 0.78, 'piano');
              const nextStaff = ep07StaffClicked.includes(note.midi) ? ep07StaffClicked : [...ep07StaffClicked, note.midi];
              setEp07StaffClicked(nextStaff);
              if (targetMidis.every((m) => nextStaff.includes(m)) && targetMidis.every((m) => ep07PianoClicked.includes(m))) {
                markBeatDone(1);
              }
            }}
          />

          <PianoTeacherStage
            frame={interactivePianoFrame}
            showFingerNumbers={false}
            showNoteNames={true}
            onKeyClick={(midi) => {
              pianoSynth.playNote(midi, 0.85, 0, 0.78, 'piano');
              if (targetMidis.includes(midi)) {
                const nextP = ep07PianoClicked.includes(midi) ? ep07PianoClicked : [...ep07PianoClicked, midi];
                setEp07PianoClicked(nextP);
                setHookMsg(`✓ 在钢琴上精准找到 ${midiToNoteName(midi)}！`);
                if (targetMidis.every((m) => ep07StaffClicked.includes(m)) && targetMidis.every((m) => nextP.includes(m))) {
                  markBeatDone(1);
                }
              } else {
                setHookMsg(`按响了 ${midiToNoteName(midi)}——本关请锁定中央 c1、d1、e1 这三个紧邻白键！`);
              }
            }}
          />
          {hookMsg && <div className="text-xs text-[#e4c686]">{hookMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 2) {
      return (
        <StaffFlashcardBench
          title="c1 / d1 / e1 固定调 3 秒限时闪卡反射台"
          subtitle="严禁标简谱：盯住下加一线(c1)、下加一间(d1)、第一线(e1)在 3 秒内瞬间点击唱名"
          notePool={[60, 62, 64]}
          sequence={EP07_FLASHCARD_SEQ}
          onComplete={(rep) => {
            setEp07FlashReport(rep);
            if (rep.passed) markBeatDone(2);
          }}
        />
      );
    }

    if (beatIdx === 3) {
      const contour = [60, 62, 64, 62, 64, 62, 60];
      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-[#f6efe2]">c1–d1–e1 级进线条追踪</div>
              <div className="text-xs text-[#b5a795]">点击「播放并追踪」，双眼紧随光标用嘴默读固定唱名 Do-Re-Mi-Re-Mi-Re-Do！</div>
            </div>
            <button
              type="button"
              onClick={() => {
                pianoSynth.playMelody(
                  contour.map((midi, i) => ({ midi, beats: i === contour.length - 1 ? 2 : 1 })),
                  84,
                  (idx) => setEp07ContourActive(idx),
                  () => {
                    setEp07ContourActive(null);
                    markBeatDone(3);
                  },
                );
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> 播放并追踪级进线条
            </button>
          </div>
          <StaffNotation
            notes={contour.map((midi, idx) => ({
              midi,
              beats: idx === contour.length - 1 ? 2 : 1,
              measure: idx < 4 ? 1 : 2,
            }))}
            timeSignature={[4, 4]}
            activeIndex={ep07ContourActive}
            showSolfege={false}
            height={160}
            editionTitle="无简谱级进视读练习（4/4 拍）"
            onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.8, 0, 0.75, 'piano')}
          />
        </div>
      );
    }

    if (beatIdx === 4) {
      return (
        <div className="mx-auto w-full max-w-4xl">
          <EmbeddedTeacherDemo
            demos={EP07_BEAT4_TEACHER_DEMOS}
            challengeBadge="眼睛看谱不低头 · 右手 1-2-3 指"
            onStudentKeyClick={() => markBeatDone(4)}
          />
        </div>
      );
    }

    return (
      <Unit2CompletionSeal
        lessonNum={7}
        title="告别简谱第一枚火漆印章 · G 谱号与 c1–e1 达标"
        summary={
          ep07FlashReport
            ? `3 秒限时无简谱闪卡准确率 ${ep07FlashReport.accuracyPct}%（平均反应 ${(ep07FlashReport.avgReactionMs / 1000).toFixed(2)}s），已迈出固定调直读第一步！`
            : '已完成高音谱号第二线锚点破译与 c1–d1–e1 谱键双联动，正式告别简谱拐杖。'
        }
        nextLesson="ep08"
        nextLabel="进入第 08 课：八分音符与节奏听记 →"
        switchLesson={switchLesson}
        onShowAllLessons={onShowAllLessons}
        onRestartCourse={onRestartCourse}
      />
    );
  }

  // ============================================================================
  // LESSON 08: Eighth-Note Subdivision & 2-Bar Rhythm Dictation
  // ============================================================================
  if (activeLesson === 'ep08') {
    if (beatIdx === 0) {
      return (
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-6 space-y-4">
          <div className="font-display text-base font-bold text-[#f6efe2]">
            盲听挑战：哪一段把 1 拍精准切成了「哒哒」双八分均分型？
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#d4a853]/30 bg-[#1a140f] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#f6efe2]">节奏样本 A</span>
                <button
                  type="button"
                  onClick={() => {
                    pianoSynth.stopAll();
                    [0, 1, 2, 3].forEach((b) => pianoSynth.playNote(64, 0.48, b * 0.65, 0.76, 'piano'));
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-sm bg-[#d4a853] px-3 py-1.5 text-xs font-bold text-[#17110c]"
                >
                  <Volume2 className="h-3.5 w-3.5" /> 听样本 A
                </button>
              </div>
              <button
                type="button"
                onClick={() => setHookMsg('样本 A 每一拍只有一个稳步四分音符（Ta · Ta | Ta · Ta），再听样本 B 感受被切开的两半拍！')}
                className="w-full cursor-pointer rounded-sm border border-[#d4a853]/35 py-2 text-xs font-semibold text-[#e5dac9] hover:border-[#d4a853]"
              >
                选 A：包含双八分切分
              </button>
            </div>
            <div className="rounded-lg border border-[#d4a853]/30 bg-[#1a140f] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#f6efe2]">节奏样本 B</span>
                <button
                  type="button"
                  onClick={() => {
                    pianoSynth.stopAll();
                    [0, 1, 1.5, 2, 2.5, 3].forEach((b) => pianoSynth.playNote(67, 0.25, b * 0.65, 0.78, 'piano'));
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-sm bg-[#d4a853] px-3 py-1.5 text-xs font-bold text-[#17110c]"
                >
                  <Volume2 className="h-3.5 w-3.5" /> 听样本 B
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHookMsg('★ 答得太准！样本 B 在第 2、3 拍把一拍对半切成了均匀的「Ti-Ti」两个八分音符！');
                  markBeatDone(0);
                }}
                className="w-full cursor-pointer rounded-sm border border-[#d4a853]/35 py-2 text-xs font-semibold text-[#e5dac9] hover:border-[#d4a853]"
              >
                选 B：包含双八分切分
              </button>
            </div>
          </div>
          {hookMsg && <div className="rounded-md border border-[#d4a853]/40 bg-[#1e1711] px-3.5 py-2.5 text-xs text-[#f2d89f]">{hookMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 1) {
      return (
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-[#f6efe2]">双八分 50% : 50% 均匀度实时敲击台</div>
              <div className="text-xs text-[#b5a795]">2 拍木鱼预备拍后，依次敲出「Ta · Ti-Ti | Ti-Ti · Ta」（共 6 下）</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={startEp08TapDrill}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-3.5 py-2 text-xs font-bold text-[#17110c]"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> 开始节拍实测
              </button>
              <button
                type="button"
                onClick={simulateEp08EvenTap}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/55 bg-[#132920] px-3 py-2 text-xs font-semibold text-[#b2edd4]"
              >
                <Wand2 className="h-3.5 w-3.5" /> 示范标准均分
              </button>
            </div>
          </div>

          <div className="urtext-sheet grid grid-cols-4 gap-2 rounded-lg border border-[#c9b898] p-3 text-center">
            {[
              { kind: 'quarter' as const, label: 'Ta (1拍)', pulseBeat: 2 },
              { kind: 'eighth-pair' as const, label: 'Ti-Ti (½+½)', pulseBeat: 3 },
              { kind: 'eighth-pair' as const, label: 'Ti-Ti (½+½)', pulseBeat: 4 },
              { kind: 'quarter' as const, label: 'Ta (1拍)', pulseBeat: 5 },
            ].map((item, idx) => (
              <div
                key={idx}
                className={`flex flex-col items-center rounded-md border py-2.5 ${
                  ep08PulseIdx === item.pulseBeat
                    ? 'border-[#a62632] bg-[#f7e7c4] shadow'
                    : 'border-[#d3c3a6] bg-[#fffaf0]'
                }`}
              >
                <NoteGlyph kind={item.kind} className="h-8 w-9 text-[#1d1713]" />
                <span className="mt-1 text-[11px] font-bold text-[#4a3a2a]">{item.label}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={!ep08TapActive}
            onClick={registerEp08Tap}
            className="w-full cursor-pointer rounded-lg border-2 border-[#d4a853]/65 bg-gradient-to-b from-[#2b2016] to-[#19120c] py-5 font-display text-sm font-bold text-[#f6efe2] shadow active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {ep08TapActive
              ? `点击此处均匀敲击（已敲 ${ep08TapTimes.length} / 6 下）`
              : '先点右上角「开始节拍实测」，2 拍预备木鱼后开始敲击'}
          </button>

          {ep08TapReport && (
            <div
              className={`rounded-md border px-3.5 py-2.5 text-xs ${
                ep08TapReport.passed
                  ? 'border-[#34a87a]/55 bg-[#12261d] text-[#c3f2dc]'
                  : 'border-[#c43140]/55 bg-[#2a1316] text-[#f8c1c7]'
              }`}
            >
              {ep08TapReport.feedback}
            </div>
          )}
        </div>
      );
    }

    if (beatIdx === 2) {
      return (
        <RhythmDictationBench
          patterns={EP08_DICTATION_PATTERNS}
          bpm={82}
          onAllSolved={(st) => {
            setEp08DictAcc(st.accuracyPct);
            markBeatDone(2);
          }}
        />
      );
    }

    if (beatIdx === 3) {
      return (
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-6 space-y-4">
          <div className="font-display text-base font-bold text-[#f6efe2]">
            总谱音值组合法辨别：2/4 拍中哪一种双八分写法是专业出版标准？
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                pianoSynth.playNote(67, 0.35, 0, 0.78, 'piano');
                setHookMsg('★ 正确！把同一拍内的两个八分音符用平直符杠（Beam）连成一组，演奏家 0.1 秒就能看清拍点！');
                markBeatDone(3);
              }}
              className="urtext-sheet flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-[#bfa989] p-4 hover:border-[#8f5a12]"
            >
              <div className="flex items-center gap-4 text-[#1d1713]">
                <NoteGlyph kind="eighth-pair" className="h-10 w-12" />
                <NoteGlyph kind="quarter" className="h-10 w-10" />
              </div>
              <div className="text-xs font-bold text-[#1d1713]">写法 A：按拍连杠分组（音值组合法）</div>
            </button>
            <button
              type="button"
              onClick={() => setHookMsg('独立符尾写法在器乐总谱中极难快速辨认拍点！专业谱面总是按拍用符杠（Beam）连成组。')}
              className="urtext-sheet flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-[#bfa989] p-4 hover:border-[#8f5a12]"
            >
              <div className="flex items-center gap-2 text-[#1d1713]">
                <NoteGlyph kind="eighth" className="h-10 w-8" />
                <NoteGlyph kind="eighth" className="h-10 w-8" />
                <NoteGlyph kind="quarter" className="h-10 w-10" />
              </div>
              <div className="text-xs font-bold text-[#1d1713]">写法 B：全部拆散成孤立小旗帜</div>
            </button>
          </div>
          {hookMsg && <div className="rounded-md border border-[#d4a853]/40 bg-[#1e1711] px-3.5 py-2.5 text-xs text-[#f2d89f]">{hookMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 4) {
      return (
        <div className="mx-auto w-full max-w-4xl">
          <EmbeddedTeacherDemo
            demos={EP08_BEAT4_TEACHER_DEMOS}
            challengeBadge="双八分 50%:50% 均分跑动"
            onStudentKeyClick={() => markBeatDone(4)}
          />
        </div>
      );
    }

    return (
      <Unit2CompletionSeal
        lessonNum={8}
        title="节奏听记入门通关 · 八分音符均分型达标"
        summary={
          ep08DictAcc !== null
            ? `2/4 拍 2 小节节奏听写平均准确率 ${ep08DictAcc}%，已掌握双八分均分与标准符杠组合规范！`
            : '已完成双八分 50%:50% 均分检验与 2 小节节奏听记演练。'
        }
        nextLesson="ep09"
        nextLabel="进入第 09 课：首条无伴奏视唱 →"
        switchLesson={switchLesson}
        onShowAllLessons={onShowAllLessons}
        onRestartCourse={onRestartCourse}
      />
    );
  }

  // ============================================================================
  // LESSON 09: f1 & g1 Core Five-Note Closure + First Unaccompanied Sight-Singing
  // ============================================================================
  if (activeLesson === 'ep09') {
    if (beatIdx === 0) {
      const targets = [65, 67]; // f1 & g1
      const done = targets.every((m) => ep09Anchored.includes(m));
      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-display text-sm font-bold text-[#f6efe2]">
              欢迎两位楼上新邻居：请在下方钢琴点亮 第一间 f1 (Fa) 与 第二线 g1 (Sol)（{ep09Anchored.length}/2）
            </span>
            {done && <span className="font-bold text-[#6fd0a7]">✓ c1–g1 五音核心区全员集结！</span>}
          </div>
          <StaffNotation
            notes={[
              { midi: 60, beats: 1, measure: 1, label: 'c1' },
              { midi: 62, beats: 1, measure: 1, label: 'd1' },
              { midi: 64, beats: 1, measure: 1, label: 'e1' },
              { midi: 65, beats: 1, measure: 1, label: '★ 第一间 f1', status: ep09Anchored.includes(65) ? 'accurate' : undefined, highlight: ep09Anchored.includes(65) ? 'tonic' : 'active' },
              { midi: 67, beats: 4, measure: 2, label: '★ 第二线 g1', status: ep09Anchored.includes(67) ? 'accurate' : undefined, highlight: ep09Anchored.includes(67) ? 'tonic' : 'active' },
            ]}
            timeSignature={[4, 4]}
            showSolfege={false}
            height={150}
            editionTitle="五音核心区（c1–d1–e1–f1–g1）门牌全景"
            onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.8, 0, 0.78, 'piano')}
          />
          <PianoTeacherStage
            frame={interactivePianoFrame}
            showFingerNumbers={false}
            showNoteNames={true}
            onKeyClick={(midi) => {
              pianoSynth.playNote(midi, 0.85, 0, 0.78, 'piano');
              if (targets.includes(midi)) {
                const next = ep09Anchored.includes(midi) ? ep09Anchored : [...ep09Anchored, midi];
                setEp09Anchored(next);
                setHookMsg(
                  midi === 65
                    ? '✓ 点亮第一间 f1 (Fa) —— 住在大三颗黑键紧挨左边的白门！'
                    : '✓ 点亮第二线 g1 (Sol) —— 高音谱号螺旋圆心的绝对霸主！',
                );
                if (targets.every((m) => next.includes(m))) markBeatDone(0);
              } else {
                setHookMsg(`按响了 ${midiToNoteName(midi)}——快找紧挨 e1 右边的 f1 和再往右一格的 g1！`);
              }
            }}
          />
          {hookMsg && <div className="text-xs text-[#e4c686]">{hookMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 1) {
      return (
        <StaffFlashcardBench
          title="c1–g1 全五音 10 轮 3 秒极速闪卡测验"
          subtitle="五音全开放、零简谱提示：以 c1（下加一线）与 g1（第二线）为双锚点瞬时直读！"
          notePool={[60, 62, 64, 65, 67]}
          sequence={EP09_FLASHCARD_SEQ}
          onComplete={(rep) => {
            setEp09FlashReport(rep);
            if (rep.passed) markBeatDone(1);
          }}
        />
      );
    }

    if (beatIdx === 2) {
      return (
        <SightSingingPhraseBench
          title="人生第一条 4 小节无伴奏级进视唱（c1–g1 · 2/4 拍）"
          subtitle="严格遵循央/上音附小考场规程：仅给基准音 c1，全程无伴奏演唱并出红铅笔批改谱"
          phrase={EP09_FIRST_SIGHT_PHRASE}
          timeSignature={[2, 4]}
          bpm={72}
          onReport={(rep) => {
            setEp09SightReport(rep);
            if (rep.passed) {
              markBeatDone(2);
              onCourseTelemetry?.(rep.rmsCents, rep.accuracyPct);
            }
          }}
        />
      );
    }

    if (beatIdx === 3) {
      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-display text-sm font-bold text-[#f6efe2]">宣纸红铅笔逐音诊断复盘</div>
            <span className="font-mono-num text-xs text-[#e4c686]">
              {ep09SightReport
                ? `均方根误差 ±${ep09SightReport.rmsCents}¢ · 洁净命中 ${ep09SightReport.cleanNotesCount}/${ep09SightReport.totalNotes}`
                : '点击任意音符复听标准音高，巩固五音内心刻度'}
            </span>
          </div>
          <StaffNotation
            notes={EP09_FIRST_SIGHT_PHRASE.map((n, idx) => {
              const st = ep09SightReport?.noteStatuses[idx];
              return {
                midi: n.midi,
                beats: n.beats,
                measure: n.measure,
                label: st ? (st === 'correct' ? '✓' : '复听') : midiToNoteName(n.midi),
                status: st === 'correct' ? ('accurate' as const) : st ? ('error' as const) : undefined,
              };
            })}
            timeSignature={[2, 4]}
            showSolfege={false}
            height={168}
            editionTitle="点击每一个音符校准内心听觉"
            onNoteClick={(n) => {
              pianoSynth.playNote(n.midi, 0.9, 0, 0.78, 'piano');
              markBeatDone(3);
            }}
          />
        </div>
      );
    }

    if (beatIdx === 4) {
      return (
        <div className="mx-auto w-full max-w-4xl">
          <EmbeddedTeacherDemo
            demos={EP09_BEAT4_TEACHER_DEMOS}
            challengeBadge="右手 1-2-3-4-5 原位五指示范"
            onStudentKeyClick={() => markBeatDone(4)}
          />
        </div>
      );
    }

    return (
      <Unit2CompletionSeal
        lessonNum={9}
        title="人生首条无伴奏视唱里程碑印章"
        summary={`c1–g1 闪卡 ${ep09FlashReport?.accuracyPct ?? 90}%，首条 4 小节无伴奏视唱均方根误差 ±${ep09SightReport?.rmsCents ?? 12}¢，你已真正踏入专业视唱练耳大门！`}
        nextLesson="ep10"
        nextLabel="进入第 10 课：3:2 纯五度共鸣 →"
        switchLesson={switchLesson}
        onShowAllLessons={onShowAllLessons}
        onRestartCourse={onRestartCourse}
      />
    );
  }

  // ============================================================================
  // LESSON 10: 3:2 Golden Ratio Pure Fifth vs Major Second
  // ============================================================================
  if (activeLesson === 'ep10') {
    if (beatIdx === 0) {
      return (
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-6 space-y-4">
          <div className="font-display text-base font-bold text-[#f6efe2]">
            盲听辨质感：哪一组双音宽广空灵、稳如泰山（3:2 纯五度）？
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { id: 'A', label: '双音组 A', midis: [60, 62], ok: false, note: '这是大二度（c1–d1），两个邻音彼此靠近产生轻微拍频摩擦感。' },
              { id: 'B', label: '双音组 B', midis: [60, 67], ok: true, note: '★ 听感太敏锐！这是 3:2 纯五度（c1–g1），泛音高度重合，空灵又稳固！' },
            ].map((item) => (
              <div key={item.id} className="rounded-lg border border-[#d4a853]/30 bg-[#1a140f] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#f6efe2]">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      pianoSynth.stopAll();
                      pianoSynth.playNote(item.midis[0], 1.35, 0.04, 0.72, 'piano');
                      pianoSynth.playNote(item.midis[1], 1.35, 0.06, 0.72, 'piano');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-sm bg-[#d4a853] px-3 py-1.5 text-xs font-bold text-[#17110c]"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> 播放 {item.label}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHookMsg(item.note);
                    if (item.ok) markBeatDone(0);
                  }}
                  className="w-full cursor-pointer rounded-sm border border-[#d4a853]/35 py-2 text-xs font-semibold text-[#e5dac9] hover:border-[#d4a853]"
                >
                  选 {item.id}：这是 3:2 纯五度
                </button>
              </div>
            ))}
          </div>
          {hookMsg && <div className="rounded-md border border-[#d4a853]/40 bg-[#1e1711] px-3.5 py-2.5 text-xs text-[#f2d89f]">{hookMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 1) {
      const freqRatio = 100 / ep10RatioPct;
      const currentHz = 261.63 * freqRatio;
      const isAtTwoThirds = Math.abs(ep10RatioPct - 66.7) <= 2.2;

      // Dual-wave 3:2 superposition SVG path generator
      const wavePts = (cycles: number, amp: number) =>
        Array.from({ length: 121 }, (_, i) => {
          const x = 14 + (i / 120) * 532;
          const y = 48 - Math.sin((i / 120) * Math.PI * 2 * cycles) * amp;
          return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        }).join(' ');

      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-[#f6efe2]">
                2/3 弦长（66.7%）物理琴弦实验：点亮 3:2 纯五度波形重合
              </div>
              <div className="text-xs text-[#b5a795]">
                拖动下方琴码至 66.7% 位置并拨弦，观察两条声波刚好每「2 个基准波 = 3 个高音波」完美重合！
              </div>
            </div>
            <div className="font-mono-num text-xs font-bold text-[#e4c686]">
              弦长 {ep10RatioPct.toFixed(1)}% · 频率 {currentHz.toFixed(1)} Hz（{freqRatio.toFixed(2)}×）
            </div>
          </div>

          {/* Dual Wave Superposition Oscilloscope */}
          <div className="rounded-lg border border-[#d4a853]/28 bg-[#0e0a08] p-3">
            <svg viewBox="0 0 560 96" className="h-24 w-full" aria-label="3:2 纯五度双波形重合示波器">
              <line x1={14} y1={48} x2={546} y2={48} stroke="#382c22" strokeDasharray="3 3" />
              {/* Reference C1 wave: 2 full cycles */}
              <path d={wavePts(2, 24)} fill="none" stroke="#5fa0d8" strokeWidth={2.2} strokeOpacity={0.85} />
              {/* Shortened string wave: 2 * freqRatio cycles (3 cycles at exact 66.7%!) */}
              <path
                d={wavePts(2 * freqRatio, 24)}
                fill="none"
                stroke={isAtTwoThirds ? '#e4c686' : '#c87c5a'}
                strokeWidth={2.4}
              />
              {/* Coincidence node dots when locked at 3:2 */}
              {isAtTwoThirds &&
                [14, 280, 546].map((nx) => (
                  <circle key={nx} cx={nx} cy={48} r={5.5} fill="#5ce0a8" stroke="#0e0a08" strokeWidth={1.5} />
                ))}
            </svg>
            <div className="mt-1 flex items-center justify-between text-[11px] text-[#a99b88]">
              <span>蓝线：空弦 c1（261.6 Hz · 2 周期）</span>
              <span className={isAtTwoThirds ? 'font-bold text-[#6fd0a7]' : ''}>
                {isAtTwoThirds ? '★ 3:2 精准重合！每 2 个低音波刚好吻合 3 个高音波！' : `金线：当前弦段（${currentHz.toFixed(1)} Hz）`}
              </span>
            </div>
          </div>

          {/* Slider + Pluck & Snap-to-2/3 Controls */}
          <div className="space-y-2.5">
            <input
              type="range"
              min={50}
              max={100}
              step={0.1}
              value={ep10RatioPct}
              onChange={(e) => setEp10RatioPct(Number(e.target.value))}
              className="w-full accent-[#d4a853]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setEp10RatioPct(66.7);
                  pianoSynth.stopAll();
                  pianoSynth.playFrequency(261.63, 1.4, 0.02, 'plucked', 0.72);
                  pianoSynth.playFrequency(392.44, 1.4, 0.08, 'plucked', 0.75);
                  setEp10LockedFifth(true);
                  markBeatDone(1);
                }}
                className="cursor-pointer rounded-sm border border-[#34a87a]/55 bg-[#132920] px-3.5 py-2 text-xs font-bold text-[#a9ebd0] hover:border-[#5ce0a8]"
              >
                一键贴合 2/3（66.7%）纯五度共振点
              </button>
              <button
                type="button"
                onClick={() => {
                  pianoSynth.stopAll();
                  pianoSynth.playFrequency(261.63, 1.25, 0.02, 'plucked', 0.7);
                  pianoSynth.playFrequency(currentHz, 1.25, 0.08, 'plucked', 0.74);
                  if (isAtTwoThirds) {
                    setEp10LockedFifth(true);
                    markBeatDone(1);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c]"
              >
                <Volume2 className="h-3.5 w-3.5" /> 同时拨响双弦听共鸣
              </button>
            </div>
            {ep10LockedFifth && (
              <div className="rounded-md border border-[#34a87a]/55 bg-[#12261d] px-3 py-2 text-xs text-[#c3f2dc]">
                ✓ 物理验证通过！2/3 弦长精准奏响 392.0 Hz (g1)，与空弦 261.6 Hz (c1) 构成 3:2 黄金纯五度！
              </div>
            )}
          </div>
        </div>
      );
    }

    if (beatIdx === 2) {
      return (
        <IntervalEarBench
          title="纯五度 (3:2) vs 大二度 (9:8) 双乐器盲听辨别室"
          subtitle="在 Yamaha C5 三角钢琴与独奏小提琴真声之间切换，靠声学融合质感一耳朵分辨！"
          choices={['M2', 'P5']}
          trials={EP10_INTERVAL_TRIALS}
          onComplete={(rep) => {
            setEp10EarReport(rep);
            if (rep.passed) markBeatDone(2);
          }}
        />
      );
    }

    if (beatIdx === 3) {
      return (
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-[#f6efe2]">纯五度无伴奏构唱打靶：给 c1 → 开口唱准 g1 (392.0 Hz)</div>
              <div className="text-xs text-[#b5a795]">先听低音 c1，闭嘴心里搭出 3:2 桥梁，再用稳健气息将黄铜指针锁在 g1 绿区！</div>
            </div>
            <span className="font-mono-num text-xs text-[#e4c686]">锁定进度：{ep10HoldPct}%</span>
          </div>

          <BrassPitchGauge
            cents={ep10Cents}
            frequencyHz={ep10Hz}
            label="目标构唱音：g1 (Sol · 392.0 Hz)"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => pianoSynth.playNote(60, 1.15, 0, 0.78, 'piano')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/50 bg-[#221912] px-3.5 py-2 text-xs font-semibold text-[#f5eee2]"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#d4a853]" /> 给低音基准 c1
              </button>
              <button
                type="button"
                onClick={() => (ep10Listening ? stopMicAndTimers() : void handleStartEp10FifthMic())}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c]"
              >
                <Mic className="h-3.5 w-3.5" />
                {ep10Listening ? '停止收音' : '开启麦克风构唱 g1'}
              </button>
            </div>
            <button
              type="button"
              onClick={handleSimulateEp10Fifth}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/55 bg-[#132920] px-3.5 py-2 text-xs font-semibold text-[#b2edd4]"
            >
              <Wand2 className="h-3.5 w-3.5" /> 无麦演练：精准构唱 g1
            </button>
          </div>
          {ep10VocalMsg && <div className="rounded-md border border-[#d4a853]/35 bg-[#1b140f] px-3 py-2 text-xs text-[#f2d89f]">{ep10VocalMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 4) {
      return (
        <div className="mx-auto w-full max-w-4xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d4a853]/35 bg-[#17120e] px-4 py-2.5 text-xs">
            <span className="text-[#dfd4c3]">
              <strong className="text-[#e4c686]">小提琴冷知识：</strong>G3 → D4 → A4 → E5 四根空弦相邻全都是精准 3:2 纯五度！
            </span>
            <button
              type="button"
              onClick={() => {
                [55, 62, 69, 76].forEach((m, i) => pianoSynth.playViolinNote(m, 0.85, i * 0.72, 0.76, 'detache'));
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#c44b3b] px-3 py-1.5 text-xs font-bold text-[#fff8ee] hover:bg-[#d65b4a]"
            >
              <Volume2 className="h-3.5 w-3.5" /> 拉响独奏小提琴四弦纯五度定弦
            </button>
          </div>
          <EmbeddedTeacherDemo
            demos={EP10_BEAT4_TEACHER_DEMOS}
            challengeBadge="1-5 指纯五度 (3:2) vs 1-2 指大二度"
            onStudentKeyClick={() => markBeatDone(4)}
          />
        </div>
      );
    }

    return (
      <Unit2CompletionSeal
        lessonNum={10}
        title="3:2 纯五度黄金共鸣结业印章"
        summary={`2/3 弦长共振验证完成，纯五度/大二度双乐器盲听准确率 ${ep10EarReport?.accuracyPct ?? 100}%，已掌握无伴奏纯五度构唱！`}
        nextLesson="ep11"
        nextLabel="进入第 11 课：阳光大三度与五指弹唱 →"
        switchLesson={switchLesson}
        onShowAllLessons={onShowAllLessons}
        onRestartCourse={onRestartCourse}
      />
    );
  }

  // ============================================================================
  // LESSON 11: Sunny Major Third (5:4) & Five-Finger Play-and-Sing
  // ============================================================================
  if (activeLesson === 'ep11') {
    if (beatIdx === 0) {
      return (
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-6 space-y-4">
          <div className="font-display text-base font-bold text-[#f6efe2]">
            阳光色彩探案：三组双音中，哪一组是甜美明亮的 5:4 大三度？
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[
              { id: 'A', midis: [60, 62], ok: false, msg: 'A 组是大二度（c1–d1），显得紧贴摩擦。' },
              { id: 'B', midis: [60, 67], ok: false, msg: 'B 组是纯五度（c1–g1），宽广空旷但缺少中间的阳光暖色。' },
              { id: 'C', midis: [60, 64], ok: true, msg: '★ 完美命中！C 组 c1–e1 正是跨越 4 半音、温暖明亮的 5:4 大三度！' },
            ].map((item) => (
              <div key={item.id} className="rounded-lg border border-[#d4a853]/30 bg-[#1a140f] p-3.5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    pianoSynth.stopAll();
                    pianoSynth.playNote(item.midis[0], 1.3, 0.04, 0.72, 'piano');
                    pianoSynth.playNote(item.midis[1], 1.3, 0.06, 0.72, 'piano');
                  }}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-sm bg-[#d4a853] px-3 py-1.5 text-xs font-bold text-[#17110c]"
                >
                  <Volume2 className="h-3.5 w-3.5" /> 试听 {item.id} 组
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHookMsg(item.msg);
                    if (item.ok) markBeatDone(0);
                  }}
                  className="w-full cursor-pointer rounded-sm border border-[#d4a853]/35 py-1.5 text-xs font-semibold text-[#e5dac9] hover:border-[#d4a853]"
                >
                  选 {item.id}：大三度
                </button>
              </div>
            ))}
          </div>
          {hookMsg && <div className="rounded-md border border-[#d4a853]/40 bg-[#1e1711] px-3.5 py-2.5 text-xs text-[#f2d89f]">{hookMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 1) {
      return (
        <IntervalEarBench
          title="三足鼎立综合盲听：大二度 (M2) / 大三度 (M3) / 纯五度 (P5)"
          subtitle="感受紧贴摩擦、阳光温暖、宽广空灵三种不同泛音色彩，一耳朵精准锁定！"
          choices={['M2', 'M3', 'P5']}
          trials={EP11_INTERVAL_TRIALS}
          onComplete={(rep) => {
            setEp11EarReport(rep);
            if (rep.passed) markBeatDone(1);
          }}
        />
      );
    }

    if (beatIdx === 2) {
      const triad = [60, 64, 67];
      const allLit = triad.every((m) => ep11TriadFound.includes(m));
      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-[#f6efe2]">点亮 C 大三和弦三颗骨架音（{ep11TriadFound.length}/3）</div>
              <div className="text-xs text-[#b5a795]">依次点击宣纸上三颗隔线而立的音符：下加一线 c1、第一线 e1、第二线 g1！</div>
            </div>
            <button
              type="button"
              onClick={() => pianoSynth.playChord([48, 60, 64, 67], 1.5, 0, 0.05, 0.72)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-3.5 py-2 text-xs font-bold text-[#17110c]"
            >
              <Volume2 className="h-3.5 w-3.5" /> 齐奏 C 大三和弦
            </button>
          </div>
          <StaffNotation
            notes={[
              { midi: 60, beats: 1, measure: 1, label: ep11TriadFound.includes(60) ? '✓ 根音 c1' : '点亮根音', status: ep11TriadFound.includes(60) ? 'accurate' : undefined, highlight: ep11TriadFound.includes(60) ? 'tonic' : 'active' },
              { midi: 64, beats: 1, measure: 1, label: ep11TriadFound.includes(64) ? '✓ 三音 e1' : '点亮大三度', status: ep11TriadFound.includes(64) ? 'accurate' : undefined, highlight: ep11TriadFound.includes(64) ? 'tonic' : 'active' },
              { midi: 67, beats: 2, measure: 1, label: ep11TriadFound.includes(67) ? '✓ 五音 g1' : '点亮纯五度', status: ep11TriadFound.includes(67) ? 'accurate' : undefined, highlight: ep11TriadFound.includes(67) ? 'tonic' : 'active' },
            ]}
            timeSignature={[4, 4]}
            showSolfege={false}
            height={155}
            editionTitle="C 大三和弦（I 级主和弦）骨架分解"
            onNoteClick={(n) => {
              pianoSynth.playNote(n.midi, 0.9, 0, 0.78, 'piano');
              const next = ep11TriadFound.includes(n.midi) ? ep11TriadFound : [...ep11TriadFound, n.midi];
              setEp11TriadFound(next);
              if (triad.every((m) => next.includes(m))) {
                pianoSynth.playChord([48, 60, 64, 67], 1.5, 0.35, 0.04, 0.72);
                markBeatDone(2);
              }
            }}
          />
          {allLit && (
            <div className="rounded-md border border-[#34a87a]/55 bg-[#12261d] px-3 py-2 text-xs text-[#c3f2dc]">
              ★ 漂亮！大三度（c1–e1）+ 纯五度（c1–g1）叠成了最饱满明亮的 C 大三主和弦！
            </div>
          )}
        </div>
      );
    }

    if (beatIdx === 3) {
      const finished = ep11PlayStep >= EP11_PLAY_SING_TARGET.length;
      const currTarget = EP11_PLAY_SING_TARGET[Math.min(ep11PlayStep, EP11_PLAY_SING_TARGET.length - 1)];
      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-[#f6efe2]">
                五指独立弹唱检验：{finished ? '全部 7 音圆满通过！' : `请用右手 ${currTarget.finger} 指按响并唱出 ${currTarget.label}`}
              </div>
              <div className="text-xs text-[#b5a795]">按高亮琴键顺序弹出主和弦分解与级进收束，同时大声唱出固定唱名！</div>
            </div>
            <span className="font-mono-num text-xs font-bold text-[#e4c686]">
              进度 {ep11PlayStep} / {EP11_PLAY_SING_TARGET.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EP11_PLAY_SING_TARGET.map((t, idx) => (
              <span
                key={idx}
                className={`rounded-sm px-2.5 py-1 font-mono-num text-xs font-bold ${
                  idx < ep11PlayStep
                    ? 'bg-[#163327] text-[#9be4c5]'
                    : idx === ep11PlayStep
                      ? 'bg-[#d4a853] text-[#17110c]'
                      : 'bg-[#1e1711] text-[#8d7f6e]'
                }`}
              >
                {t.finger}指 {t.label}
              </span>
            ))}
          </div>

          <PianoTeacherStage
            frame={interactivePianoFrame}
            showFingerNumbers={true}
            showNoteNames={true}
            onKeyClick={(midi) => {
              pianoSynth.playNote(midi, 0.85, 0, 0.78, 'piano');
              if (finished) return;
              if (midi === currTarget.midi) {
                const next = ep11PlayStep + 1;
                setEp11PlayStep(next);
                if (next >= EP11_PLAY_SING_TARGET.length) {
                  setEp11PlayMsg('★ 太稳了！五根手指独立弹完主三和弦分解与级进收束，边弹边唱一气呵成！');
                  pianoSynth.playChord([48, 60, 64, 67], 1.4, 0.25, 0.04, 0.68);
                  markBeatDone(3);
                } else {
                  setEp11PlayMsg(`✓ 精准弹唱 ${currTarget.label}！下一音：${EP11_PLAY_SING_TARGET[next].finger} 指 ${EP11_PLAY_SING_TARGET[next].label}`);
                }
              } else {
                setEp11PlayMsg(`按响了 ${midiToNoteName(midi)}——盯住键盘上的金色高亮键 ${currTarget.label} 再按一次！`);
              }
            }}
          />
          {ep11PlayMsg && <div className="text-xs text-[#f2d89f]">{ep11PlayMsg}</div>}
        </div>
      );
    }

    if (beatIdx === 4) {
      return (
        <div className="mx-auto w-full max-w-4xl">
          <EmbeddedTeacherDemo
            demos={EP11_BEAT4_TEACHER_DEMOS}
            challengeBadge="右手 1-3-5 阳光主三和弦与五指弹唱"
            onStudentKeyClick={() => markBeatDone(4)}
          />
        </div>
      );
    }

    return (
      <Unit2CompletionSeal
        lessonNum={11}
        title="大三度与主和弦五指弹唱通关印章"
        summary={`M2/M3/P5 三类音程盲听 ${ep11EarReport?.accuracyPct ?? 100}%，已完成 C 大三和弦构建与 7 音五指独立弹唱！`}
        nextLesson="ep12"
        nextLabel="进入第 12 课：上学期独奏厅半期考核 →"
        switchLesson={switchLesson}
        onShowAllLessons={onShowAllLessons}
        onRestartCourse={onRestartCourse}
      />
    );
  }

  // ============================================================================
  // LESSON 12: Semester 1 Midterm Recital Hall Exam & Dual-Curve Progress Dossier
  // ============================================================================
  if (beatIdx === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/45 bg-[#140f0b]/92 p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#e4c686]">
          <Award className="h-5 w-5" />
          <span className="font-display text-base font-bold text-[#f6efe2]">
            一年级上学期 · 独奏厅半期结业考核规程（三站联测）
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          {[
            { step: '第一站', title: '固定调闪卡 + 三音程', desc: '5 轮 c1–g1 三秒读谱 + 4 组 M2/M3/P5 双乐器盲听' },
            { step: '第二站', title: '八分音符节奏听记', desc: '盲听 2 小节 2/4 拍并在宣纸精准还原砖块' },
            { step: '第三站', title: '无伴奏新谱视唱终审', desc: '仅给 c1 基准音，无伴奏唱完 4 小节红铅笔评分' },
          ].map((s) => (
            <div key={s.step} className="rounded-lg border border-[#d4a853]/28 bg-[#1b1510] p-3.5 space-y-1">
              <div className="font-mono-num text-[11px] font-bold text-[#d4a853]">{s.step}</div>
              <div className="font-display font-bold text-[#f6efe2]">{s.title}</div>
              <div className="text-[11px] text-[#b5a795]">{s.desc}</div>
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              markBeatDone(0);
              goToBeat(1, true);
            }}
            className="cursor-pointer rounded-sm bg-[#d4a853] px-5 py-2.5 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
          >
            准备就绪，正式进入第一站考核 →
          </button>
        </div>
      </div>
    );
  }

  if (beatIdx === 1) {
    const bothDone = Boolean(ep12Flash && ep12Ear);
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d4a853]/35 bg-[#17120e] px-4 py-2 text-xs">
          <span className="font-display font-bold text-[#f6efe2]">第一站（A/B 两项联测）</span>
          <div className="flex items-center gap-3 font-mono-num">
            <span className={ep12Flash ? 'text-[#6fd0a7]' : 'text-[#e4c686]'}>
              A. 闪卡读谱：{ep12Flash ? `${ep12Flash.accuracyPct}%` : '待考'}
            </span>
            <span className={ep12Ear ? 'text-[#6fd0a7]' : 'text-[#e4c686]'}>
              B. 三类音程：{ep12Ear ? `${ep12Ear.accuracyPct}%` : '待考'}
            </span>
            {bothDone && <span className="font-bold text-[#6fd0a7]">✓ 第一站完成</span>}
          </div>
        </div>

        {!ep12Flash ? (
          <StaffFlashcardBench
            title="第一站 A：c1–g1 固定调 5 轮 3 秒极速抽测"
            subtitle="完成 5 轮读谱后将自动展开第一站 B（三类音程盲听）"
            notePool={[60, 62, 64, 65, 67]}
            sequence={EP12_MIDTERM_FLASHCARD_SEQ}
            onComplete={(rep) => {
              setEp12Flash(rep);
              if (ep12Ear) markBeatDone(1);
            }}
          />
        ) : (
          <IntervalEarBench
            title="第一站 B：M2 / M3 / P5 综合盲听考核（4 题）"
            subtitle={`第一站 A 闪卡已完成（${ep12Flash.accuracyPct}% · ${(ep12Flash.avgReactionMs / 1000).toFixed(2)}s），继续完成 4 题音程盲听！`}
            choices={['M2', 'M3', 'P5']}
            trials={EP12_MIDTERM_INTERVAL_TRIALS}
            onComplete={(rep) => {
              setEp12Ear(rep);
              markBeatDone(1);
            }}
          />
        )}
      </div>
    );
  }

  if (beatIdx === 2) {
    return (
      <RhythmDictationBench
        patterns={[EP12_MIDTERM_DICTATION_PATTERN]}
        bpm={82}
        onAllSolved={(st) => {
          setEp12DictAcc(st.accuracyPct);
          markBeatDone(2);
        }}
      />
    );
  }

  if (beatIdx === 3) {
    return (
      <SightSingingPhraseBench
        title="第三站终审：4 小节无伴奏新谱视唱（含大三度与纯五度骨架）"
        subtitle="独奏厅结业压轴项：仅听基准音 c1，无伴奏完整唱完 4 小节并生成红铅笔评分"
        phrase={EP12_MIDTERM_SIGHT_PHRASE}
        timeSignature={[2, 4]}
        bpm={74}
        onReport={(rep) => {
          setEp12Sight(rep);
          markBeatDone(3);
          onCourseTelemetry?.(rep.rmsCents, rep.accuracyPct);
        }}
      />
    );
  }

  if (beatIdx === 4) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <EmbeddedTeacherDemo
          demos={EP12_BEAT4_TEACHER_DEMOS}
          challengeBadge="上学期结业独奏厅典藏小品《晨光五音》"
          onStudentKeyClick={() => markBeatDone(4)}
        />
      </div>
    );
  }

  // Beat 5: Official Semester 1 Midterm Archival Progress Dossier with Dual-Layer Radar!
  return (
    <div className="urtext-sheet mx-auto w-full max-w-5xl rounded-xl border-2 border-[#b99b6b] p-6 space-y-5 shadow-[0_24px_60px_rgba(4,2,1,0.75)]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#2c221a] pb-4">
        <div>
          <div className="font-latin text-[11px] tracking-[0.22em] text-[#7a6144] uppercase">
            OpusCore Conservatory · Semester I Midterm Progress Dossier
          </div>
          <h3 className="mt-1 font-display text-2xl font-bold text-[#1b1511]">
            一年级上学期结业鉴定与双期进步曲线档案
          </h3>
          <p className="mt-1 text-xs text-[#5a4938]">
            覆盖第 01–12 课全学期五支柱 · 对比「第一单元初始基线」vs「上学期半期实测」
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-[#8f2026] px-3 py-1 font-display text-xs font-bold text-[#fff8ee]">
            <Award className="h-3.5 w-3.5" /> {ep12Dossier.gradeLabel}
          </span>
          <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#1c694b]">
            <TrendingUp className="h-3.5 w-3.5" /> 综合分 {ep12Dossier.compositeScore} 分（较第一单元 +{Math.max(0, ep12Dossier.compositeDelta)} 分）
          </span>
        </div>
      </div>

      <div className="grid items-center gap-5 lg:grid-cols-[1.05fr_1fr]">
        {/* Left: Real Dual-Layer Urtext RadarChart (Unit 1 Baseline vs Midterm Actuals) */}
        <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0]/90 p-3">
          <div className="mb-1 flex flex-wrap items-center justify-center gap-3 text-[10.5px] font-semibold text-[#5a4938]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#996414]" /> 上学期结业实测
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#1c694b]" /> 第一单元初始基线
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#9f2a2b]" /> 央音附小参照线
            </span>
          </div>
          <RadarChart
            theme="urtext"
            scores={{
              pitchDiscrimination: ep12Dossier.radarAxes[0].midtermValue,
              auditoryMemory: ep12Dossier.radarAxes[1].midtermValue,
              rhythmicPrecision: ep12Dossier.radarAxes[2].midtermValue,
              harmonicSyntax: ep12Dossier.radarAxes[3].midtermValue,
              audiationTransfer: ep12Dossier.radarAxes[4].midtermValue,
              structuralAnalysis: ep12Dossier.radarAxes[5].midtermValue,
            }}
            provincialBaseline={{
              pitchDiscrimination: ep12Dossier.radarAxes[0].unit1Value,
              auditoryMemory: ep12Dossier.radarAxes[1].unit1Value,
              rhythmicPrecision: ep12Dossier.radarAxes[2].unit1Value,
              harmonicSyntax: ep12Dossier.radarAxes[3].unit1Value,
              audiationTransfer: ep12Dossier.radarAxes[4].unit1Value,
              structuralAnalysis: ep12Dossier.radarAxes[5].unit1Value,
            }}
          />
        </div>

        {/* Right: 6-Axis Growth Table + Scientific Parent Summary */}
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {ep12Dossier.radarAxes.map((ax) => (
              <div key={ax.label} className="rounded-md border border-[#d6c6aa] bg-[#faf3e5] p-2.5">
                <div className="text-[11px] font-bold text-[#4a3a2a]">{ax.label}</div>
                <div className="mt-1 flex items-baseline justify-between font-mono-num">
                  <span className="text-base font-black text-[#1d1713]">{ax.midtermValue} 分</span>
                  <span className="text-[11px] font-bold text-[#1c694b]">
                    {ax.unit1Value} → {ax.delta >= 0 ? `+${ax.delta}` : ax.delta}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-[#c9b38f] bg-[#f4ead7] p-3.5 text-xs leading-relaxed text-[#2e231a]">
            <div className="mb-1 flex items-center gap-1.5 font-display font-bold text-[#8f2026]">
              <Sparkles className="h-3.5 w-3.5" /> 给家长的上学期客观进步鉴定
            </div>
            <p>{ep12Dossier.parentProgressReport}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onShowAllLessons}
              className="cursor-pointer rounded-sm border border-[#7a6854] px-3.5 py-2 text-xs font-semibold text-[#2c221a] hover:bg-[#e7dac3]"
            >
              浏览全部 24 课路线
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => switchLesson('ep13', true)}
                className="cursor-pointer rounded-sm bg-[#8f2026] px-3.5 py-2 text-xs font-bold text-[#fff8ee] hover:bg-[#a62930]"
              >
                开启下学期第 13 课：中国五声 →
              </button>
              {onJumpToLab && (
                <button
                  type="button"
                  onClick={() => onJumpToLab('teacher')}
                  className="cursor-pointer rounded-sm bg-[#1c694b] px-3.5 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
                >
                  去数字老师播放器 AI 跟奏 →
                </button>
              )}
              <button
                type="button"
                onClick={onRestartCourse}
                className="cursor-pointer rounded-sm bg-[#d4a853] px-3.5 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
              >
                重播第 {course.lessonNumber} 课
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface Unit2CompletionSealProps {
  lessonNum: number;
  title: string;
  summary: string;
  nextLesson: EpisodeAudioKey;
  nextLabel: string;
  switchLesson: (lesson: EpisodeAudioKey, autoPlay?: boolean) => void;
  onShowAllLessons: () => void;
  onRestartCourse: () => void;
}

const Unit2CompletionSeal: React.FC<Unit2CompletionSealProps> = ({
  lessonNum,
  title,
  summary,
  nextLesson,
  nextLabel,
  switchLesson,
  onShowAllLessons,
  onRestartCourse,
}) => (
  <div className="urtext-sheet mx-auto w-full max-w-3xl rounded-xl border-2 border-[#b99b6b] p-6 space-y-4 shadow-[0_22px_54px_rgba(4,2,1,0.72)]">
    <div className="flex items-start justify-between gap-3 border-b-2 border-[#2c221a] pb-3">
      <div>
        <div className="font-latin text-[11px] tracking-[0.2em] text-[#7a6144] uppercase">
          OpusCore Conservatory · Grade 1 Unit II Seal
        </div>
        <h3 className="mt-1 font-display text-xl font-bold text-[#1b1511]">{title}</h3>
      </div>
      <span className="inline-flex items-center gap-1 rounded-sm bg-[#8f2026] px-3 py-1 text-xs font-bold text-[#fff8ee]">
        <CheckCircle2 className="h-3.5 w-3.5" /> 第 {String(lessonNum).padStart(2, '0')} 课通关
      </span>
    </div>
    <p className="text-sm leading-relaxed text-[#352920]">{summary}</p>
    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
      <button
        type="button"
        onClick={onShowAllLessons}
        className="cursor-pointer rounded-sm border border-[#7a6854] px-4 py-2 text-xs font-semibold text-[#2c221a] hover:bg-[#e7dac3]"
      >
        浏览 24 课时总课表
      </button>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => switchLesson(nextLesson, true)}
          className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
        >
          {nextLabel}
        </button>
        <button
          type="button"
          onClick={onRestartCourse}
          className="cursor-pointer rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
        >
          重播本课
        </button>
      </div>
    </div>
  </div>
);
