import React from 'react';
import {
  ALL_PIANO_KEYS,
  PIANO_KEYBED_TOP,
  PIANO_MARGIN_X,
  PIANO_STAGE_WIDTH,
  type PianoFrameState,
  type PianoHandPose,
} from '../engine/teacherPlayerEngine';

interface PianoTeacherStageProps {
  frame: PianoFrameState;
  showFingerNumbers?: boolean;
  showNoteNames?: boolean;
  handFilter?: 'both' | 'R' | 'L';
  onKeyClick?: (midi: number) => void;
}

const WHITE_KEYS = ALL_PIANO_KEYS.filter((k) => !k.isBlack);
const BLACK_KEYS = ALL_PIANO_KEYS.filter((k) => k.isBlack);

const HAND_PALETTE = {
  R: {
    accent: '#e2b659',
    accentDark: '#9a6816',
    badgeText: '#17110c',
    keyFill: '#f1d392',
    blackKeyFill: '#c99738',
    glow: 'rgba(226, 182, 89, 0.5)',
  },
  L: {
    accent: '#5fa0d8',
    accentDark: '#23537d',
    badgeText: '#f6efe2',
    keyFill: '#bdd8f2',
    blackKeyFill: '#457fb3',
    glow: 'rgba(95, 160, 216, 0.48)',
  },
};

