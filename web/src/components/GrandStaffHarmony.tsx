import React from 'react';
import {
  computeConsonanceIndex,
  type FourPartChord,
  type VoiceLeadingIssue,
} from '../engine/musicTheory';

interface GrandStaffHarmonyProps {
  chords: FourPartChord[];
  issues: VoiceLeadingIssue[];
  activeSlotIndex: number | null;
  onSlotClick: (index: number) => void;
}

const PC_TO_SHARP_STEP: Array<[number, '' | '#']> = [
  [0, ''], [0, '#'], [1, ''], [1, '#'], [2, ''], [3, ''],
  [3, '#'], [4, ''], [4, '#'], [5, ''], [5, '#'], [6, ''],
];

function midiToDiatonicStep(midi: number): { stepFromC4: number; isSharp: boolean } {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  const octave = Math.floor(Math.round(midi) / 12) - 1;
  const [letterIdx, acc] = PC_TO_SHARP_STEP[pc];
  return {
    stepFromC4: (octave - 4) * 7 + letterIdx,
    isSharp: acc === '#',
  };
}

/**
 * Engraved Henle-Urtext SATB Four-Part Grand Staff (Treble + Bass Clef with curly brace).
 * Renders all four voices in authentic choral open-score placement and draws crimson
 * conservatory professor markings ("// 5", "// 8", "↗") directly between violating noteheads.
 */
