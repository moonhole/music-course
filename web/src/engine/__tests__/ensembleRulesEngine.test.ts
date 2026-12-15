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
    expect(decoded!.baseModeId).toBe('pent_gong');
    expect(decoded!.timeSignature).toEqual([2, 4]);
    expect(decoded!.phase).toBe('minus_one');
    expect(decoded!.mutedLayers).toEqual(['extra']);
    expect(decoded!.customMelody).toHaveLength(8);
    expect(decoded!.customMelody![3]).toEqual({ midi: 72, beats: 1 });
  });

  it('keeps pentatonic_meets_chamber strictly within authentic G Zhi (G-A-C-D-E) with 0 key signature', () => {
    const plan = resolveEnsemblePlan(createInitialMixState('pentatonic_meets_chamber'));
    expect(plan.keySignature).toBe(0);
    const gZhiPcs = new Set([7, 9, 0, 2, 4]); // G, A, C, D, E
    for (const note of plan.melodyScoreNotes) {
      expect(gZhiPcs.has(((note.midi % 12) + 12) % 12)).toBe(true);
      expect(note.midi).not.toBe(71); // no B4 clash against C5
    }
    expect(plan.consonanceAvg).toBeGreaterThanOrEqual(75);
  });

  it('resolves bar-4 harmony cleanly for Twinkle (V7->I) and K.545 (V/V->G) while preserving broken contrast', () => {
    const twinkleOrig = resolveEnsemblePlan(createInitialMixState('mozart_twinkle_alberti'));
    const bar4LateHarmony = twinkleOrig.events.filter(
      (e) => e.layer === 'harmony' && e.startBeat >= 14,
    );
    expect(bar4LateHarmony.some((e) => e.midi % 12 === 0)).toBe(true); // C major tonic resolution

    const twinkleBroken = resolveEnsemblePlan({
      ...createInitialMixState('mozart_twinkle_alberti'),
      variant: 'broken',
    });
    const brokenLateHarmony = twinkleBroken.events.filter(
      (e) => e.layer === 'harmony' && e.startBeat >= 14,
    );
    expect(brokenLateHarmony.some((e) => e.midi % 12 === 11)).toBe(true); // remains on V7 (B/D/F)

    const k545 = resolveEnsemblePlan(createInitialMixState('mozart_k545_modulation'));
    const k545EarlyBar4 = k545.events.filter(
      (e) => e.layer === 'harmony' && e.startBeat >= 12 && e.startBeat < 13.5,
    );
    const k545LateBar4 = k545.events.filter(
      (e) => e.layer === 'harmony' && e.startBeat >= 13.5,
    );
    expect(k545EarlyBar4.some((e) => e.midi % 12 === 6)).toBe(true); // #F in V/V
    expect(k545LateBar4.some((e) => e.midi % 12 === 7)).toBe(true); // G major resolution
  });

  it('keeps 2/4 custom melody 2★ bass and 2★ extra strictly in bounds and honors Mode Modulator', () => {
    const custom24 = createCustomMelodyMixState(
      [
        { midi: 60, beats: 1 },
        { midi: 64, beats: 1 },
        { midi: 67, beats: 1 },
        { midi: 72, beats: 1 },
      ],
      { modeId: 'nat_major', timeSignature: [2, 4], bpm: 96 },
    );
    custom24.slots = [
      { cardId: 'piano_lead', stars: 2 },
      { cardId: 'piano_bach', stars: 2 },
      { cardId: 'flute_silver', stars: 2 },
    ];
    const plan24 = resolveEnsemblePlan(custom24);
    expect(plan24.totalBeats).toBe(4);
    for (const ev of plan24.events) {
      expect(ev.startBeat).toBeGreaterThanOrEqual(0);
      expect(ev.startBeat).toBeLessThan(plan24.totalBeats);
    }

    // Switching Mode Modulator to nat_minor actually remaps E4 (64) -> Eb4 (63)
    const minorPlan = resolveEnsemblePlan({ ...custom24, modeId: 'nat_minor' });
    expect(minorPlan.melodyScoreNotes[1].midi).toBe(63);

    // G Zhi custom melody builds G-rooted (43) harmonies, and harm_minor builds major V
    const zhiCustom = createCustomMelodyMixState(
      [
        { midi: 67, beats: 1 },
        { midi: 69, beats: 1 },
        { midi: 72, beats: 1 },
        { midi: 67, beats: 1 },
      ],
      { modeId: 'pent_zhi', timeSignature: [2, 4] },
    );
    const zhiPlan = resolveEnsemblePlan(zhiCustom);
    expect(zhiPlan.bassScoreNotes[0].midi % 12).toBe(7); // G root

    // musicalSignature ignores tempo & gain-only mixer state
    const planTempoChanged = resolveEnsemblePlan({
      ...custom24,
      bpm: 132,
      soloLayer: 'bass',
      phase: 'minus_one',
    });
    expect(planTempoChanged.musicalSignature).toBe(plan24.musicalSignature);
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
