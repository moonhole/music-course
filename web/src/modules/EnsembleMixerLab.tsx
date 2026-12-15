import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Ear,
  Headphones,
  Layers,
  Link2,
  Mic2,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Star,
  UserRoundCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CanonMotherScoreStage } from '../components/CanonMotherScoreStage';
import { GrandStaffHarmony } from '../components/GrandStaffHarmony';
import { RoomAtmosphereBanner } from '../components/RoomAtmosphereBanner';
import { StaffNotation, type StaffNoteItem } from '../components/StaffNotation';
import { pianoSynth } from '../engine/audioSynth';
import { decodeCanonMixFromUrlParams } from '../engine/canonMotherScoreEngine';
import {
  createInitialMixState,
  decodeMixFromUrlParams,
  encodeMixToUrlParams,
  ENSEMBLE_CARD_MAP,
  ENSEMBLE_CARDS,
  ENSEMBLE_WORK_MAP,
  ENSEMBLE_WORKS,
  LAYER_META,
  MIXER_LAYERS,
  MIXER_MODES_OPTIONS,
  resolveEnsemblePlan,
  type BoardSlotState,
  type CardStarLevel,
  type EnsembleMixState,
  type MixPracticePhase,
  type MixStructureVariant,
  type MixerLayerId,
} from '../engine/ensembleRulesEngine';
import {
  computeEffectiveLayerGain,
  stemMixer,
  type HotSwapReason,
  type MixerPlaybackSnapshot,
} from '../engine/stemMixerEngine';

interface EnsembleMixerLabProps {
  completedLessonKeys?: string[];
  initialMixOverride?: EnsembleMixState | null;
  onConsumeMixOverride?: () => void;
  onJumpToSight?: () => void;
  onJumpToTeacher?: () => void;
  onExperimentRun?: () => void;
}

const MAX_BOARD_SLOTS = 6;

type CardFilterId = 'all' | MixerLayerId;

const CARD_FILTERS: ReadonlyArray<{ id: CardFilterId; label: string }> = [
  { id: 'all', label: '全部卡片 (9)' },
  { id: 'melody', label: '主旋律' },
  { id: 'harmony', label: '和声织体' },
  { id: 'bass', label: '低音复调' },
  { id: 'extra', label: '色彩节拍' },
];

function buildInitialState(override?: EnsembleMixState | null): EnsembleMixState {
  if (override) return override;
  if (typeof window !== 'undefined') {
    const decoded = decodeMixFromUrlParams(window.location.search);
    if (decoded) {
      const base = createInitialMixState(decoded.workId ?? 'bach_minuet_contrary');
      return {
        ...base,
        ...decoded,
        slots: decoded.slots && decoded.slots.length > 0 ? decoded.slots : base.slots,
        mutedLayers: decoded.mutedLayers ?? base.mutedLayers,
      };
    }
  }
  return createInitialMixState('bach_minuet_contrary');
}

type MixerStudioMode = 'canon' | 'masterworks';

function resolveInitialStudioMode(override?: EnsembleMixState | null): MixerStudioMode {
  if (override) return 'masterworks';
  if (typeof window !== 'undefined') {
    if (decodeCanonMixFromUrlParams(window.location.search)) return 'canon';
    if (decodeMixFromUrlParams(window.location.search)) return 'masterworks';
  }
  return 'canon';
}

