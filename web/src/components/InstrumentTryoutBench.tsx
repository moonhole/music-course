import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Mic,
  MicOff,
  Music2,
  Sparkles,
  Volume2,
  Wand2,
  Wind,
} from 'lucide-react';
import { pianoSynth, type ViolinArticulation } from '../engine/audioSynth';
import { getMajorTrackById, type MajorTrackId } from '../engine/instrumentDiscoveryEngine';
import { centsBetweenFreqAndMidi, midiToFixedSolfege, midiToNoteName } from '../engine/musicTheory';
import { detectPitchYIN } from '../engine/pitchDetector';
import { MiniKeyboard } from './MiniKeyboard';

interface InstrumentTryoutBenchProps {
  trackId: MajorTrackId;
  playCount: number;
  vocalTested: boolean;
  onPlayInteraction: (trackId: MajorTrackId, countDelta?: number) => void;
  onVocalTested: (comfortNote: string) => void;
}

const PIANO_CHORDS: Array<{ label: string; sub: string; midis: number[] }> = [
  { label: 'C 大三和弦', sub: '明亮温暖（主和弦）', midis: [48, 52, 55, 60] },
  { label: 'F 大三和弦', sub: '开阔柔和（下属和弦）', midis: [53, 57, 60, 65] },
  { label: 'G 大三和弦', sub: '明亮推进（属和弦）', midis: [55, 59, 62, 67] },
];

const VIOLIN_STRINGS: Array<{
  name: string;
  openMidi: number;
  positions: Array<{ finger: string; midi: number; solfege: string }>;
}> = [
  {
    name: 'E 弦（最亮）',
    openMidi: 76,
    positions: [
      { finger: '空弦', midi: 76, solfege: 'mi' },
      { finger: '1 指', midi: 78, solfege: '#fa' },
      { finger: '2 指', midi: 79, solfege: 'sol' },
      { finger: '3 指', midi: 81, solfege: 'la' },
    ],
  },
  {
    name: 'A 弦（歌唱）',
    openMidi: 69,
    positions: [
      { finger: '空弦', midi: 69, solfege: 'la' },
      { finger: '1 指', midi: 71, solfege: 'si' },
      { finger: '2 指', midi: 73, solfege: '#do' },
      { finger: '3 指', midi: 74, solfege: 're' },
    ],
  },
  {
    name: 'D 弦（温润）',
    openMidi: 62,
    positions: [
      { finger: '空弦', midi: 62, solfege: 're' },
      { finger: '1 指', midi: 64, solfege: 'mi' },
      { finger: '2 指', midi: 66, solfege: '#fa' },
      { finger: '3 指', midi: 67, solfege: 'sol' },
    ],
  },
  {
    name: 'G 弦（浑厚）',
    openMidi: 55,
    positions: [
      { finger: '空弦', midi: 55, solfege: 'sol' },
      { finger: '1 指', midi: 57, solfege: 'la' },
      { finger: '2 指', midi: 59, solfege: 'si' },
      { finger: '3 指', midi: 60, solfege: 'do' },
    ],
  },
];

const GUITAR_STRINGS: Array<{ num: number; label: string; midi: number; gauge: number }> = [
  { num: 6, label: '6弦 E（低音）', midi: 40, gauge: 3.2 },
  { num: 5, label: '5弦 A', midi: 45, gauge: 2.7 },
  { num: 4, label: '4弦 D', midi: 50, gauge: 2.3 },
  { num: 3, label: '3弦 G', midi: 55, gauge: 1.9 },
  { num: 2, label: '2弦 B', midi: 59, gauge: 1.55 },
  { num: 1, label: '1弦 e（高音）', midi: 64, gauge: 1.25 },
];

