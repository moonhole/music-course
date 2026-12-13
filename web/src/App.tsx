import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  Clapperboard,
  Compass,
  Ear,
  FlaskConical,
  Mic2,
  Music4,
  Radar,
  Sparkles,
  UserRoundCheck,
} from 'lucide-react';
import { LearningProfileDrawer } from './components/LearningProfileDrawer';
import { ParallaxShowcase, type LabTargetTab } from './components/ParallaxShowcase';
import { pianoSynth, type AudioEngineStatus } from './engine/audioSynth';
import type { FollowAlongSessionReport } from './engine/followAlongEngine';
import type { SightSingingReport } from './engine/pitchDetector';
import {
  createEmptyProgressSnapshot,
  loadStudentProgress,
  recordFollowAlongPractice,
  resolveMistakeEntry,
  saveStudentProgress,
  upsertMistakeEntry,
  type StudentProgressSnapshot,
} from './engine/studentProgressStore';
import { AdaptiveEarLab } from './modules/AdaptiveEarLab';
import { CurriculumExplorer } from './modules/CurriculumExplorer';
import { DigitalTeacherPlayer } from './modules/DigitalTeacherPlayer';
import { HarmonyAnatomyLab } from './modules/HarmonyAnatomyLab';
import { InteractiveVideoCourse } from './modules/InteractiveVideoCourse';
import { SightSingingLab } from './modules/SightSingingLab';
import { TalentAndRoiLab } from './modules/TalentAndRoiLab';
import type { StudentTelemetry } from './types/curriculum';

const TABS: Array<{ id: LabTargetTab; label: string; shortDesc: string; icon: React.ReactNode }> = [
  {
    id: 'course',
    label: '一二年级互动课',
    shortDesc: 'G1–G2 共 48 课全开放',
    icon: <Clapperboard className="h-4 w-4" />,
  },
  {
    id: 'teacher',
    label: '数字老师播放器',
    shortDesc: '钢/吉/小提琴 · AI跟奏',
    icon: <UserRoundCheck className="h-4 w-4" />,
  },
  {
    id: 'curriculum',
    label: '九年螺旋图谱',
    shortDesc: '双轨分流与考纲对标',
    icon: <Compass className="h-4 w-4" />,
  },
  {
    id: 'sight',
    label: 'AI 视唱评测室',
    shortDesc: 'YIN 音准与滑音预警',
    icon: <Mic2 className="h-4 w-4" />,
  },
  {
    id: 'ear',
    label: '自适应练耳室',
    shortDesc: 'BKT 与混淆矩阵靶向',
    icon: <Ear className="h-4 w-4" />,
  },
  {
    id: 'harmony',
    label: '和声与作品解剖',
    shortDesc: '大谱表红笔与总谱对比',
    icon: <FlaskConical className="h-4 w-4" />,
  },
  {
    id: 'talent',
    label: '天赋雷达与 ROI',
    shortDesc: '新艺考综合分沙盘',
    icon: <Radar className="h-4 w-4" />,
  },
];

