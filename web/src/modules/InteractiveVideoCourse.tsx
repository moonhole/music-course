import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Lock,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import rawGrade1 from '@data/grade1-lessons.json';
import rawGrade2 from '@data/grade2-lessons.json';
import { BrassPitchGauge } from '../components/BrassPitchGauge';
import { EmbeddedTeacherDemo } from '../components/EmbeddedTeacherDemo';
import { StaffNotation } from '../components/StaffNotation';
import { VibratingStringLab } from '../components/VibratingStringLab';
import { StructuredLessonStage } from './StructuredLessonStage';
import { Unit1UpperStage } from './Unit1UpperStage';
import { Unit2Stage, type Unit2LessonKey } from './Unit2Stage';
import {
  EP01_BEAT4_TEACHER_DEMOS,
  EP02_BEAT2_TEACHER_DEMOS,
  EP02_OCTAVE_QUIZ_TRIALS,
  EP02_TARGET_C_MIDIS,
  getLessonCourse,
  STRUCTURED_LESSONS,
  type OctaveQuizKind,
} from '../data/grade1LessonScripts';
import { pianoSynth } from '../engine/audioSynth';
import type { EnsembleMixState } from '../engine/ensembleRulesEngine';
import { midiToFreq, midiToNoteName } from '../engine/musicTheory';
import {
  buildBeatAudioUrl,
  buildEpisodeManifestUrl,
  formatMusicalSubtitle,
  formatPlaybackTime,
  getActiveCueIndex,
  VOICE_PERSONA_META,
  type EpisodeAudioKey,
  type EpisodeAudioManifest,
  type VoicePersonaId,
} from '../engine/narrationPlayer';
import { detectPitchYIN } from '../engine/pitchDetector';
import {
  createJndSessionTrials,
  evaluateJndTrials,
  type JndAssessment,
  type JndTrialSpec,
} from '../engine/stringPhysics';

interface Grade1Syllabus {
  gradeId: string;
  courseTitle: string;
  subtitle: string;
  ageRange: string;
  lessonDurationMin: string;
  units: Array<{
    id: string;
    semester: string;
    title: string;
    goal: string;
    lessons: Array<{
      number: number;
      id: string;
      title: string;
      focus: string;
      interaction: string;
      status: 'playable' | 'planned';
      isCheckpoint?: boolean;
    }>;
  }>;
}

const syllabusG1 = rawGrade1 as unknown as Grade1Syllabus;
const syllabusG2 = rawGrade2 as unknown as Grade1Syllabus;

interface InteractiveVideoCourseProps {
  onCourseTelemetry?: (jndCents: number, radarPitchScore: number) => void;
  onJumpToLab?: (tab: 'sight' | 'ear' | 'curriculum' | 'teacher') => void;
  onSendMelodyToMixer?: (mix: EnsembleMixState) => void;
  externalLessonKey?: string | null;
  completedLessonKeys?: string[];
  onLessonCompleted?: (record: {
    lessonKey: string;
    grade: 'G1' | 'G2';
    lessonNumber: number;
    title: string;
    bestScore: number;
    beatsCompleted: number;
  }) => void;
}

const G1_UNIT1_KEYS: EpisodeAudioKey[] = ['ep01', 'ep02', 'ep03', 'ep04', 'ep05', 'ep06'];
const G1_UNIT2_KEYS: Unit2LessonKey[] = ['ep07', 'ep08', 'ep09', 'ep10', 'ep11', 'ep12'];
const G1_UNIT3_KEYS: EpisodeAudioKey[] = ['ep13', 'ep14', 'ep15', 'ep16', 'ep17', 'ep18'];
const G1_UNIT4_KEYS: EpisodeAudioKey[] = ['ep19', 'ep20', 'ep21', 'ep22', 'ep23', 'ep24'];
const G2_UNIT1_KEYS: EpisodeAudioKey[] = ['g2-ep01', 'g2-ep02', 'g2-ep03', 'g2-ep04', 'g2-ep05', 'g2-ep06'];
const G2_UNIT2_KEYS: EpisodeAudioKey[] = ['g2-ep07', 'g2-ep08', 'g2-ep09', 'g2-ep10', 'g2-ep11', 'g2-ep12'];
const G2_UNIT3_KEYS: EpisodeAudioKey[] = ['g2-ep13', 'g2-ep14', 'g2-ep15', 'g2-ep16', 'g2-ep17', 'g2-ep18'];
const G2_UNIT4_KEYS: EpisodeAudioKey[] = ['g2-ep19', 'g2-ep20', 'g2-ep21', 'g2-ep22', 'g2-ep23', 'g2-ep24'];

const ALL_PLAYABLE_LESSONS: EpisodeAudioKey[] = [
  ...G1_UNIT1_KEYS,
  ...G1_UNIT2_KEYS,
  ...G1_UNIT3_KEYS,
  ...G1_UNIT4_KEYS,
  ...G2_UNIT1_KEYS,
  ...G2_UNIT2_KEYS,
  ...G2_UNIT3_KEYS,
  ...G2_UNIT4_KEYS,
];

const UNIT2_KEYS = G1_UNIT2_KEYS;

