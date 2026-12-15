import React from 'react';
import { midiToFixedSolfege } from '../engine/musicTheory';

export interface StaffNoteItem {
  midi: number;
  beats: number;
  measure?: number;
  label?: string;
  centsError?: number;
  glideDetected?: boolean;
  status?: 'accurate' | 'warning' | 'error' | 'missed';
  highlight?: 'active' | 'pianYin' | 'tonic' | 'normal';
}

interface StaffNotationProps {
  notes: StaffNoteItem[];
  clef?: 'treble' | 'bass';
  keySignature?: number; // positive = sharps, negative = flats
  timeSignature?: [number, number];
  activeIndex?: number | null;
  showSolfege?: boolean;
  onNoteClick?: (note: StaffNoteItem, index: number) => void;
  height?: number;
  editionTitle?: string;
  tempoText?: string;
}

const SHARP_STEPS = [8, 5, 9, 6, 3]; // Treble: F5, C5, G5, D5, A4
const FLAT_STEPS = [4, 7, 3, 6, 2];  // Treble: B4, E5, A4, D5, G4

/**
 * Returns the exact diatonic staff-step positions (relative to bottom line = 0)
 * for sharp or flat key signatures in treble or bass clef.
 * Bass clef shifts all key signature accidentals down by 2 diatonic steps
 * (e.g. F#3 = line 4 = step 6, C#3 = space 2 = step 3; Bb2 = line 2 = step 2).
 */
export function getKeySignatureSteps(keySignature: number, clef: 'treble' | 'bass' = 'treble'): number[] {
  const count = Math.min(5, Math.abs(keySignature));
  const offset = clef === 'bass' ? -2 : 0;
  if (keySignature > 0) return SHARP_STEPS.slice(0, count).map((st) => st + offset);
  if (keySignature < 0) return FLAT_STEPS.slice(0, count).map((st) => st + offset);
  return [];
}

const PC_TO_SHARP_DIATONIC: Array<[number, '' | '#' | 'b']> = [
  [0, ''], [0, '#'], [1, ''], [1, '#'], [2, ''], [3, ''],
  [3, '#'], [4, ''], [4, '#'], [5, ''], [5, '#'], [6, ''],
];
const PC_TO_FLAT_DIATONIC: Array<[number, '' | '#' | 'b']> = [
  [0, ''], [1, 'b'], [1, ''], [2, 'b'], [2, ''], [3, ''],
  [4, 'b'], [4, ''], [5, 'b'], [5, ''], [6, 'b'], [6, ''],
];

const SHARP_LETTER_ORDER = [3, 0, 4, 1, 5]; // F, C, G, D, A
const FLAT_LETTER_ORDER = [6, 2, 5, 1, 4];  // B, E, A, D, G

function midiToStaffPosition(
  midi: number,
  keySig: number,
  clef: 'treble' | 'bass' = 'treble',
): { stepFromE4: number; accidentalSymbol: string } {
  const preferFlats = keySig < 0;
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  const octave = Math.floor(Math.round(midi) / 12) - 1;
  const [letterIdx, rawAcc] = (preferFlats ? PC_TO_FLAT_DIATONIC : PC_TO_SHARP_DIATONIC)[pc];
  // Treble bottom line = E4 (oct 4, letter 2); Bass bottom line = G2 (oct 2, letter 4)
  const stepFromE4 =
    clef === 'bass'
      ? (octave - 2) * 7 + (letterIdx - 4)
      : (octave - 4) * 7 + (letterIdx - 2);

  let keyAcc: '' | '#' | 'b' = '';
  if (keySig > 0 && SHARP_LETTER_ORDER.slice(0, keySig).includes(letterIdx)) {
    keyAcc = '#';
  } else if (keySig < 0 && FLAT_LETTER_ORDER.slice(0, Math.abs(keySig)).includes(letterIdx)) {
    keyAcc = 'b';
  }

  let accidentalSymbol = '';
  if (rawAcc !== keyAcc) {
    if (rawAcc === '#') accidentalSymbol = '♯';
    else if (rawAcc === 'b') accidentalSymbol = '♭';
    else accidentalSymbol = '♮';
  }
  return { stepFromE4, accidentalSymbol };
}

