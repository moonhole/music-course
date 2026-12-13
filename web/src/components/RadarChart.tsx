import React from 'react';
import type { TalentRadarScores } from '../types/curriculum';

interface RadarChartProps {
  scores: TalentRadarScores;
  ccomBaseline?: TalentRadarScores;
  provincialBaseline?: TalentRadarScores;
  theme?: 'dark' | 'urtext';
}

const AXES: Array<{ key: keyof TalentRadarScores; label: string }> = [
  { key: 'pitchDiscrimination', label: '音高辨别力' },
  { key: 'auditoryMemory', label: '听觉工作记忆' },
  { key: 'rhythmicPrecision', label: '微时值节奏' },
  { key: 'harmonicSyntax', label: '和声调式语法' },
  { key: 'audiationTransfer', label: '内听觉视唱' },
  { key: 'structuralAnalysis', label: '结构分析迁移' },
];

const DEFAULT_CCOM: TalentRadarScores = {
  pitchDiscrimination: 88,
  auditoryMemory: 86,
  rhythmicPrecision: 85,
  harmonicSyntax: 84,
  audiationTransfer: 88,
  structuralAnalysis: 82,
};

const DEFAULT_PROVINCIAL: TalentRadarScores = {
  pitchDiscrimination: 76,
  auditoryMemory: 74,
  rhythmicPrecision: 75,
  harmonicSyntax: 72,
  audiationTransfer: 76,
  structuralAnalysis: 68,
};

export const RadarChart: React.FC<RadarChartProps> = ({
  scores,
  ccomBaseline = DEFAULT_CCOM,
  provincialBaseline = DEFAULT_PROVINCIAL,
  theme = 'urtext',
}) => {
  const cx = 210;
  const cy = 172;
  const radius = 104;
  const isUrtext = theme === 'urtext';

  const pointAt = (axisIndex: number, value: number): [number, number] => {
    const angle = -Math.PI / 2 + (axisIndex * 2 * Math.PI) / AXES.length;
    const r = (Math.max(0, Math.min(100, value)) / 100) * radius;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const toPolygon = (data: TalentRadarScores) =>
    AXES.map((a, idx) => pointAt(idx, data[a.key]).join(',')).join(' ');

  return (
    <svg
      viewBox="0 0 420 348"
      className="mx-auto h-auto w-full max-w-[420px] select-none"
      role="img"
      aria-label="六维音乐认知天赋雷达图"
    >
      {/* Concentric compass rings */}
      {[25, 50, 75, 100].map((level) => (
        <polygon
          key={level}
          points={AXES.map((_, idx) => pointAt(idx, level).join(',')).join(' ')}
          fill="none"
          stroke={isUrtext ? 'rgba(92, 74, 56, 0.28)' : '#2d241d'}
          strokeWidth={level === 100 ? 1.4 : 1}
        />
      ))}

      {/* Axis spokes & non-overlapping labels with scores */}
      {AXES.map((axis, idx) => {
        const [x2, y2] = pointAt(idx, 100);
        const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / AXES.length;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const lx = cx + (radius + 26) * cosA;
        const ly = cy + (radius + 24) * sinA;
        const anchor = Math.abs(cosA) < 0.2 ? 'middle' : cosA > 0 ? 'start' : 'end';
        const val = scores[axis.key];
        return (
          <g key={axis.key}>
            <line
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke={isUrtext ? 'rgba(92, 74, 56, 0.32)' : '#3d3126'}
              strokeWidth={1}
            />
            <text
              x={lx}
              y={sinA < -0.5 ? ly - 8 : sinA > 0.5 ? ly + 6 : ly - 2}
              textAnchor={anchor}
              fontSize="11.5"
              fontFamily="'Noto Serif SC', Georgia, serif"
              fontWeight="700"
              fill={isUrtext ? '#2c221a' : '#e5dac9'}
            >
              {axis.label}
            </text>
            <text
              x={lx}
              y={sinA < -0.5 ? ly + 6 : sinA > 0.5 ? ly + 20 : ly + 12}
              textAnchor={anchor}
              fontSize="11"
              className="font-mono-num"
              fontWeight="700"
              fill={isUrtext ? '#8f5a12' : '#d4a853'}
            >
              {val} 分
            </text>
          </g>
        );
      })}

      {/* Provincial Dual-Track Baseline */}
      <polygon
        points={toPolygon(provincialBaseline)}
        fill={isUrtext ? 'rgba(28, 105, 75, 0.08)' : 'rgba(56, 189, 248, 0.08)'}
        stroke={isUrtext ? '#1c694b' : '#38bdf8'}
        strokeWidth={1.3}
        strokeDasharray="4 3"
      />

      {/* CCOM Conservatory Middle School Baseline */}
      <polygon
        points={toPolygon(ccomBaseline)}
        fill={isUrtext ? 'rgba(159, 42, 43, 0.07)' : 'rgba(244, 63, 94, 0.06)'}
        stroke={isUrtext ? '#9f2a2b' : '#fb7185'}
        strokeWidth={1.4}
        strokeDasharray="5 3"
      />

      {/* Current Student Data */}
      <polygon
        points={toPolygon(scores)}
        fill={isUrtext ? 'rgba(176, 118, 28, 0.24)' : 'rgba(212, 168, 83, 0.24)'}
        stroke={isUrtext ? '#996414' : '#d4a853'}
        strokeWidth={2.4}
      />

      {/* Student vertex dots */}
      {AXES.map((axis, idx) => {
        const [px, py] = pointAt(idx, scores[axis.key]);
        return (
          <circle
            key={`dot-${axis.key}`}
            cx={px}
            cy={py}
            r={4.2}
            fill={isUrtext ? '#996414' : '#d4a853'}
            stroke={isUrtext ? '#f6efe2' : '#120e0b'}
            strokeWidth={1.6}
          />
        );
      })}
    </svg>
  );
};