const GUZHENG_STRINGS: Array<{
  num: number;
  midi: number;
  pentatonicName: string;
  noteLabel: string;
  bridgeX: number;
}> = [
  { num: 1, midi: 62, pentatonicName: '宫', noteLabel: 'D4', bridgeX: 310 },
  { num: 2, midi: 64, pentatonicName: '商', noteLabel: 'E4', bridgeX: 286 },
  { num: 3, midi: 66, pentatonicName: '角', noteLabel: 'F#4', bridgeX: 262 },
  { num: 4, midi: 69, pentatonicName: '徵', noteLabel: 'A4', bridgeX: 238 },
  { num: 5, midi: 71, pentatonicName: '羽', noteLabel: 'B4', bridgeX: 214 },
  { num: 6, midi: 74, pentatonicName: '高宫', noteLabel: 'D5', bridgeX: 190 },
  { num: 7, midi: 76, pentatonicName: '高商', noteLabel: 'E5', bridgeX: 168 },
];

const FLUTE_KEYS: Array<{ midi: number; label: string; solfege: string }> = [
  { midi: 72, label: 'C5', solfege: 'do' },
  { midi: 74, label: 'D5', solfege: 're' },
  { midi: 76, label: 'E5', solfege: 'mi' },
  { midi: 77, label: 'F5', solfege: 'fa' },
  { midi: 79, label: 'G5', solfege: 'sol' },
  { midi: 81, label: 'A5', solfege: 'la' },
  { midi: 84, label: 'C6', solfege: '高do' },
];

const VOCAL_TARGETS: Array<{ midi: number; solfege: string; label: string }> = [
  { midi: 60, solfege: 'do', label: 'C4' },
  { midi: 62, solfege: 're', label: 'D4' },
  { midi: 64, solfege: 'mi', label: 'E4' },
  { midi: 67, solfege: 'sol', label: 'G4' },
  { midi: 69, solfege: 'la', label: 'A4' },
];

/**
 * Tactile Hands-On Mini Playbench for all 6 Conservatory Discovery Tracks
 * (Piano, Violin, Classical Guitar, Vocal + YIN Mic, Chinese Guzheng, Concert Flute).
 */
