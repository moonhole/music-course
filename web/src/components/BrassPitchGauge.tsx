import React from 'react';

interface BrassPitchGaugeProps {
  /** Signed cents error (-50 .. +50) */
  cents: number | null;
  frequencyHz?: number | null;
  label?: string;
}

/**
 * Analog Brushed-Brass & Ebony Conservatory Strobe/Needle Pitch Tuner (-50¢ .. 0 .. +50¢).
 */
export const BrassPitchGauge: React.FC<BrassPitchGaugeProps> = ({
  cents,
  frequencyHz = null,
  label = '基准音分校音仪',
}) => {
  const clamped = cents === null ? 0 : Math.max(-50, Math.min(50, cents));
  // Map -50..+50 cents to -58°..+58° needle angle
  const angleDeg = (clamped / 50) * 58;
  const absC = cents === null ? 0 : Math.abs(cents);
  const statusColor =
    cents === null
      ? '#9e907f'
      : absC <= 15
        ? '#34a87a'
        : absC <= 32
          ? '#d4a853'
          : '#c9414d';

  const ticks = [-50, -35, -20, -10, 0, 10, 20, 35, 50];

  return (
    <div className="flex flex-col items-center rounded-xl border border-[#d4a853]/30 bg-gradient-to-b from-[#1e1712] to-[#130e0b] px-4 py-3 shadow-inner">
      <svg viewBox="0 0 220 132" className="h-auto w-full max-w-[210px] select-none" role="img" aria-label={label}>
        {/* Outer brushed brass arc */}
        <path
          d="M 24 112 A 86 86 0 0 1 196 112"
          fill="none"
          stroke="rgba(212, 168, 83, 0.25)"
          strokeWidth={10}
          strokeLinecap="round"
        />
        {/* Sweet-spot green zone (-15¢ .. +15¢) */}
        <path
          d="M 84 30 A 86 86 0 0 1 136 30"
          fill="none"
          stroke="rgba(52, 168, 122, 0.55)"
          strokeWidth={10}
          strokeLinecap="round"
        />

        {/* Tick marks */}
        {ticks.map((t) => {
          const rad = ((-90 + (t / 50) * 58) * Math.PI) / 180;
          const r1 = 76;
          const r2 = t === 0 ? 92 : 88;
          const x1 = 110 + r1 * Math.cos(rad);
          const y1 = 112 + r1 * Math.sin(rad);
          const x2 = 110 + r2 * Math.cos(rad);
          const y2 = 112 + r2 * Math.sin(rad);
          return (
            <line
              key={t}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={t === 0 ? '#e4c686' : 'rgba(229, 218, 201, 0.45)'}
              strokeWidth={t === 0 ? 2.2 : 1.2}
            />
          );
        })}

        <text x={22} y={126} fontSize="9.5" fill="#9e907f" className="font-mono-num">-50¢</text>
        <text x={110} y={12} textAnchor="middle" fontSize="9.5" fill="#e4c686" className="font-mono-num">0¢</text>
        <text x={198} y={126} textAnchor="end" fontSize="9.5" fill="#9e907f" className="font-mono-num">+50¢</text>

        {/* Precision Brass Needle */}
        <g transform={`rotate(${angleDeg} 110 112)`} style={{ transition: 'transform 160ms ease-out' }}>
          <line x1={110} y1={112} x2={110} y2={32} stroke={statusColor} strokeWidth={2.5} strokeLinecap="round" />
        </g>
        {/* Center brass pivot jewel */}
        <circle cx={110} cy={112} r={7.5} fill="#d4a853" stroke="#140f0c" strokeWidth={2} />
        <circle cx={110} cy={112} r={2.5} fill="#1a130e" />
      </svg>

      <div className="mt-0.5 flex items-baseline gap-2.5 text-center">
        <span className="font-mono-num text-base font-bold" style={{ color: statusColor }}>
          {cents === null ? '待测音' : `${cents >= 0 ? '+' : ''}${cents}¢`}
        </span>
        {frequencyHz && (
          <span className="font-mono-num text-xs text-[#b5a795]">{frequencyHz.toFixed(1)} Hz</span>
        )}
      </div>
      <div className="text-[10.5px] tracking-wider text-[#9e907f]">{label}</div>
    </div>
  );
};
