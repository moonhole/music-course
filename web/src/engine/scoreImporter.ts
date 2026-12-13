import { midiToNoteName } from './musicTheory';
import {
  GUITAR_OPEN_MIDI,
  PIANO_MAX_MIDI,
  PIANO_MIN_MIDI,
  solvePianoFingering,
  solveViolinFingering,
  type GuitarLeftFinger,
  type GuitarNoteEvent,
  type GuitarRightFinger,
  type InstrumentMode,
  type PianoFinger,
  type PianoHand,
  type PianoNoteEvent,
  type TeacherScoreProgram,
  type ViolinArticulation,
  type ViolinBowDirection,
  type ViolinInputNote,
  type ViolinLeftFinger,
  type ViolinString,
} from './teacherPlayerEngine';

// ============================================================================
// 1. UNIFIED PARSED SCORE DOCUMENT IR (MIDI & MusicXML -> Common Score Model)
// ============================================================================

export interface ParsedScoreNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number; // 0.2 .. 1.0
  trackIndex: number;
  staff?: 1 | 2;
  voice?: string;
  fingeringHint?: number;
  stringHint?: number;
  bowHint?: ViolinBowDirection;
  slurGroup?: string;
  articulation?: ViolinArticulation;
}

export interface ParsedTrackInfo {
  index: number;
  name: string;
  noteCount: number;
  avgMidi: number;
}

export interface ParsedScoreDocument {
  title: string;
  composer?: string;
  sourceFormat: 'midi' | 'musicxml';
  fileName: string;
  bpm: number;
  timeSignature: [number, number];
  totalBeats: number;
  trackCount: number;
  tracks: ParsedTrackInfo[];
  notes: ParsedScoreNote[];
  warnings: string[];
}

const MAX_IMPORTED_NOTES = 220;

// ============================================================================
// 2. STANDARD MIDI FILE (SMF TYPE 0 & TYPE 1) ZERO-DEPENDENCY BINARY PARSER
// ============================================================================

function readAscii(view: DataView, offset: number, len: number): string {
  let s = '';
  for (let i = 0; i < len && offset + i < view.byteLength; i += 1) {
    s += String.fromCharCode(view.getUint8(offset + i));
  }
  return s;
}

