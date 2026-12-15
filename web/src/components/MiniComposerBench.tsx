import React, { useState } from 'react';
import { CheckCircle2, Layers, Play, RotateCcw, Sparkles } from 'lucide-react';
import { StaffNotation } from './StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import { midiToNoteName } from '../engine/musicTheory';

interface MiniComposerBenchProps {
  title: string;
  subtitle: string;
  mode: 'pentatonic-c' | 'c-major' | 'a-minor';
  onComplete: (notes: number[]) => void;
  onSendToMixer?: (payload: { notes: number[]; mode: MiniComposerBenchProps['mode']; title: string }) => void;
}

const MODE_SCALES: Record<
  MiniComposerBenchProps['mode'],
  { label: string; pool: number[]; tonic: number; bassProgression: number[] }
> = {
  'pentatonic-c': {
    label: 'C 宫五声（无偏音）',
    pool: [60, 62, 64, 67, 69, 72],
    tonic: 60,
    bassProgression: [48, 55, 53, 48], // C - G - F - C
  },
  'c-major': {
    label: 'C 自然大调（I-IV-V-I）',
    pool: [60, 62, 64, 65, 67, 69, 71, 72],
    tonic: 60,
    bassProgression: [48, 53, 55, 48], // C - F - G - C
  },
  'a-minor': {
    label: 'a 自然小调（i-iv-v-i）',
    pool: [57, 59, 60, 62, 64, 65, 67, 69],
    tonic: 57,
    bassProgression: [45, 50, 52, 45], // A - D - E - A
  },
};

/**
 * Authentic 4-Measure Parchment Composition Bench with Automatic Conservatory Accompaniment.
 * Validates tonic closure & rhythmic completeness, then plays the student's original 4-bar work
 * accompanied by genuine Yamaha C5 Concert Grand functional bass chords!
 */
export const MiniComposerBench: React.FC<MiniComposerBenchProps> = ({
  title,
  subtitle,
  mode,
  onComplete,
  onSendToMixer,
}) => {
  const cfg = MODE_SCALES[mode];
  const [notes, setNotes] = useState<number[]>([cfg.tonic, cfg.pool[2], cfg.pool[3], cfg.pool[2]]);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [validated, setValidated] = useState<string | null>(null);

  const handleAddNote = (midi: number) => {
    if (notes.length >= 8) return;
    pianoSynth.playNote(midi, 0.5, 0, 0.74, 'piano');
    setNotes((prev) => [...prev, midi]);
    setValidated(null);
  };

  const handlePerformWithAccompaniment = () => {
    if (notes.length < 8) {
      setValidated(`还差 ${8 - notes.length} 拍填满 4 小节（2/4 拍共 8 拍），再选几个音符吧！`);
      return;
    }
    const endsOnTonic = notes[notes.length - 1] % 12 === cfg.tonic % 12;
    const beatSec = 60 / 88;
    pianoSynth.stopAll();

    // Auto-generated conservatory functional bass per measure (2 beats per bar)
    cfg.bassProgression.forEach((bassMidi, barIdx) => {
      const t = barIdx * 2 * beatSec;
      pianoSynth.playNote(bassMidi, 1.8 * beatSec, t, 0.56, 'piano');
      pianoSynth.playNote(bassMidi + 7, 1.4 * beatSec, t + 0.04, 0.4, 'piano');
    });

    pianoSynth.playMelody(
      notes.map((midi) => ({ midi, beats: 1 })),
      88,
      (idx) => setActiveIdx(idx),
      () => {
        setActiveIdx(null);
        setValidated(
          endsOnTonic
            ? `★ 4 小节原创首演成功！你的旋律稳稳落回主音 ${midiToNoteName(cfg.tonic)}，并已自动配好主属三角钢琴伴奏！`
            : `✓ 4 小节创作已自动配伴奏试听！（小贴士：把最后一音改回主音 ${midiToNoteName(cfg.tonic)} 会更有完满“回家”感哦）`,
        );
        onComplete(notes);
      },
    );
  };

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <span className="rounded-sm border border-[#d4a853]/40 bg-[#221912] px-2.5 py-1 text-[11px] font-semibold text-[#e4c686]">
          {cfg.label} · {notes.length}/8 拍
        </span>
      </div>

      <StaffNotation
        notes={notes.map((midi, i) => ({
          midi,
          beats: 1,
          measure: Math.floor(i / 2) + 1,
          label: i === 7 && midi % 12 === cfg.tonic % 12 ? '主音收束' : undefined,
          highlight: i === 7 ? 'tonic' : 'normal',
        }))}
        timeSignature={[2, 4]}
        activeIndex={activeIdx}
        showSolfege={false}
        height={158}
        editionTitle="我的 4 小节原创乐谱（2/4 拍 · 点击谱面末尾音符可删改）"
        onNoteClick={(_, idx) => {
          if (idx === notes.length - 1 && notes.length > 0) {
            setNotes((prev) => prev.slice(0, -1));
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {cfg.pool.map((midi) => (
            <button
              key={midi}
              type="button"
              disabled={notes.length >= 8}
              onClick={() => handleAddNote(midi)}
              className="cursor-pointer rounded-md border border-[#d4a853]/45 bg-[#1f1711] px-3 py-2 font-mono-num text-xs font-bold text-[#f6efe2] hover:border-[#d4a853] hover:bg-[#2c2117] disabled:opacity-40"
            >
              {midiToNoteName(midi)}
              {midi % 12 === cfg.tonic % 12 ? '★' : ''}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setNotes([cfg.tonic, cfg.pool[2], cfg.pool[3], cfg.pool[4 % cfg.pool.length], cfg.pool[3], cfg.pool[2], cfg.pool[1], cfg.tonic]);
              setValidated(null);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/35 bg-[#1d1610] px-3 py-2 text-xs text-[#e4c686]"
          >
            <Sparkles className="h-3.5 w-3.5" /> 灵感填充
          </button>
          <button
            type="button"
            onClick={() => {
              setNotes([]);
              setValidated(null);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/25 bg-[#15100c] px-2.5 py-2 text-xs text-[#a99b88]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> 清空
          </button>
          <button
            type="button"
            onClick={handlePerformWithAccompaniment}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b]"
          >
            <Play className="h-3.5 w-3.5 fill-current" /> 校验并自动配伴奏首演
          </button>
          {onSendToMixer && notes.length >= 4 && (
            <button
              type="button"
              onClick={() => onSendToMixer({ notes, mode, title })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853] bg-[#d4a853]/20 px-3 py-2 text-xs font-bold text-[#f6e3be] hover:bg-[#d4a853] hover:text-[#17110c]"
            >
              <Layers className="h-3.5 w-3.5" /> 送到合奏混音台配乐 →
            </button>
          )}
        </div>
      </div>

      {validated && (
        <div className="flex items-center gap-2 rounded-md border border-[#34a87a]/50 bg-[#12261d] px-3.5 py-2 text-xs text-[#c3f2dc]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ce0a8]" />
          <span>{validated}</span>
        </div>
      )}
    </div>
  );
};
