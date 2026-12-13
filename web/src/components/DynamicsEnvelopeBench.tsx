import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mic, Square, Wand2 } from 'lucide-react';
import { pianoSynth } from '../engine/audioSynth';

interface DynamicsEnvelopeBenchProps {
  title: string;
  subtitle: string;
  onComplete: (score: number) => void;
}

const ZONES = [
  { id: 'p', label: 'p 轻柔 (15–38%)', min: 15, max: 38, color: '#5fa0d8' },
  { id: 'mf', label: 'mf 中强 (42–68%)', min: 42, max: 68, color: '#d4a853' },
  { id: 'f', label: 'f 饱满强音 (72–96%)', min: 72, max: 96, color: '#d9534f' },
] as const;

/**
 * Real-Time Microphone RMS Volume Envelope Bench (p -> mf -> f Crescendo Control)
 * Used in G1 L21 (Dynamics & Articulation) and G2 L21 (Tempo & Expression Control).
 */
export const DynamicsEnvelopeBench: React.FC<DynamicsEnvelopeBenchProps> = ({
  title,
  subtitle,
  onComplete,
}) => {
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [levelPct, setLevelPct] = useState<number>(0);
  const [history, setHistory] = useState<number[]>(Array(48).fill(8));
  const [micOn, setMicOn] = useState<boolean>(false);
  const [doneZones, setDoneZones] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<string>('开启麦克风对着唱/弹一个长音，依次稳定命中 p → mf → f 三个力度色带！');

  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  const stopMic = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (ctxRef.current) void ctxRef.current.close();
    ctxRef.current = null;
    setMicOn(false);
  }, []);

  useEffect(() => stopMic, [stopMic]);

  const activeZone = ZONES[Math.min(stepIdx, ZONES.length - 1)];

  const startMic = async () => {
    stopMic();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setMicOn(true);

      let holdFrames = 0;
      let currIdx = stepIdx;
      const loop = () => {
        analyser.getFloatTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i += 1) sumSq += buf[i] * buf[i];
        const rms = Math.sqrt(sumSq / buf.length);
        const pct = Math.max(0, Math.min(100, Math.round(rms * 420)));
        setLevelPct(pct);
        setHistory((prev) => [...prev.slice(1), Math.max(5, pct)]);

        const z = ZONES[currIdx];
        if (z && pct >= z.min && pct <= z.max) {
          holdFrames += 1;
          if (holdFrames >= 26) {
            holdFrames = 0;
            setDoneZones((prev) => ({ ...prev, [z.id]: true }));
            pianoSynth.playNote(60 + currIdx * 4, 0.4, 0, 0.35 + currIdx * 0.25, 'piano');
            currIdx += 1;
            if (currIdx >= ZONES.length) {
              stopMic();
              setMsg('★ 力度三级台阶（p → mf → f）全部精准控稳！声音的体积控制力达标！');
              onComplete(94);
              return;
            }
            setStepIdx(currIdx);
            setMsg(`✓ ${z.id} 达标！现在平稳推进到 ${ZONES[currIdx].label}`);
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setMsg('未获得麦克风权限——点击「无麦演示：p→mf→f 渐强包络」即可实时观察分贝曲线通关！');
    }
  };

  const runSimulation = () => {
    stopMic();
    setDoneZones({});
    setStepIdx(0);
    setMsg('正在演绎标准音乐会渐强（Crescendo）：p 轻柔 → mf 中强 → f 饱满强音...');
    pianoSynth.playNote(60, 0.75, 0.05, 0.32, 'piano');
    pianoSynth.playNote(64, 0.75, 0.85, 0.62, 'piano');
    pianoSynth.playNote(67, 0.95, 1.65, 0.92, 'piano');

    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / 2400);
      const target = t < 0.33 ? 26 : t < 0.66 ? 56 : 84;
      const jitter = Math.sin(elapsed * 0.025) * 4;
      const pct = Math.round(target + jitter);
      setLevelPct(pct);
      setHistory((prev) => [...prev.slice(1), pct]);
      if (t >= 0.33) {
        setDoneZones((d) => ({ ...d, p: true }));
        setStepIdx(1);
      }
      if (t >= 0.66) {
        setDoneZones((d) => ({ ...d, p: true, mf: true }));
        setStepIdx(2);
      }
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setDoneZones({ p: true, mf: true, f: true });
        setMsg('★ 完美演绎 p → mf → f 三级渐强动态包络！从轻柔气声到饱满共鸣层次分明。');
        onComplete(95);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const allPassed = Boolean(doneZones.p && doneZones.mf && doneZones.f);

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-[#d4a853]/40 bg-[#140f0b]/92 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#f6efe2]">{title}</div>
          <div className="text-xs text-[#b5a795]">{subtitle}</div>
        </div>
        <div className="flex items-center gap-1.5 text-[11px]">
          {ZONES.map((z) => (
            <span
              key={z.id}
              className={`rounded-sm px-2 py-0.5 font-mono-num font-bold ${
                doneZones[z.id]
                  ? 'bg-[#163327] text-[#9be4c5]'
                  : activeZone.id === z.id
                    ? 'bg-[#d4a853] text-[#17110c]'
                    : 'bg-[#1d1610] text-[#8d7f6e]'
              }`}
            >
              {doneZones[z.id] ? '✓ ' : ''}
              {z.id}
            </span>
          ))}
        </div>
      </div>

      {/* Live Scrolling Envelope Bars */}
      <div className="rounded-lg border border-[#d4a853]/28 bg-[#0e0a08] p-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] text-[#a99b88]">
          <span>当前目标色带：<strong className="text-[#f2d699]">{activeZone.label}</strong></span>
          <span className="font-mono-num">实时音量包络：{levelPct}%</span>
        </div>
        <div className="flex h-28 items-end gap-1">
          {history.map((v, i) => {
            const barColor = v >= 72 ? '#d9534f' : v >= 42 ? '#d4a853' : '#5fa0d8';
            return (
              <div
                key={i}
                className="flex-1 rounded-t-xs transition-[height] duration-75"
                style={{ height: `${Math.max(6, v)}%`, backgroundColor: barColor }}
              />
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (micOn ? stopMic() : void startMic())}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-4 py-2 text-xs font-bold ${
            micOn ? 'bg-[#a62632] text-[#fff8ee]' : 'bg-[#d4a853] text-[#17110c]'
          }`}
        >
          {micOn ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
          {micOn ? '停止收音' : '开启麦克风控制 p→mf→f'}
        </button>

        <button
          type="button"
          onClick={runSimulation}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#34a87a]/55 bg-[#132920] px-3.5 py-2 text-xs font-semibold text-[#b2edd4]"
        >
          <Wand2 className="h-3.5 w-3.5" /> 无麦演示：p→mf→f 渐强包络
        </button>
      </div>

      <div
        className={`flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs ${
          allPassed ? 'border-[#34a87a]/55 bg-[#12261d] text-[#c3f2dc]' : 'border-[#d4a853]/30 bg-[#1a140f] text-[#dfd4c3]'
        }`}
      >
        {allPassed && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ce0a8]" />}
        <span>{msg}</span>
      </div>
    </div>
  );
};