function readVlq(bytes: Uint8Array, startOffset: number, limit: number): { value: number; nextOffset: number } {
  let value = 0;
  let offset = startOffset;
  for (let i = 0; i < 4 && offset < limit; i += 1) {
    const b = bytes[offset++];
    value = (value << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return { value, nextOffset: offset };
}

function decodeUtf8Bytes(bytes: Uint8Array, start: number, len: number): string {
  const slice = bytes.subarray(start, Math.min(bytes.length, start + len));
  try {
    return new TextDecoder('utf-8').decode(slice).replace(/\0/g, '').trim();
  } catch {
    return Array.from(slice)
      .map((c) => String.fromCharCode(c))
      .join('')
      .trim();
  }
}

export function parseMidiBuffer(buffer: ArrayBuffer, fileName = 'imported.mid'): ParsedScoreDocument {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const warnings: string[] = [];

  if (bytes.byteLength < 14 || readAscii(view, 0, 4) !== 'MThd') {
    throw new Error('无效的 MIDI 文件：缺少标准 MThd 文件头');
  }

  const headerLen = view.getUint32(4, false);
  const format = view.getUint16(8, false);
  const trackCount = view.getUint16(10, false);
  const rawDivision = view.getUint16(12, false);

  if ((rawDivision & 0x8000) !== 0) {
    throw new Error('暂不支持 SMPTE 时间码格式的 MIDI 文件，请导出为标准 PPQ（每拍脉冲数）格式');
  }
  const ppq = Math.max(24, rawDivision);

  let bpm = 96;
  let timeSignature: [number, number] = [4, 4];
  let detectedTitle = fileName.replace(/\.(mid|midi)$/i, '');

  const rawNotes: ParsedScoreNote[] = [];
  const tracks: ParsedTrackInfo[] = [];

  let offset = 8 + headerLen;
  let trackIdx = 0;

  while (offset + 8 <= bytes.byteLength && trackIdx < Math.max(1, trackCount)) {
    const chunkId = readAscii(view, offset, 4);
    const chunkLen = view.getUint32(offset + 4, false);
    const chunkStart = offset + 8;
    const chunkEnd = Math.min(bytes.byteLength, chunkStart + chunkLen);
    offset = chunkEnd;

    if (chunkId !== 'MTrk') continue;

    let pos = chunkStart;
    let absTicks = 0;
    let runningStatus = 0;
    let trackName = `轨道 ${trackIdx + 1}`;
    let trackNoteCount = 0;
    let trackMidiSum = 0;

    // Active note-on stack keyed by `${channel}:${midi}`
    const openNotes = new Map<string, Array<{ startTick: number; velocity: number }>>();

    while (pos < chunkEnd) {
      const delta = readVlq(bytes, pos, chunkEnd);
      absTicks += delta.value;
      pos = delta.nextOffset;
      if (pos >= chunkEnd) break;

      let status = bytes[pos];
      if ((status & 0x80) !== 0) {
        pos += 1;
        if (status < 0xf0) runningStatus = status;
      } else {
        if (!runningStatus) break;
        status = runningStatus;
      }

      if (status === 0xff) {
        // Meta event
        if (pos >= chunkEnd) break;
        const metaType = bytes[pos++];
        const lenInfo = readVlq(bytes, pos, chunkEnd);
        pos = lenInfo.nextOffset;
        const dataEnd = Math.min(chunkEnd, pos + lenInfo.value);

        if (metaType === 0x03 && lenInfo.value > 0) {
          const name = decodeUtf8Bytes(bytes, pos, lenInfo.value);
          if (name) {
            trackName = name;
            if (trackIdx === 0 && detectedTitle === fileName.replace(/\.(mid|midi)$/i, '')) {
              detectedTitle = name;
            }
          }
        } else if (metaType === 0x51 && lenInfo.value === 3 && pos + 3 <= chunkEnd) {
          const usPerQuarter = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
          if (usPerQuarter > 0) {
            bpm = Math.max(40, Math.min(200, Math.round(60_000_000 / usPerQuarter)));
          }
        } else if (metaType === 0x58 && lenInfo.value >= 2 && pos + 2 <= chunkEnd) {
          const num = bytes[pos];
          const den = Math.pow(2, bytes[pos + 1]);
          if (num >= 1 && num <= 12 && den >= 2 && den <= 16) {
            timeSignature = [num, den];
          }
        } else if (metaType === 0x2f) {
          pos = dataEnd;
          break;
        }
        pos = dataEnd;
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx event
        const lenInfo = readVlq(bytes, pos, chunkEnd);
        pos = Math.min(chunkEnd, lenInfo.nextOffset + lenInfo.value);
      } else {
        const msgType = status & 0xf0;
        const channel = status & 0x0f;

        if (msgType === 0xc0 || msgType === 0xd0) {
          // 1 data byte
          pos = Math.min(chunkEnd, pos + 1);
        } else {
          // 2 data bytes
          if (pos + 2 > chunkEnd) break;
          const d1 = bytes[pos++];
          const d2 = bytes[pos++];

          // Ignore GM percussion channel 10 (index 9)
          if (channel === 9) continue;

          if (msgType === 0x90 && d2 > 0) {
            const key = `${channel}:${d1}`;
            const list = openNotes.get(key) ?? [];
            list.push({ startTick: absTicks, velocity: Math.max(0.25, Math.min(1, d2 / 127)) });
            openNotes.set(key, list);
          } else if (msgType === 0x80 || (msgType === 0x90 && d2 === 0)) {
            const key = `${channel}:${d1}`;
            const list = openNotes.get(key);
            if (list && list.length > 0) {
              const started = list.shift()!;
              const durTicks = Math.max(Math.round(ppq * 0.125), absTicks - started.startTick);
              rawNotes.push({
                midi: d1,
                startBeat: Number((started.startTick / ppq).toFixed(4)),
                durationBeats: Number(Math.max(0.125, Math.min(8, durTicks / ppq)).toFixed(4)),
                velocity: started.velocity,
                trackIndex: trackIdx,
              });
              trackNoteCount += 1;
              trackMidiSum += d1;
            }
          }
        }
      }
    }

    // Close any lingering un-released notes gracefully
    for (const [key, list] of openNotes.entries()) {
      const midi = Number(key.split(':')[1]);
      for (const started of list) {
        rawNotes.push({
          midi,
          startBeat: Number((started.startTick / ppq).toFixed(4)),
          durationBeats: 0.75,
          velocity: started.velocity,
          trackIndex: trackIdx,
        });
        trackNoteCount += 1;
        trackMidiSum += midi;
      }
    }

    if (trackNoteCount > 0) {
      tracks.push({
        index: trackIdx,
        name: trackName,
        noteCount: trackNoteCount,
        avgMidi: Number((trackMidiSum / trackNoteCount).toFixed(1)),
      });
    }
    trackIdx += 1;
  }

  if (rawNotes.length === 0) {
    throw new Error('该 MIDI 文件未检测到可演奏音高轨（可能仅包含打击乐或控制轨）');
  }

  rawNotes.sort((a, b) => a.startBeat - b.startBeat || b.midi - a.midi);

  // Normalize leading empty measures (>= 1 full bar of silence)
  const firstBeat = rawNotes[0].startBeat;
  const barBeats = timeSignature[0] * (4 / timeSignature[1]);
  const trimBars = Math.floor(firstBeat / Math.max(1, barBeats));
  const trimOffset = trimBars > 0 ? trimBars * barBeats : 0;

  let normalized = rawNotes.map((n) => ({
    ...n,
    startBeat: Number(Math.max(0, n.startBeat - trimOffset).toFixed(4)),
  }));

  if (normalized.length > MAX_IMPORTED_NOTES) {
    warnings.push(
      `原 MIDI 共 ${normalized.length} 个音符，为保持 60fps 精讲流畅性已截取前 ${MAX_IMPORTED_NOTES} 个音符示范。`,
    );
    normalized = normalized.slice(0, MAX_IMPORTED_NOTES);
  }

  const maxEnd = Math.max(...normalized.map((n) => n.startBeat + n.durationBeats));
  const totalBeats = Math.max(barBeats, Math.ceil(maxEnd / barBeats) * barBeats);

  if (format === 2) {
    warnings.push('检测到 SMF Format 2 多序列 MIDI，已按标准乐段顺序解析。');
  }

  return {
    title: detectedTitle,
    sourceFormat: 'midi',
    fileName,
    bpm,
    timeSignature,
    totalBeats,
    trackCount: tracks.length,
    tracks,
    notes: normalized,
    warnings,
  };
}

// ============================================================================
// 3. ZERO-DEPENDENCY MUSICXML (.musicxml / .xml) & COMPRESSED .MXL PARSER
// ============================================================================

interface SimpleXmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: SimpleXmlNode[];
  text: string;
}

function unescapeXml(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseSimpleXml(xmlInput: string): SimpleXmlNode {
  // Strip BOM, XML processing instructions, DOCTYPE, and comments
  const cleaned = xmlInput
    .replace(/^\uFEFF/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?(?:\[[\s\S]*?\])?>/gi, '');

  const root: SimpleXmlNode = { tag: '__root__', attrs: {}, children: [], text: '' };
  const stack: SimpleXmlNode[] = [root];

  const tokenRe = /<(\/)?([A-Za-z0-9_.:-]+)([^>]*?)(\/)?>|([^<]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(cleaned)) !== null) {
    const [, isClosing, tagName, attrRaw, isSelfClosing, textChunk] = match;
    const parent = stack[stack.length - 1];

    if (textChunk !== undefined) {
      if (textChunk.trim()) {
        parent.text += unescapeXml(textChunk);
      }
      continue;
    }

    if (isClosing) {
      while (stack.length > 1 && stack[stack.length - 1].tag !== tagName) {
        stack.pop();
      }
      if (stack.length > 1) stack.pop();
      continue;
    }

    const attrs: Record<string, string> = {};
    if (attrRaw) {
      const attrRe = /([A-Za-z0-9_.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
      let am: RegExpExecArray | null;
      while ((am = attrRe.exec(attrRaw)) !== null) {
        attrs[am[1]] = unescapeXml(am[2] ?? am[3] ?? '');
      }
    }

    const node: SimpleXmlNode = { tag: tagName, attrs, children: [], text: '' };
    parent.children.push(node);
    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  return root.children[0] ?? root;
}

function xmlChild(node: SimpleXmlNode | undefined, tag: string): SimpleXmlNode | undefined {
  return node?.children.find((c) => c.tag === tag);
}

function xmlChildren(node: SimpleXmlNode | undefined, tag: string): SimpleXmlNode[] {
  return node?.children.filter((c) => c.tag === tag) ?? [];
}

function xmlText(node: SimpleXmlNode | undefined, tag: string): string | undefined {
  const ch = xmlChild(node, tag);
  return ch ? ch.text.trim() : undefined;
}

const STEP_TO_PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export function parseMusicXml(xmlTextInput: string, fileName = 'imported.musicxml'): ParsedScoreDocument {
  const root = parseSimpleXml(xmlTextInput);
  if (root.tag !== 'score-partwise' && root.tag !== 'score-timewise') {
    throw new Error(`无法识别的 MusicXML 根节点 <${root.tag}>，请上传标准 score-partwise / score-timewise 文件`);
  }

  const warnings: string[] = [];
  const workTitle =
    xmlText(xmlChild(root, 'work'), 'work-title') ||
    xmlText(root, 'movement-title') ||
    fileName.replace(/\.(musicxml|xml|mxl)$/i, '');

  const ident = xmlChild(root, 'identification');
  const composerNode = xmlChildren(ident, 'creator').find((c) => c.attrs.type === 'composer');
  const composer = composerNode?.text.trim();

  // Map part id -> display name
  const partNameMap = new Map<string, string>();
  const partList = xmlChild(root, 'part-list');
  for (const sp of xmlChildren(partList, 'score-part')) {
    const id = sp.attrs.id ?? '';
    const name = xmlText(sp, 'part-name') || id || '声部';
    partNameMap.set(id, name);
  }

  let bpm = 92;
  let timeSignature: [number, number] = [4, 4];

  const allNotes: ParsedScoreNote[] = [];
  const tracks: ParsedTrackInfo[] = [];

  // Normalize score-timewise into per-part measure lists if encountered
  const parts: Array<{ id: string; measures: SimpleXmlNode[] }> = [];
  if (root.tag === 'score-partwise') {
    for (const p of xmlChildren(root, 'part')) {
      parts.push({ id: p.attrs.id ?? `P${parts.length + 1}`, measures: xmlChildren(p, 'measure') });
    }
  } else {
    const byPart = new Map<string, SimpleXmlNode[]>();
    for (const m of xmlChildren(root, 'measure')) {
      for (const p of xmlChildren(m, 'part')) {
        const pid = p.attrs.id ?? 'P1';
        const list = byPart.get(pid) ?? [];
        list.push(p);
        byPart.set(pid, list);
      }
    }
    for (const [id, measures] of byPart.entries()) {
      parts.push({ id, measures });
    }
  }

  parts.forEach((part, partIdx) => {
    let divisions = 1;
    let measureStartBeat = 0;
    let partNoteCount = 0;
    let partMidiSum = 0;

    // Active ties keyed by `${staff}:${midi}`
    const tiedNotes = new Map<string, ParsedScoreNote>();
    // Active slurs keyed by `${staff}:${slurNumber}` -> slurGroupId
    const activeSlurs = new Map<string, string>();
    let slurCounter = 0;

    for (const measure of part.measures) {
      let cursorTicks = 0;
      let lastNoteStartTicks = 0;
      let maxMeasureTicks = 0;

      for (const child of measure.children) {
        if (child.tag === 'attributes') {
          const divStr = xmlText(child, 'divisions');
          if (divStr && Number(divStr) > 0) divisions = Number(divStr);

          const timeNode = xmlChild(child, 'time');
          if (timeNode) {
            const b = Number(xmlText(timeNode, 'beats'));
            const bt = Number(xmlText(timeNode, 'beat-type'));
            if (Number.isFinite(b) && b >= 1 && Number.isFinite(bt) && bt >= 2) {
              timeSignature = [b, bt];
            }
          }
        } else if (child.tag === 'direction') {
          const sound = xmlChild(child, 'sound');
          if (sound?.attrs.tempo && Number(sound.attrs.tempo) > 0) {
            bpm = Math.max(40, Math.min(200, Math.round(Number(sound.attrs.tempo))));
          } else {
            const dt = xmlChild(child, 'direction-type');
            const metro = xmlChild(dt, 'metronome');
            const pm = Number(xmlText(metro, 'per-minute'));
            if (Number.isFinite(pm) && pm >= 40 && pm <= 220) {
              bpm = Math.round(pm);
            }
          }
        } else if (child.tag === 'sound') {
          if (child.attrs.tempo && Number(child.attrs.tempo) > 0) {
            bpm = Math.max(40, Math.min(200, Math.round(Number(child.attrs.tempo))));
          }
        } else if (child.tag === 'backup') {
          const dur = Number(xmlText(child, 'duration') ?? 0);
          cursorTicks = Math.max(0, cursorTicks - dur);
        } else if (child.tag === 'forward') {
          const dur = Number(xmlText(child, 'duration') ?? 0);
          cursorTicks += dur;
          maxMeasureTicks = Math.max(maxMeasureTicks, cursorTicks);
        } else if (child.tag === 'note') {
          if (xmlChild(child, 'grace')) continue; // Skip grace ornaments cleanly

          const isChord = Boolean(xmlChild(child, 'chord'));
          const isRest = Boolean(xmlChild(child, 'rest'));
          const durTicks = Math.max(0, Number(xmlText(child, 'duration') ?? 0));
          const noteStartTicks = isChord ? lastNoteStartTicks : cursorTicks;

          if (!isChord) {
            lastNoteStartTicks = cursorTicks;
            cursorTicks += durTicks;
            maxMeasureTicks = Math.max(maxMeasureTicks, cursorTicks);
          }

          if (isRest || durTicks <= 0) continue;

          const pitchNode = xmlChild(child, 'pitch');
          if (!pitchNode) continue;

          const step = (xmlText(pitchNode, 'step') ?? 'C').toUpperCase();
          const alter = Number(xmlText(pitchNode, 'alter') ?? 0);
          const octave = Number(xmlText(pitchNode, 'octave') ?? 4);
          const pc = STEP_TO_PC[step];
          if (pc === undefined) continue;

          const midi = (octave + 1) * 12 + pc + Math.round(alter);
          const staffNum = Number(xmlText(child, 'staff') ?? 1);
          const staff: 1 | 2 = staffNum === 2 ? 2 : 1;
          const voice = xmlText(child, 'voice') ?? '1';
          const durBeats = Number((durTicks / Math.max(1, divisions)).toFixed(4));
          const startBeat = Number((measureStartBeat + noteStartTicks / Math.max(1, divisions)).toFixed(4));

          // Inspect ties, slurs, fingerings, bowings, and articulations
          const tieTypes = xmlChildren(child, 'tie').map((t) => t.attrs.type);
          const notations = xmlChild(child, 'notations');
          const technical = xmlChild(notations, 'technical');
          const articulations = xmlChild(notations, 'articulations');

          const fingeringRaw = xmlText(technical, 'fingering');
          const fingeringHint =
            fingeringRaw !== undefined && /^[0-5]$/.test(fingeringRaw) ? Number(fingeringRaw) : undefined;
          const stringRaw = xmlText(technical, 'string');
          const stringHint =
            stringRaw !== undefined && /^[1-6]$/.test(stringRaw) ? Number(stringRaw) : undefined;
          const bowHint: ViolinBowDirection | undefined = xmlChild(technical, 'down-bow')
            ? 'down'
            : xmlChild(technical, 'up-bow')
              ? 'up'
              : undefined;

          let articulation: ViolinArticulation | undefined;
          if (xmlChild(articulations, 'spiccato')) articulation = 'spiccato';
          else if (xmlChild(articulations, 'staccato')) articulation = 'staccato';

          // Track slurs cleanly
          let slurGroup: string | undefined;
          const slurs = xmlChildren(notations, 'slur');
          for (const sl of slurs) {
            const key = `${staff}:${sl.attrs.number ?? '1'}`;
            if (sl.attrs.type === 'start') {
              slurCounter += 1;
              const gid = `xml-slur-${partIdx}-${slurCounter}`;
              activeSlurs.set(key, gid);
              slurGroup = gid;
            } else if (sl.attrs.type === 'stop') {
              slurGroup = activeSlurs.get(key) ?? slurGroup;
              activeSlurs.delete(key);
            }
          }
          if (!slurGroup && activeSlurs.size > 0) {
            for (const [k, gid] of activeSlurs.entries()) {
              if (k.startsWith(`${staff}:`)) {
                slurGroup = gid;
                break;
              }
            }
          }

          // Merge tied stop notes onto the original tied start note
          const tieKey = `${staff}:${midi}`;
          if (tieTypes.includes('stop') && tiedNotes.has(tieKey)) {
            const orig = tiedNotes.get(tieKey)!;
            orig.durationBeats = Number((orig.durationBeats + durBeats).toFixed(4));
            if (!tieTypes.includes('start')) {
              tiedNotes.delete(tieKey);
            }
            continue;
          }

          const noteObj: ParsedScoreNote = {
            midi,
            startBeat,
            durationBeats: Math.max(0.125, durBeats),
            velocity: 0.76,
            trackIndex: partIdx,
            staff,
            voice,
            fingeringHint,
            stringHint,
            bowHint,
            slurGroup,
            articulation: articulation ?? (slurGroup ? 'legato' : undefined),
          };
          allNotes.push(noteObj);
          partNoteCount += 1;
          partMidiSum += midi;

          if (tieTypes.includes('start')) {
            tiedNotes.set(tieKey, noteObj);
          }
        }
      }

      const barLenBeats =
        maxMeasureTicks > 0
          ? maxMeasureTicks / Math.max(1, divisions)
          : timeSignature[0] * (4 / timeSignature[1]);
      measureStartBeat += barLenBeats;
    }

    if (partNoteCount > 0) {
      tracks.push({
        index: partIdx,
        name: partNameMap.get(part.id) ?? `声部 ${partIdx + 1}`,
        noteCount: partNoteCount,
        avgMidi: Number((partMidiSum / partNoteCount).toFixed(1)),
      });
    }
  });

  if (allNotes.length === 0) {
    throw new Error('该 MusicXML 文件未包含有效音符（请确认文件包含 <pitch> 音高节点）');
  }

  allNotes.sort((a, b) => a.startBeat - b.startBeat || b.midi - a.midi);

  let finalNotes = allNotes;
  if (finalNotes.length > MAX_IMPORTED_NOTES) {
    warnings.push(
      `原 MusicXML 共 ${finalNotes.length} 个音符，已截取前 ${MAX_IMPORTED_NOTES} 个音符以确保实时手型渲染流畅。`,
    );
    finalNotes = finalNotes.slice(0, MAX_IMPORTED_NOTES);
  }

  const barBeats = timeSignature[0] * (4 / timeSignature[1]);
  const maxEnd = Math.max(...finalNotes.map((n) => n.startBeat + n.durationBeats));
  const totalBeats = Math.max(barBeats, Math.ceil(maxEnd / barBeats) * barBeats);

  return {
    title: workTitle,
    composer,
    sourceFormat: 'musicxml',
    fileName,
    bpm,
    timeSignature,
    totalBeats,
    trackCount: tracks.length,
    tracks,
    notes: finalNotes,
    warnings,
  };
}

/**
 * Inflates raw DEFLATE bytes using standard Web Streams DecompressionStream
 * (supported in modern Chrome/Safari/Firefox & Node 22 with zero external deps!).
 */
async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('当前环境不支持 .mxl 压缩解压，请导出为未压缩的 .musicxml 或 .xml 文件');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const safeCopy = new Uint8Array(compressed.byteLength);
  safeCopy.set(compressed);
  await writer.write(safeCopy);
  await writer.close();

  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  const merged = new Uint8Array(total);
  let pos = 0;
  for (const ch of chunks) {
    merged.set(ch, pos);
    pos += ch.byteLength;
  }
  return merged;
}

/**
 * Extracts the root MusicXML string from a standard compressed `.mxl` ZIP archive.
 */
export async function extractMusicXmlFromMxl(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Locate End of Central Directory (EOCD signature 0x06054b50)
  let eocdOffset = -1;
  for (let i = bytes.byteLength - 22; i >= Math.max(0, bytes.byteLength - 65558); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('无效的 .mxl 压缩档案：未找到 ZIP 目录尾签名');
  }

  const entryCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  interface ZipEntryMeta {
    name: string;
    method: number;
    compressedSize: number;
    localHeaderOffset: number;
  }
  const entries: ZipEntryMeta[] = [];
  let ptr = cdOffset;
  for (let i = 0; i < entryCount && ptr + 46 <= bytes.byteLength; i += 1) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const name = decodeUtf8Bytes(bytes, ptr + 46, nameLen);
    entries.push({ name, method, compressedSize, localHeaderOffset });
    ptr += 46 + nameLen + extraLen + commentLen;
  }

  const readEntryText = async (entry: ZipEntryMeta): Promise<string> => {
    const lh = entry.localHeaderOffset;
    if (lh + 30 > bytes.byteLength || view.getUint32(lh, true) !== 0x04034b50) {
      throw new Error(`ZIP 文件项 ${entry.name} 损坏`);
    }
    const nameLen = view.getUint16(lh + 26, true);
    const extraLen = view.getUint16(lh + 28, true);
    const dataStart = lh + 30 + nameLen + extraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + entry.compressedSize);
    const inflated =
      entry.method === 0
        ? rawSlice
        : entry.method === 8
          ? await inflateRawBytes(rawSlice)
          : (() => {
              throw new Error(`不支持的 ZIP 压缩算法 (${entry.method})`);
            })();
    return new TextDecoder('utf-8').decode(inflated);
  };

  // Follow META-INF/container.xml full-path if present
  const containerEntry = entries.find((e) => e.name.toLowerCase() === 'meta-inf/container.xml');
  if (containerEntry) {
    const containerXml = await readEntryText(containerEntry);
    const fullPathMatch = /full-path\s*=\s*["']([^"']+)["']/i.exec(containerXml);
    if (fullPathMatch) {
      const target = entries.find((e) => e.name === fullPathMatch[1]);
      if (target) return readEntryText(target);
    }
  }

  const fallback = entries.find(
    (e) => !e.name.toLowerCase().startsWith('meta-inf/') && /\.(musicxml|xml)$/i.test(e.name),
  );
  if (!fallback) {
    throw new Error('.mxl 压缩包内未找到 MusicXML 乐谱文件');
  }
  return readEntryText(fallback);
}

/**
 * Unified File Entry Point: auto-detects `.mid/.midi`, `.musicxml/.xml`, or `.mxl`
 * by extension or magic bytes (`MThd` / `PK` / `<`).
 */
export async function parseScoreFileBytes(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<ParsedScoreDocument> {
  const lower = fileName.toLowerCase();
  const bytes = new Uint8Array(buffer);
  const magic =
    bytes.length >= 4
      ? String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])
      : '';

  if (lower.endsWith('.mid') || lower.endsWith('.midi') || magic === 'MThd') {
    return parseMidiBuffer(buffer, fileName);
  }
  if (lower.endsWith('.mxl') || (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    const xmlStr = await extractMusicXmlFromMxl(buffer);
    return parseMusicXml(xmlStr, fileName);
  }
  if (lower.endsWith('.musicxml') || lower.endsWith('.xml') || magic.trim().startsWith('<')) {
    const xmlStr = new TextDecoder('utf-8').decode(bytes);
    return parseMusicXml(xmlStr, fileName);
  }

  throw new Error(`不支持的文件格式：${fileName}（支持标准 .mid / .midi / .musicxml / .xml / .mxl）`);
}

// ============================================================================
// 4. UNIVERSAL CONSERVATORY COMPILER (ParsedScoreDocument -> Piano / Guitar / Violin)
// ============================================================================

function foldIntoRange(midi: number, minMidi: number, maxMidi: number): number {
  let m = midi;
  while (m < minMidi) m += 12;
  while (m > maxMidi) m -= 12;
  return Math.max(minMidi, Math.min(maxMidi, m));
}

function assignChordFingers(sortedMidis: number[], hand: PianoHand): PianoFinger[] {
  const count = sortedMidis.length;
  if (count === 1) return [hand === 'R' ? 1 : 5];
  if (hand === 'R') {
    if (count === 2) {
      const span = sortedMidis[1] - sortedMidis[0];
      return span >= 7 ? [1, 5] : span >= 4 ? [1, 3] : [1, 2];
    }
    if (count === 3) return [1, 3, 5];
    if (count === 4) return [1, 2, 3, 5];
    return [1, 2, 3, 4, 5].slice(0, count) as PianoFinger[];
  }
  // Left hand: lowest pitch gets pinky (5), highest gets thumb (1)
  if (count === 2) {
    const span = sortedMidis[1] - sortedMidis[0];
    return span >= 7 ? [5, 1] : span >= 4 ? [5, 2] : [3, 1];
  }
  if (count === 3) return [5, 3, 1];
  if (count === 4) return [5, 3, 2, 1];
  return [5, 4, 3, 2, 1].slice(0, count) as PianoFinger[];
}

function compileHandToPianoEvents(
  notes: ParsedScoreNote[],
  hand: PianoHand,
): PianoNoteEvent[] {
  if (notes.length === 0) return [];
  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Cluster simultaneous notes (within 0.06 beats)
  const clusters: ParsedScoreNote[][] = [];
  for (const n of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(n.startBeat - last[0].startBeat) <= 0.06) {
      last.push(n);
    } else {
      clusters.push([n]);
    }
  }

  // Solve Viterbi melodic fingering along the primary voice of each cluster
  const leadMidis = clusters.map((cl) => {
    const chosen = hand === 'R' ? cl[cl.length - 1] : cl[0];
    return foldIntoRange(chosen.midi, PIANO_MIN_MIDI, PIANO_MAX_MIDI);
  });
  const viterbiSolved = solvePianoFingering(leadMidis, hand);

  const out: PianoNoteEvent[] = [];
  clusters.forEach((cl, cIdx) => {
    // Deduplicate identical MIDI inside the same hand cluster
    const uniqueByMidi = new Map<number, ParsedScoreNote>();
    for (const item of cl) {
      const m = foldIntoRange(item.midi, PIANO_MIN_MIDI, PIANO_MAX_MIDI);
      if (!uniqueByMidi.has(m)) uniqueByMidi.set(m, { ...item, midi: m });
    }
    const items = [...uniqueByMidi.values()].sort((a, b) => a.midi - b.midi);

    if (items.length === 1) {
      const n = items[0];
      const hintFinger =
        n.fingeringHint && n.fingeringHint >= 1 && n.fingeringHint <= 5
          ? (n.fingeringHint as PianoFinger)
          : viterbiSolved[cIdx].finger;
      const crossing = viterbiSolved[cIdx].crossing;
      out.push({
        id: `imp-p-${hand}-${cIdx}-0`,
        startBeat: n.startBeat,
        durationBeats: Math.max(0.18, n.durationBeats * 0.94),
        midi: n.midi,
        hand,
        finger: hintFinger,
        velocity: n.velocity,
        crossing,
        tip:
          hand === 'R'
            ? crossing === 'thumb-under'
              ? `★ 导入自动解穿指：右手 1 指穿入 ${midiToNoteName(n.midi)}`
              : crossing === 'finger-over'
                ? `★ 导入自动解跨指：右手 ${hintFinger} 指跨入 ${midiToNoteName(n.midi)}`
                : `导入自动编排：右手 ${hintFinger} 指弹奏 ${midiToNoteName(n.midi)}`
            : undefined,
      });
    } else {
      const chordFingers = assignChordFingers(
        items.map((x) => x.midi),
        hand,
      );
      items.forEach((n, iIdx) => {
        const finger =
          n.fingeringHint && n.fingeringHint >= 1 && n.fingeringHint <= 5
            ? (n.fingeringHint as PianoFinger)
            : chordFingers[Math.min(iIdx, chordFingers.length - 1)];
        out.push({
          id: `imp-p-${hand}-${cIdx}-${iIdx}`,
          startBeat: n.startBeat,
          durationBeats: Math.max(0.18, n.durationBeats * 0.94),
          midi: n.midi,
          hand,
          finger,
          velocity: n.velocity,
          tip:
            hand === 'R' && iIdx === items.length - 1
              ? `和弦自动排指（${chordFingers.join('-')}）：${items.map((x) => midiToNoteName(x.midi)).join(' + ')}`
              : undefined,
        });
      });
    }
  });

  return out;
}

