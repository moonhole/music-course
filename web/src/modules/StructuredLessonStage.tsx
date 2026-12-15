import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Play,
  Sparkles,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { DynamicsEnvelopeBench } from '../components/DynamicsEnvelopeBench';
import { EmbeddedTeacherDemo, type EmbeddedDemoPreset } from '../components/EmbeddedTeacherDemo';
import { GrandStaffBench, type GrandStaffAnchorTarget } from '../components/GrandStaffBench';
import { IntervalEarBench } from '../components/IntervalEarBench';
import { MiniComposerBench } from '../components/MiniComposerBench';
import { PentatonicImprovBench, type PentatonicModeId } from '../components/PentatonicImprovBench';
import { PianoTeacherStage } from '../components/PianoTeacherStage';
import { RadarChart } from '../components/RadarChart';
import { RhythmDictationBench } from '../components/RhythmDictationBench';
import { ScoreAnatomyBench, type AnatomyWorkId } from '../components/ScoreAnatomyBench';
import { SightSingingPhraseBench } from '../components/SightSingingPhraseBench';
import { StaffFlashcardBench } from '../components/StaffFlashcardBench';
import { StaffNotation } from '../components/StaffNotation';
import {
  ThreeNoteMemoryBench,
  type ThreeNoteGroupSpec,
} from '../components/ThreeNoteMemoryBench';
import { TriadChordBuilderBench } from '../components/TriadChordBuilderBench';
import { pianoSynth } from '../engine/audioSynth';
import {
  createCustomMelodyMixState,
  type EnsembleMixState,
} from '../engine/ensembleRulesEngine';
import { midiToNoteName } from '../engine/musicTheory';
import type { EpisodeAudioKey } from '../engine/narrationPlayer';
import { evaluatePianoFrame, type TeacherScoreProgram } from '../engine/teacherPlayerEngine';
import type {
  DictationPatternSpec,
  IntervalTrialSpec,
  SightPhraseNote,
  Unit2IntervalKind,
} from '../engine/unit2Drills';

// ============================================================================
// STRONGLY-TYPED DISCRIMINATED UNION FOR ALL CONSERVATORY INTERACTIVE BEATS
// ============================================================================