export const App: React.FC = () => {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialView = params?.get('view') === 'lab' ? 'lab' : 'showcase';
  const tabParam = params?.get('tab') as LabTargetTab | null;
  const validTabs: LabTargetTab[] = ['course', 'teacher', 'curriculum', 'sight', 'ear', 'harmony', 'talent'];
  const initialTab: LabTargetTab = tabParam && validTabs.includes(tabParam) ? tabParam : 'course';

  const [viewMode, setViewMode] = useState<'showcase' | 'lab'>(initialView);
  const [activeTab, setActiveTab] = useState<LabTargetTab>(initialTab);
  const [audioStatus, setAudioStatus] = useState<AudioEngineStatus>(() => pianoSynth.getStatus());
  const [studentProgress, setStudentProgress] = useState<StudentProgressSnapshot>(() =>
    loadStudentProgress(),
  );
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [externalLessonRequest, setExternalLessonRequest] = useState<string | null>(null);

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

  const handleEnterLab = (tab: LabTargetTab = 'course') => {
    setActiveTab(tab);
    setViewMode('lab');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleBackToShowcase = () => {
    setViewMode('showcase');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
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

  if (viewMode === 'showcase') {
    return <ParallaxShowcase onEnterLab={handleEnterLab} />;
  }

  return (
    <div className="lab-studio-surface min-h-screen flex flex-col text-[#f4ede1]">
      {/* Unified Warm Conservatory Walnut & Brushed Brass Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[#d4a853]/20 bg-[#14100d]/92 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={handleBackToShowcase}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/35 bg-[#1c1612] px-3 py-2 text-xs font-medium tracking-wider text-[#e5dac9] transition hover:border-[#d4a853] hover:text-[#f5eee2]"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#d4a853]" />
                返回艺术长卷
              </button>

              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#d4a853]/40 bg-gradient-to-br from-[#d4a853]/20 to-[#4a2b14]/30 text-[#e4c686]">
                <Music4 className="h-5 w-5" />
              </div>

              <div>
                <div className="flex items-baseline gap-2.5">
                  <h1 className="font-display text-lg font-bold tracking-[0.14em] text-[#f5eee2]">
                    音枢声学实验室
                  </h1>
                  <span className="font-latin text-xs tracking-[0.22em] text-[#d4a853] uppercase">
                    OpusCore Conservatory
                  </span>
                </div>
                <p className="text-xs text-[#b5a795]">
                  中国大陆小初专业音乐素养底座、互动讲解剧场与新艺考双轨实训台
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-3 text-xs text-[#b5a795] md:flex">
              <span
                className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] ${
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
                  ? 'Yamaha C5 钢琴 · 吉他 · 独奏小提琴真声就绪'
                  : `真声采样预载中 (${audioStatus.pianoLoaded + audioStatus.guitarLoaded + audioStatus.violinLoaded}/${audioStatus.pianoTotal + audioStatus.guitarTotal + audioStatus.violinTotal})`}
              </span>
              <button
                type="button"
                onClick={() => pianoSynth.setReverbEnabled(!audioStatus.reverbEnabled)}
                title="切换木质独奏厅立体声卷积混响"
                className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-1 text-[11px] font-medium transition ${
                  audioStatus.reverbEnabled
                    ? 'border-[#d4a853]/50 bg-[#241b13] text-[#f2d699]'
                    : 'border-[#d4a853]/20 bg-[#14100d] text-[#8f8272]'
                }`}
              >
                <Sparkles className="h-3 w-3 text-[#d4a853]" />
                音乐厅混响：{audioStatus.reverbEnabled ? '开' : '关'}
              </button>
              <span className="h-3.5 w-px bg-[#d4a853]/25" />
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#221912] px-2.5 py-1 text-[11px] font-semibold text-[#f2d699] transition hover:border-[#d4a853]"
              >
                <BookOpenCheck className="h-3.5 w-3.5 text-[#d4a853]" />
                档案与错题 ({Object.keys(studentProgress.completedLessons).length}/48)
              </button>
            </div>
          </div>

          {/* 7 Conservatory Studio Tabs */}
          <nav className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" aria-label="核心教学工作台">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition ${
                    isActive
                      ? 'border-[#d4a853]/75 bg-[#d4a853]/15 text-[#f5eee2] shadow-md shadow-black/40'
                      : 'border-[#d4a853]/15 bg-[#1a1410]/80 text-[#c9bcab] hover:border-[#d4a853]/40 hover:bg-[#221a15]'
                  }`}
                >
                  <span className={isActive ? 'text-[#e4c686]' : 'text-[#9d8f7e]'}>{tab.icon}</span>
                  <div className="min-w-0">
                    <div className="font-display truncate text-xs font-bold tracking-wide">{tab.label}</div>
                    <div className="truncate text-[10px] text-[#9e907f]">{tab.shortDesc}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Active Lab Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'course' && (
          <InteractiveVideoCourse
            onCourseTelemetry={handleCourseTelemetry}
            onJumpToLab={(t) => setActiveTab(t)}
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
        )}
        {activeTab === 'teacher' && (
          <DigitalTeacherPlayer onPracticeReport={handlePracticeReport} />
        )}
        {activeTab === 'curriculum' && <CurriculumExplorer />}
        {activeTab === 'sight' && <SightSingingLab onReportGenerated={handleSightReport} />}
        {activeTab === 'ear' && <AdaptiveEarLab onTelemetryUpdate={handleEarTelemetry} />}
        {activeTab === 'harmony' && <HarmonyAnatomyLab onExperimentRun={handleHarmonyExperiment} />}
        {activeTab === 'talent' && <TalentAndRoiLab telemetry={telemetry} />}
      </main>

      <LearningProfileDrawer
        open={profileOpen}
        progress={studentProgress}
        onClose={() => setProfileOpen(false)}
        onResolveMistake={(id) => setStudentProgress((prev) => resolveMistakeEntry(prev, id))}
        onJumpToLesson={(lessonKey) => {
          setExternalLessonRequest(lessonKey);
          setActiveTab('course');
        }}
        onJumpToTeacher={() => setActiveTab('teacher')}
        onResetProgress={() => {
          const fresh = createEmptyProgressSnapshot();
          saveStudentProgress(fresh);
          setStudentProgress(fresh);
        }}
      />

      {/* Conservatory Footer */}
      <footer className="border-t border-[#d4a853]/15 bg-[#0e0b09] py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-[#8f8272] sm:px-6">
          <span>音枢 OpusCore Conservatory - 以严密认知与声学科学重塑中国小初专业音乐教育</span>
          <span>数据同源：data/curriculum-graph.json & grade1-lessons.json · 完整白皮书见 docs/</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
