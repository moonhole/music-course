import { freqToMidi, midiToFreq } from './musicTheory';

export type SampleInstrumentId = 'piano' | 'guitar-nylon' | 'violin';

export type ViolinArticulation = 'detache' | 'legato' | 'staccato' | 'spiccato';

export interface SampleAnchor {
  note: string;
  midi: number;
  url: string;
}

export interface SampleManifest {
  version: number;
  instruments: Record<
    SampleInstrumentId,
    {
      id: SampleInstrumentId;
      label: string;
      credit: string;
      anchors: SampleAnchor[];
    }
  >;
}

export interface AudioEngineStatus {
  pianoLoaded: number;
  pianoTotal: number;
  guitarLoaded: number;
  guitarTotal: number;
  violinLoaded: number;
  violinTotal: number;
  reverbEnabled: boolean;
  ready: boolean;
}

/**
 * Finds the closest recorded multi-sample anchor for any target MIDI pitch
 * (including fractional MIDI for exact microtonal Hz playback) and returns
 * the exact Web Audio playbackRate required to hit the target pitch.
 */
export function findNearestSampleAnchor<T extends { midi: number }>(
  targetMidi: number,
  anchors: T[],
): { anchor: T; playbackRate: number; semitoneShift: number } | null {
  if (!anchors.length) return null;
  let best = anchors[0];
  let bestDist = Math.abs(targetMidi - best.midi);
  for (let i = 1; i < anchors.length; i += 1) {
    const d = Math.abs(targetMidi - anchors[i].midi);
    if (d < bestDist) {
      best = anchors[i];
      bestDist = d;
    }
  }
  const semitoneShift = targetMidi - best.midi;
  return {
    anchor: best,
    semitoneShift,
    playbackRate: Math.pow(2, semitoneShift / 12),
  };
}

/**
 * Generates a realistic warm wooden Recital Hall stereo convolution impulse response
 * (early wood reflections at 18–55ms + smooth low-passed late diffuse decay).
 */
function buildRecitalHallImpulse(ctx: AudioContext, durationSec = 1.4, decay = 2.8): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      // Exponential tail + slight stereo decorrelation
      const env = Math.pow(1 - t, decay);
      const white = Math.random() * 2 - 1;
      // Gentle one-pole lowpass so hall tail sounds like warm spruce/walnut, never metallic hiss
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * env * 0.55;
    }

    // Subtle early wooden chamber reflections (18ms, 31ms, 49ms)
    const earlyMs = ch === 0 ? [18, 33, 52] : [21, 37, 56];
    const earlyGains = [0.42, 0.26, 0.16];
    earlyMs.forEach((ms, idx) => {
      const sampleIdx = Math.floor((ms / 1000) * rate);
      if (sampleIdx < length) {
        data[sampleIdx] += earlyGains[idx];
      }
    });
  }
  return impulse;
}

/**
 * Concert-Hall Multi-Sampled Acoustic Engine (Yamaha C5 Salamander Grand Piano +
 * Concert Classical Nylon Guitar) with Recital Hall Convolution Reverb, Master Dynamics
 * Compressor, and Seamless Harmonic Synth Fallback.
 */
class ConservatoryAcousticEngine {
  private ctx: AudioContext | null = null;
  private dryBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private shimmerNoiseBuf: AudioBuffer | null = null;
  private activeNodes: AudioNode[] = [];

  private sampleBuffers: Record<SampleInstrumentId, Array<{ midi: number; buffer: AudioBuffer }>> = {
    piano: [],
    'guitar-nylon': [],
    violin: [],
  };
  private totals: Record<SampleInstrumentId, number> = {
    piano: 22,
    'guitar-nylon': 22,
    violin: 15,
  };
  private reverbEnabled = true;
  private preloadPromise: Promise<void> | null = null;
  private listeners = new Set<(status: AudioEngineStatus) => void>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master mastering bus: Compressor -> Destination
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(3, ctx.currentTime);
      compressor.attack.setValueAtTime(0.006, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);
      compressor.connect(ctx.destination);

      // Dry path (crisp direct studio microphone presence)
      const dry = ctx.createGain();
      dry.gain.setValueAtTime(0.92, ctx.currentTime);
      dry.connect(compressor);
      this.dryBus = dry;

      // Parallel Recital Hall Convolution Reverb bus
      const conv = ctx.createConvolver();
      conv.buffer = buildRecitalHallImpulse(ctx);
      const revSend = ctx.createGain();
      revSend.gain.setValueAtTime(this.reverbEnabled ? 0.22 : 0.0, ctx.currentTime);
      revSend.connect(conv);
      conv.connect(compressor);
      this.reverbSend = revSend;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getOutputTargets(ctx: AudioContext): { dry: AudioNode; wet: AudioNode | null } {
    return {
      dry: this.dryBus ?? ctx.destination,
      wet: this.reverbEnabled && this.reverbSend ? this.reverbSend : null,
    };
  }

  public getStatus(): AudioEngineStatus {
    const pianoLoaded = this.sampleBuffers.piano.length;
    const guitarLoaded = this.sampleBuffers['guitar-nylon'].length;
    const violinLoaded = this.sampleBuffers.violin.length;
    return {
      pianoLoaded,
      pianoTotal: this.totals.piano,
      guitarLoaded,
      guitarTotal: this.totals['guitar-nylon'],
      violinLoaded,
      violinTotal: this.totals.violin,
      reverbEnabled: this.reverbEnabled,
      ready: pianoLoaded >= 12 && guitarLoaded >= 12 && violinLoaded >= 8,
    };
  }

