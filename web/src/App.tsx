import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpenCheck,
  Clapperboard,
  Compass,
  Ear,
  FlaskConical,
  Layers,
  Mic2,
  Music4,
  Radar,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
} from 'lucide-react';
import { LearningProfileDrawer } from './components/LearningProfileDrawer';
import { ParallaxShowcase, type LabTargetTab } from './components/ParallaxShowcase';
import { ParentDossierPanel } from './components/ParentDossierPanel';
import { ParentGateModal } from './components/ParentGateModal';
import { StudentDailyBanner } from './components/StudentDailyBanner';
import {
  isParentTab,
  resolveInitialAudienceState,
  type AudienceMode,
  type ParentTabId,
  type StudentTabId,
} from './engine/audienceMode';
import { pianoSynth, type AudioEngineStatus } from './engine/audioSynth';
import type { FollowAlongSessionReport } from './engine/followAlongEngine';
import type { SightSingingReport } from './engine/pitchDetector';
import {
  createEmptyProgressSnapshot,
  dismissOnboarding,
  isFirstTimeInstrumentOnboardingNeeded,
  loadStudentProgress,
  recordFollowAlongPractice,
  resolveMistakeEntry,
  saveSelectedMajor,
  saveStudentProgress,
  upsertMistakeEntry,
  type StudentProgressSnapshot,
} from './engine/studentProgressStore';
import {
  getDisplayMajorName,
  getMajorTrackById,
  type SelectedMajorProfile,
} from './engine/instrumentDiscoveryEngine';
import type { InstrumentMode } from './engine/teacherPlayerEngine';
import type { EnsembleMixState } from './engine/ensembleRulesEngine';
import { AdaptiveEarLab } from './modules/AdaptiveEarLab';
import { CurriculumExplorer } from './modules/CurriculumExplorer';
import { DigitalTeacherPlayer } from './modules/DigitalTeacherPlayer';
import { EnsembleMixerLab } from './modules/EnsembleMixerLab';
import { HarmonyAnatomyLab } from './modules/HarmonyAnatomyLab';
import { InstrumentDiscoveryLab } from './modules/InstrumentDiscoveryLab';
import { InteractiveVideoCourse } from './modules/InteractiveVideoCourse';
import { SightSingingLab } from './modules/SightSingingLab';
import { TalentAndRoiLab } from './modules/TalentAndRoiLab';
import type { StudentTelemetry } from './types/curriculum';

const STUDENT_TABS: Array<{ id: StudentTabId; label: string; shortDesc: string; icon: React.ReactNode }> = [
  {
    id: 'discover',
    label: '选我的乐器',
    shortDesc: '盲听试玩 · 互动选乐器/声乐',
    icon: <Compass className="h-4 w-4" />,
  },
  {
    id: 'course',
    label: '今日闯关课',
    shortDesc: '一二年级 48 节互动课',
    icon: <Clapperboard className="h-4 w-4" />,
  },
  {
    id: 'mixer',
    label: '合奏混音台',
    shortDesc: '组乐团拆声部 · 同步总谱',
    icon: <Layers className="h-4 w-4" />,
  },
  {
    id: 'teacher',
    label: '数字老师陪练',
    shortDesc: '钢/吉/小提琴 · AI 逐音跟奏',
    icon: <UserRoundCheck className="h-4 w-4" />,
  },
  {
    id: 'sight',
    label: '视唱练声台',
    shortDesc: '听基准音 · 练出不滑音好嗓子',
    icon: <Mic2 className="h-4 w-4" />,
  },
  {
    id: 'ear',
    label: '听音闯关室',
    shortDesc: '音程 · 和弦 · 调式趣味听辨',
    icon: <Ear className="h-4 w-4" />,
  },
];

const PARENT_TABS: Array<{ id: ParentTabId; label: string; shortDesc: string; icon: React.ReactNode }> = [
  {
    id: 'talent',
    label: '天赋雷达与双轨 ROI',
    shortDesc: '六维认知评估与新艺考综合分沙盘',
    icon: <Radar className="h-4 w-4" />,
  },
  {
    id: 'curriculum',
    label: '九年螺旋升学路线',
    shortDesc: 'G1–G9 附中轨 / 学霸双修轨考纲对标',
    icon: <Compass className="h-4 w-4" />,
  },
  {
    id: 'harmony',
    label: '作品与和声解剖室',
    shortDesc: '大师总谱对比与四声部规则校验',
    icon: <FlaskConical className="h-4 w-4" />,
  },
  {
    id: 'dossier',
    label: '学情档案与错题诊断',
    shortDesc: '48 课通关进度 · AI 跟奏记录与备份',
    icon: <BookOpenCheck className="h-4 w-4" />,
  },
];

