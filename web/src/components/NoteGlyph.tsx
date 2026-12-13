import React from 'react';
import type { DurationBrickKind } from '../engine/unit1Drills';

export type NoteGlyphKind =
  | DurationBrickKind
  | 'quarter-rest'
  | 'eighth-pair'
  | 'eighth'
  | 'dotted-half'
  | 'dotted-quarter-eighth'
  | 'syncopation'
  | 'sixteenth-quad';

interface NoteGlyphProps {
  kind: NoteGlyphKind;
  className?: string;
}

/**
 * Cross-platform crisp engraved SVG musical note & rest glyphs
 * (replaces Unicode U+1D15D / U+1D15E / U+1D13D which render blank in many CJK/system fonts).
 */
export const NoteGlyph: React.FC<NoteGlyphProps> = ({ kind, className = 'h-7 w-7' }) => {
  if (kind === 'whole') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <ellipse
          cx="16"
          cy="17"
          rx="8.5"
          ry="5.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
        />
        <ellipse
          cx="16"
          cy="17"
          rx="4.2"
          ry="4.2"
          transform="rotate(-24 16 17)"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          opacity="0.45"
        />
      </svg>
    );
  }

  if (kind === 'half') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <ellipse
          cx="13"
          cy="23"
          rx="6.2"
          ry="4.4"
          transform="rotate(-22 13 23)"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
        />
        <line x1="18.6" y1="21.5" x2="18.6" y2="4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'quarter') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <ellipse
          cx="13"
          cy="23"
          rx="6.2"
          ry="4.5"
          transform="rotate(-22 13 23)"
          fill="currentColor"
        />
        <line x1="18.6" y1="22" x2="18.6" y2="4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'eighth-pair') {
    return (
      <svg viewBox="0 0 40 32" className={className} aria-hidden="true">
        <ellipse cx="9.5" cy="23.5" rx="5.3" ry="3.8" transform="rotate(-22 9.5 23.5)" fill="currentColor" />
        <line x1="14.2" y1="22.5" x2="14.2" y2="6.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        <ellipse cx="26.5" cy="23.5" rx="5.3" ry="3.8" transform="rotate(-22 26.5 23.5)" fill="currentColor" />
        <line x1="31.2" y1="22.5" x2="31.2" y2="6.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        <rect x="13.2" y="4.8" width="19.1" height="4.0" rx="0.8" fill="currentColor" />
      </svg>
    );
  }

  if (kind === 'eighth') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <ellipse cx="12" cy="23" rx="5.8" ry="4.2" transform="rotate(-22 12 23)" fill="currentColor" />
        <line x1="17.2" y1="22" x2="17.2" y2="5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M 17.2 5.4 C 22 7.2, 25.5 10.6, 23.8 16.2 C 23.2 12.6, 20.6 10.4, 17.2 9.2 Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  if (kind === 'dotted-half') {
    return (
      <svg viewBox="0 0 36 32" className={className} aria-hidden="true">
        <ellipse
          cx="12"
          cy="23"
          rx="6"
          ry="4.3"
          transform="rotate(-22 12 23)"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
        />
        <line x1="17.5" y1="21.5" x2="17.5" y2="4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="24.5" cy="22.8" r="2.5" fill="currentColor" />
      </svg>
    );
  }

  if (kind === 'dotted-quarter-eighth') {
    return (
      <svg viewBox="0 0 56 32" className={className} aria-hidden="true">
        {/* Dotted quarter (1.5 beats) */}
        <ellipse cx="10" cy="23" rx="5.4" ry="3.9" transform="rotate(-22 10 23)" fill="currentColor" />
        <line x1="14.8" y1="22" x2="14.8" y2="5.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        <circle cx="21.2" cy="22.8" r="2.3" fill="currentColor" />
        {/* Trailing eighth (0.5 beats) */}
        <ellipse cx="35" cy="23" rx="5.2" ry="3.8" transform="rotate(-22 35 23)" fill="currentColor" />
        <line x1="39.8" y1="22" x2="39.8" y2="5.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        <path
          d="M 39.8 5.8 C 44.5 7.4, 47.8 10.6, 46.2 15.6 C 45.6 12.2, 43 10.2, 39.8 9.2 Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  if (kind === 'syncopation') {
    return (
      <svg viewBox="0 0 64 32" className={className} aria-hidden="true">
        {/* Short eighth (0.5) */}
        <ellipse cx="8" cy="23.5" rx="4.5" ry="3.3" transform="rotate(-22 8 23.5)" fill="currentColor" />
        <line x1="12" y1="22.5" x2="12" y2="6.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M 12 6.8 C 16 8.2, 18.2 10.8, 17 14.5 C 16.4 11.8, 14.5 10.2, 12 9.4 Z" fill="currentColor" />
        {/* Long center quarter (1.0) with > accent */}
        <path d="M 27.5 3.5 L 35.5 6 L 27.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="30" cy="23.5" rx="5.2" ry="3.8" transform="rotate(-22 30 23.5)" fill="currentColor" />
        <line x1="34.6" y1="22.5" x2="34.6" y2="9.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        {/* Short trailing eighth (0.5) */}
        <ellipse cx="49" cy="23.5" rx="4.5" ry="3.3" transform="rotate(-22 49 23.5)" fill="currentColor" />
        <line x1="53" y1="22.5" x2="53" y2="6.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M 53 6.8 C 57 8.2, 59.2 10.8, 58 14.5 C 57.4 11.8, 55.5 10.2, 53 9.4 Z" fill="currentColor" />
      </svg>
    );
  }

  if (kind === 'sixteenth-quad') {
    return (
      <svg viewBox="0 0 60 32" className={className} aria-hidden="true">
        {[7.5, 20.5, 33.5, 46.5].map((cx) => (
          <g key={cx}>
            <ellipse cx={cx} cy="24" rx="4.1" ry="3.0" transform={`rotate(-22 ${cx} 24)`} fill="currentColor" />
            <line x1={cx + 3.7} y1="23.2" x2={cx + 3.7} y2="6.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ))}
        {/* Double horizontal 16th beams */}
        <rect x="10.4" y="5" width="40.6" height="3.2" rx="0.6" fill="currentColor" />
        <rect x="10.4" y="10.2" width="40.6" height="3.0" rx="0.6" fill="currentColor" />
      </svg>
    );
  }

  // Engraved lightning-bolt Quarter Rest (四分休止符)
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M 13.5 5.5 L 19 12.2 L 13.8 18.2 C 16.5 19.6 18.6 21.8 17.5 24.4 C 16.6 26.4 13.2 26.2 12.6 24.1 C 12.2 22.7 13.4 21.4 14.9 21.6 C 12.3 20.6 10.6 22.8 11.4 25.3 C 12.2 27.6 15.8 28.4 18.4 26.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
