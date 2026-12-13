import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Mic,
  Play,
  Sparkles,
  Volume2,
  Wand2,
} from 'lucide-react';
import { EmbeddedTeacherDemo } from '../components/EmbeddedTeacherDemo';
import {
  EP05_GLIDE_TARGETS,
  GlideDrillBench,
  type GlideAttemptRecord,
} from '../components/GlideDrillBench';
import { MeasureBuilderBench } from '../components/MeasureBuilderBench';
import { PianoTeacherStage } from '../components/PianoTeacherStage';
import { RadarChart } from '../components/RadarChart';
import { RhythmTapBench } from '../components/RhythmTapBench';
import { StaffNotation } from '../components/StaffNotation';
import {
  EP03_BEAT4_MARCH_DEMOS,
  EP04_BEAT4_DURATION_DEMOS,
  EP05_BEAT4_PREHEAR_DEMOS,
  EP06_EXAM_EAR_QUESTIONS,
  EP06_KEYBOARD_TARGETS,
  LESSON_COURSES,
} from '../data/grade1LessonScripts';
import { pianoSynth } from '../engine/audioSynth';
import { midiToNoteName } from '../engine/musicTheory';
import type { EpisodeAudioKey } from '../engine/narrationPlayer';
import { evaluatePianoFrame, type TeacherScoreProgram } from '../engine/teacherPlayerEngine';
import { computeUnit1BaselineDossier } from '../engine/unit1Drills';

