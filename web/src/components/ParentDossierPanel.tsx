import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  Download,
  Pencil,
  RotateCcw,
  Sparkles,
  UserRound,
} from 'lucide-react';
import {
  AGE_BAND_OPTIONS,
  getDisplayMajorName,
  getMajorTrackById,
} from '../engine/instrumentDiscoveryEngine';
import {
  computeNextRecommendation,
  type StudentProgressSnapshot,
} from '../engine/studentProgressStore';

interface ParentDossierPanelProps {
  progress: StudentProgressSnapshot;
  onRenameStudent: (nextName: string) => void;
  onResolveMistake: (mistakeId: string) => void;
  onAssignLessonToStudent: (lessonKey: string) => void;
  onAssignTeacherToStudent: () => void;
  onAssignDiscoveryToStudent?: () => void;
  onResetProgress: () => void;
}

/**
 * Full-width Parent Archival Dossier & Mistake Diagnosis Dashboard inside Parent Mode.
 * Centralizes child nickname editing, 48-lesson mastery matrix, AI Follow-Along trends,
 * mistake assignment back to Student Mode, JSON report export, and safe progress reset.
 */
export const ParentDossierPanel: React.FC<ParentDossierPanelProps> = ({
  progress,
  onRenameStudent,
  onResolveMistake,
  onAssignLessonToStudent,
  onAssignTeacherToStudent,
  onAssignDiscoveryToStudent,
  onResetProgress,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(progress.studentName);
  const [confirmReset, setConfirmReset] = useState(false);

  const g1Done = Object.values(progress.completedLessons).filter((l) => l.grade === 'G1').length;
  const g2Done = Object.values(progress.completedLessons).filter((l) => l.grade === 'G2').length;
  const activeMistakes = progress.mistakeBank.filter((m) => !m.resolved);
  const rec = computeNextRecommendation(progress);
  const selectedMajor = progress.selectedMajor;
  const majorTrack = selectedMajor ? getMajorTrackById(selectedMajor.trackId) : null;
  const majorDisplayName = selectedMajor ? getDisplayMajorName(selectedMajor) : null;
  const majorAgeLabel = selectedMajor
    ? AGE_BAND_OPTIONS.find((a) => a.id === selectedMajor.ageBand)?.label
    : null;

  const avgFollowScore = progress.practiceLogs.length
    ? Math.round(
        progress.practiceLogs.reduce((sum, l) => sum + l.overallScore, 0) / progress.practiceLogs.length,
      )
    : null;

  const handleSaveName = () => {
    const trimmed = draftName.trim();
    if (trimmed) onRenameStudent(trimmed.slice(0, 16));
    setEditingName(false);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `opuscore-parent-report-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      {/* Top Archival Summary Header */}
      <div className="urtext-sheet rounded-xl border border-[#c9b898] p-6 shadow-[0_14px_38px_rgba(6,3,1,0.45)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#2c221a] pb-4">
          <div className="space-y-1">
            <div className="font-latin text-xs tracking-[0.22em] text-[#6d5943] uppercase">
              OpusCore Parent Portal · Longitudinal Student Dossier
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <UserRound className="h-5 w-5 text-[#8f2026]" />
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveName();
                    }}
                    className="rounded-sm border border-[#8f5a12] bg-[#fffaf0] px-2.5 py-1 text-sm font-bold text-[#1d1713] outline-none"
                    maxLength={16}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="cursor-pointer rounded-sm bg-[#1c694b] px-2.5 py-1 text-xs font-bold text-[#fff8ee]"
                  >
                    保存
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="font-display text-2xl font-bold text-[#1d1713]">
                    {progress.studentName} · 专业音乐成长档案
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(progress.studentName);
                      setEditingName(true);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#bfa989] px-2 py-0.5 text-[11px] font-semibold text-[#5a4938] hover:border-[#8f5a12] hover:text-[#1d1713]"
                  >
                    <Pencil className="h-3 w-3" /> 修改昵称
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#1c694b] px-3.5 py-2 text-xs font-bold text-[#fff8ee] hover:bg-[#237f5b]"
            >
              <Download className="h-3.5 w-3.5" /> 导出 JSON 成长报告
            </button>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#a62632]/45 px-3 py-2 text-xs font-semibold text-[#8f2026] hover:bg-[#fae8ea]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 重置记录
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-sm border border-[#a62632] bg-[#fae8ea] px-2.5 py-1.5 text-xs">
                <span className="font-bold text-[#8f2026]">确认清空？</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="cursor-pointer rounded-sm bg-[#8f2026] px-2 py-0.5 font-bold text-[#fff]"
                >
                  确定
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="cursor-pointer px-1.5 text-[#5a4938]"
                >
                  取消
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 4 Key Parent Metrics */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-4">
            <div className="text-xs text-[#6d5943]">一二年级课程通关</div>
            <div className="font-mono-num mt-1 text-2xl font-black text-[#1d1713]">
              {g1Done + g2Done} <span className="text-sm font-semibold text-[#7a644b]">/ 48 课</span>
            </div>
            <div className="mt-1 text-[11px] text-[#5a4938]">一年级 {g1Done}/24 · 二年级 {g2Done}/24</div>
          </div>
          <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-4">
            <div className="text-xs text-[#6d5943]">累计有效专业实训</div>
            <div className="font-mono-num mt-1 text-2xl font-black text-[#1c694b]">
              {progress.totalPracticeMinutes} <span className="text-sm font-semibold text-[#5a4938]">分钟</span>
            </div>
            <div className="mt-1 text-[11px] text-[#5a4938]">建议每周维持 210–240 分钟高频短练</div>
          </div>
          <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-4">
            <div className="text-xs text-[#6d5943]">AI 逐音跟奏均分</div>
            <div className="font-mono-num mt-1 text-2xl font-black text-[#8f5a12]">
              {avgFollowScore !== null ? `${avgFollowScore} 分` : '待实测'}
            </div>
            <div className="mt-1 text-[11px] text-[#5a4938]">
              {progress.bestSightRmsCents !== null
                ? `最佳平均音差 ±${progress.bestSightRmsCents}¢`
                : '进入「数字老师陪练」跟奏即可存档'}
            </div>
          </div>
          <div className="rounded-lg border border-[#d3c3a6] bg-[#fffaf0] p-4">
            <div className="text-xs text-[#6d5943]">待攻克自适应错题</div>
            <div className="font-mono-num mt-1 text-2xl font-black text-[#8f2026]">
              {activeMistakes.length} <span className="text-sm font-semibold text-[#5a4938]">项</span>
            </div>
            <div className="mt-1 text-[11px] text-[#5a4938]">系统自动采集偏音与弱项小节</div>
          </div>
        </div>

        {/* Major Instrument / Vocal Interactive Discovery Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#c9b38f] bg-[#fffaf0] p-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-[#1c694b]">
              <Compass className="h-3.5 w-3.5" /> 孩子主项意向与互动选器档案
            </div>
            {selectedMajor && majorTrack ? (
              <>
                <div className="font-display text-sm font-bold text-[#1d1713]">
                  已选定：{majorDisplayName}（{majorTrack.familyLabel} · 声学契合度 {selectedMajor.matchScore}%
                  {majorAgeLabel ? ` · ${majorAgeLabel}` : ''}）
                </div>
                <p className="text-xs text-[#4a3a2a]">
                  {majorTrack.conservatoryTip}
                  {selectedMajor.blindBoxFavorites.length > 0
                    ? ` 盲听环节最心动的音色：${selectedMajor.blindBoxFavorites
                        .map((id) => getMajorTrackById(id).name)
                        .join('、')}。`
                    : ''}
                </p>
              </>
            ) : (
              <>
                <div className="font-display text-sm font-bold text-[#1d1713]">
                  孩子尚未完成「寻音选器馆」互动主项选择
                </div>
                <p className="text-xs text-[#4a3a2a]">
                  可引导孩子通过 2 分钟的声音盲盒盲听 + 亲手试弹/试唱，科学发掘孩子真正热爱的器乐或声乐方向。
                </p>
              </>
            )}
          </div>
          {onAssignDiscoveryToStudent && (
            <button
              type="button"
              onClick={onAssignDiscoveryToStudent}
              className="shrink-0 cursor-pointer rounded-sm border border-[#1c694b] bg-[#1c694b] px-3.5 py-2 text-xs font-bold text-[#fff8ee] hover:bg-[#237f5b]"
            >
              {selectedMajor ? '带孩子复访选器馆 →' : '立即带孩子体验选器 →'}
            </button>
          )}
        </div>

        {/* AI Parent Actionable Prescription */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#c9b38f] bg-[#f4ead7] p-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-[#8f2026]">
              <Sparkles className="h-3.5 w-3.5" /> AI 今日居家陪练处方
            </div>
            <div className="font-display text-sm font-bold text-[#1d1713]">{rec.headline}</div>
            <p className="text-xs text-[#4a3a2a]">{rec.reason}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (rec.targetTab === 'course' && rec.targetLessonKey) {
                onAssignLessonToStudent(rec.targetLessonKey);
              } else {
                onAssignTeacherToStudent();
              }
            }}
            className="shrink-0 cursor-pointer rounded-sm bg-[#8f2026] px-4 py-2 text-xs font-bold text-[#fff8ee] hover:bg-[#a82930]"
          >
            安排孩子立刻执行 →
          </button>
        </div>
      </div>

      {/* Bottom 2-Column Details: Mistake Diagnosis + Follow-Along Log */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#d4a853]/30 bg-[#17120e] p-5 space-y-3.5">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-[#f6efe2]">
            <AlertTriangle className="h-4 w-4 text-[#e06d5b]" />
            自适应薄弱项与错题诊断（待攻克 {activeMistakes.length} 项）
          </div>
          {activeMistakes.length === 0 ? (
            <div className="rounded-lg border border-[#34a87a]/35 bg-[#12241c] p-4 text-xs leading-relaxed text-[#b8edd5]">
              目前无积压错题！当孩子在互动课、视唱评测或数字老师 AI 跟奏中出现明显音准偏差或薄弱小节时，系统会自动记录并生成针对性复练入口。
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeMistakes.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-[#c43140]/40 bg-[#211214] p-3.5 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#f9cbd1]">{m.label}</span>
                    <span className="font-mono-num text-[11px] text-[#e898a2]">出现 {m.occurrences} 次</span>
                  </div>
                  <p className="text-[11px] text-[#d8b8bd]">{m.detail}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (m.targetLessonKey) onAssignLessonToStudent(m.targetLessonKey);
                        else onAssignTeacherToStudent();
                      }}
                      className="cursor-pointer rounded-sm bg-[#d4a853] px-2.5 py-1 text-[11px] font-bold text-[#17110c]"
                    >
                      切回孩子端复练
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveMistake(m.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#34a87a]/50 px-2.5 py-1 text-[11px] text-[#a9ebd0]"
                    >
                      <CheckCircle2 className="h-3 w-3" /> 标记已掌握
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#d4a853]/30 bg-[#17120e] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#f6efe2]">
              <Award className="h-4 w-4 text-[#d4a853]" />
              数字老师 AI 逐音跟奏成绩单（近 {progress.practiceLogs.length} 次）
            </div>
            <BookOpenCheck className="h-4 w-4 text-[#9e907f]" />
          </div>
          {progress.practiceLogs.length === 0 ? (
            <div className="rounded-lg border border-[#d4a853]/20 bg-[#120e0b] p-4 text-xs leading-relaxed text-[#b5a795]">
              尚无 AI 逐音跟奏成绩记录。让孩子在「数字老师陪练」切换至「AI 逐音跟奏评判」模式完成一首曲目，音准/节拍/平均音分偏差将自动同步至此处。
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {progress.practiceLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#d4a853]/20 bg-[#1c1510] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[#f6efe2]">{log.programTitle}</div>
                    <div className="text-[10.5px] text-[#a99b88]">
                      {log.instrument === 'piano' ? '钢琴' : log.instrument === 'guitar' ? '古典吉他' : '小提琴'} · 音准{' '}
                      {log.pitchScore} · 节拍 {log.rhythmScore} · 均差 ±{log.avgAbsCents}¢
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-num text-sm font-black text-[#e4c686]">
                    {log.overallScore} 分
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
