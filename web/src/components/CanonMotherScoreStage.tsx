import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  Cpu,
  Ear,
  Headphones,
  Layers,
  Link2,
  Mic2,
  Pause,
  Play,
  Sliders,
  Sparkles,
  UserRoundCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { StaffNotation, type StaffNoteItem } from './StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import {
  CANON_LAYER_INSTRUMENTS,
  CANON_PRESETS,
  CANON_STAR_DESCRIPTIONS,
  createInitialCanonMixState,
  decodeCanonMixFromUrlParams,
  deterministicCanonScoreProvider,
  encodeCanonMixToUrlParams,
  getActiveCanonChordIndex,
  resolveCanonPlan,
  type CanonActId,
  type CanonBassRouteId,
  type CanonKeyId,
  type CanonMixState,
  type CanonOffsetBeats,
  type CanonRhythmTimingMode,
} from '../engine/canonMotherScoreEngine';
import {
  LAYER_META,
  MIXER_LAYERS,
  type CardStarLevel,
  type MixerInstrumentId,
  type MixerLayerId,
  type MixPracticePhase,
} from '../engine/ensembleRulesEngine';
import {
  computeEffectiveLayerGain,
  stemMixer,
  type HotSwapReason,
  type MixerPlaybackSnapshot,
} from '../engine/stemMixerEngine';

interface CanonMotherScoreStageProps {
  onJumpToSight?: () => void;
  onJumpToTeacher?: () => void;
  onExperimentRun?: () => void;
}

type ScoreRoundView = 'auto' | 1 | 2;

function loadInitialCanonState(): CanonMixState {
  if (typeof window !== 'undefined') {
    const fromUrl = decodeCanonMixFromUrlParams(window.location.search);
    if (fromUrl) return fromUrl;
  }
  return createInitialCanonMixState('baroque_urtext');
}

