import { describe, expect, it } from 'vitest';
import {
  assignCardsToLayers,
  createCustomMelodyMixState,
  createInitialMixState,
  decodeMixFromUrlParams,
  encodeMixToUrlParams,
  ENSEMBLE_WORKS,
  remapMidiToMode,
  resolveEnsemblePlan,
} from '../ensembleRulesEngine';

describe('OpusCore Polyphonic Ensemble Rules Engine', () => {
  it('resolves all 6 official conservatory example works cleanly across original/variation/broken variants', () => {
    expect(ENSEMBLE_WORKS).toHaveLength(6);
    for (const work of ENSEMBLE_WORKS) {
      for (const variant of ['original', 'variation', 'broken'] as const) {
        const state = { ...createInitialMixState(work.id), variant };
        const plan = resolveEnsemblePlan(state);
        expect(plan.workId).toBe(work.id);
        expect(plan.totalBeats).toBe(work.totalBeats);
        expect(plan.events.length).toBeGreaterThan(0);
        expect(plan.melodyScoreNotes.length).toBeGreaterThan(0);
        expect(plan.traits.length).toBeGreaterThan(0);
        // Every event must remain cleanly within [0, totalBeats)
        for (const ev of plan.events) {
          expect(ev.startBeat).toBeGreaterThanOrEqual(0);
          expect(ev.startBeat).toBeLessThan(plan.totalBeats);
          expect(ev.durationBeats).toBeGreaterThan(0);
        }
      }
    }
  });

  it('allocates multi-card boards across distinct layers via PreferNoRepeat and respects manual locks', () => {
    const autoAssigned = assignCardsToLayers([
      { cardId: 'violin_solo', stars: 2 },
      { cardId: 'piano_alberti', stars: 2 },
      { cardId: 'piano_bach', stars: 2 },
      { cardId: 'perc_pulse', stars: 1 },
    ]);
    expect(autoAssigned.melody?.cardId).toBe('violin_solo');
    expect(autoAssigned.bass?.cardId).toBe('piano_bach');
    expect(autoAssigned.harmony?.cardId).toBe('piano_alberti');
    expect(autoAssigned.extra?.cardId).toBe('perc_pulse');

    const lockedAssigned = assignCardsToLayers([
      { cardId: 'flute_silver', stars: 2, lockedLayer: 'melody' },
      { cardId: 'violin_solo', stars: 2 },
    ]);
    expect(lockedAssigned.melody?.cardId).toBe('flute_silver');
    expect(lockedAssigned.harmony?.cardId).toBe('violin_solo');
  });

  it('triggers real Sposobin parallel-fifth red-pencil alerts on broken cadence and zero alerts on original', () => {
    const cleanPlan = resolveEnsemblePlan({
      ...createInitialMixState('sposobin_cadence_lab'),
      variant: 'original',
    });
    expect(cleanPlan.voiceLeadingIssues).toHaveLength(0);
    expect(cleanPlan.fourPartPreview).toHaveLength(4);
    expect(cleanPlan.traits.some((t) => t.id === 'trait_sposobin_clean')).toBe(true);

    const brokenPlan = resolveEnsemblePlan({
      ...createInitialMixState('sposobin_cadence_lab'),
      variant: 'broken',
    });
    expect(brokenPlan.voiceLeadingIssues.length).toBeGreaterThan(0);
    expect(brokenPlan.voiceLeadingIssues.some((i) => i.type === 'parallel_fifths')).toBe(true);
    expect(brokenPlan.traits.some((t) => t.severity === 'error')).toBe(true);
  });

  it('transforms Chunjiang pian-yin notes authentically between Qingyue (F), Yayue (#F), and pure pentatonic', () => {
    const orig = resolveEnsemblePlan({
      ...createInitialMixState('chunjiang_qingyue'),
      variant: 'original',
    });
    const yayue = resolveEnsemblePlan({
      ...createInitialMixState('chunjiang_qingyue'),
      variant: 'variation',
    });
    const broken = resolveEnsemblePlan({
      ...createInitialMixState('chunjiang_qingyue'),
      variant: 'broken',
    });

    // Bar 2 beat 6 holds the pian-yin note: F4(65) -> #F4(66) -> G4(67)
    expect(orig.melodyScoreNotes.find((n) => n.startBeat === 6)?.midi).toBe(65);
    expect(yayue.melodyScoreNotes.find((n) => n.startBeat === 6)?.midi).toBe(66);
    expect(broken.melodyScoreNotes.find((n) => n.startBeat === 6)?.midi).toBe(67);
  });

  it('quantizes pitches accurately via remapMidiToMode for pentatonic and minor modes', () => {
    // F4 (65) in C pentatonic snaps to E4 (64) or G4 (67), never remaining 65
    const mappedF = remapMidiToMode(65, 0, 'pent_gong');
    expect([64, 67]).toContain(mappedF);
    // E4 (64) in C natural minor snaps to Eb4 (63)
    expect(remapMidiToMode(64, 0, 'nat_minor')).toBe(63);
    // Tonic C4 (60) remains invariant in all C modes
    expect(remapMidiToMode(60, 0, 'hept_yayue')).toBe(60);
  });

  it('supports custom student melodies from MiniComposerBench and round-trips cleanly via URL codec', () => {
    const customState = createCustomMelodyMixState(
      [
        { midi: 60, beats: 1 },
        { midi: 64, beats: 1 },
        { midi: 67, beats: 1 },
        { midi: 72, beats: 1 },
        { midi: 69, beats: 1 },
        { midi: 67, beats: 1 },
        { midi: 64, beats: 1 },
        { midi: 60, beats: 1 },
      ],
      { modeId: 'pent_gong', title: '我的测试四小节', timeSignature: [2, 4], bpm: 90 },
    );

    const customPlan = resolveEnsemblePlan(customState);
    expect(customPlan.workId).toBe('custom');
    expect(customPlan.totalBeats).toBe(8);
    expect(customPlan.melodyScoreNotes).toHaveLength(8);

    const qs = encodeMixToUrlParams({
      ...customState,
      phase: 'minus_one',
      mutedLayers: ['extra'],
    });
    const decoded = decodeMixFromUrlParams(qs);
    expect(decoded).not.toBeNull();
    expect(decoded!.workId).toBe('custom');
    expect(decoded!.modeId).toBe('pent_gong');
    expect(decoded!.phase).toBe('minus_one');
    expect(decoded!.mutedLayers).toEqual(['extra']);
    expect(decoded!.customMelody).toHaveLength(8);
    expect(decoded!.customMelody![3]).toEqual({ midi: 72, beats: 1 });
  });

  it('defends gracefully against malformed or tampered URL query parameters', () => {
    expect(decodeMixFromUrlParams('')).toBeNull();
    const weird = decodeMixFromUrlParams(
      '?work=hacked_id&slots=fake.9,piano_lead.3:bass&scale=invalid&bpm=999&variant=evil&mute=nope,bass',
    );
    expect(weird).not.toBeNull();
    expect(weird!.workId).toBeUndefined();
    expect(weird!.slots).toEqual([{ cardId: 'piano_lead', stars: 3, lockedLayer: 'bass' }]);
    expect(weird!.modeId).toBeUndefined();
    expect(weird!.bpm).toBeUndefined();
    expect(weird!.variant).toBeUndefined();
    expect(weird!.mutedLayers).toEqual(['bass']);
  });
});
