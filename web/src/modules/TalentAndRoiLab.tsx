import React, { useMemo, useState } from 'react';
import { Clock, GraduationCap, ShieldCheck, TrendingUp } from 'lucide-react';
import { RadarChart } from '../components/RadarChart';
import { RoomAtmosphereBanner } from '../components/RoomAtmosphereBanner';
import { telemetryToRadarScores } from '../engine/adaptiveEngine';
import type { StudentTelemetry, TalentRadarScores } from '../types/curriculum';

interface PersonaPreset {
  id: string;
  name: string;
  tag: string;
  summary: string;
  defaultCulture: number;
  defaultGrade: number;
  defaultWeeklyHours: number;
  scores: TalentRadarScores;
}

const PERSONA_PRESETS: PersonaPreset[] = [
  {
    id: 'live',
    name: '本场实验室实测档案',
    tag: '实时遥测联动',
    summary: '自动汇总你在视唱谱台、盲听练耳厅与大谱表工坊的实测数据。',
    defaultCulture: 565,
    defaultGrade: 7,
    defaultWeeklyHours: 4.5,
    scores: {
      pitchDiscrimination: 76,
      auditoryMemory: 74,
      rhythmicPrecision: 76,
      harmonicSyntax: 73,
      audiationTransfer: 72,
      structuralAnalysis: 70,
    },
  },
  {
    id: 'g3_prodigy',
    name: '小学三年级高敏好苗子',
    tag: '附小 / 附中潜力',
    summary: '音高辨别极敏锐、听觉工作记忆跨度大，文化课上游；尽早纳入系统素养可避免被业余考级埋没。',
    defaultCulture: 580,
    defaultGrade: 3,
    defaultWeeklyHours: 6.5,
    scores: {
      pitchDiscrimination: 94,
      auditoryMemory: 91,
      rhythmicPrecision: 88,
      harmonicSyntax: 83,
      audiationTransfer: 90,
      structuralAnalysis: 84,
    },
  },
  {
    id: 'g7_scholar',
    name: '初一重点班学霸（犹豫是否走艺考）',
    tag: '双修轨典范',
    summary: '年级前 10% 理工思维强、有五年钢琴基础；家长担心耽误文化课，最适合 AI 降耗双修轨。',
    defaultCulture: 615,
    defaultGrade: 7,
    defaultWeeklyHours: 4.5,
    scores: {
      pitchDiscrimination: 84,
      auditoryMemory: 86,
      rhythmicPrecision: 85,
      harmonicSyntax: 88,
      audiationTransfer: 80,
      structuralAnalysis: 92,
    },
  },
  {
    id: 'g6_grade10_gap',
    name: '业余钢琴十级但听觉断层',
    tag: '考级陷阱补齐',
    summary: '背谱磨过业余十级，但视唱靠猜、和弦听不出转位；需用混淆矩阵六个月补齐通用素养底座。',
    defaultCulture: 530,
    defaultGrade: 6,
    defaultWeeklyHours: 5.5,
    scores: {
      pitchDiscrimination: 61,
      auditoryMemory: 58,
      rhythmicPrecision: 77,
      harmonicSyntax: 54,
      audiationTransfer: 52,
      structuralAnalysis: 56,
    },
  },
];

interface TalentAndRoiLabProps {
  telemetry: StudentTelemetry;
}

