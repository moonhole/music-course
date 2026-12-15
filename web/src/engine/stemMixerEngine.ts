/**
 * OpusCore AI — Beat-Quantized Polyphonic Web Audio Stem Mixer Engine
 * Runs a sample-accurate 25ms lookahead scheduler across 4 isolated layer buses
 * (melody / harmony / bass / extra), each equipped with smooth click-free GainNode
 * and real-time AnalyserNode metering upstream of the Recital Hall mastering chain.
 */

import { pianoSynth } from './audioSynth';
import {
  MIXER_LAYERS,
  type MixPracticePhase,
  type MixerLayerId,
  type ResolvedEnsemblePlan,
} from './ensembleRulesEngine';

export type HotSwapReason =
  | 'card_change'
  | 'star_change'
  | 'variant_change'
  | 'mode_change'
  | 'work_change';

export interface LayerGainConfig {
  masterVolume: number; // 0..1
  mixMuted: boolean;
  phase: MixPracticePhase;
  mutedLayers: readonly MixerLayerId[];
  soloLayer: MixerLayerId | null;
  duckFocusLayer: MixerLayerId | null;
  duckDb: number; // e.g. -12
}

export interface LayerMeterSnapshot {
  layer: MixerLayerId;
  rms: number; // 0..1
  effectiveGain: number;
  muted: boolean;
  ducked: boolean;
}

export interface MixerPlaybackSnapshot {
  playing: boolean;
  currentBeat: number; // [0, totalBeats)
  currentBar: number; // 1-based
  totalBeats: number;
  beatsPerBar: number;
  bpm: number;
  pendingSwapBeatInLoop: number | null;
  meters: Record<MixerLayerId, LayerMeterSnapshot>;
}

const LAYER_BALANCE_TRIM: Record<MixerLayerId, number> = {
  melody: 1.0,
  harmony: 0.78,
  bass: 0.9,
  extra: 0.72,
};

const TICK_INTERVAL_MS = 25;
const LOOKAHEAD_SEC = 0.14;
const GAIN_TIME_CONSTANT_SEC = 0.02;

/**
 * Pure beat-quantization calculator (deterministic, unit-testable without AudioContext).
 * Computes the exact future global beat at which a hot-swapped arrangement takes effect.
 */
export function computeQuantizedSwapBeat(
  currentGlobalBeat: number,
  beatsPerBar: number,
  reason: HotSwapReason,
): number {
  const safeCur = Math.max(0, currentGlobalBeat);
  const bpb = Math.max(1, beatsPerBar);
  if (reason === 'work_change') {
    return safeCur;
  }
  if (reason === 'variant_change' || reason === 'mode_change') {
    // Align cleanly to the next downbeat (bar boundary) to preserve musical phrasing
    return Math.ceil((safeCur + 0.05) / bpb) * bpb;
  }
  // Card add/remove or star upgrade snaps cleanly to the next integer beat
  return Math.ceil(safeCur + 0.05);
}

/**
 * Checks whether a plan contains an anticipated harmony/bass attack within 0.75 beats
 * prior to a barline that ties across the barline (e.g. Act 2 / Canon anticipation).
 */
export function hasAnticipationAcrossBarline(
  plan: ResolvedEnsemblePlan,
  barlineBeatInLoop: number,
): boolean {
  const total = plan.totalBeats;
  if (total <= 0) return false;
  const target = ((barlineBeatInLoop % total) + total) % total;
  return plan.events.some((ev) => {
    if (ev.layer !== 'harmony' && ev.layer !== 'bass') return false;
    // Distance backward from target to ev.startBeat (modulo loop length)
    const distBefore = (target - ev.startBeat + total) % total;
    return distBefore > 0.05 && distBefore <= 0.75 && ev.durationBeats > distBefore + 0.05;
  });
}

/**
 * Computes an anticipation-safe swap point:
 * - If incoming plan anticipates the target barline and we haven't passed the anticipation window yet,
 *   swap 0.6 beats early so the anticipated push fires cleanly on the offbeat.
 * - If outgoing plan already triggered an anticipated note tying across the barline, defer one bar
 *   so the downbeat does not double-strike an already-ringing tied chord.
 */
