import React, { useState } from 'react';
import { pianoSynth } from '../engine/audioSynth';
import { midiToChinesePitchName, midiToFixedSolfege } from '../engine/musicTheory';

interface MiniKeyboardProps {
  startMidi?: number; // default C4 (60)
  endMidi?: number;   // default C6 (84)
  highlightedMidis?: number[];
  accentMidis?: number[]; // e.g., pianYin or root notes
  onKeyPlay?: (midi: number) => void;
}

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

/**
 * Tactile Grand Piano Keybed:
 * Roasted walnut cheek blocks, iconic burgundy felt nameboard strip (#6b1d28),
 * warm ivory-beveled white keys, and sculpted glossy ebony black keys.
 */
export const MiniKeyboard: React.FC<MiniKeyboardProps> = ({
  startMidi = 60,
  endMidi = 84,
  highlightedMidis = [],
  accentMidis = [],
  onKeyPlay,
}) => {
  const [pressedMidi, setPressedMidi] = useState<number | null>(null);

  const keys: number[] = [];
  for (let m = startMidi; m <= endMidi; m++) keys.push(m);

  const whiteKeys = keys.filter((m) => !BLACK_PCS.has(m % 12));
  const whiteIndexMap = new Map<number, number>();
  whiteKeys.forEach((m, idx) => whiteIndexMap.set(m, idx));

  const cheekW = 14;
  const whiteKeyWidth = 35;
  const totalWidth = whiteKeys.length * whiteKeyWidth + cheekW * 2;
  const topTrimH = 14;
  const whiteHeight = 122;
  const blackWidth = 22;
  const blackHeight = 74;
  const svgHeight = topTrimH + whiteHeight + 10;

  const handlePress = (midi: number) => {
    setPressedMidi(midi);
    pianoSynth.playNote(midi, 0.8, 0, 0.76);
    onKeyPlay?.(midi);
    window.setTimeout(() => setPressedMidi((cur) => (cur === midi ? null : cur)), 220);
  };

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-[#d4a853]/25 bg-[#110d0a] p-2.5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.75)]">
      <svg
        viewBox={`0 0 ${totalWidth} ${svgHeight}`}
        className="mx-auto h-auto w-full max-w-[720px] select-none"
        role="group"
        aria-label="钢琴键盘和声算盘"
      >
        <defs>
          <linearGradient id="walnut-rail" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3a281d" />
            <stop offset="55%" stopColor="#241811" />
            <stop offset="100%" stopColor="#140d09" />
          </linearGradient>
          <linearGradient id="ivory-key" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ece4d6" />
            <stop offset="10%" stopColor="#f8f3ea" />
            <stop offset="92%" stopColor="#f2eadc" />
            <stop offset="100%" stopColor="#d8ccb9" />
          </linearGradient>
          <linearGradient id="ebony-key" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2d2520" />
            <stop offset="82%" stopColor="#161210" />
            <stop offset="100%" stopColor="#3b312a" />
          </linearGradient>
        </defs>

        {/* Roasted walnut fallboard rail & left/right cheek blocks */}
        <rect x={0} y={0} width={totalWidth} height={topTrimH - 3} rx={3} fill="url(#walnut-rail)" />
        <rect x={0} y={0} width={cheekW} height={svgHeight} rx={3} fill="url(#walnut-rail)" />
        <rect x={totalWidth - cheekW} y={0} width={cheekW} height={svgHeight} rx={3} fill="url(#walnut-rail)" />

        {/* Iconic Grand Piano Burgundy Felt Strip */}
        <rect x={cheekW} y={topTrimH - 3} width={totalWidth - cheekW * 2} height={4} fill="#741e2a" />

        {/* Sculpted Ivory White Keys */}
        {whiteKeys.map((midi, idx) => {
          const x = cheekW + idx * whiteKeyWidth;
          const isAccent = accentMidis.includes(midi);
          const isHighlight = highlightedMidis.includes(midi);
          const isPressed = pressedMidi === midi;

          let fill = 'url(#ivory-key)';
          if (isPressed) fill = '#e7c67b';
          else if (isAccent) fill = '#d4a246';
          else if (isHighlight) fill = '#cde2d5';

          return (
            <g key={midi} className="cursor-pointer" onClick={() => handlePress(midi)}>
              <rect
                x={x + 0.8}
                y={topTrimH + (isPressed ? 2 : 0)}
                width={whiteKeyWidth - 1.6}
                height={whiteHeight}
                rx={3}
                fill={fill}
                stroke="#8c7d6b"
                strokeWidth={0.9}
              />
              {/* Accent jewel dot for highlighted harmonic tones */}
              {(isHighlight || isAccent) && (
                <circle
                  cx={x + whiteKeyWidth / 2}
                  cy={topTrimH + whiteHeight - 28}
                  r={4.2}
                  fill={isAccent ? '#7a1f2b' : '#1b5e43'}
                />
              )}
              <text
                x={x + whiteKeyWidth / 2}
                y={topTrimH + whiteHeight - 10}
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="'Cormorant Garamond', Georgia, serif"
                fontWeight={isHighlight || isAccent || midi % 12 === 0 ? '700' : '600'}
                fill={isAccent ? '#1a120c' : isHighlight ? '#144430' : '#5e5042'}
              >
                {midi % 12 === 0 ? midiToChinesePitchName(midi) : midiToFixedSolfege(midi)}
              </text>
            </g>
          );
        })}

        {/* Sculpted Glossy Ebony Black Keys */}
        {keys
          .filter((m) => BLACK_PCS.has(m % 12))
          .map((midi) => {
            const leftWhiteIdx = whiteIndexMap.get(midi - 1);
            if (leftWhiteIdx === undefined) return null;
            const x = cheekW + (leftWhiteIdx + 1) * whiteKeyWidth - blackWidth / 2;
            const isAccent = accentMidis.includes(midi);
            const isHighlight = highlightedMidis.includes(midi);
            const isPressed = pressedMidi === midi;

            let fill = 'url(#ebony-key)';
            if (isPressed) fill = '#d4a853';
            else if (isAccent) fill = '#b87d28';
            else if (isHighlight) fill = '#206348';

            return (
              <g key={midi} className="cursor-pointer" onClick={() => handlePress(midi)}>
                <rect
                  x={x}
                  y={topTrimH + (isPressed ? 2 : 0)}
                  width={blackWidth}
                  height={blackHeight}
                  rx={3}
                  fill={fill}
                  stroke="#0b0806"
                  strokeWidth={1.1}
                />
                {/* Subtle specular reflection along ebony key crown */}
                <rect
                  x={x + 4}
                  y={topTrimH + 4}
                  width={blackWidth - 8}
                  height={blackHeight - 16}
                  rx={1.5}
                  fill="rgba(255, 245, 225, 0.08)"
                />
              </g>
            );
          })}
      </svg>
    </div>
  );
};