export const App: React.FC = () => {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialView = params?.get('view') === 'lab' ? 'lab' : 'showcase';
  const explicitTabParam = params?.get('tab');
  const initialRoute = resolveInitialAudienceState(params?.get('mode'), explicitTabParam);
  const initialProgressSnapshot = loadStudentProgress();
  const initialStudentTab: StudentTabId =
    !explicitTabParam &&
    initialRoute.audience === 'student' &&
    isFirstTimeInstrumentOnboardingNeeded(initialProgressSnapshot)
      ? 'discover'
      : initialRoute.studentTab;

  const [viewMode, setViewMode] = useState<'showcase' | 'lab'>(initialView);
  const [audienceMode, setAudienceMode] = useState<AudienceMode>(initialRoute.audience);
  const [studentTab, setStudentTab] = useState<StudentTabId>(initialStudentTab);
  const [parentTab, setParentTab] = useState<ParentTabId>(initialRoute.parentTab);
  const [parentGateOpen, setParentGateOpen] = useState<boolean>(false);
  const [parentSessionUnlocked, setParentSessionUnlocked] = useState<boolean>(
    initialRoute.audience === 'parent',
  );
  const [pendingParentTab, setPendingParentTab] = useState<ParentTabId>('talent');

  const [audioStatus, setAudioStatus] = useState<AudioEngineStatus>(() => pianoSynth.getStatus());
  const [studentProgress, setStudentProgress] = useState<StudentProgressSnapshot>(
    initialProgressSnapshot,
  );
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [externalLessonRequest, setExternalLessonRequest] = useState<string | null>(null);
  const [pendingMixerSeed, setPendingMixerSeed] = useState<EnsembleMixState | null>(null);
  const [teacherInstrumentOverride, setTeacherInstrumentOverride] = useState<
    InstrumentMode | undefined
  >(undefined);

  useEffect(() => {
    const unsub = pianoSynth.subscribeStatus(setAudioStatus);
    void pianoSynth.preloadSamples();
    return unsub;
  }, []);

  const [telemetry, setTelemetry] = useState<StudentTelemetry>({
    sightSingingRmsCents: null,
    sightSingingGlideRate: null,
    sightSingingOnsetMs: null,
    sightSingingAttempts: 0,
    earAccuracyPct: null,
    earTotalAnswered: 0,
    earMasteryAvg: null,
    harmonyExperimentsRun: 0,
  });

  const requestParentMode = (targetParentTab: ParentTabId = 'talent', bypassGate = false) => {
    setViewMode('lab');
    if (bypassGate || parentSessionUnlocked) {
      setParentSessionUnlocked(true);
      setParentTab(targetParentTab);
      setAudienceMode('parent');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    setPendingParentTab(targetParentTab);
    setParentGateOpen(true);
  };

  const handleEnterLab = (tab: LabTargetTab = 'course') => {
    if (isParentTab(tab)) {
      // Entering directly from the Brand Showcase manifesto grants instant Parent Portal access
      requestParentMode(tab, true);
      return;
    }
    const targetStudentTab: StudentTabId =
      tab === 'course' && isFirstTimeInstrumentOnboardingNeeded(studentProgress)
        ? 'discover'
        : tab;
    setStudentTab(targetStudentTab);
    setAudienceMode('student');
    setViewMode('lab');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleBackToShowcase = () => {
    setViewMode('showcase');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleJumpFromCourse = (target: 'sight' | 'ear' | 'curriculum' | 'teacher') => {
    if (target === 'curriculum') {
      requestParentMode('curriculum', false);
      return;
    }
    setAudienceMode('student');
    setStudentTab(target);
  };

  const handleSightReport = (report: SightSingingReport) => {
    setTelemetry((prev) => ({
      ...prev,
      sightSingingRmsCents: report.rmsCentsError,
      sightSingingGlideRate: report.glideRatePct,
      sightSingingOnsetMs: report.avgAbsOnsetMs,
      sightSingingAttempts: prev.sightSingingAttempts + 1,
    }));
  };

  const handleEarTelemetry = (stats: { accuracyPct: number; totalAnswered: number; masteryAvg: number }) => {
    setTelemetry((prev) => ({
      ...prev,
      earAccuracyPct: stats.accuracyPct,
      earTotalAnswered: stats.totalAnswered,
      earMasteryAvg: stats.masteryAvg,
    }));
  };

  const handleHarmonyExperiment = () => {
    setTelemetry((prev) => ({
      ...prev,
      harmonyExperimentsRun: prev.harmonyExperimentsRun + 1,
    }));
  };

  const handleCourseTelemetry = (jndCents: number, radarPitchScore: number) => {
    setTelemetry((prev) => ({
      ...prev,
      sightSingingRmsCents: prev.sightSingingRmsCents ?? Math.min(25, Math.round(jndCents * 0.5)),
      sightSingingAttempts: prev.sightSingingAttempts + 1,
      earAccuracyPct: prev.earAccuracyPct ?? radarPitchScore,
      earTotalAnswered: prev.earTotalAnswered + 6,
    }));
  };

  const handlePracticeReport = (report: FollowAlongSessionReport) => {
    setStudentProgress((prev) => {
      let next = recordFollowAlongPractice(prev, {
        programId: report.programId,
        programTitle: report.programTitle,
        instrument: report.instrument,
        overallScore: report.overallScore,
        pitchScore: report.pitchScore,
        rhythmScore: report.rhythmScore,
        avgAbsCents: report.avgAbsCents,
      });
      if (report.overallScore < 85 && report.weakestMeasure) {
        next = upsertMistakeEntry(next, {
          id: `follow-${report.programId}-m${report.weakestMeasure}`,
          category: 'fingering',
          label: `${report.programTitle} 第 ${report.weakestMeasure} 小节跟奏薄弱`,
          detail: `实测均差 ±${report.avgAbsCents}¢ · 节奏 ±${report.avgAbsTimingMs}ms，建议 0.5x 慢速定格复练`,
        });
      }
      return next;
    });
    setTelemetry((prev) => ({
      ...prev,
      sightSingingRmsCents: report.avgAbsCents,
      sightSingingAttempts: prev.sightSingingAttempts + 1,
    }));
  };

  const jumpStudentToLesson = (lessonKey: string) => {
    setExternalLessonRequest(lessonKey);
    setAudienceMode('student');
    setStudentTab('course');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jumpStudentToTeacher = () => {
    setAudienceMode('student');
    setStudentTab('teacher');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jumpStudentToDiscovery = () => {
    setAudienceMode('student');
    setStudentTab('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmMajor = (profile: SelectedMajorProfile, nextStudentName?: string) => {
    setStudentProgress((prev) => saveSelectedMajor(prev, profile, nextStudentName));
    const track = getMajorTrackById(profile.trackId);
    setTeacherInstrumentOverride(track.teacherInstrumentMode);
  };

  const handleSkipOnboarding = () => {
    setStudentProgress((prev) => dismissOnboarding(prev));
    setStudentTab('course');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const preferredTeacherInstrument: InstrumentMode | undefined =
    teacherInstrumentOverride ??
    (studentProgress.selectedMajor
      ? getMajorTrackById(studentProgress.selectedMajor.trackId).teacherInstrumentMode
      : undefined);

  const selectedMajorLabel = studentProgress.selectedMajor
    ? getDisplayMajorName(studentProgress.selectedMajor)
    : null;
  const needsFirstTimeOnboarding = isFirstTimeInstrumentOnboardingNeeded(studentProgress);

  if (viewMode === 'showcase') {
    return <ParallaxShowcase onEnterLab={handleEnterLab} />;
  }

  const completedTotal = Object.keys(studentProgress.completedLessons).length;
  const isParent = audienceMode === 'parent';

  return (
    <div className="lab-studio-surface min-h-screen flex flex-col text-[#f4ede1]">
      {/* Role-Dedicated Header: Clean Student Studio vs Archival Parent Portal */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isParent
            ? 'border-[#b84a54]/35 bg-[#191010]/94'
            : 'border-[#d4a853]/22 bg-[#14100d]/92'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand + Mode Identity */}
            <div className="flex items-center gap-3">
              {isParent ? (
                <button
                  type="button"
                  onClick={() => {
                    setAudienceMode('student');
                    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-3.5 py-2 text-xs font-bold tracking-wider text-[#17110c] shadow transition hover:bg-[#e6c072]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  返回孩子学习台
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleBackToShowcase}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/30 bg-[#1c1612] px-2.5 py-2 text-xs font-medium text-[#d6cab8] transition hover:border-[#d4a853] hover:text-[#f5eee2]"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#d4a853]" />
                  首页
                </button>
              )}

              <div
                className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                  isParent
                    ? 'border-[#b84a54]/55 bg-gradient-to-br from-[#8f2026]/40 to-[#2b1517] text-[#f2d699]'
                    : 'border-[#d4a853]/40 bg-gradient-to-br from-[#d4a853]/20 to-[#4a2b14]/30 text-[#e4c686]'
                }`}
              >
                {isParent ? <ShieldCheck className="h-5 w-5" /> : <Music4 className="h-5 w-5" />}
              </div>

              <div>
                <div className="flex items-baseline gap-2.5">
                  <h1 className="font-display text-lg font-bold tracking-[0.12em] text-[#f5eee2]">
                    {isParent ? '音枢 · 家长与成长评估中心' : '音枢小乐手工作台'}
                  </h1>
                  <span className="hidden font-latin text-xs tracking-[0.22em] text-[#d4a853] uppercase sm:inline">
                    {isParent ? 'Parent & Conservatory Portal' : 'OpusCore Studio'}
                  </span>
                </div>
                <p className="text-xs text-[#b5a795]">
                  {isParent
                    ? '六维天赋雷达 · 九年升学螺旋路线 · 新艺考双轨 ROI 沙盘与学情备份'
                    : '每天 15 分钟 · 听讲闯关、真声乐器跟奏与零滑音视唱练耳'}
                </p>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Acoustic Sample Engine Indicator */}
              <span
                className={`hidden items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] xl:inline-flex ${
                  audioStatus.ready
                    ? 'border-[#34a87a]/45 bg-[#14261e]/80 text-[#b4ebd1]'
                    : 'border-[#d4a853]/30 bg-[#1d1610] text-[#e4c686]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    audioStatus.ready ? 'bg-[#5ce0a8]' : 'animate-pulse bg-[#d4a853]'
                  }`}
                />
                {audioStatus.ready
                  ? '钢琴 · 吉他 · 小提琴真声就绪'
                  : `真声加载中 (${audioStatus.pianoLoaded + audioStatus.guitarLoaded + audioStatus.violinLoaded}/${audioStatus.pianoTotal + audioStatus.guitarTotal + audioStatus.violinTotal})`}
              </span>

              <button
                type="button"
                onClick={() => pianoSynth.setReverbEnabled(!audioStatus.reverbEnabled)}
                title="切换音乐厅立体声混响"
                className={`hidden cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-1 text-[11px] font-medium transition md:inline-flex ${
                  audioStatus.reverbEnabled
                    ? 'border-[#d4a853]/45 bg-[#241b13] text-[#f2d699]'
                    : 'border-[#d4a853]/20 bg-[#14100d] text-[#8f8272]'
                }`}
              >
                <Sparkles className="h-3 w-3 text-[#d4a853]" />
                混响：{audioStatus.reverbEnabled ? '开' : '关'}
              </button>

              {!isParent ? (
                <>
                  <button
                    type="button"
                    onClick={() => setStudentTab('discover')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-semibold transition ${
                      selectedMajorLabel
                        ? 'border-[#34a87a]/45 bg-[#12261e] text-[#b4ebd1] hover:border-[#5ce0a8]'
                        : 'border-[#d4a853]/65 bg-[#2a1f13] text-[#f6d992] hover:bg-[#d4a853] hover:text-[#17110c]'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    {selectedMajorLabel ? `主项：${selectedMajorLabel}` : '选我的乐器'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#221912] px-3 py-1.5 text-xs font-semibold text-[#f2d699] transition hover:border-[#d4a853]"
                  >
                    <Award className="h-3.5 w-3.5 text-[#d4a853]" />
                    我的印章 ({completedTotal}/48)
                  </button>
                  <button
                    type="button"
                    onClick={() => requestParentMode('talent', false)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#b84a54]/55 bg-[#291517] px-3 py-1.5 text-xs font-semibold text-[#f8d7da] transition hover:border-[#d4a853] hover:text-[#fff]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#e898a2]" />
                    家长中心
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleBackToShowcase}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/35 bg-[#221717] px-3 py-1.5 text-xs font-medium text-[#e5dac9] hover:border-[#d4a853]"
                >
                  浏览品牌理念长卷
                </button>
              )}
            </div>
          </div>

          {/* Focused Navigation Bar (Student Studio OR Parent Portal — never mixed!) */}
          {!isParent ? (
            <nav className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6" aria-label="孩子学习工作台">
              {STUDENT_TABS.map((tab) => {
                const isActive = studentTab === tab.id;
                const isDiscoverHighlight = tab.id === 'discover' && !selectedMajorLabel;
                const dynamicDesc =
                  tab.id === 'discover' && selectedMajorLabel
                    ? `已选：${selectedMajorLabel} · 可随时调整`
                    : tab.shortDesc;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStudentTab(tab.id)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left transition ${
                      isActive
                        ? 'border-[#d4a853]/80 bg-[#d4a853]/18 text-[#fff9ee] shadow-md shadow-black/40'
                        : isDiscoverHighlight
                          ? 'border-[#d4a853]/55 bg-[#241b12]/92 text-[#f6e3be] hover:border-[#d4a853]'
                          : 'border-[#d4a853]/18 bg-[#1a1410]/85 text-[#c9bcab] hover:border-[#d4a853]/45 hover:bg-[#221a15]'
                    }`}
                  >
                    <span className={isActive || isDiscoverHighlight ? 'text-[#e4c686]' : 'text-[#9d8f7e]'}>
                      {tab.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display truncate text-sm font-bold tracking-wide">
                          {tab.label}
                        </span>
                        {isDiscoverHighlight && (
                          <span className="shrink-0 rounded-xs bg-[#8f2026] px-1.5 py-0.5 text-[9.5px] font-bold text-[#fff]">
                            新手
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[11px] text-[#a99b88]">{dynamicDesc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4" aria-label="家长评估与规划工作台">
              {PARENT_TABS.map((tab) => {
                const isActive = parentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setParentTab(tab.id)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left transition ${
                      isActive
                        ? 'border-[#d4a853]/80 bg-[#8f2026]/35 text-[#fff9ee] shadow-md shadow-black/40'
                        : 'border-[#b84a54]/25 bg-[#201414]/85 text-[#d6c2c4] hover:border-[#d4a853]/50 hover:bg-[#291a1a]'
                    }`}
                  >
                    <span className={isActive ? 'text-[#f2d699]' : 'text-[#c9969b]'}>{tab.icon}</span>
                    <div className="min-w-0">
                      <div className="font-display truncate text-sm font-bold tracking-wide">{tab.label}</div>
                      <div className="truncate text-[11px] text-[#bfa9ab]">{tab.shortDesc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </header>

      {/* Main Active Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {!isParent ? (
          <>
            {studentTab === 'discover' && (
              <InstrumentDiscoveryLab
                studentName={studentProgress.studentName}
                existingMajor={studentProgress.selectedMajor}
                isFirstTimeOnboarding={needsFirstTimeOnboarding}
                onConfirmMajor={handleConfirmMajor}
                onSkipOnboarding={handleSkipOnboarding}
                onLaunchAfterSelect={(target, teacherInst) => {
                  if (teacherInst) {
                    setTeacherInstrumentOverride(teacherInst);
                  }
                  setStudentTab(target);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
            {studentTab === 'course' && (
              <>
                <StudentDailyBanner
                  progress={studentProgress}
                  onStartLesson={(lessonKey) => {
                    setExternalLessonRequest(lessonKey);
                    document
                      .getElementById('student-course-theatre')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  onStartTeacherPractice={() => setStudentTab('teacher')}
                  onStartSightSinging={() => setStudentTab('sight')}
                  onOpenInstrumentDiscovery={() => setStudentTab('discover')}
                  onOpenSeals={() => setProfileOpen(true)}
                />
                <div id="student-course-theatre">
                  <InteractiveVideoCourse
                    onCourseTelemetry={handleCourseTelemetry}
                    onJumpToLab={handleJumpFromCourse}
                    onSendMelodyToMixer={(mix) => {
                      setPendingMixerSeed(mix);
                      setAudienceMode('student');
                      setStudentTab('mixer');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    externalLessonKey={externalLessonRequest}
                    completedLessonKeys={Object.keys(studentProgress.completedLessons)}
                    onLessonCompleted={(rec) => {
                      setStudentProgress((prev) => {
                        const updated = {
                          ...prev,
                          completedLessons: {
                            ...prev.completedLessons,
                            [rec.lessonKey]: { ...rec, completedAt: new Date().toISOString() },
                          },
                          totalPracticeMinutes: prev.totalPracticeMinutes + 15,
                          updatedAt: new Date().toISOString(),
                        };
                        saveStudentProgress(updated);
                        return updated;
                      });
                    }}
                  />
                </div>
              </>
            )}
            {studentTab === 'mixer' && (
              <EnsembleMixerLab
                completedLessonKeys={Object.keys(studentProgress.completedLessons)}
                initialMixOverride={pendingMixerSeed}
                onConsumeMixOverride={() => setPendingMixerSeed(null)}
                onJumpToSight={() => {
                  setStudentTab('sight');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onJumpToTeacher={() => {
                  setStudentTab('teacher');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onExperimentRun={handleHarmonyExperiment}
              />
            )}
            {studentTab === 'teacher' && (
              <DigitalTeacherPlayer
                preferredInstrument={preferredTeacherInstrument}
                onPracticeReport={handlePracticeReport}
              />
            )}
            {studentTab === 'sight' && <SightSingingLab onReportGenerated={handleSightReport} />}
            {studentTab === 'ear' && <AdaptiveEarLab onTelemetryUpdate={handleEarTelemetry} />}
          </>
        ) : (
          <>
            {parentTab === 'talent' && <TalentAndRoiLab telemetry={telemetry} />}
            {parentTab === 'curriculum' && <CurriculumExplorer />}
            {parentTab === 'harmony' && <HarmonyAnatomyLab onExperimentRun={handleHarmonyExperiment} />}
            {parentTab === 'dossier' && (
              <ParentDossierPanel
                progress={studentProgress}
                onRenameStudent={(nextName) => {
                  setStudentProgress((prev) => {
                    const updated = { ...prev, studentName: nextName, updatedAt: new Date().toISOString() };
                    saveStudentProgress(updated);
                    return updated;
                  });
                }}
                onResolveMistake={(id) => setStudentProgress((prev) => resolveMistakeEntry(prev, id))}
                onAssignLessonToStudent={jumpStudentToLesson}
                onAssignTeacherToStudent={jumpStudentToTeacher}
                onAssignDiscoveryToStudent={jumpStudentToDiscovery}
                onResetProgress={() => {
                  const fresh = createEmptyProgressSnapshot();
                  saveStudentProgress(fresh);
                  setStudentProgress(fresh);
                  setTeacherInstrumentOverride(undefined);
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Student Seal & Mistake Drawer (safe: destructive reset hidden in Student Mode) */}
      <LearningProfileDrawer
        open={profileOpen}
        progress={studentProgress}
        allowReset={false}
        onClose={() => setProfileOpen(false)}
        onResolveMistake={(id) => setStudentProgress((prev) => resolveMistakeEntry(prev, id))}
        onJumpToLesson={jumpStudentToLesson}
        onJumpToTeacher={jumpStudentToTeacher}
        onJumpToDiscovery={jumpStudentToDiscovery}
        onOpenParentPortal={() => requestParentMode('dossier', false)}
        onResetProgress={() => {
          const fresh = createEmptyProgressSnapshot();
          saveStudentProgress(fresh);
          setStudentProgress(fresh);
          setTeacherInstrumentOverride(undefined);
        }}
      />

      {/* Lightweight 1-Second Soft Parent Gate */}
      <ParentGateModal
        open={parentGateOpen}
        onClose={() => setParentGateOpen(false)}
        onUnlocked={() => {
          setParentGateOpen(false);
          setParentSessionUnlocked(true);
          setParentTab(pendingParentTab);
          setAudienceMode('parent');
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
      />

      {/* Conservatory Footer */}
      <footer className="border-t border-[#d4a853]/15 bg-[#0e0b09] py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-[#8f8272] sm:px-6">
          <span>
            {isParent
              ? '音枢家长评估中心 · 对标教育部省统考与央/上音附小附中标准'
              : '音枢小乐手工作台 · 用科学听觉与真声乐器，陪你练出专业好耳朵'}
          </span>
          <span>
            {isParent
              ? '数据同源：curriculum-graph.json / grade1-lessons.json / grade2-lessons.json'
              : '一二年级全部 48 课与 576 段录音室配音已就绪'}
          </span>
        </div>
      </footer>
    </div>
  );
};

export default App;