function renderArticulatedHand(
  pose: PianoHandPose,
  showFingerNumbers: boolean,
  dimmed: boolean,
) {
  if (!pose.visible) return null;
  const pal = HAND_PALETTE[pose.hand];
  const isR = pose.hand === 'R';
  const opacity = dimmed ? 0.28 : 0.96;

  // Painterly warm skin tones harmonizing with Linxi portrait
  const skinBase = '#f2cfb5';
  const skinMid = '#e5b898';
  const skinShadow = '#bf8b69';
  const skinStroke = '#7c5138';

  const crossingFinger = pose.fingers.find((f) => f.crossing);

  return (
    <g
      key={`hand-${pose.hand}`}
      opacity={opacity}
      className="pointer-events-none"
      style={{ transition: 'opacity 200ms ease' }}
    >
      {/* Subtle drop shadow cast onto the ivory keybed */}
      <ellipse
        cx={pose.palmCenterX}
        cy={pose.palmCenterY + 6}
        rx={62}
        ry={30}
        fill="rgba(12, 7, 3, 0.34)"
        filter="url(#handSoftBlur)"
      />

      {/* Forearm blazer cuff + ivory silk shirt edge matching Linxi's outfit */}
      <g transform={`rotate(${pose.wristTiltDeg} ${pose.wristX} ${pose.wristY})`}>
        {/* Warm skin wrist */}
        <path
          d={`M ${pose.wristX - 28} ${pose.wristY + 12}
              Q ${pose.palmCenterX - 42} ${pose.palmCenterY + 26} ${pose.palmCenterX - 48} ${pose.palmCenterY - 4}
              L ${pose.palmCenterX + 48} ${pose.palmCenterY - 4}
              Q ${pose.palmCenterX + 42} ${pose.palmCenterY + 26} ${pose.wristX + 28} ${pose.wristY + 12} Z`}
          fill="url(#skinPalmGrad)"
          stroke={skinStroke}
          strokeWidth={1.15}
        />

        {/* Ivory silk shirt cuff edge */}
        <path
          d={`M ${pose.wristX - 31} ${pose.wristY + 8} Q ${pose.wristX} ${pose.wristY + 15} ${pose.wristX + 31} ${pose.wristY + 8} L ${pose.wristX + 33} ${pose.wristY + 20} Q ${pose.wristX} ${pose.wristY + 27} ${pose.wristX - 33} ${pose.wristY + 20} Z`}
          fill="#f2e8d7"
          stroke="#9c8971"
          strokeWidth={1}
        />

        {/* Charcoal espresso conservatory blazer sleeve */}
        <path
          d={`M ${pose.wristX - 35} ${pose.wristY + 18} Q ${pose.wristX} ${pose.wristY + 25} ${pose.wristX + 35} ${pose.wristY + 18} L ${pose.wristX + 41} ${pose.wristY + 54} L ${pose.wristX - 41} ${pose.wristY + 54} Z`}
          fill="#2c241e"
          stroke="#4a3c30"
          strokeWidth={1.1}
        />

        {/* Arched dorsal palm bridge ("握鸡蛋" conservatory posture highlight) */}
        <ellipse
          cx={pose.palmCenterX}
          cy={pose.palmCenterY - 10}
          rx={48}
          ry={30}
          fill="url(#skinPalmGrad)"
          stroke={skinStroke}
          strokeWidth={1.2}
        />
        <ellipse
          cx={pose.palmCenterX + (isR ? -6 : 6)}
          cy={pose.palmCenterY - 17}
          rx={30}
          ry={14}
          fill="rgba(255, 244, 232, 0.34)"
        />

        {/* Hand role stamp on back of palm */}
        <text
          x={pose.palmCenterX}
          y={pose.palmCenterY - 4}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          fill={pal.accentDark}
          opacity={0.78}
        >
          {isR ? '右手 R' : '左手 L'}
        </text>
      </g>

      {/* Render 5 articulated fingers (render resting fingers first, active/crossing finger on top!) */}
      {[...pose.fingers]
        .sort((a, b) => (a.pressAmount - b.pressAmount) + (a.crossing ? 0.5 : 0) - (b.crossing ? 0.5 : 0))
        .map((f) => {
          const isPressed = f.pressAmount > 0.1;
          const baseWidth = f.finger === 1 ? 18 : f.finger === 5 ? 12.5 : 14.5;
          const tipWidth = f.finger === 1 ? 14 : f.finger === 5 ? 10 : 11.5;

          return (
            <g key={`f-${pose.hand}-${f.finger}`}>
              {/* Contact glow halo under striking fingertip */}
              {isPressed && (
                <circle
                  cx={f.tipX}
                  cy={f.tipY}
                  r={14 + f.pressAmount * 4}
                  fill={pal.glow}
                />
              )}

              {/* Proximal phalanx (MCP knuckle -> PIP middle joint) */}
              <line
                x1={f.mcpX}
                y1={f.mcpY}
                x2={f.pipX}
                y2={f.pipY}
                stroke={skinStroke}
                strokeWidth={baseWidth + 2}
                strokeLinecap="round"
              />
              <line
                x1={f.mcpX}
                y1={f.mcpY}
                x2={f.pipX}
                y2={f.pipY}
                stroke={isPressed ? skinBase : skinMid}
                strokeWidth={baseWidth}
                strokeLinecap="round"
              />

              {/* Distal phalanx (PIP middle joint -> Fingertip) */}
              <line
                x1={f.pipX}
                y1={f.pipY}
                x2={f.tipX}
                y2={f.tipY}
                stroke={skinStroke}
                strokeWidth={tipWidth + 2}
                strokeLinecap="round"
              />
              <line
                x1={f.pipX}
                y1={f.pipY}
                x2={f.tipX}
                y2={f.tipY}
                stroke={skinBase}
                strokeWidth={tipWidth}
                strokeLinecap="round"
              />

              {/* Knuckle & PIP anatomical arch highlight */}
              <circle cx={f.pipX} cy={f.pipY} r={tipWidth * 0.34} fill="rgba(255, 245, 236, 0.45)" />
              <circle cx={f.mcpX} cy={f.mcpY} r={baseWidth * 0.28} fill={skinShadow} opacity={0.28} />

              {/* Fingertip pad & active conservatory ring */}
              <circle
                cx={f.tipX}
                cy={f.tipY}
                r={isPressed ? tipWidth * 0.68 : tipWidth * 0.56}
                fill={isPressed ? pal.accent : '#f7dec8'}
                stroke={isPressed ? '#17110c' : skinStroke}
                strokeWidth={isPressed ? 1.8 : 1.1}
              />

              {/* Finger number badge (1..5) */}
              {showFingerNumbers && (
                <text
                  x={f.tipX}
                  y={f.tipY + 3.8}
                  textAnchor="middle"
                  fontSize={isPressed ? '11' : '9.5'}
                  fontWeight="800"
                  className="font-mono-num"
                  fill={isPressed ? pal.badgeText : '#5c3b27'}
                >
                  {f.finger}
                </text>
              )}
            </g>
          );
        })}

      {/* Crossing maneuver callout badge (Thumb-under / Finger-over) */}
      {crossingFinger && (
        <g>
          <rect
            x={crossingFinger.tipX - 44}
            y={PIANO_KEYBED_TOP - 28}
            width={88}
            height={22}
            rx={4}
            fill="#a62632"
            stroke="#f6efe2"
            strokeWidth={1}
          />
          <text
            x={crossingFinger.tipX}
            y={PIANO_KEYBED_TOP - 13.5}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill="#fff8ee"
          >
            {crossingFinger.crossing === 'thumb-under' ? '★ 穿指 3→1' : '★ 跨指 1→3'}
          </text>
          <line
            x1={crossingFinger.tipX}
            y1={PIANO_KEYBED_TOP - 6}
            x2={crossingFinger.tipX}
            y2={crossingFinger.tipY - 14}
            stroke="#e86f78"
            strokeWidth={1.4}
            strokeDasharray="3 2"
          />
        </g>
      )}
    </g>
  );
}

