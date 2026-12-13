import React, { useState } from 'react';
import { CheckCircle2, Play, Volume2 } from 'lucide-react';
import { pianoSynth } from '../engine/audioSynth';
import { midiToNoteName } from '../engine/musicTheory';

export interface TriadSpec {
  id: string;
  roman: string;
  name: string;
  quality: 'major' | 'minor';
  midis: [number, number, number];
  bassMidi: number;
  colorTip: string;
}

interface TriadChordBuilderBenchProps {
  title: string;
  subtitle: string;
  mode: 'ear-major-minor' | 'progression-c-major' | 'progression-a-minor';
  onComplete: (accuracyPct: number) => void;
}

const C_MAJOR_PROGRESSION: TriadSpec[] = [
  { id: 'I', roman: 'I', name: 'C 大三和弦', quality: 'major', midis: [60, 64, 67], bassMidi: 48, colorTip: '主和弦（家）：稳定、明亮' },
  { id: 'IV', roman: 'IV', name: 'F 大三和弦', quality: 'major', midis: [65, 69, 72], bassMidi: 53, colorTip: '下属和弦（远行）：宽阔舒展' },
  { id: 'V', roman: 'V', name: 'G 大三和弦', quality: 'major', midis: [67, 71, 74], bassMidi: 55, colorTip: '属和弦（推力）：强烈期待回主' },
  { id: 'I-end', roman: 'I', name: 'C 大三和弦', quality: 'major', midis: [60, 64, 67], bassMidi: 48, colorTip: '完满终止归家！' },
];

const A_MINOR_PROGRESSION: TriadSpec[] = [
  { id: 'i', roman: 'i', name: 'Am 小三和弦', quality: 'minor', midis: [57, 60, 64], bassMidi: 45, colorTip: '小调主和弦：深沉优雅' },
  { id: 'iv', roman: 'iv', name: 'Dm 小三和弦', quality: 'minor', midis: [62, 65, 69], bassMidi: 50, colorTip: '小调下属和弦：柔和叹息' },
  { id: 'v', roman: 'v', name: 'Em 小三和弦', quality: 'minor', midis: [64, 67, 71], bassMidi: 52, colorTip: '自然小调属和弦：含蓄古朴' },
  { id: 'i-end', roman: 'i', name: 'Am 小三和弦', quality: 'minor', midis: [57, 60, 64], bassMidi: 45, colorTip: '归回小调主和弦收束！' },
];

const EAR_TRIALS: Array<{ id: number; name: string; quality: 'major' | 'minor'; midis: [number, number, number] }> = [
  { id: 1, name: 'C 大三和弦 (C-E-G)', quality: 'major', midis: [60, 64, 67] },
  { id: 2, name: 'Am 小三和弦 (A-C-E)', quality: 'minor', midis: [57, 60, 64] },
  { id: 3, name: 'F 大三和弦 (F-A-C)', quality: 'major', midis: [65, 69, 72] },
  { id: 4, name: 'Dm 小三和弦 (D-F-A)', quality: 'minor', midis: [62, 65, 69] },
  { id: 5, name: 'G 大三和弦 (G-B-D)', quality: 'major', midis: [67, 71, 74] },
  { id: 6, name: 'Em 小三和弦 (E-G-B)', quality: 'minor', midis: [64, 67, 71] },
];

/**
 * Grade 2 Keyboard Harmony & Major/Minor Triad Bench (G2 L13, L14, L15, L18):
 * - Ear mode: 6-trial blind Major vs Minor root-position triad identification
 * - Progression mode: Interactive I-IV-V-I (C Major) or i-iv-v-i (a Minor) root-position keyboard harmony!
 */
