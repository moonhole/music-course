import { centsBetweenFreqAndMidi, freqToMidi, midiToFreq } from './musicTheory';

export interface PitchDetectionResult {
  frequency: number;
  midi: number;
  confidence: number; // 0 to 1
}

/**
 * Pure TypeScript YIN Fundamental Frequency Estimator
 * (de Cheveigné & Kawahara, 2002) with parabolic sub-sample interpolation.
 */
export function detectPitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  options?: {
    minFreq?: number;
    maxFreq?: number;
    threshold?: number;
    rmsMin?: number;
  },
): PitchDetectionResult | null {
  const minFreq = options?.minFreq ?? 80;
  const maxFreq = options?.maxFreq ?? 1100;
  const threshold = options?.threshold ?? 0.15;
  const rmsMin = options?.rmsMin ?? 0.012;

  // 1. Silence gate via RMS
  let sumSq = 0;
  for (let i = 0; i < buffer.length; i++) {
    sumSq += buffer[i] * buffer[i];
  }
  const rms = Math.sqrt(sumSq / buffer.length);
  if (rms < rmsMin) return null;

  const halfLen = Math.floor(buffer.length / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxTau = Math.min(halfLen - 2, Math.ceil(sampleRate / minFreq));
  if (maxTau <= minTau) return null;

  // 2. Difference function d(tau)
  const diff = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let j = 0; j < halfLen; j++) {
      const delta = buffer[j] - buffer[j + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  // 3. Cumulative Mean Normalized Difference Function d'(tau)
  const cmndf = new Float32Array(maxTau + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // 4. Absolute threshold search -> descend to local minimum
  let bestTau = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 <= maxTau && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  // Fallback to global minimum if weak harmonic clarity
  if (bestTau === -1) {
    let minVal = Infinity;
    for (let tau = minTau; tau <= maxTau; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (minVal > 0.35 || bestTau === -1) return null;
  }

  // 5. Parabolic interpolation around bestTau (minimum of parabola through (-1,s0),(0,s1),(1,s2))
  let refinedTau = bestTau;
  if (bestTau > 1 && bestTau < maxTau) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * (s0 + s2 - 2 * s1);
    if (Math.abs(denom) > 1e-8) {
      refinedTau = bestTau + (s0 - s2) / denom;
    }
  }

  const frequency = sampleRate / refinedTau;
  if (frequency < minFreq || frequency > maxFreq) return null;

  return {
    frequency,
    midi: freqToMidi(frequency),
    confidence: Math.max(0, Math.min(1, 1 - cmndf[bestTau])),
  };
}

export interface TargetNoteSpec {
  index: number;
  midi: number;
  startSec: number;
  durationSec: number;
  measure: number;
}

export interface PitchFrame {
  timeSec: number;
  frequency: number;
  midi: number;
  confidence: number;
}

export interface NoteEvaluation {
  noteIndex: number;
  measure: number;
  targetMidi: number;
  steadyCentsError: number;
  attackCentsError: number;
  glideDetected: boolean;
  onsetDelayMs: number;
  voicedCoverage: number;
  status: 'accurate' | 'warning' | 'error' | 'missed';
}

export interface SightSingingReport {
  overallScore: number;
  rmsCentsError: number;
  glideCount: number;
  glideRatePct: number;
  avgAbsOnsetMs: number;
  noteEvaluations: NoteEvaluation[];
  prescriptions: string[];
  gradeRating: string;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Evaluates a recorded or simulated vocal sight-singing take against target melody notes,
 * explicitly detecting attack glides ("滑音起音") and micro-timing deviations.
 */
export function evaluateSightSingingTake(
  targets: TargetNoteSpec[],
  frames: PitchFrame[],
): SightSingingReport {
  const noteEvaluations: NoteEvaluation[] = [];
  let sqCentsSum = 0;
  let voicedNotes = 0;
  let glideCount = 0;
  let absOnsetSum = 0;

  for (const target of targets) {
    // Never bleed into previous note's sustained tail; allow slight pre-attack only on the opening note
    const winStart = target.index === 0 ? target.startSec - 0.05 : target.startSec;
    const winEnd = target.startSec + target.durationSec - 0.02;
    const noteFrames = frames.filter(
      (f) => f.timeSec >= winStart && f.timeSec <= winEnd && f.confidence >= 0.55,
    );

    if (noteFrames.length < 2) {
      noteEvaluations.push({
        noteIndex: target.index,
        measure: target.measure,
        targetMidi: target.midi,
        steadyCentsError: 0,
        attackCentsError: 0,
        glideDetected: false,
        onsetDelayMs: 0,
        voicedCoverage: 0,
        status: 'missed',
      });
      continue;
    }

    voicedNotes++;
    const firstTime = noteFrames[0].timeSec;
    const onsetDelayMs = Math.round((firstTime - target.startSec) * 1000);
    absOnsetSum += Math.abs(onsetDelayMs);

    const centsSeries = noteFrames.map((f) => centsBetweenFreqAndMidi(f.frequency, target.midi));
    const attackEndSec = firstTime + Math.min(0.14, target.durationSec * 0.32);
    const attackCents = noteFrames
      .filter((f) => f.timeSec <= attackEndSec)
      .map((f) => centsBetweenFreqAndMidi(f.frequency, target.midi));

    const steadyStartIdx = Math.floor(centsSeries.length * 0.3);
    const steadyEndIdx = Math.max(steadyStartIdx + 1, Math.floor(centsSeries.length * 0.88));
    const steadySlice = centsSeries.slice(steadyStartIdx, steadyEndIdx);

    const steadyCentsError = Math.round(median(steadySlice));
    const attackCentsError = Math.round(attackCents.length > 0 ? attackCents[0] : steadyCentsError);

    // Attack Glide Detector: starts >=35 cents off, stabilizes within 25 cents, moved >=22 cents toward target
    const glideDetected =
      Math.abs(attackCentsError) >= 35 &&
      Math.abs(steadyCentsError) <= 25 &&
      Math.abs(attackCentsError) - Math.abs(steadyCentsError) >= 22;

    if (glideDetected) glideCount++;
    sqCentsSum += steadyCentsError * steadyCentsError;

    const absErr = Math.abs(steadyCentsError);
    let status: NoteEvaluation['status'] = 'accurate';
    if (absErr > 35) status = 'error';
    else if (absErr > 16 || glideDetected) status = 'warning';

    const voicedDuration = noteFrames[noteFrames.length - 1].timeSec - firstTime;
    const voicedCoverage = Math.min(1, voicedDuration / Math.max(0.1, target.durationSec));

    noteEvaluations.push({
      noteIndex: target.index,
      measure: target.measure,
      targetMidi: target.midi,
      steadyCentsError,
      attackCentsError,
      glideDetected,
      onsetDelayMs,
      voicedCoverage,
      status,
    });
  }

  const rmsCentsError = voicedNotes > 0 ? Math.round(Math.sqrt(sqCentsSum / voicedNotes)) : 0;
  const glideRatePct = targets.length > 0 ? Math.round((glideCount / targets.length) * 100) : 0;
  const avgAbsOnsetMs = voicedNotes > 0 ? Math.round(absOnsetSum / voicedNotes) : 0;

  // Compute strict conservatory score (0-100)
  const missedCount = targets.length - voicedNotes;
  const pitchPenalty = Math.min(45, rmsCentsError * 1.15);
  const glidePenalty = Math.min(20, glideCount * 6.5);
  const timingPenalty = Math.min(18, Math.max(0, avgAbsOnsetMs - 25) * 0.16);
  const missedPenalty = missedCount * (60 / Math.max(1, targets.length));
  const overallScore = Math.max(
    0,
    Math.min(100, Math.round(100 - pitchPenalty - glidePenalty - timingPenalty - missedPenalty)),
  );

  // Generate hardcore diagnostic prescriptions
  const prescriptions: string[] = [];
  if (missedCount > 0) {
    prescriptions.push(`有 ${missedCount} 个音符未检测到稳定发声，请检查气息连续性与麦克风收音电平。`);
  }
  if (glideCount > 0) {
    const glideMeasures = [...new Set(noteEvaluations.filter((e) => e.glideDetected).map((e) => `第${e.measure}小节`))].join('、');
    prescriptions.push(
      `【起音滑音红牌预警】${glideMeasures} 出现先偏音再滑入目标音现象（央/上音附中与省统考重点扣分项）。处方：发声前强制默唱 0.5 秒建立内听觉，再干脆吐字起音。`,
    );
  }
  const worstNote = [...noteEvaluations]
    .filter((e) => e.status !== 'missed')
    .sort((a, b) => Math.abs(b.steadyCentsError) - Math.abs(a.steadyCentsError))[0];
  if (worstNote && Math.abs(worstNote.steadyCentsError) > 18) {
    const dir = worstNote.steadyCentsError > 0 ? '偏高' : '偏低';
    prescriptions.push(
      `【最大音准偏差】第 ${worstNote.measure} 小节第 ${worstNote.noteIndex + 1} 音稳态${dir} ${Math.abs(worstNote.steadyCentsError)} 音分。建议回到自适应练耳室针对相邻音程进行 5 组搭桥构唱微练。`,
    );
  }
  if (avgAbsOnsetMs > 60) {
    prescriptions.push(`【节拍微时值】平均起拍误差 ${avgAbsOnsetMs}ms，建议放慢 BPM 15% 并强化右手标准划拍与发声同步。`);
  }
  if (prescriptions.length === 0) {
    prescriptions.push('音准稳态、零滑音起音与微时值均达到省统考高分段 / 附中 B 级优秀标准，建议升阶至多升降号或民族七声谱例挑战！');
  }

  let gradeRating = '需强化筑基';
  if (overallScore >= 90 && rmsCentsError <= 14 && glideCount === 0) {
    gradeRating = '附中 B 级 / 省统考满分区';
  } else if (overallScore >= 80 && rmsCentsError <= 20) {
    gradeRating = '省统考高分段达标';
  } else if (overallScore >= 68) {
    gradeRating = '省统考合格线附近';
  }

  return {
    overallScore,
    rmsCentsError,
    glideCount,
    glideRatePct,
    avgAbsOnsetMs,
    noteEvaluations,
    prescriptions,
    gradeRating,
  };
}

/**
 * Generates deterministic synthetic vocal pitch tracks so users without a microphone
 * can immediately experience and verify the full acoustic DSP diagnostic pipeline.
 */
export function generateSimulatedVocalTake(
  targets: TargetNoteSpec[],
  scenario: 'accurate' | 'glide_habit' | 'leap_flat',
): PitchFrame[] {
  const frames: PitchFrame[] = [];
  const dt = 0.025; // 40 Hz frame rate

  targets.forEach((target, idx) => {
    const prevMidi = idx > 0 ? targets[idx - 1].midi : target.midi;
    const isUpLeap = target.midi - prevMidi >= 4;
    const onsetShift =
      scenario === 'accurate' ? 0.015 : scenario === 'glide_habit' ? 0.032 : 0.055;

    for (let t = onsetShift; t < target.durationSec - 0.04; t += dt) {
      let centsOffset = Math.sin(t * 22 + idx) * 4.5; // natural vocal micro-vibrato

      if (scenario === 'accurate') {
        centsOffset += (idx % 2 === 0 ? 5 : -6);
      } else if (scenario === 'glide_habit') {
        // Trigger strong classic scoop-up glide on notes 2, 5, 8 (0-based 1, 4, 7)
        if (idx === 1 || idx === 4 || idx === 7) {
          if (t < 0.16) {
            const ratio = Math.min(1, (t - onsetShift) / 0.13);
            centsOffset += -62 * (1 - ratio) - 8;
          } else {
            centsOffset += -9;
          }
        } else {
          centsOffset += -7;
        }
      } else if (scenario === 'leap_flat') {
        if (isUpLeap || idx === 3 || idx === 6) {
          centsOffset += -38; // systematically flat on upward leaps
        } else {
          centsOffset += 12;
        }
      }

      const freq = midiToFreq(target.midi) * Math.pow(2, centsOffset / 1200);
      frames.push({
        timeSec: Number((target.startSec + t).toFixed(3)),
        frequency: freq,
        midi: freqToMidi(freq),
        confidence: 0.94,
      });
    }
  });

  return frames;
}