function compileDocToPiano(doc: ParsedScoreDocument): PianoNoteEvent[] {
  const hasExplicitStaff2 = doc.notes.some((n) => n.staff === 2);
  const rightNotes: ParsedScoreNote[] = [];
  const leftNotes: ParsedScoreNote[] = [];

  if (hasExplicitStaff2) {
    for (const n of doc.notes) {
      if (n.staff === 2) leftNotes.push(n);
      else rightNotes.push(n);
    }
  } else if (doc.tracks.length >= 2) {
    // Sort tracks by average pitch: highest track(s) -> Right hand, lower track(s) -> Left hand
    const sortedTracks = [...doc.tracks].sort((a, b) => b.avgMidi - a.avgMidi);
    const rightTrackSet = new Set<number>([sortedTracks[0].index]);
    const leftTrackSet = new Set<number>();
    for (let i = 1; i < sortedTracks.length; i += 1) {
      if (sortedTracks[i].avgMidi < 61 || leftTrackSet.size === 0) {
        leftTrackSet.add(sortedTracks[i].index);
      } else {
        rightTrackSet.add(sortedTracks[i].index);
      }
    }
    for (const n of doc.notes) {
      if (leftTrackSet.has(n.trackIndex)) leftNotes.push(n);
      else rightNotes.push(n);
    }
  } else {
    // Single track: check if polyphonic or wide span needing split around Middle C (60)
    const minM = Math.min(...doc.notes.map((n) => n.midi));
    const maxM = Math.max(...doc.notes.map((n) => n.midi));
    const needsSplit = minM < 57 && maxM >= 62;
    for (const n of doc.notes) {
      if (needsSplit && n.midi < 60) leftNotes.push(n);
      else rightNotes.push(n);
    }
  }

  return [
    ...compileHandToPianoEvents(leftNotes, 'L'),
    ...compileHandToPianoEvents(rightNotes, 'R'),
  ].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
}

