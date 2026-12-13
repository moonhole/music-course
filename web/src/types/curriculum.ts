export interface PillarSpec {
  earTraining: string;
  sightSinging: string;
  theoryAndHarmony: string;
  keyboardHarmony: string;
  scoreAnatomy: string;
}

export interface TrackSpec {
  label: string;
  weeklyTotalHours: number;
  provincialUnifiedExamPct: number;
  ccomBenchmark: string;
  shcmBenchmark: string;
  maxAccidentals: number;
  sightSingingRange: string;
  focusSummary: string;
  pillars: PillarSpec;
}

export interface GradeNode {
  id: string;
  gradeNumber: number;
  title: string;
  stage: string;
  ageRange: string;
  phaseBadge: string;
  weeklyHours: {
    aiMicroDrill: number;
    deepSeminar: number;
    majorLinkage: number;
    total: number;
  };
  examParams: {
    maxAccidentals: number;
    modes: string[];
    sightSingingRange: string;
    rhythmComplexity: string;
    intervalsAndChords: string;
  };
  benchmarks: {
    provincialUnifiedExamPct: number;
    ccomBenchmark: string;
    shcmBenchmark: string;
  };
  pillars: PillarSpec;
  dualTrack?: {
    trackA: TrackSpec;
    trackB: TrackSpec;
  };
}

export interface CurriculumGraph {
  meta: {
    name: string;
    subtitle: string;
    version: string;
    targetRegion: string;
    solfegeSystem: string;
    corePillars: Array<{
      id: keyof PillarSpec;
      name: string;
      en: string;
      antiFluffNote: string;
    }>;
  };
  policyContext: {
    reformYear: string;
    cultureWeightMinPct: number;
    undergradCultureLineRatio: number;
    unifiedExamSpec: {
      dictationRange: string;
      sightSingingRange: string;
      maxAccidentals: number;
      modes: string[];
      chords: string[];
      format: string;
    };
  };
  grades: GradeNode[];
}

export type TrackChoice = 'trackA' | 'trackB';

export interface StudentTelemetry {
  sightSingingRmsCents: number | null;
  sightSingingGlideRate: number | null;
  sightSingingOnsetMs: number | null;
  sightSingingAttempts: number;
  earAccuracyPct: number | null;
  earTotalAnswered: number;
  earMasteryAvg: number | null;
  harmonyExperimentsRun: number;
}

export interface TalentRadarScores {
  pitchDiscrimination: number; // 音高辨别力
  auditoryMemory: number;      // 听觉工作记忆
  rhythmicPrecision: number;   // 微时值节奏稳态
  harmonicSyntax: number;      // 和声与调式语法
  audiationTransfer: number;   // 内听觉视唱转化
  structuralAnalysis: number;  // 结构分析与迁移
}
