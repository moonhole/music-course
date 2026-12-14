import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Ear,
  Eye,
  Heart,
  HelpCircle,
  Mic2,
  Music,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  ThumbsUp,
  UserRoundCheck,
  Volume2,
  X,
} from 'lucide-react';
import { InstrumentTryoutBench } from '../components/InstrumentTryoutBench';
import { RoomAtmosphereBanner } from '../components/RoomAtmosphereBanner';
import { pianoSynth } from '../engine/audioSynth';
import {
  AGE_BAND_OPTIONS,
  buildSelectedMajorProfile,
  computeInstrumentMatches,
  createInitialDiscoveryInput,
  EXPERIENCE_OPTIONS,
  getBlindBoxOrder,
  getDisplayMajorName,
  getMajorTrackById,
  HOME_FIT_OPTIONS,
  MAJOR_TRACKS,
  OTHER_MAJOR_OPTIONS,
  STAGE_ROLE_OPTIONS,
  TACTILE_STYLE_OPTIONS,
  type BlindBoxRating,
  type DiscoverySessionInput,
  type MajorTrackId,
  type SelectedMajorProfile,
} from '../engine/instrumentDiscoveryEngine';
import type { InstrumentMode } from '../engine/teacherPlayerEngine';

type DiscoveryStage = 'blindbox' | 'tryout' | 'quiz' | 'result';

interface InstrumentDiscoveryLabProps {
  studentName: string;
  existingMajor: SelectedMajorProfile | null;
  isFirstTimeOnboarding: boolean;
  onConfirmMajor: (profile: SelectedMajorProfile, nextStudentName?: string) => void;
  onSkipOnboarding?: () => void;
  onLaunchAfterSelect: (
    target: 'course' | 'teacher' | 'sight' | 'ear',
    teacherInstrument?: InstrumentMode,
  ) => void;
}

const STAGES: ReadonlyArray<{ id: DiscoveryStage; num: string; label: string; short: string }> = [
  { id: 'blindbox', num: '01', label: '声音盲盒听心动', short: '盲听试音' },
  { id: 'tryout', num: '02', label: '亲手试弹与试唱', short: '互动试玩' },
  { id: 'quiz', num: '03', label: '音乐小侦探问答', short: '3 题定方向' },
  { id: 'result', num: '04', label: '匹配报告与盖章', short: '选定主项' },
];

