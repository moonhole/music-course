import React from 'react';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  Download,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getDisplayMajorName, getMajorTrackById } from '../engine/instrumentDiscoveryEngine';
import {
  computeNextRecommendation,
  type StudentProgressSnapshot,
} from '../engine/studentProgressStore';

interface LearningProfileDrawerProps {
  open: boolean;
  progress: StudentProgressSnapshot;
  allowReset?: boolean;
  onClose: () => void;
  onResolveMistake: (mistakeId: string) => void;
  onJumpToLesson: (lessonKey: string) => void;
  onJumpToTeacher: () => void;
  onJumpToDiscovery?: () => void;
  onOpenParentPortal?: () => void;
  onResetProgress: () => void;
}

/**
 * Conservatory Archival Student Profile & Adaptive Mistake Bank Drawer.
 * Persists across browser reloads via localStorage and surfaces AI-targeted next steps.
 */
export const LearningProfileDrawer: React.FC<LearningProfileDrawerProps> = ({
  open,
  progress,
  allowReset = false,
  onClose,
  onResolveMistake,
  onJumpToLesson,
  onJumpToTeacher,
  onJumpToDiscovery,
  onOpenParentPortal,
  onResetProgress,
}) => {
  if (!open) return null;

  const g1Done = Object.values(progress.completedLessons).filter((l) => l.grade === 'G1').length;
  const g2Done = Object.values(progress.completedLessons).filter((l) => l.grade === 'G2').length;
  const activeMistakes = progress.mistakeBank.filter((m) => !m.resolved);
  const rec = computeNextRecommendation(progress);
  const majorLabel = progress.selectedMajor ? getDisplayMajorName(progress.selectedMajor) : null;
  const majorTrack = progress.selectedMajor
    ? getMajorTrackById(progress.selectedMajor.trackId)
    : null;

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `opuscore-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#d4a853]/40 bg-[#140f0b] text-[#f5eee2] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d4a853]/25 bg-[#1b140f] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpenCheck className="h-5 w-5 text-[#d4a853]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#f6efe2]">
                {progress.studentName} 的通关印章与错题本
              </h2>
              <div className="text-[11px] text-[#9e907f]">
                已累计认真练习 {progress.totalPracticeMinutes} 分钟 · 进步自动保存在本地
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭档案"
            className="cursor-pointer rounded-sm border border-[#d4a853]/30 p-1.5 text-[#cfc2b0] hover:border-[#d4a853] hover:text-[#fff]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Chosen Major Instrument / Vocal Badge */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#d4a853]/30 bg-[#1a140f] px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#a99b88]">
                <Compass className="h-3.5 w-3.5 text-[#d4a853]" /> 我的专属主项方向
              </div>
              <div className="font-display mt-0.5 text-sm font-bold text-[#f6efe2]">
                {majorLabel
                  ? `${majorLabel}（${majorTrack?.familyLabel ?? ''} · 契合度 ${progress.selectedMajor?.matchScore}%）`
                  : '尚未选定专属乐器 / 声乐'}
              </div>
            </div>
            {onJumpToDiscovery && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToDiscovery();
                }}
                className="shrink-0 cursor-pointer rounded-sm border border-[#d4a853]/45 bg-[#241b13] px-2.5 py-1.5 text-[11px] font-bold text-[#f2d699] hover:bg-[#d4a853] hover:text-[#17110c]"
              >
                {majorLabel ? '查看 / 更换' : '互动选乐器 →'}
              </button>
            )}
          </div>

          {/* AI Targeted Next-Step Recommendation */}
          <div className="rounded-xl border border-[#d4a853]/45 bg-gradient-to-br from-[#261b12] to-[#17110c] p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#e4c686]">
              <Sparkles className="h-3.5 w-3.5" /> AI 老师推荐下一步
            </div>
            <div className="font-display text-sm font-bold text-[#f6efe2]">{rec.headline}</div>
            <p className="text-xs leading-relaxed text-[#cbbda9]">{rec.reason}</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                if (rec.targetTab === 'course' && rec.targetLessonKey) {
                  onJumpToLesson(rec.targetLessonKey);
                } else {
                  onJumpToTeacher();
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-3.5 py-1.5 text-xs font-bold text-[#17110c] hover:bg-[#e5be70]"
            >
              立即前往执行 →
            </button>
          </div>

          {/* G1 & G2 48-Lesson Progress Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#d4a853]/25 bg-[#1a140f] p-3.5 space-y-2">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-display font-bold text-[#f6efe2]">一年级（G1）</span>
                <span className="font-mono-num font-bold text-[#d4a853]">{g1Done} / 24 课</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#2a2018]">
                <div
                  className="h-full bg-gradient-to-r from-[#b88934] to-[#e4c686]"
                  style={{ width: `${Math.round((g1Done / 24) * 100)}%` }}
                />
              </div>
            </div>
            <div className="rounded-lg border border-[#d4a853]/25 bg-[#1a140f] p-3.5 space-y-2">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-display font-bold text-[#f6efe2]">二年级（G2）</span>
                <span className="font-mono-num font-bold text-[#7fe0b8]">{g2Done} / 24 课</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#2a2018]">
                <div
                  className="h-full bg-gradient-to-r from-[#1c694b] to-[#5ce0a8]"
                  style={{ width: `${Math.round((g2Done / 24) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Mistake Bank */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#f6efe2]">
                <AlertTriangle className="h-4 w-4 text-[#e06d5b]" />
                自适应错题手账（待攻克 {activeMistakes.length} 项）
              </div>
            </div>
            {activeMistakes.length === 0 ? (
              <div className="rounded-lg border border-[#34a87a]/35 bg-[#12241c] p-3.5 text-xs text-[#b8edd5]">
                暂无未解决错题！在互动课或数字老师 AI 跟奏中出现偏音/混淆时，系统会自动收录并推送定向复训。
              </div>
            ) : (
              <div className="space-y-2">
                {activeMistakes.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-[#c43140]/40 bg-[#211214] p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#f9cbd1]">{m.label}</span>
                      <span className="font-mono-num text-[10.5px] text-[#e898a2]">
                        累计 {m.occurrences} 次
                      </span>
                    </div>
                    <p className="text-[11px] text-[#d8b8bd]">{m.detail}</p>
                    <div className="flex items-center gap-2 pt-1">
                      {m.targetLessonKey && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onJumpToLesson(m.targetLessonKey!);
                          }}
                          className="cursor-pointer rounded-sm bg-[#8f2026] px-2.5 py-1 text-[11px] font-bold text-[#fff8ee]"
                        >
                          回课靶向复练
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onResolveMistake(m.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/50 px-2.5 py-1 text-[11px] text-[#a9ebd0] hover:bg-[#142b21]"
                      >
                        <CheckCircle2 className="h-3 w-3" /> 标记已攻克
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Follow-Along Practice History */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#f6efe2]">
              <Award className="h-4 w-4 text-[#d4a853]" />
              数字老师 AI 跟奏成绩记录（近 {progress.practiceLogs.length} 次）
            </div>
            {progress.practiceLogs.length === 0 ? (
              <div className="rounded-lg border border-[#d4a853]/20 bg-[#18120e] p-3.5 text-xs text-[#9e907f]">
                尚未完成 AI 逐音跟奏记录。去「数字老师播放器」切换至「AI 逐音跟奏评判模式」即可实时打分存档！
              </div>
            ) : (
              <div className="space-y-2">
                {progress.practiceLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#d4a853]/22 bg-[#1a140f] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#f6efe2]">{log.programTitle}</div>
                      <div className="mt-0.5 font-mono-num text-[10.5px] text-[#a99b88]">
                        音准 {log.pitchScore} · 节奏 {log.rhythmScore} · 均差 ±{log.avgAbsCents}¢
                      </div>
                    </div>
                    <span className="shrink-0 rounded-sm bg-[#2a2015] px-2.5 py-1 font-mono-num text-sm font-black text-[#e4c686]">
                      {log.overallScore}分
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#d4a853]/25 bg-[#18120e] px-5 py-3 text-xs">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/40 bg-[#221912] px-3 py-1.5 font-semibold text-[#e4c686] hover:border-[#d4a853]"
          >
            <Download className="h-3.5 w-3.5" /> 导出成长记录
          </button>
          {allowReset ? (
            <button
              type="button"
              onClick={onResetProgress}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[#9e907f] hover:text-[#e06d5b]"
            >
              <Trash2 className="h-3.5 w-3.5" /> 清空本地档案
            </button>
          ) : onOpenParentPortal ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenParentPortal();
              }}
              className="cursor-pointer text-[11px] text-[#cbbda9] underline decoration-[#d4a853]/45 underline-offset-4 hover:text-[#e4c686]"
            >
              家长查看完整成长报告 →
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
