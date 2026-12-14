import React, { useEffect, useRef, useState } from 'react';
import rawGraph from '@data/curriculum-graph.json';
import type { AnyStudioTabId } from '../engine/audienceMode';
import type { CurriculumGraph } from '../types/curriculum';

const graph = rawGraph as unknown as CurriculumGraph;

export type LabTargetTab = AnyStudioTabId;

interface ParallaxShowcaseProps {
  onEnterLab: (tab?: LabTargetTab) => void;
}

declare global {
  interface Window {
    __QA_TEXT_BOXES__?: Array<{
      label: string;
      color: string;
      fontSize: number;
      fontWeight: string;
      x0: number;
      y0: number;
      x1: number;
      y1: number;
    }>;
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Beat opacity envelope with generous readable plateau and crisp fade-out before transitions
function beatEnvelope(p: number, inStart: number, inEnd: number, outStart: number, outEnd: number): number {
  if (p <= inStart || p >= outEnd) return 0;
  if (p < inEnd) return smoothstep(inStart, inEnd, p);
  if (p > outStart) return 1 - smoothstep(outStart, outEnd, p);
  return 1;
}

export const ParallaxShowcase: React.FC<ParallaxShowcaseProps> = ({ onEnterLab }) => {
  const [loaderHidden, setLoaderHidden] = useState<boolean>(false);
  const [headerVisible, setHeaderVisible] = useState<boolean>(false);
  const [activeBeat, setActiveBeat] = useState<number>(0);
  const [isLightChrome, setIsLightChrome] = useState<boolean>(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);

  // Scene group refs
  const s1Ref = useRef<HTMLDivElement | null>(null);
  const s2Ref = useRef<HTMLDivElement | null>(null);
  const s3Ref = useRef<HTMLDivElement | null>(null);
  const s4Ref = useRef<HTMLDivElement | null>(null);
  const s5Ref = useRef<HTMLDivElement | null>(null);

  // Individual depth plane refs
  const s1SceneRef = useRef<HTMLImageElement | null>(null);
  const s1TitleRef = useRef<HTMLDivElement | null>(null);
  const s1MidRef = useRef<HTMLImageElement | null>(null);
  const s1NearRef = useRef<HTMLImageElement | null>(null);

  const s2SceneRef = useRef<HTMLImageElement | null>(null);
  const s2MidRef = useRef<HTMLImageElement | null>(null);
  const s2NearRef = useRef<HTMLImageElement | null>(null);

  const s3SceneRef = useRef<HTMLImageElement | null>(null);
  const s3MidRef = useRef<HTMLImageElement | null>(null);
  const s3NearRef = useRef<HTMLImageElement | null>(null);

  const s4SceneRef = useRef<HTMLImageElement | null>(null);
  const s4MidRef = useRef<HTMLImageElement | null>(null);
  const s4NearRef = useRef<HTMLImageElement | null>(null);

  const s5SceneRef = useRef<HTMLImageElement | null>(null);
  const s5MidRef = useRef<HTMLImageElement | null>(null);

  // One-way wipe column & symmetrical velvet stage curtains
  const wipeColRef = useRef<HTMLImageElement | null>(null);
  const curtainLeftRef = useRef<HTMLImageElement | null>(null);
  const curtainRightRef = useRef<HTMLImageElement | null>(null);

  // Story beat copy refs
  const beat2Ref = useRef<HTMLDivElement | null>(null);
  const beat3Ref = useRef<HTMLDivElement | null>(null);
  const beat4Ref = useRef<HTMLDivElement | null>(null);
  const beat5Ref = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  // Parse URL QA flags once
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const qaScreenshot = urlParams?.get('screenshot') === '1';
  const qaReduced = urlParams?.get('reducedMotion') === '1';
  const qaFixedP = urlParams?.has('p') ? clamp(Number(urlParams.get('p')), 0, 1) : null;

  useEffect(() => {
    const prefersReduced =
      qaReduced ||
      (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const coarsePointer =
      typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const disableMotion = prefersReduced || qaScreenshot;

    let targetP = qaFixedP ?? 0;
    let currentP = targetP;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let rafId = 0;

    // Collect visible text boxes for automated pixel-contrast QA
    const collectQaBoxes = () => {
      if (!qaScreenshot) return;
      const boxes: NonNullable<Window['__QA_TEXT_BOXES__']> = [];
      const candidates = document.querySelectorAll<HTMLElement>('[data-qa-text]');
      for (const el of candidates) {
        const style = window.getComputedStyle(el);
        const opacity = Number(style.opacity);
        if (style.visibility === 'hidden' || style.display === 'none' || opacity < 0.2) continue;

        // Also ensure parent container is visible
        let ancestor: HTMLElement | null = el.parentElement;
        let hidden = false;
        while (ancestor) {
          const ast = window.getComputedStyle(ancestor);
          if (ast.visibility === 'hidden' || ast.display === 'none' || Number(ast.opacity) < 0.2) {
            hidden = true;
            break;
          }
          ancestor = ancestor.parentElement;
        }
        if (hidden) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4) continue;
        boxes.push({
          label: el.dataset.qaText || el.tagName,
          color: style.color,
          fontSize: parseFloat(style.fontSize) || 16,
          fontWeight: style.fontWeight || '400',
          x0: Math.round(rect.left),
          y0: Math.round(rect.top),
          x1: Math.round(rect.right),
          y1: Math.round(rect.bottom),
        });
      }
      window.__QA_TEXT_BOXES__ = boxes;
    };

    const setCull = (el: HTMLElement | null, visible: boolean) => {
      if (!el) return;
      if (!visible) {
        el.style.visibility = 'hidden';
        el.style.willChange = 'auto';
        el.style.clipPath = 'none';
      } else {
        el.style.visibility = 'visible';
      }
    };

    const applyFrame = (p: number, mx: number, my: number) => {
      const mScale = disableMotion ? 0 : 1;
      const px = mx * mScale;
      const py = my * mScale;

      // Header chrome strictly hidden at p = 0; revealed cleanly once scrolling begins
      const showHeader = p > 0.045;
      setHeaderVisible(showHeader);
      // Scene 2 (sunlit plaster) & Scene 3 (bright upper-left library window) need dark ink for top-left wordmark
      setIsLightChrome(p >= 0.19 && p <= 0.62);

      // Determine active beat for aria/pointer states
      let nextBeat = 0;
      if (p >= 0.88) nextBeat = 5;
      else if (p >= 0.65) nextBeat = 4;
      else if (p >= 0.42) nextBeat = 3;
      else if (p >= 0.2) nextBeat = 2;
      else nextBeat = 1;
      setActiveBeat(nextBeat);

      // ------------------------------------------------------------------
      // Transition windows (strict one-way, zero pre-activation flashes)
      // T12: 0.15 .. 0.22 (walnut column lateral wipe R -> L)
      // T23: 0.37 .. 0.44 (walnut column lateral wipe R -> L)
      // T34: 0.60 .. 0.67 (walnut column lateral wipe R -> L)
      // T45: 0.81 .. 0.90 (symmetrical velvet curtains close 0.81..0.855, swap at 0.855, part 0.855..0.92)
      // ------------------------------------------------------------------
      const t12 = clamp((p - 0.15) / 0.07, 0, 1);
      const t23 = clamp((p - 0.37) / 0.07, 0, 1);
      const t34 = clamp((p - 0.6) / 0.07, 0, 1);

      // Active column wipe progress (strictly 0 outside transition windows)
      let activeColT: number | null = null;
      if (p > 0.15 && p < 0.22) activeColT = t12;
      else if (p > 0.37 && p < 0.44) activeColT = t23;
      else if (p > 0.6 && p < 0.67) activeColT = t34;

      const seam12 = clamp(50 + (72 - 144 * t12), 0, 100);
      const seam23 = clamp(50 + (72 - 144 * t23), 0, 100);
      const seam34 = clamp(50 + (72 - 144 * t34), 0, 100);

      // SCENE 1 (0.00 .. 0.22, culled once T12 finishes)
      const s1Vis = p < 0.22;
      setCull(s1Ref.current, s1Vis);
      if (s1Vis) {
        const local1 = clamp(p / 0.18, 0, 1) * mScale;
        if (s1SceneRef.current) {
          const sc = 1.04 + local1 * 0.08;
          s1SceneRef.current.style.transform = `translate3d(${px * -1.0}%, ${py * -0.7}%, 0) scale(${sc.toFixed(4)})`;
        }
        if (s1TitleRef.current) {
          const titleAlpha = 1 - smoothstep(0.03, 0.13, p);
          const ty = local1 * -14;
          s1TitleRef.current.style.opacity = titleAlpha.toFixed(3);
          s1TitleRef.current.style.visibility = titleAlpha > 0.01 ? 'visible' : 'hidden';
          s1TitleRef.current.style.transform = `translate3d(${px * -0.4}%, ${ty + py * -0.3}%, 0)`;
        }
        if (s1MidRef.current) {
          // Anchored right & bottom: tuck +2.5% right, +3.5% bottom so keybed corner sits offscreen
          const tx = 2.5 + local1 * 18 + Math.max(0, px * 1.8);
          const ty = 3.5 + local1 * 12 + Math.max(0, py * 1.4);
          s1MidRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${(1.04 + local1 * 0.12).toFixed(4)})`;
        }
        if (s1NearRef.current) {
          // Anchored top-left: tuck -2% left, -2% top, sweep outward fast with soft optical defocus
          const tx = -2.0 - local1 * 26 + Math.min(0, px * 3.0);
          const ty = -2.0 - local1 * 20 + Math.min(0, py * 2.2);
          const blurPx = local1 > 0.06 ? local1 * 5.5 : 0;
          s1NearRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${(1.03 + local1 * 0.24).toFixed(4)})`;
          s1NearRef.current.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
        }
      } else if (s1NearRef.current) {
        s1NearRef.current.style.filter = 'none';
      }

      // SCENE 2 (strictly activated only inside T12: p > 0.15, culled after T23: p >= 0.44)
      const s2Vis = p > 0.15 && p < 0.44;
      setCull(s2Ref.current, s2Vis);
      if (s2Vis && s2Ref.current) {
        s2Ref.current.style.clipPath = p < 0.22 ? `inset(0 0 0 ${seam12.toFixed(2)}%)` : 'none';
        const local2 = clamp((p - 0.18) / 0.24, 0, 1) * mScale;
        if (s2SceneRef.current) {
          const sc = 1.05 + local2 * 0.07;
          const panX = 1.5 - local2 * 3.0;
          s2SceneRef.current.style.transform = `translate3d(${(panX + px * -1.0).toFixed(2)}%, ${(py * -0.7).toFixed(2)}%, 0) scale(${sc.toFixed(4)})`;
        }
        if (s2MidRef.current) {
          // Cremona violin bottom-right: keep right & bottom bled
          const tx = 2.0 + (1 - local2) * 8 + Math.max(0, px * 1.9);
          const ty = 4.0 + local2 * 6 + Math.max(0, py * 1.3);
          s2MidRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(1.04)`;
        }
        if (s2NearRef.current) {
          // Metronome & tuning fork bottom-left: tuck down +14% so upper-left plaster copy clears on 1366x768
          const tx = -2.5 - local2 * 8 + Math.min(0, px * 2.8);
          const ty = 14.0 + local2 * 8 + Math.max(0, py * 2.0);
          s2NearRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(1.02)`;
        }
      }

      // SCENE 3 (strictly activated inside T23: p > 0.37, culled after T34: p >= 0.67)
      const s3Vis = p > 0.37 && p < 0.67;
      setCull(s3Ref.current, s3Vis);
      if (s3Vis && s3Ref.current) {
        s3Ref.current.style.clipPath = p < 0.44 ? `inset(0 0 0 ${seam23.toFixed(2)}%)` : 'none';
        const local3 = clamp((p - 0.4) / 0.25, 0, 1) * mScale;
        if (s3SceneRef.current) {
          const sc = 1.05 + local3 * 0.07;
          const panX = -1.5 + local3 * 3.0;
          s3SceneRef.current.style.transform = `translate3d(${(panX + px * -1.0).toFixed(2)}%, ${(py * -0.6).toFixed(2)}%, 0) scale(${sc.toFixed(4)})`;
        }
        if (s3MidRef.current) {
          // Music stand bottom-left: bleed off left & bottom
          const tx = -2.5 - local3 * 6 + Math.min(0, px * 1.8);
          const ty = 6.0 + local3 * 4 + Math.max(0, py * 1.3);
          s3MidRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(1.05)`;
        }
        if (s3NearRef.current) {
          // Brass baton & dividers bottom-right: keep cleanly visible in lower-right foreground
          const tx = 2.0 + (1 - local3) * 8 + Math.max(0, px * 2.8);
          const ty = -3.0 + local3 * 5 + Math.max(0, py * 2.0);
          s3NearRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(1.04)`;
        }
      }

      // SCENE 4 (strictly activated inside T34: p > 0.60, culled behind closed velvet curtain at p >= 0.855)
      const s4Vis = p > 0.6 && p < 0.855;
      setCull(s4Ref.current, s4Vis);
      if (s4Vis && s4Ref.current) {
        s4Ref.current.style.clipPath = p < 0.67 ? `inset(0 0 0 ${seam34.toFixed(2)}%)` : 'none';
        const local4 = clamp((p - 0.63) / 0.22, 0, 1) * mScale;
        if (s4SceneRef.current) {
          const sc = 1.05 + local4 * 0.07;
          const panX = 1.2 - local4 * 2.4;
          s4SceneRef.current.style.transform = `translate3d(${(panX + px * -1.0).toFixed(2)}%, ${(py * -0.6).toFixed(2)}%, 0) scale(${sc.toFixed(4)})`;
        }
        if (s4MidRef.current) {
          // Rosewood guzheng bottom-right
          const tx = 2.5 + (1 - local4) * 9 + Math.max(0, px * 2.0);
          const ty = 4.5 + local4 * 5 + Math.max(0, py * 1.4);
          s4MidRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(1.05)`;
        }
        if (s4NearRef.current) {
          // Carved rosewood screen post & brass lantern far-right
          const tx = 2.0 + local4 * 8 + Math.max(0, px * 3.0);
          const ty = -1.0 + Math.min(0, py * 1.4);
          s4NearRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(1.03)`;
        }
      }

      // SCENE 5 FINALE (activated strictly behind closed velvet curtain seam at p >= 0.855)
      const s5Vis = p >= 0.855;
      setCull(s5Ref.current, s5Vis);
      if (s5Vis) {
        const local5 = clamp((p - 0.855) / 0.145, 0, 1) * mScale;
        if (s5SceneRef.current) {
          const sc = 1.1 - local5 * 0.05; // gentle grand pull-back reveal
          s5SceneRef.current.style.transform = `translate3d(${(px * -0.9).toFixed(2)}%, ${(py * -0.5).toFixed(2)}%, 0) scale(${sc.toFixed(4)})`;
        }
        if (s5MidRef.current) {
          // Conductor podium bottom-center
          const ty = 6.0 - local5 * 4.0 + Math.max(0, py * 1.5);
          s5MidRef.current.style.transform = `translate3d(${(px * 1.6).toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(1.04)`;
        }
      }

      // ONE-WAY WALNUT COLUMN WIPE (active strictly inside T12, T23, T34)
      if (wipeColRef.current) {
        if (activeColT !== null) {
          wipeColRef.current.style.visibility = 'visible';
          const tx = 72 - 144 * activeColT;
          wipeColRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, 0, 0) scale(1.05)`;
        } else {
          wipeColRef.current.style.visibility = 'hidden';
          wipeColRef.current.style.willChange = 'auto';
        }
      }

      // SYMMETRICAL VELVET STAGE CURTAINS (close 0.81..0.855, part 0.855..0.93, frame Finale 0.93..1.00)
      const curtainsVis = p > 0.81;
      if (curtainLeftRef.current && curtainRightRef.current) {
        if (!curtainsVis) {
          curtainLeftRef.current.style.visibility = 'hidden';
          curtainRightRef.current.style.visibility = 'hidden';
        } else {
          curtainLeftRef.current.style.visibility = 'visible';
          curtainRightRef.current.style.visibility = 'visible';

          if (p <= 0.855) {
            // Closing smoothly to full overlap across center seam
            const c = smoothstep(0.81, 0.855, p);
            const sx = 0.85 + c * 1.35; // reaches 2.20 -> solid overlap across center!
            const tx = -26 * (1 - c);
            curtainLeftRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, 0, 0) scaleX(${sx.toFixed(3)})`;
            curtainRightRef.current.style.transform = `translate3d(${(-tx).toFixed(2)}%, 0, 0) scaleX(${sx.toFixed(3)})`;
          } else {
            // Parting smoothly to frame outer flanks of the Grand Hall Finale
            const o = smoothstep(0.855, 0.935, p);
            const sx = 2.2 - o * 1.28; // settles at 0.92 width framing outer 18-20%
            const txL = -7.5 * o + Math.min(0, px * 2.4);
            const txR = 7.5 * o + Math.max(0, px * 2.4);
            curtainLeftRef.current.style.transform = `translate3d(${txL.toFixed(2)}%, 0, 0) scaleX(${sx.toFixed(3)})`;
            curtainRightRef.current.style.transform = `translate3d(${txR.toFixed(2)}%, 0, 0) scaleX(${sx.toFixed(3)})`;
          }
        }
      }

      // STORY COPY BEATS (clean opacity & subtle vertical drift, strictly clear of wipes)
      const applyBeat = (el: HTMLDivElement | null, op: number) => {
        if (!el) return;
        el.style.opacity = op.toFixed(3);
        el.style.visibility = op > 0.02 ? 'visible' : 'hidden';
        if (op > 0.5) el.classList.add('is-interactive');
        else el.classList.remove('is-interactive');
      };

      applyBeat(beat2Ref.current, beatEnvelope(p, 0.215, 0.25, 0.34, 0.375));
      applyBeat(beat3Ref.current, beatEnvelope(p, 0.435, 0.47, 0.565, 0.6));
      applyBeat(beat4Ref.current, beatEnvelope(p, 0.665, 0.7, 0.78, 0.81));
      applyBeat(beat5Ref.current, beatEnvelope(p, 0.915, 0.95, 1.05, 1.1));
    };

    const handleScroll = () => {
      if (qaFixedP !== null) return;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetP = clamp(window.scrollY / maxScroll, 0, 1);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (disableMotion || coarsePointer) return;
      pointerTargetX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerTargetY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    // Immediate initial render
    if (qaFixedP !== null) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo(0, Math.round(qaFixedP * maxScroll));
      currentP = qaFixedP;
      targetP = qaFixedP;
    } else {
      handleScroll();
      currentP = targetP;
    }
    applyFrame(currentP, 0, 0);

    // Boot loader gated strictly on Beat-0 visible images + fonts (never blocking on offscreen scenes)
    const beat0Imgs = [s1SceneRef.current, s1MidRef.current, s1NearRef.current].filter(
      Boolean,
    ) as HTMLImageElement[];

    let booted = false;
    const finishBoot = async () => {
      if (booted) return;
      booted = true;
      setLoaderHidden(true);

      // Warm-decode offscreen 4K scenes gently after Beat 0 boots
      const offscreenImgs = [
        s2SceneRef.current,
        s2MidRef.current,
        s2NearRef.current,
        s3SceneRef.current,
        s3MidRef.current,
        s3NearRef.current,
        s4SceneRef.current,
        s4MidRef.current,
        s4NearRef.current,
        s5SceneRef.current,
        s5MidRef.current,
        wipeColRef.current,
        curtainLeftRef.current,
        curtainRightRef.current,
      ];
      offscreenImgs.forEach((img) => {
        if (img && typeof img.decode === 'function') {
          void img.decode().catch(() => {});
        }
      });

      if (qaScreenshot) {
        await document.fonts.ready;
        applyFrame(currentP, 0, 0);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            collectQaBoxes();
            document.body.id = 'screenshot-ready';
          });
        });
      }
    };

    const checkBeat0Ready = () => {
      if (beat0Imgs.every((img) => img.complete && img.naturalWidth > 0)) {
        void finishBoot();
      }
    };

    beat0Imgs.forEach((img) => {
      img.addEventListener('load', checkBeat0Ready, { once: true });
      img.addEventListener('error', checkBeat0Ready, { once: true });
    });
    checkBeat0Ready();
    const safetyTimer = window.setTimeout(() => void finishBoot(), 2400);

    const tick = () => {
      if (!disableMotion) {
        currentP += (targetP - currentP) * 0.14;
        if (Math.abs(targetP - currentP) < 0.0001) currentP = targetP;
        pointerX += (pointerTargetX - pointerX) * 0.08;
        pointerY += (pointerTargetY - pointerY) * 0.08;
      } else {
        currentP = targetP;
        pointerX = 0;
        pointerY = 0;
      }
      applyFrame(currentP, pointerX, pointerY);
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.clearTimeout(safetyTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [qaFixedP, qaReduced, qaScreenshot]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative w-full">
      {/* Boot loader (instantly hidden in ?screenshot=1 once ready) */}
      {!loaderHidden && (
        <div
          id="stage-loader"
          style={qaScreenshot ? { display: 'none' } : undefined}
          className="fixed inset-0 z-90 flex flex-col items-center justify-center bg-[#120e0b] text-[#f4ede1]"
        >
          <div className="font-display text-3xl font-bold tracking-[0.22em] text-[#f4ede1]">音枢</div>
          <div className="font-latin mt-2 text-xs tracking-[0.35em] text-[#d4a853] uppercase">
            OpusCore Conservatory
          </div>
        </div>
      )}

      {/* Minimal bar-free corner chrome: strictly hidden & inert at p = 0 */}
      <header
        ref={headerRef}
        className={`corner-chrome ${headerVisible ? 'is-visible' : ''}`}
        aria-hidden={!headerVisible}
        {...(!headerVisible ? ({ inert: '' } as Record<string, string>) : {})}
      >
        <button
          type="button"
          onClick={scrollToTop}
          data-qa-text="nav-wordmark"
          className={`font-display cursor-pointer text-xl font-bold tracking-[0.2em] transition-colors ${
            isLightChrome
              ? 'text-[#1b140f] hover:text-[#6b4423]'
              : 'text-[#f5eee2] hover:text-[#e4c686]'
          }`}
        >
          音枢
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onEnterLab('talent')}
            data-qa-text="nav-cta-outline"
            className="cursor-pointer rounded-sm border border-[#e4c686]/65 bg-[#16110d]/72 px-4 py-2 text-xs font-medium tracking-[0.12em] text-[#f5eee2] backdrop-blur-sm transition hover:border-[#f5eee2] hover:bg-[#1e1712]"
          >
            家长中心
          </button>
          <button
            type="button"
            onClick={() => onEnterLab('course')}
            data-qa-text="nav-cta-primary"
            className="cursor-pointer rounded-sm bg-[#d4a853] px-4 py-2 text-xs font-bold tracking-[0.12em] text-[#17110c] transition hover:bg-[#e4be70]"
          >
            孩子开始上课
          </button>
        </div>
      </header>

      {/* Fixed 2.5D Multi-Plane Parallax Stage */}
      <div className="parallax-stage" aria-label="音枢九年专业音乐素养五幕艺术长卷">
        <div className="stage-frame-16x9">
          {/* SCENE 1: Recital Hall Opening Cover (3 Planes + Z-Sandwiched Monumental Title) */}
          <div ref={s1Ref} className="scene-group" style={{ zIndex: 10 }}>
            <img
              ref={s1SceneRef}
              src="/assets/layers/s1-scene-3840.webp"
              alt="木质音乐学院独奏厅全景"
              className="scene-layer"
              style={{ zIndex: 10 }}
            />

            {/* Monumental Z-Sandwiched Title behind Piano Lid (z:30) and Cello Scroll (z:40) */}
            <div ref={s1TitleRef} className="cover-title-plane" style={{ zIndex: 20 }}>
              <h1 className="cover-monumental-title" data-qa-text="cover-title">
                音枢
              </h1>
              <div className="cover-latin-mark" data-qa-text="cover-latin">
                OpusCore Conservatory
              </div>
              <p className="cover-subline" data-qa-text="cover-subline">
                中国小初专业音乐素养与双轨升学课程
              </p>
            </div>

            <img
              ref={s1MidRef}
              src="/assets/layers/s1-mid-3840.webp"
              alt="前景乌木三角钢琴琴盖与谱架"
              className="scene-layer"
              style={{ zIndex: 30 }}
            />
            <img
              ref={s1NearRef}
              src="/assets/layers/s1-near-3840.webp"
              alt="近景桃花心木大提琴琴头与琴弓"
              className="scene-layer"
              style={{ zIndex: 40 }}
            />
          </div>

          {/* SCENE 2: Luthier's Acoustic Workshop (3 Planes) */}
          <div ref={s2Ref} className="scene-group" style={{ zIndex: 20 }}>
            <img
              ref={s2SceneRef}
              src="/assets/layers/s2-scene-3840.webp"
              alt="清晨侧光下的制琴师声学工坊与手工提琴"
              className="scene-layer"
              style={{ zIndex: 10 }}
            />
            <img
              ref={s2MidRef}
              src="/assets/layers/s2-mid-3840.webp"
              alt="前景手工提琴琴身与胡桃木托架"
              className="scene-layer"
              style={{ zIndex: 25 }}
            />
            <img
              ref={s2NearRef}
              src="/assets/layers/s2-near-3840.webp"
              alt="近景胡桃木机械节拍器与黄铜音叉"
              className="scene-layer"
              style={{ zIndex: 35 }}
            />
          </div>

          {/* SCENE 3: Heritage Conservatory Score Library (3 Planes) */}
          <div ref={s3Ref} className="scene-group" style={{ zIndex: 30 }}>
            <img
              ref={s3SceneRef}
              src="/assets/layers/s3-scene-3840.webp"
              alt="音乐学院古籍手稿总谱阅览室"
              className="scene-layer"
              style={{ zIndex: 10 }}
            />
            <img
              ref={s3MidRef}
              src="/assets/layers/s3-mid-3840.webp"
              alt="前景胡桃木铜谱架与展开的交响总谱"
              className="scene-layer"
              style={{ zIndex: 25 }}
            />
            <img
              ref={s3NearRef}
              src="/assets/layers/s3-near-3840.webp"
              alt="近景案头黄铜指挥棒与分规"
              className="scene-layer"
              style={{ zIndex: 35 }}
            />
          </div>

          {/* SCENE 4: Contemporary Chinese Rosewood Acoustic Chamber (3 Planes) */}
          <div ref={s4Ref} className="scene-group" style={{ zIndex: 40 }}>
            <img
              ref={s4SceneRef}
              src="/assets/layers/s4-scene-3840.webp"
              alt="东方胡桃木声学格栅雅室与庭院松影"
              className="scene-layer"
              style={{ zIndex: 10 }}
            />
            <img
              ref={s4MidRef}
              src="/assets/layers/s4-mid-3840.webp"
              alt="前景红木古筝雁柱与丝弦"
              className="scene-layer"
              style={{ zIndex: 25 }}
            />
            <img
              ref={s4NearRef}
              src="/assets/layers/s4-near-3840.webp"
              alt="近景红木花格与悬垂铜灯"
              className="scene-layer"
              style={{ zIndex: 35 }}
            />
          </div>

          {/* SCENE 5: Grand Concert Hall Finale (3 Planes with Parting Curtains) */}
          <div ref={s5Ref} className="scene-group" style={{ zIndex: 50 }}>
            <img
              ref={s5SceneRef}
              src="/assets/layers/s5-scene-3840.webp"
              alt="站在大音乐厅舞台中央望向环绕式包厢与声学穹顶"
              className="scene-layer"
              style={{ zIndex: 10 }}
            />
            <img
              ref={s5MidRef}
              src="/assets/layers/s5-mid-3840.webp"
              alt="前景交响乐指挥台木质谱架与黄铜护栏"
              className="scene-layer"
              style={{ zIndex: 25 }}
            />
          </div>

          {/* ONE-WAY WALNUT ACOUSTIC COLUMN WIPE (sits cleanly above Scenes 1-4) */}
          <img
            ref={wipeColRef}
            src="/assets/layers/wipe-column-3840.webp"
            alt=""
            aria-hidden="true"
            className="scene-layer"
            style={{ zIndex: 60, visibility: 'hidden' }}
          />

          {/* SYMMETRICAL PARTING BURGUNDY VELVET CURTAINS (Scene 4->5 barrier & Finale flanks) */}
          <img
            ref={curtainLeftRef}
            src="/assets/layers/s5-curtain-left-3840.webp"
            alt=""
            aria-hidden="true"
            className="scene-layer"
            style={{ zIndex: 62, visibility: 'hidden', transformOrigin: 'left center' }}
          />
          <img
            ref={curtainRightRef}
            src="/assets/layers/s5-curtain-right-3840.webp"
            alt=""
            aria-hidden="true"
            className="scene-layer"
            style={{ zIndex: 62, visibility: 'hidden', transformOrigin: 'right center' }}
          />
        </div>
      </div>

      {/* STORY BEATS (Anchored in verified calm copy pockets, zero eyebrows/kickers/em-dashes) */}

      {/* Beat 2: Sunlit cream plaster wall left -> Deep Espresso dark ink */}
      <section
        ref={beat2Ref}
        className="story-beat story-beat-left beat-light-cushion"
        aria-hidden={activeBeat !== 2}
      >
        <h2 className="story-headline text-[#1b140f]" data-qa-text="s2-headline">
          六岁到十四岁，听觉的黄金窗口
        </h2>
        <p className="story-body text-[#2d221a]" data-qa-text="s2-body">
          不靠琴声带唱，也不用模糊的乐感应付过去。从五线谱固定唱名到无伴奏零滑音起音，把每一次偏差精确到音分与毫秒。
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onEnterLab('course')}
            data-qa-text="s2-cta"
            className="cursor-pointer rounded-sm bg-[#1b140f] px-5 py-2.5 text-xs font-semibold tracking-[0.12em] text-[#f5eee2] transition hover:bg-[#33261d]"
          >
            试听一二年级 48 节互动课
          </button>
          <button
            type="button"
            onClick={() => onEnterLab('sight')}
            className="cursor-pointer rounded-sm border border-[#1b140f]/55 bg-transparent px-4 py-2.5 text-xs font-semibold tracking-[0.12em] text-[#1b140f] transition hover:bg-[#1b140f]/10"
          >
            打开 AI 视唱谱台
          </button>
        </div>
      </section>

      {/* Beat 3: Deep roasted-walnut library vault right -> Warm Parchment Ivory ink */}
      <section
        ref={beat3Ref}
        className="story-beat story-beat-right beat-soft-cushion"
        aria-hidden={activeBeat !== 3}
      >
        <h2 className="story-headline text-[#f5eee2]" data-qa-text="s3-headline">
          打开总谱，而不是写抒情小作文
        </h2>
        <p className="story-body text-[#e5dac9]" data-qa-text="s3-body">
          莫扎特的属调转调、巴赫的反向对位、春江花月夜的清角与变宫。学生在键盘与四声部沙盒里亲手验证大师为什么这样写。
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={() => onEnterLab('harmony')}
            data-qa-text="s3-cta"
            className="cursor-pointer rounded-sm border border-[#e4c686]/80 bg-[#17120e]/85 px-5 py-2.5 text-xs font-semibold tracking-[0.12em] text-[#f5eee2] transition hover:bg-[#d4a853] hover:text-[#17110c]"
          >
            进入和声与作品解剖室
          </button>
        </div>
      </section>

      {/* Beat 4: Shadowed walnut slatted acoustic wall left -> Warm Parchment Ivory ink */}
      <section
        ref={beat4Ref}
        className="story-beat story-beat-left beat-soft-cushion"
        aria-hidden={activeBeat !== 4}
      >
        <h2 className="story-headline text-[#f5eee2]" data-qa-text="s4-headline">
          文化课拔尖，更值得走专业音乐
        </h2>
        <p className="story-body text-[#e5dac9]" data-qa-text="s4-body">
          新艺考下文化课占比不低于百分之五十。用自适应训练把低效练琴压缩一半，初三稳超省统考满分区，高中手握普高与名校双通道。
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={() => onEnterLab('talent')}
            data-qa-text="s4-cta"
            className="cursor-pointer rounded-sm border border-[#e4c686]/80 bg-[#17120e]/85 px-5 py-2.5 text-xs font-semibold tracking-[0.12em] text-[#f5eee2] transition hover:bg-[#d4a853] hover:text-[#17110c]"
          >
            测算双轨路径与时间 ROI
          </button>
        </div>
      </section>

      {/* Beat 5: Centered Finale under dark walnut acoustic canopy */}
      <section
        ref={beat5Ref}
        className="story-beat story-beat-center beat-soft-cushion"
        aria-hidden={activeBeat !== 5}
      >
        <h2 className="story-headline text-[#f5eee2]" data-qa-text="s5-headline">
          专业，是对天赋最好的尊重
        </h2>
        <p className="story-body text-[#e5dac9]" data-qa-text="s5-body">
          涵盖小学一年级至初中九年级的通用素养底座与主项陪练体系。现在就可以在浏览器里实时试唱、听辨和声，并生成六维音乐认知评估。
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => onEnterLab('course')}
            data-qa-text="s5-cta-primary"
            className="cursor-pointer rounded-sm bg-[#d4a853] px-6 py-3 text-sm font-bold tracking-[0.12em] text-[#17110c] transition hover:bg-[#e5be70]"
          >
            进入孩子学习台（一二年级 48 课）
          </button>
          <button
            type="button"
            onClick={() => onEnterLab('talent')}
            data-qa-text="s5-cta-secondary"
            className="cursor-pointer rounded-sm border border-[#e4c686]/75 bg-[#17120e]/85 px-6 py-3 text-sm font-medium tracking-[0.12em] text-[#f5eee2] transition hover:border-[#f5eee2] hover:bg-[#231b15]"
          >
            进入家长评估与九年规划
          </button>
          <button
            type="button"
            onClick={() => dialogRef.current?.showModal()}
            className="cursor-pointer rounded-sm border border-[#e4c686]/35 bg-[#17120e]/65 px-4 py-3 text-xs font-medium tracking-[0.12em] text-[#d6cab8] transition hover:border-[#e4c686] hover:text-[#f5eee2]"
          >
            速览培养大纲
          </button>
        </div>
      </section>

      {/* Scroll Height Spacer driving the 5-scene 2.5D timeline */}
      <div className="parallax-spacer" aria-hidden="true" />

      {/* Native <dialog> Conservatory Curriculum Monograph Modal */}
      <dialog ref={dialogRef} className="conservatory-dialog">
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#d4a853]/25 pb-4">
            <div>
              <h3 className="font-display text-2xl font-bold text-[#f5eee2]">音枢九年一贯制培养体系</h3>
              <p className="mt-1 text-sm text-[#c2b5a3]">
                小学统一天赋筛查与筑基，初中按数据量化分流为专业附中轨与体制内学霸双修轨。
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="cursor-pointer rounded-sm border border-[#d4a853]/35 px-3 py-1.5 text-xs text-[#e5dac9] hover:border-[#d4a853]"
            >
              关闭
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#d4a853]/25 bg-[#120e0b] p-4">
              <div className="font-display text-base font-bold text-[#e4c686]">小学统一筑基（一至六年级）</div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#d6cab8]">
                坚持五线谱固定调识谱与首调功能双脑并行。四年级设附小选拔冲刺窗，六年级覆盖省统考九成核心考点，并输出六维认知评估报告。
              </p>
            </div>
            <div className="rounded-lg border border-[#d4a853]/25 bg-[#120e0b] p-4">
              <div className="font-display text-base font-bold text-[#e4c686]">初中双轨分流（七至九年级）</div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#d6cab8]">
                专业附中轨对标央音与上音附中 A/B 级（二声部听写与四声部连接）；学霸双修轨每周仅需 3.5 到 4.5 小时，初三达成省统考 120% 冗余。
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold tracking-wider text-[#d4a853]">五大核心学科支柱</div>
            <div className="grid gap-2">
              {graph.meta.corePillars.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 rounded-md border border-[#d4a853]/15 bg-[#120e0b]/80 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-semibold text-[#f5eee2]">{p.name}</span>
                  <span className="text-[#b8aa97]">{p.antiFluffNote}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#d4a853]/20 pt-4">
            <button
              type="button"
              onClick={() => {
                dialogRef.current?.close();
                onEnterLab('curriculum');
              }}
              className="cursor-pointer rounded-sm bg-[#d4a853] px-5 py-2.5 text-xs font-bold tracking-[0.12em] text-[#17110c] hover:bg-[#e5be70]"
            >
              在声学实验室查看完整九年图谱
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