/**
 * Henle-Urtext Archival Cream Parchment Engraved Staff Notation
 * Rendered like real printed sheet music resting on a roasted-walnut music desk,
 * with conservatory red-pencil markings for glides/errors and viridian ticks for accuracy.
 */
export const StaffNotation: React.FC<StaffNotationProps> = ({
  notes,
  clef = 'treble',
  keySignature = 0,
  timeSignature = [4, 4],
  activeIndex = null,
  showSolfege = true,
  onNoteClick,
  height = 192,
  editionTitle,
  tempoText,
}) => {
  const lineGap = 13.5;
  const bottomLineY = Math.max(92, Math.min(114, height - 56)); // E4 line adapts cleanly to compact heights
  const labelY = Math.max(height - 10, bottomLineY + 38);
  const svgHeight = Math.max(height, labelY + 12);
  const keySigCount = Math.min(5, Math.abs(keySignature));
  const leftMargin = 62 + keySigCount * 12 + 34;
  const noteSpacing = notes.length > 14 ? 46 : notes.length > 10 ? 54 : 64;
  const svgWidth = Math.max(660, leftMargin + notes.length * noteSpacing + 46);

  const stepToY = (stepFromE4: number) => bottomLineY - stepFromE4 * (lineGap / 2);

  // Authentic archival ink colors over cream Urtext paper (#f6efe2)
  const getNoteInk = (note: StaffNoteItem, idx: number) => {
    if (activeIndex === idx || note.highlight === 'active') return '#a66b14';
    if (note.status === 'accurate') return '#1c694b';
    if (note.status === 'warning') return '#b45309';
    if (note.status === 'error' || note.status === 'missed') return '#a62632';
    if (note.highlight === 'pianYin') return '#9f2a2b';
    if (note.highlight === 'tonic') return '#1e4b7a';
    return '#1d1713';
  };

  return (
    <div className="urtext-sheet relative w-full overflow-x-auto rounded-lg border border-[#c9b898] px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,252,245,0.8),0_14px_36px_rgba(7,4,2,0.52)]">
      {/* Subtle conservatory sheet header */}
      {(editionTitle || tempoText) && (
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#d6c7ac]/70 pb-1.5 px-2">
          <span className="font-display text-xs font-bold tracking-wider text-[#2c221a]">
            {editionTitle ?? ''}
          </span>
          {tempoText && (
            <span className="font-latin text-xs italic tracking-wide text-[#5a4938]">{tempoText}</span>
          )}
        </div>
      )}

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="h-auto w-full min-w-[600px] select-none"
        role="img"
        aria-label="典藏雕版五线谱"
      >
        {/* 5 Engraved Staff lines */}
        {[0, 2, 4, 6, 8].map((step) => (
          <line
            key={step}
            x1={18}
            x2={svgWidth - 18}
            y1={stepToY(step)}
            y2={stepToY(step)}
            stroke="#594c3f"
            strokeWidth={1.05}
          />
        ))}

        {/* Opening barline & engraved final double barline */}
        <line x1={18} x2={18} y1={stepToY(8)} y2={stepToY(0)} stroke="#2a211a" strokeWidth={1.5} />
        <line x1={svgWidth - 25} x2={svgWidth - 25} y1={stepToY(8)} y2={stepToY(0)} stroke="#2a211a" strokeWidth={1.15} />
        <line x1={svgWidth - 18} x2={svgWidth - 18} y1={stepToY(8)} y2={stepToY(0)} stroke="#1d1713" strokeWidth={3.6} />

        {/* Engraved Clef (Treble G-Clef or Vector Bass F-Clef) */}
        {clef === 'bass' ? (
          <g fill="#1d1713" stroke="#1d1713">
            {/* F3 anchor ball on 4th line (step 6) + calligraphic sweeping ear down to line 1 */}
            <circle cx={31} cy={stepToY(6)} r={4.2} stroke="none" />
            <path
              d={`M 30 ${stepToY(6)} C 29 ${stepToY(8.3)}, 46 ${stepToY(8.4)}, 46 ${stepToY(5.6)} C 46 ${stepToY(2.8)}, 36 ${stepToY(1.1)}, 24 ${stepToY(-0.2)}`}
              fill="none"
              strokeWidth={3.1}
              strokeLinecap="round"
            />
            {/* Iconic Bass Clef dual dots straddling 4th line (F3) */}
            <circle cx={52.5} cy={stepToY(7)} r={2.3} stroke="none" />
            <circle cx={52.5} cy={stepToY(5)} r={2.3} stroke="none" />
          </g>
        ) : (
          <text
            x={22}
            y={stepToY(1.15)}
            fontSize="60"
            fill="#1d1713"
            fontFamily="Bravura, 'Apple Symbols', 'Segoe UI Symbol', serif"
          >
            𝄞
          </text>
        )}

        {/* Key Signature */}
        {keySignature > 0 &&
          getKeySignatureSteps(keySignature, clef).map((st, idx) => (
            <text
              key={`sh-${idx}`}
              x={58 + idx * 11}
              y={stepToY(st) + 5}
              fontSize="16.5"
              fill="#1d1713"
              fontWeight="700"
            >
              ♯
            </text>
          ))}
        {keySignature < 0 &&
          getKeySignatureSteps(keySignature, clef).map((st, idx) => (
            <text
              key={`fl-${idx}`}
              x={58 + idx * 11}
              y={stepToY(st) + 4}
              fontSize="17.5"
              fill="#1d1713"
              fontWeight="700"
            >
              ♭
            </text>
          ))}

        {/* Time Signature */}
        <g fill="#1d1713" fontFamily="'Cormorant Garamond', Georgia, serif" fontWeight="700" fontSize="22" textAnchor="middle">
          <text x={64 + keySigCount * 12 + 12} y={stepToY(4.5)}>
            {timeSignature[0]}
          </text>
          <text x={64 + keySigCount * 12 + 12} y={stepToY(0.5)}>
            {timeSignature[1]}
          </text>
        </g>

        {/* Notes, barlines, conservatory red-pencil annotations */}
        {notes.map((note, idx) => {
          const x = leftMargin + idx * noteSpacing + 14;
          const { stepFromE4, accidentalSymbol } = midiToStaffPosition(note.midi, keySignature, clef);
          const y = stepToY(stepFromE4);
          const ink = getNoteInk(note, idx);
          const isHalf = note.beats >= 2;
          const isEighth = note.beats <= 0.5;
          const isDotted = note.beats === 1.5 || note.beats === 3;
          const stemUp = stepFromE4 < 4;

          const prevMeasure = idx > 0 ? notes[idx - 1].measure : note.measure;
          const drawBarlineBefore = idx > 0 && note.measure && prevMeasure && note.measure !== prevMeasure;

          const ledgerSteps: number[] = [];
          if (stepFromE4 <= -2) {
            for (let s = -2; s >= stepFromE4; s -= 2) ledgerSteps.push(s);
          } else if (stepFromE4 >= 10) {
            for (let s = 10; s <= stepFromE4; s += 2) ledgerSteps.push(s);
          }

          return (
            <g
              key={idx}
              className={onNoteClick ? 'cursor-pointer' : undefined}
              onClick={() => onNoteClick?.(note, idx)}
            >
              {onNoteClick && (
                <rect
                  x={x - 24}
                  y={stepToY(9.5)}
                  width={48}
                  height={labelY - stepToY(9.5) + 10}
                  fill="transparent"
                />
              )}
              {drawBarlineBefore && (
                <line
                  x1={x - noteSpacing / 2}
                  x2={x - noteSpacing / 2}
                  y1={stepToY(8)}
                  y2={stepToY(0)}
                  stroke="#594c3f"
                  strokeWidth={1.15}
                />
              )}

              {/* Warm golden brass playhead wash */}
              {activeIndex === idx && (
                <rect
                  x={x - 16}
                  y={stepToY(10.5)}
                  width={32}
                  height={stepToY(-4) - stepToY(10.5)}
                  rx={4}
                  fill="rgba(212, 168, 83, 0.24)"
                  stroke="rgba(166, 107, 20, 0.55)"
                  strokeWidth={1}
                />
              )}

              {/* Hand-circled red-pencil ring for pianYin or glide alerts */}
              {(note.glideDetected || note.highlight === 'pianYin') && (
                <ellipse
                  cx={x}
                  cy={y}
                  rx={12.5}
                  ry={9.5}
                  fill="none"
                  stroke="#a62632"
                  strokeWidth={1.25}
                  strokeDasharray={note.glideDetected ? 'none' : '3 2'}
                  opacity={0.78}
                />
              )}

              {/* Ledger lines */}
              {ledgerSteps.map((ls) => (
                <line
                  key={ls}
                  x1={x - 11.5}
                  x2={x + 11.5}
                  y1={stepToY(ls)}
                  y2={stepToY(ls)}
                  stroke="#4a3e33"
                  strokeWidth={1.2}
                />
              ))}

              {/* Accidental */}
              {accidentalSymbol && (
                <text x={x - 18} y={y + 5} fontSize="16.5" fill={ink} fontWeight="700">
                  {accidentalSymbol}
                </text>
              )}

              {/* Engraved Oval Notehead */}
              <ellipse
                cx={x}
                cy={y}
                rx={6.6}
                ry={4.8}
                transform={`rotate(-20 ${x} ${y})`}
                fill={isHalf ? '#f6efe2' : ink}
                stroke={ink}
                strokeWidth={isHalf ? 2.1 : 1.1}
              />

              {/* Augmentation Dot */}
              {isDotted && <circle cx={x + 11.5} cy={y - (stepFromE4 % 2 === 0 ? 3 : 0)} r={2.2} fill={ink} />}

              {/* Stem */}
              {note.beats < 4 && (
                <line
                  x1={stemUp ? x + 5.9 : x - 5.9}
                  x2={stemUp ? x + 5.9 : x - 5.9}
                  y1={y}
                  y2={stemUp ? y - 35 : y + 35}
                  stroke={ink}
                  strokeWidth={1.45}
                />
              )}

              {/* Eighth flag */}
              {isEighth && (
                <path
                  d={
                    stemUp
                      ? `M ${x + 5.9} ${y - 35} Q ${x + 16} ${y - 26} ${x + 11} ${y - 16}`
                      : `M ${x - 5.9} ${y + 35} Q ${x + 4} ${y + 26} ${x + 1} ${y + 16}`
                  }
                  fill="none"
                  stroke={ink}
                  strokeWidth={1.75}
                />
              )}

              {/* Conservatory Professor Red/Viridian Pencil Evaluation Mark above staff */}
              {note.status && note.status !== 'missed' && typeof note.centsError === 'number' && (
                <g>
                  <text
                    x={x}
                    y={30}
                    textAnchor="middle"
                    fontSize="10.5"
                    className="font-mono-num"
                    fontWeight="700"
                    fill={
                      note.status === 'accurate'
                        ? '#1c694b'
                        : note.status === 'warning'
                          ? '#b45309'
                          : '#a62632'
                    }
                  >
                    {note.centsError >= 0 ? `+${note.centsError}¢` : `${note.centsError}¢`}
                  </text>
                  {note.glideDetected && (
                    <text x={x} y={17} textAnchor="middle" fontSize="10" fill="#a62632" fontWeight="700">
                      滑音!
                    </text>
                  )}
                </g>
              )}

              {/* Label / Solfege engraved below staff */}
              {(showSolfege || note.label) && (
                <text
                  x={x}
                  y={labelY}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontFamily="'Noto Serif SC', Georgia, serif"
                  fill={note.highlight === 'pianYin' ? '#a62632' : note.highlight === 'tonic' ? '#1e4b7a' : '#4a3d31'}
                  fontWeight={note.highlight === 'pianYin' || note.highlight === 'tonic' ? '700' : '500'}
                >
                  {note.label ?? midiToFixedSolfege(note.midi)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
