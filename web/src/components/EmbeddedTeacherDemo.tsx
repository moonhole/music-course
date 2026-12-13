import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { pianoSynth } from '../engine/audioSynth';
import { midiToNoteName } from '../engine/musicTheory';
import {
  evaluatePianoFrame,
  type PianoNoteEvent,
  type TeacherScoreProgram,
} from '../engine/teacherPlayerEngine';
import { PianoTeacherStage } from './PianoTeacherStage';

export interface EmbeddedDemoPreset {
  id: string;
  label: string;
  bpm: number;
  totalBeats: number;
  defaultTip: string;
  events: PianoNoteEvent[];
}

interface EmbeddedTeacherDemoProps {
  demos: EmbeddedDemoPreset[];
  /** Optional MIDI keys that the student has already discovered/lit up */
  foundMidis?: number[];
  /** Optional interactive challenge prompt displayed next to controls */
  challengeBadge?: string;
  /** Called when the student clicks any key on the grand piano */
  onStudentKeyClick?: (midi: number) => void;
  /** Whether to auto-run the first demo gently on mount? Default false (user-triggered). */
  autoPlayFirst?: boolean;
}

/**
 * Compact 16:9-theatre-embedded 2.5D Conservatory Digital Music Teacher.
 * Combines animated Linxi Teacher bust + live fingering tips + 60fps millimeter-accurate
 * 10-finger PianoTeacherStage where the student can watch slow-mo fingering AND click
 * keys directly on the exact same Concert Grand keybed to pass lesson checkpoints!
 */