export const EnsembleMixerLab: React.FC<EnsembleMixerLabProps> = ({
  completedLessonKeys = [],
  initialMixOverride = null,
  onConsumeMixOverride,
  onJumpToSight,
  onJumpToTeacher,
  onExperimentRun,
}) => {
  const [studioMode, setStudioMode] = useState<MixerStudioMode>(() =>
    resolveInitialStudioMode(initialMixOverride),
  );
  const [mixState, setMixState] = useState<EnsembleMixState>(() =>
    buildInitialState(initialMixOverride),
  );
  const [volume, setVolume] = useState<number>(0.82);
  const [mixMuted, setMixMuted] = useState<boolean>(false);
  const [duckLayer, setDuckLayer] = useState<MixerLayerId | null>(null);
  const [scoreExpanded, setScoreExpanded] = useState<boolean>(true);
  const [cardFilter, setCardFilter] = useState<CardFilterId>('all');
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string>('点击「开始合奏」或切换示例盘，在循环中实时拆轨听辨');

  const [playback, setPlayback] = useState<MixerPlaybackSnapshot>(() =>
    stemMixer.getPlaybackSnapshot(),
  );

  const pendingReasonRef = useRef<HotSwapReason>('card_change');
  const lastMusicalSigRef = useRef<string | null>(null);
  const prevStudioModeRef = useRef<MixerStudioMode>(studioMode);
  const cardPoolRef = useRef<HTMLDivElement | null>(null);

  // Apply external seed (e.g. from MiniComposerBench / PentatonicImprovBench) once, then consume it
  useEffect(() => {
    if (!initialMixOverride) return;
    stemMixer.stop();
    pianoSynth.stopAll();
    setStudioMode('masterworks');
    pendingReasonRef.current = 'work_change';
    lastMusicalSigRef.current = null;
    setMixState(initialMixOverride);
    setDuckLayer(null);
    setStatusNote('已载入你的原创旋律！点击播放并自由更换乐器、星级或调式吧');
    onConsumeMixOverride?.();
  }, [initialMixOverride, onConsumeMixOverride]);

  const plan = useMemo(() => resolveEnsemblePlan(mixState), [mixState]);
  const currentWork = ENSEMBLE_WORK_MAP[mixState.workId] ?? null;

  const gainConfig = useMemo(
    () => ({
      masterVolume: volume,
      mixMuted,
      phase: mixState.phase,
      mutedLayers: mixState.mutedLayers,
      soloLayer: mixState.soloLayer,
      duckFocusLayer: duckLayer,
      duckDb: -12,
    }),
    [volume, mixMuted, mixState.phase, mixState.mutedLayers, mixState.soloLayer, duckLayer],
  );

  // Auto-clear Solo / Ducking if a card removal or layer-lock change vacates that layer
  useEffect(() => {
    if (mixState.soloLayer && !plan.layerAssignments[mixState.soloLayer]) {
      setMixState((prev) =>
        prev.soloLayer && !plan.layerAssignments[prev.soloLayer]
          ? { ...prev, soloLayer: null }
          : prev,
      );
    }
    if (duckLayer && !plan.layerAssignments[duckLayer]) {
      setDuckLayer(null);
    }
  }, [plan.layerAssignments, mixState.soloLayer, duckLayer]);

  // Sync resolved plan into stemMixer ONLY when masterworks mode is active and musical content changed
  useEffect(() => {
    const enteredMasterworks =
      studioMode === 'masterworks' && prevStudioModeRef.current !== 'masterworks';
    prevStudioModeRef.current = studioMode;
    if (studioMode !== 'masterworks') {
      lastMusicalSigRef.current = null;
      return;
    }
    if (!enteredMasterworks && lastMusicalSigRef.current === plan.musicalSignature) return;
    const isInitial = lastMusicalSigRef.current === null;
    lastMusicalSigRef.current = plan.musicalSignature;
    const reason: HotSwapReason =
      isInitial || enteredMasterworks ? 'work_change' : pendingReasonRef.current;
    pendingReasonRef.current = 'card_change';
    stemMixer.updatePlan(plan, reason);
    setPlayback(stemMixer.getPlaybackSnapshot());
  }, [plan, studioMode]);

  // Sync gain, mute, solo, minus-one, and ducking cleanly without interrupting playback
  useEffect(() => {
    if (studioMode !== 'masterworks') return;
    stemMixer.setGainConfig(gainConfig);
    setPlayback(stemMixer.getPlaybackSnapshot());
  }, [gainConfig, studioMode]);

  // Stop audio cleanly on tab switch / unmount
  useEffect(() => {
    return () => {
      stemMixer.pause();
    };
  }, []);

  // 30-60fps animation frame meter & cursor poller while playing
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
      setStatusNote('合奏已暂停 · 点击任意五线谱音符可单音试听');
      return;
    }
    pianoSynth.stopAll();
    stemMixer.start(plan);
    setPlayback(stemMixer.getPlaybackSnapshot());
    setStatusNote(`正在循环合奏：${plan.workTitle}`);
    onExperimentRun?.();
  };

  const ensurePlaying = (nextPlan?: ReturnType<typeof resolveEnsemblePlan>) => {
    if (!stemMixer.isPlaying()) {
      pianoSynth.stopAll();
      stemMixer.start(nextPlan ?? plan, 0);
      setPlayback(stemMixer.getPlaybackSnapshot());
    }
  };

  const handleSelectWork = (workId: string) => {
    const next = createInitialMixState(workId);
    const nextPlan = resolveEnsemblePlan(next);
    // Mark signature handled so the plan effect won't trigger a redundant second restart
    lastMusicalSigRef.current = nextPlan.musicalSignature;
    pendingReasonRef.current = 'card_change';
    setMixState(next);
    setDuckLayer(null);
    if (stemMixer.isPlaying()) {
      stemMixer.start(nextPlan, 0);
      setPlayback(stemMixer.getPlaybackSnapshot());
    } else {
      ensurePlaying(nextPlan);
    }
    setStatusNote(`已载入标杆曲目：${nextPlan.workTitle}`);
    onExperimentRun?.();
  };

  const handleToggleCard = (cardId: string) => {
    const exists = mixState.slots.some((s) => s.cardId === cardId);
    if (!exists && mixState.slots.length >= MAX_BOARD_SLOTS) {
      setStatusNote(`席位已满（最多 ${MAX_BOARD_SLOTS} 张），先移出 1 张卡片再加入新乐器`);
      return;
    }
    pendingReasonRef.current = 'card_change';
    setMixState((prev) => {
      const hasCard = prev.slots.some((s) => s.cardId === cardId);
      if (hasCard) {
        return { ...prev, slots: prev.slots.filter((s) => s.cardId !== cardId) };
      }
      if (prev.slots.length >= MAX_BOARD_SLOTS) {
        return prev;
      }
      const nextSlots: BoardSlotState[] = [...prev.slots, { cardId, stars: 2 }];
      return { ...prev, slots: nextSlots };
    });
    const def = ENSEMBLE_CARD_MAP[cardId];
    if (def) {
      setStatusNote(`已更新乐团席位（${def.name}），将在下一拍无缝对齐切入`);
    }
    onExperimentRun?.();
  };

  const handleCycleStar = (slotIndex: number) => {
    pendingReasonRef.current = 'star_change';
    setMixState((prev) => {
      const slots = prev.slots.map((s, idx) => {
        if (idx !== slotIndex) return s;
        const nextStar: CardStarLevel = s.stars === 1 ? 2 : s.stars === 2 ? 3 : 1;
        return { ...s, stars: nextStar };
      });
      return { ...prev, slots };
    });
    setStatusNote('织体星级已切换，下一拍自动无缝升级织体密度');
    onExperimentRun?.();
  };

  const handleCycleSlotLayer = (slotIndex: number) => {
    pendingReasonRef.current = 'card_change';
    setMixState((prev) => {
      const slots = prev.slots.map((s, idx) => {
        if (idx !== slotIndex) return s;
        const order: Array<MixerLayerId | undefined> = [
          undefined,
          'melody',
          'harmony',
          'bass',
          'extra',
        ];
        const curIdx = order.indexOf(s.lockedLayer);
        const nextLocked = order[(curIdx + 1) % order.length];
        return { ...s, lockedLayer: nextLocked };
      });
      return { ...prev, slots };
    });
  };

  const handleRemoveSlot = (slotIndex: number) => {
    pendingReasonRef.current = 'card_change';
    setMixState((prev) => ({
      ...prev,
      slots: prev.slots.filter((_, idx) => idx !== slotIndex),
    }));
  };

  const handleClearBoard = () => {
    pendingReasonRef.current = 'card_change';
    setMixState((prev) => ({ ...prev, slots: [], soloLayer: null, mutedLayers: [] }));
    setDuckLayer(null);
    setStatusNote('乐团席位已清空 · 从下方卡片池点选乐器开始搭建');
  };

  const handleSetVariant = (variant: MixStructureVariant) => {
    pendingReasonRef.current = 'variant_change';
    setMixState((prev) => ({ ...prev, variant }));
    const label = currentWork?.variantLabels[variant] ?? variant;
    setStatusNote(`结构态已切至「${label}」（下一小节线踩拍无缝切入）`);
    onExperimentRun?.();
  };

  const handleSetPhase = (phase: MixPracticePhase) => {
    setMixState((prev) => ({ ...prev, phase }));
    setStatusNote(
      phase === 'minus_one'
        ? '已进入「留白我来演 (Minus-One)」：主旋律自动静音，跟着乐团伴奏开口唱或上手弹吧！'
        : '已切回「全乐团合奏」：全部已配置声部正常发声',
    );
  };

  const handleSetMode = (modeId: string) => {
    pendingReasonRef.current = 'mode_change';
    setMixState((prev) => ({ ...prev, modeId }));
    const label = MIXER_MODES_OPTIONS.find((m) => m.id === modeId)?.label ?? modeId;
    setStatusNote(`调式染色已切至「${label}」（下一小节线平滑重映射音阶）`);
    onExperimentRun?.();
  };

  const handleToggleLayerMute = (layer: MixerLayerId) => {
    setMixState((prev) => {
      const isMuted = prev.mutedLayers.includes(layer);
      const nextMuted = isMuted
        ? prev.mutedLayers.filter((l) => l !== layer)
        : [...prev.mutedLayers, layer];
      return { ...prev, mutedLayers: nextMuted, soloLayer: null };
    });
  };

  const handleToggleSolo = (layer: MixerLayerId) => {
    setMixState((prev) => ({
      ...prev,
      soloLayer: prev.soloLayer === layer ? null : layer,
    }));
  };

  const handleToggleDuck = (layer: MixerLayerId) => {
    setDuckLayer((prev) => (prev === layer ? null : layer));
    setStatusNote(
      duckLayer === layer
        ? '已关闭听觉放大镜，恢复均衡混音'
        : `听觉放大镜已锁定「${LAYER_META[layer].zhName}」（其余声部平滑衰减 -12dB）`,
    );
  };

  const handleShareLink = async () => {
    const qs = encodeMixToUrlParams(mixState);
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
      // clipboard unavailable in non-HTTPS contexts
    }
    setShareCopied(true);
    setStatusNote('专属合奏链接已更新至地址栏并复制，发给家长或同学点开即可拆轨试听！');
    window.setTimeout(() => setShareCopied(false), 2600);
  };

  // Compute currently highlighted note indices for live synced StaffNotation
  const activeMelodyNoteIdx = useMemo(() => {
    if (!playback.playing) return null;
    const b = playback.currentBeat;
    const idx = plan.melodyScoreNotes.findIndex(
      (n) => b >= n.startBeat && b < n.startBeat + n.durationBeats,
    );
    return idx >= 0 ? idx : null;
  }, [playback.playing, playback.currentBeat, plan.melodyScoreNotes]);

  const activeBassNoteIdx = useMemo(() => {
    if (!playback.playing) return null;
    const b = playback.currentBeat;
    const idx = plan.bassScoreNotes.findIndex(
      (n) => b >= n.startBeat && b < n.startBeat + n.durationBeats,
    );
    return idx >= 0 ? idx : null;
  }, [playback.playing, playback.currentBeat, plan.bassScoreNotes]);

  const activeSatbSlotIdx = useMemo(() => {
    if (!playback.playing || !plan.fourPartPreview) return null;
    return Math.min(plan.fourPartPreview.length - 1, playback.currentBar - 1);
  }, [playback.playing, playback.currentBar, plan.fourPartPreview]);

  const melodyStaffItems: StaffNoteItem[] = useMemo(
    () =>
      plan.melodyScoreNotes.map((n) => ({
        midi: n.midi,
        beats: n.durationBeats,
        measure: n.measure,
        label: n.label,
        highlight: n.highlight === 'warning' ? undefined : n.highlight,
        status: n.highlight === 'warning' ? 'error' : undefined,
      })),
    [plan.melodyScoreNotes],
  );

  const bassStaffItems: StaffNoteItem[] = useMemo(
    () =>
      plan.bassScoreNotes.map((n) => ({
        midi: n.midi,
        beats: n.durationBeats,
        measure: n.measure,
        label: n.label,
        highlight: n.highlight === 'warning' ? undefined : n.highlight,
        status: n.highlight === 'warning' ? 'error' : undefined,
      })),
    [plan.bassScoreNotes],
  );

  const filteredCards = useMemo(() => {
    if (cardFilter === 'all') return ENSEMBLE_CARDS;
    return ENSEMBLE_CARDS.filter((c) => c.preferredRoles[0] === cardFilter);
  }, [cardFilter]);

  const activeCardIds = useMemo(() => new Set(mixState.slots.map((s) => s.cardId)), [mixState.slots]);
  const completedSet = useMemo(() => new Set(completedLessonKeys), [completedLessonKeys]);

  // Reverse map card -> assigned layer for clear visual display on board slots
  const cardToAssignedLayer = useMemo(() => {
    const map = new Map<string, MixerLayerId>();
    for (const layer of MIXER_LAYERS) {
      const assigned = plan.layerAssignments[layer];
      if (assigned) map.set(assigned.cardId, layer);
    }
    return map;
  }, [plan.layerAssignments]);

  const melodyAudible =
    Boolean(plan.layerAssignments.melody) &&
    computeEffectiveLayerGain('melody', gainConfig) > 0.001;
  const bassAudible =
    Boolean(plan.layerAssignments.bass) &&
    computeEffectiveLayerGain('bass', gainConfig) > 0.001;

  const switchStudioMode = (nextMode: MixerStudioMode) => {
    if (nextMode === studioMode) return;
    stemMixer.stop();
    pianoSynth.stopAll();
    setPlayback(stemMixer.getPlaybackSnapshot());
    setStudioMode(nextMode);
  };

  if (studioMode === 'canon') {
    return (
      <div className="space-y-5">
        <RoomAtmosphereBanner
          imageSrc="/assets/layers/s3-scene-3840.webp"
          latinSubtitle="Atelier IV · Canon Mother Score & Polyphonic Stem Studio"
          title="音枢卡农母谱合奏台（乐谱 + 乐器版）"
          description="以帕赫贝尔《卡农》8 和弦进行作为统一母谱：自由搭配四声部真声乐器、实时同步五线谱，亲耳做分岔会合、提前半拍预入与严格卡农追逐实验。"
          rightSlot={
            <div className="inline-flex rounded-sm border border-[#d4a853]/40 bg-[#120e0b]/92 p-1 text-xs">
              <button
                type="button"
                onClick={() => switchStudioMode('canon')}
                className="cursor-pointer rounded-sm bg-[#d4a853] px-3 py-1.5 font-bold text-[#17110c]"
              >
                卡农母谱（主舞台）
              </button>
              <button
                type="button"
                onClick={() => switchStudioMode('masterworks')}
                className="cursor-pointer rounded-sm px-3 py-1.5 font-semibold text-[#d6cab8] hover:text-[#fff]"
              >
                大师专题 & 我的原创
              </button>
            </div>
          }
        />

        <CanonMotherScoreStage
          onJumpToSight={onJumpToSight}
          onJumpToTeacher={onJumpToTeacher}
          onExperimentRun={onExperimentRun}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-24">
      {/* Conservatory Hero Atmosphere Banner */}
      <RoomAtmosphereBanner
        imageSrc="/assets/layers/s3-scene-3840.webp"
        latinSubtitle="Atelier IV · Polyphonic Ensemble & Score Stem Mixer"
        title="音枢总谱合奏混音台 · 大师专题与原创工坊"
        description="把乐器与织体卡片摆上乐团席位，实时听辨四声部如何错层织就音乐，拆开每一条声部对照五线谱，还能一键生成链接分享你的室内乐作品。"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-sm border border-[#d4a853]/40 bg-[#120e0b]/92 p-1 text-xs">
              <button
                type="button"
                onClick={() => switchStudioMode('canon')}
                className="cursor-pointer rounded-sm px-2.5 py-1.5 font-semibold text-[#d6cab8] hover:text-[#fff]"
              >
                卡农母谱
              </button>
              <button
                type="button"
                onClick={() => switchStudioMode('masterworks')}
                className="cursor-pointer rounded-sm bg-[#d4a853] px-2.5 py-1.5 font-bold text-[#17110c]"
              >
                大师专题
              </button>
            </div>
            <div className="rounded-md border border-[#d4a853]/35 bg-[#120e0b]/90 px-3 py-1.5 text-right">
              <div className="text-[10px] text-[#a99b88]">实时声学协和度</div>
              <div className="font-mono-num text-sm font-bold text-[#e4c686]">
                {plan.consonanceAvg} <span className="text-[10px] font-normal text-[#9e907f]">/ 100</span>
              </div>
            </div>
            <button
              type="button"
              onClick={togglePlay}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-sm px-4 py-2.5 text-xs font-bold tracking-wider shadow-lg transition ${
                playback.playing
                  ? 'bg-[#8f2026] text-[#fff8ee] hover:bg-[#a62632]'
                  : 'bg-[#d4a853] text-[#17110c] hover:bg-[#e5be70]'
              }`}
            >
              {playback.playing ? (
                <>
                  <Pause className="h-4 w-4 fill-current" /> 暂停合奏
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" /> 开始循环合奏
                </>
              )}
            </button>
          </div>
        }
      />

      {/* Main 12-Column Mixer Console */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT 7 COLUMNS: My Ensemble Board + Example Works + Live Score + Card Pool */}
        <div className="space-y-5 lg:col-span-7">
          {/* 1. MY ENSEMBLE BOARD */}
          <section className="rounded-xl border border-[#d4a853]/28 bg-[#16110d] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#f6efe2]">我的乐团席位</h2>
                <span className="rounded-full border border-[#d4a853]/40 bg-[#231a12] px-2 py-0.5 font-mono-num text-xs font-bold text-[#e4c686]">
                  {mixState.slots.length} / {MAX_BOARD_SLOTS}
                </span>
                {playback.pendingSwapBeatInLoop !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#34a87a]/55 bg-[#12261d] px-2 py-0.5 text-[10.5px] font-semibold text-[#7fe0b8]">
                    <Sparkles className="h-3 w-3 animate-pulse" /> 踩拍切入中
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleShareLink}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-semibold transition ${
                    shareCopied
                      ? 'border-[#34a87a] bg-[#142d22] text-[#a9ebd0]'
                      : 'border-[#d4a853]/40 bg-[#1e1711] text-[#f2d699] hover:border-[#d4a853]'
                  }`}
                >
                  {shareCopied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  {shareCopied ? '链接已复制' : '分享合奏'}
                </button>
                {onJumpToTeacher && (
                  <button
                    type="button"
                    onClick={() => {
                      stemMixer.pause();
                      onJumpToTeacher();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/30 bg-[#1c1611] px-2.5 py-1.5 text-xs text-[#d6cab8] hover:border-[#d4a853] hover:text-[#fff]"
                  >
                    <UserRoundCheck className="h-3.5 w-3.5 text-[#d4a853]" /> 陪练台
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClearBoard}
                  title="清空全部席位"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/22 bg-[#140f0b] px-2.5 py-1.5 text-xs text-[#a99b88] hover:border-[#b84a54]/60 hover:text-[#f3c2c7]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> 清空
                </button>
              </div>
            </div>

            {/* 6 Visual Board Slots (TFT Mixer style, Conservatory Aesthetic) */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {Array.from({ length: MAX_BOARD_SLOTS }, (_, slotIdx) => {
                const slot = mixState.slots[slotIdx];
                if (!slot) {
                  return (
                    <button
                      key={`empty-${slotIdx}`}
                      type="button"
                      onClick={() =>
                        cardPoolRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                      }
                      className="flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#d4a853]/25 bg-[#120e0b]/70 p-3 text-[#8f8272] transition hover:border-[#d4a853]/60 hover:bg-[#1c1610] hover:text-[#e4c686]"
                    >
                      <Plus className="h-5 w-5" />
                      <span className="text-[11px]">添加乐器织体卡</span>
                    </button>
                  );
                }

                const def = ENSEMBLE_CARD_MAP[slot.cardId];
                const assignedLayer = cardToAssignedLayer.get(slot.cardId);
                const layerMeta = assignedLayer ? LAYER_META[assignedLayer] : null;
                const layerMeter = assignedLayer ? playback.meters[assignedLayer] : null;

                return (
                  <div
                    key={`${slot.cardId}-${slotIdx}`}
                    className="relative flex min-h-[104px] flex-col justify-between rounded-lg border border-[#d4a853]/55 bg-gradient-to-br from-[#241b13] to-[#16110d] p-2.5 shadow-md"
                  >
                    {/* Top row: layer badge + remove */}
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleCycleSlotLayer(slotIdx)}
                        title="点击手动切换或自动分配声部"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-[#d4a853]/30 bg-[#130f0c] px-1.5 py-0.5 text-[10px] font-semibold text-[#e5dac9] hover:border-[#d4a853]"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: layerMeta?.colorHex ?? '#6f6355' }}
                        />
                        {layerMeta ? layerMeta.zhName.replace('层', '') : '待命'}
                        {slot.lockedLayer ? '🔒' : ''}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(slotIdx)}
                        aria-label={`移出 ${def?.name ?? slot.cardId}`}
                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#9e907f] hover:bg-[#3a1a1d] hover:text-[#f8c1c7]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Card Name & active star texture label */}
                    <div className="my-1.5">
                      <div className="font-display truncate text-xs font-bold text-[#fff8ee]">
                        {def?.name ?? slot.cardId}
                      </div>
                      <div className="truncate text-[10.5px] text-[#b8aa97]">
                        {def?.starLabels[slot.stars]}
                      </div>
                    </div>

                    {/* Star upgrade button + mini meter pulse */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleCycleStar(slotIdx)}
                        title="点击升级织体复杂度：1★骨干 → 2★分解/复调 → 3★大师加花"
                        className="inline-flex cursor-pointer items-center gap-0.5 rounded-sm border border-[#d4a853]/45 bg-[#19130d] px-2 py-0.5 text-[11px] font-bold text-[#f2d699] transition hover:bg-[#d4a853] hover:text-[#17110c]"
                      >
                        {Array.from({ length: slot.stars }, (_, i) => (
                          <Star key={i} className="h-3 w-3 fill-current" />
                        ))}
                        <span className="ml-1 font-mono-num text-[10px]">{slot.stars}★</span>
                      </button>

                      {layerMeter && (
                        <div className="flex h-3 items-end gap-0.5" aria-hidden="true">
                          {[0.4, 0.85, 0.6].map((w, bIdx) => (
                            <span
                              key={bIdx}
                              className="w-1 rounded-full transition-all duration-75"
                              style={{
                                backgroundColor: layerMeter.muted
                                  ? '#4a4035'
                                  : layerMeta?.colorHex ?? '#d4a853',
                                height: `${Math.max(20, Math.round(layerMeter.rms * w * 100))}%`,
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mode Modulator (Analogue to "Band Sona joins") */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d4a853]/20 bg-[#120e0b] px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs">
                <Sliders className="h-3.5 w-3.5 text-[#d4a853]" />
                <span className="font-semibold text-[#e5dac9]">调式染色器（实时移调/偏音）</span>
              </div>
              <select
                aria-label="选择调式染色"
                value={mixState.modeId}
                onChange={(e) => handleSetMode(e.target.value)}
                className="cursor-pointer rounded-sm border border-[#d4a853]/40 bg-[#1d1610] px-3 py-1.5 text-xs font-semibold text-[#f6efe2] outline-none focus:border-[#d4a853]"
              >
                {MIXER_MODES_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 6 Official Conservatory Example Ensembles */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#a99b88]">
                <span>标杆教学示例盘（一键体验经典作品多声部拆解）</span>
                <span className="font-mono-num text-[11px] text-[#d4a853]">
                  {plan.timeSignature[0]}/{plan.timeSignature[1]} · ♩={plan.bpm}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ENSEMBLE_WORKS.map((w) => {
                  const active = mixState.workId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => handleSelectWork(w.id)}
                      className={`cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c] shadow'
                          : 'border-[#d4a853]/25 bg-[#1b1510] text-[#d6cab8] hover:border-[#d4a853]/65 hover:text-[#fff]'
                      }`}
                    >
                      {w.shortTitle}
                    </button>
                  );
                })}
                {mixState.workId === 'custom' && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#34a87a] bg-[#142d22] px-2.5 py-1.5 text-xs font-bold text-[#a9ebd0]">
                    <Sparkles className="h-3 w-3" /> {mixState.customTitle ?? '我的原创旋律'}
                  </span>
                )}
              </div>
              {currentWork && (
                <p className="rounded-md border border-[#d4a853]/18 bg-[#120e0b]/90 px-3 py-2 text-xs leading-relaxed text-[#c9bcab]">
                  <strong className="text-[#e4c686]">{currentWork.gradeTag} · </strong>
                  {currentWork.pedagogyNote}
                </p>
              )}
            </div>
          </section>

          {/* 2. LIVE SYNCHRONIZED URTEXT SCORE DOCK */}
          <section className="rounded-xl border border-[#d4a853]/28 bg-[#16110d] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpenCheck className="h-4 w-4 text-[#d4a853]" />
                <h2 className="font-display text-sm font-bold text-[#f6efe2]">
                  同步雕版总谱视窗（有声必有谱 · 实时跟拍高亮）
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setScoreExpanded((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/30 bg-[#1e1711] px-2.5 py-1 text-[11px] text-[#d6cab8] hover:border-[#d4a853]"
              >
                {scoreExpanded ? (
                  <>
                    收起总谱 <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    展开总谱 <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>

            {scoreExpanded && (
              <div className="space-y-3">
                {plan.fourPartPreview ? (
                  <GrandStaffHarmony
                    chords={plan.fourPartPreview}
                    issues={plan.voiceLeadingIssues}
                    activeSlotIndex={activeSatbSlotIdx}
                    onSlotClick={(idx) => {
                      pianoSynth.playChord(plan.fourPartPreview![idx].voices, 1.0, 0, 0, 0.66);
                    }}
                  />
                ) : (
                  <>
                    <div className={`transition-opacity duration-200 ${melodyAudible ? 'opacity-100' : 'opacity-45'}`}>
                      <StaffNotation
                        notes={melodyStaffItems}
                        clef="treble"
                        keySignature={plan.keySignature}
                        timeSignature={plan.timeSignature}
                        activeIndex={melodyAudible ? activeMelodyNoteIdx : null}
                        showSolfege={false}
                        height={146}
                        editionTitle={`高音主旋律声部 · ${
                          plan.layerAssignments.melody
                            ? ENSEMBLE_CARD_MAP[plan.layerAssignments.melody.cardId]?.name
                            : '未分配（可从下方添加）'
                        }${mixState.phase === 'minus_one' ? ' [留白由你演/唱]' : !melodyAudible ? ' [已静音]' : ''}`}
                        tempoText={`${plan.timeSignature[0]}/${plan.timeSignature[1]} · ♩ = ${plan.bpm}`}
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
                          activeIndex={bassAudible ? activeBassNoteIdx : null}
                          showSolfege={false}
                          height={138}
                          editionTitle={`低音骨架与对位声部 · ${
                            plan.layerAssignments.bass
                              ? ENSEMBLE_CARD_MAP[plan.layerAssignments.bass.cardId]?.name
                              : '骨架参考（放入低音卡片即可发声）'
                          }${!bassAudible && plan.layerAssignments.bass ? ' [已静音]' : ''}`}
                          onNoteClick={(n) => pianoSynth.playNote(n.midi, 0.72)}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* 3. INSTRUMENT & TEXTURE CARD POOL */}
          <section
            ref={cardPoolRef}
            className="rounded-xl border border-[#d4a853]/28 bg-[#16110d] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Music className="h-4 w-4 text-[#d4a853]" />
                <h2 className="font-display text-base font-bold text-[#f6efe2]">乐器与织体卡片池</h2>
                <span className="text-xs text-[#9e907f]">点击卡片加入/移出乐团，支持 1★–3★ 实时演化</span>
              </div>
            </div>

            {/* Role Filters */}
            <div className="flex flex-wrap gap-1.5">
              {CARD_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCardFilter(f.id)}
                  className={`cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-medium transition ${
                    cardFilter === f.id
                      ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#fff8ee]'
                      : 'border-[#d4a853]/20 bg-[#120e0b] text-[#a99b88] hover:border-[#d4a853]/50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Cards Grid */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCards.map((card) => {
                const isSelected = activeCardIds.has(card.id);
                const roleMeta = LAYER_META[card.preferredRoles[0]];
                const hasSeal =
                  Boolean(card.unlockMilestone?.star2LessonKey) &&
                  completedSet.has(card.unlockMilestone!.star2LessonKey!);

                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleCard(card.id)}
                    className={`flex cursor-pointer flex-col justify-between rounded-lg border p-3 text-left transition ${
                      isSelected
                        ? 'border-[#d4a853] bg-[#291e14] text-[#fff8ee] shadow-[0_0_0_1px_rgba(212,168,83,0.4)]'
                        : 'border-[#d4a853]/20 bg-[#120e0b] text-[#d6cab8] hover:border-[#d4a853]/55 hover:bg-[#1c1510]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-xs bg-[#1e1711] px-1.5 py-0.5 text-[10px] font-semibold text-[#e4c686]">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: roleMeta.colorHex }}
                          />
                          {card.familyLabel}
                        </span>
                        {isSelected ? (
                          <span className="rounded-xs bg-[#d4a853] px-1.5 py-0.5 text-[10px] font-bold text-[#17110c]">
                            已上场
                          </span>
                        ) : hasSeal ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-[#5ce0a8]">
                            <Award className="h-3 w-3" /> 印章认证
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#8f8272]">可试配</span>
                        )}
                      </div>
                      <div className="font-display text-sm font-bold text-[#f6efe2]">{card.name}</div>
                      <p className="text-[11px] leading-relaxed text-[#a99b88]">{card.shortDesc}</p>
                    </div>

                    <div className="mt-2.5 border-t border-[#d4a853]/12 pt-1.5 text-[10px] text-[#8f8272]">
                      3★：{card.starLabels[3]}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT 5 COLUMNS: Music Grammar Traits + Layers Stem Console */}
        <div className="space-y-5 lg:col-span-5">
          {/* 1. ACTIVE MUSIC GRAMMAR TRAITS */}
          <section className="rounded-xl border border-[#d4a853]/28 bg-[#16110d] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#d4a853]" />
                <h2 className="font-display text-base font-bold text-[#f6efe2]">激活的音乐语法羁绊</h2>
              </div>
              <span className="rounded-full border border-[#d4a853]/35 bg-[#221912] px-2.5 py-0.5 font-mono-num text-xs text-[#e4c686]">
                {plan.traits.length} 项生效
              </span>
            </div>

            <div className="space-y-2">
              {plan.traits.map((trait) => {
                const isError = trait.severity === 'error';
                const isGold = trait.severity === 'gold';
                return (
                  <div
                    key={trait.id}
                    className={`rounded-lg border px-3 py-2.5 text-xs ${
                      isError
                        ? 'border-[#b84a54]/65 bg-[#2d1417]/85 text-[#f8d0d4]'
                        : isGold
                          ? 'border-[#d4a853]/40 bg-[#211810] text-[#f4ead8]'
                          : 'border-[#d4a853]/20 bg-[#120e0b] text-[#cfc2b0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-display font-bold">
                        {isError ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#e87985]" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-[#d4a853]" />
                        )}
                        {trait.label}
                      </span>
                      {trait.relatedMeasures && trait.relatedMeasures.length > 0 && (
                        <span className="shrink-0 font-mono-num text-[10px] opacity-80">
                          第 {trait.relatedMeasures.join('/')} 小节
                        </span>
                      )}
                    </div>
                    <p className="mt-1 leading-relaxed opacity-85">{trait.detail}</p>
                  </div>
                );
              })}
            </div>

            {mixState.variant === 'broken' && (
              <button
                type="button"
                onClick={() => handleSetVariant('original')}
                className="w-full cursor-pointer rounded-sm bg-[#d4a853] px-3 py-2 text-xs font-bold text-[#17110c] transition hover:bg-[#e6c072]"
              >
                切回大师原版对比听差异 →
              </button>
            )}
          </section>

          {/* 2. LAYERS STEM CONSOLE */}
          <section className="rounded-xl border border-[#d4a853]/28 bg-[#16110d] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#d4a853]" />
                <h2 className="font-display text-base font-bold text-[#f6efe2]">四声部分轨控制台</h2>
              </div>
              <span className="text-[11px] text-[#9e907f]">Mute / Solo / 听觉放大镜</span>
            </div>

            {/* Structure State Switcher (Original / Variation / Broken Contrast — Quantized on Bar) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#a99b88]">
                <span>结构态对比（踩小节线无缝热切）</span>
                <span>实时 A/B/C 实验</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[#d4a853]/22 bg-[#110d0a] p-1">
                {(['original', 'variation', 'broken'] as const).map((v) => {
                  const active = mixState.variant === v;
                  const label = currentWork?.variantLabels[v] ?? (v === 'original' ? '原版' : v === 'variation' ? '变奏' : '破坏对比');
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleSetVariant(v)}
                      className={`cursor-pointer truncate rounded-md px-2 py-2 text-[11px] font-bold transition ${
                        active
                          ? v === 'broken'
                            ? 'bg-[#9e2a35] text-[#fff8ee] shadow'
                            : 'bg-[#d4a853] text-[#17110c] shadow'
                          : 'text-[#bfb2a0] hover:bg-[#1e1711] hover:text-[#fff]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Practice Phase Switcher (Full Band vs Minus-One) */}
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#d4a853]/22 bg-[#110d0a] p-1">
              <button
                type="button"
                onClick={() => handleSetPhase('full')}
                className={`cursor-pointer rounded-md px-3 py-2 text-xs font-bold transition ${
                  mixState.phase === 'full'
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
                  mixState.phase === 'minus_one'
                    ? 'bg-[#173b2d] text-[#aef0d4] ring-1 ring-[#34a87a]/65'
                    : 'text-[#a99b88] hover:text-[#f6efe2]'
                }`}
              >
                <Mic2 className="h-3.5 w-3.5" /> 留白我来演
              </button>
            </div>

            {/* 4 Layer Rows with Real-time RMS Analyser Bars + Solo + Ducking + Mute */}
            <div className="space-y-2.5">
              {MIXER_LAYERS.map((layer) => {
                const meta = LAYER_META[layer];
                const slot = plan.layerAssignments[layer];
                const card = slot ? ENSEMBLE_CARD_MAP[slot.cardId] : null;
                const meter = playback.meters[layer];
                const isExplicitMuted = mixState.mutedLayers.includes(layer);
                const isSolo = mixState.soloLayer === layer;
                const isDuckFocus = duckLayer === layer;
                const isMinusOneSilenced = mixState.phase === 'minus_one' && layer === 'melody';
                const layerEnabled = !isExplicitMuted && !isMinusOneSilenced;

                return (
                  <div
                    key={layer}
                    className={`rounded-lg border p-3 transition ${
                      !slot
                        ? 'border-[#d4a853]/12 bg-[#120e0b]/60 opacity-65'
                        : isDuckFocus || isSolo
                          ? 'border-[#d4a853]/70 bg-[#231a12]'
                          : 'border-[#d4a853]/22 bg-[#120e0b]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.colorHex }}
                          />
                          <span className="font-display text-xs font-bold text-[#f6efe2]">
                            {meta.zhName}
                          </span>
                          {slot && (
                            <span className="rounded-xs bg-[#221912] px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#e4c686]">
                              {slot.stars}★
                            </span>
                          )}
                          {isMinusOneSilenced && (
                            <span className="rounded-xs bg-[#143326] px-1.5 py-0.5 text-[10px] font-semibold text-[#7fe0b8]">
                              留白中
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[#a99b88]">
                          {card ? `${card.name} · ${card.starLabels[slot!.stars]}` : meta.shortRole}
                        </div>
                      </div>

                      {/* Real-Time AnalyserNode RMS Meter */}
                      <div className="flex h-6 w-12 shrink-0 items-end justify-end gap-0.5" aria-hidden="true">
                        {[0.45, 0.72, 1.0, 0.85, 0.6, 0.38].map((mult, idx) => {
                          const hPct = slot && !meter.muted
                            ? Math.max(14, Math.min(100, Math.round(meter.rms * mult * 115)))
                            : 12;
                          return (
                            <span
                              key={idx}
                              className="w-1.5 rounded-full transition-all duration-75"
                              style={{
                                height: `${hPct}%`,
                                backgroundColor:
                                  !slot || meter.muted
                                    ? '#3b3127'
                                    : meter.ducked
                                      ? '#6f6355'
                                      : meta.colorHex,
                              }}
                            />
                          );
                        })}
                      </div>

                      {/* Controls: Solo, Auditory Magnifier (Ducking), Mute Toggle */}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={!slot}
                          onClick={() => handleToggleSolo(layer)}
                          title={`独奏 ${meta.zhName}（Solo）`}
                          className={`cursor-pointer rounded-sm border px-1.5 py-1 text-[10px] font-bold transition disabled:opacity-30 ${
                            isSolo
                              ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c]'
                              : 'border-[#d4a853]/25 bg-[#1a140f] text-[#b8aa97] hover:border-[#d4a853]'
                          }`}
                        >
                          S
                        </button>
                        <button
                          type="button"
                          disabled={!slot}
                          onClick={() => handleToggleDuck(layer)}
                          title={`听觉放大镜：把其他声部压低 -12dB，凸显${meta.zhName}`}
                          className={`cursor-pointer rounded-sm border p-1 transition disabled:opacity-30 ${
                            isDuckFocus
                              ? 'border-[#5ce0a8] bg-[#143326] text-[#a9ebd0]'
                              : 'border-[#d4a853]/25 bg-[#1a140f] text-[#b8aa97] hover:border-[#5ce0a8]/70'
                          }`}
                        >
                          <Ear className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={layerEnabled}
                          aria-label={`开关 ${meta.zhName}`}
                          disabled={!slot || isMinusOneSilenced}
                          onClick={() => handleToggleLayerMute(layer)}
                          className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition disabled:opacity-35 ${
                            layerEnabled && slot ? 'bg-[#d4a853]' : 'bg-[#362c24]'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#140f0b] transition ${
                              layerEnabled && slot ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Status & Direct Handoff to Sight-Singing / Follow-Along */}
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
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#34a87a]/55 bg-[#142d22] px-3 py-2 text-xs font-bold text-[#aef0d4] transition hover:bg-[#1b3d2e]"
                  >
                    <Mic2 className="h-3.5 w-3.5" /> 去视唱台开麦唱主旋律
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleShareLink}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-sm bg-[#d4a853] px-3 py-2 text-xs font-bold text-[#17110c] transition hover:bg-[#e6c072]"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {shareCopied ? '已复制分享链接 ✓' : '生成作品分享链接'}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* STICKY BOTTOM MIX PLAYER BAR (Inspired by OP.GG Mix Player) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#d4a853]/35 bg-[#140f0b]/96 backdrop-blur-md shadow-[0_-10px_32px_rgba(0,0,0,0.6)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          {/* Play/Pause + Track Meta */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playback.playing ? '暂停合奏' : '播放合奏'}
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

            <div className="min-w-0 max-w-[200px] sm:max-w-[240px]">
              <div className="truncate font-display text-xs font-bold text-[#f6efe2]">
                {currentWork?.shortTitle ?? mixState.customTitle ?? '我的合奏'}
              </div>
              <div className="truncate text-[11px] text-[#b5a795]">
                第 {playback.currentBar}/{Math.round(plan.totalBeats / plan.beatsPerBar)} 小节 ·{' '}
                {mixState.phase === 'minus_one' ? '留白伴奏' : '全乐团'} · ♩={mixState.bpm}
              </div>
            </div>
          </div>

          {/* Interactive Loop Beat Scrubber */}
          <div className="flex min-w-[160px] flex-1 items-center gap-2">
            <span className="font-mono-num text-[11px] text-[#d4a853]">
              {(playback.currentBeat + 1).toFixed(1)}
            </span>
            <input
              type="range"
              aria-label="合奏循环拍位进度"
              min={0}
              max={Math.max(1, plan.totalBeats - 0.25)}
              step={0.25}
              value={playback.currentBeat}
              onChange={(e) => {
                const nextBeat = Number(e.target.value);
                stemMixer.seekToBeat(nextBeat);
                setPlayback(stemMixer.getPlaybackSnapshot());
              }}
              className="h-1.5 flex-1 cursor-pointer accent-[#d4a853]"
            />
            <span className="font-mono-num text-[11px] text-[#9e907f]">
              {plan.totalBeats} 拍
            </span>
          </div>

          {/* Live BPM Control */}
          <div className="hidden items-center gap-2 md:flex">
            <span className="text-[11px] text-[#a99b88]">速度</span>
            <input
              type="range"
              aria-label="合奏速度 BPM"
              min={60}
              max={144}
              step={2}
              value={mixState.bpm}
              onChange={(e) => {
                const nextBpm = Number(e.target.value);
                setMixState((prev) => ({ ...prev, bpm: nextBpm }));
                stemMixer.setBpm(nextBpm);
              }}
              className="h-1.5 w-20 cursor-pointer accent-[#d4a853]"
            />
            <span className="w-12 font-mono-num text-[11px] font-bold text-[#e4c686]">
              {mixState.bpm}
            </span>
          </div>

          {/* Master Volume & Mute */}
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