export type StructuredBeatPayload =
  | {
      kind: 'audio-quiz';
      prompt: string;
      subtitle: string;
      samples: Array<{
        id: string;
        label: string;
        /** Each chord/step is { midis, durBeats, delayBeats, timbre? } */
        events: Array<{ midis: number[]; durSec: number; delaySec: number; timbre?: 'piano' | 'violin' | 'guitar' }>;
      }>;
      options: Array<{ id: string; label: string; ok: boolean; explanation: string }>;
      staffPreview?: Array<{ midi: number; beats: number; measure: number; label?: string }>;
      staffClef?: 'treble' | 'bass';
      staffTimeSig?: [number, number];
    }
  | {
      kind: 'grand-staff';
      title: string;
      subtitle: string;
      targets?: GrandStaffAnchorTarget[];
    }
  | {
      kind: 'pentatonic-improv';
      mode: PentatonicModeId;
      title: string;
      subtitle: string;
      minNotes?: number;
      withDroneBass?: boolean;
    }
  | {
      kind: 'interval-ear';
      title: string;
      subtitle: string;
      choices: Unit2IntervalKind[];
      trials: IntervalTrialSpec[];
    }
  | {
      kind: 'flashcard';
      title: string;
      subtitle: string;
      notePool: number[];
      sequence: number[];
      timeLimitMs?: number;
    }
  | {
      kind: 'rhythm-dictation';
      patterns: DictationPatternSpec[];
      bpm?: number;
    }
  | {
      kind: 'sight-singing';
      title: string;
      subtitle: string;
      phrase: SightPhraseNote[];
      timeSignature?: [number, number];
      bpm?: number;
    }
  | {
      kind: 'three-note-memory';
      title: string;
      subtitle: string;
      groups: ThreeNoteGroupSpec[];
      notePool: number[];
    }
  | {
      kind: 'dynamics-envelope';
      title: string;
      subtitle: string;
    }
  | {
      kind: 'mini-composer';
      title: string;
      subtitle: string;
      mode: 'pentatonic-c' | 'c-major' | 'a-minor';
    }
  | {
      kind: 'triad-harmony';
      title: string;
      subtitle: string;
      mode: 'ear-major-minor' | 'progression-c-major' | 'progression-a-minor';
    }
  | {
      kind: 'score-anatomy';
      workId: AnatomyWorkId;
    }
  | {
      kind: 'keyboard-drill';
      title: string;
      subtitle: string;
      sequence: Array<{ midi: number; finger: 1 | 2 | 3 | 4 | 5; label: string }>;
      bassDroneMidi?: number;
    }
  | {
      kind: 'teacher-demo';
      demos: EmbeddedDemoPreset[];
      challengeBadge: string;
    }
  | {
      kind: 'exam-briefing';
      examTitle: string;
      stations: Array<{ step: string; title: string; desc: string }>;
      ctaLabel: string;
    }
  | {
      kind: 'completion-seal';
      sealSubtitle: string;
      sealTitle: string;
      summary: string;
      nextLesson?: EpisodeAudioKey;
      nextLabel?: string;
    }
  | {
      kind: 'archival-whitepaper';
      latinTag: string;
      title: string;
      subtitle: string;
      gradeBadge: string;
      baselineLabel: string;
      currentLabel: string;
      baselineScores: [number, number, number, number, number, number];
      currentScores: [number, number, number, number, number, number];
      axisLabels: [string, string, string, string, string, string];
      parentAdvice: string;
      nextLesson?: EpisodeAudioKey;
      nextLabel?: string;
    };

export interface StructuredLessonSpec {
  key: EpisodeAudioKey;
  grade: 'G1' | 'G2';
  unitNumber: 1 | 2 | 3 | 4;
  lessonNumber: number;
  badge: string;
  title: string;
  shortTitle: string;
  beats: Array<{
    id: number;
    shortLabel: string;
    actTitle: string;
    backdrop: string;
    narration: string;
    hasCheckpoint: boolean;
    checkpointTitle?: string;
    payload: StructuredBeatPayload;
  }>;
}

interface StructuredLessonStageProps {
  spec: StructuredLessonSpec;
  beatIdx: number;
  markBeatDone: (idx: number) => void;
  goToBeat: (nextIdx: number, startNarration?: boolean) => void;
  switchLesson: (lesson: EpisodeAudioKey, autoPlay?: boolean) => void;
  onCourseTelemetry?: (jndCents: number, radarPitchScore: number) => void;
  onJumpToLab?: (tab: 'sight' | 'ear' | 'curriculum' | 'teacher') => void;
  onSendMelodyToMixer?: (mix: EnsembleMixState) => void;
  onShowAllLessons: () => void;
  onRestartCourse: () => void;
}

const EMPTY_PIANO_PROG: TeacherScoreProgram = {
  id: 'struct-kbd-pad',
  title: '三角钢琴',
  subtitle: '',
  instrument: 'piano',
  gradeTag: 'G1-G2',
  bpm: 80,
  timeSignature: [4, 4],
  totalBeats: 4,
  teacherIntro: '',
  pedagogyFocus: '',
  pianoEvents: [],
};

/**
 * Universal High-Craftsmanship Conservatory Stage Renderer for Grade 1 Sem 2 (L13–24)
 * and Grade 2 Full Year (L01–24), dispatching every beat to its authentic interactive bench!
 */