export function computeAnticipationSafeSwapBeat(
  currentGlobalBeat: number,
  lastScheduledGlobalBeat: number,
  activePlan: ResolvedEnsemblePlan,
  nextPlan: ResolvedEnsemblePlan,
  reason: HotSwapReason,
): number {
  const baseSwap = computeQuantizedSwapBeat(currentGlobalBeat, activePlan.beatsPerBar, reason);
  if (reason !== 'variant_change' && reason !== 'mode_change') {
    return baseSwap <= lastScheduledGlobalBeat
      ? Math.ceil(lastScheduledGlobalBeat + 0.01)
      : baseSwap;
  }

  const total = activePlan.totalBeats;
  const barlineInLoop = ((baseSwap % total) + total) % total;

  // Case A: Incoming plan anticipates this barline -> swap right before the anticipated offbeat if still ahead
  if (
    hasAnticipationAcrossBarline(nextPlan, barlineInLoop) &&
    baseSwap - 0.6 > lastScheduledGlobalBeat
  ) {
    return baseSwap - 0.6;
  }

  // Case B: Outgoing plan already fired an anticipated note tying across this barline -> wait one bar
  if (
    hasAnticipationAcrossBarline(activePlan, barlineInLoop) &&
    lastScheduledGlobalBeat >= baseSwap - 0.55
  ) {
    return baseSwap + activePlan.beatsPerBar;
  }

  return baseSwap <= lastScheduledGlobalBeat
    ? Math.ceil((lastScheduledGlobalBeat + 0.05) / activePlan.beatsPerBar) * activePlan.beatsPerBar
    : baseSwap;
}

/**
 * Prevents catch-up chord bursts when browser background tab throttling pauses
 * setInterval() while AudioContext.currentTime keeps advancing.
 * If the scheduling cursor lags behind curGlobal by more than max(0.5, 2 * lookaheadBeats),
 * fast-forward it cleanly to just behind curGlobal.
 */
export function clampLookaheadCursor(
  curGlobal: number,
  lastScheduledGlobalBeat: number,
  lookaheadBeats: number,
): number {
  const maxAllowedLag = Math.max(0.5, lookaheadBeats * 2);
  if (curGlobal - lastScheduledGlobalBeat > maxAllowedLag) {
    return curGlobal - 0.02;
  }
  return lastScheduledGlobalBeat;
}

/**
 * Computes effective linear gain for a given stem bus taking master volume,
 * Minus-One practice mode, Solo/Mute, and Adaptive Ear Stem Ducking into account.
 */
export function computeEffectiveLayerGain(
  layer: MixerLayerId,
  cfg: LayerGainConfig,
): number {
  if (cfg.mixMuted || cfg.masterVolume <= 0) return 0;
  if (cfg.phase === 'minus_one' && layer === 'melody') return 0;
  if (cfg.soloLayer !== null && cfg.soloLayer !== layer) return 0;
  if (cfg.mutedLayers.includes(layer)) return 0;

  const base = Math.max(0, Math.min(1, cfg.masterVolume)) * LAYER_BALANCE_TRIM[layer];
  if (cfg.duckFocusLayer !== null) {
    if (cfg.duckFocusLayer === layer) {
      return Math.min(1.15, base * 1.12);
    }
    const duckLinear = Math.pow(10, cfg.duckDb / 20);
    return base * duckLinear;
  }
  return base;
}

interface LayerBusNodes {
  gain: GainNode;
  analyser: AnalyserNode;
  meterBuf: Uint8Array<ArrayBuffer>;
}

export class StemMixerEngine {
  private ctx: AudioContext | null = null;
  private buses: Record<MixerLayerId, LayerBusNodes> | null = null;

  private activePlan: ResolvedEnsemblePlan | null = null;
  private pendingSwap: { plan: ResolvedEnsemblePlan; atGlobalBeat: number } | null = null;

  private playing = false;
  private bpm = 96;
  private anchorCtxTime = 0;
  private anchorGlobalBeat = 0;
  private lastScheduledGlobalBeat = -0.0001;
  private pausedBeatInLoop = 0;