function compileDocToGuitar(doc: ParsedScoreDocument): GuitarNoteEvent[] {
  const strings: Array<1 | 2 | 3 | 4 | 5 | 6> = [6, 5, 4, 3, 2, 1];
  const sorted = [...doc.notes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Cluster simultaneous notes so simultaneous chord tones never share a physical string
  const clusters: ParsedScoreNote[][] = [];
  for (const n of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(n.startBeat - last[0].startBeat) <= 0.06) {
      last.push(n);
    } else {
      clusters.push([n]);
    }
  }

  let currentPositionFret = 1;
  const out: GuitarNoteEvent[] = [];

  clusters.forEach((cl, cIdx) => {
    const usedStrings = new Set<number>();
    const chosen: Array<{
      note: ParsedScoreNote;
      midi: number;
      string: 1 | 2 | 3 | 4 | 5 | 6;
      fret: number;
    }> = [];

    // Keep at most 4 voices per pluck for clean classical p-i-m-a execution
    const picked = cl.length <= 4 ? cl : [cl[0], ...cl.slice(cl.length - 3)];
    for (const n of picked) {
      const midi = foldIntoRange(n.midi, 40, 76);
      let best: { s: 1 | 2 | 3 | 4 | 5 | 6; f: number; cost: number } | null = null;
      for (const s of strings) {
        if (usedStrings.has(s)) continue;
        const f = midi - GUITAR_OPEN_MIDI[s];
        if (f < 0 || f > 12) continue;
        const hintBonus = n.stringHint === s ? -3.0 : 0;
        const dist = f === 0 ? 0.35 : Math.abs(f - (currentPositionFret + 1.5));
        const highPen = f > 7 ? (f - 7) * 0.65 : 0;
        const cost = dist + highPen + hintBonus;
        if (!best || cost < best.cost) best = { s, f, cost };
      }
      if (best) {
        usedStrings.add(best.s);
        chosen.push({ note: n, midi, string: best.s, fret: best.f });
      }
    }

    const fretted = chosen.filter((c) => c.fret > 0);
    const minFret = fretted.length > 0 ? Math.min(...fretted.map((c) => c.fret)) : 0;
    if (minFret > 0) {
      currentPositionFret = Math.max(1, Math.min(9, minFret));
    }

    const sameLowestCount = fretted.filter((c) => c.fret === minFret).length;
    const barreFret = minFret > 0 && sameLowestCount >= 2 && chosen.length >= 3 ? minFret : undefined;

    const usedRight = new Set<GuitarRightFinger>();
    // Sort low string (6) -> high string (1) to assign p, i, m, a cleanly
    chosen.sort((a, b) => b.string - a.string);

    chosen.forEach((ch, idx) => {
      const lf: GuitarLeftFinger =
        ch.fret === 0
          ? 0
          : (Math.max(1, Math.min(4, ch.fret - currentPositionFret + 1)) as GuitarLeftFinger);

      let rf: GuitarRightFinger =
        ch.string >= 4 ? 'p' : ch.string === 3 ? 'i' : ch.string === 2 ? 'm' : 'a';
      if (usedRight.has(rf)) {
        const order: GuitarRightFinger[] = ['p', 'i', 'm', 'a'];
        rf = order.find((candidate) => !usedRight.has(candidate)) ?? rf;
      }
      usedRight.add(rf);

      out.push({
        id: `imp-g-${cIdx}-${idx}`,
        startBeat: ch.note.startBeat,
        durationBeats: Math.max(0.24, ch.note.durationBeats * 0.94),
        midi: ch.midi,
        string: ch.string,
        fret: ch.fret,
        leftFinger: lf,
        rightFinger: rf,
        barreFret,
        velocity: ch.note.velocity,
        tip:
          idx === 0
            ? barreFret
              ? `导入自动识别第 ${barreFret} 品横按，右手 ${rf} 指起拨 ${midiToNoteName(ch.midi)}`
              : ch.fret === 0
                ? `${ch.string}弦空弦（${midiToNoteName(ch.midi)}），右手 ${rf} 指自然拨响`
                : `左手 ${lf} 指按 ${ch.string}弦 ${ch.fret}品（品丝后 72%），右手 ${rf} 指拨响`
            : undefined,
      });
    });
  });

  return out;
}

