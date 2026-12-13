import React from 'react';
import {
  GUITAR_BRIDGE_X,
  GUITAR_FRET12_X,
  GUITAR_NUT_X,
  GUITAR_OPEN_MIDI,
  GUITAR_SOUNDHOLE_X,
  getGuitarFretPressX,
  getGuitarFretWireX,
  getGuitarStringY,
  type GuitarFrameState,
  type GuitarRightFinger,
} from '../engine/teacherPlayerEngine';

interface GuitarTeacherStageProps {
  frame: GuitarFrameState;
  timeSec: number;
  showFingerNumbers?: boolean;
  handFilter?: 'both' | 'R' | 'L';
  onStringPluck?: (midi: number) => void;
}

const STRINGS: Array<1 | 2 | 3 | 4 | 5 | 6> = [6, 5, 4, 3, 2, 1];
const STRING_NAMES: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  6: '6弦 E',
  5: '5弦 A',
  4: '4弦 D',
  3: '3弦 G',
  2: '2弦 B',
  1: '1弦 e',
};
const STRING_WIDTHS: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
  6: 3.2,
  5: 2.7,
  4: 2.2,
  3: 1.8,
  2: 1.45,
  1: 1.15,
};
const INLAY_FRETS = [3, 5, 7, 9, 12];

const RIGHT_FINGER_BASE: Record<GuitarRightFinger, { dx: number; dy: number; restString: 1 | 2 | 3 | 4 | 5 | 6 }> = {
  p: { dx: -26, dy: -56, restString: 5 },
  i: { dx: -4, dy: -46, restString: 3 },
  m: { dx: 14, dy: -42, restString: 2 },
  a: { dx: 30, dy: -36, restString: 1 },
};

/**
 * 2.5D Concert Classical Guitar Stage:
 * - Physical 12-TET logarithmic rosewood fretboard with bone nut & mother-of-pearl inlays
 * - Left articulated fretting hand locked at 72% behind exact fret wires (+ real Barre posture)
 * - Right classical p-i-m-a picking hand over inlaid spruce soundhole
 * - Live standing-wave string oscillation strictly between fretted stop and bridge!
 */