export const EmbeddedTeacherDemo: React.FC<EmbeddedTeacherDemoProps> = ({
  demos,
  foundMidis = [],
  challengeBadge,
  onStudentKeyClick,
  autoPlayFirst = false,
}) => {
  const [activeDemoIdx, setActiveDemoIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(autoPlayFirst);
  const [currentBeat, setCurrentBeat] = useState<number>(0);
  const [speed, setSpeed] = useState<number>(0.75);
  const [animSec, setAnimSec] = useState<number>(0);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const beatRef = useRef<number>(0);
  const triggeredRef = useRef<Set<string>>(new Set());

  const demo = demos[activeDemoIdx] ?? demos[0];

  const program: TeacherScoreProgram = useMemo(
    () => ({
      id: demo.id,
      title: demo.label,
      subtitle: '',
      instrument: 'piano',
      gradeTag: '课堂实演',
      bpm: demo.bpm,
      timeSignature: [4, 4],
      totalBeats: demo.totalBeats,
      teacherIntro: demo.defaultTip,
      pedagogyFocus: '',
      pianoEvents: demo.events,
    }),
    [demo],
  );

  const stopDemo = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
    setIsPlaying(false);
    pianoSynth.stopAll();
  }, []);

  useEffect(() => {
    return () => stopDemo();
  }, [stopDemo]);

  // Reset when switching demo preset
  const handleSelectDemo = (idx: number, startNow = true) => {
    stopDemo();
    setActiveDemoIdx(idx);
    beatRef.current = 0;
    setCurrentBeat(0);
    triggeredRef.current.clear();
    if (startNow) {
      setIsPlaying(true);
    }
  };

  useEffect(() => {
    if (!isPlaying) return;
    const beatsPerSec = (program.bpm / 60) * speed;

    const tick = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = Math.min(0.08, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;

      const nextBeat = beatRef.current + dt * beatsPerSec;
      if (nextBeat >= program.totalBeats) {
        beatRef.current = 0;
        setCurrentBeat(0);
        triggeredRef.current.clear();
        setIsPlaying(false);
        lastTsRef.current = null;
        return;
      }

      beatRef.current = nextBeat;
      setCurrentBeat(nextBeat);
      setAnimSec(ts / 1000);

      for (const ev of program.pianoEvents ?? []) {
        if (
          !triggeredRef.current.has(ev.id) &&
          ev.startBeat <= nextBeat + 0.015 &&
          ev.startBeat >= nextBeat - 0.35
        ) {
          triggeredRef.current.add(ev.id);
          const durSec = Math.max(0.22, ev.durationBeats / beatsPerSec);
          pianoSynth.playNote(ev.midi, durSec, 0, ev.velocity ?? 0.72, 'piano');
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
  }, [isPlaying, program, speed]);

  // Subtle idle breathing clock
  useEffect(() => {
    if (isPlaying) return;
    const t = window.setInterval(() => setAnimSec((s) => s + 0.14), 140);
    return () => window.clearInterval(t);
  }, [isPlaying]);

  const rawFrame = useMemo(
    () => evaluatePianoFrame(program, currentBeat, 'both'),
    [currentBeat, program],
  );

  // Merge student's already-found target keys gently into pressedMidis when demo is paused
  const displayFrame = useMemo(() => {
    if (isPlaying || foundMidis.length === 0) return rawFrame;
    const merged = new Map(rawFrame.pressedMidis);
    for (const m of foundMidis) {
      if (!merged.has(m)) {
        merged.set(m, { hand: 'R', finger: 1, pressAmount: 0.75 });
      }
    }
    return { ...rawFrame, pressedMidis: merged };
  }, [foundMidis, isPlaying, rawFrame]);

  const beatPulse = rawFrame.beatPulse;
  const activeTip = isPlaying ? (rawFrame.activeTip ?? demo.defaultTip) : demo.defaultTip;
  const portraitBreath = Math.sin(animSec * 1.9) * 0.008;
  const portraitNodY = isPlaying ? -beatPulse * 2.4 : 0;

  return (
    <div className="space-y-3 rounded-xl border border-[#d4a853]/35 bg-[#120d09]/92 p-3.5 shadow-[0_14px_38px_rgba(4,2,1,0.58)]">
      {/* Compact Teacher Director Strip + Demo Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* Circular Animated 2.5D Linxi Teacher Bust */}
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#d4a853]/70 bg-[#17110c] shadow-md">
            <img
              src="/assets/teacher/linxi-portrait.webp"
              alt="林汐老师示范"
              className="h-full w-full object-cover"
              style={{
                transform: `translate3d(0, ${portraitNodY.toFixed(1)}px, 0) scale(${(1.06 + portraitBreath).toFixed(4)})`,
              }}
            />
            {isPlaying && (
              <span className="absolute right-0.5 bottom-0.5 h-2.5 w-2.5 animate-pulse rounded-full border border-[#120d09] bg-[#5ce0a8]" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-xs font-bold text-[#f6efe2]">林汐老师 · 同屏真人指法示范</span>
              {rawFrame.activeEvents.slice(0, 2).map((ev) => (
                <span
                  key={ev.id}
                  className={`rounded-sm px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                    ev.crossing
                      ? 'bg-[#a62632] text-[#fff8ee]'
                      : ev.hand === 'R'
                        ? 'bg-[#2a2015] text-[#f2d699]'
                        : 'bg-[#152433] text-[#b9dbf8]'
                  }`}
                >
                  {ev.hand === 'R' ? '右' : '左'}
                  {ev.finger}指 {midiToNoteName(ev.midi)}
                </span>
              ))}
              {challengeBadge && (
                <span className="inline-flex items-center gap-1 rounded-sm border border-[#34a87a]/50 bg-[#163126] px-2 py-0.5 text-[10.5px] font-semibold text-[#c8ebd9]">
                  <Sparkles className="h-2.5 w-2.5" /> {challengeBadge}
                </span>
              )}
            </div>
            <p className="mt-1 line-clamp-2 text-xs leading-snug text-[#d9cebd]">{activeTip}</p>
          </div>
        </div>

        {/* Play / Speed / Demo Preset Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {demos.length > 1 &&
            demos.map((d, idx) => (
              <button
                key={d.id}
                type="button"
                onClick={() => handleSelectDemo(idx, true)}
                className={`cursor-pointer rounded-sm border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  activeDemoIdx === idx
                    ? 'border-[#d4a853] bg-[#2a1f16] text-[#f6efe2]'
                    : 'border-[#d4a853]/25 bg-[#17120e] text-[#b5a795] hover:border-[#d4a853]/60'
                }`}
              >
                {d.label}
              </button>
            ))}

          <button
            type="button"
            onClick={() => {
              if (isPlaying) {
                stopDemo();
              } else {
                beatRef.current = 0;
                setCurrentBeat(0);
                triggeredRef.current.clear();
                setIsPlaying(true);
              }
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-3 py-1.5 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            {isPlaying ? '暂停示范' : '看老师示范'}
          </button>

          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 0.5 ? 0.8 : 0.5))}
            className="cursor-pointer rounded-sm border border-[#d4a853]/35 bg-[#17120e] px-2 py-1.5 font-mono-num text-[11px] font-bold text-[#e4c686] hover:border-[#d4a853]"
            title="切换 0.5x 慢放看指法"
          >
            {speed === 0.5 ? '0.5x 慢放' : '常速'}
          </button>

          {isPlaying && (
            <button
              type="button"
              onClick={() => {
                beatRef.current = 0;
                setCurrentBeat(0);
                triggeredRef.current.clear();
              }}
              title="重播示范"
              className="cursor-pointer rounded-sm border border-[#d4a853]/30 bg-[#17120e] p-1.5 text-[#cfc2b0] hover:text-[#f6efe2]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Concert Grand 10-Finger Stage (Teacher demonstrates + Student clicks keys!) */}
      <PianoTeacherStage
        frame={displayFrame}
        showFingerNumbers
        showNoteNames
        handFilter="both"
        onKeyClick={(midi) => {
          if (isPlaying) stopDemo();
          pianoSynth.playNote(midi, 0.9, 0, 0.78, 'piano');
          onStudentKeyClick?.(midi);
        }}
      />
    </div>
  );
};