export const CanonMotherScoreStage: React.FC<CanonMotherScoreStageProps> = ({
  onJumpToSight,
  onJumpToTeacher,
  onExperimentRun,
}) => {
  const [state, setState] = useState<CanonMixState>(() => loadInitialCanonState());
  const [volume, setVolume] = useState<number>(0.82);
  const [mixMuted, setMixMuted] = useState<boolean>(false);
  const [duckLayer, setDuckLayer] = useState<MixerLayerId | null>(null);
  const [scoreRoundView, setScoreRoundView] = useState<ScoreRoundView>('auto');
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string>(
    '点击「开始卡农合奏」或切换下方乐器与实验开关，观察五线谱与和声如何对齐',
  );

  const [playback, setPlayback] = useState<MixerPlaybackSnapshot>(() =>
    stemMixer.getPlaybackSnapshot(),
  );
  const pendingReasonRef = useRef<HotSwapReason>('card_change');
  const lastMusicalSigRef = useRef<string | null>(null);

  const plan = useMemo(
    () => resolveCanonPlan(state, deterministicCanonScoreProvider),
    [state],
  );

  const gainConfig = useMemo(
    () => ({
      masterVolume: volume,
      mixMuted,
      phase: state.phase,
      mutedLayers: state.mutedLayers,
      soloLayer: state.soloLayer,
      duckFocusLayer: duckLayer,
      duckDb: -12,
    }),
    [volume, mixMuted, state.phase, state.mutedLayers, state.soloLayer, duckLayer],
  );

  // Beat-quantized & anticipation-safe plan hot swap (fires ONLY when musical content changes)
  useEffect(() => {
    if (lastMusicalSigRef.current === plan.musicalSignature) return;
    const isInitialMount = lastMusicalSigRef.current === null;
    lastMusicalSigRef.current = plan.musicalSignature;
    const reason: HotSwapReason = isInitialMount ? 'work_change' : pendingReasonRef.current;
    pendingReasonRef.current = 'card_change';
    stemMixer.updatePlan(plan, reason);
    setPlayback(stemMixer.getPlaybackSnapshot());
  }, [plan]);

  // Smooth click-free layer gains (also refreshes snapshot so paused UI stays in sync)
  useEffect(() => {
    stemMixer.setGainConfig(gainConfig);
    setPlayback(stemMixer.getPlaybackSnapshot());
  }, [gainConfig]);

  useEffect(() => {
    return () => {
      stemMixer.pause();
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      setPlayback(stemMixer.getPlaybackSnapshot());
      if (stemMixer.isPlaying()) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    if (playback.playing) {
      rafId = window.requestAnimationFrame(tick);
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [playback.playing]);

  const togglePlay = () => {
    if (stemMixer.isPlaying()) {
      stemMixer.pause();
      setPlayback(stemMixer.getPlaybackSnapshot());
      setStatusNote('合奏已暂停 · 点击上方 8 和弦格或谱面任意音符可单独试听');
      return;
    }
    pianoSynth.stopAll();
    stemMixer.start(plan);
    setPlayback(stemMixer.getPlaybackSnapshot());
    setStatusNote(`正在循环播放：${plan.workTitle}`);
    onExperimentRun?.();
  };

  const applyPreset = (presetId: string) => {
    const next = createInitialCanonMixState(presetId);
    const nextPlan = resolveCanonPlan(next, deterministicCanonScoreProvider);
    // Mark signature handled so the plan effect won't trigger a redundant second restart
    lastMusicalSigRef.current = nextPlan.musicalSignature;
    pendingReasonRef.current = 'card_change';
    setState(next);
    setDuckLayer(null);
    pianoSynth.stopAll();
    stemMixer.start(nextPlan, 0);
    setPlayback(stemMixer.getPlaybackSnapshot());
    const preset = CANON_PRESETS.find((p) => p.id === presetId);
    setStatusNote(`已载入示范组合：${preset?.label ?? presetId}`);
    onExperimentRun?.();
  };

  const handleSetKey = (key: CanonKeyId) => {
    pendingReasonRef.current = 'mode_change';
    setState((prev) => ({ ...prev, key }));
    setStatusNote(
      key === 'C'
        ? '已切至 C 大调（零升降号，最适合入门识谱与视唱）'
        : '已切至 D 大调（2 升号，帕赫贝尔 1680 年原调）',
    );
    onExperimentRun?.();
  };

  const handleSetAct = (act: CanonActId) => {
    pendingReasonRef.current = 'variant_change';
    const nextBpm = act === 1 ? 80 : 104;
    setState((prev) => ({ ...prev, act, bpm: nextBpm }));
    stemMixer.setBpm(nextBpm);
    setStatusNote(
      act === 1 ? 'Act 1 慢板复调（80 BPM）' : 'Act 2 跃动变奏（104 BPM）',
    );
    onExperimentRun?.();
  };

  const handleSetTimingMode = (timingMode: CanonRhythmTimingMode) => {
    pendingReasonRef.current = 'variant_change';
    setState((prev) => ({ ...prev, timingMode }));
    setStatusNote(
      timingMode === 'anticipation'
        ? '已开启「提前半拍预入」：偶数和弦与第 5 小节主和弦提前半拍切入并跨拍延音'
        : '已切回「巴洛克正拍换和弦」：每个和弦稳稳落在正拍',
    );
    onExperimentRun?.();
  };

  const handleSetBassRoute = (bassRoute: CanonBassRouteId) => {
    pendingReasonRef.current = 'variant_change';
    setState((prev) => ({ ...prev, bassRoute }));
    const label =
      bassRoute === 'passing_convergence'
        ? '第 4/8 小节低音走句分岔，下轮第 1 拍重新会合主音 I'
        : bassRoute === 'pentatonic_drone'
          ? '中国五声空五度低音托底'
          : '帕赫贝尔原典通奏低音';
    setStatusNote(`低音路径已切至：${label}`);
    onExperimentRun?.();
  };

  const handleSetCanonOffset = (canonOffsetBeats: CanonOffsetBeats) => {
    pendingReasonRef.current = 'card_change';
    setState((prev) => ({
      ...prev,
      canonOffsetBeats,
      layers: {
        ...prev.layers,
        harmony: { ...prev.layers.harmony, enabled: true },
      },
    }));
    const note =
      canonOffsetBeats === 16
        ? '严格卡农追逐（+16 拍 / 晚 1 轮进入）：两声部严丝合缝立体对话！'
        : canonOffsetBeats === 2
          ? '错位对照（+2 拍）：音符不变只晚两拍，听一听强拍纵向音程为何立刻打架！'
          : '0 拍同步对齐：和声轨与主旋律共享正拍骨架';
    setStatusNote(note);
    onExperimentRun?.();
  };

  const handleSetLayerInstrument = (layer: MixerLayerId, instrument: MixerInstrumentId) => {
    pendingReasonRef.current = 'card_change';
    const choice = CANON_LAYER_INSTRUMENTS[layer].find((c) => c.id === instrument);
    setState((prev) => ({
      ...prev,
      mutedLayers: prev.mutedLayers.filter((l) => l !== layer),
      layers: {
        ...prev.layers,
        [layer]: {
          ...prev.layers[layer],
          enabled: true,
          instrument,
          styleTag: choice?.defaultStyle ?? prev.layers[layer].styleTag,
        },
      },
    }));
    setStatusNote(`${LAYER_META[layer].zhName}已切换为「${choice?.name ?? instrument}」（下一拍无缝切入）`);
    onExperimentRun?.();
  };

  const handleSetLayerStars = (layer: MixerLayerId, stars: CardStarLevel) => {
    pendingReasonRef.current = 'star_change';
    setState((prev) => ({
      ...prev,
      mutedLayers: prev.mutedLayers.filter((l) => l !== layer),
      layers: {
        ...prev.layers,
        [layer]: { ...prev.layers[layer], enabled: true, stars },
      },
    }));
    setStatusNote(`${LAYER_META[layer].zhName}织体升级为 ${stars}★：${CANON_STAR_DESCRIPTIONS[layer][stars]}`);
    onExperimentRun?.();
  };

  const handleToggleLayerEnabled = (layer: MixerLayerId) => {
    const currentlyMuted = state.mutedLayers.includes(layer);
    const currentlyEnabled = state.layers[layer].enabled;
    // If enabled in state but muted via URL (?mute=...), clicking switch unmutes cleanly
    if (currentlyEnabled && currentlyMuted) {
      setState((prev) => ({
        ...prev,
        mutedLayers: prev.mutedLayers.filter((l) => l !== layer),
      }));
      return;
    }
    const nextEnabled = !currentlyEnabled;
    pendingReasonRef.current = 'card_change';
    setState((prev) => ({
      ...prev,
      mutedLayers: nextEnabled
        ? prev.mutedLayers.filter((l) => l !== layer)
        : prev.mutedLayers,
      soloLayer: !nextEnabled && prev.soloLayer === layer ? null : prev.soloLayer,
      layers: {
        ...prev.layers,
        [layer]: { ...prev.layers[layer], enabled: nextEnabled },
      },
    }));
    if (!nextEnabled && duckLayer === layer) {
      setDuckLayer(null);
    }
  };

  const handleSetPhase = (phase: MixPracticePhase) => {
    setState((prev) => ({ ...prev, phase }));
    setStatusNote(
      phase === 'minus_one'
        ? '已进入「留白我来演 (Minus-One)」：主旋律自动静音，跟着卡农伴奏视唱或演奏吧！'
        : '已切回「全乐团合奏」',
    );
  };

  const handleShareCanon = async () => {
    const qs = encodeCanonMixToUrlParams(state);
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}?${qs}`
        : `?${qs}`;
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState(null, '', `?${qs}`);
    }
    try {
      await navigator.clipboard?.writeText(shareUrl);
    } catch {
      // clipboard unavailable
    }
    setShareCopied(true);
    setStatusNote('卡农母谱编配链接已更新至地址栏并复制，发给家长或老师点开即复听！');
    window.setTimeout(() => setShareCopied(false), 2600);
  };

  // Active chord index (0..7) within the 4-bar Canon round (honoring anticipation shifts!)
  const activeChordIdxInRound = useMemo(() => {
    if (!playback.playing) return null;
    return getActiveCanonChordIndex(plan.mother, playback.currentBeat);
  }, [playback.playing, playback.currentBeat, plan.mother]);

  // Which 4-bar round to render in the clean Urtext staff dock
  const activeRound: 1 | 2 =
    scoreRoundView === 'auto' ? (playback.currentBeat >= 16 ? 2 : 1) : scoreRoundView;
  const roundStartBeat = activeRound === 1 ? 0 : 16;
  const roundEndBeat = activeRound === 1 ? 16 : 32;

  const visibleMelodyNotes = useMemo(
    () =>
      plan.melodyScoreNotes.filter((n) =>
        n.displayRound !== undefined
          ? n.displayRound === activeRound
          : n.startBeat >= roundStartBeat - 0.01 && n.startBeat < roundEndBeat - 0.01,
      ),
    [plan.melodyScoreNotes, activeRound, roundStartBeat, roundEndBeat],
  );

  const visibleBassNotes = useMemo(
    () =>
      plan.bassScoreNotes.filter((n) =>
        n.displayRound !== undefined
          ? n.displayRound === activeRound
          : n.startBeat >= roundStartBeat - 0.01 && n.startBeat < roundEndBeat - 0.01,
      ),
    [plan.bassScoreNotes, activeRound, roundStartBeat, roundEndBeat],
  );

  const activeMelodyIdx = useMemo(() => {
    if (!playback.playing) return null;
    const b = playback.currentBeat;
    const idx = visibleMelodyNotes.findIndex(
      (n) => b >= n.startBeat && b < n.startBeat + n.durationBeats,
    );
    return idx >= 0 ? idx : null;
  }, [playback.playing, playback.currentBeat, visibleMelodyNotes]);

  const activeBassIdx = useMemo(() => {
    if (!playback.playing) return null;
    const b = playback.currentBeat;
    const idx = visibleBassNotes.findIndex(
      (n) => b >= n.startBeat && b < n.startBeat + n.durationBeats,
    );
    return idx >= 0 ? idx : null;
  }, [playback.playing, playback.currentBeat, visibleBassNotes]);

  const melodyStaffItems: StaffNoteItem[] = useMemo(
    () =>
      visibleMelodyNotes.map((n) => ({
        midi: n.midi,
        beats: n.durationBeats,
        measure: n.measure,
        label: n.label,
        highlight: n.highlight === 'warning' ? undefined : n.highlight,
      })),
    [visibleMelodyNotes],
  );

  const bassStaffItems: StaffNoteItem[] = useMemo(
    () =>
      visibleBassNotes.map((n) => ({
        midi: n.midi,
        beats: n.durationBeats,
        measure: n.measure,
        label: n.label,
        highlight: n.highlight === 'warning' ? undefined : n.highlight,
      })),
    [visibleBassNotes],
  );

  const melodyAudible =
    state.layers.melody.enabled && computeEffectiveLayerGain('melody', gainConfig) > 0.001;
  const bassAudible =
    state.layers.bass.enabled && computeEffectiveLayerGain('bass', gainConfig) > 0.001;
  const round1Chords = plan.mother.harmonyEvents.filter((h) => h.round === 1);
  const anticipationMs = Math.round((30 / plan.bpm) * 1000);

  return (
    <div className="space-y-5 pb-24">
      {/* 1. CANON MOTHER SCORE HEADER & 8-CHORD CONVERGENCE RIBBON */}
      <section className="rounded-xl border border-[#d4a853]/32 bg-[#16110d] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold text-[#f6efe2] sm:text-lg">
                卡农母谱 · 8 和弦共同会合骨架（{state.key} 大调）
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#34a87a]/45 bg-[#12261d] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#8ce8c0]">
                <Cpu className="h-3 w-3" /> V1 确定性乐谱 + 真声乐器 · 预留 AI 变奏接口
              </span>
            </div>
            <p className="text-xs text-[#b5a795]">
              所有声部围绕同一套 8 和弦骨架对齐；先用简单清晰的乐谱与乐器摸透多声部结构，点击任意和弦格即可试听。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Key Switch: C Starter vs D Urtext */}
            <div className="inline-flex rounded-md border border-[#d4a853]/28 bg-[#110d0a] p-0.5 text-xs">
              {(['C', 'D'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleSetKey(k)}
                  className={`cursor-pointer rounded-sm px-2.5 py-1 font-bold transition ${
                    state.key === k
                      ? 'bg-[#d4a853] text-[#17110c]'
                      : 'text-[#bfb2a0] hover:text-[#fff]'
                  }`}
                >
                  {k} 大调{k === 'C' ? ' (入门)' : ' (原调)'}
                </button>
              ))}
            </div>

            {/* Act 1 / Act 2 Switch */}
            <div className="inline-flex rounded-md border border-[#d4a853]/28 bg-[#110d0a] p-0.5 text-xs">
              {([1, 2] as const).map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => handleSetAct(act)}
                  className={`cursor-pointer rounded-sm px-2.5 py-1 font-bold transition ${
                    state.act === act
                      ? 'bg-[#2c2117] text-[#f6e3be] ring-1 ring-[#d4a853]/60'
                      : 'text-[#bfb2a0] hover:text-[#fff]'
                  }`}
                >
                  Act {act} · {act === 1 ? '慢板' : '跃动'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={togglePlay}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-4 py-1.5 text-xs font-bold shadow transition ${
                playback.playing
                  ? 'bg-[#8f2026] text-[#fff8ee] hover:bg-[#a62632]'
                  : 'bg-[#d4a853] text-[#17110c] hover:bg-[#e6c072]'
              }`}
            >
              {playback.playing ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" /> 暂停
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" /> 开始卡农合奏
                </>
              )}
            </button>
          </div>
        </div>

        {/* 8-Chord Mother Score Grid (Interactive clickable chords with live beat cursor) */}
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {round1Chords.map((ch, idx) => {
            const isActive = activeChordIdxInRound === idx;
            const summary = plan.downbeatIntervalSummary[idx];
            const isAnticipated = state.timingMode === 'anticipation' && idx % 2 === 1;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => pianoSynth.playChord([ch.rootMidi, ...ch.chordMidis], 1.1, 0, 0.02, 0.65)}
                className={`flex cursor-pointer flex-col items-center justify-between rounded-lg border px-2 py-2.5 text-center transition ${
                  isActive
                    ? 'border-[#d4a853] bg-[#d4a853]/22 text-[#fff9ee] shadow-[0_0_14px_rgba(212,168,83,0.28)]'
                    : 'border-[#d4a853]/22 bg-[#120e0b] text-[#d6cab8] hover:border-[#d4a853]/60'
                }`}
              >
                <div className="flex w-full items-center justify-between text-[10px] text-[#9e907f]">
                  <span>{ch.roman}</span>
                  {isAnticipated ? (
                    <span className="font-bold text-[#7fe0b8]" title="提前半拍预入">
                      ←½
                    </span>
                  ) : (
                    <span>{ch.functionTag}</span>
                  )}
                </div>
                <div className="my-1 font-latin text-base font-black text-[#f6efe2]">
                  {ch.chordSymbol}
                </div>
                <div className="font-mono-num text-[10px] text-[#b5a795]">
                  协和 {summary?.consonance ?? 90}
                </div>
              </button>
            );
          })}
        </div>

        {/* 4 Quick Presets */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs text-[#9e907f]">一键示范：</span>
          {CANON_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              title={preset.subtitle}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d4a853]/30 bg-[#1c1510] px-2.5 py-1.5 text-xs font-semibold text-[#e5dac9] transition hover:border-[#d4a853] hover:bg-[#2a2016] hover:text-[#fff]"
            >
              <span className="rounded-xs bg-[#2c2117] px-1 py-0.5 text-[9.5px] font-bold text-[#e4c686]">
                {preset.badge}
              </span>
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {/* 2. MAIN 12-COLUMN CONSOLE: LEFT 7 (4 TRACKS + SCORE) | RIGHT 5 (3 RESEARCH LABS + GRAMMAR) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT 7 COLUMNS: 4 Simple Instrument Tracks + Synchronized Score */}
        <div className="space-y-5 lg:col-span-7">
          {/* 4-Track Simple Instrument & Star Console */}
          <section className="rounded-xl border border-[#d4a853]/28 bg-[#16110d] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#d4a853]" />
                <h3 className="font-display text-base font-bold text-[#f6efe2]">
                  四声部乐器配置（点选乐器 · 切换 1★/2★/3★ 织体）
                </h3>
              </div>
              <span className="text-xs text-[#9e907f]">Mute / Solo / 听觉放大镜</span>
            </div>

            <div className="space-y-3">
              {MIXER_LAYERS.map((layer) => {
                const meta = LAYER_META[layer];
                const cfg = state.layers[layer];
                const meter = playback.meters[layer];
                const isSolo = state.soloLayer === layer;
                const isDuck = duckLayer === layer;
                const isMinusOneSilenced = state.phase === 'minus_one' && layer === 'melody';
                const isUrlMuted = state.mutedLayers.includes(layer);
                const switchChecked = cfg.enabled && !isUrlMuted && !isMinusOneSilenced;
                const choices = CANON_LAYER_INSTRUMENTS[layer];

                return (
                  <div
                    key={layer}
                    className={`rounded-lg border p-3.5 transition ${
                      !cfg.enabled
                        ? 'border-[#d4a853]/12 bg-[#120e0b]/60 opacity-65'
                        : isSolo || isDuck
                          ? 'border-[#d4a853]/75 bg-[#231a12]'
                          : 'border-[#d4a853]/25 bg-[#120e0b]'
                    }`}
                  >
                    {/* Top row: Layer title + Enable switch + RMS meter + Solo/Duck */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: meta.colorHex }}
                        />
                        <span className="font-display text-sm font-bold text-[#f6efe2]">
                          {meta.zhName}
                        </span>
                        {layer === 'harmony' && state.canonOffsetBeats === 16 && cfg.enabled && (
                          <span className="rounded-xs bg-[#143326] px-1.5 py-0.5 text-[10px] font-bold text-[#7fe0b8]">
                            +16 拍严格卡农追逐
                          </span>
                        )}
                        {layer === 'harmony' && state.canonOffsetBeats === 2 && cfg.enabled && (
                          <span className="rounded-xs bg-[#3d171c] px-1.5 py-0.5 text-[10px] font-bold text-[#f3c2c7]">
                            +2 拍错位对照
                          </span>
                        )}
                        {isMinusOneSilenced && (
                          <span className="rounded-xs bg-[#143326] px-1.5 py-0.5 text-[10px] font-bold text-[#7fe0b8]">
                            留白由你唱/弹
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Real-time RMS bars */}
                        <div className="flex h-5 w-11 items-end justify-end gap-0.5" aria-hidden="true">
                          {[0.45, 0.75, 1.0, 0.8, 0.5].map((m, i) => (
                            <span
                              key={i}
                              className="w-1.5 rounded-full transition-all duration-75"
                              style={{
                                height: `${
                                  cfg.enabled && !meter.muted
                                    ? Math.max(15, Math.min(100, Math.round(meter.rms * m * 115)))
                                    : 12
                                }%`,
                                backgroundColor:
                                  !cfg.enabled || meter.muted
                                    ? '#3b3127'
                                    : meter.ducked
                                      ? '#6f6355'
                                      : meta.colorHex,
                              }}
                            />
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={!cfg.enabled}
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              soloLayer: prev.soloLayer === layer ? null : layer,
                            }))
                          }
                          title={`独奏 ${meta.zhName}`}
                          className={`cursor-pointer rounded-sm border px-1.5 py-0.5 text-[10px] font-bold disabled:opacity-30 ${
                            isSolo
                              ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                              : 'border-[#d4a853]/25 bg-[#1a140f] text-[#b8aa97] hover:border-[#d4a853]'
                          }`}
                        >
                          S
                        </button>

                        <button
                          type="button"
                          disabled={!cfg.enabled}
                          onClick={() => setDuckLayer((prev) => (prev === layer ? null : layer))}
                          title="听觉放大镜：其他声部压低 -12dB"
                          className={`cursor-pointer rounded-sm border p-1 disabled:opacity-30 ${
                            isDuck
                              ? 'border-[#5ce0a8] bg-[#143326] text-[#a9ebd0]'
                              : 'border-[#d4a853]/25 bg-[#1a140f] text-[#b8aa97] hover:border-[#5ce0a8]'
                          }`}
                        >
                          <Ear className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={switchChecked}
                          aria-label={`启用或关闭 ${meta.zhName}`}
                          disabled={isMinusOneSilenced}
                          onClick={() => handleToggleLayerEnabled(layer)}
                          className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-45 ${
                            switchChecked ? 'bg-[#d4a853]' : 'bg-[#362c24]'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#140f0b] transition ${
                              switchChecked ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Instrument selector pills + 1★/2★/3★ selector */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {choices.map((ch) => {
                          const picked = cfg.enabled && cfg.instrument === ch.id;
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => handleSetLayerInstrument(layer, ch.id)}
                              className={`cursor-pointer rounded-sm border px-2 py-1 text-[11px] font-semibold transition ${
                                picked
                                  ? 'border-[#d4a853] bg-[#d4a853]/22 text-[#fff8ee]'
                                  : 'border-[#d4a853]/20 bg-[#1a140f] text-[#b5a795] hover:border-[#d4a853]/55 hover:text-[#f6efe2]'
                              }`}
                            >
                              {ch.shortName}
                            </button>
                          );
                        })}
                      </div>

                      <div className="inline-flex rounded-sm border border-[#d4a853]/25 bg-[#17120e] p-0.5">
                        {([1, 2, 3] as const).map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => handleSetLayerStars(layer, star)}
                            className={`cursor-pointer rounded-xs px-2 py-0.5 font-mono-num text-[11px] font-bold transition ${
                              cfg.enabled && cfg.stars === star
                                ? 'bg-[#d4a853] text-[#17110c]'
                                : 'text-[#a99b88] hover:text-[#fff]'
                            }`}
                          >
                            {star}★
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-1.5 text-[11px] text-[#9e907f]">
                      当前织体：{CANON_STAR_DESCRIPTIONS[layer][cfg.stars]}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Synchronized Urtext Score Dock (Round 1 / Round 2 auto-follow, clean 4 bars per view!) */}
          <section className="rounded-xl border border-[#d4a853]/28 bg-[#16110d] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpenCheck className="h-4 w-4 text-[#d4a853]" />
                <h3 className="font-display text-sm font-bold text-[#f6efe2]">
                  卡农实时同步乐谱（当前显示第 {activeRound} 轮 · 第 {activeRound === 1 ? '1–4' : '5–8'} 小节）
                </h3>
              </div>
              <div className="inline-flex rounded-sm border border-[#d4a853]/28 bg-[#110d0a] p-0.5 text-[11px]">
                {(['auto', 1, 2] as const).map((rv) => (
                  <button
                    key={String(rv)}
                    type="button"
                    onClick={() => setScoreRoundView(rv)}
                    className={`cursor-pointer rounded-xs px-2 py-0.5 font-semibold transition ${
                      scoreRoundView === rv
                        ? 'bg-[#d4a853] text-[#17110c]'
                        : 'text-[#bfb2a0] hover:text-[#fff]'
                    }`}
                  >
                    {rv === 'auto' ? '自动跟随' : `第 ${rv} 轮`}
                  </button>
                ))}
              </div>
            </div>

            <div className={`transition-opacity duration-200 ${melodyAudible ? 'opacity-100' : 'opacity-45'}`}>
              <StaffNotation
                notes={melodyStaffItems}
                clef="treble"
                keySignature={plan.keySignature}
                timeSignature={plan.timeSignature}
                activeIndex={melodyAudible ? activeMelodyIdx : null}
                showSolfege={false}
                height={148}
                editionTitle={`高音主旋律 · ${
                  CANON_LAYER_INSTRUMENTS.melody.find((c) => c.id === state.layers.melody.instrument)?.name ?? ''
                } (${state.layers.melody.stars}★)${state.phase === 'minus_one' ? ' [留白由你演/唱]' : ''}`}
                tempoText={`${state.key} 大调 · 4/4 · ♩ = ${plan.bpm}`}
                onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.72)}
              />
            </div>

            {bassStaffItems.length > 0 && (
              <div className={`transition-opacity duration-200 ${bassAudible ? 'opacity-100' : 'opacity-45'}`}>
                <StaffNotation
                  notes={bassStaffItems}
                  clef="bass"
                  keySignature={plan.keySignature}
                  timeSignature={plan.timeSignature}
                  activeIndex={bassAudible ? activeBassIdx : null}
                  showSolfege={false}
                  height={138}
                  editionTitle={`通奏低音骨架 · ${
                    state.bassRoute === 'passing_convergence'
                      ? '末小节分岔走句 → 第 1 拍会合 I'
                      : state.bassRoute === 'pentatonic_drone'
                        ? '五声空五度低音'
                        : '帕赫贝尔原典根音进行'
                  }`}
                  onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.72)}
                />
              </div>
            )}
          </section>
        </div>

        {/* RIGHT 5 COLUMNS: 3 Research Experiments + Grammar Diagnostics + Actions */}
        <div className="space-y-5 lg:col-span-5">
          {/* 3 Empirical Alignment Experiments (from docs/10-tft-s19-music-mixer.md) */}
          <section className="rounded-xl border border-[#d4a853]/30 bg-[#16110d] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#d4a853]" />
                <h3 className="font-display text-base font-bold text-[#f6efe2]">
                  母谱对齐三实验（边听边切换）
                </h3>
              </div>
              <div className="rounded-sm border border-[#d4a853]/35 bg-[#120e0b] px-2 py-0.5 font-mono-num text-xs font-bold text-[#e4c686]">
                协和度 {plan.consonanceAvg}
              </div>
            </div>

            {/* Experiment 1: Convergence & Bass Divergence */}
            <div className="space-y-1.5 rounded-lg border border-[#d4a853]/20 bg-[#120e0b] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-[#f6efe2]">① 低音分岔 → 共同会合点</span>
                <span className="text-[10.5px] text-[#a99b88]">第 4/8 小节分岔 · 下轮落 I</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'baroque', label: '原典根音' },
                    { id: 'passing_convergence', label: '经过走句分岔' },
                    { id: 'pentatonic_drone', label: '五声空五度' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSetBassRoute(item.id)}
                    className={`cursor-pointer rounded-sm border px-2 py-1.5 text-[11px] font-bold transition ${
                      state.bassRoute === item.id
                        ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                        : 'border-[#d4a853]/22 bg-[#1a140f] text-[#cfc2b0] hover:border-[#d4a853]/60'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Experiment 2: Anticipation vs On-Beat */}
            <div className="space-y-1.5 rounded-lg border border-[#d4a853]/20 bg-[#120e0b] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-[#f6efe2]">② 提前半拍预入 vs 正拍换和弦</span>
                <span className="font-mono-num text-[10.5px] text-[#7fe0b8]">
                  差 ½ 拍 ≈ {anticipationMs}ms
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSetTimingMode('on_beat')}
                  className={`cursor-pointer rounded-sm border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    state.timingMode === 'on_beat'
                      ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                      : 'border-[#d4a853]/22 bg-[#1a140f] text-[#cfc2b0] hover:border-[#d4a853]/60'
                  }`}
                >
                  巴洛克正拍进入
                </button>
                <button
                  type="button"
                  onClick={() => handleSetTimingMode('anticipation')}
                  className={`cursor-pointer rounded-sm border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    state.timingMode === 'anticipation'
                      ? 'border-[#34a87a] bg-[#163a2b] text-[#aef0d4]'
                      : 'border-[#d4a853]/22 bg-[#1a140f] text-[#cfc2b0] hover:border-[#34a87a]/60'
                  }`}
                >
                  提前半拍预入（跨拍延音）
                </button>
              </div>
            </div>

            {/* Experiment 3: Strict Canon (+16 beats) vs Misaligned (+2 beats) */}
            <div className="space-y-1.5 rounded-lg border border-[#d4a853]/20 bg-[#120e0b] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-[#f6efe2]">③ 严格卡农移位 vs 晚两拍错位</span>
                <span className="text-[10.5px] text-[#a99b88]">只改第二轨相位</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { val: 0 as const, label: '0 拍齐奏' },
                    { val: 2 as const, label: '+2 拍错位' },
                    { val: 16 as const, label: '+16 拍真卡农' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => handleSetCanonOffset(opt.val)}
                    className={`cursor-pointer rounded-sm border px-2 py-1.5 text-[11px] font-bold transition ${
                      state.canonOffsetBeats === opt.val
                        ? opt.val === 2
                          ? 'border-[#b84a54] bg-[#8f2026] text-[#fff8ee]'
                          : 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                        : 'border-[#d4a853]/22 bg-[#1a140f] text-[#cfc2b0] hover:border-[#d4a853]/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Practice Mode Switch (Full Band vs Minus-One) */}
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#d4a853]/22 bg-[#110d0a] p-1">
              <button
                type="button"
                onClick={() => handleSetPhase('full')}
                className={`cursor-pointer rounded-md px-3 py-2 text-xs font-bold transition ${
                  state.phase === 'full'
                    ? 'bg-[#2a2016] text-[#f6e3be] ring-1 ring-[#d4a853]/50'
                    : 'text-[#a99b88] hover:text-[#f6efe2]'
                }`}
              >
                全乐团合奏
              </button>
              <button
                type="button"
                onClick={() => handleSetPhase('minus_one')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold transition ${
                  state.phase === 'minus_one'
                    ? 'bg-[#173b2d] text-[#aef0d4] ring-1 ring-[#34a87a]/65'
                    : 'text-[#a99b88] hover:text-[#f6efe2]'
                }`}
              >
                <Mic2 className="h-3.5 w-3.5" /> 留白我来唱/弹
              </button>
            </div>
          </section>

          {/* Active Grammar Insights + Handoff Actions */}
          <section className="rounded-xl border border-[#d4a853]/28 bg-[#16110d] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#d4a853]" />
                <h3 className="font-display text-sm font-bold text-[#f6efe2]">当前结构与声学说明</h3>
              </div>
              <span className="font-mono-num text-xs text-[#e4c686]">{plan.traits.length} 项激活</span>
            </div>

            <div className="space-y-2">
              {plan.traits.map((t) => {
                const isErr = t.severity === 'error';
                return (
                  <div
                    key={t.id}
                    className={`rounded-lg border px-3 py-2.5 text-xs ${
                      isErr
                        ? 'border-[#b84a54]/65 bg-[#2d1417]/85 text-[#f8d0d4]'
                        : 'border-[#d4a853]/30 bg-[#1d1610] text-[#efe5d5]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-display font-bold">
                      {isErr ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#e87985]" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-[#d4a853]" />
                      )}
                      {t.label}
                    </div>
                    <p className="mt-1 leading-relaxed opacity-85">{t.detail}</p>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5 border-t border-[#d4a853]/18 pt-3">
              <div className="flex items-center gap-2 text-xs text-[#cfc2b0]" role="status">
                <Headphones className="h-3.5 w-3.5 shrink-0 text-[#d4a853]" />
                <span>{statusNote}</span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {onJumpToSight && (
                  <button
                    type="button"
                    onClick={() => {
                      stemMixer.pause();
                      onJumpToSight();
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#34a87a]/55 bg-[#142d22] px-3 py-2 text-xs font-bold text-[#aef0d4] hover:bg-[#1b3d2e]"
                  >
                    <Mic2 className="h-3.5 w-3.5" /> 去视唱台开麦
                  </button>
                )}
                {onJumpToTeacher && (
                  <button
                    type="button"
                    onClick={() => {
                      stemMixer.pause();
                      onJumpToTeacher();
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#d4a853]/35 bg-[#1e1711] px-3 py-2 text-xs font-bold text-[#f2d699] hover:border-[#d4a853]"
                  >
                    <UserRoundCheck className="h-3.5 w-3.5" /> 去数字老师跟奏
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleShareCanon}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-sm bg-[#d4a853] px-3 py-2 text-xs font-bold text-[#17110c] transition hover:bg-[#e6c072]"
              >
                {shareCopied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                {shareCopied ? '卡农编配链接已复制 ✓' : '分享当前卡农编配链接'}
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* STICKY BOTTOM MIX PLAYER BAR */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#d4a853]/35 bg-[#140f0b]/96 backdrop-blur-md shadow-[0_-10px_32px_rgba(0,0,0,0.6)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playback.playing ? '暂停卡农合奏' : '播放卡农合奏'}
              className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full shadow transition ${
                playback.playing
                  ? 'bg-[#8f2026] text-[#fff8ee] hover:bg-[#a62632]'
                  : 'bg-[#d4a853] text-[#17110c] hover:bg-[#e6c072]'
              }`}
            >
              {playback.playing ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </button>

            <div className="min-w-0 max-w-[220px]">
              <div className="truncate font-display text-xs font-bold text-[#f6efe2]">
                卡农母谱 · {state.key} 大调 (Act {state.act})
              </div>
              <div className="truncate text-[11px] text-[#b5a795]">
                第 {playback.currentBar}/8 小节 ·{' '}
                {state.timingMode === 'anticipation' ? '提前半拍' : '正拍'} · ♩={state.bpm}
              </div>
            </div>
          </div>

          <div className="flex min-w-[160px] flex-1 items-center gap-2">
            <span className="font-mono-num text-[11px] text-[#d4a853]">
              {(playback.currentBeat + 1).toFixed(1)}
            </span>
            <input
              type="range"
              aria-label="卡农循环拍位进度"
              min={0}
              max={31.75}
              step={0.25}
              value={playback.currentBeat}
              onChange={(e) => {
                stemMixer.seekToBeat(Number(e.target.value));
                setPlayback(stemMixer.getPlaybackSnapshot());
              }}
              className="h-1.5 flex-1 cursor-pointer accent-[#d4a853]"
            />
            <span className="font-mono-num text-[11px] text-[#9e907f]">32 拍</span>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <span className="text-[11px] text-[#a99b88]">速度</span>
            <input
              type="range"
              aria-label="卡农速度 BPM"
              min={60}
              max={136}
              step={2}
              value={state.bpm}
              onChange={(e) => {
                const nextBpm = Number(e.target.value);
                setState((prev) => ({ ...prev, bpm: nextBpm }));
                stemMixer.setBpm(nextBpm);
              }}
              className="h-1.5 w-20 cursor-pointer accent-[#d4a853]"
            />
            <span className="w-10 font-mono-num text-[11px] font-bold text-[#e4c686]">
              {state.bpm}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMixMuted((m) => !m)}
              aria-label={mixMuted ? '取消静音' : '静音合奏'}
              className="cursor-pointer rounded-sm p-1.5 text-[#d6cab8] hover:bg-[#221912] hover:text-[#fff]"
            >
              {mixMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4 text-[#e07a84]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#d4a853]" />
              )}
            </button>
            <input
              type="range"
              aria-label="合奏总音量"
              min={0}
              max={100}
              step={1}
              value={mixMuted ? 0 : Math.round(volume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                setMixMuted(v === 0);
                setVolume(v);
              }}
              className="h-1.5 w-20 cursor-pointer accent-[#d4a853]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
