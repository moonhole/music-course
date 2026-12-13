import { describe, expect, it } from 'vitest';
import rawGraph from '@data/curriculum-graph.json';
import type { CurriculumGraph } from '../../types/curriculum';

const graph = rawGraph as unknown as CurriculumGraph;

describe('curriculum-graph.json Single Source of Truth integrity', () => {
  it('contains exactly 9 ordered grades G1 through G9', () => {
    expect(graph.grades).toHaveLength(9);
    graph.grades.forEach((g, idx) => {
      expect(g.gradeNumber).toBe(idx + 1);
      expect(g.id).toBe(`G${idx + 1}`);
    });
  });

  it('has complete dual-track definitions for middle school G7-G9', () => {
    const middleGrades = graph.grades.filter((g) => g.gradeNumber >= 7);
    expect(middleGrades).toHaveLength(3);
    for (const g of middleGrades) {
      expect(g.dualTrack).toBeDefined();
      expect(g.dualTrack!.trackA.weeklyTotalHours).toBeGreaterThan(g.dualTrack!.trackB.weeklyTotalHours);
      expect(g.dualTrack!.trackA.provincialUnifiedExamPct).toBeGreaterThan(
        g.dualTrack!.trackB.provincialUnifiedExamPct,
      );
      expect(g.dualTrack!.trackB.pillars.earTraining.length).toBeGreaterThan(10);
      expect(g.dualTrack!.trackA.pillars.scoreAnatomy.length).toBeGreaterThan(10);
    }
  });

  it('progresses provincial unified exam coverage monotonically and exceeds 100% by G8', () => {
    let prev = 0;
    for (const g of graph.grades) {
      const pct = g.dualTrack
        ? g.dualTrack.trackB.provincialUnifiedExamPct
        : g.benchmarks.provincialUnifiedExamPct;
      expect(pct).toBeGreaterThan(prev);
      prev = pct;
    }
    const g8 = graph.grades.find((g) => g.id === 'G8')!;
    expect(g8.dualTrack!.trackB.provincialUnifiedExamPct).toBeGreaterThanOrEqual(105);
  });
});
