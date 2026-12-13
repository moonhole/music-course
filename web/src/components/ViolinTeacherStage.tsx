import React from 'react';
import {
  VIOLIN_BRIDGE_X,
  VIOLIN_FINGERBOARD_END_X,
  VIOLIN_NUT_X,
  VIOLIN_OPEN_MIDI,
  VIOLIN_POSITION_BASE_SEMI,
  VIOLIN_POSITION_ROMAN,
  VIOLIN_SOUNDING_POINT_X,
  VIOLIN_STRING_LABELS,
  getViolinStopX,
  getViolinStringY,
  type ViolinFrameState,
  type ViolinPosition,
  type ViolinString,
} from '../engine/teacherPlayerEngine';

interface ViolinTeacherStageProps {
  frame: ViolinFrameState;
  timeSec: number;
  showFingerNumbers?: boolean;
  handFilter?: 'both' | 'R' | 'L';
  onStringBow?: (midi: number) => void;
}

const STRINGS: ViolinString[] = [1, 2, 3, 4];
const STRING_WIDTHS: Record<ViolinString, number> = {
  1: 1.2,
  2: 1.65,
  3: 2.15,
  4: 2.75,
};
const STRING_COLORS: Record<ViolinString, string> = {
  1: '#edf2f7', // Steel E
  2: '#e4dfd5', // Aluminum A
  3: '#dbcba9', // Silver D
  4: '#cca15f', // Wound Gold-Silver G
};
const DISPLAY_POSITIONS: Array<{ pos: ViolinPosition; startSemi: number; endSemi: number }> = [
  { pos: 1, startSemi: 1.0, endSemi: 4.35 },
  { pos: 3, startSemi: 4.85, endSemi: 8.35 },
  { pos: 5, startSemi: 8.85, endSemi: 13.4 },
];

function bowZoneLabel(progress: number): string {
  if (progress < 0.34) return '弓根段';
  if (progress > 0.66) return '弓尖段';
  return '中弓段';
}

/**
 * 2.5D Stradivarius Concert Violin Stage:
 * - Anatomically authentic 90° CCW front-plate geometry (Scroll LEFT, Chinrest BOTTOM-RIGHT on G-string side)
 * - Exact Mersenne logarithmic fretless ebony fingerboard (I / III / V position brackets, zero frets!)
 * - Articulated left hand (1–4 fingers) gliding seamlessly across shifts with vibrato shimmer
 * - Pernambuco wood bow + white horsehair + ebony frog sweeping down (Π) & up (V) across active string plane
 * - Live standing-wave string oscillation strictly between left finger stop and maple bridge
 */
