import { describe, expect, it } from 'vitest';
import {
  buildSampleMidiBytes,
  buildSampleMusicXmlString,
  compileImportedScoreToProgram,
  parseMidiBuffer,
  parseMusicXml,
  parseScoreFileBytes,
} from '../scoreImporter';

/**
 * Helper to create a minimal genuine uncompressed (STORED method 0) `.mxl` ZIP archive
 * in pure bytes so we test the real ZIP central-directory & container.xml extractor!
 */
function buildStoredMxlZip(xmlContent: string): ArrayBuffer {
  const enc = new TextEncoder();
  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container><rootfiles><rootfile full-path="score.musicxml"/></rootfiles></container>`;

  const files = [
    { name: 'META-INF/container.xml', data: enc.encode(containerXml) },
    { name: 'score.musicxml', data: enc.encode(xmlContent) },
  ];

  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const lh = new Uint8Array(30 + nameBytes.length + f.data.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true);         // Version needed
    lv.setUint16(8, 0, true);          // Method 0 (STORED)
    lv.setUint32(18, f.data.length, true); // Compressed size
    lv.setUint32(22, f.data.length, true); // Uncompressed size
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    lh.set(f.data, 30 + nameBytes.length);
    localParts.push(lh);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);         // Method 0
    cv.setUint32(20, f.data.length, true);
    cv.setUint32(24, f.data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);    // Local header offset
    cd.set(nameBytes, 46);
    cdParts.push(cd);

    offset += lh.length;
  }

  const cdStart = offset;
  const cdSize = cdParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, cdStart, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) {
    out.set(p, pos);
    pos += p.length;
  }
  for (const p of cdParts) {
    out.set(p, pos);
    pos += p.length;
  }
  out.set(eocd, pos);
  return out.buffer;
}

describe('Standard MIDI (.mid) & MusicXML (.musicxml / .xml / .mxl) Importer + Cross-Instrument Compiler', () => {
  it('parses genuine binary SMF Type 1 MIDI with tempo, time signature, and two-hand track separation', () => {
    const { buffer, fileName } = buildSampleMidiBytes();
    const doc = parseMidiBuffer(buffer, fileName);

    expect(doc.sourceFormat).toBe('midi');
    expect(doc.bpm).toBe(108);
    expect(doc.timeSignature).toEqual([3, 4]);
    expect(doc.trackCount).toBe(2);
    expect(doc.notes.length).toBeGreaterThanOrEqual(40);
    expect(doc.totalBeats).toBe(24); // 8 measures of 3/4

    // Compiles into two-hand Piano program with BOTH right & left hands solved
    const pianoProg = compileImportedScoreToProgram(doc, 'piano');
    expect(pianoProg.instrument).toBe('piano');
    expect(pianoProg.pianoEvents?.some((e) => e.hand === 'R')).toBe(true);
    expect(pianoProg.pianoEvents?.some((e) => e.hand === 'L')).toBe(true);
    expect(pianoProg.pianoEvents?.every((e) => e.finger >= 1 && e.finger <= 5)).toBe(true);

    // Same MIDI re-targets cleanly to Classical Guitar & Violin!
    const guitarProg = compileImportedScoreToProgram(doc, 'guitar');
    expect(guitarProg.guitarEvents?.length).toBeGreaterThan(20);
    expect(guitarProg.guitarEvents?.every((e) => e.string >= 1 && e.string <= 6 && e.fret >= 0 && e.fret <= 12)).toBe(true);

    const violinProg = compileImportedScoreToProgram(doc, 'violin');
    expect(violinProg.violinEvents?.length).toBeGreaterThan(20);
    expect(violinProg.violinEvents?.every((e) => e.string >= 1 && e.string <= 4)).toBe(true);
  });

  it('parses standard MusicXML 4.0 with slurs, explicit bowings, fingerings, chords, ties & multi-staff backup', () => {
    const { xml, fileName } = buildSampleMusicXmlString();
    const doc = parseMusicXml(xml, fileName);

    expect(doc.sourceFormat).toBe('musicxml');
    expect(doc.title).toContain('梁祝');
    expect(doc.composer).toContain('何占豪');
    expect(doc.bpm).toBe(72);
    expect(doc.timeSignature).toEqual([4, 4]);
    expect(doc.notes).toHaveLength(15);
    // First 2 notes share slurGroup and start down-bow!
    expect(doc.notes[0].bowHint).toBe('down');
    expect(doc.notes[0].slurGroup).toBeDefined();
    expect(doc.notes[1].slurGroup).toBe(doc.notes[0].slurGroup);

    const violinProg = compileImportedScoreToProgram(doc, 'violin');
    const vEvents = violinProg.violinEvents!;
    expect(vEvents).toHaveLength(15);
    // Slurred first two notes must share the same down-bow stroke!
    expect(vEvents[0].bowDirection).toBe('down');
    expect(vEvents[1].bowDirection).toBe('down');
    expect(vEvents[2].bowDirection).toBe('up');
    expect(vEvents[2].leftFinger).toBe(0); // Open E5 string!
  });

  it('merges tied notes, handles <chord/> and two-staff <backup>, and unpacks compressed .mxl ZIP archives', async () => {
    const twoStaffXml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <work><work-title>Two-Staff Tie &amp; Chord Test</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <direction><sound tempo="84"/></direction>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><staff>1</staff><tie type="start"/></note>
      <note><chord/><pitch><step>E</step><octave>5</octave></pitch><duration>4</duration><staff>1</staff></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><staff>1</staff><tie type="stop"/></note>
      <backup><duration>8</duration></backup>
      <note><pitch><step>C</step><octave>3</octave></pitch><duration>8</duration><staff>2</staff></note>
    </measure>
  </part>
</score-partwise>`;

    const mxlBuffer = buildStoredMxlZip(twoStaffXml);
    const parsed = await parseScoreFileBytes(mxlBuffer, 'test-suite.mxl');

    expect(parsed.title).toBe('Two-Staff Tie & Chord Test');
    expect(parsed.bpm).toBe(84);
    // Tied C5 (2 + 2 = 4 beats) + simultaneous E5 (2 beats) + staff-2 bass C3 (4 beats) = 3 merged notes!
    expect(parsed.notes).toHaveLength(3);
    const c5 = parsed.notes.find((n) => n.midi === 72)!;
    expect(c5.durationBeats).toBe(4);
    expect(c5.staff).toBe(1);
    const c3 = parsed.notes.find((n) => n.midi === 48)!;
    expect(c3.staff).toBe(2);

    const compiled = compileImportedScoreToProgram(parsed, 'piano');
    expect(compiled.pianoEvents?.filter((e) => e.hand === 'R').length).toBe(2);
    expect(compiled.pianoEvents?.filter((e) => e.hand === 'L').length).toBe(1);
  });

  it('rejects corrupt non-MIDI / non-XML buffers with clear Chinese diagnostic errors', async () => {
    const garbage = new TextEncoder().encode('NOT_A_SCORE_FILE').buffer;
    await expect(parseScoreFileBytes(garbage, 'broken.mid')).rejects.toThrow(/无效的 MIDI/);
    await expect(parseScoreFileBytes(garbage, 'unknown.txt')).rejects.toThrow(/不支持的文件格式/);
  });
});
