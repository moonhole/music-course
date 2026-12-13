import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import { pianoSynth } from '../engine/audioSynth';
import { describeStringState, OPEN_C4_HZ, stringLengthToFreq } from '../engine/stringPhysics';

interface VibratingStringLabProps {
  mode?: 'contrast' | 'octave';
  onExperimentProgress?: (info: {
    testedLong: boolean;
    testedShort: boolean;
    hitOctaveHalf: boolean;
    lastLength: number;
  }) => void;
}

/**
 * Interactive Physical Monochord / Violin String & Acoustic Wave Bench:
 * Drag the ebony finger-stop along the spruce fretboard to shorten the sounding string,
 * pluck to hear real Mersenne physics (f = f0 / L), and watch both the physical string
 * vibration and real-time standing acoustic wave compress in frequency.
 */
export const VibratingStringLab: React.FC<VibratingStringLabProps> = ({
  mode = 'contrast',
  onExperimentProgress,
}) => {
  const [lengthRatio, setLengthRatio] = useState<number>(1.0);
  const [vibAmplitude, setVibAmplitude] = useState<number>(0);
  const [phase, setPhase] = useState<number>(0);
  const [testedLong, setTestedLong] = useState<boolean>(false);
  const [testedShort, setTestedShort] = useState<boolean>(false);
  const [hitOctaveHalf, setHitOctaveHalf] = useState<boolean>(false);

  const rafRef = useRef<number | null>(null);
  const ampRef = useRef<number>(0);

  const freqHz = stringLengthToFreq(lengthRatio, OPEN_C4_HZ);
  const info = describeStringState(lengthRatio, OPEN_C4_HZ);

  useEffect(() => {
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (ampRef.current > 0.015) {
        ampRef.current *= Math.pow(0.24, dt);
        setVibAmplitude(ampRef.current);
        setPhase((p) => (p + dt * (freqHz / 12)) % (Math.PI * 200));
      } else if (ampRef.current > 0) {
        ampRef.current = 0;
        setVibAmplitude(0);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [freqHz]);

  const pluckAt = (ratio: number) => {
    setLengthRatio(ratio);
    const hz = stringLengthToFreq(ratio, OPEN_C4_HZ);
    pianoSynth.playFrequency(hz, 1.35, 0, 'plucked', 0.78);
    ampRef.current = 1.0;
    setVibAmplitude(1.0);

    const nextLong = testedLong || ratio >= 0.85;
    const nextShort = testedShort || ratio <= 0.68;
    const nextOctave = hitOctaveHalf || Math.abs(ratio - 0.5) <= 0.025;
    setTestedLong(nextLong);
    setTestedShort(nextShort);
    setHitOctaveHalf(nextOctave);
    onExperimentProgress?.({
      testedLong: nextLong,
      testedShort: nextShort,
      hitOctaveHalf: nextOctave,
      lastLength: ratio,
    });
  };

  const playOctaveBlend = () => {
    pianoSynth.playFrequency(OPEN_C4_HZ, 1.5, 0, 'plucked', 0.68);
    pianoSynth.playFrequency(OPEN_C4_HZ * 2, 1.5, 0.04, 'plucked', 0.68);
    ampRef.current = 1.0;
    setVibAmplitude(1.0);
  };

  // String geometry inside SVG (nut at x=56, bridge at x=624)
  const nutX = 56;
  const bridgeX = 624;
  const fullSpan = bridgeX - nutX;
  const stopX = bridgeX - fullSpan * lengthRatio; // active sounding segment is [stopX .. bridgeX]
  const stringY = 66;

  // Standing wave curve on active sounding segment
  const deflect = Math.sin(phase) * vibAmplitude * 15;
  const midActiveX = (stopX + bridgeX) / 2;

  // Acoustic oscilloscope wave path (cycles scale directly with frequency!)
  const cycles = 2.4 * (freqHz / OPEN_C4_HZ);
  const wavePoints: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const x = 18 + t * 544;
    const amp = 6 + vibAmplitude * 24;
    const y = 44 + Math.sin(t * Math.PI * 2 * cycles - phase * 0.65) * amp;
    wavePoints.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  return (
    <div className="space-y-4 rounded-xl border border-[#d4a853]/35 bg-[#15100c]/95 p-4 sm:p-5 shadow-[0_20px_50px_rgba(4,2,1,0.75)]">
      {/* Top Physics Readout + Landmark Presets */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-bold text-[#f6efe2]">{info.label}</span>
            {info.isExact && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-[#d4a853]/20 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#e4c686]">
                <Sparkles className="h-3 w-3" /> {info.ratioLabel}
              </span>
            )}
          </div>
          <div className="mt-0.5 font-mono-num text-xs text-[#cfc2b0]">
            有效弦长 <span className="font-bold text-[#e4c686]">{Math.round(lengthRatio * 100)}%</span> · 振动频率{' '}
            <span className="font-bold text-[#6fd0a7]">{freqHz.toFixed(1)} Hz</span> · 对应音高{' '}
            <span className="font-bold text-[#f6efe2]">
              {info.noteName} ({info.solfege})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { label: '满弦 100% (c1)', val: 1.0 },
            { label: '三分之二 (纯五度 g1)', val: 2 / 3 },
            { label: '折半 50% (纯八度 c2)', val: 0.5 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => pluckAt(preset.val)}
              className={`cursor-pointer rounded-sm border px-2.5 py-1.5 text-xs font-medium transition ${
                Math.abs(lengthRatio - preset.val) < 0.02
                  ? 'border-[#d4a853] bg-[#d4a853] text-[#17110c] font-bold'
                  : 'border-[#d4a853]/30 bg-[#1e1712] text-[#e5dac9] hover:border-[#d4a853]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Physical Violin Fingerboard & Vibrating String SVG */}
      <div
        className="cursor-pointer rounded-lg border border-[#d4a853]/25 bg-gradient-to-b from-[#231912] to-[#130e0a] p-2"
        onClick={() => pluckAt(lengthRatio)}
        title="点击琴弦即可拨响发声"
      >
        <svg viewBox="0 0 680 124" className="h-auto w-full select-none" role="img" aria-label="交互式物理琴弦振动画布">
          {/* Carved spruce resonance body beneath bridge */}
          <rect x={44} y={24} width={592} height={82} rx={8} fill="#2a1c12" stroke="#4d3623" strokeWidth={1.2} />
          {/* Ebony fingerboard */}
          <rect x={56} y={42} width={456} height={48} rx={3} fill="#14100d" stroke="#2c221b" strokeWidth={1} />

          {/* Brass Nut (left) & Carved Maple Bridge (right) */}
          <rect x={nutX - 5} y={36} width={10} height={60} rx={2} fill="#c49a4c" />
          <rect x={bridgeX - 5} y={32} width={12} height={68} rx={3} fill="#d7b377" stroke="#5e4122" strokeWidth={1.2} />

          {/* Landmark markers along fretboard (2/3 pure 5th, 1/2 octave) */}
          {[
            { ratio: 2 / 3, text: '2/3 (3:2)' },
            { ratio: 0.5, text: '1/2 (2:1)' },
          ].map((m) => {
            const mx = bridgeX - fullSpan * m.ratio;
            return (
              <g key={m.text}>
                <line x1={mx} x2={mx} y1={42} y2={90} stroke="rgba(212, 168, 83, 0.35)" strokeDasharray="3 3" />
                <text x={mx} y={102} textAnchor="middle" fontSize="9.5" fill="#d4a853" className="font-mono-num">
                  {m.text}
                </text>
              </g>
            );
          })}

          {/* Inactive damped string segment (left of finger stop) */}
          <line x1={nutX} y1={stringY} x2={stopX} y2={stringY} stroke="#635344" strokeWidth={1.8} />

          {/* Vibrating harmonic ghost envelope */}
          {vibAmplitude > 0.04 && (
            <path
              d={`M ${stopX} ${stringY} Q ${midActiveX} ${stringY - vibAmplitude * 16} ${bridgeX} ${stringY} Q ${midActiveX} ${stringY + vibAmplitude * 16} ${stopX} ${stringY}`}
              fill="rgba(228, 198, 134, 0.24)"
            />
          )}

          {/* Active sounding gleaming wound string */}
          <path
            d={`M ${stopX} ${stringY} Q ${midActiveX} ${stringY + deflect} ${bridgeX} ${stringY}`}
            fill="none"
            stroke="#f4dfb1"
            strokeWidth={2.8}
          />

          {/* Draggable Brass/Ebony Finger-Stop Indicator */}
          {lengthRatio < 0.99 && (
            <g>
              <circle cx={stopX} cy={stringY} r={10} fill="#d4a853" stroke="#140e0a" strokeWidth={2.2} />
              <circle cx={stopX} cy={stringY} r={3.5} fill="#140e0a" />
            </g>
          )}

          <text x={nutX} y={20} fontSize="9.5" fill="#a99b88">琴枕 (满弦)</text>
          <text x={bridgeX} y={20} textAnchor="end" fontSize="9.5" fill="#e4c686">琴马 (发声支点)</text>
        </svg>
      </div>

      {/* Interactive Finger-Stop Slider + Pluck Button + Live Acoustic Oscilloscope */}
      <div className="grid gap-4 sm:grid-cols-12 items-center">
        <div className="sm:col-span-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#cfc2b0]">
            <span>拖动按弦点（改变有效弦长）</span>
            <span className="font-mono-num text-[#e4c686]">L = {Math.round(lengthRatio * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.48}
            max={1.0}
            step={0.01}
            value={lengthRatio}
            onChange={(e) => pluckAt(Number(e.target.value))}
            className="w-full accent-[#d4a853]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => pluckAt(lengthRatio)}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-sm bg-[#d4a853] px-3 py-2 text-xs font-bold tracking-wider text-[#17110c] hover:bg-[#e5be70]"
            >
              <Volume2 className="h-4 w-4" />
              拨响琴弦 ({freqHz.toFixed(0)} Hz)
            </button>
            {mode === 'octave' && (
              <button
                type="button"
                onClick={playOctaveBlend}
                className="cursor-pointer rounded-sm border border-[#d4a853]/55 bg-[#221912] px-3 py-2 text-xs font-semibold text-[#f2d699] hover:border-[#d4a853]"
              >
                c1+c2 齐响
              </button>
            )}
          </div>
        </div>

        {/* Live Acoustic Waveform Scope */}
        <div className="sm:col-span-7 rounded-lg border border-[#d4a853]/20 bg-[#0f0b08] px-3 py-2">
          <div className="mb-1 flex items-center justify-between text-[10.5px] text-[#9e907f]">
            <span>实时空气声波示波器（弦越短，波峰越密）</span>
            <span className="font-mono-num text-[#6fd0a7]">
              {mode === 'octave'
                ? hitOctaveHalf
                  ? '✓ 已精准折半 50%（2:1 倍频共鸣）'
                  : '请拖动或点选「折半 50% (纯八度 c2)」'
                : testedLong && testedShort
                  ? '✓ 已验证长短弦对比'
                  : '请分别拨响长弦(≥85%)与短弦(≤68%)'}
            </span>
          </div>
          <svg viewBox="0 0 580 88" className="h-auto w-full">
            <line x1={18} x2={562} y1={44} y2={44} stroke="rgba(212, 168, 83, 0.16)" strokeDasharray="4 4" />
            <path d={wavePoints.join(' ')} fill="none" stroke="#e4c686" strokeWidth={2.2} strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
};