export const ViolinTeacherStage: React.FC<ViolinTeacherStageProps> = ({
  frame,
  timeSec,
  showFingerNumbers = true,
  handFilter = 'both',
  onStringBow,
}) => {
  const skinBase = '#f2cfb5';
  const skinMid = '#e4b796';
  const skinStroke = '#7c5138';

  const activeStringY = getViolinStringY(frame.activeString);
  // Subtle left-hand vibrato shimmer (~5.8 Hz) on stopped sustained notes
  const vibratoDx =
    frame.activeEvent && frame.activeEvent.leftFinger > 0
      ? Math.sin(timeSec * 36) * 1.35
      : 0;

  // Bow geometry centered at sounding point (x = VIOLIN_SOUNDING_POINT_X)
  // bowProgress = 0 (Frog near string) -> 1 (Tip near string); Down-bow pulls Frog DOWN!
  const bowHairLen = 196;
  const frogOffsetY = 20 + frame.bowProgress * (bowHairLen - 34);
  const tipOffsetY = frogOffsetY - bowHairLen;
  const bowStickOffsetX = 11; // Pernambuco stick sits slightly right of horsehair ribbon

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[#d4a853]/35 bg-[#120d09] shadow-[0_18px_46px_rgba(4,2,1,0.68)]">
      <svg
        viewBox="0 0 960 332"
        className="block h-auto w-full select-none"
        role="img"
        aria-label="可编程数字小提琴老师四弦把位与运弓视图"
      >
        <defs>
          <radialGradient id="cremonaVarnish" cx="46%" cy="48%" r="62%">
            <stop offset="0%" stopColor="#d17733" />
            <stop offset="48%" stopColor="#a74919" />
            <stop offset="85%" stopColor="#6c270c" />
            <stop offset="100%" stopColor="#431506" />
          </radialGradient>
          <linearGradient id="ebonyBoard" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#262220" />
            <stop offset="45%" stopColor="#141110" />
            <stop offset="100%" stopColor="#0b0908" />
          </linearGradient>
          <linearGradient id="mapleNeck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c48a4c" />
            <stop offset="50%" stopColor="#a96e33" />
            <stop offset="100%" stopColor="#75471c" />
          </linearGradient>
          <linearGradient id="pernambucoStick" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#6b1e10" />
            <stop offset="55%" stopColor="#9f371d" />
            <stop offset="100%" stopColor="#52140a" />
          </linearGradient>
          <linearGradient id="violinSkin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f5d4bc" />
            <stop offset="100%" stopColor="#d8a682" />
          </linearGradient>
          <radialGradient id="rosinGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff3c7" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#e2b659" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#e2b659" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Warm dark walnut conservatory background */}
        <rect x={0} y={0} width={960} height={332} fill="#140e0a" />

        {/* Header telemetry strip cleanly left of the violin bout & bow */}
        <text
          x={22}
          y={27}
          fontSize="12"
          fontWeight="700"
          fill="#f6efe2"
          fontFamily="'Noto Serif SC', Georgia, serif"
        >
          小提琴无品乌木指板 · 当前第 {VIOLIN_POSITION_ROMAN[frame.activePosition]} 把位（{VIOLIN_STRING_LABELS[frame.activeString]}）
        </text>
        <text
          x={548}
          y={27}
          textAnchor="end"
          fontSize="10.5"
          fill="#d4a853"
        >
          梅森对数无品音位 · 0空弦 / 1–4指
        </text>

        {/* ================================================================
            1. CREMONESE STRADIVARIUS VIOLIN BODY (Spruce Top + C-Bouts + f-Holes)
           ================================================================ */}
        <g>
          {/* Outer purfling silhouette (Upper bout -> C-bout waist -> Lower bout) */}
          <path
            d="M 468 118
               C 476 58, 534 32, 588 44
               C 614 50, 622 68, 646 70
               C 672 72, 684 44, 738 28
               C 818 6, 922 44, 938 116
               C 948 162, 948 176, 938 214
               C 922 284, 818 320, 738 298
               C 684 282, 672 254, 646 256
               C 622 258, 614 276, 588 282
               C 534 294, 476 268, 468 208 Z"
            fill="url(#cremonaVarnish)"
            stroke="#361205"
            strokeWidth={3.5}
          />
          {/* Delicate inlaid double purfling highlight */}
          <path
            d="M 476 122
               C 484 66, 536 41, 586 52
               C 610 57, 619 76, 646 78
               C 676 80, 688 52, 740 36
               C 815 15, 914 51, 929 119
               C 938 162, 938 174, 929 211
               C 914 277, 815 311, 740 290
               C 688 274, 676 246, 646 248
               C 619 250, 610 269, 586 274
               C 536 285, 484 260, 476 204 Z"
            fill="none"
            stroke="#f0bd73"
            strokeOpacity={0.28}
            strokeWidth={1.2}
          />

          {/* Sculpted Treble & Bass f-Holes */}
          <path
            d="M 608 88 C 632 82, 678 72, 712 80 C 696 86, 650 92, 618 95 Z"
            fill="#190803"
            stroke="#4b1a09"
            strokeWidth={1}
          />
          <circle cx={612} cy={90} r={4.5} fill="#190803" />
          <circle cx={710} cy={80} r={5.2} fill="#190803" />

          <path
            d="M 608 236 C 632 242, 678 252, 712 244 C 696 238, 650 232, 618 229 Z"
            fill="#190803"
            stroke="#4b1a09"
            strokeWidth={1}
          />
          <circle cx={612} cy={234} r={4.5} fill="#190803" />
          <circle cx={710} cy={244} r={5.2} fill="#190803" />

          {/* Carved Maple Bridge (琴码) */}
          <rect
            x={VIOLIN_BRIDGE_X - 4}
            y={104}
            width={9}
            height={114}
            rx={2.5}
            fill="#e8c897"
            stroke="#8a5f32"
            strokeWidth={1.3}
          />
          <line x1={VIOLIN_BRIDGE_X + 0.5} y1={108} x2={VIOLIN_BRIDGE_X + 0.5} y2={214} stroke="#9c6c39" strokeWidth={1} opacity={0.6} />

          {/* Ebony Tailpiece (拉弦板) + 4 Brass Fine Tuners */}
          <polygon
            points="742,114 888,136 888,186 742,208"
            fill="#151211"
            stroke="#3d342e"
            strokeWidth={1.4}
          />
          {STRINGS.map((s) => {
            const y = getViolinStringY(s);
            return (
              <circle
                key={`tuner-${s}`}
                cx={754}
                cy={y}
                r={3.5}
                fill="#d4a853"
                stroke="#3d2a12"
                strokeWidth={0.9}
              />
            );
          })}
          {/* Endbutton */}
          <rect x={934} y={154} width={9} height={14} rx={3} fill="#181412" stroke="#d4a853" strokeWidth={0.8} />

          {/* Anatomically Accurate Ebony Chinrest (腮托, Bottom-Right G-String Side!) */}
          <path
            d="M 780 236 C 804 220, 882 216, 916 238 C 932 252, 926 286, 892 296 C 852 304, 796 292, 774 268 C 766 256, 770 242, 780 236 Z"
            fill="#161211"
            stroke="#3b312a"
            strokeWidth={1.6}
          />
          <path
            d="M 792 246 C 818 232, 878 230, 904 246 C 912 256, 904 278, 880 284 C 846 290, 804 278, 792 260 Z"
            fill="#221c19"
            opacity={0.75}
          />
        </g>

        {/* ================================================================
            2. CARVED SCROLL, PEGBOX & TAPERED FRETLESS EBONY FINGERBOARD
           ================================================================ */}
        <g>
          {/* Maple neck backing */}
          <rect x={96} y={108} width={380} height={106} rx={8} fill="url(#mapleNeck)" stroke="#5c3513" strokeWidth={1.4} />

          {/* Pegbox & Scroll silhouette on far left */}
          <path
            d="M 18 142 C 12 126, 28 112, 46 118 C 56 122, 62 128, 74 126 L 112 114 L 112 208 L 74 196 C 62 194, 56 200, 46 204 C 28 210, 12 196, 18 180 C 22 170, 22 152, 18 142 Z"
            fill="#8c461c"
            stroke="#441c09"
            strokeWidth={1.8}
          />
          {/* Carved Scroll Spiral */}
          <circle cx={36} cy={161} r={14} fill="#6e3110" stroke="#c98548" strokeWidth={1.3} />
          <circle cx={36} cy={161} r={7} fill="#441c09" stroke="#d99a5b" strokeWidth={1} />
          {/* 4 Ebony Tuning Pegs (2 top, 2 bottom) */}
          <ellipse cx={72} cy={104} rx={8} ry={13} fill="#181412" stroke="#3a3029" strokeWidth={1} />
          <ellipse cx={96} cy={100} rx={8} ry={13} fill="#181412" stroke="#3a3029" strokeWidth={1} />
          <ellipse cx={72} cy={218} rx={8} ry={13} fill="#181412" stroke="#3a3029" strokeWidth={1} />
          <ellipse cx={96} cy={222} rx={8} ry={13} fill="#181412" stroke="#3a3029" strokeWidth={1} />

          {/* Fretless Tapered Jet-Black Ebony Fingerboard */}
          <polygon
            points={`${VIOLIN_NUT_X},104 ${VIOLIN_FINGERBOARD_END_X},96 ${VIOLIN_FINGERBOARD_END_X},226 ${VIOLIN_NUT_X},218`}
            fill="url(#ebonyBoard)"
            stroke="#42362d"
            strokeWidth={1.5}
          />
          {/* Ebony Nut (弦枕) */}
          <rect x={VIOLIN_NUT_X - 4} y={104} width={6} height={114} rx={1.5} fill="#2c2623" stroke="#66584b" strokeWidth={0.9} />

          {/* Subtle Pedagogical Position Brackets (I / III / V) — NOT physical frets! */}
          {DISPLAY_POSITIONS.map(({ pos, startSemi, endSemi }) => {
            const xStart = getViolinStopX(startSemi);
            const xEnd = getViolinStopX(endSemi);
            const anchorX = getViolinStopX(VIOLIN_POSITION_BASE_SEMI[pos]);
            const isCurr = frame.activePosition === pos;
            return (
              <g key={`pos-bracket-${pos}`}>
                {/* Faint vertical reference hairline at 1st-finger anchor (purely pedagogical guide) */}
                <line
                  x1={anchorX}
                  y1={96}
                  x2={anchorX}
                  y2={224}
                  stroke={isCurr ? '#d4a853' : '#7b6d5c'}
                  strokeDasharray="3 4"
                  strokeWidth={isCurr ? 1.25 : 0.75}
                  strokeOpacity={isCurr ? 0.58 : 0.22}
                />
                {/* Crisp non-overlapping position bracket above fingerboard */}
                <path
                  d={`M ${xStart} 86 L ${xStart} 79 L ${xEnd} 79 L ${xEnd} 86`}
                  fill="none"
                  stroke={isCurr ? '#e2b659' : '#7b6d5c'}
                  strokeWidth={isCurr ? 1.8 : 1}
                  strokeOpacity={isCurr ? 0.95 : 0.45}
                />
                <rect
                  x={(xStart + xEnd) / 2 - 26}
                  y={58}
                  width={52}
                  height={17}
                  rx={3}
                  fill={isCurr ? '#2b2014' : '#18120e'}
                  stroke={isCurr ? '#d4a853' : '#4a3d31'}
                  strokeWidth={isCurr ? 1.1 : 0.7}
                />
                <text
                  x={(xStart + xEnd) / 2}
                  y={70}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={isCurr ? '800' : '600'}
                  fill={isCurr ? '#f2d699' : '#9c8d7b'}
                >
                  第 {VIOLIN_POSITION_ROMAN[pos]} 把位
                </text>
              </g>
            );
          })}

          {/* Sounding Point Zone Label between Fingerboard End & Bridge */}
          <line
            x1={VIOLIN_SOUNDING_POINT_X}
            y1={92}
            x2={VIOLIN_SOUNDING_POINT_X}
            y2={230}
            stroke="#d4a853"
            strokeDasharray="2 4"
            strokeWidth={0.9}
            strokeOpacity={0.35}
          />
        </g>

        {/* ================================================================
            3. FOUR VIOLIN STRINGS (E1 TOP -> G4 BOTTOM, Live Standing Wave)
           ================================================================ */}
        {STRINGS.map((s) => {
          const y = getViolinStringY(s);
          const vib = frame.stringVibrations[s] ?? 0;
          const isActiveStr = frame.activeString === s && vib > 0.08;
          const stopX = isActiveStr ? frame.stopX + vibratoDx : VIOLIN_NUT_X;
          const amp = vib * 4.4 * Math.sin(timeSec * (54 + (5 - s) * 18));
          const midVibX = (stopX + VIOLIN_BRIDGE_X) / 2;

          return (
            <g
              key={`vstr-${s}`}
              className="cursor-pointer"
              onClick={() => onStringBow?.(VIOLIN_OPEN_MIDI[s])}
            >
              {/* String label pill on pegbox side */}
              <rect
                x={58}
                y={y - 8.5}
                width={44}
                height={17}
                rx={3}
                fill={isActiveStr ? '#2d2115' : '#19120d'}
                stroke={isActiveStr ? '#d4a853' : '#4a3b2e'}
                strokeWidth={isActiveStr ? 1.1 : 0.7}
              />
              <text
                x={80}
                y={y + 3.5}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight={isActiveStr ? '800' : '600'}
                className="font-mono-num"
                fill={isActiveStr ? '#f4d58d' : '#b2a390'}
              >
                {VIOLIN_STRING_LABELS[s]}
              </text>

              {/* Behind-finger still segment (Nut -> Stop) */}
              {stopX > VIOLIN_NUT_X && (
                <line
                  x1={VIOLIN_NUT_X}
                  y1={y}
                  x2={stopX}
                  y2={y}
                  stroke={STRING_COLORS[s]}
                  strokeOpacity={0.5}
                  strokeWidth={STRING_WIDTHS[s]}
                />
              )}

              {/* Active vibrating standing-wave span (Stop -> Bridge) */}
              {isActiveStr && (
                <path
                  d={`M ${stopX} ${y} Q ${midVibX} ${y - amp * 1.45} ${VIOLIN_BRIDGE_X} ${y}`}
                  fill="none"
                  stroke="#f4d58d"
                  strokeWidth={STRING_WIDTHS[s] + 2.6}
                  strokeOpacity={vib * 0.4}
                />
              )}
              <path
                d={`M ${stopX} ${y} Q ${midVibX} ${y + amp} ${VIOLIN_BRIDGE_X} ${y}`}
                fill="none"
                stroke={isActiveStr ? '#fff6da' : STRING_COLORS[s]}
                strokeWidth={STRING_WIDTHS[s]}
                strokeOpacity={isActiveStr ? 1 : 0.88}
              />

              {/* Afterlength segment (Bridge -> Tailpiece fine tuner) */}
              <line
                x1={VIOLIN_BRIDGE_X}
                y1={y}
                x2={754}
                y2={y}
                stroke={STRING_COLORS[s]}
                strokeOpacity={0.75}
                strokeWidth={STRING_WIDTHS[s] * 0.9}
              />

              {/* Open string resonance diamond halo when finger === 0 */}
              {isActiveStr && frame.activeFinger === 0 && (
                <g>
                  <circle cx={VIOLIN_NUT_X + 6} cy={y} r={9.5} fill="rgba(226, 182, 89, 0.35)" />
                  <circle cx={VIOLIN_NUT_X + 6} cy={y} r={6.8} fill="#d4a853" stroke="#140d09" strokeWidth={1.2} />
                  {showFingerNumbers && (
                    <text
                      x={VIOLIN_NUT_X + 6}
                      y={y + 3.2}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="800"
                      className="font-mono-num"
                      fill="#17110c"
                    >
                      0
                    </text>
                  )}
                </g>
              )}
            </g>
          );
        })}

        {/* ================================================================
            4. LEFT HAND (Neck Support Palm + Articulated Fingers 1–4)
           ================================================================ */}
        <g opacity={handFilter === 'R' ? 0.22 : 0.96} className="pointer-events-none">
          {/* Sleeve cuff & palm sliding smoothly along the maple neck */}
          <path
            d={`M ${frame.leftPalmX - 38} 332 L ${frame.leftPalmX - 30} 290 Q ${frame.leftPalmX} 266 ${frame.leftPalmX + 30} 290 L ${frame.leftPalmX + 38} 332 Z`}
            fill="#2c241e"
            stroke="#4a3c30"
            strokeWidth={1.1}
          />
          <ellipse
            cx={frame.leftPalmX}
            cy={frame.leftPalmY + 22}
            rx={42}
            ry={24}
            fill="url(#violinSkin)"
            stroke={skinStroke}
            strokeWidth={1.2}
          />

          {/* Individual Articulated Fingers 1..4 (Render inactive first, active pressed finger on top!) */}
          {[...frame.fingerContacts]
            .sort((a, b) => Number(a.isActive) - Number(b.isActive))
            .map((fc) => {
              const knuckleX = frame.leftPalmX + (fc.finger - 2.5) * 18;
              const knuckleY = frame.leftPalmY + 6;
              const tipX = fc.x + (fc.isActive ? vibratoDx : 0);
              const tipY = fc.y;
              const pipX = knuckleX * 0.45 + tipX * 0.55;
              const pipY = knuckleY * 0.52 + tipY * 0.48 + (fc.isActive ? 8 : 14);

              return (
                <g key={`vlf-${fc.finger}`} opacity={fc.isActive ? 1 : 0.46}>
                  <line x1={knuckleX} y1={knuckleY} x2={pipX} y2={pipY} stroke={skinStroke} strokeWidth={fc.isActive ? 13.5 : 11} strokeLinecap="round" />
                  <line x1={knuckleX} y1={knuckleY} x2={pipX} y2={pipY} stroke={skinMid} strokeWidth={fc.isActive ? 11.5 : 9} strokeLinecap="round" />
                  <line x1={pipX} y1={pipY} x2={tipX} y2={tipY} stroke={skinStroke} strokeWidth={fc.isActive ? 11.5 : 9.5} strokeLinecap="round" />
                  <line x1={pipX} y1={pipY} x2={tipX} y2={tipY} stroke={skinBase} strokeWidth={fc.isActive ? 9.5 : 7.5} strokeLinecap="round" />

                  {fc.isActive && (
                    <circle cx={tipX} cy={tipY} r={12.5} fill="rgba(95, 160, 216, 0.4)" />
                  )}
                  <circle
                    cx={tipX}
                    cy={tipY}
                    r={fc.isActive ? 8.8 : 6.2}
                    fill={fc.isActive ? (frame.isShifting ? '#c43140' : '#5fa0d8') : '#d7b49b'}
                    stroke="#140d09"
                    strokeWidth={fc.isActive ? 1.5 : 1}
                  />
                  {showFingerNumbers && (
                    <text
                      x={tipX}
                      y={tipY + 3.4}
                      textAnchor="middle"
                      fontSize={fc.isActive ? '10' : '8.5'}
                      fontWeight="800"
                      className="font-mono-num"
                      fill={fc.isActive ? '#f6efe2' : '#4d3324'}
                    >
                      {fc.finger}
                    </text>
                  )}
                </g>
              );
            })}

          {/* Shift alert badge rendered ON TOP of palm/cuff so NO finger shaft ever clips its label */}
          {frame.isShifting && (
            <g>
              <rect
                x={frame.leftPalmX - 46}
                y={284}
                width={92}
                height={20}
                rx={4}
                fill="#a62632"
                stroke="#f6efe2"
                strokeWidth={1}
              />
              <text
                x={frame.leftPalmX}
                y={297.5}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#fff8ee"
              >
                换把 → 第{VIOLIN_POSITION_ROMAN[frame.activePosition]}把位
              </text>
            </g>
          )}
        </g>

        {/* ================================================================
            5. RIGHT HAND PERNAMBUCO BOW (Horsehair + Stick + Ebony Frog + Hand)
           ================================================================ */}
        <g
          opacity={handFilter === 'L' ? 0.22 : 0.98}
          className="pointer-events-none"
          transform={`rotate(${frame.bowTiltDeg.toFixed(2)}, ${VIOLIN_SOUNDING_POINT_X}, ${activeStringY})`}
        >
          {/* Rosin Contact Shimmer right where horsehair bites the sounding string */}
          {frame.bowActive && (
            <circle
              cx={VIOLIN_SOUNDING_POINT_X}
              cy={activeStringY}
              r={15}
              fill="url(#rosinGlow)"
            />
          )}

          {/* White Mongolian Horsehair Ribbon (弓毛) */}
          <line
            x1={VIOLIN_SOUNDING_POINT_X}
            y1={activeStringY + tipOffsetY + 6}
            x2={VIOLIN_SOUNDING_POINT_X}
            y2={activeStringY + frogOffsetY - 4}
            stroke="#faf4e6"
            strokeWidth={4.2}
            strokeOpacity={0.92}
          />

          {/* Pernambuco Wood Bow Stick (巴西苏木弓杆 + 暗色轮廓描边增强对比) */}
          <line
            x1={VIOLIN_SOUNDING_POINT_X + bowStickOffsetX}
            y1={activeStringY + tipOffsetY}
            x2={VIOLIN_SOUNDING_POINT_X + bowStickOffsetX}
            y2={activeStringY + frogOffsetY + 26}
            stroke="#1b0904"
            strokeWidth={7.4}
            strokeLinecap="round"
          />
          <line
            x1={VIOLIN_SOUNDING_POINT_X + bowStickOffsetX}
            y1={activeStringY + tipOffsetY}
            x2={VIOLIN_SOUNDING_POINT_X + bowStickOffsetX}
            y2={activeStringY + frogOffsetY + 26}
            stroke="url(#pernambucoStick)"
            strokeWidth={4.8}
            strokeLinecap="round"
          />
          {/* Ivory Bow Tip Head (弓尖象牙头) */}
          <path
            d={`M ${VIOLIN_SOUNDING_POINT_X + bowStickOffsetX + 2} ${activeStringY + tipOffsetY}
                L ${VIOLIN_SOUNDING_POINT_X - 2} ${activeStringY + tipOffsetY + 4}
                L ${VIOLIN_SOUNDING_POINT_X - 2} ${activeStringY + tipOffsetY + 12}
                L ${VIOLIN_SOUNDING_POINT_X + bowStickOffsetX + 2} ${activeStringY + tipOffsetY + 9} Z`}
            fill="#f4ead6"
            stroke="#6e4b2b"
            strokeWidth={0.9}
          />

          {/* Silver Wire Winding + Leather Thumb Grip */}
          <rect
            x={VIOLIN_SOUNDING_POINT_X + bowStickOffsetX - 3}
            y={activeStringY + frogOffsetY - 26}
            width={6}
            height={18}
            rx={1.5}
            fill="#d9d2c7"
            stroke="#5a5047"
            strokeWidth={0.8}
          />
          {/* Ebony Frog (乌木弓根扣 + 珍珠母贝眼) & Silver Screw Button */}
          <rect
            x={VIOLIN_SOUNDING_POINT_X - 2}
            y={activeStringY + frogOffsetY - 6}
            width={bowStickOffsetX + 4}
            height={22}
            rx={2.5}
            fill="#171311"
            stroke="#594a3d"
            strokeWidth={1}
          />
          <circle
            cx={VIOLIN_SOUNDING_POINT_X + 5}
            cy={activeStringY + frogOffsetY + 5}
            r={2.5}
            fill="#f2e7d2"
          />
          <rect
            x={VIOLIN_SOUNDING_POINT_X + bowStickOffsetX - 3.2}
            y={activeStringY + frogOffsetY + 22}
            width={6.4}
            height={8}
            rx={1.5}
            fill="#d4a853"
          />

          {/* Right Conservatory Bow Hold Hand (Rounded fingers embracing Frog & Stick) */}
          <g transform={`translate(${VIOLIN_SOUNDING_POINT_X + bowStickOffsetX + 16}, ${activeStringY + frogOffsetY + 4})`}>
            <ellipse cx={8} cy={2} rx={19} ry={22} fill="url(#violinSkin)" stroke={skinStroke} strokeWidth={1.2} />
            {[-12, -4, 4, 12].map((fy, idx) => (
              <rect
                key={`bf-${idx}`}
                x={-16}
                y={fy - 3.5}
                width={18}
                height={6.8}
                rx={3.4}
                fill={skinBase}
                stroke={skinStroke}
                strokeWidth={0.9}
              />
            ))}
          </g>
        </g>

        {/* ================================================================
            6. LIVE BOWING HUD PILL (Top-Right over Body: Π 下弓 / V 上弓 + Bow Zone)
           ================================================================ */}
        <g className="pointer-events-none">
          <rect
            x={734}
            y={14}
            width={208}
            height={34}
            rx={6}
            fill="#140e0a"
            fillOpacity={0.9}
            stroke={frame.bowActive ? '#d4a853' : '#574636'}
            strokeWidth={1.2}
          />
          <text
            x={750}
            y={35}
            fontSize="14"
            fontWeight="800"
            className="font-mono-num"
            fill={frame.bowDirection === 'down' ? '#e2b659' : '#7fe0b8'}
          >
            {frame.bowDirection === 'down' ? 'Π 下弓' : 'V 上弓'}
          </text>
          <text
            x={814}
            y={34}
            fontSize="10.5"
            fill="#e5dac9"
          >
            {bowZoneLabel(frame.bowProgress)} · {Math.round(frame.bowProgress * 100)}%
          </text>
          {/* Mini bow travel indicator bar */}
          <rect x={902} y={24} width={28} height={6} rx={3} fill="#2b2119" />
          <circle
            cx={904 + frame.bowProgress * 24}
            cy={27}
            r={3.8}
            fill={frame.bowDirection === 'down' ? '#e2b659' : '#7fe0b8'}
          />
        </g>
      </svg>
    </div>
  );
};