interface Unit1UpperStageProps {
  activeLesson: 'ep03' | 'ep04' | 'ep05' | 'ep06';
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

const EMPTY_PIANO_PROGRAM: TeacherScoreProgram = {
  id: 'ep06-exam-kbd',
  title: '考场钢琴',
  subtitle: '',
  instrument: 'piano',
  gradeTag: '验收',
  bpm: 80,
  timeSignature: [4, 4],
  totalBeats: 4,
  teacherIntro: '',
  pedagogyFocus: '',
  pianoEvents: [],
};

/**
 * Interactive center-stage renderer for Grade 1 Unit 1 Upper Lessons (Ep03, Ep04, Ep05, Ep06).
 * Keeps InteractiveVideoCourse modular while giving every lesson its own real physical/acoustic bench.
 */
export const Unit1UpperStage: React.FC<Unit1UpperStageProps> = ({
  activeLesson,
  beatIdx,
  isPlaying,
  completedBeats,
  markBeatDone,
  goToBeat,
  switchLesson,
  onCourseTelemetry,
  onJumpToLab,
  onShowAllLessons,
  onRestartCourse,
}) => {
  const course = LESSON_COURSES[activeLesson];

  // Shared Hook Feedback
  const [hookFeedback, setHookFeedback] = useState<string | null>(null);

  // Ep03 Telemetry
  const [ep03PulseMs, setEp03PulseMs] = useState<number | null>(null);
  const [ep03SilentDrift, setEp03SilentDrift] = useState<number | null>(null);

  // Ep04 States (Duration tree heard, Measure Builder, 4-beat Sustained Breath)
  const [ep04TreeHeard, setEp04TreeHeard] = useState<Record<string, boolean>>({});
  const [ep04SavedRecipes, setEp04SavedRecipes] = useState<string[]>([]);
  const [ep04SustainPct, setEp04SustainPct] = useState<number>(0);
  const [ep04SustainBeat, setEp04SustainBeat] = useState<number>(0);
  const [ep04SustainMsg, setEp04SustainMsg] = useState<string | null>(null);
  const sustainRafRef = useRef<number | null>(null);

  // Ep05 States (3-step silent audiation protocol & 4-target glide drill records)
  const [ep05StepPhase, setEp05StepPhase] = useState<0 | 1 | 2 | 3>(0);
  const [ep05Records, setEp05Records] = useState<Record<string, GlideAttemptRecord>>({});

  // Ep06 4-Station Comprehensive Unit 1 Exam State
  const [ep06KbdStep, setEp06KbdStep] = useState<number>(0);
  const [ep06KbdFound, setEp06KbdFound] = useState<number[]>([]);
  const [ep06KbdMsg, setEp06KbdMsg] = useState<string | null>(null);

  const [ep06EarIdx, setEp06EarIdx] = useState<number>(0);
  const [ep06EarResults, setEp06EarResults] = useState<Array<{ id: number; correct: boolean }>>([]);
  const [ep06EarMsg, setEp06EarMsg] = useState<string | null>(null);

  const [ep06RhythmDrift, setEp06RhythmDrift] = useState<number | null>(null);
  const [ep06RhythmMs, setEp06RhythmMs] = useState<number | null>(null);
  const [ep06VocalRecords, setEp06VocalRecords] = useState<Record<string, GlideAttemptRecord>>({});

  // Reset per-lesson transient UI whenever activeLesson changes
  useEffect(() => {
    setHookFeedback(null);
    if (sustainRafRef.current) cancelAnimationFrame(sustainRafRef.current);
    setEp04SustainBeat(0);
    setEp04SustainMsg(null);
    setEp05StepPhase(0);
  }, [activeLesson]);

  useEffect(() => {
    return () => {
      if (sustainRafRef.current) cancelAnimationFrame(sustainRafRef.current);
    };
  }, []);

  const completedCount = useMemo(
    () => [0, 1, 2, 3, 4].filter((i) => completedBeats[i]).length,
    [completedBeats],
  );

  // --- Hook Audio Players ---
  const playLessonHookAudio = () => {
    pianoSynth.stopAll();
    if (activeLesson === 'ep03') {
      // Example A: 2/4 March (Strong-Weak x2) vs Example B: 3/4 Waltz (Strong-Weak-Weak x2)
      const b = 0.55;
      // A: 2/4
      pianoSynth.playChord([48, 60, 64], 0.4, 0.05, 0, 0.82);
      pianoSynth.playChord([60, 64, 67], 0.35, 0.05 + b, 0, 0.45);
      pianoSynth.playChord([55, 62, 67], 0.4, 0.05 + b * 2, 0, 0.82);
      pianoSynth.playChord([60, 64, 67], 0.35, 0.05 + b * 3, 0, 0.45);
      // B: 3/4
      const off = 2.85;
      pianoSynth.playChord([48, 60, 64], 0.42, off, 0, 0.82);
      pianoSynth.playChord([64, 67], 0.3, off + b, 0, 0.42);
      pianoSynth.playChord([64, 67], 0.3, off + b * 2, 0, 0.42);
      pianoSynth.playChord([55, 62, 67], 0.42, off + b * 3, 0, 0.82);
      pianoSynth.playChord([62, 65], 0.3, off + b * 4, 0, 0.42);
      pianoSynth.playChord([62, 65], 0.3, off + b * 5, 0, 0.42);
    } else if (activeLesson === 'ep04') {
      // Group A: 4 Quarter Notes over 4 beats vs Group B: 1 Whole Note sustained 4 full beats
      const b = 0.55;
      for (let i = 0; i < 4; i += 1) {
        pianoSynth.playNote(60, 0.42, 0.05 + i * b, 0.75, 'piano');
      }
      const off = 2.85;
      for (let i = 0; i < 4; i += 1) {
        pianoSynth.playNote(i === 0 ? 76 : 64, 0.07, off + i * b, 0.52, 'woodblock');
      }
      pianoSynth.playNote(60, b * 3.9, off, 0.82, 'piano');
    } else if (activeLesson === 'ep05') {
      // Sound A: scooped flat glide into C4 vs Sound B: dead-center clean C4
      pianoSynth.playFrequency(254.0, 0.16, 0.05, 'bowed', 0.65);
      pianoSynth.playFrequency(261.63, 0.85, 0.21, 'bowed', 0.72);
      pianoSynth.playFrequency(261.63, 1.0, 1.45, 'bowed', 0.75);
    }
  };

  // --- Ep04 Beat 3: 4-Beat Sustained Breath Simulation / Mic Test ---
  const runSustainBreath = (mode: 'full' | 'short') => {
    if (sustainRafRef.current) cancelAnimationFrame(sustainRafRef.current);
    setEp04SustainPct(0);
    setEp04SustainBeat(1);
    setEp04SustainMsg(null);
    const beatMs = 700;
    const totalMs = beatMs * 4;
    for (let i = 0; i < 4; i += 1) {
      pianoSynth.playNote(i === 0 ? 76 : 64, 0.07, (i * beatMs) / 1000, i === 0 ? 0.85 : 0.48, 'woodblock');
    }
    pianoSynth.playNote(60, mode === 'full' ? 2.85 : 1.75, 0.04, 0.78, 'piano');

    const startTs = performance.now();
    const targetPct = mode === 'full' ? 96 : 62;
    const step = (now: number) => {
      const elapsed = now - startTs;
      const frac = Math.min(1, elapsed / totalMs);
      setEp04SustainBeat(Math.min(4, Math.floor(frac * 4) + 1));
      const pct = Math.round(Math.min(targetPct, frac * 100));
      setEp04SustainPct(pct);
      if (frac < 1) {
        sustainRafRef.current = requestAnimationFrame(step);
      } else if (mode === 'full') {
        setEp04SustainMsg('✓ 气息稳态满分！整整 4 拍全音符完整度达 96%（红线 ≥ 85%），尾音精准收在第 4 拍结束点！');
        markBeatDone(3);
      } else {
        setEp04SustainMsg('⚠ 提前断气预警：仅坚持了 2.5 拍（完整度 62%）！唱 4 拍全音符时要稳匀送气直到第 4 拍完全结束。');
      }
    };
    sustainRafRef.current = requestAnimationFrame(step);
  };

  // --- Ep05 Beat 1: 3-Step Inner Audiation Protocol ---
  const runEp05ThreeStep = () => {
    pianoSynth.stopAll();
    setEp05StepPhase(1);
    pianoSynth.playNote(60, 0.95, 0.04, 0.8, 'piano');
    window.setTimeout(() => setEp05StepPhase(2), 1100);
    window.setTimeout(() => {
      setEp05StepPhase(3);
      pianoSynth.playNote(60, 0.9, 0.05, 0.72, 'piano');
      markBeatDone(1);
    }, 3000);
  };

  // --- Ep06 Beat 1: Keyboard Exam Stage Frame ---
  const ep06KbdFrame = useMemo(() => {
    const base = evaluatePianoFrame(EMPTY_PIANO_PROGRAM, 0, 'both');
    const pressed = new Map(base.pressedMidis);
    for (const m of ep06KbdFound) {
      pressed.set(m, { hand: 'R', finger: 1, pressAmount: 0.75 });
    }
    return { ...base, pressedMidis: pressed };
  }, [ep06KbdFound]);

  const handleEp06KbdClick = (midi: number) => {
    pianoSynth.playNote(midi, 0.9, 0, 0.78, 'piano');
    const curTarget = EP06_KEYBOARD_TARGETS[ep06KbdStep];
    if (!curTarget) return;
    if (midi === curTarget.midi) {
      const nextFound = ep06KbdFound.includes(midi) ? ep06KbdFound : [...ep06KbdFound, midi];
      setEp06KbdFound(nextFound);
      if (ep06KbdStep + 1 < EP06_KEYBOARD_TARGETS.length) {
        setEp06KbdStep(ep06KbdStep + 1);
        setEp06KbdMsg(`✓ 精准命中 ${curTarget.label}！请继续寻找下一个目标：${EP06_KEYBOARD_TARGETS[ep06KbdStep + 1].label}！`);
      } else {
        setEp06KbdMsg('★ 第一关满分通关！全部 3 个键盘门牌零迟疑精准命中！');
        markBeatDone(1);
      }
    } else {
      setEp06KbdMsg(`你点击了 ${midiToNoteName(midi)}，考官目标为「${curTarget.label}」（提示：${curTarget.hint}）。`);
    }
  };

  // --- Ep06 Beat 2: Mixed Ear Exam ---
  const curEp06Ear = EP06_EXAM_EAR_QUESTIONS[ep06EarIdx];
  const ep06EarDone = ep06EarResults.length === EP06_EXAM_EAR_QUESTIONS.length;
  const ep06EarCorrect = ep06EarResults.filter((r) => r.correct).length;

  const playEp06EarQuestion = (q = curEp06Ear) => {
    if (!q) return;
    pianoSynth.stopAll();
    if (q.timbre === 'piano' && q.midiA && q.midiB) {
      pianoSynth.playNote(q.midiA, 0.7, 0.04, 0.76, 'piano');
      pianoSynth.playNote(q.midiB, 0.75, 0.78, 0.76, 'piano');
      pianoSynth.playChord([q.midiA, q.midiB], 1.0, 1.58, 0.02, 0.68);
    } else {
      pianoSynth.playFrequency(q.hzA, 0.68, 0.04, 'pure_bell', 0.74);
      pianoSynth.playFrequency(q.hzB, 0.72, 0.85, 'pure_bell', 0.74);
    }
  };

  const handleAnswerEp06Ear = (optId: string) => {
    if (!curEp06Ear || ep06EarDone) return;
    const correct = optId === curEp06Ear.correctId;
    const nextRes = [...ep06EarResults, { id: curEp06Ear.id, correct }];
    setEp06EarResults(nextRes);
    setEp06EarMsg(`${correct ? '✓ 正确！' : '△ 记录偏差：'}${curEp06Ear.explanation}`);
    if (ep06EarIdx + 1 < EP06_EXAM_EAR_QUESTIONS.length) {
      const nextQ = EP06_EXAM_EAR_QUESTIONS[ep06EarIdx + 1];
      setEp06EarIdx(ep06EarIdx + 1);
      window.setTimeout(() => playEp06EarQuestion(nextQ), 550);
    } else {
      markBeatDone(2);
      const acc = Math.round((nextRes.filter((r) => r.correct).length / nextRes.length) * 100);
      onCourseTelemetry?.(acc >= 75 ? 28 : 48, Math.max(66, acc));
    }
  };

  // --- Ep06 Beat 5: Compute Full Unit 1 Initial Baseline Dossier ---
  const ep06Dossier = useMemo(() => {
    const vocalList = Object.values(ep06VocalRecords);
    const avgVocalRms =
      vocalList.length > 0
        ? Math.round(vocalList.reduce((a, r) => a + r.result.rmsCents, 0) / vocalList.length)
        : null;
    const vocalGlideFree = vocalList.length > 0 ? vocalList.every((r) => !r.result.glideDetected) : true;
    return computeUnit1BaselineDossier({
      keyboardFoundCount: ep06KbdFound.length,
      earCorrectCount: ep06EarCorrect,
      rhythmDriftPct: ep06RhythmDrift,
      rhythmAvgMs: ep06RhythmMs,
      vocalRmsCents: avgVocalRms,
      vocalGlideFree,
    });
  }, [ep06EarCorrect, ep06KbdFound.length, ep06RhythmDrift, ep06RhythmMs, ep06VocalRecords]);

  // =========================================================================
  // RENDER BY LESSON & BEAT
  // =========================================================================

  // --- BEAT 0 FOR EP03, EP04, EP05, EP06 ---
  if (beatIdx === 0) {
    if (activeLesson === 'ep06') {
      return (
        <div className="mx-auto max-w-2xl space-y-5 py-6 text-center">
          {!isPlaying && (
            <button
              type="button"
              onClick={() => goToBeat(0, true)}
              className="mx-auto inline-flex cursor-pointer items-center gap-2.5 rounded-sm bg-[#d4a853] px-7 py-3.5 text-sm font-bold tracking-[0.14em] text-[#17110c] shadow-xl hover:bg-[#e5be70]"
            >
              <Play className="h-4 w-4 fill-current" />
              开始第一单元阶段声学体检（第 06 课）
            </button>
          )}
          <div className="rounded-xl border border-[#d4a853]/40 bg-[#15100c]/92 p-6 space-y-4 text-left backdrop-blur-sm">
            <div className="font-display text-base font-bold text-[#f6efe2]">
              ◆ 第一单元四站式全真声学体检规程（央/上音附小启蒙对标）
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
              {[
                { n: '第一关', t: '三角钢琴门牌定位', d: '无提示定位 c1 / c2 / g1' },
                { n: '第二关', t: '纯八度与微差盲听', d: '4 题混合声学辨别' },
                { n: '第三关', t: '2/4 静音内心恒拍', d: '静音 2 小节漂移 < 10%' },
                { n: '第四关', t: '零滑音单音模唱', d: '守住 120ms 起音红线' },
              ].map((st) => (
                <div key={st.n} className="rounded-lg border border-[#d4a853]/25 bg-[#1d1611] p-3">
                  <div className="font-bold text-[#e4c686]">{st.n} · {st.t}</div>
                  <div className="mt-0.5 text-[#b5a795]">{st.d}</div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                markBeatDone(0);
                goToBeat(1, true);
              }}
              className="w-full cursor-pointer rounded-sm bg-[#1c694b] py-2.5 text-xs font-bold tracking-wider text-[#f6efe2] hover:bg-[#237f5b]"
            >
              我已冷静就绪，立刻进入第一关体检 →
            </button>
          </div>
        </div>
      );
    }

    const hookCfg =
      activeLesson === 'ep03'
        ? {
            q: '◆ 互动定格：哪一段钢琴伴奏像整齐的两步前进（2/4 拍强-弱）？',
            btn: '重听两段节拍对比',
            aTitle: '第一段是 2/4 拍',
            aSub: '强-弱、强-弱，像左右脚交替行进',
            bTitle: '第二段是 2/4 拍',
            bSub: '强-弱-弱，像优雅转圈的圆舞曲',
            correctChoice: 'first' as const,
            okMsg: '精准捕捉！第一段是“强-弱”两步循环的 2/4 拍进行曲，第二段则是“强-弱-弱”三拍子（3/4 拍）！',
            retryMsg: '仔细数一数每组强音后面跟了几声轻音：第一段是“一、二、一、二”，第二段是“一、二、三”——再选一次！',
          }
        : activeLesson === 'ep04'
          ? {
              q: '◆ 互动定格：哪一组只按了一次键、却稳稳拖满整整 4 拍（全音符）？',
              btn: '重听两组 4 拍对比',
              aTitle: '第一组是全音符',
              aSub: '每一拍都重新敲响一次（共 4 声）',
              bTitle: '第二组是全音符',
              bSub: '只起音一次，悠长贯穿整整 4 拍',
              correctChoice: 'second' as const,
              okMsg: '完全正确！第二组只击键一次却持续占满整整 4 拍，这就是 4/4 拍里的“全音符”！',
              retryMsg: '再听木鱼数一二三四：第一组每一拍都响（4 个四分音符），第二组只有一声悠长延音！',
            }
          : {
              q: '◆ 互动定格：哪一声中央 Do 是零滑音的专业干脆起音？',
              btn: '重听两声起音对比',
              aTitle: '第一声更专业',
              aSub: '先偏低再往上滑找音',
              bTitle: '第二声更专业',
              bSub: '0ms 一开口直接命中音高靶心',
              correctChoice: 'second' as const,
              okMsg: '火眼金睛！第一声在前 120ms 明显先低后滑（业余找音滑音），第二声则是考官最爱的零滑音干脆起音！',
              retryMsg: '注意听声音发出的最前面 0.1 秒：第一声像滑梯一样“呜——”爬上去，第二声一开口就稳稳在靶心！',
            };

    return (
      <div className="mx-auto max-w-2xl space-y-5 py-6 text-center">
        {!isPlaying && (
          <button
            type="button"
            onClick={() => goToBeat(0, true)}
            className="mx-auto inline-flex cursor-pointer items-center gap-2.5 rounded-sm bg-[#d4a853] px-7 py-3.5 text-sm font-bold tracking-[0.14em] text-[#17110c] shadow-xl hover:bg-[#e5be70]"
          >
            <Play className="h-4 w-4 fill-current" />
            开始播放第 0{course.lessonNumber} 课互动剧场
          </button>
        )}

        <div className="rounded-xl border border-[#d4a853]/35 bg-[#15100c]/90 p-6 space-y-4 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-base font-bold text-[#f6efe2]">{hookCfg.q}</span>
            <button
              type="button"
              onClick={playLessonHookAudio}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/50 bg-[#221912] px-3 py-1.5 text-xs font-semibold text-[#e4c686] hover:border-[#d4a853]"
            >
              <Volume2 className="h-3.5 w-3.5" /> {hookCfg.btn}
            </button>
          </div>

          {/* Visual acoustic contour preview for Lesson 05 */}
          {activeLesson === 'ep05' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#b0343f]/40 bg-[#120d0a] p-2.5 text-left">
                <div className="text-[10.5px] font-bold text-[#f07580]">第一声轮廓（前 120ms 滑行找音）</div>
                <svg viewBox="0 0 220 52" className="mt-1 h-auto w-full">
                  <line x1={8} y1={24} x2={212} y2={24} stroke="#d4a853" strokeOpacity={0.35} strokeDasharray="3 3" />
                  <path d="M 10 44 Q 44 40 72 24 L 210 24" fill="none" stroke="#e85a67" strokeWidth={2.8} />
                </svg>
              </div>
              <div className="rounded-lg border border-[#34a87a]/45 bg-[#120d0a] p-2.5 text-left">
                <div className="text-[10.5px] font-bold text-[#6fd0a7]">第二声轮廓（0ms 干脆直中靶心）</div>
                <svg viewBox="0 0 220 52" className="mt-1 h-auto w-full">
                  <line x1={8} y1={24} x2={212} y2={24} stroke="#d4a853" strokeOpacity={0.35} strokeDasharray="3 3" />
                  <path d="M 10 24 L 210 24" fill="none" stroke="#5ce0a8" strokeWidth={2.8} />
                </svg>
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {(['first', 'second'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  if (choice === hookCfg.correctChoice) {
                    setHookFeedback(hookCfg.okMsg);
                    markBeatDone(0);
                    pianoSynth.playChord([60, 64, 67, 72], 0.9, 0.04, 0.05, 0.65);
                  } else {
                    setHookFeedback(hookCfg.retryMsg);
                    playLessonHookAudio();
                  }
                }}
                className="cursor-pointer rounded-lg border border-[#d4a853]/30 bg-[#1e1712] p-4 text-left transition hover:border-[#d4a853]"
              >
                <div className="font-display text-base font-bold text-[#f6efe2]">
                  {choice === 'first' ? hookCfg.aTitle : hookCfg.bTitle}
                </div>
                <div className="mt-1 text-xs text-[#b5a795]">
                  {choice === 'first' ? hookCfg.aSub : hookCfg.bSub}
                </div>
              </button>
            ))}
          </div>

          {hookFeedback && (
            <div
              className={`rounded-lg border px-4 py-3 text-left text-xs leading-relaxed ${
                completedBeats[0]
                  ? 'border-[#34a87a]/55 bg-[#163126]/85 text-[#d3efe2]'
                  : 'border-[#d4a853]/50 bg-[#2c2115]/85 text-[#f2d89f]'
              }`}
            >
              {hookFeedback}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== LESSON 03 BEATS 1..4 ====================
  if (activeLesson === 'ep03') {
    if (beatIdx === 1) {
      return (
        <RhythmTapBench
          key="ep03-pulse"
          mode="pulse"
          bpm={80}
          onComplete={(s) => {
            if (typeof s.avgAbsErrorMs === 'number') setEp03PulseMs(s.avgAbsErrorMs);
            if (s.passed) markBeatDone(1);
          }}
        />
      );
    }
    if (beatIdx === 2) {
      return (
        <RhythmTapBench
          key="ep03-silent"
          mode="silent_drift"
          bpm={80}
          onComplete={(s) => {
            if (typeof s.avgAbsErrorMs === 'number') setEp03PulseMs(s.avgAbsErrorMs);
            if (typeof s.silentDriftPct === 'number') setEp03SilentDrift(s.silentDriftPct);
            if (s.passed) markBeatDone(2);
          }}
        />
      );
    }
    if (beatIdx === 3) {
      return (
        <RhythmTapBench
          key="ep03-rest"
          mode="rest_discipline"
          bpm={78}
          onComplete={(s) => {
            if (s.passed) markBeatDone(3);
          }}
        />
      );
    }
    if (beatIdx === 4) {
      return (
        <div className="space-y-3">
          <EmbeddedTeacherDemo
            demos={EP03_BEAT4_MARCH_DEMOS}
            challengeBadge={completedBeats[4] ? '✓ 已完成 2/4 示范体验' : '看示范并在琴键敲出 强-弱 两拍'}
            onStudentKeyClick={() => markBeatDone(4)}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                markBeatDone(4);
                goToBeat(5, true);
              }}
              className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
            >
              已理解 2/4 进行曲重心，领取火漆结业章 →
            </button>
          </div>
        </div>
      );
    }
  }

  // ==================== LESSON 04 BEATS 1..4 ====================
  if (activeLesson === 'ep04') {
    if (beatIdx === 1) {
      const heardAll = ep04TreeHeard.whole && ep04TreeHeard.half && ep04TreeHeard.quarter;
      const playDurationBranch = (key: 'whole' | 'half' | 'quarter') => {
        pianoSynth.stopAll();
        const b = 60 / 82;
        for (let i = 0; i < 4; i += 1) {
          pianoSynth.playNote(i === 0 ? 76 : 64, 0.07, i * b, i === 0 ? 0.8 : 0.45, 'woodblock');
        }
        if (key === 'whole') {
          pianoSynth.playNote(60, b * 3.9, 0, 0.82, 'piano');
        } else if (key === 'half') {
          pianoSynth.playNote(60, b * 1.9, 0, 0.78, 'piano');
          pianoSynth.playNote(64, b * 1.9, b * 2, 0.78, 'piano');
        } else {
          [60, 62, 64, 67].forEach((m, i) => pianoSynth.playNote(m, b * 0.9, i * b, 0.78, 'piano'));
        }
        setEp04TreeHeard((prev) => {
          const next = { ...prev, [key]: true };
          if (next.whole && next.half && next.quarter) markBeatDone(1);
          return next;
        });
      };

      return (
        <div className="mx-auto max-w-3xl rounded-xl border border-[#d4a853]/35 bg-[#15100c]/94 p-6 space-y-5 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-base font-bold text-[#f6efe2]">
                ◆ 音值二叉树：依次点听全音符、二分音符、四分音符
              </div>
              <div className="text-xs text-[#b5a795]">
                听木鱼稳定的 4 拍心跳，感受 1 个全音符如何精准分裂成 2 个二分与 4 个四分！
              </div>
            </div>
            <span className="font-mono-num text-xs font-bold text-[#e4c686]">
              已试听 {Object.values(ep04TreeHeard).filter(Boolean).length} / 3 层
            </span>
          </div>

          <div className="space-y-3">
            {[
              { key: 'whole' as const, title: '全音符（4 拍）', sym: '𝅝', bars: ['4 拍全占满'], accent: 'bg-[#2a2015] border-[#d4a853]' },
              { key: 'half' as const, title: '二分音符（2 + 2 拍）', sym: '𝅗𝅥  𝅗𝅥', bars: ['2 拍', '2 拍'], accent: 'bg-[#1a2420] border-[#34a87a]/65' },
              { key: 'quarter' as const, title: '四分音符（1 + 1 + 1 + 1 拍）', sym: '♩  ♩  ♩  ♩', bars: ['1拍', '1拍', '1拍', '1拍'], accent: 'bg-[#1a222c] border-[#5fa0d8]/65' },
            ].map((row) => (
              <button
                key={row.key}
                type="button"
                onClick={() => playDurationBranch(row.key)}
                className={`w-full cursor-pointer rounded-xl border p-4 text-left transition hover:brightness-110 ${row.accent}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#f6efe2]">
                    {row.title} {ep04TreeHeard[row.key] ? '✓' : ''}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e4c686]">
                    <Volume2 className="h-3.5 w-3.5" /> 试听对照木鱼 4 拍
                  </span>
                </div>
                <div className="mt-2.5 flex gap-1.5">
                  {row.bars.map((b, idx) => (
                    <div
                      key={idx}
                      className="flex-1 rounded-md border border-[#f6efe2]/20 bg-[#120e0b]/80 py-2 text-center font-mono-num text-xs font-bold text-[#f4d794]"
                    >
                      {b}
                    </div>
                  ))}
                </div>
              </button>
            ))}
          </div>

          {heardAll && (
            <div className="flex items-center justify-between rounded-lg border border-[#34a87a]/55 bg-[#163126]/90 px-4 py-2.5 text-xs text-[#d3efe2]">
              <span>✓ 三层音值二叉树已全部听辨完成！</span>
              <button
                type="button"
                onClick={() => goToBeat(2, true)}
                className="cursor-pointer rounded-sm bg-[#d4a853] px-3.5 py-1.5 font-bold text-[#17110c]"
              >
                进入宣纸小节拼装台 →
              </button>
            </div>
          )}
        </div>
      );
    }

    if (beatIdx === 2) {
      return (
        <MeasureBuilderBench
          onAllThreeSolved={(recipes) => {
            setEp04SavedRecipes(recipes);
            markBeatDone(2);
          }}
        />
      );
    }

    if (beatIdx === 3) {
      return (
        <div className="mx-auto max-w-3xl rounded-xl border border-[#d4a853]/35 bg-[#15100c]/94 p-6 space-y-5 backdrop-blur-sm">
          <div className="font-display text-base font-bold text-[#f6efe2]">
            ◆ 4 拍全音符长音气息稳态监测（强 - 弱 - 次强 - 弱）
          </div>
          <div className="grid grid-cols-4 gap-2.5 text-center">
            {[
              { n: 1, tag: '第 1 拍 · 强' },
              { n: 2, tag: '第 2 拍 · 弱' },
              { n: 3, tag: '第 3 拍 · 次强' },
              { n: 4, tag: '第 4 拍 · 弱（勿早断）' },
            ].map((b) => (
              <div
                key={b.n}
                className={`rounded-lg border p-3 transition ${
                  ep04SustainBeat === b.n
                    ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c] font-bold'
                    : ep04SustainBeat > b.n
                      ? 'border-[#34a87a]/55 bg-[#163126] text-[#a9ebcf]'
                      : 'border-[#d4a853]/25 bg-[#1b1510] text-[#b5a795]'
                }`}
              >
                <div className="font-mono-num text-xl font-bold">{b.n}</div>
                <div className="mt-1 text-[11px]">{b.tag}</div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[#cfc2b0]">
              <span>4 拍长音气息完整度（过关红线 ≥ 85%）</span>
              <span className="font-mono-num font-bold text-[#e4c686]">{ep04SustainPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#261e18]">
              <div
                className="h-full bg-gradient-to-r from-[#d4a853] to-[#34a87a] transition-all duration-100"
                style={{ width: `${ep04SustainPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => runSustainBreath('full')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
            >
              <Mic className="h-3.5 w-3.5" /> 开始 4 拍长音稳态演练
            </button>
            <button
              type="button"
              onClick={() => runSustainBreath('short')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/40 bg-[#251b13] px-3 py-2 text-xs text-[#f2d699]"
            >
              <Wand2 className="h-3.5 w-3.5" /> 对比常见错误：2.5 拍提前断气
            </button>
          </div>

          {ep04SustainMsg && (
            <div className="rounded-lg border border-[#d4a853]/35 bg-[#1d1611] px-4 py-2.5 text-xs text-[#f2e8d9]">
              {ep04SustainMsg}
            </div>
          )}
        </div>
      );
    }

    if (beatIdx === 4) {
      return (
        <div className="space-y-3">
          <EmbeddedTeacherDemo
            demos={EP04_BEAT4_DURATION_DEMOS}
            challengeBadge={completedBeats[4] ? '✓ 已完成 4/4 长短音示范' : '看示范并点击任意琴键感受延音'}
            onStudentKeyClick={() => markBeatDone(4)}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                markBeatDone(4);
                goToBeat(5, true);
              }}
              className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
            >
              完成观摩，签发第 04 课印章 →
            </button>
          </div>
        </div>
      );
    }
  }

  // ==================== LESSON 05 BEATS 1..4 ====================
  if (activeLesson === 'ep05') {
    if (beatIdx === 1) {
      return (
        <div className="mx-auto max-w-2xl rounded-xl border border-[#d4a853]/35 bg-[#15100c]/94 p-6 space-y-5 backdrop-blur-sm">
          <div className="font-display text-base font-bold text-[#f6efe2]">
            ◆ 音乐学院三步零滑音协议：听准 → 闭嘴默唱 → 干脆命中
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { s: 1, title: '① 听清标准音', desc: '专注捕捉 261.6 Hz 中心频率' },
              { s: 2, title: '② 闭嘴心里默唱', desc: '给大脑 2 秒建好内听觉靶标' },
              { s: 3, title: '③ 干脆发声命中', desc: '0ms 起音直中靶心不滑坡' },
            ].map((step) => (
              <div
                key={step.s}
                className={`rounded-lg border p-4 text-center transition ${
                  ep05StepPhase === step.s
                    ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                    : ep05StepPhase > step.s
                      ? 'border-[#34a87a]/55 bg-[#163126] text-[#c8ebd9]'
                      : 'border-[#d4a853]/25 bg-[#1c1611] text-[#cfc2b0]'
                }`}
              >
                <div className="font-display text-sm font-bold">{step.title}</div>
                <div className="mt-1 text-[11px] opacity-90">{step.desc}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={runEp05ThreeStep}
              className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#d4a853] px-5 py-2.5 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> 启动三步默唱倒计时演练
            </button>
            {ep05StepPhase === 3 && (
              <button
                type="button"
                onClick={() => goToBeat(2, true)}
                className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2]"
              >
                三步已记牢，进入 120ms 滑音雷达特训 →
              </button>
            )}
          </div>
        </div>
      );
    }

    if (beatIdx === 2) {
      return (
        <GlideDrillBench
          targets={EP05_GLIDE_TARGETS}
          onProgress={(recs) => {
            setEp05Records(recs);
            const passedCnt = Object.values(recs).filter((r) => r.result.passed).length;
            if (passedCnt >= 3) {
              markBeatDone(2);
              const avgRms = Math.round(
                Object.values(recs).reduce((a, r) => a + r.result.rmsCents, 0) / Object.values(recs).length,
              );
              onCourseTelemetry?.(avgRms, Math.min(96, 70 + passedCnt * 7));
            }
          }}
        />
      );
    }

    if (beatIdx === 3) {
      const notes = EP05_GLIDE_TARGETS.map((t) => {
        const rec = ep05Records[t.id];
        return {
          midi: t.midi,
          beats: 1,
          label: t.label,
          centsError: rec ? rec.result.steadyMeanCents : undefined,
          glideDetected: rec ? rec.result.glideDetected : false,
          status: rec ? (rec.result.passed ? ('accurate' as const) : ('error' as const)) : undefined,
        };
      });
      const recCount = Object.keys(ep05Records).length;
      const cleanCount = Object.values(ep05Records).filter((r) => !r.result.glideDetected).length;
      const zeroGlidePct = recCount > 0 ? Math.round((cleanCount / recCount) * 100) : 100;

      return (
        <div className="mx-auto max-w-3xl rounded-xl border border-[#d4a853]/35 bg-[#15100c]/94 p-5 space-y-4 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-display text-base font-bold text-[#f6efe2]">
              ◆ 教授红铅笔起音诊断谱（点击音符复听标准音高）
            </div>
            <span className="font-mono-num text-xs font-bold text-[#6fd0a7]">
              已测 {recCount}/4 音 · 无滑音率 {zeroGlidePct}%
            </span>
          </div>

          <StaffNotation
            notes={notes}
            timeSignature={[4, 4]}
            showSolfege={false}
            height={166}
            editionTitle="G1 第 05 课 · 单音零滑音红铅笔成绩单"
            onNoteClick={(n) => {
              pianoSynth.playNote(n.midi, 0.9, 0, 0.78, 'piano');
              markBeatDone(3);
            }}
          />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                markBeatDone(3);
                goToBeat(4, true);
              }}
              className="cursor-pointer rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c]"
            >
              完成复盘，进入林汐老师预听示范 →
            </button>
          </div>
        </div>
      );
    }

    if (beatIdx === 4) {
      return (
        <div className="space-y-3">
          <EmbeddedTeacherDemo
            demos={EP05_BEAT4_PREHEAR_DEMOS}
            challengeBadge={completedBeats[4] ? '✓ 已完成预听示范' : '看示范并在留白拍心里默唱'}
            onStudentKeyClick={() => markBeatDone(4)}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                markBeatDone(4);
                goToBeat(5, true);
              }}
              className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
            >
              完成预听练习，领取第 05 课火漆章 →
            </button>
          </div>
        </div>
      );
    }
  }

  // ==================== LESSON 06 BEATS 1..4 (4-STATION EXAM) ====================
  if (activeLesson === 'ep06') {
    if (beatIdx === 1) {
      const curT = EP06_KEYBOARD_TARGETS[ep06KbdStep];
      return (
        <div className="rounded-xl border border-[#d4a853]/35 bg-[#15100c]/94 p-4 sm:p-5 space-y-3.5 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-base font-bold text-[#f6efe2]">
                ◆ 第一关考题：{ep06KbdFound.length === 3 ? '全部 3 音定位完成！' : `请在下方钢琴零迟疑点出「${curT.label}」`}
              </div>
              <div className="text-xs text-[#b5a795]">
                考官无伴奏口令定位测试（进度 {ep06KbdFound.length} / 3）
              </div>
            </div>
            <div className="flex gap-1.5">
              {EP06_KEYBOARD_TARGETS.map((t) => {
                const ok = ep06KbdFound.includes(t.midi);
                return (
                  <span
                    key={t.midi}
                    className={`rounded-sm px-2 py-0.5 font-mono-num text-[11px] font-bold ${
                      ok ? 'bg-[#163126] text-[#9be4c5] border border-[#34a87a]/55' : 'bg-[#1d1611] text-[#9e907f] border border-[#d4a853]/25'
                    }`}
                  >
                    {ok ? `✓ ${t.label}` : `○ ${t.label}`}
                  </span>
                );
              })}
            </div>
          </div>

          <PianoTeacherStage
            frame={ep06KbdFrame}
            showFingerNumbers={false}
            showNoteNames={false}
            onKeyClick={handleEp06KbdClick}
          />

          {ep06KbdMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d4a853]/40 bg-[#1d1611] px-4 py-2.5 text-xs text-[#f2d89f]">
              <span>{ep06KbdMsg}</span>
              {ep06KbdFound.length === 3 && (
                <button
                  type="button"
                  onClick={() => goToBeat(2, true)}
                  className="cursor-pointer rounded-sm bg-[#d4a853] px-3.5 py-1 font-bold text-[#17110c]"
                >
                  进入第二关听觉盲测 →
                </button>
              )}
            </div>
          )}
        </div>
      );
    }

    if (beatIdx === 2) {
      return (
        <div className="mx-auto max-w-2xl rounded-xl border border-[#d4a853]/35 bg-[#15100c]/94 p-6 space-y-4 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="font-display text-base font-bold text-[#f6efe2]">
              ◆ 第二关：纯八度与微音差综合盲听（4 题）
            </div>
            <span className="font-mono-num text-xs font-bold text-[#e4c686]">
              得分 {ep06EarCorrect} / {EP06_EXAM_EAR_QUESTIONS.length}
            </span>
          </div>

          {!ep06EarDone && curEp06Ear ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d4a853]/25 bg-[#1d1611] px-4 py-3">
                <span className="text-xs font-semibold text-[#f6efe2]">{curEp06Ear.prompt}</span>
                <button
                  type="button"
                  onClick={() => playEp06EarQuestion(curEp06Ear)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-3.5 py-1.5 text-xs font-bold text-[#17110c]"
                >
                  <Volume2 className="h-3.5 w-3.5" /> 播放考题音频
                </button>
              </div>
              <div className={`grid gap-3 ${curEp06Ear.options.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                {curEp06Ear.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleAnswerEp06Ear(opt.id)}
                    className="cursor-pointer rounded-lg border border-[#d4a853]/35 bg-[#1e1712] px-3 py-4 text-center font-display text-sm font-bold text-[#f6efe2] hover:border-[#d4a853] hover:bg-[#2a1f16]"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {ep06EarMsg && <div className="text-xs text-[#e4c686]">{ep06EarMsg}</div>}
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#34a87a]/55 bg-[#163126]/90 px-4 py-3 text-xs text-[#d3efe2]">
              <span>
                <CheckCircle2 className="mr-1.5 inline h-4 w-4 text-[#5ce0a8]" />
                第二关完成！综合声学听辨答对 {ep06EarCorrect} / 4 题（{Math.round((ep06EarCorrect / 4) * 100)}%），已写入基线档案！
              </span>
              <button
                type="button"
                onClick={() => goToBeat(3, true)}
                className="cursor-pointer rounded-sm bg-[#d4a853] px-3.5 py-1.5 font-bold text-[#17110c]"
              >
                进入第三关静音稳拍 →
              </button>
            </div>
          )}
        </div>
      );
    }

    if (beatIdx === 3) {
      return (
        <RhythmTapBench
          key="ep06-exam-rhythm"
          mode="silent_drift"
          bpm={80}
          onComplete={(s) => {
            if (typeof s.silentDriftPct === 'number') setEp06RhythmDrift(s.silentDriftPct);
            if (typeof s.avgAbsErrorMs === 'number') setEp06RhythmMs(s.avgAbsErrorMs);
            markBeatDone(3);
          }}
        />
      );
    }

    if (beatIdx === 4) {
      return (
        <GlideDrillBench
          targets={[
            { id: 'c1', midi: 60, label: '考题一：c1 (Do)' },
            { id: 'g1', midi: 67, label: '考题二：g1 (Sol)' },
          ]}
          onProgress={(recs) => {
            setEp06VocalRecords(recs);
            if (Object.keys(recs).length >= 2) {
              markBeatDone(4);
            }
          }}
        />
      );
    }
  }

  // ==================== BEAT 5: CERTIFICATES & EP06 ARCHIVAL RADAR DOSSIER ====================
  if (activeLesson === 'ep06') {
    const radarScores = {
      pitchDiscrimination: ep06Dossier.radarAxes[0].score,
      auditoryMemory: ep06Dossier.radarAxes[4].score,
      rhythmicPrecision: ep06Dossier.radarAxes[1].score,
      harmonicSyntax: ep06Dossier.radarAxes[3].score,
      audiationTransfer: ep06Dossier.radarAxes[2].score,
      structuralAnalysis: ep06Dossier.radarAxes[5].score,
    };

    return (
      <div className="mx-auto max-w-4xl urtext-sheet rounded-xl border-2 border-[#c9b898] p-6 space-y-5 shadow-[0_24px_60px_rgba(4,2,1,0.78)]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#2c221a] pb-4">
          <div>
            <div className="font-latin text-xs tracking-[0.26em] text-[#6d5943] uppercase">
              OpusCore Conservatory · Grade 1 Unit 1 Official Baseline Dossier
            </div>
            <h3 className="font-display mt-1 text-2xl font-bold text-[#1d1713]">
              《一年级第一单元初始音乐认知基线档案》
            </h3>
            <div className="mt-1 text-xs font-bold text-[#1c694b]">
              综合评定：{ep06Dossier.tierTitle}（综合分 {ep06Dossier.overallScore} / 100）
            </div>
          </div>
          <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#b54752] bg-[#8b1e2a] text-center text-[#f6efe2] shadow-lg">
            <Award className="h-5 w-5 text-[#e4c686]" />
            <span className="font-display text-[10px] font-bold tracking-wider">单元通关</span>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12 items-center">
          {/* Real 6-Axis Archival Urtext Radar Chart */}
          <div className="lg:col-span-6 rounded-lg border border-[#d3c3a6] bg-[#faf4e8] p-3">
            <RadarChart scores={radarScores} theme="urtext" />
          </div>

          {/* 4-Station Quantitative Measurements + Scientific Parent Guidance */}
          <div className="space-y-3 lg:col-span-6 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
                <div className="text-[#6d5943]">第一关 · 键盘定位</div>
                <div className="font-mono-num mt-1 text-base font-bold text-[#1d1713]">
                  {ep06KbdFound.length} / 3 命中
                </div>
              </div>
              <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
                <div className="text-[#6d5943]">第二关 · 综合听辨</div>
                <div className="font-mono-num mt-1 text-base font-bold text-[#1c694b]">
                  {ep06EarCorrect} / 4（{Math.round((ep06EarCorrect / 4) * 100)}%）
                </div>
              </div>
              <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
                <div className="text-[#6d5943]">第三关 · 静音漂移</div>
                <div className="font-mono-num mt-1 text-base font-bold text-[#8f5a12]">
                  {ep06RhythmDrift !== null ? `${ep06RhythmDrift}% (${ep06RhythmMs}ms)` : '未测（默认基线）'}
                </div>
              </div>
              <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
                <div className="text-[#6d5943]">第四关 · 零滑音模唱</div>
                <div className="font-mono-num mt-1 text-base font-bold text-[#1c694b]">
                  {Object.keys(ep06VocalRecords).length > 0
                    ? `${Object.values(ep06VocalRecords).filter((r) => r.result.passed).length}/${Object.keys(ep06VocalRecords).length} 通过`
                    : '未测（默认基线）'}
                </div>
              </div>
            </div>

            <div className="rounded-md border border-[#d3c3a6] bg-[#f1e7d5] p-3.5 leading-relaxed text-[#2e241b]">
              <div className="font-display mb-1 flex items-center gap-1.5 font-bold text-[#8f2026]">
                <Sparkles className="h-3.5 w-3.5" /> 给家长的客观声学评价
              </div>
              <p>{ep06Dossier.parentSummary}</p>
              <p className="mt-1.5 font-semibold text-[#1c694b]">下阶段建议：{ep06Dossier.nextStepAdvice}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d3c3a6] pt-3">
          <button
            type="button"
            onClick={onShowAllLessons}
            className="cursor-pointer rounded-sm border border-[#7a6854] px-4 py-2 text-xs font-semibold text-[#2c221a] hover:bg-[#e7dac3]"
          >
            查看 24 课时全景课表
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => switchLesson('ep07', true)}
              className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
            >
              进入第二单元第 07 课：G 谱号与 c1–e1 →
            </button>
            <button
              type="button"
              onClick={() => onJumpToLab?.('teacher')}
              className="cursor-pointer rounded-sm bg-[#8f2026] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#a82930]"
            >
              进入数字老师播放器精练指法
            </button>
            <button
              type="button"
              onClick={onRestartCourse}
              className="cursor-pointer rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
            >
              重新体检一次
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Standard Wax-Sealed Certificate for Ep03, Ep04, Ep05
  const certMeta =
    activeLesson === 'ep03'
      ? {
          title: '2/4 拍内心恒拍过关证书',
          metricLabel: '静音续拍与微时值',
          metricVal:
            ep03SilentDrift !== null
              ? `漂移 ${ep03SilentDrift}% · ${ep03PulseMs}ms`
              : ep03PulseMs !== null
                ? `均差 ${ep03PulseMs}ms`
                : '已完成律动演练',
          concept: '2/4 强弱 · 静音恒拍 · 𝄽',
          advice: '孩子已初步建立脱离机械节拍器后的内心稳拍意识与四分休止收手控制，建议本周用 80 BPM 每天拍击 2 分钟保持毫秒手感。',
          nextLesson: 'ep04' as EpisodeAudioKey,
          nextLabel: '进入第 04 课：音符分身术与 4/4 拍 →',
        }
      : activeLesson === 'ep04'
        ? {
            title: '4/4 拍音值架构过关证书',
            metricLabel: '4/4 小节拼装 / 长音',
            metricVal: `${ep04SavedRecipes.length}/3 组合 · 长音 ${ep04SustainPct}%`,
            concept: '全(4) · 二分(2) · 四分(1)',
            advice: '孩子已能用数学逻辑精确换算全/二分/四分音符与休止符，并体验了 4 拍完整长音气息控制。下一课将攻克专业附小最看重的零滑音起音！',
            nextLesson: 'ep05' as EpisodeAudioKey,
            nextLabel: '进入第 05 课：零滑音单音模唱特训 →',
          }
        : {
            title: '零滑音单音模唱过关证书',
            metricLabel: '120ms 无滑音率',
            metricVal:
              Object.keys(ep05Records).length > 0
                ? `${Math.round((Object.values(ep05Records).filter((r) => !r.result.glideDetected).length / Object.keys(ep05Records).length) * 100)}%`
                : '已完成默唱协议',
            concept: '听准 → 默唱 → 零滑音',
            advice: '“先在心里默唱再直接命中”是区分音乐学院专业训练与业余跟唱的分水岭。第一单元 5 节精讲已全部修完，现在可以正式挑战第 06 课阶段声学体检！',
            nextLesson: 'ep06' as EpisodeAudioKey,
            nextLabel: '立即挑战第 06 课：第一单元阶段体检 →',
          };

  return (
    <div className="mx-auto max-w-2xl urtext-sheet rounded-xl border-2 border-[#c9b898] p-6 sm:p-7 space-y-5 shadow-[0_24px_60px_rgba(4,2,1,0.75)]">
      <div className="flex items-start justify-between gap-4 border-b-2 border-[#2c221a] pb-4">
        <div>
          <div className="font-latin text-xs tracking-[0.26em] text-[#6d5943] uppercase">
            OpusCore Conservatory · Grade 1 Lesson 0{course.lessonNumber} Seal
          </div>
          <h3 className="font-display mt-1 text-2xl font-bold text-[#1d1713]">{certMeta.title}</h3>
        </div>
        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#b54752] bg-[#8b1e2a] text-center text-[#f6efe2] shadow-lg">
          <Award className="h-5 w-5 text-[#e4c686]" />
          <span className="font-display text-[10px] font-bold tracking-wider">通关印</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
          <div className="text-[#6d5943]">互动关卡通关</div>
          <div className="font-display mt-1 text-xl font-bold text-[#1d1713]">{completedCount} / 5 幕</div>
        </div>
        <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
          <div className="text-[#6d5943]">{certMeta.metricLabel}</div>
          <div className="font-mono-num mt-1 text-base font-bold text-[#1c694b]">{certMeta.metricVal}</div>
        </div>
        <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
          <div className="text-[#6d5943]">已掌握核心概念</div>
          <div className="font-display mt-1 text-sm font-bold text-[#8f5a12]">{certMeta.concept}</div>
        </div>
      </div>

      <div className="rounded-md border border-[#d3c3a6] bg-[#f1e7d5] p-4 text-xs leading-relaxed text-[#2e241b]">
        <div className="font-display mb-1 flex items-center gap-1.5 font-bold text-[#8f2026]">
          <Sparkles className="h-3.5 w-3.5" /> 给家长的科学反馈（非玄学评价）
        </div>
        {certMeta.advice}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onShowAllLessons}
          className="cursor-pointer rounded-sm border border-[#7a6854] px-4 py-2 text-xs font-semibold text-[#2c221a] hover:bg-[#e7dac3]"
        >
          浏览 24 课时路线
        </button>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => switchLesson(certMeta.nextLesson, true)}
            className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
          >
            {certMeta.nextLabel}
          </button>
          <button
            type="button"
            onClick={onRestartCourse}
            className="cursor-pointer rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
          >
            重播第 0{course.lessonNumber} 课
          </button>
        </div>
      </div>
    </div>
  );
};