export const GuitarTeacherStage: React.FC<GuitarTeacherStageProps> = ({
  frame,
  timeSec,
  showFingerNumbers = true,
  handFilter = 'both',
  onStringPluck,
}) => {
  const skinBase = '#f2cfb5';
  const skinMid = '#e4b796';
  const skinStroke = '#7c5138';

  const pickByFinger = new Map<GuitarRightFinger, { x: number; y: number; intensity: number }>();
  for (const act of frame.pickActions) {
    pickByFinger.set(act.rightFinger, { x: act.x, y: act.y, intensity: act.pluckIntensity });
  }

  // Highest active fretted point per string (so vibrating wave only oscillates to the right of the stop!)
  const stopXByString: Record<number, number> = {};
  for (const c of frame.frettedContacts) {
    stopXByString[c.string] = Math.max(stopXByString[c.string] ?? GUITAR_NUT_X, c.x);
  }
  if (frame.barreFret) {
    const bx = getGuitarFretPressX(frame.barreFret);
    for (const s of STRINGS) {
      stopXByString[s] = Math.max(stopXByString[s] ?? GUITAR_NUT_X, bx);
    }
  }

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[#d4a853]/35 bg-[#120d09] shadow-[0_18px_46px_rgba(4,2,1,0.68)]">
      <svg
        viewBox="0 0 960 332"
        className="block h-auto w-full select-none"
        role="img"
        aria-label="可编程数字古典吉他老师双手演奏视图"
      >
        <defs>
          <linearGradient id="spruceTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c99552" />
            <stop offset="55%" stopColor="#b07a3b" />
            <stop offset="100%" stopColor="#7c5022" />
          </linearGradient>
          <linearGradient id="rosewoodNeck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#322018" />
            <stop offset="50%" stopColor="#241610" />
            <stop offset="100%" stopColor="#190f0b" />
          </linearGradient>
          <linearGradient id="guitarSkin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f5d4bc" />
            <stop offset="100%" stopColor="#d8a682" />
          </linearGradient>
          <radialGradient id="soundholeShadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#090604" />
            <stop offset="78%" stopColor="#140c08" />
            <stop offset="100%" stopColor="#26170f" />
          </radialGradient>
        </defs>

        {/* Warm dark walnut conservatory background */}
        <rect x={0} y={0} width={960} height={332} fill="#140e0a" />

        {/* Spruce Guitar Body (Right side) */}
        <path
          d="M 624 24 Q 760 -4 960 28 L 960 288 Q 760 318 624 282 Q 594 230 604 152 Q 594 74 624 24 Z"
          fill="url(#spruceTop)"
          stroke="#4d3117"
          strokeWidth={3}
        />

        {/* Soundhole + Traditional Classical Mosaic Rosette */}
        <circle cx={GUITAR_SOUNDHOLE_X} cy={152} r={80} fill="none" stroke="#3c2313" strokeWidth={11} />
        <circle cx={GUITAR_SOUNDHOLE_X} cy={152} r={80} fill="none" stroke="#e4c27a" strokeWidth={2.2} strokeDasharray="5 4" />
        <circle cx={GUITAR_SOUNDHOLE_X} cy={152} r={73} fill="none" stroke="#a62632" strokeWidth={1.8} opacity={0.8} />
        <circle cx={GUITAR_SOUNDHOLE_X} cy={152} r={66} fill="url(#soundholeShadow)" stroke="#d4a853" strokeWidth={1.2} strokeOpacity={0.5} />

        {/* Rosewood Tie-Block Bridge */}
        <rect x={GUITAR_BRIDGE_X - 10} y={72} width={28} height={160} rx={4} fill="#26160e" stroke="#4f3321" strokeWidth={1.2} />
        <rect x={GUITAR_BRIDGE_X - 4} y={78} width={4.5} height={148} rx={1.5} fill="#f2e7d5" />

        {/* Headstock hint on far left */}
        <rect x={16} y={78} width={60} height={148} rx={6} fill="#20140e" stroke="#3d281c" strokeWidth={1.5} />

        {/* Rosewood Fretboard (Nut -> Fret 12 -> Upper extension) */}
        <rect
          x={GUITAR_NUT_X}
          y={74}
          width={GUITAR_FRET12_X - GUITAR_NUT_X + 22}
          height={156}
          rx={2}
          fill="url(#rosewoodNeck)"
          stroke="#6b4a2e"
          strokeWidth={1.5}
        />

        {/* Bone Nut */}
        <rect x={GUITAR_NUT_X - 5} y={74} width={8} height={156} rx={1.5} fill="#f5ecdc" stroke="#b9a78c" strokeWidth={0.8} />

        {/* 12 Logarithmically Spaced Brushed-Nickel Fret Wires & Fret Numbers */}
        {Array.from({ length: 12 }, (_, i) => i + 1).map((fret) => {
          const x = getGuitarFretWireX(fret);
          const midX = (getGuitarFretWireX(fret - 1) + x) / 2;
          return (
            <g key={`fret-${fret}`}>
              <line x1={x} y1={75} x2={x} y2={229} stroke="#c8bcab" strokeWidth={1.9} opacity={0.85} />
              <line x1={x + 1.2} y1={75} x2={x + 1.2} y2={229} stroke="#140c08" strokeWidth={0.9} opacity={0.7} />

              {/* Pearl Fretboard Inlays */}
              {INLAY_FRETS.includes(fret) && fret !== 12 && (
                <circle cx={midX} cy={152} r={4.5} fill="#efe3cd" opacity={0.55} />
              )}
              {fret === 12 && (
                <>
                  <circle cx={midX} cy={122} r={4.2} fill="#efe3cd" opacity={0.6} />
                  <circle cx={midX} cy={182} r={4.2} fill="#efe3cd" opacity={0.6} />
                </>
              )}

              {/* Engraved fret index */}
              <text
                x={midX}
                y={64}
                textAnchor="middle"
                fontSize="10"
                className="font-mono-num"
                fill={INLAY_FRETS.includes(fret) ? '#e4c686' : '#8a7b69'}
                fontWeight={INLAY_FRETS.includes(fret) ? '700' : '500'}
              >
                {fret}
              </text>
            </g>
          );
        })}

        {/* Active Chord Name & Technical Badge in Header Strip */}
        <text
          x={GUITAR_NUT_X}
          y={32}
          fontSize="12"
          fontWeight="700"
          fill="#f6efe2"
          fontFamily="'Noto Serif SC', Georgia, serif"
        >
          {frame.activeChordName ? `当前和声把位：${frame.activeChordName}` : '古典吉他标准定弦 · E A D G B e'}
        </text>
        <text
          x={GUITAR_FRET12_X - 42}
          y={32}
          textAnchor="end"
          fontSize="10.5"
          fill="#d4a853"
        >
          左手按品位：品丝后方 72% 黄金压点
        </text>

        {/* 6 Strings (Standing-wave vibration strictly between active stop and bridge!) */}
        {STRINGS.map((s) => {
          const y = getGuitarStringY(s);
          const vib = frame.stringVibrations[s] ?? 0;
          const stopX = stopXByString[s] ?? GUITAR_NUT_X;
          const isWoundBass = s >= 4;
          const baseColor = isWoundBass ? '#d4a96a' : '#f2ece1';
          const activeGlow = vib > 0.08;
          const amp = vib * 5.8 * Math.sin(timeSec * (46 + (7 - s) * 14));
          const midVibX = (stopX + GUITAR_BRIDGE_X) / 2;

          return (
            <g
              key={`str-${s}`}
              className="cursor-pointer"
              onClick={() => onStringPluck?.(GUITAR_OPEN_MIDI[s])}
            >
              {/* String label on headstock */}
              <text
                x={44}
                y={y + 3.5}
                textAnchor="middle"
                fontSize="9.5"
                className="font-mono-num"
                fill={activeGlow ? '#f0d28b' : '#9e8f7c'}
                fontWeight={activeGlow ? '700' : '500'}
              >
                {STRING_NAMES[s]}
              </text>

              {/* Still portion (Nut -> Fretted stop) */}
              {stopX > GUITAR_NUT_X && (
                <line
                  x1={GUITAR_NUT_X}
                  y1={y}
                  x2={stopX}
                  y2={y}
                  stroke={baseColor}
                  strokeOpacity={0.55}
                  strokeWidth={STRING_WIDTHS[s]}
                />
              )}

              {/* Live vibrating standing-wave span (Fretted stop -> Bridge) */}
              {activeGlow && (
                <path
                  d={`M ${stopX} ${y} Q ${midVibX} ${y - amp * 1.4} ${GUITAR_BRIDGE_X} ${y}`}
                  fill="none"
                  stroke="#f4d58d"
                  strokeWidth={STRING_WIDTHS[s] + 2.8}
                  strokeOpacity={vib * 0.38}
                />
              )}
              <path
                d={`M ${stopX} ${y} Q ${midVibX} ${y + amp} ${GUITAR_BRIDGE_X} ${y}`}
                fill="none"
                stroke={activeGlow ? '#fff2d0' : baseColor}
                strokeWidth={STRING_WIDTHS[s]}
                strokeOpacity={activeGlow ? 1 : 0.85}
              />
            </g>
          );
        })}

        {/* LEFT FRETTING HAND (Approaching from bottom of fretboard) */}
        <g opacity={handFilter === 'R' ? 0.25 : 0.96} className="pointer-events-none">
          {/* Smooth left palm & cuff underneath the neck */}
          <path
            d={`M ${frame.leftPalmX - 42} 332 L ${frame.leftPalmX - 34} 288 Q ${frame.leftPalmX} 266 ${frame.leftPalmX + 34} 288 L ${frame.leftPalmX + 42} 332 Z`}
            fill="#2c241e"
            stroke="#4a3c30"
            strokeWidth={1.1}
          />
          <ellipse
            cx={frame.leftPalmX}
            cy={frame.leftPalmY + 20}
            rx={44}
            ry={24}
            fill="url(#guitarSkin)"
            stroke={skinStroke}
            strokeWidth={1.2}
          />

          {/* Real Barre Index Finger Bar when barreFret is active (e.g. F Major) */}
          {frame.barreFret && (() => {
            const bx = getGuitarFretPressX(frame.barreFret);
            return (
              <g>
                <line
                  x1={bx}
                  y1={86}
                  x2={bx}
                  y2={252}
                  stroke={skinStroke}
                  strokeWidth={17}
                  strokeLinecap="round"
                />
                <line
                  x1={bx}
                  y1={86}
                  x2={bx}
                  y2={252}
                  stroke={skinBase}
                  strokeWidth={14.5}
                  strokeLinecap="round"
                />
                <rect
                  x={bx - 38}
                  y={236}
                  width={76}
                  height={19}
                  rx={4}
                  fill="#a62632"
                  stroke="#f6efe2"
                  strokeWidth={0.9}
                />
                <text
                  x={bx}
                  y={249}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#fff8ee"
                >
                  1指大横按
                </text>
              </g>
            );
          })()}

          {/* Individual Articulated Left Fretting Fingers (1..4) */}
          {frame.frettedContacts
            .filter((c) => !(frame.barreFret && c.leftFinger === 1 && c.fret === frame.barreFret))
            .map((c) => {
              const knuckleX = frame.leftPalmX + (c.leftFinger - 2.5) * 20;
              const knuckleY = frame.leftPalmY + 4;
              const pipX = knuckleX * 0.45 + c.x * 0.55;
              const pipY = knuckleY * 0.52 + c.y * 0.48 + 12;

              return (
                <g key={`lf-${c.string}-${c.fret}-${c.leftFinger}`}>
                  <line x1={knuckleX} y1={knuckleY} x2={pipX} y2={pipY} stroke={skinStroke} strokeWidth={14} strokeLinecap="round" />
                  <line x1={knuckleX} y1={knuckleY} x2={pipX} y2={pipY} stroke={skinMid} strokeWidth={12} strokeLinecap="round" />
                  <line x1={pipX} y1={pipY} x2={c.x} y2={c.y} stroke={skinStroke} strokeWidth={12} strokeLinecap="round" />
                  <line x1={pipX} y1={pipY} x2={c.x} y2={c.y} stroke={skinBase} strokeWidth={10} strokeLinecap="round" />

                  <circle cx={c.x} cy={c.y} r={11.5} fill="rgba(95, 160, 216, 0.35)" />
                  <circle cx={c.x} cy={c.y} r={8.5} fill="#5fa0d8" stroke="#140d09" strokeWidth={1.5} />
                  {showFingerNumbers && (
                    <text
                      x={c.x}
                      y={c.y + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="800"
                      className="font-mono-num"
                      fill="#f6efe2"
                    >
                      {c.leftFinger}
                    </text>
                  )}
                </g>
              );
            })}
        </g>

        {/* RIGHT CLASSICAL PICKING HAND (p, i, m, a over Soundhole) */}
        <g opacity={handFilter === 'L' ? 0.25 : 0.96} className="pointer-events-none">
          {/* Right hand cuff & arched wrist resting above treble bout */}
          <path
            d={`M ${GUITAR_SOUNDHOLE_X + 26} 0 L ${GUITAR_SOUNDHOLE_X + 94} 0 L ${GUITAR_SOUNDHOLE_X + 74} 46 Q ${GUITAR_SOUNDHOLE_X + 42} 54 ${GUITAR_SOUNDHOLE_X + 18} 42 Z`}
            fill="#2c241e"
            stroke="#4a3c30"
            strokeWidth={1.1}
          />
          <ellipse
            cx={GUITAR_SOUNDHOLE_X + 24}
            cy={76}
            rx={44}
            ry={30}
            fill="url(#guitarSkin)"
            stroke={skinStroke}
            strokeWidth={1.2}
          />
          <text
            x={GUITAR_SOUNDHOLE_X + 28}
            y={74}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#8c5a18"
          >
            右手 p·i·m·a
          </text>

          {(['p', 'i', 'm', 'a'] as GuitarRightFinger[]).map((rf) => {
            const base = RIGHT_FINGER_BASE[rf];
            const active = pickByFinger.get(rf);
            const mcpX = GUITAR_SOUNDHOLE_X + base.dx + 14;
            const mcpY = 92;
            const targetX = active ? active.x : GUITAR_SOUNDHOLE_X + base.dx;
            const restY = getGuitarStringY(base.restString) - 4;
            // Realistic classical pluck recoil: thumb p pushes down, i-m-a curl slightly up!
            const recoilY = active ? (rf === 'p' ? active.intensity * 7 : -active.intensity * 8) : 0;
            const tipX = targetX;
            const tipY = (active ? active.y : restY) + recoilY;
            const pipX = mcpX * 0.45 + tipX * 0.55 + (rf === 'p' ? -8 : 5);
            const pipY = mcpY * 0.5 + tipY * 0.5;
            const isPlucking = Boolean(active && active.intensity > 0.12);

            return (
              <g key={`rf-${rf}`}>
                <line x1={mcpX} y1={mcpY} x2={pipX} y2={pipY} stroke={skinStroke} strokeWidth={rf === 'p' ? 14 : 11.5} strokeLinecap="round" />
                <line x1={mcpX} y1={mcpY} x2={pipX} y2={pipY} stroke={skinMid} strokeWidth={rf === 'p' ? 12 : 9.5} strokeLinecap="round" />
                <line x1={pipX} y1={pipY} x2={tipX} y2={tipY} stroke={skinStroke} strokeWidth={rf === 'p' ? 12.5 : 10} strokeLinecap="round" />
                <line x1={pipX} y1={pipY} x2={tipX} y2={tipY} stroke={skinBase} strokeWidth={rf === 'p' ? 10.5 : 8} strokeLinecap="round" />

                {isPlucking && (
                  <circle cx={tipX} cy={tipY} r={14} fill="rgba(226, 182, 89, 0.48)" />
                )}
                <circle
                  cx={tipX}
                  cy={tipY}
                  r={isPlucking ? 9.5 : 7.5}
                  fill={isPlucking ? '#e2b659' : '#f7dec8'}
                  stroke={isPlucking ? '#17110c' : skinStroke}
                  strokeWidth={isPlucking ? 1.7 : 1}
                />
                {showFingerNumbers && (
                  <text
                    x={tipX}
                    y={tipY + 3.4}
                    textAnchor="middle"
                    fontSize={isPlucking ? '10.5' : '9'}
                    fontWeight="800"
                    className="font-mono-num"
                    fill={isPlucking ? '#17110c' : '#5c3b27'}
                  >
                    {rf}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