function compileDocToViolin(doc: ParsedScoreDocument): TeacherScoreProgram['violinEvents'] {
  // Extract primary singing melody voice (prefer staff 1 / highest track, highest pitch at each onset)
  const preferredNotes = doc.notes.some((n) => n.staff === 1)
    ? doc.notes.filter((n) => n.staff !== 2)
    : doc.tracks.length >= 2
      ? (() => {
          const topTrack = [...doc.tracks].sort((a, b) => b.avgMidi - a.avgMidi)[0];
          return doc.notes.filter((n) => n.trackIndex === topTrack.index);
        })()
      : doc.notes;

  const sorted = [...preferredNotes].sort((a, b) => a.startBeat - b.startBeat || b.midi - a.midi);
  const monophonic: ParsedScoreNote[] = [];
  for (const n of sorted) {
    const prev = monophonic[monophonic.length - 1];
    if (prev && Math.abs(n.startBeat - prev.startBeat) <= 0.06) {
      // Keep higher melodic voice at simultaneous chord onset
      if (n.midi > prev.midi) monophonic[monophonic.length - 1] = n;
    } else {
      monophonic.push(n);
    }
  }

  // Clamp note durations so consecutive monophonic violin notes don't awkwardly overlap
  const inputs: ViolinInputNote[] = monophonic.map((n, idx) => {
    const next = monophonic[idx + 1];
    const maxNonOverlap = next ? Math.max(0.18, (next.startBeat - n.startBeat) * 0.96) : n.durationBeats;
    const durationBeats = Math.min(n.durationBeats, maxNonOverlap);
    return {
      midi: n.midi,
      startBeat: n.startBeat,
      durationBeats: Math.max(0.18, durationBeats),
      velocity: n.velocity,
      bowHint: n.bowHint,
      fingerHint:
        n.fingeringHint !== undefined && n.fingeringHint >= 0 && n.fingeringHint <= 4
          ? (n.fingeringHint as ViolinLeftFinger)
          : undefined,
      stringHint:
        n.stringHint !== undefined && n.stringHint >= 1 && n.stringHint <= 4
          ? (n.stringHint as ViolinString)
          : undefined,
      slurGroup: n.slurGroup,
      articulation: n.articulation,
    };
  });

  return solveViolinFingering(inputs);
}