  public subscribeStatus(cb: (status: AudioEngineStatus) => void): () => void {
    this.listeners.add(cb);
    cb(this.getStatus());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emitStatus(): void {
    const snap = this.getStatus();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }

  public setReverbEnabled(enabled: boolean): void {
    this.reverbEnabled = enabled;
    if (this.ctx && this.reverbSend) {
      this.reverbSend.gain.setTargetAtTime(enabled ? 0.22 : 0.0, this.ctx.currentTime, 0.04);
    }
    this.emitStatus();
  }

  /**
   * Preloads all 44 local Salamander Grand Piano & Concert Classical Nylon Guitar
   * samples cleanly in background batches so playback is instant & zero-latency.
   */
  public preloadSamples(): Promise<void> {
    if (typeof window === 'undefined') return Promise.resolve();
    if (this.preloadPromise) return this.preloadPromise;

    this.preloadPromise = (async () => {
      try {
        // Use OfflineAudioContext strictly for background decoding so Chrome emits ZERO autoplay warnings!
        const OfflineCtx =
          window.OfflineAudioContext ||
          (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
        const decoderCtx = OfflineCtx ? new OfflineCtx(2, 1, 44100) : this.ensureContext();
        const res = await fetch('/assets/samples/manifest.json');
        if (!res.ok) return;
        const manifest = (await res.json()) as SampleManifest;

        const loadInstrument = async (id: SampleInstrumentId) => {
          const entry = manifest.instruments[id];
          if (!entry?.anchors.length) return;
          this.totals[id] = entry.anchors.length;
          this.emitStatus();

          // Prioritize middle conservatory octaves (C3..C5) first so initial notes sound real within ~80ms!
          const prioritized = [...entry.anchors].sort(
            (a, b) => Math.abs(a.midi - 60) - Math.abs(b.midi - 60),
          );

          for (let i = 0; i < prioritized.length; i += 6) {
            const batch = prioritized.slice(i, i + 6);
            await Promise.all(
              batch.map(async (anchor) => {
                try {
                  const r = await fetch(anchor.url);
                  if (!r.ok) return;
                  const arr = await r.arrayBuffer();
                  const decoded = await decoderCtx.decodeAudioData(arr);
                  this.sampleBuffers[id].push({ midi: anchor.midi, buffer: decoded });
                } catch {
                  // Skip individual decode error gracefully; fallback handles any gap
                }
              }),
            );
            this.emitStatus();
          }
        };

        await Promise.all([
          loadInstrument('piano'),
          loadInstrument('guitar-nylon'),
          loadInstrument('violin'),
        ]);
      } catch {
        // Offline or unit-test environment without DOM audio
      }
    })();

    return this.preloadPromise;
  }

  public stopAll(): void {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // already stopped
      }
    }
    this.activeNodes = [];
  }

  /**
   * Plays a real multi-sampled instrument buffer at exact MIDI pitch (integer or fractional).
   * Returns true if a real studio recording played, false if fallback synthesis is needed.
   */
  private playSampledPitch(
    instrument: SampleInstrumentId,
    targetMidi: number,
    durationSec: number,
    delaySec: number,
    velocity: number,
    articulation: ViolinArticulation = 'detache',
  ): boolean {
    const anchors = this.sampleBuffers[instrument];
    if (!anchors.length) return false;

    const match = findNearestSampleAnchor(targetMidi, anchors);
    if (!match || Math.abs(match.semitoneShift) > 9) return false;

    const ctx = this.ensureContext();
    const start = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = match.anchor.buffer;
    src.playbackRate.setValueAtTime(match.playbackRate, start);

    const noteGain = ctx.createGain();
    // Concert grand, classical nylon guitar & solo violin balanced loudness calibration
    const baseGain = instrument === 'piano' ? 0.92 : instrument === 'violin' ? 0.72 : 0.88;
    const peak = Math.max(0.05, Math.min(1.15, velocity * baseGain));
    const attackSec =
      instrument === 'violin'
        ? articulation === 'spiccato' || articulation === 'staccato'
          ? 0.012
          : articulation === 'legato'
            ? 0.036
            : 0.022
        : 0.004;
    const releaseTail =
      instrument === 'piano'
        ? 0.28
        : instrument === 'violin'
          ? articulation === 'spiccato' || articulation === 'staccato'
            ? 0.09
            : 0.2
          : 0.42;

    noteGain.gain.setValueAtTime(0.0001, start);
    noteGain.gain.linearRampToValueAtTime(peak, start + attackSec);
    // Natural sustain through requested note duration, then smooth damper / bow release
    const effectiveDur =
      instrument === 'violin' && (articulation === 'staccato' || articulation === 'spiccato')
        ? Math.max(0.09, durationSec * 0.62)
        : Math.max(0.12, durationSec);
    const holdUntil = start + effectiveDur;
    noteGain.gain.setValueAtTime(peak * 0.94, holdUntil);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, holdUntil + releaseTail);

    const { dry, wet } = this.getOutputTargets(ctx);
    src.connect(noteGain);
    noteGain.connect(dry);
    if (wet) {
      noteGain.connect(wet);
    }

