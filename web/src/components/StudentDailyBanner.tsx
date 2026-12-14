import React from 'react';
import { Award, ChevronRight, Compass, Flame, Mic2, Music, Sparkles } from 'lucide-react';
import { getDisplayMajorName, getMajorTrackById } from '../engine/instrumentDiscoveryEngine';
import {
  computeNextRecommendation,
  type StudentProgressSnapshot,
} from '../engine/studentProgressStore';

interface StudentDailyBannerProps {
  progress: StudentProgressSnapshot;
  onStartLesson: (lessonKey: string) => void;
  onStartTeacherPractice: () => void;
  onStartSightSinging?: () => void;
  onOpenInstrumentDiscovery: () => void;
  onOpenSeals: () => void;
}

/**
 * Warm, jargon-free Student Daily Quest Header shown in Student Mode.
 * Gives 6–12 year-old learners an immediate "Next Lesson ->" anchor, chosen-instrument identity,
 * and visible seal collection progress.
 */
export const StudentDailyBanner: React.FC<StudentDailyBannerProps> = ({
  progress,
  onStartLesson,
  onStartTeacherPractice,
  onStartSightSinging,
  onOpenInstrumentDiscovery,
  onOpenSeals,
}) => {
  const g1Done = Object.values(progress.completedLessons).filter((l) => l.grade === 'G1').length;
  const g2Done = Object.values(progress.completedLessons).filter((l) => l.grade === 'G2').length;
  const totalDone = g1Done + g2Done;
  const activeMistakes = progress.mistakeBank.filter((m) => !m.resolved).length;
  const rec = computeNextRecommendation(progress);
  const majorName = progress.selectedMajor ? getDisplayMajorName(progress.selectedMajor) : null;
  const majorTrack = progress.selectedMajor
    ? getMajorTrackById(progress.selectedMajor.trackId)
    : null;
  const isVocalMajor = progress.selectedMajor?.trackId === 'vocal';

  return (
    <section
      aria-label="今日音乐闯关任务"
      className="mb-5 rounded-xl border border-[#d4a853]/35 bg-gradient-to-r from-[#1c150f] via-[#221911] to-[#17120e] px-5 py-4 shadow-[0_10px_28px_rgba(4,2,1,0.45)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Personal Greeting + Major Badge + Next Quest CTA */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-sm bg-[#d4a853]/18 px-2 py-0.5 font-display font-bold text-[#f2d699]">
              <Sparkles className="h-3.5 w-3.5 text-[#d4a853]" />
              {progress.studentName} 的今日音乐任务
            </span>
            {majorName ? (
              <button
                type="button"
                onClick={onOpenInstrumentDiscovery}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/45 bg-[#12261e] px-2 py-0.5 text-[11px] font-semibold text-[#b4ebd1] transition hover:border-[#5ce0a8]"
                title="查看或更换我的主项乐器 / 声乐"
              >
                <Compass className="h-3 w-3 text-[#5ce0a8]" />
                我的主项：{majorName}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenInstrumentDiscovery}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#d4a853]/65 bg-[#2a1f13] px-2.5 py-0.5 text-[11px] font-bold text-[#f6d992] transition hover:bg-[#d4a853] hover:text-[#17110c]"
              >
                <Compass className="h-3 w-3" />
                还没选主项？2 分钟互动挑选乐器 / 声乐 →
              </button>
            )}
            <span className="text-[#b5a795]">每天 15 分钟 · 听讲闯关 + 专业实训</span>
            {activeMistakes > 0 && (
              <button
                type="button"
                onClick={onOpenSeals}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#e06d5b]/45 bg-[#2a1515] px-2 py-0.5 text-[11px] font-semibold text-[#f8c1c7] hover:border-[#e06d5b]"
              >
                <Flame className="h-3 w-3" /> {activeMistakes} 个小难题待复习
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-base font-bold text-[#f8f1e5] sm:text-lg">
              {rec.headline}
            </h2>
            <button
              type="button"
              onClick={() => {
                if (rec.targetTab === 'course' && rec.targetLessonKey) {
                  onStartLesson(rec.targetLessonKey);
                } else {
                  onStartTeacherPractice();
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm bg-[#d4a853] px-3.5 py-1.5 text-xs font-bold text-[#17110c] shadow hover:bg-[#e6c072]"
            >
              马上开始 <ChevronRight className="h-3.5 w-3.5" />
            </button>
            {isVocalMajor && onStartSightSinging ? (
              <button
                type="button"
                onClick={onStartSightSinging}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d96b78]/50 bg-[#251316] px-3 py-1.5 text-xs font-semibold text-[#f8d7da] hover:border-[#d4a853] hover:text-[#fff]"
              >
                <Mic2 className="h-3.5 w-3.5 text-[#e898a2]" />
                去视唱台练好嗓子
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartTeacherPractice}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/40 bg-[#15100c] px-3 py-1.5 text-xs font-semibold text-[#e5dac9] hover:border-[#d4a853] hover:text-[#fff8ee]"
              >
                <Music className="h-3.5 w-3.5 text-[#d4a853]" />
                {majorTrack?.teacherInstrumentMode
                  ? `去跟老师练${majorName}`
                  : '去跟老师弹曲子'}
              </button>
            )}
          </div>
        </div>

        {/* Right: Visual Seal Collection Progress */}
        <button
          type="button"
          onClick={onOpenSeals}
          className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#d4a853]/30 bg-[#140f0b]/90 px-4 py-2.5 text-left transition hover:border-[#d4a853]/70"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4a853]/50 bg-[#8b1e2a]/85 text-[#f2d699]">
            <Award className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-baseline gap-2 text-xs">
              <span className="font-display font-bold text-[#f6efe2]">通关火漆印章</span>
              <span className="font-mono-num font-black text-[#e4c686]">{totalDone} / 48</span>
            </div>
            <div className="flex items-center gap-2 text-[10.5px] text-[#a99b88]">
              <span>一年级 {g1Done}/24</span>
              <span>·</span>
              <span>二年级 {g2Done}/24</span>
            </div>
          </div>
        </button>
      </div>
    </section>
  );
};
