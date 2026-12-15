import { describe, expect, it } from 'vitest';
import {
  createInitialCanonMixState,
  resolveCanonPlan,
} from '../canonMotherScoreEngine';
import {
  clampLookaheadCursor,
  computeAnticipationSafeSwapBeat,
  computeEffectiveLayerGain,
  computeQuantizedSwapBeat,
  hasAnticipationAcrossBarline,
  StemMixerEngine,
  type LayerGainConfig,
} from '../stemMixerEngine';

describe('OpusCore Beat-Quantized Stem Mixer Engine Math', () => {
  it('quantizes card/star hot-swaps to next integer beat and variant/mode swaps to next barline', () => {
    // 4/4 time at beat 1.2
    expect(computeQuantizedSwapBeat(1.2, 4, 'card_change')).toBe(2);
    expect(computeQuantizedSwapBeat(1.2, 4, 'star_change')).toBe(2);
    expect(computeQuantizedSwapBeat(1.2, 4, 'variant_change')).toBe(4);
    expect(computeQuantizedSwapBeat(1.2, 4, 'mode_change')).toBe(4);

    // 3/4 time (Bach Minuet) at beat 3.1 -> next barline is beat 6
    expect(computeQuantizedSwapBeat(3.1, 3, 'card_change')).toBe(4);
    expect(computeQuantizedSwapBeat(3.1, 3, 'variant_change')).toBe(6);

    // Full piece change triggers immediately
    expect(computeQuantizedSwapBeat(5.5, 4, 'work_change')).toBe(5.5);
  });

  it('protects anticipated barline chords from double-strikes during live hot swaps', () => {
    const onBeatPlan = resolveCanonPlan({
      ...createInitialCanonMixState('baroque_urtext'),
      timingMode: 'on_beat',
    });
    const anticipatedPlan = resolveCanonPlan({
      ...createInitialCanonMixState('baroque_urtext'),
      timingMode: 'anticipation',
    });

    // Bar 5 (beat 16) is anticipated at beat 15.5 in anticipation mode
    expect(hasAnticipationAcrossBarline(onBeatPlan, 16)).toBe(false);
    expect(hasAnticipationAcrossBarline(anticipatedPlan, 16)).toBe(true);

    // Switching INTO anticipation before beat 15.4 swaps early at 15.4 so beat 15.5 triggers cleanly
    const swapIntoAnt = computeAnticipationSafeSwapBeat(
      14.2,
      14.5,
      onBeatPlan,
      anticipatedPlan,
      'variant_change',
    );
    expect(swapIntoAnt).toBeCloseTo(15.4, 4);

    // Switching OUT OF anticipation after beat 15.5 already fired defers 1 bar (to beat 20) to avoid double-strike at 16
    const swapOutAfterPush = computeAnticipationSafeSwapBeat(
      15.6,
      15.7,
      anticipatedPlan,
      onBeatPlan,
      'variant_change',
    );
    expect(swapOutAfterPush).toBe(20);
  });

  it('computes accurate layer gains across Mute, Solo, Minus-One, and -12dB Stem Ducking', () => {
    const baseCfg: LayerGainConfig = {
      masterVolume: 0.8,
      mixMuted: false,
      phase: 'full',
      mutedLayers: [],
      soloLayer: null,
      duckFocusLayer: null,
      duckDb: -12,
    };

    // Normal full-band balanced gains
    expect(computeEffectiveLayerGain('melody', baseCfg)).toBeCloseTo(0.8, 4);
    expect(computeEffectiveLayerGain('bass', baseCfg)).toBeCloseTo(0.72, 4);

    // Minus-One silences melody while preserving accompaniment
    const minusOne = { ...baseCfg, phase: 'minus_one' as const };
    expect(computeEffectiveLayerGain('melody', minusOne)).toBe(0);
    expect(computeEffectiveLayerGain('harmony', minusOne)).toBeGreaterThan(0);
    expect(computeEffectiveLayerGain('bass', minusOne)).toBeGreaterThan(0);

    // Solo isolates exactly one layer
    const soloBass = { ...baseCfg, soloLayer: 'bass' as const };
    expect(computeEffectiveLayerGain('bass', soloBass)).toBeCloseTo(0.72, 4);
    expect(computeEffectiveLayerGain('melody', soloBass)).toBe(0);
    expect(computeEffectiveLayerGain('harmony', soloBass)).toBe(0);

    // Auditory Magnifier (-12dB Ducking) elevates focus layer and attenuates others cleanly
    const duckBass = { ...baseCfg, duckFocusLayer: 'bass' as const };
    const focusedBass = computeEffectiveLayerGain('bass', duckBass);
    const duckedMelody = computeEffectiveLayerGain('melody', duckBass);
    expect(focusedBass).toBeGreaterThan(computeEffectiveLayerGain('bass', baseCfg));
    expect(duckedMelody).toBeCloseTo(0.8 * Math.pow(10, -12 / 20), 4);

    // Master mute silences all layers
    expect(computeEffectiveLayerGain('melody', { ...baseCfg, mixMuted: true })).toBe(0);
  });

  it('fast-forwards stalled lookahead cursors after background-tab throttling without altering normal ticks', () => {
    // Normal tick: cursor within lookahead budget stays untouched
    expect(clampLookaheadCursor(2.1, 2.0, 0.25)).toBe(2.0);
    // Stalled tab: cursor lagging by 10 beats fast-forwards just behind curGlobal
    expect(clampLookaheadCursor(12.0, 2.0, 0.25)).toBeCloseTo(11.98, 4);
  });

  it('preserves live setBpm() changes across seekToBeat() without reverting to stale activePlan.bpm', () => {
    const engine = new StemMixerEngine();
    const plan = resolveCanonPlan(createInitialCanonMixState('baroque_urtext'));
    expect(plan.bpm).toBe(80);

    engine.updatePlan(plan, 'work_change');
    expect(engine.getPlaybackSnapshot().bpm).toBe(80);

    engine.setBpm(136);
    expect(engine.getPlaybackSnapshot().bpm).toBe(136);

    engine.seekToBeat(12);
    expect(engine.getPlaybackSnapshot().bpm).toBe(136);
    expect(engine.getPlaybackSnapshot().currentBeat).toBe(12);

    // Also verify seeking while playing passes the updated BPM into start()
    let startedBpm: number | null = null;
    (engine as unknown as { playing: boolean }).playing = true;
    engine.start = (nextPlan) => {
      startedBpm = nextPlan.bpm;
    };
    engine.seekToBeat(20);
    expect(startedBpm).toBe(136);
  });
});