export const TalentAndRoiLab: React.FC<TalentAndRoiLabProps> = ({ telemetry }) => {
  const [personaId, setPersonaId] = useState<string>('g7_scholar');
  const [cultureScore, setCultureScore] = useState<number>(615);
  const [gradeNumber, setGradeNumber] = useState<number>(7);
  const [weeklyHours, setWeeklyHours] = useState<number>(4.5);
  const [targetTier, setTargetTier] = useState<'conservatory' | '985_comp' | 'prov_key'>('985_comp');

  const liveScores = useMemo(() => telemetryToRadarScores(telemetry), [telemetry]);
  const selectedPersona = PERSONA_PRESETS.find((p) => p.id === personaId) ?? PERSONA_PRESETS[0];
  const activeScores = personaId === 'live' ? liveScores : selectedPersona.scores;

  const avgRadar = Math.round(
    (activeScores.pitchDiscrimination +
      activeScores.auditoryMemory +
      activeScores.rhythmicPrecision +
      activeScores.harmonicSyntax +
      activeScores.audiationTransfer +
      activeScores.structuralAnalysis) /
      6,
  );

  const targetComposite = targetTier === 'conservatory' ? 635 : targetTier === '985_comp' ? 620 : 560;
  const yearsLeftToGaokao = Math.max(1, 12 - gradeNumber);
  const projectedArtScore300 = Math.min(
    288,
    Math.round(182 + avgRadar * 0.85 + Math.min(24, yearsLeftToGaokao * 3.8) + Math.min(12, weeklyHours * 1.5)),
  );
  const projectedComposite = Math.round(cultureScore * 0.5 + projectedArtScore300 * 2.5 * 0.5);
  const requiredArt300 = Math.ceil(((targetComposite - cultureScore * 0.5) / 0.5) / 2.5);
  const compositeMargin = projectedComposite - targetComposite;

  const traditionalEquivalentHours = Number((weeklyHours * 1.92).toFixed(1));
  const savedHoursPerWeek = Number((traditionalEquivalentHours - weeklyHours).toFixed(1));
  const savedHoursPerYear = Math.round(savedHoursPerWeek * 44);

  const recommendedTrack =
    avgRadar >= 87 && weeklyHours >= 6.5 && targetTier === 'conservatory'
      ? {
          code: '专业附中 / 拔尖校考轨（Track A）',
          tone: 'border-[#a6343f]/55 bg-[#2e1417]/80 text-[#f5d5d8]',
          reason:
            '六维音乐认知全面触及附中选拔基线且时间投入充足，建议攻克二声部复调听写与四声部和声连接，冲刺顶院附中或独立音乐学院核心校考。',
        }
      : {
          code: '体制内学霸双修轨（Track B · 推荐）',
          tone: 'border-[#2c7a5b]/55 bg-[#152a21]/80 text-[#d3efe2]',
          reason:
            cultureScore >= 560
              ? `文化课预估 ${cultureScore} 分在新艺考 50%+50% 综合分赛道拥有极大杠杆优势。每周仅投入 ${weeklyHours} 小时高密度训练，初三即可形成省统考 120% 考纲冗余，零挤占重点高中文化课。`
              : `建议稳步提升文化课（守住普本线 75% 红线）的同时，依托混淆矩阵在初二前高效率补齐小三门硬核底座，避免高二停课突击。`,
        };

  const handleSelectPersona = (p: PersonaPreset) => {
    setPersonaId(p.id);
    setCultureScore(p.defaultCulture);
    setGradeNumber(p.defaultGrade);
    setWeeklyHours(p.defaultWeeklyHours);
  };

  return (
    <div className="space-y-6">
      {/* Real Grand Concert Hall Stage Finale Atmosphere Header */}
      <RoomAtmosphereBanner
        imageSrc="/assets/layers/s5-scene-3840.webp"
        latinSubtitle="Atelier V · Cognitive Assessment Dossier & Dual-Track ROI"
        title="六维音乐认知卷宗与新艺考双赢推演"
        description="用客观声学与听觉数据替代乐感玄学，结合 2024-2026 新艺考文化课占比不低于百分之五十的综合分规则，为家庭呈现透明的升学与时间精算。"
      />

      {/* Persona Selector Ribbon */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {PERSONA_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => handleSelectPersona(p)}
            className={`cursor-pointer rounded-lg border p-3.5 text-left transition ${
              personaId === p.id
                ? 'border-[#d4a853] bg-[#241b14]'
                : 'border-[#d4a853]/18 bg-[#17120e] hover:border-[#d4a853]/45'
            }`}
          >
            <div className="text-[11px] font-medium text-[#d4a853]">{p.tag}</div>
            <div className="font-display mt-0.5 text-sm font-bold text-[#f5eee2]">{p.name}</div>
          </button>
        ))}
      </div>

      {/* Two-Column Dossier + Sandbox */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 5 cols: Archival Paper Six-Dimension Assessment Dossier */}
        <div className="urtext-sheet rounded-xl border border-[#c9b898] p-6 lg:col-span-5 space-y-4 shadow-[0_14px_38px_rgba(6,3,1,0.52)]">
          <div className="flex items-baseline justify-between border-b-2 border-[#2c221a] pb-3">
            <div>
              <div className="font-latin text-[11px] tracking-[0.22em] text-[#6d5943] uppercase">
                OpusCore Admission Dossier
              </div>
              <h3 className="font-display text-lg font-bold text-[#1d1713]">六维音乐认知评估卷宗</h3>
            </div>
            <span className="font-display text-xl font-bold text-[#8f5a12]">
              {avgRadar} <span className="text-xs font-normal text-[#6d5943]">/ 100</span>
            </span>
          </div>

          <p className="text-xs leading-relaxed text-[#3d3024]">{selectedPersona.summary}</p>

          <RadarChart scores={activeScores} theme="urtext" />

          <div className="flex flex-wrap justify-center gap-4 border-t border-[#d3c3a6] pt-3 text-[11px] text-[#5a4938]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#996414]" /> 当前学生
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#9f2a2b]" /> 央/上音附中基线
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#1c694b]" /> 省统考双修高分线
            </span>
          </div>

          {personaId === 'live' && (
            <div className="rounded-md border border-[#d3c3a6] bg-[#efe5d3] p-2.5 text-[11px] text-[#5a4938]">
              实时遥测记录：视唱 {telemetry.sightSingingAttempts} 次 · 练耳 {telemetry.earTotalAnswered} 题 · 解剖 {telemetry.harmonyExperimentsRun} 次。
            </div>
          )}
        </div>

        {/* Right 7 cols: Conservatory Walnut ROI Planning Desk */}
        <div className="rounded-xl border border-[#d4a853]/25 bg-[#17120e] p-6 lg:col-span-7 space-y-5">
          <div className="border-b border-[#d4a853]/20 pb-3">
            <div className="font-latin text-xs tracking-[0.22em] text-[#d4a853] uppercase">
              50% Academic + 50% Music Composite Projection
            </div>
            <h3 className="font-display mt-0.5 text-lg font-bold text-[#f5eee2]">
              新艺考综合分与每周时间 ROI 沙盘
            </h3>
          </div>

          {/* Target University Tier */}
          <div className="grid gap-2.5 sm:grid-cols-3">
            {(
              [
                { id: 'conservatory', label: '顶尖独立音乐学院', sub: '目标综合分 ≈ 635+' },
                { id: '985_comp', label: '985/211 综合大学音乐类', sub: '目标综合分 ≈ 620+' },
                { id: 'prov_key', label: '省属重点师范 / 一本', sub: '目标综合分 ≈ 560+' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTargetTier(t.id)}
                className={`cursor-pointer rounded-lg border p-3 text-left transition ${
                  targetTier === t.id
                    ? 'border-[#d4a853] bg-[#2a1f16]'
                    : 'border-[#d4a853]/18 bg-[#120e0b] hover:border-[#d4a853]/45'
                }`}
              >
                <div className="font-display text-xs font-bold text-[#f5eee2]">{t.label}</div>
                <div className="font-mono-num mt-0.5 text-[11px] text-[#a99b88]">{t.sub}</div>
              </button>
            ))}
          </div>

          {/* Sliders */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[#d4a853]/18 bg-[#120e0b] p-3.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#b8aa97]">预估高考文化分</span>
                <span className="font-mono-num font-bold text-[#6fd0a7]">{cultureScore}</span>
              </div>
              <input
                type="range"
                min={420}
                max={680}
                step={5}
                value={cultureScore}
                onChange={(e) => setCultureScore(Number(e.target.value))}
                className="mt-3 w-full accent-[#d4a853]"
              />
              <div className="mt-1 flex justify-between text-[10px] text-[#8f8272]">
                <span>420 底线</span>
                <span>600+ 学霸</span>
              </div>
            </div>

            <div className="rounded-lg border border-[#d4a853]/18 bg-[#120e0b] p-3.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#b8aa97]">当前启动年级</span>
                <span className="font-mono-num font-bold text-[#e4c686]">G{gradeNumber}</span>
              </div>
              <input
                type="range"
                min={1}
                max={9}
                step={1}
                value={gradeNumber}
                onChange={(e) => setGradeNumber(Number(e.target.value))}
                className="mt-3 w-full accent-[#d4a853]"
              />
              <div className="mt-1 flex justify-between text-[10px] text-[#8f8272]">
                <span>小学 G1</span>
                <span>初中 G9</span>
              </div>
            </div>

            <div className="rounded-lg border border-[#d4a853]/18 bg-[#120e0b] p-3.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#b8aa97]">每周可投入时长</span>
                <span className="font-mono-num font-bold text-[#f5eee2]">{weeklyHours}h</span>
              </div>
              <input
                type="range"
                min={3}
                max={10}
                step={0.5}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(Number(e.target.value))}
                className="mt-3 w-full accent-[#d4a853]"
              />
              <div className="mt-1 flex justify-between text-[10px] text-[#8f8272]">
                <span>3h 保鲜</span>
                <span>10h 附中</span>
              </div>
            </div>
          </div>

          {/* Projection Summary Numbers */}
          <div className="grid gap-3 border-y border-[#d4a853]/18 py-4 sm:grid-cols-3">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#a99b88]">
                <GraduationCap className="h-3.5 w-3.5 text-[#d4a853]" /> 所需省统考安全分
              </div>
              <div className="font-display mt-1 text-2xl font-bold text-[#f6efe2]">
                {Math.min(300, Math.max(180, requiredArt300))}
                <span className="text-xs font-normal text-[#9e907f]"> / 300</span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#a99b88]">
                <TrendingUp className="h-3.5 w-3.5 text-[#6fd0a7]" /> 预估 50/50 综合分
              </div>
              <div className="font-display mt-1 text-2xl font-bold text-[#6fd0a7]">
                {projectedComposite}
                <span className="ml-1.5 text-xs font-semibold">
                  ({compositeMargin >= 0 ? `+${compositeMargin} 盈余` : `${compositeMargin} 缺口`})
                </span>
              </div>
              <div className="text-[11px] text-[#9e907f]">预估省统考可达 {projectedArtScore300}/300</div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#a99b88]">
                <Clock className="h-3.5 w-3.5 text-[#e4c686]" /> AI 为文化课省时
              </div>
              <div className="font-display mt-1 text-2xl font-bold text-[#e4c686]">
                +{savedHoursPerWeek}h
                <span className="text-xs font-normal text-[#9e907f]"> / 周</span>
              </div>
              <div className="text-[11px] text-[#9e907f]">
                等效传统 {traditionalEquivalentHours}h · 年省 {savedHoursPerYear}h
              </div>
            </div>
          </div>

          <div className={`rounded-lg border p-4 ${recommendedTrack.tone}`}>
            <div className="font-display flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              路径建议：{recommendedTrack.code}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed opacity-95">{recommendedTrack.reason}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
