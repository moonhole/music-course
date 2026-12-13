export type VoicePersonaId = 'xiaoxiao' | 'yunxi';

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

export interface TrackManifest {
  beatId: number;
  url: string;
  durationSec: number;
  cues: SubtitleCue[];
}

export interface VoiceManifest {
  id: VoicePersonaId;
  label: string;
  edgeVoice: string;
  tracks: TrackManifest[];
}

export interface EpisodeAudioManifest {
  episode: string;
  engine: string;
  voices: Record<VoicePersonaId, VoiceManifest>;
}

export const VOICE_PERSONA_META: Array<{
  id: VoicePersonaId;
  shortName: string;
  badge: string;
  desc: string;
}> = [
  {
    id: 'xiaoxiao',
    shortName: '林汐老师',
    badge: 'Azure Neural 温润女声',
    desc: '亲切细腻、节奏舒缓，适合低龄启蒙引导',
  },
  {
    id: 'yunxi',
    shortName: '沈砚老师',
    badge: 'Azure Neural 清朗男声',
    desc: '声线沉稳清晰，适合声学逻辑与演示讲解',
  },
];

export type Grade1EpisodeKey =
  | 'ep01' | 'ep02' | 'ep03' | 'ep04' | 'ep05' | 'ep06'
  | 'ep07' | 'ep08' | 'ep09' | 'ep10' | 'ep11' | 'ep12'
  | 'ep13' | 'ep14' | 'ep15' | 'ep16' | 'ep17' | 'ep18'
  | 'ep19' | 'ep20' | 'ep21' | 'ep22' | 'ep23' | 'ep24';

export type Grade2EpisodeKey =
  | 'g2-ep01' | 'g2-ep02' | 'g2-ep03' | 'g2-ep04' | 'g2-ep05' | 'g2-ep06'
  | 'g2-ep07' | 'g2-ep08' | 'g2-ep09' | 'g2-ep10' | 'g2-ep11' | 'g2-ep12'
  | 'g2-ep13' | 'g2-ep14' | 'g2-ep15' | 'g2-ep16' | 'g2-ep17' | 'g2-ep18'
  | 'g2-ep19' | 'g2-ep20' | 'g2-ep21' | 'g2-ep22' | 'g2-ep23' | 'g2-ep24';

export type EpisodeAudioKey = Grade1EpisodeKey | Grade2EpisodeKey;

export function buildBeatAudioUrl(
  voiceId: VoicePersonaId,
  beatId: number,
  episode: EpisodeAudioKey = 'ep01',
): string {
  return `/assets/audio/${episode}/${voiceId}/beat-${beatId}.mp3`;
}

export function buildEpisodeManifestUrl(episode: EpisodeAudioKey): string {
  return `/assets/audio/${episode}/manifest.json`;
}

/**
 * Given ordered sentence cues and current playback time (seconds),
 * returns the index of the currently active sentence (or -1 if none).
 * Holds the most recently started sentence across tiny inter-sentence pauses
 * so cinema subtitles never flicker blank.
 */
export function getActiveCueIndex(cues: SubtitleCue[], currentTimeSec: number): number {
  if (!cues.length || currentTimeSec < 0) return -1;
  let active = 0;
  for (let i = 0; i < cues.length; i += 1) {
    if (currentTimeSec >= cues[i].start - 0.08) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

export function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Converts spoken-friendly Mandarin pronunciation forms back into
 * crisp conservatory notation for on-screen cinema subtitles.
 */
export function formatMusicalSubtitle(spokenText: string): string {
  return spokenText
    .replace(/二百六十一点六赫兹/g, '261.6 Hz')
    .replace(/三百九十二点零赫兹/g, '392.0 Hz')
    .replace(/三百九十二赫兹/g, '392.0 Hz')
    .replace(/五百二十三点三赫兹/g, '523.3 Hz')
    .replace(/百分之六十六点七/g, '66.7%')
    .replace(/百分之五十/g, '50%')
    .replace(/百分之七十五/g, '75%')
    .replace(/一百二十毫秒/g, '120ms')
    .replace(/三比二/g, '3:2')
    .replace(/五比四/g, '5:4')
    .replace(/二比一/g, '2:1')
    .replace(/三分之二/g, '2/3')
    .replace(/二四拍/g, '2/4 拍')
    .replace(/三四拍/g, '3/4 拍')
    .replace(/四四拍/g, '4/4 拍')
    .replace(/四比三/g, '4:3')
    .replace(/四加四/g, '4+4')
    .replace(/宫商角徵羽/g, '宫·商·角·徵·羽')
    .replace(/米发/g, 'Mi–Fa')
    .replace(/西多/g, 'Si–Do')
    .replace(/标准中央多/g, '标准中央 Do (c1)')
    .replace(/中央多，也就是小字一组\s*C/g, '中央 c1（Do）')
    .replace(/中央多、来、米、发、梭/g, 'c1 (Do)–d1 (Re)–e1 (Mi)–f1 (Fa)–g1 (Sol)')
    .replace(/中央多、来、米、梭/g, 'c1 (Do)、d1 (Re)、e1 (Mi)、g1 (Sol)')
    .replace(/中央多、来、米/g, 'c1 (Do)、d1 (Re)、e1 (Mi)')
    .replace(/中央多、米、梭/g, 'c1 (Do)–e1 (Mi)–g1 (Sol)')
    .replace(/中央多/g, '中央 Do (c1)')
    .replace(/第二线梭/g, '第二线 g1 (Sol)')
    .replace(/第一间发/g, '第一间 f1 (Fa)');
}