/**
 * Compiles any parsed MIDI or MusicXML document into an immediately executable
 * TeacherScoreProgram for Piano (10-finger), Guitar (6-string p-i-m-a), or Violin (4-string bow/position)!
 */
export function compileImportedScoreToProgram(
  doc: ParsedScoreDocument,
  targetInstrument: InstrumentMode,
): TeacherScoreProgram {
  const formatBadge = doc.sourceFormat === 'midi' ? 'MIDI 导入' : 'MusicXML 导入';

  if (targetInstrument === 'piano') {
    const pianoEvents = compileDocToPiano(doc);
    const hasLeft = pianoEvents.some((e) => e.hand === 'L');
    const crossings = pianoEvents.filter((e) => e.crossing).length;
    return {
      id: `imported-piano-${Date.now()}`,
      title: `${doc.title}（${formatBadge} · 钢琴）`,
      subtitle: `${doc.fileName} · ${hasLeft ? '双手分轨编排' : '单手旋律编排'} · 自动求解 ${crossings} 处穿/跨指`,
      instrument: 'piano',
      gradeTag: `${formatBadge} · 自动指法`,
      bpm: doc.bpm,
      timeSignature: doc.timeSignature,
      totalBeats: doc.totalBeats,
      teacherIntro: `已解析《${doc.title}》（${doc.notes.length} 音符，${doc.timeSignature[0]}/${doc.timeSignature[1]} 拍，${doc.bpm} BPM），Viterbi 引擎已自动分配双手 1–5 指法！`,
      pedagogyFocus: `${formatBadge} 自动解指法 · ${hasLeft ? '左右手独立音轨映射' : '右手主旋律优化'}`,
      pianoEvents,
      importMeta: {
        sourceFormat: doc.sourceFormat,
        fileName: doc.fileName,
        trackCount: doc.trackCount,
        noteCount: doc.notes.length,
      },
    };
  }

  if (targetInstrument === 'guitar') {
    const guitarEvents = compileDocToGuitar(doc);
    const barres = new Set(guitarEvents.filter((e) => e.barreFret).map((e) => e.barreFret)).size;
    return {
      id: `imported-guitar-${Date.now()}`,
      title: `${doc.title}（${formatBadge} · 古典吉他）`,
      subtitle: `${doc.fileName} · 6 弦 12 品自动把位与 p-i-m-a 编排${barres > 0 ? ` · 含 ${barres} 处横按` : ''}`,
      instrument: 'guitar',
      gradeTag: `${formatBadge} · 自动把位`,
      bpm: doc.bpm,
      timeSignature: doc.timeSignature,
      totalBeats: doc.totalBeats,
      teacherIntro: `已将《${doc.title}》智能映射至古典吉他 6 弦 12 品，自动回避同弦冲突并分配右手 p-i-m-a 拨弦！`,
      pedagogyFocus: `${formatBadge} 6 弦最小换把 · 自动横按检测 · p-i-m-a 分配`,
      guitarEvents,
      importMeta: {
        sourceFormat: doc.sourceFormat,
        fileName: doc.fileName,
        trackCount: doc.trackCount,
        noteCount: doc.notes.length,
      },
    };
  }

  const violinEvents = compileDocToViolin(doc) ?? [];
  const shifts = violinEvents.filter((e) => e.shift).length;
  return {
    id: `imported-violin-${Date.now()}`,
    title: `${doc.title}（${formatBadge} · 小提琴）`,
    subtitle: `${doc.fileName} · G-D-A-E 四弦把位规划（${shifts} 处换把）+ Π/V 自动弓法`,
    instrument: 'violin',
    gradeTag: `${formatBadge} · 把位/弓法`,
    bpm: doc.bpm,
    timeSignature: doc.timeSignature,
    totalBeats: doc.totalBeats,
    teacherIntro: `已将《${doc.title}》编排为小提琴 4 弦独奏把位与 Π/V 弓法（含 ${shifts} 处换把提示），请观察左手在无品乌木指板上的精准音位！`,
    pedagogyFocus: `${formatBadge} G-D-A-E 选弦优化 · I–V 把位求解 · Π/V 运弓`,
    violinEvents,
    importMeta: {
      sourceFormat: doc.sourceFormat,
      fileName: doc.fileName,
      trackCount: doc.trackCount,
      noteCount: doc.notes.length,
    },
  };
}