  private timerId: number | null = null;
  private scheduledSources: Set<AudioScheduledSourceNode> = new Set();

  private gainCfg: LayerGainConfig = {
    masterVolume: 0.82,
    mixMuted: false,
    phase: 'full',
    mutedLayers: [],
    soloLayer: null,
    duckFocusLayer: null,
    duckDb: -12,
  };

  private ensureBuses(): AudioContext {
    const { ctx, dry, wet } = pianoSynth.getMasterOutputNodes();
    if (this.ctx === ctx && this.buses) {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      return ctx;
    }

    this.ctx = ctx;
    const created = {} as Record<MixerLayerId, LayerBusNodes>;
    for (const layer of MIXER_LAYERS) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(computeEffectiveLayerGain(layer, this.gainCfg), ctx.currentTime);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;

      gain.connect(analyser);
      analyser.connect(dry);
      if (wet) {
        analyser.connect(wet);
      }

      created[layer] = {
        gain,
        analyser,
        meterBuf: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
      };
    }
    this.buses = created;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  }

  private applyLayerGains(): void {
    if (!this.ctx || !this.buses) return;
    const now = this.ctx.currentTime;
    for (const layer of MIXER_LAYERS) {
      const target = computeEffectiveLayerGain(layer, this.gainCfg);
      const param = this.buses[layer].gain.gain;
      param.cancelScheduledValues(now);
      param.setTargetAtTime(target, now, GAIN_TIME_CONSTANT_SEC);
    }
  }

  public setGainConfig(partial: Partial<LayerGainConfig>): void {
    this.gainCfg = { ...this.gainCfg, ...partial };
    this.applyLayerGains();
  }

  public setBpm(nextBpm: number): void {
    const clamped = Math.max(52, Math.min(160, Math.round(nextBpm)));
    if (clamped !== this.bpm) {
      if (this.playing && this.ctx) {
        const now = this.ctx.currentTime;
        const curGlobal = this.getGlobalBeatAt(now);
        this.anchorGlobalBeat = curGlobal;
        this.anchorCtxTime = now;
      }
      this.bpm = clamped;
    }
    if (this.activePlan && this.activePlan.bpm !== clamped) {
      this.activePlan = { ...this.activePlan, bpm: clamped };
    }
    if (this.pendingSwap && this.pendingSwap.plan.bpm !== clamped) {
      this.pendingSwap = {
        ...this.pendingSwap,
        plan: { ...this.pendingSwap.plan, bpm: clamped },
      };
    }
  }

  public start(plan: ResolvedEnsemblePlan, startBeatInLoop?: number): void {
    const ctx = this.ensureBuses();
    this.stopScheduledSources();

    this.activePlan = plan;
    this.pendingSwap = null;
    this.bpm = plan.bpm;

    const initialBeat =
      startBeatInLoop !== undefined
        ? ((startBeatInLoop % plan.totalBeats) + plan.totalBeats) % plan.totalBeats
        : this.pausedBeatInLoop % plan.totalBeats;

    this.anchorCtxTime = ctx.currentTime + 0.04;
    this.anchorGlobalBeat = initialBeat;
    this.lastScheduledGlobalBeat = initialBeat - 0.0001;
    this.playing = true;
    this.applyLayerGains();

    this.scheduleTick();
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
    }
    this.timerId = window.setInterval(() => this.scheduleTick(), TICK_INTERVAL_MS);
  }

  public pause(): void {
    if (!this.playing) return;
    if (this.ctx && this.activePlan) {
      const g = this.getGlobalBeatAt(this.ctx.currentTime);
      this.pausedBeatInLoop =
        ((g % this.activePlan.totalBeats) + this.activePlan.totalBeats) % this.activePlan.totalBeats;
    }
    this.playing = false;
    this.pendingSwap = null;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.stopScheduledSources();
  }

  public stop(): void {
    this.pause();
    this.pausedBeatInLoop = 0;
  }

  public seekToBeat(targetBeat: number): void {
    if (!this.activePlan) return;
    const clamped =
      ((targetBeat % this.activePlan.totalBeats) + this.activePlan.totalBeats) %
      this.activePlan.totalBeats;
    this.pausedBeatInLoop = clamped;
    if (this.playing) {
      this.start({ ...this.activePlan, bpm: this.bpm }, clamped);
    }
  }

  /**
   * Schedules a beat-quantized hot swap while playing (or updates immediately when paused).
   */
  public updatePlan(nextPlan: ResolvedEnsemblePlan, reason: HotSwapReason): void {
    this.setBpm(nextPlan.bpm);
    if (!this.playing || !this.ctx || !this.activePlan) {
      this.activePlan = nextPlan;
      this.pendingSwap = null;
      return;
    }
    if (
      reason === 'work_change' ||
      nextPlan.totalBeats !== this.activePlan.totalBeats ||
      nextPlan.beatsPerBar !== this.activePlan.beatsPerBar
    ) {
      // Switching to a new piece / time signature resets cleanly to bar 1 beat 1
      this.start(nextPlan, 0);
      return;
    }

    const curGlobal = this.getGlobalBeatAt(this.ctx.currentTime);
    const safeSwapBeat = computeAnticipationSafeSwapBeat(
      curGlobal,
      this.lastScheduledGlobalBeat,
      this.activePlan,
      nextPlan,
      reason,
    );
    this.pendingSwap = { plan: nextPlan, atGlobalBeat: safeSwapBeat };
  }

  /**
   * Adaptive Ear Lab Stem Ducking ("Auditory Magnifier"):
   * Drops all other layers by duckDb while pushing focusLayer to the foreground.
   */
  public duckExcept(focusLayer: MixerLayerId | null, duckDb = -12): void {
    this.gainCfg = {
      ...this.gainCfg,
      duckFocusLayer: focusLayer,
      duckDb,
    };
    this.applyLayerGains();
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  private getGlobalBeatAt(ctxTime: number): number {
    const elapsedSec = Math.max(0, ctxTime - this.anchorCtxTime);
    return this.anchorGlobalBeat + elapsedSec * (this.bpm / 60);
  }

  private scheduleTick(): void {
    if (!this.playing || !this.ctx || !this.buses || !this.activePlan) return;
    const now = this.ctx.currentTime;
    const curGlobal = this.getGlobalBeatAt(now);
    const lookaheadBeats = LOOKAHEAD_SEC * (this.bpm / 60);
    const horizonGlobal = curGlobal + lookaheadBeats;

    // Fast-forward stale cursor after browser tab throttling to prevent chord bursts
    this.lastScheduledGlobalBeat = clampLookaheadCursor(
      curGlobal,
      this.lastScheduledGlobalBeat,
      lookaheadBeats,
    );

    // Commit any pending swap whose target beat was already crossed during throttle or pause
    if (this.pendingSwap && this.lastScheduledGlobalBeat >= this.pendingSwap.atGlobalBeat) {
      this.activePlan = this.pendingSwap.plan;
      this.pendingSwap = null;
    }

    if (horizonGlobal <= this.lastScheduledGlobalBeat) return;

    // Handle beat-quantized hot swap boundary inside the lookahead window
    if (
      this.pendingSwap &&
      this.lastScheduledGlobalBeat < this.pendingSwap.atGlobalBeat &&
      horizonGlobal >= this.pendingSwap.atGlobalBeat
    ) {
      const boundary = this.pendingSwap.atGlobalBeat;
      this.schedulePlanRange(this.activePlan, this.lastScheduledGlobalBeat, boundary - 0.0001, now);
      this.activePlan = this.pendingSwap.plan;
      this.pendingSwap = null;
      this.schedulePlanRange(this.activePlan, boundary - 0.0001, horizonGlobal, now);
      this.lastScheduledGlobalBeat = horizonGlobal;
      return;
    }

    this.schedulePlanRange(this.activePlan, this.lastScheduledGlobalBeat, horizonGlobal, now);
    this.lastScheduledGlobalBeat = horizonGlobal;
  }

  private schedulePlanRange(
    plan: ResolvedEnsemblePlan,
    fromGlobalExclusive: number,
    toGlobalInclusive: number,
    nowCtxTime: number,
  ): void {
    if (!this.buses || toGlobalInclusive <= fromGlobalExclusive) return;
    const total = plan.totalBeats;
    if (total <= 0) return;

    const firstLoop = Math.max(0, Math.floor(Math.max(0, fromGlobalExclusive) / total));
    const lastLoop = Math.floor(toGlobalInclusive / total);
    const secPerBeat = 60 / this.bpm;

    for (let loopIdx = firstLoop; loopIdx <= lastLoop; loopIdx += 1) {
      const loopBaseBeat = loopIdx * total;
      for (const ev of plan.events) {
        const evGlobalBeat = loopBaseBeat + ev.startBeat;
        if (evGlobalBeat > fromGlobalExclusive && evGlobalBeat <= toGlobalInclusive) {
          const evCtxTime = this.anchorCtxTime + (evGlobalBeat - this.anchorGlobalBeat) * secPerBeat;
          // Drop stale events in the past instead of collapsing them onto now+4ms
          if (evCtxTime < nowCtxTime - 0.03) continue;
          const durSec = Math.max(0.08, ev.durationBeats * secPerBeat * 0.96);
          const bus = this.buses[ev.layer];
          const nodes = pianoSynth.scheduleVoiceToNode(
            ev.instrument,
            ev.midi,
            evCtxTime,
            durSec,
            ev.velocity,
            bus.gain,
            {
              violinArticulation: ev.violinArticulation,
              bendCents: ev.bendCents,
              accent: ev.accent,
            },
          );
          nodes.forEach((src) => {
            this.scheduledSources.add(src);
            const prevOnEnded = src.onended;
            src.onended = (event) => {
              this.scheduledSources.delete(src);
              if (typeof prevOnEnded === 'function') {
                prevOnEnded.call(src, event);
              }
            };
          });
        }
      }
    }
  }

  private stopScheduledSources(): void {
    for (const src of this.scheduledSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    this.scheduledSources.clear();
  }

  public getPlaybackSnapshot(): MixerPlaybackSnapshot {
    const plan = this.activePlan;
    const totalBeats = plan?.totalBeats ?? 16;
    const beatsPerBar = plan?.beatsPerBar ?? 4;

    let currentBeat = this.pausedBeatInLoop % totalBeats;
    if (this.playing && this.ctx) {
      const g = this.getGlobalBeatAt(this.ctx.currentTime);
      currentBeat = ((g % totalBeats) + totalBeats) % totalBeats;
    }

    const meters = {} as Record<MixerLayerId, LayerMeterSnapshot>;
    for (const layer of MIXER_LAYERS) {
      const effGain = computeEffectiveLayerGain(layer, this.gainCfg);
      let rms = 0;
      if (this.playing && this.buses && effGain > 0.001) {
        const { analyser, meterBuf } = this.buses[layer];
        analyser.getByteTimeDomainData(meterBuf);
        let sumSq = 0;
        for (let i = 0; i < meterBuf.length; i += 1) {
          const norm = (meterBuf[i] - 128) / 128;
          sumSq += norm * norm;
        }
        rms = Math.min(1, Math.sqrt(sumSq / meterBuf.length) * 4.2);
      }
      meters[layer] = {
        layer,
        rms,
        effectiveGain: effGain,
        muted: effGain <= 0.001,
        ducked: this.gainCfg.duckFocusLayer !== null && this.gainCfg.duckFocusLayer !== layer,
      };
    }

    const pendingSwapBeatInLoop =
      this.pendingSwap && totalBeats > 0 ? this.pendingSwap.atGlobalBeat % totalBeats : null;

    return {
      playing: this.playing,
      currentBeat,
      currentBar: Math.floor(currentBeat / beatsPerBar) + 1,
      totalBeats,
      beatsPerBar,
      bpm: this.bpm,
      pendingSwapBeatInLoop,
      meters,
    };
  }

  public dispose(): void {
    this.stop();
    if (this.buses) {
      for (const layer of MIXER_LAYERS) {
        try {
          this.buses[layer].gain.disconnect();
          this.buses[layer].analyser.disconnect();
        } catch {
          // noop
        }
      }
      this.buses = null;
    }
  }
}

export const stemMixer = new StemMixerEngine();
