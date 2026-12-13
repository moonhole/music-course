import React, { useState } from 'react';
import { CheckCircle2, RotateCcw, Trash2, Volume2 } from 'lucide-react';
import { StaffNotation } from './StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import { midiToNoteName } from '../engine/musicTheory';

export interface ThreeNoteGroupSpec {
  id: string;
  label: string;
  notes: [number, number, number];
  contourHint: string;
}

interface ThreeNoteMemoryBenchProps {
  title: string;
  subtitle: string;
  groups: ThreeNoteGroupSpec[];
  notePool: number[];
  onComplete: (accuracyPct: number) => void;
}

/**
 * Conservatory 3-Note Melodic Working Memory & Dictation Bench (G1 L16, L18, L24 & G2 L17, L23).
 * Plays a blind 3-note group -> student reconstructs all 3 pitches on the Urtext staff!
 */
export const ThreeNoteMemoryBench: React.FC<ThreeNoteMemoryBenchProps> = ({
  title,
  subtitle,
  groups,
  notePool,
  onComplete,
}) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [results, setResults] = useState<Array<{ id: string; exact: boolean; matchedCount: number }>>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const curr = groups[idx];
  const finished = results.length >= groups.length;

  const playCurrent = () => {
    if (!curr) return;
    pianoSynth.stopAll();
    curr.notes.forEach((m, i) => pianoSynth.playNote(m, 0.65, 0.05 + i * 0.58, 0.78, 'piano'));
  };

  const handlePickNote = (midi: number) => {
    if (finished || picked.length >= 3) return;
    pianoSynth.playNote(midi, 0.55, 0, 0.74, 'piano');
    setPicked((prev) => [...prev, midi]);
  };

  const handleSubmit = () => {
    if (!curr || picked.length < 3) return;
    const matchedCount = curr.notes.filter((m, i) => picked[i] === m).length;
    const exact = matchedCount === 3;
    const nextResults = [...results, { id: curr.id, exact, matchedCount }];
    setResults(nextResults);

    setFeedback({
      ok: exact,
      text: exact
        ? `✓ 第 ${idx + 1} 组 3 音全中！（${curr.notes.map((m) => midiToNoteName(m)).join(' → ')}）`
        : `第 ${idx + 1} 组命中 ${matchedCount}/3 音，标准答案：${curr.notes.map((m) => midiToNoteName(m)).join(' → ')}（${curr.contourHint}）`,
    });

    if (idx + 1 < groups.length) {
      window.setTimeout(() => {
        setIdx((i) => i + 1);
        setPicked([]);
      }, 650);
    } else {
      const totalHits = nextResults.reduce((s, r) => s + r.matchedCount, 0);
      const acc = Math.round((totalHits / (groups.length * 3)) * 100);
      onComplete(acc);
    }
  };

  const totalHits = results.reduce((s, r) => s + r.matchedCount, 0);
  const overallAcc = results.length > 0 ? Math.round((totalHits / (results.length * 3)) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4 shadow-[0_18px_46px_rgba(4,2,1,0.65)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-sm border border-[#d4a853]/35 bg-[#1e1610] px-2.5 py-1 font-mono-num text-xs text-[#e4c686]">
            第 {Math.min(results.length + (finished ? 0 : 1), groups.length)} / {groups.length} 组
          </span>
          {!finished && (
            <button
              type="button"
              onClick={playCurrent}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-3.5 py-1.5 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
            >
              <Volume2 className="h-3.5 w-3.5" /> 盲听第 {idx + 1} 组 3 音
            </button>
          )}
        </div>
      </div>

      {/* Reconstructed 3-Note Parchment Staff */}
      <StaffNotation
        notes={
          picked.length > 0
            ? picked.map((midi, i) => ({
                midi,
                beats: 1,
                measure: 1,
                label: `第${i + 1}音`,
                highlight: 'active',
              }))
            : [{ midi: curr?.notes[0] ?? 60, beats: 1, measure: 1, label: '首音参考' }]
        }
        timeSignature={[3, 4]}
        showSolfege={false}
        height={146}
        editionTitle={picked.length > 0 ? `已还原 ${picked.length} / 3 音` : '点击「盲听」听清轮廓后，点击下方音高按键逐音还原'}
      />

      {!finished ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {notePool.map((midi) => (
                <button
                  key={midi}
                  type="button"
                  disabled={picked.length >= 3}
                  onClick={() => handlePickNote(midi)}
                  className="cursor-pointer rounded-md border border-[#d4a853]/45 bg-[#1f1711] px-3 py-2 font-mono-num text-xs font-bold text-[#f6efe2] hover:border-[#d4a853] hover:bg-[#2c2117] disabled:opacity-40"
                >
                  {midiToNoteName(midi)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPicked([])}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/30 bg-[#15100c] px-2.5 py-2 text-xs text-[#a99b88]"
              >
                <Trash2 className="h-3.5 w-3.5" /> 清空
              </button>
              <button
                type="button"
                disabled={picked.length < 3}
                onClick={handleSubmit}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm bg-[#1c694b] px-4 py-2 text-xs font-bold text-[#f6efe2] hover:bg-[#237f5b] disabled:opacity-40"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> 提交本组
              </button>
            </div>
          </div>
          {feedback && (
            <div
              className={`rounded-md border px-3 py-2 text-xs ${
                feedback.ok
                  ? 'border-[#34a87a]/55 bg-[#12261d] text-[#c3f2dc]'
                  : 'border-[#d4a853]/45 bg-[#231a11] text-[#f2d89f]'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#34a87a]/50 bg-[#12261d] p-4 text-xs text-[#c3f2dc]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#5ce0a8]" />
            <span>
              3 音旋律工作记忆完成！总命中率 <strong>{overallAcc}%</strong>（{totalHits}/{groups.length * 3} 音准确还原）
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setIdx(0);
              setPicked([]);
              setResults([]);
              setFeedback(null);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#5ce0a8]/50 px-3 py-1 font-semibold text-[#d9f7e9]"
          >
            <RotateCcw className="h-3 w-3" /> 再测一轮
          </button>
        </div>
      )}
    </div>
  );
};