export const InstrumentTryoutBench: React.FC<InstrumentTryoutBenchProps> = ({
  trackId,
  playCount,
  vocalTested,
  onPlayInteraction,
  onVocalTested,
}) => {
  const track = getMajorTrackById(trackId);

  // Violin state
  const [violinBow, setViolinBow] = useState<ViolinArticulation>('legato');
  const [activeViolinKey, setActiveViolinKey] = useState<string | null>(null);

  // Guitar state
  const [activeGuitarString, setActiveGuitarString] = useState<number | null>(null);

  // Guzheng state
  const [guzhengBendOn, setGuzhengBendOn] = useState<boolean>(false);
  const [activeGuzhengString, setActiveGuzhengString] = useState<number | null>(null);

  // Flute state
  const [activeFluteMidi, setActiveFluteMidi] = useState<number | null>(null);

  // Vocal mic & simulation state
  const [vocalTargetMidi, setVocalTargetMidi] = useState<number>(67);
  const [micActive, setMicActive] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [detectedPitch, setDetectedPitch] = useState<{
    freq: number;
    noteName: string;
    centsDiff: number;
  } | null>(null);
  const [simulatingVocal, setSimulatingVocal] = useState<boolean>(false);
  const [stableHitCount, setStableHitCount] = useState<number>(0);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const stopMic = () => {
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    setMicActive(false);
  };

  useEffect(() => {
    return () => {
      stopMic();
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (trackId !== 'vocal' && micActive) {
      stopMic();
    }
    setMicError(null);
  }, [trackId, micActive]);

  const startMicHumming = async () => {
    setMicError(null);
    if (micActive) {
      stopMic();
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicError('当前浏览器暂不支持麦克风采样，请点击右侧「无麦仿真试唱」体验！');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      micStreamRef.current = stream;
      micCtxRef.current = ctx;
      setMicActive(true);
      setStableHitCount(0);

      const buf = new Float32Array(analyser.fftSize);
      let hits = 0;

      const loop = () => {
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchYIN(buf, ctx.sampleRate, {
          minFreq: 130,
          maxFreq: 980,
          threshold: 0.16,
          rmsMin: 0.015,
        });
        if (res && res.confidence > 0.72) {
          const roundedMidi = Math.round(res.midi);
          const noteName = `${midiToNoteName(roundedMidi)} (${midiToFixedSolfege(roundedMidi)})`;
          const centsDiff = Math.round(centsBetweenFreqAndMidi(res.frequency, vocalTargetMidi));
          setDetectedPitch({
            freq: Math.round(res.frequency),
            noteName,
            centsDiff,
          });
          if (Math.abs(centsDiff) <= 55 || (roundedMidi >= 55 && roundedMidi <= 76)) {
            hits += 1;
            setStableHitCount(Math.min(12, hits));
            if (hits === 10) {
              onVocalTested(noteName);
              onPlayInteraction('vocal', 3);
            }
          }
        }
        micRafRef.current = requestAnimationFrame(loop);
      };
      micRafRef.current = requestAnimationFrame(loop);
    } catch {
      setMicError('未获取到麦克风权限，你可以先点击「一键仿真试音」体验声乐反馈。');
    }
  };

  const runSimulatedVocalTest = () => {
    stopMic();
    clearTimers();
    setMicError(null);
    setSimulatingVocal(true);
    setStableHitCount(0);
    pianoSynth.stopAll();
    pianoSynth.playVocalNote(vocalTargetMidi, 1.5, 0, 0.82);

    const targetLabel = `${midiToNoteName(vocalTargetMidi)} (${midiToFixedSolfege(vocalTargetMidi)})`;
    const baseFreq = Math.round(440 * Math.pow(2, (vocalTargetMidi - 69) / 12));
    const offsets = [24, 14, 7, 3, -2, 1];
    offsets.forEach((cents, idx) => {
      const t = window.setTimeout(() => {
        setDetectedPitch({
          freq: Math.round(baseFreq * Math.pow(2, cents / 1200)),
          noteName: targetLabel,
          centsDiff: cents,
        });
        setStableHitCount((idx + 1) * 2);
        if (idx === offsets.length - 1) {
          setSimulatingVocal(false);
          onVocalTested(targetLabel);
          onPlayInteraction('vocal', 3);
        }
      }, idx * 230);
      timersRef.current.push(t);
    });
  };

  const playTrackSignature = () => {
    clearTimers();
    pianoSynth.stopAll();
    onPlayInteraction(trackId, 2);
    timersRef.current = pianoSynth.playMajorTrackPhrase(
      trackId,
      track.signaturePhrase,
      track.bpm,
    );
  };

  return (
    <div className="rounded-xl border border-[#d4a853]/35 bg-[#18120e] p-5 shadow-[0_14px_34px_rgba(4,2,1,0.5)] space-y-4">
      {/* Bench Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d4a853]/20 pb-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: track.accentHex }}
            />
            <h3 className="font-display text-lg font-bold text-[#f6efe2]">
              {track.name} · 亲手声学体验台
            </h3>
            <span className="rounded-sm border border-[#d4a853]/30 bg-[#231a13] px-2 py-0.5 text-[11px] text-[#e4c686]">
              {track.familyLabel}
            </span>
          </div>
          <p className="text-xs text-[#cbbda9]">{track.tryOutPrompt}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-sm border border-[#d4a853]/25 bg-[#120e0b] px-2.5 py-1 font-mono-num text-[11px] text-[#c2b5a3]">
            已试玩 <strong className="text-[#e4c686]">{playCount}</strong> 次
          </span>
          <button
            type="button"
            onClick={playTrackSignature}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/50 bg-[#241b13] px-3 py-1.5 text-xs font-semibold text-[#f2d699] transition hover:bg-[#d4a853] hover:text-[#17110c]"
          >
            <Volume2 className="h-3.5 w-3.5" /> 听一段经典示范
          </button>
        </div>
      </div>

      {/* ===================== 1. PIANO TRYOUT ===================== */}
      {trackId === 'piano' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#e4c686]">左手和弦伴奏：</span>
            {PIANO_CHORDS.map((ch) => (
              <button
                key={ch.label}
                type="button"
                onClick={() => {
                  pianoSynth.playChord(ch.midis, 1.5, 0, 0.055, 0.72);
                  onPlayInteraction('piano', 1);
                }}
                className="cursor-pointer rounded-md border border-[#d4a853]/35 bg-[#221912] px-3 py-1.5 text-left transition hover:border-[#d4a853] hover:bg-[#2f2318]"
              >
                <div className="text-xs font-bold text-[#f6efe2]">{ch.label}</div>
                <div className="text-[10px] text-[#a99b88]">{ch.sub}</div>
              </button>
            ))}
          </div>
          <MiniKeyboard
            startMidi={60}
            endMidi={72}
            accentMidis={[60, 64, 67, 72]}
            onKeyPlay={() => onPlayInteraction('piano', 1)}
          />
        </div>
      )}

      {/* ===================== 2. VIOLIN TRYOUT ===================== */}
      {trackId === 'violin' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#c2b5a3]">切换运弓手感：</span>
              {(
                [
                  { id: 'legato', label: '如歌连弓 (Legato)' },
                  { id: 'detache', label: '分弓 (Detaché)' },
                  { id: 'spiccato', label: '精灵跳弓 (Spiccato)' },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setViolinBow(b.id)}
                  className={`cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-semibold transition ${
                    violinBow === b.id
                      ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#fff6e5]'
                      : 'border-[#d4a853]/20 bg-[#140f0b] text-[#b5a795] hover:border-[#d4a853]/50'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-[#a99b88]">点击不同弦与指位，体验真实独奏小提琴采样</span>
          </div>

          <div className="rounded-xl border border-[#d4a853]/25 bg-gradient-to-r from-[#241610] via-[#1b120e] to-[#2c1910] p-4 space-y-2.5">
            {VIOLIN_STRINGS.map((str) => (
              <div key={str.name} className="grid grid-cols-[96px_1fr] items-center gap-3">
                <div className="text-xs font-bold text-[#e4c686]">{str.name}</div>
                <div className="relative grid grid-cols-4 gap-2">
                  {/* Visual glowing string line behind pads */}
                  <div className="pointer-events-none absolute top-1/2 right-0 left-0 h-[2px] -translate-y-1/2 bg-gradient-to-r from-[#d4a853]/60 via-[#f5e3be]/80 to-[#d4a853]/40" />
                  {str.positions.map((pos) => {
                    const key = `${str.name}-${pos.midi}`;
                    const active = activeViolinKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setActiveViolinKey(key);
                          pianoSynth.playViolinNote(pos.midi, violinBow === 'spiccato' ? 0.36 : 1.05, 0, 0.82, violinBow);
                          onPlayInteraction('violin', 1);
                          window.setTimeout(
                            () => setActiveViolinKey((cur) => (cur === key ? null : cur)),
                            420,
                          );
                        }}
                        className={`relative z-10 cursor-pointer rounded-md border px-2.5 py-2 text-center transition ${
                          active
                            ? 'scale-[1.03] border-[#f2d699] bg-[#d4a853] text-[#17110c] shadow-lg'
                            : 'border-[#d4a853]/30 bg-[#150f0c]/92 text-[#f4ede1] hover:border-[#d4a853] hover:bg-[#291d16]'
                        }`}
                      >
                        <div className="text-[10px] opacity-80">{pos.finger}</div>
                        <div className="font-display text-sm font-bold">{pos.solfege}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================== 3. GUITAR TRYOUT ===================== */}
      {trackId === 'guitar' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                clearTimers();
                const arp = [40, 47, 52, 55, 59, 64, 59, 55];
                arp.forEach((m, i) => {
                  pianoSynth.playGuitarNote(m, 1.3, i * 0.16, 0.78);
                  const t = window.setTimeout(() => setActiveGuitarString(6 - (i % 6)), i * 160);
                  timersRef.current.push(t);
                });
                timersRef.current.push(window.setTimeout(() => setActiveGuitarString(null), 1500));
                onPlayInteraction('guitar', 2);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#d4a853] px-3 py-1.5 text-xs font-bold text-[#17110c] hover:bg-[#e6c072]"
            >
              <Sparkles className="h-3.5 w-3.5" /> 弹奏经典分解琶音
            </button>
            <button
              type="button"
              onClick={() => {
                clearTimers();
                const strum = [40, 45, 50, 55, 59, 64];
                strum.forEach((m, i) => {
                  pianoSynth.playGuitarNote(m, 1.6, i * 0.045, 0.72);
                });
                setActiveGuitarString(1);
                timersRef.current.push(window.setTimeout(() => setActiveGuitarString(null), 500));
                onPlayInteraction('guitar', 2);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#231a13] px-3 py-1.5 text-xs font-semibold text-[#f2d699] hover:border-[#d4a853]"
            >
              <Music2 className="h-3.5 w-3.5" /> 温暖尼龙扫弦
            </button>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-[#d4a853]/30 bg-gradient-to-br from-[#342114] via-[#24160e] to-[#170f0a] p-4">
            {/* Decorative inlaid classical guitar soundhole */}
            <div className="pointer-events-none absolute top-1/2 right-10 h-36 w-36 -translate-y-1/2 rounded-full border-4 border-[#d4a853]/35 bg-[#0e0906] shadow-[inset_0_0_24px_rgba(0,0,0,0.95)]" />
            <div className="relative z-10 space-y-2">
              {GUITAR_STRINGS.map((s) => {
                const active = activeGuitarString === s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => {
                      setActiveGuitarString(s.num);
                      pianoSynth.playGuitarNote(s.midi, 1.5, 0, 0.82);
                      onPlayInteraction('guitar', 1);
                      window.setTimeout(
                        () => setActiveGuitarString((cur) => (cur === s.num ? null : cur)),
                        380,
                      );
                    }}
                    className="group flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-left transition hover:bg-[#d4a853]/12"
                  >
                    <span className="w-28 shrink-0 text-xs font-semibold text-[#e6d5bc]">
                      {s.label}
                    </span>
                    <div className="relative flex flex-1 items-center py-1.5">
                      <span
                        className={`block w-full rounded-full transition-all ${
                          active
                            ? 'bg-[#ffe49e] shadow-[0_0_12px_rgba(242,214,153,0.95)]'
                            : 'bg-gradient-to-r from-[#b99663] via-[#ebd7b7] to-[#b99663] group-hover:bg-[#f2d699]'
                        }`}
                        style={{ height: `${s.gauge}px` }}
                      />
                    </div>
                    <span className="w-12 shrink-0 text-right text-[11px] text-[#d4a853]">轻拨</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================== 4. VOCAL TRYOUT ===================== */}
      {trackId === 'vocal' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#e4c686]">
              第一步：点亮一个你想跟着哼唱的温暖参考音
            </div>
            <div className="flex flex-wrap gap-2">
              {VOCAL_TARGETS.map((vt) => {
                const selected = vocalTargetMidi === vt.midi;
                return (
                  <button
                    key={vt.midi}
                    type="button"
                    onClick={() => {
                      setVocalTargetMidi(vt.midi);
                      pianoSynth.stopAll();
                      pianoSynth.playVocalNote(vt.midi, 1.15, 0, 0.84);
                      onPlayInteraction('vocal', 1);
                    }}
                    className={`cursor-pointer rounded-lg border px-4 py-2 text-center transition ${
                      selected
                        ? 'border-[#d96b78] bg-[#8f2026]/45 text-[#fff7ee] shadow'
                        : 'border-[#d4a853]/28 bg-[#140f0b] text-[#d6cab8] hover:border-[#d4a853]'
                    }`}
                  >
                    <div className="font-display text-base font-bold">{vt.solfege}</div>
                    <div className="font-mono-num text-[10px] opacity-75">{vt.label}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
            <div className="rounded-xl border border-[#d4a853]/30 bg-[#130e0b] p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void startMicHumming()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-bold transition ${
                    micActive
                      ? 'bg-[#c43140] text-[#fff]'
                      : 'bg-[#d4a853] text-[#17110c] hover:bg-[#e5be70]'
                  }`}
                >
                  {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {micActive ? '停止麦克风收音' : '打开麦克风哼唱试音'}
                </button>
                <button
                  type="button"
                  disabled={simulatingVocal}
                  onClick={runSimulatedVocalTest}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#d4a853]/45 bg-[#221912] px-3 py-2 text-xs font-semibold text-[#f2d699] hover:border-[#d4a853] disabled:opacity-50"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {simulatingVocal ? '正在仿真哼唱...' : '无麦一键仿真试唱'}
                </button>
              </div>

              {micError && <p className="text-xs text-[#f6b1b8]">{micError}</p>}

              <div className="flex items-center justify-between rounded-lg border border-[#d4a853]/20 bg-[#1c1510] px-3.5 py-3">
                <div>
                  <div className="text-[11px] text-[#a99b88]">实时声学音高探测</div>
                  <div className="font-display text-lg font-bold text-[#f6efe2]">
                    {detectedPitch ? detectedPitch.noteName : '等待你的声音...'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono-num text-xs text-[#e4c686]">
                    {detectedPitch ? `${detectedPitch.freq} Hz` : '-- Hz'}
                  </div>
                  <div className="mt-1 h-2 w-28 overflow-hidden rounded-full bg-[#2a2018]">
                    <div
                      className="h-full bg-gradient-to-r from-[#d4a853] to-[#5ce0a8] transition-all"
                      style={{ width: `${Math.min(100, Math.round((stableHitCount / 10) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {vocalTested && (
                <div className="inline-flex items-center gap-1.5 rounded-md border border-[#34a87a]/45 bg-[#12261e] px-3 py-1.5 text-xs font-semibold text-[#b4ebd1]">
                  <CheckCircle2 className="h-4 w-4 text-[#5ce0a8]" />
                  音准光环已点亮！你的声音非常清晰稳定
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#b84a54]/35 bg-[#211315] p-4 text-xs leading-relaxed text-[#efd1d5] space-y-1.5">
              <div className="font-display font-bold text-[#f8d7da]">🎵 声乐小贴士 · 轻松护嗓</div>
              <p>
                不用使劲大声喊！用轻轻叹气的感觉、像吹蒲公英一样柔和地哼出 “嗯/啊” 就最动听。
              </p>
              <p className="text-[11px] text-[#d9b2b8]">
                音枢为 6–14 岁学员内置童声与变声期保护机制，始终在最舒适的声区里科学训练。
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ===================== 5. GUZHENG TRYOUT ===================== */}
      {trackId === 'guzheng' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                clearTimers();
                const seq = [...GUZHENG_STRINGS, ...[...GUZHENG_STRINGS].reverse().slice(1)];
                seq.forEach((st, idx) => {
                  pianoSynth.playGuzhengNote(st.midi, 1.8, idx * 0.075, 0.78, guzhengBendOn ? 30 : 0);
                  const t = window.setTimeout(() => setActiveGuzhengString(st.num), idx * 75);
                  timersRef.current.push(t);
                });
                timersRef.current.push(window.setTimeout(() => setActiveGuzhengString(null), 1200));
                onPlayInteraction('guzheng', 3);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#1c694b] px-3.5 py-1.5 text-xs font-bold text-[#fff8ee] hover:bg-[#237f5b]"
            >
              <Sparkles className="h-3.5 w-3.5" /> 一键流水刮奏（高山流水）
            </button>
            <button
              type="button"
              onClick={() => setGuzhengBendOn((v) => !v)}
              className={`cursor-pointer rounded-sm border px-3 py-1.5 text-xs font-semibold transition ${
                guzhengBendOn
                  ? 'border-[#5ce0a8] bg-[#142c22] text-[#b4ebd1]'
                  : 'border-[#d4a853]/30 bg-[#140f0b] text-[#b5a795]'
              }`}
            >
              左手按音韵味：{guzhengBendOn ? '开（微颤滑音）' : '关（清脆原音）'}
            </button>
          </div>

          <div className="rounded-xl border border-[#4cb58b]/35 bg-gradient-to-r from-[#2c1912] via-[#361e15] to-[#23130d] p-4 space-y-2">
            {GUZHENG_STRINGS.map((st) => {
              const active = activeGuzhengString === st.num;
              return (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => {
                    setActiveGuzhengString(st.num);
                    pianoSynth.playGuzhengNote(st.midi, 1.85, 0, 0.84, guzhengBendOn ? 38 : 0);
                    onPlayInteraction('guzheng', 1);
                    window.setTimeout(
                      () => setActiveGuzhengString((cur) => (cur === st.num ? null : cur)),
                      420,
                    );
                  }}
                  className="group relative flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-1 text-left transition hover:bg-[#4cb58b]/12"
                >
                  <span className="w-20 shrink-0 font-display text-xs font-bold text-[#a9ebd0]">
                    {st.pentatonicName} · {st.noteLabel}
                  </span>
                  <div className="relative flex flex-1 items-center py-2">
                    <span
                      className={`block h-[2px] w-full transition-all ${
                        active
                          ? 'bg-[#a9ebd0] shadow-[0_0_12px_rgba(92,224,168,0.95)]'
                          : 'bg-gradient-to-r from-[#d4a853]/70 via-[#f2e2be] to-[#d4a853]/60'
                      }`}
                    />
                    {/* Traditional white-jade movable Guzheng bridge (雁柱) */}
                    <span
                      className="pointer-events-none absolute top-1/2 h-4 w-2 -translate-y-1/2 rounded-xs border border-[#c7b38a] bg-[#f4ead7] shadow"
                      style={{ left: `${Math.min(72, Math.max(18, (st.bridgeX / 360) * 100))}%` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right text-[11px] text-[#7fe0b8]">拨弦</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================== 6. FLUTE TRYOUT ===================== */}
      {trackId === 'flute' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                clearTimers();
                const melody = [
                  { midi: 79, beats: 0.7 },
                  { midi: 81, beats: 0.5 },
                  { midi: 84, beats: 1.0 },
                  { midi: 81, beats: 0.6 },
                  { midi: 79, beats: 1.0 },
                ];
                timersRef.current = pianoSynth.playMajorTrackPhrase(
                  'flute',
                  melody,
                  100,
                  (idx) => setActiveFluteMidi(melody[idx].midi),
                  () => setActiveFluteMidi(null),
                );
                onPlayInteraction('flute', 2);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#2b4d6b] px-3.5 py-1.5 text-xs font-bold text-[#eef6ff] hover:bg-[#38648a]"
            >
              <Wind className="h-3.5 w-3.5" /> 吹奏一段林间清风旋律
            </button>
            <span className="text-[11px] text-[#a99b88]">
              轻点银色音键，听清澈气流与柔和颤音
            </span>
          </div>

          {/* Silver Concert Flute Tube */}
          <div className="relative overflow-hidden rounded-full border border-[#9fc4e6]/40 bg-gradient-to-b from-[#d8e3ed] via-[#9fb2c4] to-[#5d6e7f] px-6 py-4 shadow-[inset_0_2px_6px_rgba(255,255,255,0.6),0_10px_24px_rgba(0,0,0,0.45)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-10 items-center justify-center rounded-full border-2 border-[#364452] bg-[#1b242d] text-[10px] font-bold text-[#b8daf8]">
                  吹口
                </span>
                {activeFluteMidi !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1a344c]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#cbe7ff] animate-pulse">
                    <Wind className="h-3 w-3" /> 气流共鸣中
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {FLUTE_KEYS.map((fk) => {
                  const active = activeFluteMidi === fk.midi;
                  return (
                    <button
                      key={fk.midi}
                      type="button"
                      onClick={() => {
                        setActiveFluteMidi(fk.midi);
                        pianoSynth.playFluteNote(fk.midi, 0.95, 0, 0.8);
                        onPlayInteraction('flute', 1);
                        window.setTimeout(
                          () => setActiveFluteMidi((cur) => (cur === fk.midi ? null : cur)),
                          650,
                        );
                      }}
                      className={`flex h-12 w-12 cursor-pointer flex-col items-center justify-center rounded-full border-2 transition ${
                        active
                          ? 'scale-105 border-[#fff] bg-[#2a5c85] text-[#fff] shadow-[0_0_16px_rgba(126,182,230,0.95)]'
                          : 'border-[#5a6c7e] bg-gradient-to-b from-[#f3f7fa] to-[#b5c5d4] text-[#1d2833] hover:border-[#1d2833]'
                      }`}
                    >
                      <span className="font-display text-xs font-bold leading-none">{fk.solfege}</span>
                      <span className="font-mono-num mt-0.5 text-[9px] opacity-75">{fk.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