// ============================================================================
// 5. BUILT-IN REAL BINARY MIDI & STANDARD MUSICXML SAMPLE GENERATORS
//    (Allows instant 1-click real-file import testing AND downloading real files!)
// ============================================================================

function writeVlq(val: number): number[] {
  let v = Math.max(0, Math.round(val));
  const out = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    out.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return out;
}

function buildMidiTrackChunk(
  trackName: string,
  events: Array<{ tick: number; bytes: number[] }>,
): Uint8Array {
  const nameBytes = Array.from(new TextEncoder().encode(trackName));
  const all = [
    { tick: 0, bytes: [0xff, 0x03, ...writeVlq(nameBytes.length), ...nameBytes] },
    ...events,
  ].sort((a, b) => a.tick - b.tick);

  const body: number[] = [];
  let prevTick = 0;
  for (const ev of all) {
    const dt = Math.max(0, ev.tick - prevTick);
    prevTick = ev.tick;
    body.push(...writeVlq(dt), ...ev.bytes);
  }
  // End of Track meta event
  body.push(0x00, 0xff, 0x2f, 0x00);

  const chunk = new Uint8Array(8 + body.length);
  const view = new DataView(chunk.buffer);
  chunk.set([0x4d, 0x54, 0x72, 0x6b], 0); // "MTrk"
  view.setUint32(4, body.length, false);
  chunk.set(body, 8);
  return chunk;
}

/**
 * Generates a 100% genuine SMF Type 1 binary `.mid` file of
 * Bach / Petzold: Minuet in G Major (BWV Anh. 114), Bars 1–8 (Two-hand tracks!).
 */