    const stopAt = Math.min(start + match.anchor.buffer.duration / match.playbackRate, holdUntil + releaseTail + 0.06);
    src.start(start);
    src.stop(stopAt);
    src.onended = () => {
      try {
        src.disconnect();
        noteGain.disconnect();
      } catch {
        // noop
      }
      this.activeNodes = this.activeNodes.filter((n) => n !== src && n !== noteGain);
    };
    this.activeNodes.push(src, noteGain);
    return true;
  }

  public playNote(
    midi: number,
    durationSec = 0.85,
    delaySec = 0,
    velocity = 0.72,
    timbre: 'piano' | 'woodblock' | 'sine' = 'piano',
  ): void {
    const ctx = this.ensureContext();
    const start = ctx.currentTime + delaySec;

    if (timbre === 'woodblock') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midi > 70 ? 1180 : 820, start);
      osc.frequency.exponentialRampToValueAtTime(midi > 70 ? 760 : 520, start + 0.04);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.32 * velocity, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.075);
      osc.connect(gain);
      gain.connect(this.dryBus ?? ctx.destination);
      osc.start(start);
      osc.stop(start + 0.08);
      this.activeNodes.push(osc, gain);
      return;
    }

    // Prefer genuine Yamaha C5 Salamander Concert Grand recording for all piano playback!
    if (timbre === 'piano' && this.playSampledPitch('piano', midi, durationSec, delaySec, velocity)) {
      return;
    }

    // Graceful harmonic fallback while initial buffers decode or when explicit 'sine' requested
    const freq = midiToFreq(midi);
    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 6.5, 5800), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.1, 650), start + durationSec);

    masterGain.gain.setValueAtTime(0.0001, start);
    masterGain.gain.linearRampToValueAtTime(0.24 * velocity, start + 0.012);
    masterGain.gain.exponentialRampToValueAtTime(0.11 * velocity, start + Math.min(0.22, durationSec * 0.45));
    masterGain.gain.exponentialRampToValueAtTime(0.0008, start + durationSec + 0.14);

    const { dry, wet } = this.getOutputTargets(ctx);
    filter.connect(masterGain);
    masterGain.connect(dry);
    if (wet) masterGain.connect(wet);
    this.activeNodes.push(filter, masterGain);

    const harmonics =
      timbre === 'sine'
        ? [{ mult: 1, amp: 1.0, type: 'sine' as OscillatorType }]
        : [
            { mult: 1, amp: 1.0, type: 'triangle' as OscillatorType },
            { mult: 2, amp: 0.36, type: 'sine' as OscillatorType },
            { mult: 3, amp: 0.16, type: 'sine' as OscillatorType },
            { mult: 4, amp: 0.06, type: 'sine' as OscillatorType },
          ];

    for (const h of harmonics) {
      const osc = ctx.createOscillator();
      const hGain = ctx.createGain();
      osc.type = h.type;
      osc.frequency.setValueAtTime(freq * h.mult, start);
      hGain.gain.setValueAtTime(h.amp, start);
      osc.connect(hGain);
      hGain.connect(filter);
      osc.start(start);
      osc.stop(start + durationSec + 0.16);
      this.activeNodes.push(osc, hGain);
    }
  }

  public playStandardA4(): void {
    this.playNote(69, 1.25, 0, 0.8);
  }

  /**
   * Plays genuine Concert Classical Nylon Guitar multi-samples (with seamless synth fallback).
   */
  public playGuitarNote(
    midi: number,
    durationSec = 1.2,
    delaySec = 0,
    velocity = 0.74,
  ): void {
    if (this.playSampledPitch('guitar-nylon', midi, durationSec, delaySec, velocity)) {
      return;
    }

    const ctx = this.ensureContext();
    const start = ctx.currentTime + delaySec;
    const freq = midiToFreq(midi);

    const masterGain = ctx.createGain();
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.Q.setValueAtTime(1.4, start);
    bodyFilter.frequency.setValueAtTime(Math.min(freq * 7.2, 5200), start);
    bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.9, 360), start + durationSec);

    masterGain.gain.setValueAtTime(0.0001, start);
    masterGain.gain.linearRampToValueAtTime(0.28 * velocity, start + 0.006);
    masterGain.gain.exponentialRampToValueAtTime(0.12 * velocity, start + Math.min(0.18, durationSec * 0.35));
    masterGain.gain.exponentialRampToValueAtTime(0.0008, start + durationSec + 0.14);

    const { dry, wet } = this.getOutputTargets(ctx);
    bodyFilter.connect(masterGain);
    masterGain.connect(dry);
    if (wet) masterGain.connect(wet);
    this.activeNodes.push(bodyFilter, masterGain);

    const partials: Array<{ mult: number; amp: number; type: OscillatorType }> = [
      { mult: 1, amp: 1.0, type: 'triangle' },
      { mult: 2, amp: 0.48, type: 'sine' },
      { mult: 3, amp: 0.22, type: 'sine' },
      { mult: 4, amp: 0.1, type: 'triangle' },
      { mult: 5, amp: 0.05, type: 'sine' },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.mult, start);
      g.gain.setValueAtTime(p.amp, start);
      osc.connect(g);
      g.connect(bodyFilter);
      osc.start(start);
      osc.stop(start + durationSec + 0.16);
      this.activeNodes.push(osc, g);
    }
  }

  /**
   * Plays genuine Concert Solo Violin multi-samples (G3..C7) with bowing-articulation
   * envelope shaping (detaché / legato / staccato / spiccato) and seamless bowed fallback.
   */
  public playViolinNote(
    midi: number,
    durationSec = 0.9,
    delaySec = 0,
    velocity = 0.74,
    articulation: ViolinArticulation = 'detache',
  ): void {
    if (this.playSampledPitch('violin', midi, durationSec, delaySec, velocity, articulation)) {
      return;
    }

    const ctx = this.ensureContext();
    const start = ctx.currentTime + delaySec;
    const freq = midiToFreq(midi);

    const masterGain = ctx.createGain();
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.Q.setValueAtTime(1.8, start);
    bodyFilter.frequency.setValueAtTime(Math.min(freq * 5.2, 4600), start);

    const attack = articulation === 'staccato' || articulation === 'spiccato' ? 0.018 : 0.055;
    const holdDur = articulation === 'staccato' || articulation === 'spiccato' ? durationSec * 0.6 : durationSec;
    masterGain.gain.setValueAtTime(0.0001, start);
    masterGain.gain.linearRampToValueAtTime(0.2 * velocity, start + attack);
    masterGain.gain.setValueAtTime(0.18 * velocity, start + Math.max(attack + 0.02, holdDur));
    masterGain.gain.exponentialRampToValueAtTime(0.0008, start + holdDur + 0.14);

    const { dry, wet } = this.getOutputTargets(ctx);
    bodyFilter.connect(masterGain);
    masterGain.connect(dry);
    if (wet) masterGain.connect(wet);
    this.activeNodes.push(bodyFilter, masterGain);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    osc.connect(bodyFilter);
    osc.start(start);
    osc.stop(start + holdDur + 0.18);
    this.activeNodes.push(osc);
  }

  /**
   * Plays an exact arbitrary frequency in Hz:
   * - 'plucked': Uses real acoustic nylon-string recording pitched via exact continuous playbackRate
   *   so Mersenne physical string experiments sound warm and wooden at every fractional Hz!
   * - 'pure_bell': Surgical clean tuning-fork partial series ideal for ±15¢ / ±25¢ JND ear tests.
   * - 'bowed': Warm sustained vocal/string reference tone.
   */
  public playFrequency(
    freqHz: number,
    durationSec = 1.0,
    delaySec = 0,
    timbre: 'plucked' | 'pure_bell' | 'bowed' = 'plucked',
    velocity = 0.72,
  ): void {
    if (timbre === 'plucked' && freqHz > 65 && freqHz < 1600) {
      const exactMidi = freqToMidi(freqHz);
      if (this.playSampledPitch('guitar-nylon', exactMidi, durationSec, delaySec, velocity)) {
        return;
      }
    }

    const ctx = this.ensureContext();
    const start = ctx.currentTime + delaySec;

    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    if (timbre === 'plucked') {
      filter.frequency.setValueAtTime(Math.min(freqHz * 8.5, 6800), start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freqHz * 1.8, 420), start + durationSec);
      masterGain.gain.setValueAtTime(0.0001, start);
      masterGain.gain.linearRampToValueAtTime(0.28 * velocity, start + 0.008);
      masterGain.gain.exponentialRampToValueAtTime(0.09 * velocity, start + Math.min(0.25, durationSec * 0.4));
      masterGain.gain.exponentialRampToValueAtTime(0.0008, start + durationSec + 0.12);
    } else if (timbre === 'bowed') {
      filter.frequency.setValueAtTime(Math.min(freqHz * 5.0, 4200), start);
      masterGain.gain.setValueAtTime(0.0001, start);
      masterGain.gain.linearRampToValueAtTime(0.22 * velocity, start + 0.14);
      masterGain.gain.setValueAtTime(0.2 * velocity, start + Math.max(0.18, durationSec - 0.14));
      masterGain.gain.exponentialRampToValueAtTime(0.0008, start + durationSec + 0.08);
    } else {
      filter.frequency.setValueAtTime(Math.min(freqHz * 3.5, 3600), start);
      masterGain.gain.setValueAtTime(0.0001, start);
      masterGain.gain.linearRampToValueAtTime(0.24 * velocity, start + 0.02);
      masterGain.gain.exponentialRampToValueAtTime(0.14 * velocity, start + durationSec * 0.6);
      masterGain.gain.exponentialRampToValueAtTime(0.0008, start + durationSec + 0.1);
    }

    const { dry, wet } = this.getOutputTargets(ctx);
    filter.connect(masterGain);
    masterGain.connect(dry);
    if (wet && timbre !== 'pure_bell') masterGain.connect(wet);
    this.activeNodes.push(filter, masterGain);

    const partials =
      timbre === 'pure_bell'
        ? [
            { mult: 1, amp: 1.0, type: 'sine' as OscillatorType },
            { mult: 2, amp: 0.18, type: 'sine' as OscillatorType },
          ]
        : [
            { mult: 1, amp: 1.0, type: 'sawtooth' as OscillatorType },
            { mult: 2, amp: 0.42, type: 'triangle' as OscillatorType },
            { mult: 3, amp: 0.2, type: 'sine' as OscillatorType },
          ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freqHz * p.mult, start);
      g.gain.setValueAtTime(p.amp * (p.type === 'sawtooth' ? 0.55 : 1.0), start);
      osc.connect(g);
      g.connect(filter);
      osc.start(start);
      osc.stop(start + durationSec + 0.16);
      this.activeNodes.push(osc, g);
    }
  }

  /**
   * Plays a warm conservatory treble/choir vocal formant note ("Ah/Oo")
   * with two parallel vocal-tract bandpass formants and gentle delayed vibrato.
   */
  public playVocalNote(
    midi: number,
    durationSec = 0.95,
    delaySec = 0,
    velocity = 0.78,
  ): void {
    const ctx = this.ensureContext();
    const start = ctx.currentTime + delaySec;
    const freq = midiToFreq(midi);

    // Glottal harmonic source (soft sawtooth + warm sine fundamental support)
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq, start);

    const fund = ctx.createOscillator();
    fund.type = 'sine';
    fund.frequency.setValueAtTime(freq, start);

    // Gentle expressive vibrato kicks in slightly after clean zero-glide onset
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.1, start);
    lfoGain.gain.setValueAtTime(0.01, start);
    lfoGain.gain.linearRampToValueAtTime(0.01, start + Math.min(0.18, durationSec * 0.35));
    lfoGain.gain.linearRampToValueAtTime(freq * 0.0085, start + Math.min(0.45, durationSec * 0.7));
    lfo.connect(lfoGain);
    lfoGain.connect(saw.frequency);
    lfoGain.connect(fund.frequency);

    // Parallel sung-vowel formant filters (warm lyric "Ah / Oh" blend)
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(640, start);
    f1.Q.setValueAtTime(4.2, start);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(1180, start);
    f2.Q.setValueAtTime(5.8, start);

    const f3 = ctx.createBiquadFilter();
    f3.type = 'bandpass';
    f3.frequency.setValueAtTime(2650, start);
    f3.Q.setValueAtTime(7.0, start);

    const f1Gain = ctx.createGain();
    f1Gain.gain.setValueAtTime(0.75, start);
    const f2Gain = ctx.createGain();
    f2Gain.gain.setValueAtTime(0.42, start);
    const f3Gain = ctx.createGain();
    f3Gain.gain.setValueAtTime(0.14, start);
    const fundGain = ctx.createGain();
    fundGain.gain.setValueAtTime(0.32, start);

    const masterGain = ctx.createGain();
    const peak = Math.max(0.06, Math.min(0.95, velocity * 0.34));
    const attack = Math.min(0.085, durationSec * 0.25);
    const holdUntil = start + Math.max(attack + 0.04, durationSec);
    masterGain.gain.setValueAtTime(0.0001, start);
    masterGain.gain.linearRampToValueAtTime(peak, start + attack);
    masterGain.gain.setValueAtTime(peak * 0.92, holdUntil);
    masterGain.gain.exponentialRampToValueAtTime(0.0008, holdUntil + 0.22);

    saw.connect(f1);
    saw.connect(f2);
    saw.connect(f3);
    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f3.connect(f3Gain);
    f1Gain.connect(masterGain);
    f2Gain.connect(masterGain);
    f3Gain.connect(masterGain);
    fund.connect(fundGain);
    fundGain.connect(masterGain);

    const { dry, wet } = this.getOutputTargets(ctx);
    masterGain.connect(dry);
    if (wet) masterGain.connect(wet);

    const stopAt = holdUntil + 0.25;
    saw.start(start);
    fund.start(start);
    lfo.start(start);
    saw.stop(stopAt);
    fund.stop(stopAt);
    lfo.stop(stopAt);

    const created: AudioNode[] = [saw, fund, lfo, lfoGain, f1, f2, f3, f1Gain, f2Gain, f3Gain, fundGain, masterGain];
    this.activeNodes.push(...created);
    saw.onended = () => {
      created.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // noop
        }
      });
      this.activeNodes = this.activeNodes.filter((n) => !created.includes(n));
    };
  }

  /**
   * Plays an expressive Chinese Guzheng (古筝) plucked silk-steel zither note
   * with crisp fingernail transient, resonant paulownia body harmonics, and optional press-bend.
   */
  public playGuzhengNote(
    midi: number,
    durationSec = 1.65,
    delaySec = 0,
    velocity = 0.78,
    bendCents = 0,
  ): void {
    const ctx = this.ensureContext();
    const start = ctx.currentTime + delaySec;
    const freq = midiToFreq(midi);
    const bendRatio = bendCents ? Math.pow(2, bendCents / 1200) : 1;

    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.Q.setValueAtTime(2.2, start);
    bodyFilter.frequency.setValueAtTime(Math.min(freq * 11, 7600), start);
    bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.2, 540), start + durationSec);

    const woodPeak = ctx.createBiquadFilter();
    woodPeak.type = 'peaking';
    woodPeak.frequency.setValueAtTime(1450, start);
    woodPeak.Q.setValueAtTime(1.8, start);
    woodPeak.gain.setValueAtTime(4.5, start);

    const masterGain = ctx.createGain();
    const peak = Math.max(0.06, Math.min(0.95, velocity * 0.32));
    masterGain.gain.setValueAtTime(0.0001, start);
    masterGain.gain.linearRampToValueAtTime(peak, start + 0.005);
    masterGain.gain.exponentialRampToValueAtTime(peak * 0.42, start + 0.16);
    masterGain.gain.exponentialRampToValueAtTime(0.0008, start + durationSec + 0.35);

    bodyFilter.connect(woodPeak);
    woodPeak.connect(masterGain);
    const { dry, wet } = this.getOutputTargets(ctx);
    masterGain.connect(dry);
    if (wet) masterGain.connect(wet);

    const created: AudioNode[] = [bodyFilter, woodPeak, masterGain];
    const partials: Array<{ mult: number; amp: number; type: OscillatorType }> = [
      { mult: 1.0, amp: 1.0, type: 'triangle' },
      { mult: 2.001, amp: 0.54, type: 'sine' },
      { mult: 3.004, amp: 0.28, type: 'sine' },
      { mult: 4.01, amp: 0.14, type: 'triangle' },
      { mult: 6.02, amp: 0.06, type: 'sine' },
    ];

    const stopAt = start + durationSec + 0.38;
    let firstOsc: OscillatorNode | null = null;
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      const baseF = freq * p.mult;
      osc.frequency.setValueAtTime(baseF, start);
      if (bendCents !== 0) {
        osc.frequency.setValueAtTime(baseF, start + 0.07);
        osc.frequency.linearRampToValueAtTime(baseF * bendRatio, start + 0.22);
        osc.frequency.linearRampToValueAtTime(baseF, start + 0.44);
      }
      g.gain.setValueAtTime(p.amp, start);
      osc.connect(g);
      g.connect(bodyFilter);
      osc.start(start);
      osc.stop(stopAt);
      created.push(osc, g);
      if (!firstOsc) firstOsc = osc;
    }

    this.activeNodes.push(...created);
    if (firstOsc) {
      firstOsc.onended = () => {
        created.forEach((n) => {
          try {
            n.disconnect();
          } catch {
            // noop
          }
        });
        this.activeNodes = this.activeNodes.filter((n) => !created.includes(n));
      };
    }
  }

  /**
   * Plays a silvery orchestral Concert Flute note with soft breath-chiff onset,
   * pure harmonic flute body, and subtle breath vibrato.
   */
  public playFluteNote(
    midi: number,
    durationSec = 0.85,
    delaySec = 0,
    velocity = 0.76,
  ): void {
    const ctx = this.ensureContext();
    const start = ctx.currentTime + delaySec;
    const freq = midiToFreq(midi);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, start);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, start);

    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(freq * 3, start);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(1.0, start);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.24, start);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.055, start);

    // Subtle breath vibrato
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.4, start);
    lfoGain.gain.setValueAtTime(0.01, start);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.0065, start + Math.min(0.32, durationSec * 0.6));
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    // Gentle airy embouchure chiff using short filtered noise burst
    const noiseLen = Math.max(1, Math.floor(ctx.sampleRate * 0.09));
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i += 1) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / noiseLen, 1.8);
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(Math.min(freq * 2.5, 4200), start);
    noiseFilter.Q.setValueAtTime(2.6, start);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.075 * velocity, start);

    const masterGain = ctx.createGain();
    const peak = Math.max(0.05, Math.min(0.95, velocity * 0.25));
    const attack = Math.min(0.06, durationSec * 0.22);
    const holdUntil = start + Math.max(attack + 0.04, durationSec);
    masterGain.gain.setValueAtTime(0.0001, start);
    masterGain.gain.linearRampToValueAtTime(peak, start + attack);
    masterGain.gain.setValueAtTime(peak * 0.9, holdUntil);
    masterGain.gain.exponentialRampToValueAtTime(0.0008, holdUntil + 0.16);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(masterGain);
    g2.connect(masterGain);
    g3.connect(masterGain);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);

    const { dry, wet } = this.getOutputTargets(ctx);
    masterGain.connect(dry);
    if (wet) masterGain.connect(wet);

    const stopAt = holdUntil + 0.2;
    osc1.start(start);
    osc2.start(start);
    osc3.start(start);
    lfo.start(start);
    noiseSrc.start(start);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
    lfo.stop(stopAt);

    const created: AudioNode[] = [
      osc1, osc2, osc3, g1, g2, g3, lfo, lfoGain, noiseSrc, noiseFilter, noiseGain, masterGain,
    ];
    this.activeNodes.push(...created);
    osc1.onended = () => {
      created.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // noop
        }
      });
      this.activeNodes = this.activeNodes.filter((n) => !created.includes(n));
    };
  }

  /**
   * Unified playback dispatcher for all 6 Major Discovery tracks
   * (Real C5 Piano / Classical Guitar / Solo Violin + Vocal / Guzheng / Concert Flute).
   */
  public playMajorTrackNote(
    trackId: 'piano' | 'violin' | 'guitar' | 'vocal' | 'guzheng' | 'flute',
    midi: number,
    durationSec = 0.9,
    delaySec = 0,
    velocity = 0.78,
    options?: { violinArticulation?: ViolinArticulation; bendCents?: number },
  ): void {
    switch (trackId) {
      case 'piano':
        this.playNote(midi, durationSec, delaySec, velocity, 'piano');
        break;
      case 'violin':
        this.playViolinNote(midi, durationSec, delaySec, velocity, options?.violinArticulation ?? 'legato');
        break;
      case 'guitar':
        this.playGuitarNote(midi, Math.max(0.85, durationSec * 1.25), delaySec, velocity);
        break;
      case 'vocal':
        this.playVocalNote(midi, durationSec, delaySec, velocity);
        break;
      case 'guzheng':
        this.playGuzhengNote(midi, Math.max(1.1, durationSec * 1.45), delaySec, velocity, options?.bendCents ?? 0);
        break;
      case 'flute':
        this.playFluteNote(midi, durationSec, delaySec, velocity);
        break;
    }
  }

  /**
   * Plays an expressive signature phrase for any Major Discovery track and notifies step progress.
   */
  public playMajorTrackPhrase(
    trackId: 'piano' | 'violin' | 'guitar' | 'vocal' | 'guzheng' | 'flute',
    notes: Array<{ midi: number; beats: number; chordMidis?: number[]; bendCents?: number }>,
    bpm = 96,
    onStep?: (idx: number) => void,
    onDone?: () => void,
  ): number[] {
    const beatSec = 60 / bpm;
    const timers: number[] = [];
    let offsetSec = 0;

    notes.forEach((n, idx) => {
      const dur = Math.max(0.22, n.beats * beatSec * 0.96);
      this.playMajorTrackNote(trackId, n.midi, dur, offsetSec, 0.8, {
        bendCents: n.bendCents,
      });
      if (n.chordMidis && n.chordMidis.length > 0 && trackId === 'piano') {
        n.chordMidis.forEach((cm) => {
          this.playNote(cm, Math.max(0.55, dur * 1.4), offsetSec, 0.46, 'piano');
        });
      }
      if (onStep) {
        const t = window.setTimeout(() => onStep(idx), offsetSec * 1000);
        timers.push(t);
      }
      offsetSec += n.beats * beatSec;
    });

    if (onDone) {
      const t = window.setTimeout(() => onDone(), offsetSec * 1000 + 180);
      timers.push(t);
    }
    return timers;
  }

  public playChord(
    midiNotes: number[],
    durationSec = 1.25,
    delaySec = 0,
    arpeggiateSec = 0,
    velocity = 0.68,
  ): void {
    const scaleVel = velocity / Math.sqrt(Math.max(1, midiNotes.length * 0.55));
    midiNotes.forEach((m, idx) => {
      this.playNote(m, durationSec, delaySec + idx * arpeggiateSec, scaleVel);
    });
  }

  public playMelody(
    notes: Array<{ midi: number; beats: number }>,
    bpm = 84,
    onNoteIndex?: (index: number) => void,
    onDone?: () => void,
    includeStandardA = false,
  ): number[] {
    const beatSec = 60 / bpm;
    const timers: number[] = [];
    let offsetSec = 0;

    if (includeStandardA) {
      this.playNote(69, 0.85, 0, 0.76);
      offsetSec += 1.05;
    }

    notes.forEach((n, idx) => {
      const dur = Math.max(0.18, n.beats * beatSec * 0.94);
      this.playNote(n.midi, dur, offsetSec, 0.76);
      if (onNoteIndex) {
        const t = window.setTimeout(() => onNoteIndex(idx), offsetSec * 1000);
        timers.push(t);
      }
      offsetSec += n.beats * beatSec;
    });

    if (onDone) {
      const t = window.setTimeout(() => onDone(), offsetSec * 1000 + 80);
      timers.push(t);
    }
    return timers;
  }

  public playMetronomeCountIn(beats: number, bpm: number): number {
    const beatSec = 60 / bpm;
    for (let i = 0; i < beats; i++) {
      this.playNote(i === 0 ? 76 : 64, 0.08, i * beatSec, i === 0 ? 0.95 : 0.65, 'woodblock');
    }
    return beats * beatSec;
  }

  /**
   * Exposes the shared AudioContext and Recital Hall master buses so the polyphonic
   * stem mixer can insert per-layer GainNode -> AnalyserNode chains upstream of the
   * studio dry/wet convolution reverb and dynamics compressor.
   */
  public getMasterOutputNodes(): {
    ctx: AudioContext;
    dry: AudioNode;
    wet: AudioNode | null;
  } {
    const ctx = this.ensureContext();
    return {
      ctx,
      dry: this.dryBus ?? ctx.destination,
      wet: this.reverbSend,
    };
  }

  public isReverbEnabled(): boolean {
    return this.reverbEnabled;
  }

  /**
   * Sample-accurate scheduled instrument playback routed directly into a caller-owned
   * stem bus GainNode (never touching one-shot activeNodes). Returns scheduled audio
   * source nodes so the stem mixer can cancel lookahead notes instantaneously on stop.
   */
  public scheduleVoiceToNode(
    instrument: 'piano' | 'violin' | 'guitar' | 'guzheng' | 'flute' | 'vocal' | 'percussion',
    midi: number,
    startCtxTime: number,
    durationSec: number,
    velocity: number,
    destination: AudioNode,
    options?: { violinArticulation?: ViolinArticulation; bendCents?: number; accent?: boolean },
  ): AudioScheduledSourceNode[] {
    const ctx = this.ensureContext();
    const start = Math.max(ctx.currentTime + 0.004, startCtxTime);
    const dur = Math.max(0.08, durationSec);

    if (instrument === 'percussion') {
      const isLowDrum = Boolean(options?.accent) || midi <= 55;
      const isShimmer = midi >= 78;
      if (isShimmer) {
        if (!this.shimmerNoiseBuf || this.shimmerNoiseBuf.sampleRate !== ctx.sampleRate) {
          const len = Math.max(1, Math.floor(ctx.sampleRate * 0.065));
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i += 1) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
          }
          this.shimmerNoiseBuf = buf;
        }
        const src = ctx.createBufferSource();
        src.buffer = this.shimmerNoiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(3400, start);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.16 * velocity, start);
        src.connect(hp);
        hp.connect(g);
        g.connect(destination);
        src.start(start);
        src.onended = () => {
          try {
            src.disconnect();
            hp.disconnect();
            g.disconnect();
          } catch {
            // noop
          }
        };
        return [src];
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isLowDrum ? 'sine' : 'triangle';
      const f0 = isLowDrum ? 148 : midi > 68 ? 1120 : 820;
      const f1 = isLowDrum ? 58 : midi > 68 ? 720 : 510;
      const tail = isLowDrum ? 0.19 : 0.075;
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + (isLowDrum ? 0.11 : 0.04));
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime((isLowDrum ? 0.56 : 0.34) * velocity, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tail);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(start);
      osc.stop(start + tail + 0.02);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // noop
        }
      };
      return [osc];
    }

    // 1) Real studio multi-samples for Piano, Classical Nylon Guitar, and Solo Violin
    const sampleId: SampleInstrumentId | null =
      instrument === 'piano'
        ? 'piano'
        : instrument === 'guitar'
          ? 'guitar-nylon'
          : instrument === 'violin'
            ? 'violin'
            : null;

    if (sampleId && this.sampleBuffers[sampleId].length > 0) {
      const match = findNearestSampleAnchor(midi, this.sampleBuffers[sampleId]);
      if (match && Math.abs(match.semitoneShift) <= 9) {
        const src = ctx.createBufferSource();
        src.buffer = match.anchor.buffer;
        src.playbackRate.setValueAtTime(match.playbackRate, start);

        const art = options?.violinArticulation ?? 'legato';
        const baseGain = sampleId === 'piano' ? 0.88 : sampleId === 'violin' ? 0.68 : 0.84;
        const peak = Math.max(0.04, Math.min(1.05, velocity * baseGain));
        const attack =
          sampleId === 'violin'
            ? art === 'spiccato' || art === 'staccato'
              ? 0.012
              : art === 'legato'
                ? 0.032
                : 0.02
            : 0.004;
        const release =
          sampleId === 'piano'
            ? 0.24
            : sampleId === 'violin'
              ? art === 'spiccato' || art === 'staccato'
                ? 0.085
                : 0.18
              : 0.36;
        const effDur =
          sampleId === 'violin' && (art === 'staccato' || art === 'spiccato')
            ? Math.max(0.08, dur * 0.6)
            : Math.max(0.1, dur);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(peak, start + attack);
        const holdUntil = start + effDur;
        g.gain.linearRampToValueAtTime(peak * 0.92, holdUntil);
        g.gain.exponentialRampToValueAtTime(0.0008, holdUntil + release);

        src.connect(g);
        g.connect(destination);

        const stopAt = Math.min(
          start + match.anchor.buffer.duration / match.playbackRate,
          holdUntil + release + 0.04,
        );
        src.start(start);
        src.stop(stopAt);
        src.onended = () => {
          try {
            src.disconnect();
            g.disconnect();
          } catch {
            // noop
          }
        };
        return [src];
      }
    }

    // 2) Expressive harmonic / formant synthesis for Guzheng, Flute, Vocal & sample fallback
    const freq = midiToFreq(midi);
    const createdNodes: AudioNode[] = [];
    const scheduled: AudioScheduledSourceNode[] = [];
    const cleanup = () => {
      createdNodes.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // noop
        }
      });
    };

    if (instrument === 'guzheng') {
      const bendCents = options?.bendCents ?? 0;
      const bendRatio = bendCents ? Math.pow(2, bendCents / 1200) : 1;
      const body = ctx.createBiquadFilter();
      body.type = 'lowpass';
      body.Q.setValueAtTime(2.0, start);
      body.frequency.setValueAtTime(Math.min(freq * 10, 7200), start);
      body.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.1, 520), start + dur + 0.25);

      const peak = ctx.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.setValueAtTime(1450, start);
      peak.Q.setValueAtTime(1.8, start);
      peak.gain.setValueAtTime(4.0, start);

      const env = ctx.createGain();
      const amp = Math.max(0.04, Math.min(0.9, velocity * 0.3));
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(amp, start + 0.005);
      env.gain.exponentialRampToValueAtTime(amp * 0.42, start + Math.min(0.16, dur * 0.4));
      env.gain.exponentialRampToValueAtTime(0.0008, start + dur + 0.32);

      body.connect(peak);
      peak.connect(env);
      env.connect(destination);
      createdNodes.push(body, peak, env);

      const partials: Array<{ mult: number; amp: number; type: OscillatorType }> = [
        { mult: 1.0, amp: 1.0, type: 'triangle' },
        { mult: 2.001, amp: 0.5, type: 'sine' },
        { mult: 3.004, amp: 0.24, type: 'sine' },
        { mult: 4.01, amp: 0.12, type: 'triangle' },
      ];
      const stopAt = start + dur + 0.36;
      partials.forEach((p, idx) => {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = p.type;
        const baseF = freq * p.mult;
        osc.frequency.setValueAtTime(baseF, start);
        if (bendCents !== 0) {
          osc.frequency.setValueAtTime(baseF, start + 0.06);
          osc.frequency.linearRampToValueAtTime(baseF * bendRatio, start + 0.2);
          osc.frequency.linearRampToValueAtTime(baseF, start + 0.38);
        }
        pg.gain.setValueAtTime(p.amp, start);
        osc.connect(pg);
        pg.connect(body);
        osc.start(start);
        osc.stop(stopAt);
        if (idx === 0) osc.onended = cleanup;
        createdNodes.push(osc, pg);
        scheduled.push(osc);
      });
      return scheduled;
    }

    if (instrument === 'flute') {
      const env = ctx.createGain();
      const amp = Math.max(0.04, Math.min(0.9, velocity * 0.24));
      const attack = Math.min(0.055, dur * 0.22);
      const holdUntil = start + Math.max(attack + 0.03, dur);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(amp, start + attack);
      env.gain.setValueAtTime(amp * 0.88, holdUntil);
      env.gain.exponentialRampToValueAtTime(0.0008, holdUntil + 0.14);
      env.connect(destination);
      createdNodes.push(env);

      const stopAt = holdUntil + 0.18;
      [
        { mult: 1, gain: 1.0, type: 'sine' as OscillatorType },
        { mult: 2, gain: 0.22, type: 'sine' as OscillatorType },
        { mult: 3, gain: 0.05, type: 'triangle' as OscillatorType },
      ].forEach((p, idx) => {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(freq * p.mult, start);
        pg.gain.setValueAtTime(p.gain, start);
        osc.connect(pg);
        pg.connect(env);
        osc.start(start);
        osc.stop(stopAt);
        if (idx === 0) osc.onended = cleanup;
        createdNodes.push(osc, pg);
        scheduled.push(osc);
      });
      return scheduled;
    }

    if (instrument === 'vocal') {
      const saw = ctx.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.setValueAtTime(freq, start);
      const fund = ctx.createOscillator();
      fund.type = 'sine';
      fund.frequency.setValueAtTime(freq, start);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(640, start);
      f1.Q.setValueAtTime(4.2, start);
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(1180, start);
      f2.Q.setValueAtTime(5.6, start);

      const fg1 = ctx.createGain();
      fg1.gain.setValueAtTime(0.7, start);
      const fg2 = ctx.createGain();
      fg2.gain.setValueAtTime(0.38, start);
      const fundG = ctx.createGain();
      fundG.gain.setValueAtTime(0.3, start);

      const env = ctx.createGain();
      const amp = Math.max(0.05, Math.min(0.9, velocity * 0.3));
      const attack = Math.min(0.075, dur * 0.25);
      const holdUntil = start + Math.max(attack + 0.03, dur);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(amp, start + attack);
      env.gain.setValueAtTime(amp * 0.9, holdUntil);
      env.gain.exponentialRampToValueAtTime(0.0008, holdUntil + 0.18);

      saw.connect(f1);
      saw.connect(f2);
      f1.connect(fg1);
      f2.connect(fg2);
      fg1.connect(env);
      fg2.connect(env);
      fund.connect(fundG);
      fundG.connect(env);
      env.connect(destination);

      const stopAt = holdUntil + 0.22;
      saw.start(start);
      fund.start(start);
      saw.stop(stopAt);
      fund.stop(stopAt);
      saw.onended = cleanup;
      createdNodes.push(saw, fund, f1, f2, fg1, fg2, fundG, env);
      return [saw, fund];
    }

    // Harmonic piano/string fallback when multi-samples are not yet decoded
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 6, 5400), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 2, 620), start + dur);

    const env = ctx.createGain();
    const amp = Math.max(0.04, Math.min(0.9, velocity * 0.24));
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp, start + 0.01);
    env.gain.exponentialRampToValueAtTime(amp * 0.45, start + Math.min(0.2, dur * 0.45));
    env.gain.exponentialRampToValueAtTime(0.0008, start + dur + 0.14);

    filter.connect(env);
    env.connect(destination);
    createdNodes.push(filter, env);

    const stopAt = start + dur + 0.16;
    [
      { mult: 1, gain: 1.0, type: 'triangle' as OscillatorType },
      { mult: 2, gain: 0.34, type: 'sine' as OscillatorType },
      { mult: 3, gain: 0.14, type: 'sine' as OscillatorType },
    ].forEach((p, idx) => {
      const osc = ctx.createOscillator();
      const pg = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.mult, start);
      pg.gain.setValueAtTime(p.gain, start);
      osc.connect(pg);
      pg.connect(filter);
      osc.start(start);
      osc.stop(stopAt);
      if (idx === 0) osc.onended = cleanup;
      createdNodes.push(osc, pg);
      scheduled.push(osc);
    });
    return scheduled;
  }
}

export const pianoSynth = new ConservatoryAcousticEngine();
