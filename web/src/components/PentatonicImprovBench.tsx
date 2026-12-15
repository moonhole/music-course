import React, { useMemo, useState } from 'react';
import { CheckCircle2, Layers, Play, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { StaffNotation } from './StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import { midiToNoteName } from '../engine/musicTheory';

export type PentatonicModeId = 'c-gong' | 'g-zhi';

interface PentatonicImprovBenchProps {
  mode: PentatonicModeId;
  title: string;
  subtitle: string;
  minNotes?: number;
  withDroneBass?: boolean;
  onComplete: (notes: number[]) => void;
  onSendToMixer?: (payload: { notes: number[]; mode: PentatonicModeId; title: string }) => void;
}

const MODE_CONFIG: Record<
  PentatonicModeId,
  {
    badge: string;
    allowedMidis: number[];
    lockedMidis: number[];
    droneMidis: [number, number];
    roleLabels: Record<number, string>;
    contrastScale: number[];
  }
> = {
  'c-gong': {
    badge: 'C 宫五声（宫·商·角·徵·羽 · 熄灭 Fa / Si）',
    allowedMidis: [60, 62, 64, 67, 69, 72],
    lockedMidis: [65, 71],
    droneMidis: [48, 55], // C3 + G3 open fifth drone
    roleLabels: { 60: '宫 c1', 62: '商 d1', 64: '角 e1', 67: '徵 g1', 69: '羽 a1', 72: '高宫 c2' },
    contrastScale: [60, 62, 64, 65, 67, 69, 71, 72],
  },
  'g-zhi': {
    badge: 'G 徵五声（徵·羽·宫·商·角 · 以 G 为主落音）',
    allowedMidis: [62, 64, 67, 69, 71, 74],
    lockedMidis: [66, 72],
    droneMidis: [50, 55], // D3 + G3 fifth drone
    roleLabels: { 62: '商 d1', 64: '角 e1', 67: '徵 g1(主)', 69: '羽 a1', 71: '宫 b1', 74: '高商 d2' },
    contrastScale: [67, 69, 71, 72, 74, 76, 78, 79],
  },
};

/**
 * Interactive Chinese Pentatonic Improvisation & Mode Contrast Bench.
 * Physically locks out Western half-step tones (Fa/Si) so children feel why Chinese pentatonic
 * melodies stay effortlessly consonant, plus supports optional C-G / G-D drone bass!
 */
export const PentatonicImprovBench: React.FC<PentatonicImprovBenchProps> = ({
  mode,
  title,
  subtitle,
  minNotes = 6,
  withDroneBass = true,
  onComplete,
  onSendToMixer,
}) => {
  const cfg = MODE_CONFIG[mode];
  const [composed, setComposed] = useState<number[]>([]);
  const [droneOn, setDroneOn] = useState<boolean>(withDroneBass);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [done, setDone] = useState<boolean>(false);

  const allWhiteDisplay = useMemo(
    () => (mode === 'c-gong' ? [60, 62, 64, 65, 67, 69, 71, 72] : [62, 64, 66, 67, 69, 71, 72, 74]),
    [mode],
  );

  const handlePressKey = (midi: number) => {
    if (cfg.lockedMidis.includes(midi)) {
      pianoSynth.playNote(midi, 0.25, 0, 0.28, 'woodblock');
      return;
    }
    pianoSynth.playNote(midi, 0.9, 0, 0.78, 'piano');
    if (droneOn && composed.length % 2 === 0) {
      pianoSynth.playNote(cfg.droneMidis[0], 1.5, 0.02, 0.45, 'piano');
      pianoSynth.playNote(cfg.droneMidis[1], 1.5, 0.04, 0.36, 'piano');
    }
    if (composed.length >= 8) return;
    const next = [...composed, midi];
    setComposed(next);
    if (next.length >= minNotes && !done) {
      setDone(true);
      onComplete(next);
    }
  };

  const handleReplay = () => {
    if (composed.length === 0) return;
    pianoSynth.stopAll();
    if (droneOn) {
      pianoSynth.playChord(cfg.droneMidis, composed.length * 0.52, 0.02, 0.04, 0.5);
    }
    pianoSynth.playMelody(
      composed.map((midi) => ({ midi, beats: 1 })),
      104,
      (idx) => setActiveIdx(idx),
      () => setActiveIdx(null),
    );
  };

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4 shadow-[0_18px_46px_rgba(4,2,1,0.65)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-sm border border-[#d4a853]/40 bg-[#221912] px-2.5 py-1 text-[11px] font-semibold text-[#e4c686]">
            {cfg.badge}
          </span>
          <button
            type="button"
            onClick={() => setDroneOn((d) => !d)}
            className={`cursor-pointer rounded-sm border px-2.5 py-1 text-[11px] font-semibold ${
              droneOn
                ? 'border-[#34a87a]/55 bg-[#132920] text-[#a9ebd0]'
                : 'border-[#d4a853]/25 bg-[#18120e] text-[#9e907f]'
            }`}
          >
            主属低音托底：{droneOn ? '开' : '关'}
          </button>
        </div>
      </div>

      {/* Pentatonic Keyboard with Locked Fa/Si Keys Dimmed Out */}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {allWhiteDisplay.map((midi) => {
          const isLocked = cfg.lockedMidis.includes(midi);
          return (
            <button
              key={midi}
              type="button"
              onClick={() => handlePressKey(midi)}
              className={`flex flex-col items-center justify-between rounded-lg border py-3.5 px-2 transition ${
                isLocked
                  ? 'cursor-not-allowed border-[#3d3027] bg-[#17120e]/70 text-[#5e5144] opacity-55'
                  : 'cursor-pointer border-[#d4a853]/55 bg-gradient-to-b from-[#fbf5e8] to-[#ebdcb8] text-[#1c1511] shadow hover:border-[#d4a853] hover:brightness-105 active:scale-[0.97]'
              }`}
            >
              <span className="font-mono-num text-[10px] font-bold">
                {isLocked ? '已熄灭' : midiToNoteName(midi)}
              </span>
              <span className="mt-2 font-display text-xs font-black">
                {isLocked ? '偏音锁' : cfg.roleLabels[midi] ?? midiToNoteName(midi)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Composed Pentatonic Phrase Staff */}
      {composed.length > 0 && (
        <StaffNotation
          notes={composed.map((midi, i) => ({
            midi,
            beats: 1,
            measure: Math.floor(i / 4) + 1,
            label: cfg.roleLabels[midi]?.split(' ')[0],
            highlight: midi === cfg.allowedMidis[0] || (mode === 'g-zhi' && midi === 67) ? 'tonic' : 'normal',
          }))}
          timeSignature={[4, 4]}
          activeIndex={activeIdx}
          showSolfege={false}
          height={148}
          editionTitle={`我的五声即兴短句（已弹 ${composed.length} / 8 音）`}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              pianoSynth.stopAll();
              pianoSynth.playMelody(cfg.allowedMidis.map((midi) => ({ midi, beats: 0.7 })), 116);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/40 bg-[#1e1711] px-3 py-2 text-xs text-[#e4c686]"
          >
            <Volume2 className="h-3.5 w-3.5" /> 听五声音阶
          </button>
          <button
            type="button"
            onClick={() => {
              pianoSynth.stopAll();
              pianoSynth.playMelody(cfg.contrastScale.map((midi) => ({ midi, beats: 0.7 })), 116);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/30 bg-[#18120e] px-3 py-2 text-xs text-[#cfc2b0]"
          >
            <Sparkles className="h-3.5 w-3.5" /> 对比七声大调
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={composed.length === 0}
            onClick={handleReplay}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c] disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5 fill-current" /> 完整试听我的古风短句
          </button>
          {onSendToMixer && composed.length >= 4 && (
            <button
              type="button"
              onClick={() => onSendToMixer({ notes: composed, mode, title })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853] bg-[#d4a853]/20 px-3 py-2 text-xs font-bold text-[#f6e3be] hover:bg-[#d4a853] hover:text-[#17110c]"
            >
              <Layers className="h-3.5 w-3.5" /> 送进合奏台配乐 →
            </button>
          )}
          <button
            type="button"
            onClick={() => setComposed([])}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/30 bg-[#15100c] px-2.5 py-2 text-xs text-[#a99b88]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> 重弹
          </button>
        </div>
      </div>

      {done && (
        <div className="flex items-center gap-2 rounded-md border border-[#34a87a]/55 bg-[#12261d] px-3.5 py-2 text-xs text-[#c3f2dc]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ce0a8]" />
          <span>太美了！你已亲手验证中国五声调式去掉偏音半音后的天然协和魔力（{composed.length} 音短句已收录）！</span>
        </div>
      )}
    </div>
  );
};