export const InstrumentDiscoveryLab: React.FC<InstrumentDiscoveryLabProps> = ({
  studentName,
  existingMajor,
  isFirstTimeOnboarding,
  onConfirmMajor,
  onSkipOnboarding,
  onLaunchAfterSelect,
}) => {
  // Show certificate view if student already sealed a choice and hasn't clicked "rediscover"
  const [rediscovering, setRediscovering] = useState<boolean>(existingMajor === null);
  const [stage, setStage] = useState<DiscoveryStage>('blindbox');
  const [input, setInput] = useState<DiscoverySessionInput>(() => createInitialDiscoveryInput());
  const [blindBoxSeed] = useState<number>(2026);
  const blindOrder = useMemo(() => getBlindBoxOrder(blindBoxSeed), [blindBoxSeed]);
  const [blindRevealed, setBlindRevealed] = useState<boolean>(false);

  // Audio playback state
  const [playingTrackId, setPlayingTrackId] = useState<MajorTrackId | null>(null);
  const [playingStepIdx, setPlayingStepIdx] = useState<number>(0);
  const playTimersRef = useRef<number[]>([]);

  // Stage 2 active instrument
  const [activeTryoutTrack, setActiveTryoutTrack] = useState<MajorTrackId>('piano');

  // Stage 4 user override / custom instrument / nickname
  const [manualChosenTrack, setManualChosenTrack] = useState<MajorTrackId | null>(null);
  const [customMajorLabel, setCustomMajorLabel] = useState<string>('');
  const [showOtherPicker, setShowOtherPicker] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string>(studentName);

  const stopPhrasePlayback = () => {
    playTimersRef.current.forEach((t) => window.clearTimeout(t));
    playTimersRef.current = [];
    pianoSynth.stopAll();
    setPlayingTrackId(null);
    setPlayingStepIdx(0);
  };

  useEffect(() => {
    return () => {
      stopPhrasePlayback();
    };
  }, []);

  useEffect(() => {
    setDraftName(studentName);
  }, [studentName]);

  const matches = useMemo(() => computeInstrumentMatches(input), [input]);
  const topMatch = matches[0];
  const activeResultTrackId: MajorTrackId = manualChosenTrack ?? topMatch.track.id;
  const activeResult = matches.find((m) => m.track.id === activeResultTrackId) ?? topMatch;

  const ratedCount = Object.keys(input.blindRatings).length;
  const loveTracks = (Object.entries(input.blindRatings) as Array<[MajorTrackId, BlindBoxRating]>)
    .filter(([, r]) => r === 'love')
    .map(([id]) => id);

  // Order tryout selector with blind-box favorites first so the student plays what moved them!
  const tryoutOrder = useMemo(() => {
    const favs = MAJOR_TRACKS.filter((t) => input.blindRatings[t.id] === 'love');
    const likes = MAJOR_TRACKS.filter((t) => input.blindRatings[t.id] === 'like');
    const rest = MAJOR_TRACKS.filter(
      (t) => input.blindRatings[t.id] !== 'love' && input.blindRatings[t.id] !== 'like',
    );
    return [...favs, ...likes, ...rest];
  }, [input.blindRatings]);

  const handlePlayBlindBox = (trackId: MajorTrackId) => {
    if (playingTrackId === trackId) {
      stopPhrasePlayback();
      return;
    }
    stopPhrasePlayback();
    const spec = getMajorTrackById(trackId);
    setPlayingTrackId(trackId);
    setPlayingStepIdx(0);
    playTimersRef.current = pianoSynth.playMajorTrackPhrase(
      trackId,
      spec.signaturePhrase,
      spec.bpm,
      (stepIdx) => setPlayingStepIdx(stepIdx),
      () => {
        setPlayingTrackId(null);
        setPlayingStepIdx(0);
      },
    );
  };

  const handleRateBlindBox = (trackId: MajorTrackId, rating: BlindBoxRating) => {
    setInput((prev) => ({
      ...prev,
      blindRatings: { ...prev.blindRatings, [trackId]: rating },
    }));
  };

  const handleHandsOnInteraction = (trackId: MajorTrackId, delta = 1) => {
    setInput((prev) => ({
      ...prev,
      handsOnCounts: {
        ...prev.handsOnCounts,
        [trackId]: (prev.handsOnCounts[trackId] ?? 0) + delta,
      },
    }));
  };

  const handleVocalTested = (comfortNote: string) => {
    setInput((prev) => ({
      ...prev,
      vocalMicTested: true,
      vocalComfortNote: comfortNote,
    }));
  };

  const goToStage = (nextStage: DiscoveryStage) => {
    stopPhrasePlayback();
    if (nextStage === 'tryout') {
      const firstFavorite = loveTracks[0] ?? tryoutOrder[0]?.id ?? 'piano';
      setActiveTryoutTrack(firstFavorite);
    }
    setStage(nextStage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSealAndConfirm = () => {
    stopPhrasePlayback();
    const profile = buildSelectedMajorProfile(
      activeResultTrackId,
      input,
      customMajorLabel.trim() || undefined,
    );
    onConfirmMajor(profile, draftName.trim() || studentName);
    setRediscovering(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestartDiscovery = () => {
    stopPhrasePlayback();
    setInput(createInitialDiscoveryInput());
    setBlindRevealed(false);
    setManualChosenTrack(null);
    setCustomMajorLabel('');
    setShowOtherPicker(false);
    setStage('blindbox');
    setRediscovering(true);
  };

  // =========================================================================
  // VIEW A: SEALED CONSERVATORY CERTIFICATE (Returning or Just-Confirmed!)
  // =========================================================================
  if (existingMajor && !rediscovering) {
    const chosenTrack = getMajorTrackById(existingMajor.trackId);
    const displayName = getDisplayMajorName(existingMajor);
    const ageOption = AGE_BAND_OPTIONS.find((a) => a.id === existingMajor.ageBand);

    return (
      <div className="space-y-6">
        <RoomAtmosphereBanner
          imageSrc={chosenTrack.roomImage}
          latinSubtitle="OpusCore Conservatory · Official Major Atelier"
          title={`我的专属主项：${displayName}`}
          description={`已为你盖下音枢入馆火漆印章！全站学习路线与陪练曲目已按「${displayName}」智能适配。`}
          rightSlot={
            <button
              type="button"
              onClick={handleRestartDiscovery}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/50 bg-[#1c1510]/90 px-3.5 py-2 text-xs font-semibold text-[#f2d699] transition hover:border-[#d4a853] hover:bg-[#2a1f16]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> 重新体验互动选器 / 更换主项
            </button>
          }
        />

        {/* Archival Urtext Conservatory Seal Card */}
        <section className="urtext-sheet rounded-xl border border-[#c9b898] p-6 shadow-[0_18px_46px_rgba(4,2,1,0.5)] space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#2b2017] pb-4">
            <div className="space-y-1.5">
              <div className="font-latin text-xs tracking-[0.26em] text-[#6d5943] uppercase">
                OpusCore Instrument & Vocal Matriculation Seal
              </div>
              <h3 className="font-display text-2xl font-bold text-[#1d1713] sm:text-3xl">
                {studentName} · 音枢「{displayName}」小乐手
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5a4938]">
                <span className="rounded-sm bg-[#e9ddc6] px-2 py-0.5 font-semibold text-[#36281c]">
                  {chosenTrack.familyLabel}
                </span>
                {ageOption && (
                  <span className="rounded-sm bg-[#e9ddc6] px-2 py-0.5 font-semibold text-[#36281c]">
                    {ageOption.label}
                  </span>
                )}
                <span className="font-mono-num font-bold text-[#8f2026]">
                  声学契合度 {existingMajor.matchScore}%
                </span>
              </div>
            </div>

            {/* Crimson Wax Seal Emblem */}
            <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#d4a853] bg-gradient-to-br from-[#9e242f] to-[#68131c] text-center text-[#fff5e4] shadow-lg">
              <Award className="h-6 w-6 text-[#f2d699]" />
              <span className="mt-0.5 font-display text-[11px] font-bold tracking-wider">已盖章</span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-4 space-y-1.5">
              <div className="text-xs font-bold text-[#8f5a12]">音色性格名片</div>
              <div className="font-display text-sm font-bold text-[#1d1713]">{chosenTrack.badge}</div>
              <p className="text-xs leading-relaxed text-[#4a3a2a]">{chosenTrack.kidDescription}</p>
            </div>
            <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-4 space-y-1.5">
              <div className="text-xs font-bold text-[#1c694b]">每日 15–25 分钟科学节奏</div>
              <div className="font-display text-sm font-bold text-[#1d1713]">先唱后奏 · 拒绝机械磨洋工</div>
              <p className="text-xs leading-relaxed text-[#4a3a2a]">{chosenTrack.dailyPracticeHint}</p>
            </div>
            <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-4 space-y-1.5">
              <div className="text-xs font-bold text-[#8f2026]">音枢专属训练衔接</div>
              <div className="font-display text-sm font-bold text-[#1d1713]">通用素养 + 主项联动</div>
              <p className="text-xs leading-relaxed text-[#4a3a2a]">{chosenTrack.conservatoryTip}</p>
            </div>
          </div>

          {existingMajor.trackId === 'vocal' && chosenTrack.voiceProtectionNote && (
            <div className="flex items-start gap-3 rounded-lg border border-[#b84a54]/45 bg-[#fae8ea] px-4 py-3 text-xs leading-relaxed text-[#6b1a22]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8f2026]" />
              <div>
                <strong className="font-bold">童声与变声期科学护嗓提示：</strong>
                {existingMajor.ageBand === 'g6_g9'
                  ? '你当前处于 12–14 岁变声关注期，音枢将优先为你安排舒适中声区轻声用气、无伴奏精准视唱与和声听觉底座训练，保护嗓音平稳蜕变。'
                  : chosenTrack.voiceProtectionNote}
              </div>
            </div>
          )}

          {/* Direct Personalized Launch CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                onLaunchAfterSelect(chosenTrack.platformEntryTab, chosenTrack.teacherInstrumentMode)
              }
              className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#8f2026] px-5 py-2.5 text-sm font-bold text-[#fff8ee] shadow transition hover:bg-[#a62632]"
            >
              <Sparkles className="h-4 w-4 text-[#f2d699]" />
              {chosenTrack.platformEntryLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onLaunchAfterSelect('course')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#8f5a12]/50 bg-[#fffaf0] px-4 py-2.5 text-xs font-bold text-[#2b2017] transition hover:bg-[#f2e6d0]"
            >
              开启一二年级今日闯关课
            </button>
            {chosenTrack.platformEntryTab !== 'sight' && (
              <button
                type="button"
                onClick={() => onLaunchAfterSelect('sight')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#c9b38f] bg-transparent px-4 py-2.5 text-xs font-semibold text-[#4a3a2a] hover:bg-[#efe3cc]"
              >
                <Mic2 className="h-3.5 w-3.5" /> 去视唱练声台测音准
              </button>
            )}
          </div>
        </section>

        {/* Keep their chosen instrument playable right here whenever they visit */}
        <InstrumentTryoutBench
          trackId={existingMajor.trackId}
          playCount={input.handsOnCounts[existingMajor.trackId] ?? 0}
          vocalTested={existingMajor.vocalRangeTested || input.vocalMicTested}
          onPlayInteraction={handleHandsOnInteraction}
          onVocalTested={handleVocalTested}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW B: 4-STAGE INTERACTIVE INSTRUMENT & VOCAL DISCOVERY ATELIER
  // =========================================================================
  return (
    <div className="space-y-6">
      <RoomAtmosphereBanner
        imageSrc="/assets/layers/s5-scene-3840.webp"
        latinSubtitle="OpusCore First-Time Discovery Atelier"
        title="寻音选器馆 · 互动找到你的专属乐器或声乐"
        description="不靠死背问卷，先盲听 6 种真实乐器与歌声、再亲手试弹试唱，3 分钟找到最让你心动且最适合坚持的音乐伙伴！"
        rightSlot={
          isFirstTimeOnboarding && onSkipOnboarding ? (
            <button
              type="button"
              onClick={() => {
                stopPhrasePlayback();
                onSkipOnboarding();
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/40 bg-[#17110d]/85 px-3.5 py-2 text-xs font-medium text-[#d6cab8] transition hover:border-[#d4a853] hover:text-[#fff]"
            >
              先跳过，直接去上课 <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : existingMajor ? (
            <button
              type="button"
              onClick={() => {
                stopPhrasePlayback();
                setRediscovering(false);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/40 bg-[#17110d]/85 px-3.5 py-2 text-xs font-medium text-[#d6cab8] hover:border-[#d4a853]"
            >
              <X className="h-3.5 w-3.5" /> 返回当前主项铭牌
            </button>
          ) : undefined
        }
      />

      {/* Interactive 4-Step Conservatory Stepper */}
      <nav
        aria-label="选器互动步骤"
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
      >
        {STAGES.map((st, idx) => {
          const active = stage === st.id;
          const stageIndex = STAGES.findIndex((x) => x.id === stage);
          const passed = idx < stageIndex;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => goToStage(st.id)}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 text-left transition ${
                active
                  ? 'border-[#d4a853] bg-[#d4a853]/18 text-[#fff9ee] shadow-md'
                  : passed
                    ? 'border-[#34a87a]/45 bg-[#12221a]/85 text-[#c7f2df] hover:border-[#5ce0a8]'
                    : 'border-[#d4a853]/20 bg-[#17120e] text-[#bfb2a0] hover:border-[#d4a853]/45'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono-num text-xs font-black ${
                  active
                    ? 'bg-[#d4a853] text-[#17110c]'
                    : passed
                      ? 'bg-[#2a8660] text-[#fff]'
                      : 'border border-[#d4a853]/35 bg-[#120e0b] text-[#d4a853]'
                }`}
              >
                {passed ? '✓' : st.num}
              </span>
              <div className="min-w-0">
                <div className="font-display truncate text-xs font-bold sm:text-sm">{st.label}</div>
                <div className="truncate text-[10.5px] opacity-75">{st.short}</div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* =================================================================== */}
      {/* STAGE 1: SOUND BLIND-BOX AUDITION                                   */}
      {/* =================================================================== */}
      {stage === 'blindbox' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d4a853]/28 bg-[#18120e] px-5 py-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-display text-base font-bold text-[#f6efe2]">
                <Ear className="h-4 w-4 text-[#d4a853]" />
                第一步：先听声音，不看名字！选出最让你心动的音色盲盒
              </div>
              <p className="text-xs text-[#bfb2a0]">
                点开任意盲盒听一段 4 秒乐句，凭直觉点「超心动 ♥」或「还不错」。听完至少 2 个就能揭晓真身！
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-sm border border-[#d4a853]/30 bg-[#120e0b] px-2.5 py-1 font-mono-num text-xs text-[#e4c686]">
                已品鉴 {ratedCount} / 6
              </span>
              <button
                type="button"
                onClick={() => setBlindRevealed((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3.5 py-1.5 text-xs font-bold transition ${
                  blindRevealed
                    ? 'border border-[#d4a853]/45 bg-[#221912] text-[#f2d699]'
                    : ratedCount >= 2
                      ? 'bg-[#d4a853] text-[#17110c] hover:bg-[#e5be70]'
                      : 'border border-[#d4a853]/35 bg-[#1b140f] text-[#d6cab8] hover:border-[#d4a853]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {blindRevealed ? '恢复盲盒神秘模式' : '揭晓全部盲盒真身'}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {blindOrder.map((trackId, index) => {
              const spec = getMajorTrackById(trackId);
              const isPlaying = playingTrackId === trackId;
              const rating = input.blindRatings[trackId];
              return (
                <div
                  key={trackId}
                  className={`relative overflow-hidden rounded-xl border p-4 transition ${
                    rating === 'love'
                      ? 'border-[#d4a853] bg-gradient-to-br from-[#271c12] via-[#1c140e] to-[#16100c] shadow-[0_10px_28px_rgba(212,168,83,0.18)]'
                      : isPlaying
                        ? 'border-[#e4c686]/80 bg-[#221912]'
                        : 'border-[#d4a853]/22 bg-[#16110d] hover:border-[#d4a853]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-latin text-[11px] tracking-[0.2em] text-[#d4a853] uppercase">
                        Acoustic Blind Box #{index + 1}
                      </div>
                      <h4 className="font-display mt-0.5 text-lg font-bold text-[#f6efe2]">
                        {blindRevealed ? spec.name : `神秘声音盲盒 #${index + 1}`}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-[#b5a795]">
                        {blindRevealed ? `${spec.familyLabel} · ${spec.soundCharacter}` : '点击下方试听它的专属旋律'}
                      </p>
                    </div>

                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                        blindRevealed
                          ? 'border-[#d4a853]/60 bg-[#2a1d13] text-[#f2d699]'
                          : 'border-[#8f2026]/65 bg-[#8f2026]/85 text-[#f6e4c4]'
                      }`}
                    >
                      {blindRevealed ? <Music className="h-4 w-4" /> : <HelpCircle className="h-4 w-4" />}
                    </span>
                  </div>

                  {/* Live Acoustic Play Button + Animated Wave Bars */}
                  <div className="mt-4 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handlePlayBlindBox(trackId)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-bold transition ${
                        isPlaying
                          ? 'bg-[#8f2026] text-[#fff]'
                          : 'bg-[#d4a853] text-[#17110c] hover:bg-[#e5be70]'
                      }`}
                    >
                      {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {isPlaying ? '停止试听' : '点击听声音'}
                    </button>

                    <div className="flex h-7 flex-1 items-end gap-1 px-1" aria-hidden="true">
                      {[0.35, 0.72, 0.52, 0.95, 0.6, 0.85, 0.45, 0.78, 0.5].map((h, barIdx) => {
                        const dynamicH = isPlaying
                          ? 25 + ((barIdx * 19 + playingStepIdx * 31) % 72)
                          : Math.round(h * 32);
                        return (
                          <span
                            key={barIdx}
                            className={`flex-1 rounded-full transition-all duration-150 ${
                              isPlaying ? 'bg-[#e4c686]' : 'bg-[#d4a853]/25'
                            }`}
                            style={{ height: `${dynamicH}%` }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* 3 Instant Feeling Buttons */}
                  <div className="mt-4 grid grid-cols-3 gap-1.5 border-t border-[#d4a853]/15 pt-3">
                    <button
                      type="button"
                      onClick={() => handleRateBlindBox(trackId, 'love')}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-md border py-1.5 text-xs font-bold transition ${
                        rating === 'love'
                          ? 'border-[#e06d5b] bg-[#8f2026] text-[#fff]'
                          : 'border-[#d4a853]/20 bg-[#120e0b] text-[#d6cab8] hover:border-[#e06d5b]/60'
                      }`}
                    >
                      <Heart className="h-3.5 w-3.5" /> 超心动
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRateBlindBox(trackId, 'like')}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-md border py-1.5 text-xs font-semibold transition ${
                        rating === 'like'
                          ? 'border-[#d4a853] bg-[#d4a853]/25 text-[#fff6e5]'
                          : 'border-[#d4a853]/20 bg-[#120e0b] text-[#c2b5a3] hover:border-[#d4a853]/60'
                      }`}
                    >
                      <ThumbsUp className="h-3 w-3" /> 还不错
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRateBlindBox(trackId, 'pass')}
                      className={`cursor-pointer rounded-md border py-1.5 text-xs transition ${
                        rating === 'pass'
                          ? 'border-[#6f6355] bg-[#2a221c] text-[#dfd5c7]'
                          : 'border-[#d4a853]/15 bg-[#120e0b] text-[#958777] hover:border-[#6f6355]'
                      }`}
                    >
                      一般般
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => goToStage('result')}
              className="cursor-pointer text-xs text-[#b5a795] underline decoration-[#d4a853]/40 underline-offset-4 hover:text-[#f2d699]"
            >
              我心里已经有想学的乐器了，直接去选定 →
            </button>
            <button
              type="button"
              onClick={() => {
                setBlindRevealed(true);
                goToStage('tryout');
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#d4a853] px-5 py-2.5 text-sm font-bold text-[#17110c] shadow transition hover:bg-[#e6c072]"
            >
              下一步：揭晓并亲手试弹试唱 <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STAGE 2: HANDS-ON INTERACTIVE INSTRUMENT & VOCAL TRYOUT             */}
      {/* =================================================================== */}
      {stage === 'tryout' && (
        <section className="space-y-5">
          {/* Instrument Selector Strip (Favorites Highlighted First) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-base font-bold text-[#f6efe2]">
                第二步：切换不同乐器或声乐，亲手弹一弹、拨一拨、哼一哼！
              </div>
              <span className="text-xs text-[#a99b88]">
                建议至少亲手试玩 2 种你感兴趣的声音
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {tryoutOrder.map((t) => {
                const isActive = activeTryoutTrack === t.id;
                const isFav = input.blindRatings[t.id] === 'love';
                const plays = input.handsOnCounts[t.id] ?? 0;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      stopPhrasePlayback();
                      setActiveTryoutTrack(t.id);
                    }}
                    className={`relative cursor-pointer rounded-lg border px-3 py-2.5 text-left transition ${
                      isActive
                        ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#fff9ee] shadow'
                        : 'border-[#d4a853]/20 bg-[#16110d] text-[#cbbda9] hover:border-[#d4a853]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-sm font-bold">{t.name}</span>
                      {isFav && (
                        <span className="rounded-xs bg-[#8f2026] px-1.5 py-0.5 text-[9.5px] font-bold text-[#fff]">
                          ♥ 心动
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10.5px] text-[#9e907f]">
                      <span>{t.familyLabel.replace('主项', '')}</span>
                      {plays > 0 && <span className="text-[#7fe0b8]">已玩 {plays}次</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <InstrumentTryoutBench
            trackId={activeTryoutTrack}
            playCount={input.handsOnCounts[activeTryoutTrack] ?? 0}
            vocalTested={input.vocalMicTested}
            onPlayInteraction={handleHandsOnInteraction}
            onVocalTested={handleVocalTested}
          />

          {/* Compact Pedagogical Card for Active Instrument */}
          {(() => {
            const cur = getMajorTrackById(activeTryoutTrack);
            return (
              <div className="grid gap-3 rounded-xl border border-[#d4a853]/22 bg-[#140f0b] p-4 sm:grid-cols-3 text-xs">
                <div>
                  <div className="font-bold text-[#e4c686]">听感特色</div>
                  <p className="mt-1 leading-relaxed text-[#cfc2b0]">{cur.kidDescription}</p>
                </div>
                <div>
                  <div className="font-bold text-[#e4c686]">入门节奏</div>
                  <p className="mt-1 leading-relaxed text-[#cfc2b0]">{cur.difficultyCurve}</p>
                </div>
                <div>
                  <div className="font-bold text-[#e4c686]">在音枢怎么练</div>
                  <p className="mt-1 leading-relaxed text-[#cfc2b0]">{cur.conservatoryTip}</p>
                </div>
              </div>
            );
          })()}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goToStage('blindbox')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/35 bg-[#18120e] px-4 py-2 text-xs font-semibold text-[#d6cab8] hover:border-[#d4a853]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> 回到声音盲盒
            </button>
            <button
              type="button"
              onClick={() => goToStage('quiz')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#d4a853] px-5 py-2.5 text-sm font-bold text-[#17110c] shadow transition hover:bg-[#e6c072]"
            >
              下一步：3 道音乐小侦探问答 <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STAGE 3: 3 QUICK SCENARIO QUESTIONS + AGE / EXPERIENCE              */}
      {/* =================================================================== */}
      {stage === 'quiz' && (
        <section className="space-y-5">
          {/* Q1: Stage Role */}
          <div className="rounded-xl border border-[#d4a853]/28 bg-[#18120e] p-5 space-y-3">
            <div className="font-display text-base font-bold text-[#f6efe2]">
              问题 1 / 3 · 如果明天你要登上音乐厅舞台，你最想扮演哪一种角色？
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {STAGE_ROLE_OPTIONS.map((opt) => {
                const selected = input.stageRole === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, stageRole: opt.id }))}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#fff8ee] shadow'
                        : 'border-[#d4a853]/20 bg-[#120e0b] text-[#d6cab8] hover:border-[#d4a853]/55'
                    }`}
                  >
                    <span className="text-xl leading-none">{opt.emoji}</span>
                    <div className="space-y-0.5">
                      <div className="font-display text-sm font-bold">{opt.title}</div>
                      <p className="text-xs text-[#b5a795]">{opt.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Q2: Tactile Style */}
          <div className="rounded-xl border border-[#d4a853]/28 bg-[#18120e] p-5 space-y-3">
            <div className="font-display text-base font-bold text-[#f6efe2]">
              问题 2 / 3 · 你最喜欢哪种“发声手感”？
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {TACTILE_STYLE_OPTIONS.map((opt) => {
                const selected = input.tactileStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, tactileStyle: opt.id }))}
                    className={`cursor-pointer rounded-lg border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#fff8ee] shadow'
                        : 'border-[#d4a853]/20 bg-[#120e0b] text-[#d6cab8] hover:border-[#d4a853]/55'
                    }`}
                  >
                    <div className="font-display text-sm font-bold">{opt.title}</div>
                    <p className="mt-1 text-xs text-[#b5a795]">{opt.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Q3: Home Practicality */}
          <div className="rounded-xl border border-[#d4a853]/28 bg-[#18120e] p-5 space-y-3">
            <div className="font-display text-base font-bold text-[#f6efe2]">
              问题 3 / 3 · 你们家的练琴与起步条件，更接近哪一种？
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {HOME_FIT_OPTIONS.map((opt) => {
                const selected = input.homeFit === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, homeFit: opt.id }))}
                    className={`cursor-pointer rounded-lg border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#fff8ee] shadow'
                        : 'border-[#d4a853]/20 bg-[#120e0b] text-[#d6cab8] hover:border-[#d4a853]/55'
                    }`}
                  >
                    <div className="font-display text-sm font-bold">{opt.title}</div>
                    <p className="mt-1 text-xs text-[#b5a795]">{opt.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lightweight Age Band & Experience Profile */}
          <div className="grid gap-4 rounded-xl border border-[#d4a853]/22 bg-[#140f0b] p-4 md:grid-cols-2">
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#e4c686]">我的年龄段（用于适配练习节奏与护嗓提示）</div>
              <div className="flex flex-wrap gap-2">
                {AGE_BAND_OPTIONS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, ageBand: a.id }))}
                    className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs transition ${
                      input.ageBand === a.id
                        ? 'border-[#d4a853] bg-[#d4a853]/20 font-bold text-[#fff8ee]'
                        : 'border-[#d4a853]/20 bg-[#1b140f] text-[#bfb2a0]'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#e4c686]">我目前的音乐学习基础</div>
              <div className="flex flex-wrap gap-2">
                {EXPERIENCE_OPTIONS.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, experienceLevel: ex.id }))}
                    className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs transition ${
                      input.experienceLevel === ex.id
                        ? 'border-[#d4a853] bg-[#d4a853]/20 font-bold text-[#fff8ee]'
                        : 'border-[#d4a853]/20 bg-[#1b140f] text-[#bfb2a0]'
                    }`}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goToStage('tryout')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/35 bg-[#18120e] px-4 py-2 text-xs font-semibold text-[#d6cab8] hover:border-[#d4a853]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> 返回亲手试玩台
            </button>
            <button
              type="button"
              onClick={() => goToStage('result')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#d4a853] px-5 py-2.5 text-sm font-bold text-[#17110c] shadow transition hover:bg-[#e6c072]"
            >
              <Sparkles className="h-4 w-4" /> 生成我的专属主项匹配报告 <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STAGE 4: CONSERVATORY MATCH REPORT & FINAL WAX-SEAL CHOICE          */}
      {/* =================================================================== */}
      {stage === 'result' && (
        <section className="space-y-5">
          {/* Archival Parchment Match Card for Active Selection */}
          <div className="urtext-sheet rounded-xl border border-[#c9b898] p-6 shadow-[0_18px_46px_rgba(4,2,1,0.5)] space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#2b2017] pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-sm bg-[#8f2026] px-2 py-0.5 text-[11px] font-bold text-[#fff8ee]">
                    {activeResult.track.id === topMatch.track.id ? '🏆 AI 声学首选推荐' : '✨ 自主选定候选'}
                  </span>
                  <span className="font-latin text-xs tracking-[0.22em] text-[#6d5943] uppercase">
                    {activeResult.track.latinName}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-bold text-[#1d1713] sm:text-3xl">
                  {customMajorLabel.trim()
                    ? `${customMajorLabel.trim()}（归属 ${activeResult.track.familyLabel}）`
                    : `${activeResult.track.name} · ${activeResult.track.badge}`}
                </h3>
                <p className="text-sm text-[#4a3a2a]">{activeResult.track.tagline}</p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handlePlayBlindBox(activeResult.track.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#8f5a12]/50 bg-[#fffaf0] px-3 py-2 text-xs font-bold text-[#2b2017] hover:bg-[#f2e6d0]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#8f2026]" />
                  {playingTrackId === activeResult.track.id ? '停止试听' : '再听代表旋律'}
                </button>
                <div className="rounded-lg border border-[#c9b38f] bg-[#fffaf0] px-4 py-2 text-center">
                  <div className="text-[10.5px] font-semibold text-[#6d5943]">综合契合度</div>
                  <div className="font-mono-num text-2xl font-black text-[#8f2026]">
                    {activeResult.totalScore}%
                  </div>
                </div>
              </div>
            </div>

            {/* Personalized Reasons + 4-Factor Breakdown Bars */}
            <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
              <div className="space-y-3">
                <div className="font-display text-sm font-bold text-[#1d1713]">
                  为什么「{customMajorLabel.trim() || activeResult.track.name}」特别适合你？
                </div>
                <ul className="space-y-2 text-xs leading-relaxed text-[#3a2d22]">
                  {activeResult.reasons.map((reason, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1c694b]" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
                <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-3.5 text-xs leading-relaxed text-[#4a3a2a]">
                  <strong className="text-[#8f5a12]">音枢启蒙方案：</strong>
                  {activeResult.track.conservatoryTip}
                  <div className="mt-1 text-[11px] text-[#6d5943]">
                    📅 {activeResult.track.dailyPracticeHint}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-4 space-y-3">
                <div className="font-display text-xs font-bold text-[#5a4938]">四维互动声学匹配度</div>
                {(
                  [
                    { label: '盲听音色心动度', val: activeResult.breakdown.timbreScore, color: '#8f2026' },
                    { label: '亲手试玩互动度', val: activeResult.breakdown.handsOnScore, color: '#1c694b' },
                    { label: '舞台角色与手感契合', val: activeResult.breakdown.personalityScore, color: '#8f5a12' },
                    { label: '居家与起步适配度', val: activeResult.breakdown.practicalScore, color: '#2b547e' },
                  ] as const
                ).map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#3a2d22]">{bar.label}</span>
                      <span className="font-mono-num font-bold text-[#1d1713]">{bar.val}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#e6dac3]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${bar.val}%`, backgroundColor: bar.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {activeResult.vocalCareNotice && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#b84a54]/45 bg-[#fae8ea] px-4 py-3 text-xs leading-relaxed text-[#6b1a22]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8f2026]" />
                <span>{activeResult.vocalCareNotice}</span>
              </div>
            )}

            {/* Ceremonial Seal & Confirm Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#bfa989] bg-[#f1e5ce] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-bold text-[#2b2017]">
                  <span>小乐手昵称：</span>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={16}
                    placeholder="音枢小学员"
                    className="w-36 rounded-sm border border-[#8f5a12]/55 bg-[#fffaf0] px-2.5 py-1.5 text-xs font-bold text-[#1d1713] outline-none focus:border-[#8f2026]"
                  />
                </label>
                <span className="text-[11px] text-[#5a4938]">
                  以后随时可以在「选我的乐器」重新调整主项
                </span>
              </div>

              <button
                type="button"
                onClick={handleSealAndConfirm}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[#8f2026] px-6 py-2.5 text-sm font-bold text-[#fff8ee] shadow-md transition hover:bg-[#a62632]"
              >
                <Award className="h-4 w-4 text-[#f2d699]" />
                盖下火漆印章 · 选定「{customMajorLabel.trim() || activeResult.track.name}」
              </button>
            </div>
          </div>

          {/* All 6 Ranked Tracks — Free Student Override */}
          <div className="rounded-xl border border-[#d4a853]/28 bg-[#18120e] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-display text-sm font-bold text-[#f6efe2]">
                  最终决定权归你！点击任意卡片自由切换候选主项
                </div>
                <p className="text-xs text-[#a99b88]">
                  系统按你的盲听与互动表现排序如下，你也可以随心点击任何一种乐器或声乐查看并选定。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOtherPicker((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/40 bg-[#221912] px-3 py-1.5 text-xs font-semibold text-[#f2d699] hover:border-[#d4a853]"
              >
                <Compass className="h-3.5 w-3.5" />
                {showOtherPicker ? '收起其他乐器' : '我想选其他乐器（大提琴/二胡/琵琶等）'}
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {matches.map((m, idx) => {
                const selected = activeResultTrackId === m.track.id && !customMajorLabel.trim();
                return (
                  <button
                    key={m.track.id}
                    type="button"
                    onClick={() => {
                      setManualChosenTrack(m.track.id);
                      setCustomMajorLabel('');
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-left transition ${
                      selected
                        ? 'border-[#d4a853] bg-[#d4a853]/22 text-[#fff9ee] shadow'
                        : 'border-[#d4a853]/18 bg-[#120e0b] text-[#cfc2b0] hover:border-[#d4a853]/55'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-num text-[10.5px] font-bold text-[#d4a853]">
                          #{idx + 1}
                        </span>
                        <span className="font-display truncate text-sm font-bold">{m.track.name}</span>
                        {idx === 0 && (
                          <span className="rounded-xs bg-[#8f2026] px-1.5 py-0.5 text-[9.5px] text-[#fff]">
                            最佳匹配
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[#9e907f]">
                        {m.track.soundCharacter}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono-num text-sm font-black text-[#e4c686]">
                      {m.totalScore}%
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Extended Conservatory Instruments Picker */}
            {showOtherPicker && (
              <div className="rounded-lg border border-[#d4a853]/30 bg-[#120e0b] p-4 space-y-3">
                <div className="text-xs font-bold text-[#e4c686]">
                  其他常见器乐主项（系统会自动关联同门类听觉与视唱素养路径）：
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {OTHER_MAJOR_OPTIONS.map((other) => {
                    const selected = customMajorLabel === other.label;
                    return (
                      <button
                        key={other.id}
                        type="button"
                        onClick={() => {
                          setManualChosenTrack(other.linkedTrackId);
                          setCustomMajorLabel(other.label);
                        }}
                        className={`cursor-pointer rounded-md border p-2.5 text-left transition ${
                          selected
                            ? 'border-[#5ce0a8] bg-[#142c22] text-[#e6fff3]'
                            : 'border-[#d4a853]/20 bg-[#18120e] text-[#cfc2b0] hover:border-[#d4a853]/55'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{other.label}</span>
                          <span className="text-[10px] text-[#a99b88]">{other.familyLabel}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#9e907f]">{other.note}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goToStage('quiz')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/35 bg-[#18120e] px-4 py-2 text-xs font-semibold text-[#d6cab8] hover:border-[#d4a853]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> 修改小侦探问答
            </button>
            <div className="flex items-center gap-2 text-xs text-[#a99b88]">
              <UserRoundCheck className="h-4 w-4 text-[#d4a853]" />
              <span>选定后将自动适配你的每日任务与数字老师曲库</span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