export const TriadChordBuilderBench: React.FC<TriadChordBuilderBenchProps> = ({
  title,
  subtitle,
  mode,
  onComplete,
}) => {
  // Ear mode state
  const [earIdx, setEarIdx] = useState(0);
  const [earCorrect, setEarCorrect] = useState(0);
  const [earDone, setEarDone] = useState(false);
  const [earMsg, setEarMsg] = useState<string | null>(null);

  // Progression mode state
  const [stepIdx, setStepIdx] = useState(0);
  const [progDone, setProgDone] = useState(false);

  if (mode === 'ear-major-minor') {
    const trial = EAR_TRIALS[earIdx];
    const playTrial = (t = trial) => {
      pianoSynth.stopAll();
      pianoSynth.playChord(t.midis, 1.45, 0.02, 0.03, 0.72);
    };
    const answer = (q: 'major' | 'minor') => {
      if (earDone) return;
      const ok = q === trial.quality;
      const nextCorrect = earCorrect + (ok ? 1 : 0);
      setEarCorrect(nextCorrect);
      setEarMsg(
        ok
          ? `✓ 第 ${earIdx + 1} 题答对！${trial.name}（${trial.quality === 'major' ? '大三+小三 · 明亮阳光' : '小三+大三 · 温柔暗淡'}）`
          : `这组实为 ${trial.name}：听中间三音位置决定整座和弦的明暗色彩！`,
      );
      if (earIdx + 1 < EAR_TRIALS.length) {
        const nextT = EAR_TRIALS[earIdx + 1];
        setEarIdx(earIdx + 1);
        window.setTimeout(() => playTrial(nextT), 550);
      } else {
        setEarDone(true);
        const acc = Math.round((nextCorrect / EAR_TRIALS.length) * 100);
        onComplete(acc);
      }
    };

    return (
      <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
            <div className="text-xs text-[#b5a795]">{subtitle}</div>
          </div>
          <span className="font-mono-num text-xs text-[#e4c686]">
            第 {Math.min(earIdx + 1, EAR_TRIALS.length)} / {EAR_TRIALS.length} 题 · 正确 {earCorrect}
          </span>
        </div>

        {!earDone ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => playTrial()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c]"
            >
              <Volume2 className="h-3.5 w-3.5" /> 播放第 {earIdx + 1} 组原位三和弦
            </button>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => answer('major')}
                className="cursor-pointer rounded-lg border border-[#d4a853]/45 bg-[#1f1711] p-4 text-left hover:border-[#d4a853] hover:bg-[#2c2117]"
              >
                <div className="font-display text-base font-bold text-[#f6efe2]">大三和弦 (Major)</div>
                <div className="mt-1 text-xs text-[#b5a795]">结构：下大三 (4半音) + 上小三 (3半音) · 明亮阳光</div>
              </button>
              <button
                type="button"
                onClick={() => answer('minor')}
                className="cursor-pointer rounded-lg border border-[#5fa0d8]/45 bg-[#131d27] p-4 text-left hover:border-[#5fa0d8] hover:bg-[#1a2938]"
              >
                <div className="font-display text-base font-bold text-[#e6f1fc]">小三和弦 (Minor)</div>
                <div className="mt-1 text-xs text-[#9cb9d4]">结构：下小三 (3半音) + 上大三 (4半音) · 温柔忧郁</div>
              </button>
            </div>
            {earMsg && <div className="rounded-md border border-[#d4a853]/35 bg-[#1c1510] px-3 py-2 text-xs text-[#f2d89f]">{earMsg}</div>}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-[#34a87a]/55 bg-[#12261d] p-4 text-xs text-[#c3f2dc]">
            <CheckCircle2 className="h-4 w-4 text-[#5ce0a8]" />
            <span>
              大小三和弦原位盲听完成！正确 {earCorrect}/{EAR_TRIALS.length}（{Math.round((earCorrect / EAR_TRIALS.length) * 100)}%）！
            </span>
          </div>
        )}
      </div>
    );
  }

  // Progression interactive keyboard harmony builder
  const prog = mode === 'progression-c-major' ? C_MAJOR_PROGRESSION : A_MINOR_PROGRESSION;

  const handlePlayChord = (chord: TriadSpec, idx: number) => {
    pianoSynth.stopAll();
    pianoSynth.playChord([chord.bassMidi, ...chord.midis], 1.4, 0.02, 0.025, 0.72);
    if (idx === stepIdx) {
      const next = stepIdx + 1;
      setStepIdx(next);
      if (next >= prog.length) {
        setProgDone(true);
        onComplete(100);
      }
    }
  };

  const handlePlayFullProgression = () => {
    pianoSynth.stopAll();
    prog.forEach((ch, idx) => {
      pianoSynth.playChord([ch.bassMidi, ...ch.midis], 1.15, idx * 1.1, 0.025, 0.7);
    });
    if (!progDone) {
      setStepIdx(prog.length);
      setProgDone(true);
      onComplete(100);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <button
          type="button"
          onClick={handlePlayFullProgression}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#17110c]"
        >
          <Play className="h-3.5 w-3.5 fill-current" /> 连奏整组四和弦终止式
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {prog.map((ch, idx) => {
          const isLit = idx < stepIdx;
          const isCurr = idx === stepIdx;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => handlePlayChord(ch, idx)}
              className={`cursor-pointer rounded-lg border-2 p-3.5 text-left transition ${
                isLit
                  ? 'border-[#34a87a] bg-[#132920]'
                  : isCurr
                    ? 'border-[#d4a853] bg-[#2a1f15] shadow-lg'
                    : 'border-[#d4a853]/25 bg-[#19130e] hover:border-[#d4a853]/60'
              }`}
            >
              <div className="flex items-baseline justify-between">
                <span className="font-display text-lg font-black text-[#e4c686]">{ch.roman}</span>
                <span className="font-mono-num text-[10.5px] text-[#9e907f]">
                  {ch.midis.map((m) => midiToNoteName(m)).join('-')}
                </span>
              </div>
              <div className="mt-1 font-display text-xs font-bold text-[#f6efe2]">{ch.name}</div>
              <div className="mt-1 text-[11px] text-[#b5a795]">{ch.colorTip}</div>
            </button>
          );
        })}
      </div>

      {progDone && (
        <div className="flex items-center gap-2 rounded-md border border-[#34a87a]/55 bg-[#12261d] px-3.5 py-2 text-xs text-[#c3f2dc]">
          <CheckCircle2 className="h-4 w-4 text-[#5ce0a8]" />
          <span>★ 柱式和弦功能进行通关！你已经亲耳并亲手建立了主（T）→ 下属（S）→ 属（D）→ 主（T）的和声骨架直觉！</span>
        </div>
      )}
    </div>
  );
};
