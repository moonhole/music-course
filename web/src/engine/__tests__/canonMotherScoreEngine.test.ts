import { describe, expect, it } from 'vitest';
import {
  buildCanonMotherScore,
  CANON_PRESETS,
  createInitialCanonMixState,
  decodeCanonMixFromUrlParams,
  encodeCanonMixToUrlParams,
  getActiveCanonChordIndex,
  resolveCanonPlan,
  type CanonStemProvider,
} from '../canonMotherScoreEngine';

describe('OpusCore Canon Mother Score Engine (V1 Score + AI-Ready Provider)', () => {
  it('builds exact 8-bar (32-beat, 2-round) Canon Mother Score in C major (0#) and D major (2#)', () => {
    const cMother = buildCanonMotherScore({
      key: 'C',
      act: 1,
      bpm: 80,
      timingMode: 'on_beat',
      bassRoute: 'baroque',
    });
    expect(cMother.keySignature).toBe(0);
    expect(cMother.totalBeats).toBe(32);
    expect(cMother.harmonyEvents).toHaveLength(16);
    expect(cMother.harmonyEvents.slice(0, 8).map((h) => h.chordSymbol)).toEqual([
      'C', 'G', 'Am', 'Em', 'F', 'C', 'F', 'G',
    ]);

    const dMother = buildCanonMotherScore({
      key: 'D',
      act: 1,
      bpm: 80,
      timingMode: 'on_beat',
      bassRoute: 'baroque',
    });
    expect(dMother.keySignature).toBe(2);
    expect(dMother.transposeSemitones).toBe(2);
    expect(dMother.harmonyEvents.slice(0, 8).map((h) => h.chordSymbol)).toEqual([
      'D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A',
    ]);
  });

  it('resolves all 4 Canon presets with valid bounded events and synced melody/bass score notes', () => {
    expect(CANON_PRESETS).toHaveLength(4);
    for (const preset of CANON_PRESETS) {
      const plan = resolveCanonPlan(preset.state);
      expect(plan.totalBeats).toBe(32);
      expect(plan.events.length).toBeGreaterThan(0);
      expect(plan.melodyScoreNotes.length).toBeGreaterThan(0);
      expect(plan.bassScoreNotes.length).toBeGreaterThan(0);
      for (const ev of plan.events) {
        expect(ev.startBeat).toBeGreaterThanOrEqual(0);
        expect(ev.startBeat).toBeLessThan(32);
        expect(ev.durationBeats).toBeGreaterThan(0);
      }
    }
  });

  it('implements Research Experiment 1: divergent passing bass in bars 4/8 converging to tonic I on bar 1/5', () => {
    const state = {
      ...createInitialCanonMixState('baroque_urtext'),
      bassRoute: 'passing_convergence' as const,
    };
    const plan = resolveCanonPlan(state);
    const bar4Bass = plan.events.filter(
      (e) => e.layer === 'bass' && e.startBeat >= 12 && e.startBeat < 16,
    );
    expect(bar4Bass.length).toBeGreaterThanOrEqual(4);
    // Contains chromatic passing F# (42) in C major leading to G -> A -> B -> C
    expect(bar4Bass.some((e) => e.midi % 12 === 6)).toBe(true);
    // Beat 16 (bar 5 downbeat) converges cleanly back to tonic C
    const bar5DownbeatBass = plan.events.find(
      (e) => e.layer === 'bass' && Math.abs(e.startBeat - 16) < 0.05,
    );
    expect(bar5DownbeatBass?.midi ? bar5DownbeatBass.midi % 12 : -1).toBe(0);
  });

  it('implements Research Experiment 2: anticipation pushes even chords 0.5 beat early and ties across bar 5', () => {
    const mother = buildCanonMotherScore({
      key: 'C',
      act: 2,
      bpm: 104,
      timingMode: 'anticipation',
      bassRoute: 'baroque',
    });
    // Second chord (V = G) starts at beat 1.5 instead of 2.0
    const secondChord = mother.harmonyEvents.find((h) => h.index === 1 && h.startBeat < 4);
    expect(secondChord?.startBeat).toBeCloseTo(1.5, 4);
    // Round 2 tonic chord (bar 5) anticipates at beat 15.5 and ties across barline 16.0
    const bar5Anticipated = mother.harmonyEvents.find((h) => h.tiesAcrossBarline);
    expect(bar5Anticipated).toBeDefined();
    expect(bar5Anticipated!.startBeat).toBeCloseTo(15.5, 4);
    expect(bar5Anticipated!.durationBeats).toBeCloseTo(2.0, 4);
    expect(bar5Anticipated!.round).toBe(2);

    // Round 2 final V chord reaches beat 32.0 cleanly with no dead gap (29.5 + 2.5 = 32.0)
    const round2Final = mother.harmonyEvents.find((h) => h.round === 2 && h.index === 7);
    expect(round2Final).toBeDefined();
    expect(round2Final!.startBeat).toBeCloseTo(29.5, 4);
    expect(round2Final!.startBeat + round2Final!.durationBeats).toBeCloseTo(32.0, 4);

    // Active chord lookup honors anticipation boundaries (1.5, 15.5, 31.8)
    expect(getActiveCanonChordIndex(mother, 0.2)).toBe(0);
    expect(getActiveCanonChordIndex(mother, 1.6)).toBe(1);
    expect(getActiveCanonChordIndex(mother, 15.6)).toBe(0);
    expect(getActiveCanonChordIndex(mother, 31.8)).toBe(7);

    // Bar 5 anticipated bass note is attributed cleanly to Round 2 / Measure 5 (not Round 1 Bar 4)
    const antPlan = resolveCanonPlan({
      ...createInitialCanonMixState('baroque_urtext'),
      timingMode: 'anticipation',
    });
    const round1Bass = antPlan.bassScoreNotes.filter((n) => n.displayRound === 1);
    const round2Bass = antPlan.bassScoreNotes.filter((n) => n.displayRound === 2);
    expect(round1Bass).toHaveLength(8);
    expect(round2Bass).toHaveLength(8);
    expect(round2Bass[0].measure).toBe(5);
    expect(round2Bass[0].tiesAcrossBarline).toBe(true);
    expect(round2Bass[0].label).toContain('←½');
  });

  it('keeps musicalSignature stable across BPM, Solo, Mute, and Minus-One changes', () => {
    const base = createInitialCanonMixState('baroque_urtext');
    const p1 = resolveCanonPlan(base);
    const p2 = resolveCanonPlan({
      ...base,
      bpm: 120,
      soloLayer: 'bass',
      mutedLayers: ['harmony'],
      phase: 'minus_one',
    });
    expect(p1.musicalSignature).toBe(p2.musicalSignature);

    const p3 = resolveCanonPlan({ ...base, key: 'D' });
    expect(p3.musicalSignature).not.toBe(p1.musicalSignature);
  });

  it('implements Research Experiment 3: strict Canon (+16 beats) stays consonant while +2-beat misalign flags clash', () => {
    const strictState = createInitialCanonMixState('strict_canon_chase');
    const strictPlan = resolveCanonPlan(strictState);
    expect(strictPlan.canonOffsetBeats).toBe(16);
    expect(strictPlan.consonanceAvg).toBeGreaterThanOrEqual(75);
    expect(strictPlan.traits.some((t) => t.id === 'canon_strict_chase')).toBe(true);

    const clashPlan = resolveCanonPlan({
      ...strictState,
      canonOffsetBeats: 2,
    });
    expect(clashPlan.traits.some((t) => t.id === 'canon_misalign_clash' && t.severity === 'error')).toBe(true);
    expect(clashPlan.consonanceAvg).toBeLessThan(strictPlan.consonanceAvg);
  });

  it('supports pluggable future AI stem providers cleanly through CanonStemProvider contract', () => {
    const mockAiProvider: CanonStemProvider = {
      id: 'mock-ai-v2',
      sourceKind: 'ai_generated',
      label: 'Mock AI Provider',
      generateLayerEvents(mother, layer, config) {
        if (!config.enabled || layer !== 'melody') return [];
        return mother.harmonyEvents.slice(0, 8).map((ch) => ({
          layer: 'melody',
          instrument: config.instrument,
          midi: ch.chordMidis[2],
          startBeat: ch.startBeat,
          durationBeats: ch.durationBeats,
          velocity: 0.8,
          measure: ch.measureInRound,
        }));
      },
    };
    const plan = resolveCanonPlan(createInitialCanonMixState('baroque_urtext'), mockAiProvider);
    expect(plan.signature).toContain('mock-ai-v2');
    expect(plan.events).toHaveLength(8);
  });

  it('round-trips CanonMixState cleanly via URL params and rejects non-canon queries', () => {
    expect(decodeCanonMixFromUrlParams('?work=bach_minuet_contrary')).toBeNull();

    const state = createInitialCanonMixState('modern_anticipation');
    state.canonOffsetBeats = 16;
    state.phase = 'minus_one';
    state.mutedLayers = ['extra'];

    const qs = encodeCanonMixToUrlParams(state);
    const decoded = decodeCanonMixFromUrlParams(qs);
    expect(decoded).not.toBeNull();
    expect(decoded!.key).toBe('C');
    expect(decoded!.act).toBe(2);
    expect(decoded!.timingMode).toBe('anticipation');
    expect(decoded!.bassRoute).toBe('passing_convergence');
    expect(decoded!.canonOffsetBeats).toBe(16);
    expect(decoded!.phase).toBe('minus_one');
    expect(decoded!.mutedLayers).toEqual(['extra']);
    expect(decoded!.layers.harmony.instrument).toBe('guitar');

    // Enforces per-layer instrument whitelist, deduplicates mutedLayers, and clamps BPM to [56, 144]
    const tampered = decodeCanonMixFromUrlParams(
      '?engine=canon&bpm=158&layers=melody:1.percussion.2.baroque,bass:1.flute.2.baroque&mute=bass,bass,extra',
    );
    expect(tampered).not.toBeNull();
    expect(tampered!.bpm).toBe(144);
    expect(tampered!.layers.melody.instrument).toBe('violin');
    expect(tampered!.layers.bass.instrument).toBe('piano');
    expect(tampered!.mutedLayers).toEqual(['bass', 'extra']);
  });
});