export function buildSampleMidiBytes(): { buffer: ArrayBuffer; fileName: string } {
  const ppq = 480;
  const bpm = 108;
  const usPerBeat = Math.round(60_000_000 / bpm);

  // Right Hand (Track 0): D5 | G4 A4 B4 C5 | D5 G4 G4 | E5 C5 D5 E5 F#5 | G5 G4 G4 | C5 D5 C5 B4 A4 | B4 C5 B4 A4 G4 | F#4 G4 A4 B4 G4 | A4---
  const rhNotes: Array<[number, number, number]> = [
    // [midi, startBeat, durBeats]
    [74, 0, 1], [67, 1, 0.5], [69, 1.5, 0.5], [71, 2, 0.5], [72, 2.5, 0.5],
    [74, 3, 1], [67, 4, 1], [67, 5, 1],
    [76, 6, 1], [72, 7, 0.5], [74, 7.5, 0.5], [76, 8, 0.5], [78, 8.5, 0.5],
    [79, 9, 1], [67, 10, 1], [67, 11, 1],
    [72, 12, 1], [74, 13, 0.5], [72, 13.5, 0.5], [71, 14, 0.5], [69, 14.5, 0.5],
    [71, 15, 1], [72, 16, 0.5], [71, 16.5, 0.5], [69, 17, 0.5], [67, 17.5, 0.5],
    [66, 18, 1], [67, 19, 0.5], [69, 19.5, 0.5], [71, 20, 0.5], [67, 20.5, 0.5],
    [69, 21, 3],
  ];

  // Left Hand (Track 1): Authentic Baroque bass line
  const lhNotes: Array<[number, number, number]> = [
    [55, 0, 2], [57, 2, 1],
    [59, 3, 3],
    [60, 6, 3],
    [59, 9, 3],
    [57, 12, 3],
    [55, 15, 3],
    [50, 18, 2], [55, 20, 1],
    [50, 21, 3],
  ];

  const toTrackEvents = (notes: Array<[number, number, number]>, ch: number, includeMeta: boolean) => {
    const evs: Array<{ tick: number; bytes: number[] }> = [];
    if (includeMeta) {
      evs.push({ tick: 0, bytes: [0xff, 0x51, 0x03, (usPerBeat >> 16) & 0xff, (usPerBeat >> 8) & 0xff, usPerBeat & 0xff] });
      evs.push({ tick: 0, bytes: [0xff, 0x58, 0x04, 3, 2, 24, 8] }); // 3/4 time
    }
    for (const [midi, startBeat, durBeats] of notes) {
      const sTick = Math.round(startBeat * ppq);
      const eTick = Math.round((startBeat + durBeats * 0.94) * ppq);
      evs.push({ tick: sTick, bytes: [0x90 | ch, midi, ch === 0 ? 96 : 74] });
      evs.push({ tick: eTick, bytes: [0x80 | ch, midi, 0] });
    }
    return evs;
  };

  const trk0 = buildMidiTrackChunk('Bach Minuet in G (BWV Anh.114)', toTrackEvents(rhNotes, 0, true));
  const trk1 = buildMidiTrackChunk('Bach Minuet in G - Bass', toTrackEvents(lhNotes, 1, false));

  const header = new Uint8Array(14);
  const hView = new DataView(header.buffer);
  header.set([0x4d, 0x54, 0x68, 0x64], 0); // "MThd"
  hView.setUint32(4, 6, false);
  hView.setUint16(8, 1, false); // Format 1
  hView.setUint16(10, 2, false); // 2 tracks
  hView.setUint16(12, ppq, false);

  const full = new Uint8Array(header.length + trk0.length + trk1.length);
  full.set(header, 0);
  full.set(trk0, header.length);
  full.set(trk1, header.length + trk0.length);
  return {
    buffer: full.buffer,
    fileName: 'Bach_Minuet_in_G_BWV_Anh114.mid',
  };
}

/**
 * Generates a 100% genuine MusicXML 4.0 score-partwise document of
 * 《梁祝》爱情主题片段（G 宫五声调式，附带真实连弓 <slur>、弓法 <down-bow>/<up-bow> 与指法标注）。
 */
export function buildSampleMusicXmlString(): { xml: string; fileName: string } {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <work>
    <work-title>《梁祝》小提琴协奏曲 · 爱情主题片段</work-title>
  </work>
  <identification>
    <creator type="composer">何占豪 / 陈钢</creator>
  </identification>
  <part-list>
    <score-part id="P1">
      <part-name>Solo Violin</part-name>
    </score-part>
  </part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <time><beats>4</beats><beat-type>4</beat-type></time>
      </attributes>
      <direction><sound tempo="72"/></direction>
      <note>
        <pitch><step>B</step><octave>4</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations>
          <slur type="start" number="1"/>
          <technical><down-bow/><fingering>1</fingering></technical>
        </notations>
      </note>
      <note>
        <pitch><step>D</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><slur type="stop" number="1"/><technical><fingering>3</fingering></technical></notations>
      </note>
      <note>
        <pitch><step>E</step><octave>5</octave></pitch>
        <duration>3</duration><staff>1</staff>
        <notations><technical><up-bow/><fingering>0</fingering></technical></notations>
      </note>
      <note>
        <pitch><step>G</step><octave>5</octave></pitch>
        <duration>1</duration><staff>1</staff>
        <notations><technical><down-bow/><fingering>2</fingering></technical></notations>
      </note>
    </measure>
    <measure number="2">
      <note>
        <pitch><step>A</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations>
          <slur type="start" number="1"/>
          <technical><up-bow/><fingering>1</fingering></technical>
        </notations>
      </note>
      <note>
        <pitch><step>B</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><slur type="stop" number="1"/><technical><fingering>2</fingering></technical></notations>
      </note>
      <note>
        <pitch><step>A</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><technical><down-bow/><fingering>1</fingering></technical></notations>
      </note>
      <note>
        <pitch><step>G</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><technical><up-bow/><fingering>2</fingering></technical></notations>
      </note>
    </measure>
    <measure number="3">
      <note>
        <pitch><step>E</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><technical><down-bow/><fingering>0</fingering></technical></notations>
      </note>
      <note>
        <pitch><step>D</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><technical><up-bow/><fingering>3</fingering></technical></notations>
      </note>
      <note>
        <pitch><step>E</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations>
          <slur type="start" number="1"/>
          <technical><down-bow/><fingering>0</fingering></technical>
        </notations>
      </note>
      <note>
        <pitch><step>G</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><slur type="stop" number="1"/><technical><fingering>2</fingering></technical></notations>
      </note>
    </measure>
    <measure number="4">
      <note>
        <pitch><step>E</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><technical><up-bow/><fingering>0</fingering></technical></notations>
      </note>
      <note>
        <pitch><step>D</step><octave>5</octave></pitch>
        <duration>2</duration><staff>1</staff>
        <notations><technical><down-bow/><fingering>3</fingering></technical></notations>
      </note>
      <note>
        <pitch><step>B</step><octave>4</octave></pitch>
        <duration>4</duration><staff>1</staff>
        <notations><technical><up-bow/><fingering>1</fingering></technical></notations>
      </note>
    </measure>
  </part>
</score-partwise>`;

  return {
    xml,
    fileName: 'Butterfly_Lovers_Love_Theme.musicxml',
  };
}