/**
 * 2.5D Stylized Conservatory Grand Piano Keyboard + 10-Finger Articulated Hands Stage.
 * Every fingertip locks to exact MIDI key coordinates at 60fps with smooth wrist arcs,
 * thumb-under/finger-over posture, and click-to-audition keys.
 */
export const PianoTeacherStage: React.FC<PianoTeacherStageProps> = ({
  frame,
  showFingerNumbers = true,
  showNoteNames = true,
  handFilter = 'both',
  onKeyClick,
}) => {
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[#d4a853]/35 bg-[#120d09] shadow-[0_18px_46px_rgba(4,2,1,0.68)]">
      <svg
        viewBox={`0 0 ${PIANO_STAGE_WIDTH} 364`}
        className="block h-auto w-full select-none"
        role="img"
        aria-label="可编程数字钢琴老师十指演奏视图"
      >
        <defs>
          <linearGradient id="mahoganyFrame" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2a1b13" />
            <stop offset="100%" stopColor="#140d09" />
          </linearGradient>
          <linearGradient id="ivoryKeyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fbf6ec" />
            <stop offset="82%" stopColor="#efe4d0" />
            <stop offset="100%" stopColor="#d9cab0" />
          </linearGradient>
          <linearGradient id="ebonyKeyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3c332c" />
            <stop offset="22%" stopColor="#1f1915" />
            <stop offset="100%" stopColor="#0f0c0a" />
          </linearGradient>
          <linearGradient id="skinPalmGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f5d4bc" />
            <stop offset="65%" stopColor="#e6b998" />
            <stop offset="100%" stopColor="#cc9773" />
          </linearGradient>
          <filter id="handSoftBlur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        {/* Concert Grand Mahogany Fallboard & Background */}
        <rect x={0} y={0} width={PIANO_STAGE_WIDTH} height={364} fill="url(#mahoganyFrame)" />

        {/* Brass Conservatory Inlay Brand Line */}
        <line
          x1={PIANO_MARGIN_X}
          x2={PIANO_STAGE_WIDTH - PIANO_MARGIN_X}
          y1={28}
          y2={28}
          stroke="#d4a853"
          strokeOpacity={0.45}
          strokeWidth={1.2}
        />
        <text
          x={PIANO_MARGIN_X + 4}
          y={21}
          textAnchor="start"
          fontSize="10"
          letterSpacing="3"
          fill="#d4a853"
          opacity={0.78}
          fontFamily="'Cormorant Garamond', Georgia, serif"
        >
          OPUSCORE CONCERT GRAND · C3 — C6
        </text>

        {/* Signature Burgundy Grand Piano Felt Strip */}
        <rect
          x={PIANO_MARGIN_X}
          y={PIANO_KEYBED_TOP - 6}
          width={PIANO_STAGE_WIDTH - PIANO_MARGIN_X * 2}
          height={7}
          fill="#7a1b24"
        />
        <rect
          x={PIANO_MARGIN_X}
          y={PIANO_KEYBED_TOP - 6}
          width={PIANO_STAGE_WIDTH - PIANO_MARGIN_X * 2}
          height={2}
          fill="#a42934"
          opacity={0.65}
        />

        {/* White Ivory Keys (22 keys: C3..C6) */}
        {WHITE_KEYS.map((k) => {
          const pressed = frame.pressedMidis.get(k.midi);
          const pal = pressed ? HAND_PALETTE[pressed.hand] : null;
          const dip = pressed ? pressed.pressAmount * 4.5 : 0;
          const isMiddleC = k.midi === 60;

          return (
            <g
              key={k.midi}
              onClick={() => onKeyClick?.(k.midi)}
              className="cursor-pointer"
            >
              {/* Keybed cavity shadow */}
              <rect
                x={k.x + 0.5}
                y={PIANO_KEYBED_TOP}
                width={k.width - 1}
                height={k.height + 5}
                rx={3}
                fill="#0d0907"
              />
              {/* Key face */}
              <rect
                x={k.x + 1}
                y={PIANO_KEYBED_TOP + dip}
                width={k.width - 2}
                height={k.height - dip * 0.35}
                rx={3}
                fill={pal ? pal.keyFill : 'url(#ivoryKeyGrad)'}
                stroke={pal ? pal.accentDark : '#a8967c'}
                strokeWidth={pal ? 1.5 : 0.9}
              />
              {/* Front vertical lip of key */}
              <rect
                x={k.x + 1}
                y={PIANO_KEYBED_TOP + k.height - 8 + dip * 0.4}
                width={k.width - 2}
                height={8}
                rx={2}
                fill={pal ? pal.accent : '#cfc0a6'}
                opacity={0.85}
              />

              {/* Middle C ruby dot & subtle key label */}
              {isMiddleC && (
                <circle
                  cx={k.centerX}
                  cy={PIANO_KEYBED_TOP + k.height - 28 + dip}
                  r={3.2}
                  fill="#9f222d"
                />
              )}
              {(showNoteNames || isMiddleC || k.midi % 12 === 0) && (
                <text
                  x={k.centerX}
                  y={PIANO_KEYBED_TOP + k.height - 13 + dip}
                  textAnchor="middle"
                  fontSize={isMiddleC ? '10.5' : '9'}
                  fontWeight={isMiddleC || pressed ? '800' : '600'}
                  fill={isMiddleC ? '#8f1f29' : pressed ? '#1c1510' : '#6c5a46'}
                >
                  {isMiddleC ? 'c1' : k.midi === 72 ? 'c2' : k.midi === 48 ? 'C3' : k.midi === 84 ? 'c3' : k.label.replace(/\d/, '')}
                </text>
              )}
            </g>
          );
        })}

        {/* Ebony Black Keys (15 keys) */}
        {BLACK_KEYS.map((k) => {
          const pressed = frame.pressedMidis.get(k.midi);
          const pal = pressed ? HAND_PALETTE[pressed.hand] : null;
          const dip = pressed ? pressed.pressAmount * 3.5 : 0;

          return (
            <g
              key={k.midi}
              onClick={() => onKeyClick?.(k.midi)}
              className="cursor-pointer"
            >
              {/* Cast shadow onto white keys */}
              <rect
                x={k.x + 2}
                y={PIANO_KEYBED_TOP + 2}
                width={k.width + 2}
                height={k.height + 4}
                rx={3}
                fill="rgba(10, 6, 3, 0.45)"
              />
              {/* Black key body */}
              <rect
                x={k.x}
                y={PIANO_KEYBED_TOP + dip}
                width={k.width}
                height={k.height - dip * 0.3}
                rx={2.8}
                fill={pal ? pal.blackKeyFill : 'url(#ebonyKeyGrad)'}
                stroke={pal ? '#f6efe2' : '#090705'}
                strokeWidth={pal ? 1.2 : 1}
              />
              {/* Ebony top bevel sheen */}
              <rect
                x={k.x + 3}
                y={PIANO_KEYBED_TOP + 4 + dip}
                width={k.width - 6}
                height={k.height - 20}
                rx={1.5}
                fill={pal ? 'rgba(255,248,232,0.22)' : 'rgba(255,255,255,0.06)'}
              />
            </g>
          );
        })}

        {/* Dark walnut knee/table apron beneath keybed where teacher forearms emerge */}
        <rect
          x={0}
          y={PIANO_KEYBED_TOP + 202}
          width={PIANO_STAGE_WIDTH}
          height={124}
          fill="linear-gradient(180deg, #1b130d, #110c08)"
          opacity={0.9}
        />
        <rect
          x={0}
          y={PIANO_KEYBED_TOP + 202}
          width={PIANO_STAGE_WIDTH}
          height={124}
          fill="#150f0a"
        />

        {/* Procedural 10-Finger Articulated Hands */}
        {renderArticulatedHand(frame.leftHand, showFingerNumbers, handFilter === 'R')}
        {renderArticulatedHand(frame.rightHand, showFingerNumbers, handFilter === 'L')}
      </svg>
    </div>
  );
};
