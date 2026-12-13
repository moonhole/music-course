import React, { useState } from 'react';
import { Award, Clock, GitBranch } from 'lucide-react';
import rawGraph from '@data/curriculum-graph.json';
import { RoomAtmosphereBanner } from '../components/RoomAtmosphereBanner';
import type { CurriculumGraph, PillarSpec, TrackChoice } from '../types/curriculum';

const graph = rawGraph as unknown as CurriculumGraph;

export const CurriculumExplorer: React.FC = () => {
  const [selectedGradeId, setSelectedGradeId] = useState<string>('G8');
  const [track, setTrack] = useState<TrackChoice>('trackB');

  const grade = graph.grades.find((g) => g.id === selectedGradeId) ?? graph.grades[0];
  const activeDualTrack = grade.dualTrack ? grade.dualTrack[track] : null;

  const pillarsToShow: PillarSpec = activeDualTrack ? activeDualTrack.pillars : grade.pillars;
  const provincialPct = activeDualTrack
    ? activeDualTrack.provincialUnifiedExamPct
    : grade.benchmarks.provincialUnifiedExamPct;
  const ccomText = activeDualTrack ? activeDualTrack.ccomBenchmark : grade.benchmarks.ccomBenchmark;
  const shcmText = activeDualTrack ? activeDualTrack.shcmBenchmark : grade.benchmarks.shcmBenchmark;
  const maxAcc = activeDualTrack ? activeDualTrack.maxAccidentals : grade.examParams.maxAccidentals;
  const rangeText = activeDualTrack ? activeDualTrack.sightSingingRange : grade.examParams.sightSingingRange;
  const totalHours = activeDualTrack ? activeDualTrack.weeklyTotalHours : grade.weeklyHours.total;

  return (
    <div className="space-y-6">
      {/* Real Grand Recital Hall Atmosphere Header */}
      <RoomAtmosphereBanner
        imageSrc="/assets/layers/s1-scene-3840.webp"
        latinSubtitle="Atelier I · Nine-Year Spiral Prospectus & Dual-Track Syllabus"
        title="九年一贯制培养册页与考纲对标"
        description="采用固定调识谱视唱与首调功能映射双脑法。小学一至六年级统一筑基与天赋筛查，初中科学分流为专业附中轨与体制内学霸双修轨。"
        rightSlot={
          <div className="rounded-sm border border-[#d4a853]/35 bg-[#120e0b]/85 px-4 py-2.5 text-right">
            <div className="text-[11px] tracking-wider text-[#b8aa97]">2024-2026 新艺考文化课底线</div>
            <div className="font-display text-lg font-bold text-[#e4c686]">
              文化课占比 ≥ {graph.policyContext.cultureWeightMinPct}%
            </div>
          </div>
        }
      />

      {/* Architectural Nine-Year Grade Progression Ribbon */}
      <div className="rounded-xl border border-[#d4a853]/22 bg-[#17120e] px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-display font-bold tracking-wider text-[#e5dac9]">
            九学年螺旋进阶坐标（点选查阅对应册页）
          </span>
          <span className="text-[#a99b88]">小学统一筑基 (G1-G6) · 初中双轨分流 (G7-G9)</span>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-9">
          {graph.grades.map((g) => {
            const isSelected = g.id === selectedGradeId;
            const isMiddle = g.gradeNumber >= 7;
            const pct = g.dualTrack
              ? g.dualTrack[track].provincialUnifiedExamPct
              : g.benchmarks.provincialUnifiedExamPct;
            const acc = g.dualTrack ? g.dualTrack[track].maxAccidentals : g.examParams.maxAccidentals;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGradeId(g.id)}
                className={`cursor-pointer rounded-md border px-2.5 py-2.5 text-left transition ${
                  isSelected
                    ? 'border-[#d4a853] bg-[#2a1f16] shadow-md shadow-black/40'
                    : 'border-[#d4a853]/15 bg-[#120e0b]/80 hover:border-[#d4a853]/45'
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span className={`font-display text-sm font-bold ${isSelected ? 'text-[#f6efe2]' : 'text-[#cfc2b0]'}`}>
                    {g.id}
                  </span>
                  <span className="font-mono-num text-[10px] text-[#d4a853]">
                    {acc === 0 ? '0♯' : `${acc}♯♭`}
                  </span>
                </div>
                <div className="mt-1 text-[10.5px] text-[#9e907f]">
                  {g.gradeNumber === 4 ? '附小窗口' : g.gradeNumber === 6 ? '双轨分流' : isMiddle ? '双轨进阶' : g.ageRange}
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#2a211a]">
                  <div
                    className={`h-full ${pct >= 100 ? 'bg-[#34a87a]' : 'bg-[#d4a853]'}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
                <div className="font-mono-num mt-1 text-[10px] text-[#b8aa97]">统考 {pct}%</div>
              </button>
            );
          })}
        </div>

        {/* Dual-track selector integrated cleanly inside the ribbon for G7-G9 */}
        {grade.dualTrack && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d4a853]/18 pt-3.5">
            <div className="flex items-center gap-2 text-xs text-[#d6cab8]">
              <GitBranch className="h-4 w-4 text-[#d4a853]" />
              <span>当前处于初中双轨分流学段，可对比两种培养深度与时间投入：</span>
            </div>
            <div className="inline-flex rounded-sm border border-[#d4a853]/30 bg-[#110d0a] p-1">
              <button
                type="button"
                onClick={() => setTrack('trackB')}
                className={`cursor-pointer rounded-sm px-3.5 py-1.5 text-xs font-semibold transition ${
                  track === 'trackB'
                    ? 'bg-[#d4a853] text-[#17110c]'
                    : 'text-[#cfc2b0] hover:text-[#f5eee2]'
                }`}
              >
                体制内学霸双修轨（保文化课）
              </button>
              <button
                type="button"
                onClick={() => setTrack('trackA')}
                className={`cursor-pointer rounded-sm px-3.5 py-1.5 text-xs font-semibold transition ${
                  track === 'trackA'
                    ? 'bg-[#8f2430] text-[#f8f1e5]'
                    : 'text-[#cfc2b0] hover:text-[#f5eee2]'
                }`}
              >
                专业附中 / 拔尖轨（冲 A/B 级）
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Two-Page Open Conservatory Prospectus Folio */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Folio Page: Walnut Binding + Exam Specs & Benchmarks */}
        <div className="rounded-xl border border-[#d4a853]/25 bg-gradient-to-b from-[#1c1510] to-[#140f0c] p-6 lg:col-span-4 space-y-5 shadow-[0_14px_34px_rgba(5,3,1,0.5)]">
          <div className="border-b border-[#d4a853]/20 pb-4">
            <div className="font-latin text-xs tracking-[0.24em] text-[#d4a853] uppercase">
              Grade {grade.gradeNumber} · {grade.ageRange}
            </div>
            <h3 className="font-display mt-1.5 text-xl font-bold leading-snug text-[#f6efe2]">
              {grade.title}
            </h3>
            {activeDualTrack && (
              <p className="mt-2.5 text-xs leading-relaxed text-[#cfc2b0]">{activeDualTrack.focusSummary}</p>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-b border-[#d4a853]/18 pb-5 text-xs">
            <div>
              <dt className="text-[#9e907f]">调号上限</dt>
              <dd className="font-display mt-0.5 text-base font-bold text-[#e4c686]">
                {maxAcc === 0 ? '无升降号' : `${maxAcc} 升降号`}
              </dd>
            </div>
            <div>
              <dt className="text-[#9e907f]">视唱音域</dt>
              <dd className="font-mono-num mt-0.5 text-base font-bold text-[#f5eee2]">{rangeText}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-[#9e907f]">
                <Clock className="h-3 w-3 text-[#d4a853]" /> 周均学时
              </dt>
              <dd className="font-mono-num mt-0.5 text-base font-bold text-[#6fd0a7]">{totalHours} 小时/周</dd>
            </div>
            <div>
              <dt className="text-[#9e907f]">省统考覆盖</dt>
              <dd className="font-mono-num mt-0.5 text-base font-bold text-[#f5eee2]">
                {provincialPct}%{provincialPct > 100 ? ' 冗余' : ''}
              </dd>
            </div>
          </dl>

          <div className="space-y-2.5 text-xs leading-relaxed text-[#cfc2b0]">
            <div>
              <span className="font-semibold text-[#e4c686]">调式范围：</span>
              {grade.examParams.modes.join(' / ')}
            </div>
            <div>
              <span className="font-semibold text-[#e4c686]">节奏节拍：</span>
              {grade.examParams.rhythmComplexity}
            </div>
            <div>
              <span className="font-semibold text-[#e4c686]">音程和弦：</span>
              {grade.examParams.intervalsAndChords}
            </div>
          </div>

          <div className="space-y-3 border-t border-[#d4a853]/18 pt-4 text-xs">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#e4c686]">
              <Award className="h-4 w-4" /> 权威考纲对标
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-[#f3c2c7]">中央音乐学院附小 / 附中</div>
              <div className="text-[#cfc2b0]">{ccomText}</div>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-[#c8ebd9]">上海音乐学院附中</div>
              <div className="text-[#cfc2b0]">{shcmText}</div>
            </div>
          </div>
        </div>

        {/* Right Folio Page: Archival Cream Cotton Paper Curriculum Monograph */}
        <div className="urtext-sheet rounded-xl border border-[#c9b898] p-6 sm:p-7 lg:col-span-8 shadow-[0_14px_38px_rgba(6,3,1,0.52)]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#2c221a] pb-3">
            <div>
              <div className="font-latin text-xs tracking-[0.24em] text-[#6d5943] uppercase">
                OpusCore Curriculum Monograph · {grade.id}
              </div>
              <h4 className="font-display mt-0.5 text-xl font-bold text-[#1d1713]">
                五大硬核学科支柱教学细则
              </h4>
            </div>
            <span className="font-display text-xs font-semibold text-[#8f2026]">
              {activeDualTrack ? activeDualTrack.label : grade.stage}
            </span>
          </div>

          <div className="divide-y divide-[#d3c3a6]">
            {graph.meta.corePillars.map((pillar) => (
              <div key={pillar.id} className="py-4 first:pt-4 last:pb-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <h5 className="font-display text-base font-bold text-[#1d1713]">{pillar.name}</h5>
                    <span className="font-latin text-xs italic text-[#6d5943]">{pillar.en}</span>
                  </div>
                  <span className="text-[11px] font-medium text-[#8f2026]">{pillar.antiFluffNote}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#2e241b]">{pillarsToShow[pillar.id]}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