export const StructuredLessonStage: React.FC<StructuredLessonStageProps> = ({
  spec,
  beatIdx,
  markBeatDone,
  goToBeat,
  switchLesson,
  onCourseTelemetry,
  onJumpToLab,
  onSendMelodyToMixer,
  onShowAllLessons,
  onRestartCourse,
}) => {
  const beat = spec.beats[beatIdx] ?? spec.beats[0];
  const payload = beat.payload;

  // Per-beat transient interactive state (keyed by spec.key + beatIdx via React reset)
  const [quizFeedback, setQuizFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [kbdStep, setKbdStep] = useState<number>(0);
  const [kbdMsg, setKbdMsg] = useState<string | null>(null);

  // Reset transient state cleanly when lesson or beat changes
  React.useEffect(() => {
    setQuizFeedback(null);
    setKbdStep(0);
    setKbdMsg(null);
  }, [spec.key, beatIdx]);

  const kbdFrame = useMemo(() => {
    const base = evaluatePianoFrame(EMPTY_PIANO_PROG, 0, 'both');
    if (payload.kind === 'keyboard-drill' && kbdStep < payload.sequence.length) {
      const target = payload.sequence[kbdStep];
      base.pressedMidis.set(target.midi, { hand: 'R', finger: target.finger, pressAmount: 0.92 });
      if (payload.bassDroneMidi) {
        base.pressedMidis.set(payload.bassDroneMidi, { hand: 'L', finger: 5, pressAmount: 0.72 });
      }
    }
    return base;
  }, [kbdStep, payload]);

  const playAudioEvents = (
    events: Array<{ midis: number[]; durSec: number; delaySec: number; timbre?: 'piano' | 'violin' | 'guitar' }>,
  ) => {
    pianoSynth.stopAll();
    for (const ev of events) {
      for (const m of ev.midis) {
        if (ev.timbre === 'violin') pianoSynth.playViolinNote(m, ev.durSec, ev.delaySec, 0.74, 'detache');
        else if (ev.timbre === 'guitar') pianoSynth.playGuitarNote(m, ev.durSec, ev.delaySec, 0.74);
        else pianoSynth.playNote(m, ev.durSec, ev.delaySec, 0.74, 'piano');
      }
    }
  };

  switch (payload.kind) {
    case 'audio-quiz':
      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-6 space-y-4">
          <div>
            <div className="font-display text-base font-bold text-[#f6efe2]">{payload.prompt}</div>
            <div className="mt-1 text-xs text-[#b5a795]">{payload.subtitle}</div>
          </div>

          {payload.staffPreview && payload.staffPreview.length > 0 && (
            <StaffNotation
              notes={payload.staffPreview}
              clef={payload.staffClef ?? 'treble'}
              timeSignature={payload.staffTimeSig ?? [4, 4]}
              showSolfege={false}
              height={146}
              editionTitle="宣纸听辨参照谱（点击任意音符试听）"
              onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.8, 0, 0.76, 'piano')}
            />
          )}

          {payload.samples.length > 0 && (
            <div className={`grid gap-2.5 ${payload.samples.length <= 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
              {payload.samples.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => playAudioEvents(s.events)}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#d4a853]/45 bg-[#221912] px-4 py-3 text-xs font-bold text-[#f6efe2] hover:border-[#d4a853] hover:bg-[#2d2117]"
                >
                  <Volume2 className="h-4 w-4 text-[#d4a853]" />
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <div className={`grid gap-2.5 ${payload.options.length <= 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            {payload.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setQuizFeedback({ ok: opt.ok, text: opt.explanation });
                  if (opt.ok) markBeatDone(beatIdx);
                }}
                className="cursor-pointer rounded-lg border border-[#d4a853]/35 bg-[#1b1510] px-3.5 py-3 text-left text-xs font-semibold text-[#f5eee2] transition hover:border-[#d4a853] hover:bg-[#281e15]"
              >
                {opt.label}
              </button>
            ))}
          </div>

          {quizFeedback && (
            <div
              className={`flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-xs ${
                quizFeedback.ok
                  ? 'border-[#34a87a]/55 bg-[#12261d] text-[#c3f2dc]'
                  : 'border-[#c43140]/55 bg-[#2a1316] text-[#f8c1c7]'
              }`}
            >
              {quizFeedback.ok && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ce0a8]" />}
              <span>{quizFeedback.text}</span>
            </div>
          )}
        </div>
      );

    case 'grand-staff':
      return (
        <GrandStaffBench
          key={`${spec.key}-${beatIdx}`}
          title={payload.title}
          subtitle={payload.subtitle}
          targets={payload.targets}
          onComplete={() => markBeatDone(beatIdx)}
        />
      );

    case 'pentatonic-improv':
      return (
        <PentatonicImprovBench
          key={`${spec.key}-${beatIdx}`}
          mode={payload.mode}
          title={payload.title}
          subtitle={payload.subtitle}
          minNotes={payload.minNotes}
          withDroneBass={payload.withDroneBass}
          onComplete={() => markBeatDone(beatIdx)}
          onSendToMixer={
            onSendMelodyToMixer
              ? ({ notes, mode, title }) => {
                  onSendMelodyToMixer(
                    createCustomMelodyMixState(
                      notes.map((midi) => ({ midi, beats: 1 })),
                      {
                        modeId: mode === 'g-zhi' ? 'pent_zhi' : 'pent_gong',
                        title: `我的五声创作 · ${title.slice(0, 12)}`,
                        timeSignature: [4, 4],
                        bpm: 92,
                      },
                    ),
                  );
                }
              : undefined
          }
        />
      );

    case 'interval-ear':
      return (
        <IntervalEarBench
          key={`${spec.key}-${beatIdx}`}
          title={payload.title}
          subtitle={payload.subtitle}
          choices={payload.choices}
          trials={payload.trials}
          onComplete={(rep) => {
            if (rep.passed) markBeatDone(beatIdx);
            onCourseTelemetry?.(18, rep.accuracyPct);
          }}
        />
      );

    case 'flashcard':
      return (
        <StaffFlashcardBench
          key={`${spec.key}-${beatIdx}`}
          title={payload.title}
          subtitle={payload.subtitle}
          notePool={payload.notePool}
          sequence={payload.sequence}
          timeLimitMs={payload.timeLimitMs}
          onComplete={(rep) => {
            if (rep.passed) markBeatDone(beatIdx);
          }}
        />
      );

    case 'rhythm-dictation':
      return (
        <RhythmDictationBench
          key={`${spec.key}-${beatIdx}`}
          patterns={payload.patterns}
          bpm={payload.bpm}
          onAllSolved={() => markBeatDone(beatIdx)}
        />
      );

    case 'sight-singing':
      return (
        <SightSingingPhraseBench
          key={`${spec.key}-${beatIdx}`}
          title={payload.title}
          subtitle={payload.subtitle}
          phrase={payload.phrase}
          timeSignature={payload.timeSignature}
          bpm={payload.bpm}
          onReport={(rep) => {
            if (rep.passed) markBeatDone(beatIdx);
            onCourseTelemetry?.(rep.rmsCents, rep.accuracyPct);
          }}
        />
      );

    case 'three-note-memory':
      return (
        <ThreeNoteMemoryBench
          key={`${spec.key}-${beatIdx}`}
          title={payload.title}
          subtitle={payload.subtitle}
          groups={payload.groups}
          notePool={payload.notePool}
          onComplete={(acc) => {
            markBeatDone(beatIdx);
            onCourseTelemetry?.(15, acc);
          }}
        />
      );

    case 'dynamics-envelope':
      return (
        <DynamicsEnvelopeBench
          key={`${spec.key}-${beatIdx}`}
          title={payload.title}
          subtitle={payload.subtitle}
          onComplete={() => markBeatDone(beatIdx)}
        />
      );

    case 'mini-composer':
      return (
        <MiniComposerBench
          key={`${spec.key}-${beatIdx}`}
          title={payload.title}
          subtitle={payload.subtitle}
          mode={payload.mode}
          onComplete={() => markBeatDone(beatIdx)}
          onSendToMixer={
            onSendMelodyToMixer
              ? ({ notes, mode, title }) => {
                  onSendMelodyToMixer(
                    createCustomMelodyMixState(
                      notes.map((midi) => ({ midi, beats: 1 })),
                      {
                        modeId:
                          mode === 'pentatonic-c'
                            ? 'pent_gong'
                            : mode === 'a-minor'
                              ? 'nat_minor'
                              : 'nat_major',
                        title: `我的 4 小节原创 · ${title.slice(0, 12)}`,
                        timeSignature: [2, 4],
                        bpm: 88,
                      },
                    ),
                  );
                }
              : undefined
          }
        />
      );

    case 'triad-harmony':
      return (
        <TriadChordBuilderBench
          key={`${spec.key}-${beatIdx}`}
          title={payload.title}
          subtitle={payload.subtitle}
          mode={payload.mode}
          onComplete={(acc) => {
            markBeatDone(beatIdx);
            onCourseTelemetry?.(15, acc);
          }}
        />
      );

    case 'score-anatomy':
      return (
        <ScoreAnatomyBench
          key={`${spec.key}-${beatIdx}`}
          workId={payload.workId}
          onComplete={() => markBeatDone(beatIdx)}
          onJumpToTeacher={onJumpToLab ? () => onJumpToLab('teacher') : undefined}
        />
      );

    case 'keyboard-drill': {
      const done = kbdStep >= payload.sequence.length;
      const target = payload.sequence[Math.min(kbdStep, payload.sequence.length - 1)];
      return (
        <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-[#f6efe2]">
                {payload.title} — {done ? '全部精准弹完！' : `请按响 ${target.finger}指 ${target.label}`}
              </div>
              <div className="text-xs text-[#b5a795]">{payload.subtitle}</div>
            </div>
            <span className="font-mono-num text-xs font-bold text-[#e4c686]">
              进度 {kbdStep} / {payload.sequence.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {payload.sequence.map((s, idx) => (
              <span
                key={idx}
                className={`rounded-sm px-2.5 py-1 font-mono-num text-xs font-bold ${
                  idx < kbdStep
                    ? 'bg-[#163327] text-[#9be4c5]'
                    : idx === kbdStep
                      ? 'bg-[#d4a853] text-[#17110c]'
                      : 'bg-[#1e1711] text-[#8d7f6e]'
                }`}
              >
                {s.finger}指 {s.label}
              </span>
            ))}
          </div>

          <PianoTeacherStage
            frame={kbdFrame}
            showFingerNumbers={true}
            showNoteNames={true}
            onKeyClick={(midi) => {
              pianoSynth.playNote(midi, 0.85, 0, 0.78, 'piano');
              if (payload.bassDroneMidi && kbdStep % 2 === 0) {
                pianoSynth.playNote(payload.bassDroneMidi, 1.3, 0.02, 0.48, 'piano');
              }
              if (done) return;
              if (midi === target.midi) {
                const next = kbdStep + 1;
                setKbdStep(next);
                if (next >= payload.sequence.length) {
                  setKbdMsg('★ 太稳了！整句键盘弹唱精准通过！');
                  markBeatDone(beatIdx);
                } else {
                  setKbdMsg(`✓ 精准命中 ${target.label}！下一音：${payload.sequence[next].finger}指 ${payload.sequence[next].label}`);
                }
              } else {
                setKbdMsg(`按响了 ${midiToNoteName(midi)}——盯住键盘上的金色高亮键 ${target.label} 再按一次！`);
              }
            }}
          />
          {kbdMsg && <div className="text-xs text-[#f2d89f]">{kbdMsg}</div>}
        </div>
      );
    }

    case 'teacher-demo':
      return (
        <div className="mx-auto w-full max-w-4xl space-y-3">
          <EmbeddedTeacherDemo
            demos={payload.demos}
            challengeBadge={payload.challengeBadge}
            onStudentKeyClick={() => markBeatDone(beatIdx)}
          />
          {onJumpToLab && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onJumpToLab('teacher')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#34a87a]/55 bg-[#132920] px-3.5 py-1.5 text-xs font-bold text-[#a9ebd0] hover:border-[#5ce0a8]"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> 去数字老师播放器开启 AI 实时跟奏 →
              </button>
            </div>
          )}
        </div>
      );

    case 'exam-briefing':
      return (
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#d4a853]/45 bg-[#140f0b]/92 p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#e4c686]">
            <Award className="h-5 w-5" />
            <span className="font-display text-base font-bold text-[#f6efe2]">{payload.examTitle}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            {payload.stations.map((st) => (
              <div key={st.step} className="rounded-lg border border-[#d4a853]/28 bg-[#1b1510] p-3.5 space-y-1">
                <div className="font-mono-num text-[11px] font-bold text-[#d4a853]">{st.step}</div>
                <div className="font-display font-bold text-[#f6efe2]">{st.title}</div>
                <div className="text-[11px] text-[#b5a795]">{st.desc}</div>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                markBeatDone(beatIdx);
                goToBeat(beatIdx + 1, true);
              }}
              className="cursor-pointer rounded-sm bg-[#d4a853] px-5 py-2.5 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
            >
              {payload.ctaLabel}
            </button>
          </div>
        </div>
      );

    case 'completion-seal':
      return (
        <div className="urtext-sheet mx-auto w-full max-w-3xl rounded-xl border-2 border-[#b99b6b] p-6 space-y-4 shadow-[0_22px_54px_rgba(4,2,1,0.72)]">
          <div className="flex items-start justify-between gap-3 border-b-2 border-[#2c221a] pb-3">
            <div>
              <div className="font-latin text-[11px] tracking-[0.2em] text-[#7a6144] uppercase">
                {payload.sealSubtitle}
              </div>
              <h3 className="mt-1 font-display text-xl font-bold text-[#1b1511]">{payload.sealTitle}</h3>
            </div>
            <span className="inline-flex items-center gap-1 rounded-sm bg-[#8f2026] px-3 py-1 text-xs font-bold text-[#fff8ee]">
              <CheckCircle2 className="h-3.5 w-3.5" /> {spec.grade} 第 {String(spec.lessonNumber).padStart(2, '0')} 课通关
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[#352920]">{payload.summary}</p>
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <button
              type="button"
              onClick={onShowAllLessons}
              className="cursor-pointer rounded-sm border border-[#7a6854] px-4 py-2 text-xs font-semibold text-[#2c221a] hover:bg-[#e7dac3]"
            >
              浏览一/二年级 48 课时总表
            </button>
            <div className="flex flex-wrap gap-2">
              {payload.nextLesson && (
                <button
                  type="button"
                  onClick={() => switchLesson(payload.nextLesson!, true)}
                  className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
                >
                  {payload.nextLabel ?? '进入下一课 →'}
                </button>
              )}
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

    case 'archival-whitepaper': {
      const avgCurr = Math.round(payload.currentScores.reduce((s, v) => s + v, 0) / 6);
      const avgBase = Math.round(payload.baselineScores.reduce((s, v) => s + v, 0) / 6);
      const netDelta = avgCurr - avgBase;
      return (
        <div className="urtext-sheet mx-auto w-full max-w-5xl rounded-xl border-2 border-[#b99b6b] p-6 space-y-5 shadow-[0_24px_60px_rgba(4,2,1,0.75)]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#2c221a] pb-4">
            <div>
              <div className="font-latin text-[11px] tracking-[0.22em] text-[#7a6144] uppercase">
                {payload.latinTag}
              </div>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#1b1511]">{payload.title}</h3>
              <p className="mt-1 text-xs text-[#5a4938]">{payload.subtitle}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="inline-flex items-center gap-1.5 rounded-sm bg-[#8f2026] px-3 py-1 font-display text-xs font-bold text-[#fff8ee]">
                <Award className="h-3.5 w-3.5" /> {payload.gradeBadge}
              </span>
              <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#1c694b]">
                <TrendingUp className="h-3.5 w-3.5" /> 综合分 {avgCurr} 分（较初期 +{Math.max(0, netDelta)} 分）
              </span>
            </div>
          </div>

          <div className="grid items-center gap-5 lg:grid-cols-[1.05fr_1fr]">
            <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0]/90 p-3">
              <div className="mb-1 flex flex-wrap items-center justify-center gap-3 text-[10.5px] font-semibold text-[#5a4938]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#996414]" /> {payload.currentLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-[#1c694b]" /> {payload.baselineLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-[#9f2a2b]" /> 央音附小参照线
                </span>
              </div>
              <RadarChart
                theme="urtext"
                scores={{
                  pitchDiscrimination: payload.currentScores[0],
                  auditoryMemory: payload.currentScores[1],
                  rhythmicPrecision: payload.currentScores[2],
                  harmonicSyntax: payload.currentScores[3],
                  audiationTransfer: payload.currentScores[4],
                  structuralAnalysis: payload.currentScores[5],
                }}
                provincialBaseline={{
                  pitchDiscrimination: payload.baselineScores[0],
                  auditoryMemory: payload.baselineScores[1],
                  rhythmicPrecision: payload.baselineScores[2],
                  harmonicSyntax: payload.baselineScores[3],
                  audiationTransfer: payload.baselineScores[4],
                  structuralAnalysis: payload.baselineScores[5],
                }}
              />
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                {payload.axisLabels.map((lbl, idx) => {
                  const delta = payload.currentScores[idx] - payload.baselineScores[idx];
                  return (
                    <div key={lbl} className="rounded-md border border-[#d6c6aa] bg-[#faf3e5] p-2.5">
                      <div className="text-[11px] font-bold text-[#4a3a2a]">{lbl}</div>
                      <div className="mt-1 flex items-baseline justify-between font-mono-num">
                        <span className="text-base font-black text-[#1d1713]">{payload.currentScores[idx]} 分</span>
                        <span className="text-[11px] font-bold text-[#1c694b]">
                          {payload.baselineScores[idx]} → +{delta}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg border border-[#c9b38f] bg-[#f4ead7] p-3.5 text-xs leading-relaxed text-[#2e231a]">
                <div className="mb-1 flex items-center gap-1.5 font-display font-bold text-[#8f2026]">
                  <Sparkles className="h-3.5 w-3.5" /> 学院派客观鉴定与进路建议
                </div>
                <p>{payload.parentAdvice}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={onShowAllLessons}
                  className="cursor-pointer rounded-sm border border-[#7a6854] px-3.5 py-2 text-xs font-semibold text-[#2c221a] hover:bg-[#e7dac3]"
                >
                  浏览 48 课时总课表
                </button>
                <div className="flex flex-wrap gap-2">
                  {payload.nextLesson && (
                    <button
                      type="button"
                      onClick={() => switchLesson(payload.nextLesson!, true)}
                      className="cursor-pointer rounded-sm bg-[#8f2026] px-4 py-2 text-xs font-bold text-[#fff8ee] hover:bg-[#a62632]"
                    >
                      {payload.nextLabel ?? '晋级下一阶段 →'}
                    </button>
                  )}
                  {onJumpToLab && (
                    <button
                      type="button"
                      onClick={() => onJumpToLab('teacher')}
                      className="cursor-pointer rounded-sm bg-[#1c694b] px-3.5 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
                    >
                      去数字老师 AI 跟奏 →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }
  }
};
