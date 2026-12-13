import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Play,
  RefreshCw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { MiniKeyboard } from '../components/MiniKeyboard';
import { RoomAtmosphereBanner } from '../components/RoomAtmosphereBanner';
import { StaffNotation } from '../components/StaffNotation';
import {
  createInitialAdaptiveState,
  generateAdaptiveQuestion,
  getPoolForPreset,
  getTopConfusions,
  recordEarAnswer,
  type AdaptiveState,
  type DifficultyPreset,
  type EarCategory,
  type EarQuestion,
} from '../engine/adaptiveEngine';
import { pianoSynth } from '../engine/audioSynth';
import { midiToChinesePitchName } from '../engine/musicTheory';

interface AdaptiveEarLabProps {
  onTelemetryUpdate: (stats: { accuracyPct: number; totalAnswered: number; masteryAvg: number }) => void;
}

export const AdaptiveEarLab: React.FC<AdaptiveEarLabProps> = ({ onTelemetryUpdate }) => {
  const [category, setCategory] = useState<EarCategory>('chord');
  const [preset, setPreset] = useState<DifficultyPreset>('provincial');
  const [adaptiveState, setAdaptiveState] = useState<AdaptiveState>(() => createInitialAdaptiveState());
  const [question, setQuestion] = useState<EarQuestion>(() =>
    generateAdaptiveQuestion(createInitialAdaptiveState(), 'chord', 'provincial'),
  );
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [includeRefA4, setIncludeRefA4] = useState<boolean>(false);
  const [rippleKey, setRippleKey] = useState<number>(0);

  const playNotesByStyle = (
    notes: number[],
    style: EarQuestion['playStyle'],
    mode: 'default' | 'broken' = 'default',
  ) => {
    setRippleKey((k) => k + 1);
    pianoSynth.stopAll();
    const startDelay = includeRefA4 ? 0.95 : 0;
    if (includeRefA4) {
      pianoSynth.playStandardA4();
    }

    if (style === 'harmonic_and_melodic') {
      if (mode === 'broken') {
        notes.forEach((m, idx) => pianoSynth.playNote(m, 0.7, startDelay + idx * 0.45, 0.76));
      } else {
        pianoSynth.playChord(notes, 1.15, startDelay, 0, 0.72);
        notes.forEach((m, idx) => pianoSynth.playNote(m, 0.65, startDelay + 1.25 + idx * 0.42, 0.74));
      }
      return;
    }

    if (style === 'chord') {
      if (mode === 'broken') {
        pianoSynth.playChord(notes, 1.1, startDelay, 0.24, 0.72);
      } else {
        pianoSynth.playChord(notes, 1.35, startDelay, 0, 0.68);
      }
      return;
    }

    notes.forEach((m, idx) => {
      pianoSynth.playNote(m, 0.48, startDelay + idx * 0.34, 0.74);
    });
  };

  const handleCategoryOrPresetChange = (nextCat: EarCategory, nextPreset: DifficultyPreset) => {
    pianoSynth.stopAll();
    setCategory(nextCat);
    setPreset(nextPreset);
    setSelectedOptionId(null);
    setQuestion(generateAdaptiveQuestion(adaptiveState, nextCat, nextPreset));
  };

  const handleAnswer = (optionId: string) => {
    if (selectedOptionId !== null) return;
    setSelectedOptionId(optionId);
    const nextState = recordEarAnswer(adaptiveState, question.category, question.targetId, optionId);
    setAdaptiveState(nextState);

    const masteryVals = Object.values(nextState.mastery);
    const masteryAvg = Math.round(
      (masteryVals.reduce((a, b) => a + b, 0) / Math.max(1, masteryVals.length)) * 100,
    );
    const accuracyPct = Math.round((nextState.totalCorrect / Math.max(1, nextState.totalAnswered)) * 100);
    onTelemetryUpdate({
      accuracyPct,
      totalAnswered: nextState.totalAnswered,
      masteryAvg,
    });
  };

  const handleNextQuestion = () => {
    pianoSynth.stopAll();
    const nextQ = generateAdaptiveQuestion(adaptiveState, category, preset);
    setQuestion(nextQ);
    setSelectedOptionId(null);
    window.setTimeout(() => {
      playNotesByStyle(nextQ.notes, nextQ.playStyle, 'default');
    }, 80);
  };

  const isAnswered = selectedOptionId !== null;
  const isCorrect = selectedOptionId === question.targetId;
  const guessedOption = question.options.find((o) => o.id === selectedOptionId);
  const topConfusions = useMemo(() => getTopConfusions(adaptiveState, 5), [adaptiveState]);
  const poolItems = useMemo(() => getPoolForPreset(category, preset), [category, preset]);
  const accuracyPct =
    adaptiveState.totalAnswered > 0
      ? Math.round((adaptiveState.totalCorrect / adaptiveState.totalAnswered) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Real Chinese Rosewood Acoustic Chamber Atmosphere Header */}
      <RoomAtmosphereBanner
        imageSrc="/assets/layers/s4-scene-3840.webp"
        latinSubtitle="Atelier IV · Adaptive Ear Training & Confusion Ledger"
        title="盲听练耳厅与个人混淆手账"
        description="按需实时合成音程、三七和弦原转位与中西调式盲听考题。答错后即刻在宣纸谱面与钢琴键盘上显影真身，并开启 3 秒黄金 A/B 对比听辨。"
        rightSlot={
          <div className="flex items-center gap-3 rounded-sm border border-[#d4a853]/30 bg-[#120e0b]/85 px-4 py-2 text-xs">
            <div>
              <span className="text-[#9e907f]">本场正确率 </span>
              <span className="font-mono-num font-bold text-[#e4c686]">
                {adaptiveState.totalAnswered > 0 ? `${accuracyPct}%` : '--'}
              </span>
            </div>
            <span className="h-3.5 w-px bg-[#d4a853]/25" />
            <div>
              <span className="text-[#9e907f]">连对 </span>
              <span className="font-mono-num font-bold text-[#6fd0a7]">{adaptiveState.recentStreak}</span>
            </div>
          </div>
        }
      />

      {/* Category & Exam Difficulty Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d4a853]/20 bg-[#17120e] px-5 py-3.5">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'interval', label: '自然与变化音程' },
              { id: 'chord', label: '三和弦与七和弦转位' },
              { id: 'mode', label: '西洋大小调与民族五七声' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => handleCategoryOrPresetChange(c.id, preset)}
              className={`cursor-pointer rounded-sm px-3.5 py-2 text-xs font-semibold tracking-wider transition ${
                category === c.id
                  ? 'bg-[#d4a853] text-[#17110c]'
                  : 'border border-[#d4a853]/25 bg-[#120e0b] text-[#d6cab8] hover:border-[#d4a853]/60'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#9e907f]">考纲池：</span>
          {(
            [
              { id: 'G5', label: '小学五年级' },
              { id: 'provincial', label: '教育部省统考' },
              { id: 'ccomB', label: '央/上音附中 B 级' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleCategoryOrPresetChange(category, p.id)}
              className={`cursor-pointer rounded-sm border px-2.5 py-1.5 font-medium transition ${
                preset === p.id
                  ? 'border-[#d4a853] bg-[#2a1f16] text-[#f5eee2]'
                  : 'border-[#d4a853]/18 bg-[#120e0b] text-[#a99b88] hover:text-[#e5dac9]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Listening Chamber (Left) + Professor's Hearing Ledger (Right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#d4a853]/25 bg-[#17120e] p-5 lg:col-span-7 space-y-5">
          {/* Resonant Brass Listening Console */}
          <div className="relative overflow-hidden rounded-xl border border-[#d4a853]/22 bg-gradient-to-br from-[#211812] via-[#15100c] to-[#110d0a] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="font-mono-num rounded-sm border border-[#d4a853]/30 bg-[#120e0b] px-2.5 py-1 text-[#e4c686]">
                  起始基准音 {midiToChinesePitchName(question.rootMidi)}
                </span>
                {question.isTargetedDrill && (
                  <span className="rounded-sm border border-[#a6343f]/55 bg-[#3d171c]/70 px-2.5 py-1 font-semibold text-[#f3c2c7]">
                    AI 薄弱混淆加权复测
                  </span>
                )}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-[#b8aa97]">
                <input
                  type="checkbox"
                  checked={includeRefA4}
                  onChange={(e) => setIncludeRefA4(e.target.checked)}
                  className="accent-[#d4a853]"
                />
                播前先给标准音 a1
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => playNotesByStyle(question.notes, question.playStyle, 'default')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#d4a853] px-5 py-3 text-sm font-bold tracking-wider text-[#17110c] shadow-lg shadow-black/40 transition hover:bg-[#e5be70]"
              >
                <Play className="h-4 w-4 fill-current" />
                {category === 'chord'
                  ? '柱式弹奏盲听'
                  : category === 'interval'
                    ? '和声 + 旋律连续播放'
                    : '完整音阶上行播放'}
              </button>

              {category !== 'mode' && (
                <button
                  type="button"
                  onClick={() => playNotesByStyle(question.notes, question.playStyle, 'broken')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/40 bg-[#1a1410] px-4 py-3 text-xs font-semibold tracking-wider text-[#e5dac9] hover:border-[#d4a853]"
                >
                  <Volume2 className="h-4 w-4 text-[#d4a853]" />
                  分解精听
                </button>
              )}

              <button
                type="button"
                onClick={handleNextQuestion}
                className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/25 bg-[#120e0b] px-3.5 py-3 text-xs font-medium text-[#cfc2b0] hover:border-[#d4a853]/60 hover:text-[#f5eee2]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {isAnswered ? '下一题' : '换一题'}
              </button>
            </div>

            {/* Subtle acoustic resonance line indicator */}
            <div key={rippleKey} className="mt-4 flex items-center gap-2 text-[11px] text-[#9e907f]">
              <span className="h-px flex-1 bg-gradient-to-r from-[#d4a853]/45 via-[#d4a853]/15 to-transparent" />
              <span className="font-latin italic">Web Audio Multi-Harmonic Concert Grand</span>
            </div>
          </div>

          {/* Engraved Choice Plaques */}
          <div className="grid gap-3 sm:grid-cols-2">
            {question.options.map((opt) => {
              const isThisSelected = selectedOptionId === opt.id;
              const isThisTarget = question.targetId === opt.id;

              let style = 'border-[#d4a853]/22 bg-[#120e0b] hover:border-[#d4a853]/65 hover:bg-[#1e1712]';
              if (isAnswered) {
                if (isThisTarget) style = 'border-[#34a87a] bg-[#162d23]/80';
                else if (isThisSelected) style = 'border-[#c9414d] bg-[#361519]/80';
                else style = 'border-[#d4a853]/12 bg-[#120e0b]/45 opacity-55';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleAnswer(opt.id)}
                  className={`cursor-pointer rounded-lg border p-4 text-left transition ${style}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#f5eee2]">{opt.label}</span>
                    {isAnswered && isThisTarget && <CheckCircle2 className="h-4 w-4 text-[#49b88b]" />}
                    {isAnswered && isThisSelected && !isThisTarget && <XCircle className="h-4 w-4 text-[#e07a84]" />}
                  </div>
                  <div className="font-mono-num mt-1 text-xs text-[#a99b88]">{opt.subLabel}</div>
                </button>
              );
            })}
          </div>

          {/* Post-Answer Urtext Score Reveal + A/B Contrast + Grand Piano Keybed */}
          {isAnswered && (
            <div className="space-y-4 rounded-xl border border-[#c9b898] urtext-sheet p-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#d3c3a6] pb-3">
                <div className="flex items-start gap-2.5">
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1c694b]" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#a62632]" />
                  )}
                  <div>
                    <div className="font-display text-base font-bold text-[#1d1713]">
                      {isCorrect ? '听辨准确，掌握度已提升' : `混淆已记入手账：正解为「${question.targetLabel}」`}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#3c3024]">{question.explanation}</p>
                  </div>
                </div>
              </div>

              {/* A/B Instant Contrast Triggers */}
              {!isCorrect && guessedOption && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-xs font-bold text-[#8f2026]">3 秒对比记忆：</span>
                  <button
                    type="button"
                    onClick={() => playNotesByStyle(question.notes, question.playStyle, 'default')}
                    className="cursor-pointer rounded-sm bg-[#1c694b] px-3 py-1.5 text-xs font-semibold text-[#f8f3ea] hover:bg-[#237f5b]"
                  >
                    ▶ 听正解：{question.targetLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => playNotesByStyle(guessedOption.previewNotes, guessedOption.playStyle, 'default')}
                    className="cursor-pointer rounded-sm bg-[#9f2a2b] px-3 py-1.5 text-xs font-semibold text-[#f8f3ea] hover:bg-[#b5333f]"
                  >
                    ▶ 听误选：{guessedOption.label}
                  </button>
                </div>
              )}

              {/* Engraved Staff Reveal of the Exact Heard Notes */}
              <StaffNotation
                notes={question.notes.map((midi) => ({
                  midi,
                  beats: 1,
                  highlight: midi === question.rootMidi ? 'tonic' : 'normal',
                }))}
                keySignature={0}
                timeSignature={[4, 4]}
                showSolfege={true}
                height={158}
                onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.7)}
              />

              <MiniKeyboard
                startMidi={53}
                endMidi={77}
                highlightedMidis={question.notes}
                accentMidis={[question.rootMidi]}
              />
            </div>
          )}
        </div>

        {/* Right 5 cols: Professor's Hearing Marginalia Ledger (Archival Paper) */}
        <div className="urtext-sheet rounded-xl border border-[#c9b898] p-5 lg:col-span-5 space-y-5 shadow-[0_14px_34px_rgba(6,3,1,0.5)]">
          <div className="border-b-2 border-[#2c221a] pb-2.5">
            <div className="font-latin text-[11px] tracking-[0.22em] text-[#6d5943] uppercase">
              Auditory Confusion Ledger
            </div>
            <h3 className="font-display text-lg font-bold text-[#1d1713]">个人听觉混淆手账</h3>
          </div>

          {topConfusions.length === 0 ? (
            <p className="text-xs leading-relaxed text-[#5a4938]">
              尚未产生错题混淆记录。试着在左侧盲听作答（或故意选错一题），手账会立刻记录你的听觉易混对并自动提权复测。
            </p>
          ) : (
            <div className="space-y-2">
              {topConfusions.map((c, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between border-b border-dashed border-[#c9b898] pb-2 text-xs"
                >
                  <div className="text-[#2c221a]">
                    <span className="font-bold text-[#1c694b]">{c.actualLabel}</span>
                    <span className="mx-1.5 text-[#7a6854]">误判为</span>
                    <span className="font-bold text-[#a62632]">{c.guessedLabel}</span>
                  </div>
                  <span className="font-mono-num rounded-sm bg-[#a62632]/12 px-2 py-0.5 font-bold text-[#8f2026]">
                    {c.count} 次
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-[#cbbba0] pt-4 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <div className="font-display text-sm font-bold text-[#1d1713]">当前考纲池掌握度</div>
              <span className="text-[11px] text-[#6d5943]">低分项由 BKT 自动加权</span>
            </div>
            <div className="max-h-[360px] divide-y divide-[#dfd2ba] overflow-y-auto pr-1">
              {poolItems.map((it) => {
                const prob = Math.round((adaptiveState.mastery[`${category}:${it.id}`] ?? 0.42) * 100);
                return (
                  <div key={it.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <span className="font-medium text-[#2c221a]">{it.zhName}</span>
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#dfd2ba]">
                        <div
                          className={`h-full ${
                            prob >= 75 ? 'bg-[#1c694b]' : prob >= 45 ? 'bg-[#a66b14]' : 'bg-[#a62632]'
                          }`}
                          style={{ width: `${prob}%` }}
                        />
                      </div>
                      <span className="font-mono-num w-9 text-right font-bold text-[#3d3024]">{prob}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
