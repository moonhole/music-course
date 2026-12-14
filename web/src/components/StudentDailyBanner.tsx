import React from 'react';
import { Award, ChevronRight, Flame, Music, Sparkles } from 'lucide-react';
import {
  computeNextRecommendation,
  type StudentProgressSnapshot,
} from '../engine/studentProgressStore';

interface StudentDailyBannerProps {
  progress: StudentProgressSnapshot;
  onStartLesson: (lessonKey: string) => void;
  onStartTeacherPractice: () => void;
  onOpenSeals: () => void;
}

/**
 * Warm, jargon-free Student Daily Quest Header shown in Student Mode.
 * Gives 6–12 year-old learners an immediate "Next Lesson ->" anchor and visible seal collection progress.
 */
export const StudentDailyBanner: React.FC<StudentDailyBannerProps> = ({
  progress,
  onStartLesson,
  onStartTeacherPractice,
  onOpenSeals,
}) => {
  const g1Done = Object.values(progress.completedLessons).filter((l) => l.grade === 'G1').length;
  const g2Done = Object.values(progress.completedLessons).filter((l) => l.grade === 'G2').length;
  const totalDone = g1Done + g2Done;
  const activeMistakes = progress.mistakeBank.filter((m) => !m.resolved).length;
  const rec = computeNextRecommendation(progress);

  return (
    <section
      aria-label="今日音乐闯关任务"
      className="mb-5 rounded-xl border border-[#d4a853]/35 bg-gradient-to-r from-[#1c150f] via-[#221911] to-[#17120e] px-5 py-4 shadow-[0_10px_28px_rgba(4,2,1,0.45)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Personal Greeting + Next Quest CTA */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-sm bg-[#d4a853]/18 px-2 py-0.5 font-display font-bold text-[#f2d699]">
              <Sparkles className="h-3.5 w-3.5 text-[#d4a853]" />
              {progress.studentName} 的今日音乐任务
            </span>
            <span className="text-[#b5a795]">每天 15 分钟 · 听讲闯关 + 琴键跟奏</span>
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
            <button
              type="button"
              onClick={onStartTeacherPractice}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/40 bg-[#15100c] px-3 py-1.5 text-xs font-semibold text-[#e5dac9] hover:border-[#d4a853] hover:text-[#fff8ee]"
            >
              <Music className="h-3.5 w-3.5 text-[#d4a853]" />
              去跟老师弹曲子
            </button>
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