export const InteractiveVideoCourse: React.FC<InteractiveVideoCourseProps> = ({
  onCourseTelemetry,
  onJumpToLab,
  onSendMelodyToMixer,
  externalLessonKey,
  completedLessonKeys = [],
  onLessonCompleted,
}) => {
  const rawLessonParam =
    typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('lesson') as EpisodeAudioKey | null) : null;
  const initialLesson: EpisodeAudioKey =
    rawLessonParam && ALL_PLAYABLE_LESSONS.includes(rawLessonParam) ? rawLessonParam : 'ep01';

  const [activeLesson, setActiveLesson] = useState<EpisodeAudioKey>(initialLesson);
  const [beatIdx, setBeatIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [voicePersona, setVoicePersona] = useState<VoicePersonaId>('xiaoxiao');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [audioTimeSec, setAudioTimeSec] = useState<number>(0);
  const [audioDurationSec, setAudioDurationSec] = useState<number>(0);
  const [audioManifest, setAudioManifest] = useState<EpisodeAudioManifest | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeBeatRef = useRef<number>(0);
  const activeLessonRef = useRef<EpisodeAudioKey>(initialLesson);
  const [completedBeats, setCompletedBeats] = useState<Record<number, boolean>>({});
  const [showAllLessons, setShowAllLessons] = useState<boolean>(false);

  // --- Shared / Lesson 01 interactive states ---
  const [hookFeedback, setHookFeedback] = useState<string | null>(null);
  const [stringStatus, setStringStatus] = useState<{
    testedLong: boolean;
    testedShort: boolean;
    hitOctaveHalf: boolean;
  }>({ testedLong: false, testedShort: false, hitOctaveHalf: false });

  // Vocal Brass Tuner (YIN Mic + Simulation) shared by Ep01 Beat 2 & Ep02 Beat 4
  const [vocalCents, setVocalCents] = useState<number | null>(null);
  const [vocalHz, setVocalHz] = useState<number | null>(null);
  const [vocalListening, setVocalListening] = useState<boolean>(false);
  const [vocalHoldPct, setVocalHoldPct] = useState<number>(0);
  const [vocalFeedback, setVocalFeedback] = useState<string | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);

  // Ep01 Beat 3: 6-Stage JND Staircase state
  const [jndTrials, setJndTrials] = useState<JndTrialSpec[]>(() => createJndSessionTrials());
  const [jndIdx, setJndIdx] = useState<number>(0);
  const [jndAnswers, setJndAnswers] = useState<Array<{ deltaCents: number; correct: boolean }>>([]);
  const [jndFeedback, setJndFeedback] = useState<string | null>(null);
  const [jndAssessment, setJndAssessment] = useState<JndAssessment | null>(null);

  // Ep01 Beat 4: Central C Dual-Anchor state
  const [foundStaffC, setFoundStaffC] = useState<boolean>(false);
  const [foundPianoC, setFoundPianoC] = useState<boolean>(false);
  const [anchorHint, setAnchorHint] = useState<string | null>(null);

  // --- Lesson 02 specific interactive states ---
  // Ep02 Beat 2: Find all 4 C keys on Linxi's Concert Grand (C3=48, c1=60, c2=72, c3=84)
  const [ep02FoundCs, setEp02FoundCs] = useState<number[]>([]);
  const [ep02KeyHint, setEp02KeyHint] = useState<string | null>(null);

  // Ep02 Beat 3: 5-trial Unison vs Pure Octave vs Neighbor quiz
  const [ep02QuizIdx, setEp02QuizIdx] = useState<number>(0);
  const [ep02QuizResults, setEp02QuizResults] = useState<Array<{ id: number; correct: boolean }>>([]);
  const [ep02QuizFeedback, setEp02QuizFeedback] = useState<string | null>(null);

  const course = getLessonCourse(activeLesson);
  const beat = course.beats[beatIdx] ?? course.beats[0];
  const isGrade2 = activeLesson.startsWith('g2-');
  const activeSyllabus = isGrade2 ? syllabusG2 : syllabusG1;
  const activeGradeUnits: Array<{ label: string; keys: EpisodeAudioKey[] }> = isGrade2
    ? [
        { label: '第一单元 · 01–06', keys: G2_UNIT1_KEYS },
        { label: '第二单元 · 07–12', keys: G2_UNIT2_KEYS },
        { label: '第三单元 · 13–18', keys: G2_UNIT3_KEYS },
        { label: '第四单元 · 19–24', keys: G2_UNIT4_KEYS },
      ]
    : [
        { label: '第一单元 · 01–06', keys: G1_UNIT1_KEYS },
        { label: '第二单元 · 07–12', keys: G1_UNIT2_KEYS as EpisodeAudioKey[] },
        { label: '第三单元 · 13–18', keys: G1_UNIT3_KEYS },
        { label: '第四单元 · 19–24', keys: G1_UNIT4_KEYS },
      ];
  const activeUnitKeys =
    activeGradeUnits.find((u) => u.keys.includes(activeLesson))?.keys ?? activeGradeUnits[0].keys;

  useEffect(() => {
    activeLessonRef.current = activeLesson;
  }, [activeLesson]);

  // Honor external deep-link jumps from LearningProfileDrawer
  useEffect(() => {
    if (externalLessonKey && ALL_PLAYABLE_LESSONS.includes(externalLessonKey as EpisodeAudioKey)) {
      setActiveLesson(externalLessonKey as EpisodeAudioKey);
      setBeatIdx(0);
    }
  }, [externalLessonKey]);

  // Persist lesson completion automatically when student reaches Finale Beat 5
  useEffect(() => {
    if (beatIdx === 5 && onLessonCompleted) {
      const doneCount = Object.values(completedBeats).filter(Boolean).length;
      onLessonCompleted({
        lessonKey: activeLesson,
        grade: activeLesson.startsWith('g2-') ? 'G2' : 'G1',
        lessonNumber: course.lessonNumber,
        title: course.title,
        bestScore: Math.max(85, Math.min(100, 75 + doneCount * 5)),
        beatsCompleted: Math.max(doneCount, 5),
      });
    }
  }, [activeLesson, beatIdx, completedBeats, course.lessonNumber, course.title, onLessonCompleted]);

  // Fetch studio Neural audio manifest whenever activeLesson changes
  useEffect(() => {
    let cancelled = false;
    setAudioManifest(null);
    fetch(buildEpisodeManifestUrl(activeLesson))
      .then((res) => (res.ok ? (res.json() as Promise<EpisodeAudioManifest>) : null))
      .then((data) => {
        if (!cancelled && data) setAudioManifest(data);
      })
      .catch(() => {
        // Fallback smoothly to static subtitles
      });
    return () => {
      cancelled = true;
    };
  }, [activeLesson]);

  const currentTrackMeta = useMemo(() => {
    const voice = audioManifest?.voices[voicePersona];
    return voice?.tracks.find((t) => t.beatId === beatIdx) ?? null;
  }, [audioManifest, beatIdx, voicePersona]);

  const activeCueIndex = useMemo(() => {
    if (!currentTrackMeta?.cues.length) return -1;
    if (!isSpeaking && audioTimeSec <= 0.05) return -1;
    return getActiveCueIndex(currentTrackMeta.cues, audioTimeSec);
  }, [audioTimeSec, currentTrackMeta, isSpeaking]);

  const stopSpeechAndAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setIsSpeaking(false);
    setAudioTimeSec(0);
    pianoSynth.stopAll();
  }, []);

  const pauseNarration = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    setIsSpeaking(false);
  }, []);

  const stopVocalMic = useCallback(() => {
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close();
      micCtxRef.current = null;
    }
    setVocalListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stopSpeechAndAudio();
      stopVocalMic();
    };
  }, [stopSpeechAndAudio, stopVocalMic]);

  const playBeatCue = useCallback((lesson: EpisodeAudioKey, idx: number) => {
    if (lesson === 'ep01') {
      if (idx === 0) {
        pianoSynth.playFrequency(196.0, 0.95, 0.12, 'plucked', 0.76);
        pianoSynth.playFrequency(587.33, 0.95, 1.15, 'plucked', 0.76);
      } else if (idx === 1) {
        pianoSynth.playFrequency(261.63, 1.0, 0.1, 'plucked', 0.68);
      } else if (idx === 2) {
        pianoSynth.playNote(60, 1.15, 0.1, 0.76);
      } else if (idx === 5) {
        pianoSynth.playChord([48, 60, 64, 67], 0.7, 0.1, 0.04, 0.6);
        pianoSynth.playChord([53, 60, 65, 69], 0.7, 0.85, 0.04, 0.6);
        pianoSynth.playChord([55, 59, 62, 65], 0.7, 1.6, 0.04, 0.6);
        pianoSynth.playChord([48, 60, 64, 72], 1.6, 2.35, 0.04, 0.68);
      }
    } else if (lesson === 'ep02') {
      // Lesson 02 acoustic cues
      if (idx === 0) {
        pianoSynth.playChord([60, 62], 1.0, 0.12, 0.03, 0.66);
        pianoSynth.playChord([60, 72], 1.25, 1.5, 0.03, 0.72);
      } else if (idx === 1) {
        pianoSynth.playFrequency(261.63, 0.9, 0.1, 'plucked', 0.68);
        pianoSynth.playFrequency(523.25, 1.0, 0.95, 'plucked', 0.72);
      } else if (idx === 4) {
        pianoSynth.playNote(60, 1.1, 0.1, 0.75);
        pianoSynth.playNote(72, 1.1, 1.3, 0.72);
      } else if (idx === 5) {
        pianoSynth.playChord([48, 60, 64, 72], 1.4, 0.1, 0.06, 0.68);
      }
    } else if (lesson === 'ep03' && idx === 0) {
      const b = 0.55;
      pianoSynth.playChord([48, 60, 64], 0.4, 0.08, 0, 0.8);
      pianoSynth.playChord([60, 64, 67], 0.35, 0.08 + b, 0, 0.45);
      pianoSynth.playChord([55, 62, 67], 0.4, 0.08 + b * 2, 0, 0.8);
      pianoSynth.playChord([60, 64, 67], 0.35, 0.08 + b * 3, 0, 0.45);
    } else if (lesson === 'ep04' && idx === 0) {
      pianoSynth.playNote(60, 2.2, 0.1, 0.8, 'piano');
    } else if (lesson === 'ep07' && idx === 0) {
      pianoSynth.playNote(67, 1.0, 0.1, 0.76, 'piano');
    } else if (lesson === 'ep08' && idx === 0) {
      [0, 1, 1.5, 2, 2.5, 3].forEach((b) => pianoSynth.playNote(67, 0.22, 0.1 + b * 0.58, 0.72, 'piano'));
    } else if (lesson === 'ep09' && idx === 0) {
      [60, 62, 64, 65, 67].forEach((m, i) => pianoSynth.playNote(m, 0.45, 0.08 + i * 0.38, 0.74, 'piano'));
    } else if (lesson === 'ep10' && idx === 0) {
      pianoSynth.playNote(60, 1.35, 0.08, 0.72, 'piano');
      pianoSynth.playNote(67, 1.35, 0.12, 0.72, 'piano');
    } else if (lesson === 'ep11' && idx === 0) {
      pianoSynth.playChord([60, 64, 67], 1.4, 0.1, 0.05, 0.72);
    } else if (lesson === 'ep12' && idx === 0) {
      pianoSynth.playChord([48, 60, 64, 67], 1.4, 0.1, 0.06, 0.72);
    } else if (lesson === 'ep05' && idx === 0) {
      pianoSynth.playFrequency(254.0, 0.16, 0.08, 'bowed', 0.64);
      pianoSynth.playFrequency(261.63, 0.8, 0.24, 'bowed', 0.72);
      pianoSynth.playFrequency(261.63, 0.95, 1.45, 'bowed', 0.75);
    } else if (idx === 5) {
      pianoSynth.playChord([48, 60, 64, 72], 1.5, 0.1, 0.05, 0.7);
    }
  }, []);

  const ensureAudioElement = useCallback((): HTMLAudioElement | null => {
    if (typeof window === 'undefined') return null;
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      el.addEventListener('timeupdate', () => {
        setAudioTimeSec(el.currentTime || 0);
      });
      el.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setAudioDurationSec(el.duration);
        }
      });
      el.addEventListener('play', () => setIsSpeaking(true));
      el.addEventListener('pause', () => setIsSpeaking(false));
      el.addEventListener('ended', () => {
        setIsSpeaking(false);
        playBeatCue(activeLessonRef.current, activeBeatRef.current);
      });
      el.addEventListener('error', () => {
        setIsSpeaking(false);
      });
      audioRef.current = el;
    }
    return audioRef.current;
  }, [playBeatCue]);

  const startBeatNarration = useCallback(
    (
      targetBeatIdx: number,
      persona: VoicePersonaId = voicePersona,
      seekSec = 0,
      lessonOverride?: EpisodeAudioKey,
    ) => {
      const targetLesson = lessonOverride ?? activeLessonRef.current;
      activeLessonRef.current = targetLesson;
      activeBeatRef.current = targetBeatIdx;
      pianoSynth.stopAll();

      if (!voiceEnabled) {
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.currentTime = 0;
        }
        setIsSpeaking(false);
        setAudioTimeSec(0);
        playBeatCue(targetLesson, targetBeatIdx);
        return;
      }

      const audio = ensureAudioElement();
      if (!audio) return;

      const url = buildBeatAudioUrl(persona, targetBeatIdx, targetLesson);
      const manifestDur =
        targetLesson === activeLesson
          ? (audioManifest?.voices[persona]?.tracks.find((t) => t.beatId === targetBeatIdx)?.durationSec ?? 0)
          : 0;
      if (manifestDur > 0) setAudioDurationSec(manifestDur);

      const needsSwap = !audio.src.endsWith(url);
      if (needsSwap) {
        audio.src = url;
        audio.load();
      }
      audio.currentTime = Math.max(0, seekSec);
      setAudioTimeSec(Math.max(0, seekSec));
      void audio.play().catch(() => {
        setIsSpeaking(false);
      });
    },
    [activeLesson, audioManifest, ensureAudioElement, playBeatCue, voiceEnabled, voicePersona],
  );

  const toggleCurrentNarration = useCallback(() => {
    if (isSpeaking) {
      pauseNarration();
      return;
    }
    setIsPlaying(true);
    const audio = audioRef.current;
    const expectedUrl = buildBeatAudioUrl(voicePersona, beatIdx, activeLesson);
    if (
      voiceEnabled &&
      audio &&
      audio.src.endsWith(expectedUrl) &&
      audio.currentTime > 0.1 &&
      audio.duration > 0 &&
      audio.currentTime < audio.duration - 0.35
    ) {
      void audio.play().catch(() => setIsSpeaking(false));
      return;
    }
    startBeatNarration(beatIdx, voicePersona, 0, activeLesson);
  }, [activeLesson, beatIdx, isSpeaking, pauseNarration, startBeatNarration, voiceEnabled, voicePersona]);

  const handleSelectPersona = useCallback(
    (nextPersona: VoicePersonaId) => {
      setVoicePersona(nextPersona);
      setVoiceEnabled(true);
      if (isSpeaking) {
        const targetCueIdx = Math.max(0, activeCueIndex);
        const targetTrack = audioManifest?.voices[nextPersona]?.tracks.find((t) => t.beatId === beatIdx);
        const resumeSec = targetTrack?.cues[targetCueIdx]?.start ?? 0;
        startBeatNarration(beatIdx, nextPersona, resumeSec, activeLesson);
      }
    },
    [activeCueIndex, activeLesson, audioManifest, beatIdx, isSpeaking, startBeatNarration],
  );

  const handleSeekAudio = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const totalDur = audioDurationSec || currentTrackMeta?.durationSec || 0;
      if (totalDur <= 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const targetSec = ratio * totalDur;
      if (!voiceEnabled) return;
      setIsPlaying(true);
      const audio = audioRef.current;
      const expectedUrl = buildBeatAudioUrl(voicePersona, beatIdx, activeLesson);
      if (audio && audio.src.endsWith(expectedUrl)) {
        audio.currentTime = targetSec;
        setAudioTimeSec(targetSec);
        if (audio.paused) {
          void audio.play().catch(() => setIsSpeaking(false));
        }
      } else {
        startBeatNarration(beatIdx, voicePersona, targetSec, activeLesson);
      }
    },
    [activeLesson, audioDurationSec, beatIdx, currentTrackMeta, startBeatNarration, voiceEnabled, voicePersona],
  );

  const goToBeat = useCallback(
    (nextIdx: number, startNarration = true, lessonOverride?: EpisodeAudioKey) => {
      stopVocalMic();
      const targetLesson = lessonOverride ?? activeLessonRef.current;
      const beatsList = getLessonCourse(targetLesson).beats;
      const clamped = Math.max(0, Math.min(beatsList.length - 1, nextIdx));
      activeBeatRef.current = clamped;
      setBeatIdx(clamped);
      setAudioTimeSec(0);
      const dur =
        targetLesson === activeLesson
          ? (audioManifest?.voices[voicePersona]?.tracks.find((t) => t.beatId === clamped)?.durationSec ?? 0)
          : 0;
      setAudioDurationSec(dur);
      setIsPlaying(startNarration);
      if (startNarration) {
        startBeatNarration(clamped, voicePersona, 0, targetLesson);
      } else {
        stopSpeechAndAudio();
      }
    },
    [activeLesson, audioManifest, startBeatNarration, stopSpeechAndAudio, stopVocalMic, voicePersona],
  );

  const switchLesson = useCallback(
    (targetLesson: EpisodeAudioKey, autoPlay = false) => {
      stopSpeechAndAudio();
      stopVocalMic();
      activeLessonRef.current = targetLesson;
      setActiveLesson(targetLesson);
      setBeatIdx(0);
      setIsPlaying(autoPlay);
      setCompletedBeats({});
      setHookFeedback(null);
      setStringStatus({ testedLong: false, testedShort: false, hitOctaveHalf: false });
      setVocalCents(null);
      setVocalHz(null);
      setVocalHoldPct(0);
      setVocalFeedback(null);
      setJndTrials(createJndSessionTrials());
      setJndIdx(0);
      setJndAnswers([]);
      setJndFeedback(null);
      setJndAssessment(null);
      setFoundStaffC(false);
      setFoundPianoC(false);
      setAnchorHint(null);
      setEp02FoundCs([]);
      setEp02KeyHint(null);
      setEp02QuizIdx(0);
      setEp02QuizResults([]);
      setEp02QuizFeedback(null);
      if (autoPlay) {
        startBeatNarration(0, voicePersona, 0, targetLesson);
      }
    },
    [startBeatNarration, stopSpeechAndAudio, stopVocalMic, voicePersona],
  );

  const markBeatDone = useCallback((idx: number) => {
    setCompletedBeats((prev) => ({ ...prev, [idx]: true }));
  }, []);

  // --- Beat 0: Hook A/B Blind Listening (Ep01 & Ep02) ---
  const handlePlayHookPair = () => {
    pianoSynth.stopAll();
    if (activeLesson === 'ep01') {
      pianoSynth.playFrequency(196.0, 0.95, 0.05, 'plucked', 0.78);
      pianoSynth.playFrequency(587.33, 0.95, 1.05, 'plucked', 0.78);
    } else {
      pianoSynth.playChord([60, 62], 1.0, 0.05, 0.03, 0.68);
      pianoSynth.playChord([60, 72], 1.3, 1.4, 0.03, 0.74);
    }
  };

  const handleHookChoice = (choice: 'first' | 'second') => {
    if (choice === 'second') {
      setHookFeedback(
        activeLesson === 'ep01'
          ? '精准捕捉！第二声（587 Hz）来自更短的琴弦，每秒振动次数接近第一声的三倍。'
          : '好耳力！第二组（c1 261.6 Hz + c2 523.3 Hz）频率恰好 2:1 翻倍，完美融合如同一声，这就是「纯八度」！',
      );
      markBeatDone(0);
      pianoSynth.playChord([60, 64, 67, 72], 0.95, 0.05, 0.05, 0.64);
    } else {
      setHookFeedback(
        activeLesson === 'ep01'
          ? '再仔细听对比一次：第一声低沉宽厚（长弦慢振），第二声清亮高亢——再选一次试试！'
          : '再仔细对比两组双音：第一组两个紧邻的音挤在一起有明显“摩擦碰撞感”，第二组才完美融为一体！',
      );
      handlePlayHookPair();
    }
  };

  // --- Shared Vocal Brass Tuner (Ep01 Beat 2 & Ep02 Beat 4) ---
  const vocalTargetBeatIdx = activeLesson === 'ep01' ? 2 : 4;

  const handleStartVocalMic = async () => {
    stopVocalMic();
    setVocalFeedback(null);
    setVocalHoldPct(0);
    pianoSynth.playNote(60, 0.9, 0, 0.72);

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
      setVocalListening(true);

      const buf = new Float32Array(analyser.fftSize);
      const targetHz = midiToFreq(60);
      let steadyMs = 0;
      let lastTs = performance.now();

      const loop = (now: number) => {
        const dt = Math.min(80, now - lastTs);
        lastTs = now;
        analyser.getFloatTimeDomainData(buf);
        const det = detectPitchYIN(buf, ctx.sampleRate, { threshold: 0.16, rmsMin: 0.015 });

        if (det && det.confidence >= 0.72 && det.frequency > 110 && det.frequency < 1050) {
          let cents = 1200 * Math.log2(det.frequency / targetHz);
          while (cents > 600) cents -= 1200;
          while (cents < -600) cents += 1200;
          const clamped = Math.round(Math.max(-55, Math.min(55, cents)));
          setVocalCents(clamped);
          setVocalHz(det.frequency);

          if (Math.abs(clamped) <= 32) {
            steadyMs += dt;
            const pct = Math.min(100, Math.round((steadyMs / 900) * 100));
            setVocalHoldPct(pct);
            if (pct >= 100) {
              setVocalFeedback('太稳了！你的声带稳稳锁定了中央 Do（c1）绿区，干脆起音零滑音！');
              markBeatDone(vocalTargetBeatIdx);
              stopVocalMic();
              return;
            }
          } else {
            steadyMs = Math.max(0, steadyMs - dt * 0.6);
            setVocalHoldPct(Math.round((steadyMs / 900) * 100));
          }
        }
        micRafRef.current = requestAnimationFrame(loop);
      };
      micRafRef.current = requestAnimationFrame(loop);
    } catch {
      setVocalFeedback('未检测到麦克风权限——你可以直接点击「无麦演练：稳定发声」体验黄铜校音仪实时打靶！');
    }
  };

  const handleSimulateVocal = (mode: 'clean' | 'glide') => {
    stopVocalMic();
    setVocalHoldPct(0);
    setVocalFeedback(null);
    pianoSynth.playFrequency(261.63, 1.35, 0.05, 'bowed', 0.65);

    const startTs = performance.now();
    const durationMs = 1200;
    const step = (now: number) => {
      const t = Math.min(1, (now - startTs) / durationMs);
      if (mode === 'clean') {
        const c = Math.round(Math.sin(t * Math.PI * 3) * 6 + 4);
        setVocalCents(c);
        setVocalHz(261.63 * Math.pow(2, c / 1200));
        setVocalHoldPct(Math.round(t * 100));
        if (t < 1) {
          micRafRef.current = requestAnimationFrame(step);
        } else {
          setVocalFeedback('黄铜校音仪锁定成功！实测基频 262.3 Hz（仅 +4 音分），干脆起音零滑音，达到附小启蒙优秀线！');
          markBeatDone(vocalTargetBeatIdx);
        }
      } else {
        const c = t < 0.35 ? Math.round(-44 + (t / 0.35) * 40) : Math.round(Math.sin(t * 10) * 7);
        setVocalCents(c);
        setVocalHz(261.63 * Math.pow(2, c / 1200));
        setVocalHoldPct(t > 0.35 ? Math.round(((t - 0.35) / 0.65) * 65) : 0);
        if (t < 1) {
          micRafRef.current = requestAnimationFrame(step);
        } else {
          setVocalFeedback('⚠ 检测到典型「起音滑音」：前 120ms 先偏低 -44¢ 再往上滑找音！请先心里默唱再干脆出声，点「稳定发声」对比。');
        }
      }
    };
    micRafRef.current = requestAnimationFrame(step);
  };

  // --- Ep01 Beat 3: 6-Stage JND Staircase ---
  const currentJndTrial = jndTrials[jndIdx];

  const handlePlayJndTrial = (trial: JndTrialSpec) => {
    pianoSynth.stopAll();
    pianoSynth.playFrequency(trial.baseHz, 0.65, 0.05, 'pure_bell', 0.72);
    pianoSynth.playFrequency(trial.secondHz, 0.7, 0.85, 'pure_bell', 0.72);
  };

  const handleAnswerJnd = (choice: 'higher' | 'lower') => {
    if (!currentJndTrial || jndAssessment) return;
    const isCorrect = choice === currentJndTrial.direction;
    const nextAnswers = [...jndAnswers, { deltaCents: currentJndTrial.deltaCents, correct: isCorrect }];
    setJndAnswers(nextAnswers);

    if (jndIdx + 1 < jndTrials.length) {
      setJndFeedback(
        isCorrect
          ? `第 ${currentJndTrial.step} 关通过！（${currentJndTrial.label}）`
          : `这组实际是第二声更${currentJndTrial.direction === 'higher' ? '高' : '低'}（${currentJndTrial.label}），进入下一关继续测查。`,
      );
      const nextTrial = jndTrials[jndIdx + 1];
      setJndIdx(jndIdx + 1);
      window.setTimeout(() => handlePlayJndTrial(nextTrial), 360);
    } else {
      const report = evaluateJndTrials(nextAnswers);
      setJndAssessment(report);
      setJndFeedback(null);
      markBeatDone(3);
      onCourseTelemetry?.(report.estimatedJndCents, report.radarPitchScore);
    }
  };

  const handleResetJnd = () => {
    const fresh = createJndSessionTrials();
    setJndTrials(fresh);
    setJndIdx(0);
    setJndAnswers([]);
    setJndFeedback(null);
    setJndAssessment(null);
    handlePlayJndTrial(fresh[0]);
  };

  // --- Ep01 Beat 4: Central C Dual-Anchor (Staff + Embedded Linxi Teacher Grand Piano) ---
  const handleStaffNoteAnchor = (midi: number) => {
    pianoSynth.playNote(midi, 0.85, 0, 0.76);
    if (midi === 60) {
      setFoundStaffC(true);
      if (foundPianoC) {
        setAnchorHint('谱面与琴键双锚定完成！你已经正式认出人生第一个固定调五线谱音符 c1！');
        markBeatDone(4);
      } else {
        setAnchorHint('✓ 精准点中宣纸下加一线中央 c1！现在去下方林汐老师的三角钢琴上按响 c1 吧！');
      }
    } else {
      setAnchorHint('这个音符住得比中央 c1 更高——找一找挂在五条线下方、自带一条小短横线（下加一线）的音符！');
    }
  };

  const handlePianoAnchor = (midi: number) => {
    if (midi === 60) {
      setFoundPianoC(true);
      if (foundStaffC) {
        setAnchorHint('谱面与琴键双锚定完成！你已经正式认出人生第一个固定调五线谱音符 c1！');
        markBeatDone(4);
      } else {
        setAnchorHint('✓ 精准按响钢琴中央 c1（两黑键左边第一扇白门）！别忘了也点亮上方宣纸五线谱的下加一线 c1。');
      }
    } else if (midi % 12 === 0) {
      setAnchorHint(`这是另一个八度的 ${midiToNoteName(midi)}！中央 c1 位于键盘正中标有红点的「c1」位置，再试一次！`);
    } else {
      setAnchorHint(`你按响了 ${midiToNoteName(midi)}——记住口诀：两颗黑键左边的第一扇白门才是 C！`);
    }
  };

  // --- Ep02 Beat 2: Find all 4 C keys on Embedded Teacher Piano ---
  const handleEp02PianoClick = (midi: number) => {
    const isTargetC = (EP02_TARGET_C_MIDIS as readonly number[]).includes(midi);
    if (isTargetC) {
      const next = ep02FoundCs.includes(midi) ? ep02FoundCs : [...ep02FoundCs, midi];
      setEp02FoundCs(next);
      if (next.length === EP02_TARGET_C_MIDIS.length) {
        setEp02KeyHint('★ 全部 4 个 C 键门牌（C3 / c1 / c2 / c3）已集齐！每跨一个纯八度，频率正好 2:1 翻倍！');
        markBeatDone(2);
        pianoSynth.playChord([48, 60, 72, 84], 1.2, 0.12, 0.07, 0.65);
      } else {
        const label = midi === 48 ? 'C3' : midi === 60 ? '中央 c1' : midi === 72 ? 'c2' : 'c3';
        setEp02KeyHint(`✓ 点亮 ${label}！还剩 ${EP02_TARGET_C_MIDIS.length - next.length} 个「两颗黑键左边的白键」等你发现！`);
      }
    } else {
      setEp02KeyHint(`你按响了 ${midiToNoteName(midi)}——记住林汐老师的口诀：找「两颗黑键」紧挨左边的第一扇白门！`);
    }
  };

  // --- Ep02 Beat 3: 5-Trial Unison vs Octave vs Neighbor Quiz ---
  const currentEp02Trial = EP02_OCTAVE_QUIZ_TRIALS[ep02QuizIdx];
  const ep02QuizDone = ep02QuizResults.length === EP02_OCTAVE_QUIZ_TRIALS.length;
  const ep02CorrectCount = ep02QuizResults.filter((r) => r.correct).length;
  const ep02AccuracyPct = ep02QuizResults.length
    ? Math.round((ep02CorrectCount / ep02QuizResults.length) * 100)
    : 0;

  const playEp02QuizTrial = (trial = currentEp02Trial) => {
    if (!trial) return;
    pianoSynth.stopAll();
    // Play melodic broken pair + brief harmonic blend so young ears clearly perceive 1:1 / 2:1 / friction
    pianoSynth.playNote(trial.midiA, 0.72, 0.04, 0.74, 'piano');
    pianoSynth.playNote(trial.midiB, 0.75, 0.78, 0.74, 'piano');
    pianoSynth.playChord([trial.midiA, trial.midiB], 1.05, 1.62, 0.02, 0.66);
  };

  const handleAnswerEp02Quiz = (choice: OctaveQuizKind) => {
    if (!currentEp02Trial || ep02QuizDone) return;
    const correct = choice === currentEp02Trial.answer;
    const nextRes = [...ep02QuizResults, { id: currentEp02Trial.id, correct }];
    setEp02QuizResults(nextRes);
    setEp02QuizFeedback(`${correct ? '✓ 听辨精准！' : '△ 差一点点：'}${currentEp02Trial.explanation}`);

    if (ep02QuizIdx + 1 < EP02_OCTAVE_QUIZ_TRIALS.length) {
      const nextTrial = EP02_OCTAVE_QUIZ_TRIALS[ep02QuizIdx + 1];
      setEp02QuizIdx(ep02QuizIdx + 1);
      window.setTimeout(() => playEp02QuizTrial(nextTrial), 550);
    } else {
      const finalAcc = Math.round((nextRes.filter((r) => r.correct).length / nextRes.length) * 100);
      if (finalAcc >= 80) {
        markBeatDone(3);
      }
      onCourseTelemetry?.(finalAcc >= 80 ? 25 : 50, Math.max(68, finalAcc));
    }
  };

  const handleResetEp02Quiz = () => {
    setEp02QuizIdx(0);
    setEp02QuizResults([]);
    setEp02QuizFeedback(null);
    playEp02QuizTrial(EP02_OCTAVE_QUIZ_TRIALS[0]);
  };

  const handleRestartCourse = () => {
    switchLesson(activeLesson, true);
  };

  const completedCount = useMemo(
    () => [0, 1, 2, 3, 4].filter((i) => completedBeats[i]).length,
    [completedBeats],
  );

  return (
    <div className="space-y-6">
      {/* Top Course Bar with Full Grade 1 & Grade 2 (48 Lessons) Switcher & Neural Persona Control */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#d4a853]/28 bg-[#17120e] px-5 py-4 shadow-[0_12px_32px_rgba(5,3,1,0.45)]">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Grade Switcher Pill (G1 24 Lessons | G2 24 Lessons) */}
            <div className="inline-flex rounded-sm border border-[#d4a853]/75 bg-[#291b10] p-0.5 text-[11px] shadow">
              <button
                type="button"
                onClick={() => {
                  if (isGrade2) switchLesson('ep01', false);
                }}
                className={`cursor-pointer rounded-sm px-2.5 py-1 font-display font-bold transition ${
                  !isGrade2
                    ? 'bg-[#d4a853] text-[#17110c]'
                    : 'text-[#e5dac9] hover:text-[#fff8ee]'
                }`}
              >
                一年级 G1 · 24课
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isGrade2) switchLesson('g2-ep01', false);
                }}
                className={`cursor-pointer rounded-sm px-2.5 py-1 font-display font-bold transition ${
                  isGrade2
                    ? 'bg-[#d4a853] text-[#17110c]'
                    : 'text-[#e5dac9] hover:text-[#fff8ee]'
                }`}
              >
                二年级 G2 · 24课
              </button>
            </div>

            {/* Unit Selector Pill (All 4 Units of Active Grade) */}
            <div className="inline-flex flex-wrap rounded-sm border border-[#d4a853]/55 bg-[#201710] p-0.5 text-[11px]">
              {activeGradeUnits.map((u) => {
                const isUnitActive = u.keys.includes(activeLesson);
                return (
                  <button
                    key={u.label}
                    type="button"
                    onClick={() => {
                      if (!isUnitActive) switchLesson(u.keys[0], false);
                    }}
                    className={`cursor-pointer rounded-sm px-2.5 py-1 font-display font-bold transition ${
                      isUnitActive
                        ? 'bg-[#8f2026] text-[#fff8ee]'
                        : 'text-[#cfc2b0] hover:text-[#f6efe2]'
                    }`}
                  >
                    {u.label}
                  </button>
                );
              })}
            </div>

            {/* Active Unit 6-Lesson Switcher */}
            <div className="inline-flex flex-wrap rounded-sm border border-[#d4a853]/40 bg-[#120e0b] p-0.5 text-[11px]">
              {activeUnitKeys.map((key) => {
                const item = getLessonCourse(key);
                const isCur = activeLesson === key;
                const isSavedDone = completedLessonKeys.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => switchLesson(key, false)}
                    className={`cursor-pointer rounded-sm px-2 py-1 font-bold transition ${
                      isCur
                        ? 'bg-[#d4a853] text-[#17110c]'
                        : isSavedDone
                          ? 'text-[#7fe0b8] hover:text-[#f6efe2]'
                          : 'text-[#cfc2b0] hover:text-[#f6efe2]'
                    }`}
                  >
                    {isSavedDone && !isCur ? '✓ ' : ''}
                    {item.shortTitle}
                  </button>
                );
              })}
            </div>
          </div>
          <h2 className="font-display text-xl font-bold text-[#f6efe2]">
            <span className="mr-2 rounded-sm border border-[#d4a853]/40 bg-[#251b12] px-2 py-0.5 font-mono-num text-xs font-bold text-[#e4c686]">
              {isGrade2 ? 'G2' : 'G1'}
            </span>
            {course.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Studio Neural Voice Persona Selector */}
          <div className="inline-flex items-center rounded-sm border border-[#d4a853]/35 bg-[#120e0b] p-0.5 text-xs">
            {VOICE_PERSONA_META.map((vp) => {
              const selected = voiceEnabled && voicePersona === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  title={vp.badge}
                  onClick={() => handleSelectPersona(vp.id)}
                  className={`cursor-pointer rounded-sm px-2.5 py-1.5 font-medium transition ${
                    selected
                      ? 'bg-[#d4a853] font-bold text-[#17110c]'
                      : 'text-[#cfc2b0] hover:text-[#f6efe2]'
                  }`}
                >
                  {vp.shortName}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);
                if (!next) stopSpeechAndAudio();
              }}
              title={voiceEnabled ? '关闭讲师配音' : '开启 Neural 讲师配音'}
              className={`ml-0.5 inline-flex cursor-pointer items-center gap-1 rounded-sm px-2 py-1.5 transition ${
                voiceEnabled ? 'text-[#d4a853] hover:bg-[#1e1712]' : 'bg-[#2a1f16] text-[#9e907f]'
              }`}
            >
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{voiceEnabled ? 'Neural 精讲' : '已静音'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAllLessons((s) => !s)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#221912] px-3.5 py-2 text-xs font-semibold text-[#f5eee2] hover:border-[#d4a853]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#d4a853]" />
            {showAllLessons
              ? '收起 48 课时总课表'
              : `展开${isGrade2 ? '二年级' : '一年级'} 24 课总课表（共 48 课）`}
          </button>
        </div>
      </div>

      {/* Expandable 48-Lesson Grade 1 & Grade 2 Curriculum Roadmap */}
      {showAllLessons && (
        <div className="urtext-sheet rounded-xl border border-[#c9b898] p-6 space-y-5 shadow-[0_14px_38px_rgba(6,3,1,0.5)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#2c221a] pb-3">
            <div>
              <div className="font-latin text-xs tracking-[0.22em] text-[#6d5943] uppercase">
                {isGrade2 ? 'Grade 2 · 24 Interactive Video Lessons' : 'Grade 1 · 24 Interactive Video Lessons'}
              </div>
              <h3 className="font-display text-xl font-bold text-[#1d1713]">{activeSyllabus.courseTitle}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-sm border border-[#8f5a12]/50 bg-[#f4ead7] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    if (isGrade2) switchLesson('ep01', false);
                  }}
                  className={`cursor-pointer rounded-sm px-3 py-1 font-bold ${
                    !isGrade2 ? 'bg-[#8f2026] text-[#fff8ee]' : 'text-[#4a3a2a]'
                  }`}
                >
                  一年级 G1 (24课)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isGrade2) switchLesson('g2-ep01', false);
                  }}
                  className={`cursor-pointer rounded-sm px-3 py-1 font-bold ${
                    isGrade2 ? 'bg-[#8f2026] text-[#fff8ee]' : 'text-[#4a3a2a]'
                  }`}
                >
                  二年级 G2 (24课)
                </button>
              </div>
              <span className="text-xs font-semibold text-[#8f2026]">
                {activeSyllabus.ageRange} · 一二年级全 48 课已 100% 开放实机互动
              </span>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {activeSyllabus.units.map((unit) => (
              <div key={unit.id} className="space-y-2.5 rounded-lg border border-[#d3c3a6] bg-[#faf4e8]/80 p-4">
                <div className="flex items-baseline justify-between gap-2 border-b border-[#d6c7ac] pb-2">
                  <div className="font-display text-sm font-bold text-[#1d1713]">{unit.title}</div>
                  <span className="text-[11px] font-semibold text-[#8f5a12]">{unit.semester}</span>
                </div>
                <p className="text-xs text-[#5a4938]">{unit.goal}</p>
                <div className="divide-y divide-[#e3d6be]">
                  {unit.lessons.map((lesson) => {
                    const targetKey: EpisodeAudioKey | null =
                      lesson.number >= 1 && lesson.number <= 24
                        ? (`${isGrade2 ? 'g2-' : ''}ep${String(lesson.number).padStart(2, '0')}` as EpisodeAudioKey)
                        : null;
                    const isCurrent = targetKey === activeLesson;
                    const isCompleted = targetKey ? completedLessonKeys.includes(targetKey) : false;
                    return (
                      <div key={lesson.id} className="flex items-start justify-between gap-3 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold text-[#1d1713]">
                            <span className="font-mono-num text-[#8f5a12]">
                              {isCompleted ? '✓ ' : ''}
                              {String(lesson.number).padStart(2, '0')}
                            </span>
                            <span className="truncate">{lesson.title}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#5a4938]">{lesson.interaction}</div>
                        </div>
                        {lesson.status === 'playable' && targetKey ? (
                          <button
                            type="button"
                            onClick={() => {
                              setShowAllLessons(false);
                              switchLesson(targetKey, true);
                            }}
                            className={`shrink-0 cursor-pointer rounded-sm px-2.5 py-1 text-[11px] font-bold text-[#f6efe2] ${
                              isCurrent ? 'bg-[#8f2026] hover:bg-[#a82930]' : 'bg-[#1c694b] hover:bg-[#237f5b]'
                            }`}
                          >
                            {isCurrent ? '当前上课中' : '立即上课'}
                          </button>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#cbbba0] px-2 py-0.5 text-[10.5px] text-[#7a6854]">
                            <Lock className="h-2.5 w-2.5" /> 规划已定稿
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ====================================================================
          MAIN 16:9 INTERACTIVE VIDEO CONSERVATORY THEATRE STAGE
         ==================================================================== */}
      <div className="relative overflow-hidden rounded-2xl border border-[#d4a853]/38 bg-[#0e0b08] shadow-[0_24px_64px_rgba(4,2,1,0.75)]">
        <div className="relative min-h-[600px] w-full overflow-hidden">
          <img
            key={`${activeLesson}-${beat.backdrop}`}
            src={beat.backdrop}
            alt={beat.actTitle}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-[8000ms] ease-out"
            style={{ transform: isPlaying ? 'scale(1.06)' : 'scale(1.0)' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(14,10,8,0.68) 0%, rgba(14,10,8,0.52) 40%, rgba(14,10,8,0.88) 85%, rgba(12,9,7,0.96) 100%)',
            }}
          />

          {/* Top Cinema HUD inside the 16:9 Theatre */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 pt-5">
            <div className="flex items-center gap-3">
              <span className="rounded-sm border border-[#d4a853]/50 bg-[#140f0c]/85 px-3 py-1 font-display text-xs font-bold tracking-wider text-[#f6efe2]">
                {beat.actTitle}
              </span>
              {beat.hasCheckpoint && (
                <span
                  className={`rounded-sm px-2.5 py-1 text-[11px] font-semibold ${
                    completedBeats[beatIdx]
                      ? 'border border-[#34a87a]/60 bg-[#163126]/85 text-[#c8ebd9]'
                      : 'border border-[#d4a853]/55 bg-[#2a1f14]/85 text-[#f2d89f]'
                  }`}
                >
                  {completedBeats[beatIdx] ? `✓ 已通关：${beat.checkpointTitle}` : `◆ 互动定格：${beat.checkpointTitle}`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isSpeaking && (
                <span className="inline-flex items-center gap-1.5 rounded-sm bg-[#17120e]/85 px-2.5 py-1 text-[11px] text-[#e4c686]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#d4a853]" />
                  {VOICE_PERSONA_META.find((v) => v.id === voicePersona)?.shortName}播讲中 · Neural
                </span>
              )}
              <button
                type="button"
                onClick={toggleCurrentNarration}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#15100c]/90 px-3 py-1.5 text-xs font-semibold text-[#f5eee2] hover:border-[#d4a853]"
              >
                {isSpeaking ? <Pause className="h-3.5 w-3.5 text-[#d4a853]" /> : <Play className="h-3.5 w-3.5 text-[#d4a853]" />}
                {isSpeaking ? '暂停旁白' : audioTimeSec > 0.2 ? '继续播讲' : '播讲本幕'}
              </button>
              <button
                type="button"
                onClick={handleRestartCourse}
                title={`从头重播第 ${String(course.lessonNumber).padStart(2, '0')} 课`}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/30 bg-[#15100c]/85 px-2.5 py-1.5 text-xs text-[#cfc2b0] hover:text-[#f5eee2]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Center-Stage Interactive Freeze-Frame Experience */}
          <div className="relative z-10 mx-auto max-w-5xl px-5 py-6 sm:px-8">
            {STRUCTURED_LESSONS[activeLesson] ? (
              <StructuredLessonStage
                spec={STRUCTURED_LESSONS[activeLesson]!}
                beatIdx={beatIdx}
                markBeatDone={markBeatDone}
                goToBeat={(next, start) => goToBeat(next, start)}
                switchLesson={switchLesson}
                onCourseTelemetry={onCourseTelemetry}
                onJumpToLab={onJumpToLab}
                onSendMelodyToMixer={onSendMelodyToMixer}
                onShowAllLessons={() => setShowAllLessons(true)}
                onRestartCourse={handleRestartCourse}
              />
            ) : (UNIT2_KEYS as EpisodeAudioKey[]).includes(activeLesson) ? (
              <Unit2Stage
                activeLesson={activeLesson as Unit2LessonKey}
                beatIdx={beatIdx}
                isPlaying={isPlaying}
                completedBeats={completedBeats}
                markBeatDone={markBeatDone}
                goToBeat={(next, start) => goToBeat(next, start)}
                switchLesson={switchLesson}
                onCourseTelemetry={onCourseTelemetry}
                onJumpToLab={onJumpToLab}
                onShowAllLessons={() => setShowAllLessons(true)}
                onRestartCourse={handleRestartCourse}
              />
            ) : activeLesson !== 'ep01' && activeLesson !== 'ep02' ? (
              <Unit1UpperStage
                activeLesson={activeLesson as 'ep03' | 'ep04' | 'ep05' | 'ep06'}
                beatIdx={beatIdx}
                isPlaying={isPlaying}
                completedBeats={completedBeats}
                markBeatDone={markBeatDone}
                goToBeat={(next, start) => goToBeat(next, start)}
                switchLesson={switchLesson}
                onCourseTelemetry={onCourseTelemetry}
                onJumpToLab={onJumpToLab}
                onShowAllLessons={() => setShowAllLessons(true)}
                onRestartCourse={handleRestartCourse}
              />
            ) : (
              <>
            {/* ==================== BEAT 0 (Shared Hook Structure for Ep01 & Ep02) ==================== */}
            {beatIdx === 0 && (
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
                    <span className="font-display text-base font-bold text-[#f6efe2]">
                      {activeLesson === 'ep01'
                        ? '◆ 互动定格：哪一声来自更短、振动更快的琴弦？'
                        : '◆ 互动定格：哪一组双音听起来一高一低、完美融为一体？'}
                    </span>
                    <button
                      type="button"
                      onClick={handlePlayHookPair}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/50 bg-[#221912] px-3 py-1.5 text-xs font-semibold text-[#e4c686] hover:border-[#d4a853]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      {activeLesson === 'ep01' ? '重听两声拨弦' : '重听两组双音'}
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => handleHookChoice('first')}
                      className="cursor-pointer rounded-lg border border-[#d4a853]/30 bg-[#1e1712] p-4 text-left transition hover:border-[#d4a853]"
                    >
                      <div className="font-display text-base font-bold text-[#f6efe2]">
                        {activeLesson === 'ep01' ? '第一声更短更快' : '第一组双音更融合'}
                      </div>
                      <div className="mt-1 text-xs text-[#b5a795]">
                        {activeLesson === 'ep01' ? '声音更低沉厚重的那一声' : '紧贴在一起、略有摩擦的那一组'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHookChoice('second')}
                      className="cursor-pointer rounded-lg border border-[#d4a853]/30 bg-[#1e1712] p-4 text-left transition hover:border-[#d4a853]"
                    >
                      <div className="font-display text-base font-bold text-[#f6efe2]">
                        {activeLesson === 'ep01' ? '第二声更短更快' : '第二组双音更融合'}
                      </div>
                      <div className="mt-1 text-xs text-[#b5a795]">
                        {activeLesson === 'ep01' ? '声音更清亮高亢的那一声' : '一高一低像亲兄弟般融为一体的那一组'}
                      </div>
                    </button>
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
            )}

            {/* ==================== BEAT 1: Physical String Bench (Ep01 Contrast / Ep02 50% Octave) ==================== */}
            {beatIdx === 1 && (
              <div className="mx-auto max-w-4xl space-y-3">
                <VibratingStringLab
                  key={activeLesson}
                  mode={activeLesson === 'ep02' ? 'octave' : 'contrast'}
                  onExperimentProgress={(st) => {
                    setStringStatus({
                      testedLong: st.testedLong,
                      testedShort: st.testedShort,
                      hitOctaveHalf: st.hitOctaveHalf,
                    });
                    if (activeLesson === 'ep01' && st.testedLong && st.testedShort) {
                      markBeatDone(1);
                    } else if (activeLesson === 'ep02' && st.hitOctaveHalf) {
                      markBeatDone(1);
                    }
                  }}
                />
                {((activeLesson === 'ep01' && stringStatus.testedLong && stringStatus.testedShort) ||
                  (activeLesson === 'ep02' && stringStatus.hitOctaveHalf)) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#34a87a]/55 bg-[#163126]/90 px-4 py-2.5 text-xs text-[#d3efe2]">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#49b88b]" />
                      {activeLesson === 'ep01'
                        ? '实验规律已验证：有效弦长越短，每秒振动次数越多，波形越密集，音高越高！'
                        : '★ 2:1 倍频法则验证成功：弦长折半（50%），频率从 261.6 Hz 精准翻倍至 523.3 Hz（纯八度 c2）！'}
                    </span>
                    <button
                      type="button"
                      onClick={() => goToBeat(2, true)}
                      className="cursor-pointer rounded-sm bg-[#d4a853] px-3.5 py-1.5 font-bold text-[#17110c]"
                    >
                      进入下一幕 →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ==================== EP01 BEAT 2 OR EP02 BEAT 4: YIN Vocal Brass Tuner ==================== */}
            {((activeLesson === 'ep01' && beatIdx === 2) || (activeLesson === 'ep02' && beatIdx === 4)) && (
              <div className="mx-auto grid max-w-4xl gap-4 rounded-xl border border-[#d4a853]/35 bg-[#15100c]/92 p-5 lg:grid-cols-12 backdrop-blur-sm">
                <div className="space-y-4 lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display text-base font-bold text-[#f6efe2]">
                      {activeLesson === 'ep01'
                        ? '◆ 声带打靶：稳稳唱出中央 Do (c1 · 261.6 Hz)'
                        : '◆ 声带锚定：唱准中央 c1 并对照听辨高八度 c2 (523.3 Hz)'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => pianoSynth.playNote(60, 1.0, 0, 0.78)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/45 bg-[#221912] px-2.5 py-1.5 text-xs font-semibold text-[#e4c686]"
                      >
                        <Volume2 className="h-3.5 w-3.5" /> 听标准 c1
                      </button>
                      {activeLesson === 'ep02' && (
                        <button
                          type="button"
                          onClick={() => {
                            pianoSynth.playNote(60, 0.75, 0, 0.74);
                            pianoSynth.playNote(72, 1.0, 0.8, 0.76);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/55 bg-[#163126] px-2.5 py-1.5 text-xs font-semibold text-[#c8ebd9]"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> c1→c2 八度对照
                        </button>
                      )}
                    </div>
                  </div>

                  <StaffNotation
                    notes={
                      activeLesson === 'ep01'
                        ? [{ midi: 60, beats: 4, label: 'c1 (Do)', highlight: 'tonic' }]
                        : [
                            { midi: 60, beats: 2, label: 'c1 (261.6 Hz)', highlight: 'tonic' },
                            { midi: 72, beats: 2, label: 'c2 (523.3 Hz)', highlight: 'active' },
                          ]
                    }
                    keySignature={0}
                    timeSignature={[4, 4]}
                    showSolfege={false}
                    height={152}
                    editionTitle={activeLesson === 'ep01' ? '声带发声基准靶标' : '纯八度 2:1 基准参照谱'}
                    onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.9)}
                  />

                  <div className="flex flex-wrap items-center gap-2.5">
                    {vocalListening ? (
                      <button
                        type="button"
                        onClick={stopVocalMic}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#9e2a35] px-4 py-2 text-xs font-bold text-[#f8f1e5]"
                      >
                        停止收音
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleStartVocalMic()}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
                      >
                        <Mic className="h-4 w-4" /> 开启麦克风发声点亮校音仪
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSimulateVocal('clean')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/55 bg-[#163126]/70 px-3 py-2 text-xs text-[#c8ebd9] hover:bg-[#1f4435]"
                    >
                      <Wand2 className="h-3.5 w-3.5" /> 无麦演练：稳定发声
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateVocal('glide')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/45 bg-[#2e2214]/75 px-3 py-2 text-xs text-[#f2d89f] hover:bg-[#402f1b]"
                    >
                      对比演示：起音滑音
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#b8aa97]">
                      <span>稳态绿区锁定进度（保持 ±32¢ 内 0.9 秒通关）</span>
                      <span className="font-mono-num font-bold text-[#e4c686]">{vocalHoldPct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#261e18]">
                      <div
                        className="h-full bg-gradient-to-r from-[#d4a853] to-[#34a87a] transition-all duration-150"
                        style={{ width: `${vocalHoldPct}%` }}
                      />
                    </div>
                  </div>

                  {vocalFeedback && (
                    <div className="rounded-lg border border-[#d4a853]/35 bg-[#1d1610] px-3.5 py-2.5 text-xs leading-relaxed text-[#f2e8d9]">
                      {vocalFeedback}
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-center lg:col-span-4">
                  <BrassPitchGauge cents={vocalCents} frequencyHz={vocalHz} label="c1 声带实时校音仪" />
                </div>
              </div>
            )}

            {/* ==================== EP01 BEAT 3: 6-Stage JND Ear Microscope ==================== */}
            {activeLesson === 'ep01' && beatIdx === 3 && (
              <div className="mx-auto max-w-2xl rounded-xl border border-[#d4a853]/35 bg-[#15100c]/92 p-6 space-y-5 backdrop-blur-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-base font-bold text-[#f6efe2]">
                      ◆ 音高显微镜（JND 最小可觉音差测查）
                    </div>
                    <div className="text-xs text-[#b8aa97]">
                      6 组渐窄音差（400¢ → 15¢），科学测定孩子初始频率分辨力
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {jndTrials.map((t, i) => {
                      const ans = jndAnswers[i];
                      return (
                        <span
                          key={t.step}
                          className={`h-2.5 w-6 rounded-sm ${
                            ans
                              ? ans.correct
                                ? 'bg-[#34a87a]'
                                : 'bg-[#b0343f]'
                              : i === jndIdx
                                ? 'bg-[#d4a853]'
                                : 'bg-[#2e241d]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {!jndAssessment ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d4a853]/25 bg-[#1d1611] px-4 py-3">
                      <div className="text-xs text-[#e5dac9]">
                        当前第 <span className="font-mono-num font-bold text-[#e4c686]">{currentJndTrial.step} / 6</span> 关 ·{' '}
                        <span className="text-[#d4a853]">{currentJndTrial.label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePlayJndTrial(currentJndTrial)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
                      >
                        <Volume2 className="h-3.5 w-3.5" /> 播放本组双音
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => handleAnswerJnd('higher')}
                        className="cursor-pointer rounded-lg border border-[#d4a853]/35 bg-[#1e1712] py-5 text-center transition hover:border-[#d4a853] hover:bg-[#281e17]"
                      >
                        <div className="font-display text-lg font-bold text-[#f6efe2]">第二声更高 ↗</div>
                        <div className="mt-1 text-xs text-[#a99b88]">音高往上抬了一点</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAnswerJnd('lower')}
                        className="cursor-pointer rounded-lg border border-[#d4a853]/35 bg-[#1e1712] py-5 text-center transition hover:border-[#d4a853] hover:bg-[#281e17]"
                      >
                        <div className="font-display text-lg font-bold text-[#f6efe2]">第二声更低 ↘</div>
                        <div className="mt-1 text-xs text-[#a99b88]">音高往下沉了一点</div>
                      </button>
                    </div>

                    {jndFeedback && <div className="text-xs text-[#e4c686]">{jndFeedback}</div>}
                  </>
                ) : (
                  <div className="urtext-sheet rounded-lg border border-[#c9b898] p-5 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#d3c3a6] pb-2">
                      <div className="font-display text-base font-bold text-[#1d1713]">
                        实测初始 JND 阈值结果：{jndAssessment.tierBadge}
                      </div>
                      <span className="font-mono-num text-xs font-bold text-[#1c694b]">
                        答对 {jndAssessment.correctCount} / {jndAssessment.totalCount} 组
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#3c3024]">{jndAssessment.parentScienceNote}</p>
                    <div className="flex flex-wrap justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleResetJnd}
                        className="cursor-pointer rounded-sm border border-[#9e8c74] px-3 py-1.5 text-xs font-semibold text-[#3c3024]"
                      >
                        重新测查一次
                      </button>
                      <button
                        type="button"
                        onClick={() => goToBeat(4, true)}
                        className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-1.5 text-xs font-bold text-[#f6efe2]"
                      >
                        带着档案进入第五幕 →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== EP01 BEAT 4: UPGRADED WITH EMBEDDED DIGITAL TEACHER PLAYER ==================== */}
            {activeLesson === 'ep01' && beatIdx === 4 && (
              <div className="rounded-xl border border-[#d4a853]/35 bg-[#15100c]/92 p-4 sm:p-5 space-y-3.5 backdrop-blur-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display text-base font-bold text-[#f6efe2]">
                    ◆ 谱键双锚定：点亮宣纸下加一线 c1 + 在林汐老师三角钢琴上敲响中央 c1
                  </div>
                  <div className="flex items-center gap-2.5 text-xs font-semibold">
                    <span className={foundStaffC ? 'text-[#6fd0a7]' : 'text-[#a99b88]'}>
                      {foundStaffC ? '✓ 谱面已锚定' : '○ 待点宣纸 c1'}
                    </span>
                    <span className={foundPianoC ? 'text-[#6fd0a7]' : 'text-[#a99b88]'}>
                      {foundPianoC ? '✓ 琴键已锚定' : '○ 待按钢琴 c1'}
                    </span>
                  </div>
                </div>

                <StaffNotation
                  notes={[
                    { midi: 60, beats: 1, label: foundStaffC ? 'c1 ✓' : '?', highlight: foundStaffC ? 'tonic' : 'normal' },
                    { midi: 64, beats: 1, label: 'e1' },
                    { midi: 67, beats: 1, label: 'g1' },
                    { midi: 72, beats: 1, label: 'c2' },
                  ]}
                  keySignature={0}
                  timeSignature={[4, 4]}
                  showSolfege={false}
                  height={146}
                  editionTitle="任务一：点选哪个音符是下加一线的中央 c1？"
                  onNoteClick={(n) => handleStaffNoteAnchor(n.midi)}
                />

                <EmbeddedTeacherDemo
                  demos={EP01_BEAT4_TEACHER_DEMOS}
                  foundMidis={foundPianoC ? [60] : []}
                  challengeBadge={foundPianoC ? '✓ 已敲响中央 c1' : '任务二：看完示范后点按钢琴中央 c1'}
                  onStudentKeyClick={handlePianoAnchor}
                />

                {anchorHint && (
                  <div
                    className={`rounded-lg border px-4 py-2.5 text-xs ${
                      foundStaffC && foundPianoC
                        ? 'border-[#34a87a]/55 bg-[#163126]/85 text-[#d3efe2]'
                        : 'border-[#d4a853]/35 bg-[#1d1611] text-[#f2d89f]'
                    }`}
                  >
                    {anchorHint}
                  </div>
                )}
              </div>
            )}

            {/* ==================== EP02 BEAT 2: EMBEDDED DIGITAL TEACHER OCTAVE DEMO + FIND ALL 4 C KEYS ==================== */}
            {activeLesson === 'ep02' && beatIdx === 2 && (
              <div className="rounded-xl border border-[#d4a853]/35 bg-[#15100c]/92 p-4 sm:p-5 space-y-3.5 backdrop-blur-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-base font-bold text-[#f6efe2]">
                      ◆ 林汐老师同屏示范：黑键 2+3 门牌规律 & 点亮全部 4 个 C 键
                    </div>
                    <div className="text-xs text-[#b8aa97]">
                      先点「看老师示范」观察双手纯八度与穿指手型，再亲自在下方钢琴上把全部 4 个 C 键一一敲亮！
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {EP02_TARGET_C_MIDIS.map((m) => {
                      const found = ep02FoundCs.includes(m);
                      const tag = m === 48 ? 'C3' : m === 60 ? 'c1 (中央C)' : m === 72 ? 'c2' : 'c3';
                      return (
                        <span
                          key={m}
                          className={`rounded-sm px-2 py-0.5 font-mono-num text-[11px] font-bold ${
                            found
                              ? 'border border-[#34a87a]/65 bg-[#163126] text-[#9be4c5]'
                              : 'border border-[#d4a853]/25 bg-[#1d1611] text-[#9e907f]'
                          }`}
                        >
                          {found ? `✓ ${tag}` : `○ ${tag}`}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <EmbeddedTeacherDemo
                  demos={EP02_BEAT2_TEACHER_DEMOS}
                  foundMidis={ep02FoundCs}
                  challengeBadge={`已点亮 ${ep02FoundCs.length} / 4 个 C 键门牌`}
                  onStudentKeyClick={handleEp02PianoClick}
                />

                {ep02KeyHint && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${
                      ep02FoundCs.length === EP02_TARGET_C_MIDIS.length
                        ? 'border-[#34a87a]/55 bg-[#163126]/85 text-[#d3efe2]'
                        : 'border-[#d4a853]/35 bg-[#1d1611] text-[#f2d89f]'
                    }`}
                  >
                    <span>{ep02KeyHint}</span>
                    {ep02FoundCs.length === EP02_TARGET_C_MIDIS.length && (
                      <button
                        type="button"
                        onClick={() => goToBeat(3, true)}
                        className="cursor-pointer rounded-sm bg-[#d4a853] px-3 py-1 font-bold text-[#17110c]"
                      >
                        进入纯八度盲听闯关 →
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ==================== EP02 BEAT 3: 5-TRIAL UNISON vs PURE OCTAVE vs NEIGHBOR BLIND QUIZ ==================== */}
            {activeLesson === 'ep02' && beatIdx === 3 && (
              <div className="mx-auto max-w-2xl rounded-xl border border-[#d4a853]/35 bg-[#15100c]/92 p-6 space-y-5 backdrop-blur-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-base font-bold text-[#f6efe2]">
                      ◆ 声学听辨闯关：同度（1:1）vs 纯八度（2:1）vs 邻音干扰
                    </div>
                    <div className="text-xs text-[#b8aa97]">
                      一年级第 02 课量化红线：5 题听辨正确率 ≥ 80%（答对 4 题即通关）
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {EP02_OCTAVE_QUIZ_TRIALS.map((t, i) => {
                      const res = ep02QuizResults[i];
                      return (
                        <span
                          key={t.id}
                          className={`h-2.5 w-7 rounded-sm ${
                            res
                              ? res.correct
                                ? 'bg-[#34a87a]'
                                : 'bg-[#b0343f]'
                              : i === ep02QuizIdx
                                ? 'bg-[#d4a853]'
                                : 'bg-[#2e241d]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {!ep02QuizDone ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d4a853]/25 bg-[#1d1611] px-4 py-3">
                      <div className="text-xs text-[#e5dac9]">
                        当前 <span className="font-mono-num font-bold text-[#e4c686]">{currentEp02Trial.label} / 5</span> · 先分别听两声，再听齐奏融合度
                      </div>
                      <button
                        type="button"
                        onClick={() => playEp02QuizTrial(currentEp02Trial)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
                      >
                        <Volume2 className="h-3.5 w-3.5" /> 播放本题双音
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      {(
                        [
                          { id: 'unison', title: '同度（1:1）', desc: '完全同一个高度重合' },
                          { id: 'octave', title: '纯八度（2:1）', desc: '一高一低、亲兄弟般融合' },
                          { id: 'neighbor', title: '邻音/干扰音', desc: '贴近摩擦或刺耳牵引' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAnswerEp02Quiz(opt.id)}
                          className="cursor-pointer rounded-lg border border-[#d4a853]/35 bg-[#1e1712] px-3 py-4 text-center transition hover:border-[#d4a853] hover:bg-[#2a1f16]"
                        >
                          <div className="font-display text-base font-bold text-[#f6efe2]">{opt.title}</div>
                          <div className="mt-1 text-[11px] text-[#a99b88]">{opt.desc}</div>
                        </button>
                      ))}
                    </div>

                    {ep02QuizFeedback && (
                      <div className="rounded-lg border border-[#d4a853]/30 bg-[#1d1611] px-3.5 py-2.5 text-xs text-[#e4c686]">
                        {ep02QuizFeedback}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="urtext-sheet rounded-lg border border-[#c9b898] p-5 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#d3c3a6] pb-2">
                      <div className="font-display text-base font-bold text-[#1d1713]">
                        纯八度听辨结果：{ep02AccuracyPct >= 80 ? '✓ 达标过关！' : '建议再听练一次'}
                      </div>
                      <span className="font-mono-num text-xs font-bold text-[#1c694b]">
                        正确 {ep02CorrectCount} / {EP02_OCTAVE_QUIZ_TRIALS.length}（{ep02AccuracyPct}%）
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#3c3024]">
                      {ep02AccuracyPct >= 80
                        ? '孩子已建立清晰的 1:1（同度）与 2:1（纯八度）倍频融合听觉辨别力，并能抵抗大七度等高难度干扰音，达到一年级纯八度听辨过关线！'
                        : '同度与纯八度在低龄段容易因高度融合而混淆，建议回到第二幕再齐响对比 c1+c2，并重新挑战一次！'}
                    </p>
                    <div className="flex flex-wrap justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleResetEp02Quiz}
                        className="cursor-pointer rounded-sm border border-[#9e8c74] px-3 py-1.5 text-xs font-semibold text-[#3c3024]"
                      >
                        再测一组
                      </button>
                      <button
                        type="button"
                        onClick={() => goToBeat(4, true)}
                        className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-1.5 text-xs font-bold text-[#f6efe2]"
                      >
                        进入第五幕声带锚定 →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== BEAT 5: Wax-Sealed Completion Certificate (Ep01 & Ep02) ==================== */}
            {beatIdx === 5 && (
              <div className="mx-auto max-w-2xl urtext-sheet rounded-xl border-2 border-[#c9b898] p-6 sm:p-7 space-y-5 shadow-[0_24px_60px_rgba(4,2,1,0.75)]">
                <div className="flex items-start justify-between gap-4 border-b-2 border-[#2c221a] pb-4">
                  <div>
                    <div className="font-latin text-xs tracking-[0.26em] text-[#6d5943] uppercase">
                      OpusCore Conservatory · Grade 1 Lesson 0{course.lessonNumber} Seal
                    </div>
                    <h3 className="font-display mt-1 text-2xl font-bold text-[#1d1713]">
                      {activeLesson === 'ep01'
                        ? '制琴工坊过关证书与初始基线卡'
                        : '纯八度 2:1 过关证书与键盘拓扑卡'}
                    </h3>
                  </div>
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#b54752] bg-[#8b1e2a] text-center text-[#f6efe2] shadow-lg">
                    <Award className="h-5 w-5 text-[#e4c686]" />
                    <span className="font-display text-[10px] font-bold tracking-wider">通关印</span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
                    <div className="text-[#6d5943]">互动关卡通关</div>
                    <div className="font-display mt-1 text-xl font-bold text-[#1d1713]">
                      {completedCount} / 5 幕
                    </div>
                  </div>
                  <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
                    <div className="text-[#6d5943]">
                      {activeLesson === 'ep01' ? '初始 JND 音高阈值' : '纯八度听辨准确率'}
                    </div>
                    <div className="font-mono-num mt-1 text-lg font-bold text-[#1c694b]">
                      {activeLesson === 'ep01'
                        ? jndAssessment
                          ? `≤ ${jndAssessment.estimatedJndCents}¢`
                          : '待第四幕测查'
                        : ep02QuizDone
                          ? `${ep02AccuracyPct}% (${ep02CorrectCount}/5)`
                          : `已点亮 ${ep02FoundCs.length}/4 C键`}
                    </div>
                  </div>
                  <div className="rounded-md border border-[#d3c3a6] bg-[#faf4e8] p-3">
                    <div className="text-[#6d5943]">已掌握核心概念</div>
                    <div className="font-display mt-1 text-sm font-bold text-[#8f5a12]">
                      {activeLesson === 'ep01' ? '弦长反比 · 零滑音 · c1' : '2:1 倍频 · 2+3 黑键 · 4个C'}
                    </div>
                  </div>
                </div>

                <div className="rounded-md border border-[#d3c3a6] bg-[#f1e7d5] p-4 text-xs leading-relaxed text-[#2e241b]">
                  <div className="font-display mb-1 flex items-center gap-1.5 font-bold text-[#8f2026]">
                    <Sparkles className="h-3.5 w-3.5" /> 给家长的科学反馈（非玄学评价）
                  </div>
                  {activeLesson === 'ep01'
                    ? jndAssessment
                      ? jndAssessment.parentScienceNote
                      : '孩子已完成物理弦长、声带校音与林汐老师中央 c1 键盘示范互动。建议在第四幕完成 6 阶音高显微镜测查以建立初始 JND 基线。'
                    : '孩子已通过弦长折半实验与林汐老师同屏十指示范建立“2:1 纯八度倍频”和“两黑键左侧皆为 C”的空间拓扑直觉。接下来可进入数字老师播放器慢速练习 C 大调穿指音阶！'}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAllLessons(true)}
                    className="cursor-pointer rounded-sm border border-[#7a6854] px-4 py-2 text-xs font-semibold text-[#2c221a] hover:bg-[#e7dac3]"
                  >
                    浏览 24 课时路线
                  </button>
                  <div className="flex flex-wrap gap-2.5">
                    {activeLesson === 'ep01' ? (
                      <button
                        type="button"
                        onClick={() => switchLesson('ep02', true)}
                        className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
                      >
                        立即进入第 02 课：纯八度 2:1 →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => switchLesson('ep03', true)}
                        className="cursor-pointer rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
                      >
                        立即进入第 03 课：2/4 拍内心稳拍 →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleRestartCourse}
                      className="cursor-pointer rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
                    >
                      重播第 0{course.lessonNumber} 课
                    </button>
                  </div>
                </div>
              </div>
            )}
              </>
            )}
          </div>

          {/* Lower-Third Cinema Subtitle & Next-Beat Navigation */}
          <div className="relative z-10 border-t border-[#d4a853]/25 bg-[#100c09]/92 backdrop-blur-md">
            {/* Seekable Studio Audio Scrubber Bar */}
            {(() => {
              const totalDur = audioDurationSec || currentTrackMeta?.durationSec || 0;
              const pct = totalDur > 0 ? Math.min(100, (audioTimeSec / totalDur) * 100) : 0;
              return (
                <div
                  role="progressbar"
                  aria-label="讲师配音播放进度"
                  aria-valuenow={Math.round(pct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  onClick={handleSeekAudio}
                  title="点击拖动配音进度"
                  className="group relative h-1.5 w-full cursor-pointer bg-[#251d16]"
                >
                  <div
                    className="h-full bg-gradient-to-r from-[#b88934] via-[#d4a853] to-[#f0d28b] transition-[width] duration-150"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              );
            })()}

            <div className="px-6 py-4">
              <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-3xl space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-display font-bold text-[#d4a853]">
                      [{VOICE_PERSONA_META.find((v) => v.id === voicePersona)?.shortName} · Azure Neural · {isGrade2 ? '二年级' : '一年级'}第 {String(course.lessonNumber).padStart(2, '0')} 课]
                    </span>
                    <span className="font-mono-num text-[#9e907f]">
                      {formatPlaybackTime(audioTimeSec)} /{' '}
                      {formatPlaybackTime(audioDurationSec || currentTrackMeta?.durationSec || 0)}
                    </span>
                    {!voiceEnabled && <span className="text-[#a67642]">（静音模式 · 仅字幕与乐器示范）</span>}
                  </div>
                  <p className="text-sm leading-relaxed">
                    {currentTrackMeta?.cues.length ? (
                      currentTrackMeta.cues.map((cue, idx) => {
                        const isActive = activeCueIndex === idx;
                        const isIdle = activeCueIndex === -1;
                        return (
                          <span
                            key={`${activeLesson}-${beatIdx}-${idx}`}
                            className={`transition-colors duration-200 ${
                              isActive
                                ? 'font-medium text-[#fff9ee]'
                                : isIdle
                                  ? 'text-[#f0e7d9]'
                                  : 'text-[#8e806f]'
                            }`}
                          >
                            {formatMusicalSubtitle(cue.text)}
                          </span>
                        );
                      })
                    ) : (
                      <span className="text-[#f4ede1]">{beat.narration}</span>
                    )}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {beatIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => goToBeat(beatIdx - 1, true)}
                      className="cursor-pointer rounded-sm border border-[#d4a853]/35 bg-[#1a1410] px-3 py-2 text-xs text-[#d6cab8] hover:border-[#d4a853]"
                    >
                      上一幕
                    </button>
                  )}
                  {beatIdx < course.beats.length - 1 && (
                    <button
                      type="button"
                      onClick={() => goToBeat(beatIdx + 1, true)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
                    >
                      {completedBeats[beatIdx] ? '继续下一幕' : '下一幕（导览跳转）'}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Cinema Chapter & Gold Diamond Interactive Timeline Scrubber */}
              <div className="mx-auto mt-4 grid max-w-5xl grid-cols-3 gap-2 sm:grid-cols-6">
                {course.beats.map((b, idx) => {
                  const isCur = idx === beatIdx;
                  const isDone = Boolean(completedBeats[idx]);
                  return (
                    <button
                      key={`${activeLesson}-${b.id}`}
                      type="button"
                      onClick={() => goToBeat(idx, true)}
                      className={`cursor-pointer rounded-md border px-2.5 py-2 text-left transition ${
                        isCur
                          ? 'border-[#d4a853] bg-[#2a1f16]'
                          : isDone
                            ? 'border-[#34a87a]/45 bg-[#152820]/70'
                            : 'border-[#d4a853]/18 bg-[#15100c]/80 hover:border-[#d4a853]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="font-mono-num text-[#a99b88]">0{idx + 1}</span>
                        <span className={isDone ? 'text-[#6fd0a7]' : b.hasCheckpoint ? 'text-[#d4a853]' : 'text-[#8f8272]'}>
                          {isDone ? '✓' : b.hasCheckpoint ? '◆' : '★'}
                        </span>
                      </div>
                      <div className={`mt-0.5 truncate text-xs font-semibold ${isCur ? 'text-[#f6efe2]' : 'text-[#cfc2b0]'}`}>
                        {b.shortLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