export const GrandStaffHarmony: React.FC<GrandStaffHarmonyProps> = ({
  chords,
  issues,
  activeSlotIndex,
  onSlotClick,
}) => {
  const lineGap = 12;
  const trebleBottomY = 104; // E4 (stepFromC4 = 2)
  const bassTopY = 166;      // A3 (stepFromC4 = -2)
  const svgW = 720;
  const svgH = 278;

  const trebleY = (stepFromC4: number) => trebleBottomY - (stepFromC4 - 2) * (lineGap / 2);
  const bassY = (stepFromC4: number) => bassTopY - (stepFromC4 - -2) * (lineGap / 2);

  // Voice index: 0=Bass, 1=Tenor (bass clef); 2=Alto, 3=Soprano (treble clef)
  const voiceY = (voiceIdx: number, midi: number) => {
    const { stepFromC4 } = midiToDiatonicStep(midi);
    return voiceIdx >= 2 ? trebleY(stepFromC4) : bassY(stepFromC4);
  };

  const slotX = (idx: number) => 152 + idx * 142;

  return (
    <div className="urtext-sheet relative w-full overflow-x-auto rounded-lg border border-[#c9b898] px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,252,245,0.8),0_14px_36px_rgba(7,4,2,0.52)]">
      <div className="mb-1 flex items-baseline justify-between border-b border-[#d6c7ac]/70 pb-1.5 px-2">
        <span className="font-display text-xs font-bold tracking-wider text-[#2c221a]">
          四声部混声合唱大谱表（SATB · C 大调功能进行）
        </span>
        <span className="font-latin text-xs italic text-[#63513e]">
          Click any harmony column to audition · Red markings denote voice-leading violations
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="h-auto w-full min-w-[600px] select-none"
        role="img"
        aria-label="四声部和声大谱表与平行五八度红笔批注"
      >
        {/* Curly Grand Staff Brace & Left System Barline */}
        <line x1={38} x2={38} y1={trebleY(10)} y2={bassY(-10)} stroke="#1d1713" strokeWidth={1.7} />
        <path
          d={`M 34 ${trebleY(10)} C 18 ${trebleY(5)}, 28 ${(trebleY(2) + bassY(-2)) / 2 - 8}, 16 ${(trebleY(2) + bassY(-2)) / 2} C 28 ${(trebleY(2) + bassY(-2)) / 2 + 8}, 18 ${bassY(-5)}, 34 ${bassY(-10)}`}
          fill="none"
          stroke="#1d1713"
          strokeWidth={2.3}
          strokeLinecap="round"
        />

        {/* Treble 5 lines (E4, G4, B4, D5, F5 -> steps 2,4,6,8,10) */}
        {[2, 4, 6, 8, 10].map((st) => (
          <line key={`tr-${st}`} x1={38} x2={svgW - 22} y1={trebleY(st)} y2={trebleY(st)} stroke="#594c3f" strokeWidth={1.0} />
        ))}

        {/* Bass 5 lines (G2, B2, D3, F3, A3 -> steps -10,-8,-6,-4,-2) */}
        {[-10, -8, -6, -4, -2].map((st) => (
          <line key={`bs-${st}`} x1={38} x2={svgW - 22} y1={bassY(st)} y2={bassY(st)} stroke="#594c3f" strokeWidth={1.0} />
        ))}

        {/* Closing double barline across both staves */}
        <line x1={svgW - 29} x2={svgW - 29} y1={trebleY(10)} y2={bassY(-10)} stroke="#2a211a" strokeWidth={1.15} />
        <line x1={svgW - 22} x2={svgW - 22} y1={trebleY(10)} y2={bassY(-10)} stroke="#1d1713" strokeWidth={3.6} />

        {/* Treble & Bass Clefs */}
        <text x={44} y={trebleY(3.1)} fontSize="52" fill="#1d1713" fontFamily="Bravura, 'Apple Symbols', serif">
          𝄞
        </text>
        <text x={46} y={bassY(-7.2)} fontSize="42" fill="#1d1713" fontFamily="Bravura, 'Apple Symbols', serif">
          𝄢
        </text>

        {/* Time Signature 4/4 on both staves */}
        <g fill="#1d1713" fontFamily="'Cormorant Garamond', Georgia, serif" fontWeight="700" fontSize="20" textAnchor="middle">
          <text x={92} y={trebleY(6.4)}>4</text>
          <text x={92} y={trebleY(2.4)}>4</text>
          <text x={92} y={bassY(-5.6)}>4</text>
          <text x={92} y={bassY(-9.6)}>4</text>
        </g>

        {/* Subtle voice connection guide lines between chords (gray ink for smooth voices) */}
        {chords.slice(0, -1).map((ch, idx) => {
          const next = chords[idx + 1];
          return [0, 1, 2, 3].map((v) => (
            <line
              key={`guide-${idx}-${v}`}
              x1={slotX(idx) + 10}
              x2={slotX(idx + 1) - 10}
              y1={voiceY(v, ch.voices[v])}
              y2={voiceY(v, next.voices[v])}
              stroke="rgba(90, 73, 56, 0.24)"
              strokeWidth={1.1}
              strokeDasharray="3 3"
            />
          ));
        })}

        {/* CRIMSON PROFESSOR PENCIL ARCS FOR PARALLEL 5THS / 8VES */}
        {issues.map((iss, k) => {
          const x1 = slotX(iss.chordIndexFrom);
          const x2 = slotX(iss.chordIndexTo);
          const [vA, vB] = iss.voicesInvolved;
          const ch1 = chords[iss.chordIndexFrom];
          const ch2 = chords[iss.chordIndexTo];
          if (!ch1 || !ch2) return null;

          if (iss.type === 'parallel_fifths' || iss.type === 'parallel_octaves') {
            const y1a = voiceY(vA, ch1.voices[vA]);
            const y2a = voiceY(vA, ch2.voices[vA]);
            const y1b = voiceY(vB, ch1.voices[vB]);
            const y2b = voiceY(vB, ch2.voices[vB]);
            const tag = iss.type === 'parallel_fifths' ? '// 5' : '// 8';
            const midX = (x1 + x2) / 2;
            const midY = (y1a + y2a + y1b + y2b) / 4;
            return (
              <g key={`iss-${k}`}>
                <line x1={x1} y1={y1a} x2={x2} y2={y2a} stroke="#b0222e" strokeWidth={2.2} />
                <line x1={x1} y1={y1b} x2={x2} y2={y2b} stroke="#b0222e" strokeWidth={2.2} />
                <rect x={midX - 18} y={midY - 10} width={36} height={18} rx={4} fill="#b0222e" />
                <text x={midX} y={midY + 3} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fbf5ea" className="font-mono-num">
                  {tag}
                </text>
              </g>
            );
          }

          if (iss.type === 'unresolved_leading_tone' || iss.type === 'unresolved_seventh') {
            const y1 = voiceY(vA, ch1.voices[vA]);
            const y2 = voiceY(vA, ch2.voices[vA]);
            const midX = (x1 + x2) / 2;
            return (
              <g key={`iss-${k}`}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#b45309" strokeWidth={2} strokeDasharray="4 2" />
                <text x={midX} y={Math.min(y1, y2) - 8} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#b45309">
                  {iss.type === 'unresolved_leading_tone' ? '导音未解决' : '七音未下行'}
                </text>
              </g>
            );
          }
          return null;
        })}

        {/* 4 Harmony Columns (SATB noteheads, stems, ledger lines, Roman numeral analysis) */}
        {chords.map((chord, idx) => {
          const x = slotX(idx);
          const isActive = activeSlotIndex === idx;
          const hasErr = issues.some((i) => i.chordIndexFrom === idx || i.chordIndexTo === idx);
          const consonance = computeConsonanceIndex(chord.voices);

          return (
            <g key={idx} className="cursor-pointer" onClick={() => onSlotClick(idx)}>
              {/* Vertical measure separator */}
              {idx > 0 && (
                <line
                  x1={x - 71}
                  x2={x - 71}
                  y1={trebleY(10)}
                  y2={bassY(-10)}
                  stroke="rgba(89, 76, 63, 0.45)"
                  strokeWidth={1.0}
                />
              )}

              {/* Clickable highlight band */}
              <rect
                x={x - 42}
                y={trebleY(11.5)}
                width={84}
                height={bassY(-11.5) - trebleY(11.5)}
                rx={6}
                fill={
                  isActive
                    ? 'rgba(212, 168, 83, 0.24)'
                    : hasErr
                      ? 'rgba(176, 34, 46, 0.08)'
                      : 'transparent'
                }
                stroke={isActive ? 'rgba(166, 107, 20, 0.6)' : 'transparent'}
                strokeWidth={1.2}
              />

              {/* Draw all 4 voices: 0=Bass(down), 1=Tenor(up), 2=Alto(down), 3=Soprano(up) */}
              {chord.voices.map((midi, vIdx) => {
                const { stepFromC4, isSharp } = midiToDiatonicStep(midi);
                const y = voiceY(vIdx, midi);
                const stemUp = vIdx === 3 || vIdx === 1;
                const ink = hasErr ? '#8f1d28' : isActive ? '#8f590c' : '#1d1713';

                // Middle C ledger line check (stepFromC4 === 0 on either treble or bass!)
                const needMiddleCLedger = stepFromC4 === 0;
                const needHighALedger = vIdx >= 2 && stepFromC4 >= 12;
                const needLowELedger = vIdx < 2 && stepFromC4 <= -12;

                // Slight horizontal offset if Alto & Tenor/Soprano share unison on same staff
                const sameStaffSibling = vIdx === 2 ? chord.voices[3] : vIdx === 1 ? chord.voices[0] : null;
                const offsetX = sameStaffSibling === midi ? 11 : 0;

                return (
                  <g key={`v-${vIdx}`}>
                    {(needMiddleCLedger || needHighALedger || needLowELedger) && (
                      <line
                        x1={x + offsetX - 11}
                        x2={x + offsetX + 11}
                        y1={y}
                        y2={y}
                        stroke="#4a3e33"
                        strokeWidth={1.2}
                      />
                    )}
                    {isSharp && (
                      <text x={x + offsetX - 17} y={y + 4.5} fontSize="14" fill={ink} fontWeight="700">
                        ♯
                      </text>
                    )}
                    <ellipse
                      cx={x + offsetX}
                      cy={y}
                      rx={6.4}
                      ry={4.6}
                      transform={`rotate(-18 ${x + offsetX} ${y})`}
                      fill="#f6efe2"
                      stroke={ink}
                      strokeWidth={2.05}
                    />
                    <line
                      x1={stemUp ? x + offsetX + 5.7 : x + offsetX - 5.7}
                      x2={stemUp ? x + offsetX + 5.7 : x + offsetX - 5.7}
                      y1={y}
                      y2={stemUp ? y - 28 : y + 28}
                      stroke={ink}
                      strokeWidth={1.35}
                    />
                  </g>
                );
              })}

              {/* Engraved Harmonic Analysis (Roman Numeral + T/S/D + Consonance) below Grand Staff */}
              <text
                x={x}
                y={svgH - 36}
                textAnchor="middle"
                fontSize="17"
                fontFamily="'Cormorant Garamond', Georgia, serif"
                fontWeight="700"
                fill={hasErr ? '#a62632' : '#1d1713'}
              >
                {chord.roman}
              </text>
              <text
                x={x}
                y={svgH - 18}
                textAnchor="middle"
                fontSize="10.5"
                className="font-mono-num"
                fill="#5e4d3c"
              >
                功能 {chord.functionTag} · 协和 {consonance}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
