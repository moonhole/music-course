#!/usr/bin/env node
/**
 * Fetches verified CC/open-source multi-sampled acoustic recordings locally into
 * web/public/assets/samples/ so OpusCore AI plays genuine Yamaha C5 Salamander Grand Piano
 * & Concert Classical Nylon Guitar audio with zero runtime CORS or external network latency.
 *
 * Licenses:
 * - Salamander Grand Piano: Alexander Holm (CC-BY 3.0), hosted via Tone.js audio archive
 * - Classical Nylon Guitar: nbrosowsky/tonejs-instruments (MIT / public acoustic samples)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_ROOT = path.resolve(__dirname, '../web/public/assets/samples');

const NOTE_TO_PC = {
  C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11,
};

function noteNameToMidi(name) {
  const m = /^([A-G]s?)(\d)$/.exec(name);
  if (!m) throw new Error(`Invalid note name: ${name}`);
  return (Number(m[2]) + 1) * 12 + NOTE_TO_PC[m[1]];
}

const PIANO_NOTES = [
  'A1', 'C2', 'Ds2', 'Fs2', 'A2',
  'C3', 'Ds3', 'Fs3', 'A3',
  'C4', 'Ds4', 'Fs4', 'A4',
  'C5', 'Ds5', 'Fs5', 'A5',
  'C6', 'Ds6', 'Fs6', 'A6', 'C7',
];

const GUITAR_NOTES = [
  'E2', 'Fs2', 'Gs2', 'A2', 'B2',
  'Cs3', 'D3', 'E3', 'Fs3', 'G3', 'A3', 'B3',
  'Cs4', 'Ds4', 'E4', 'Fs4', 'Gs4', 'A4', 'B4',
  'Cs5', 'D5', 'E5',
];

const VIOLIN_NOTES = [
  'G3', 'A3', 'C4', 'E4',
  'G4', 'A4', 'C5', 'E5',
  'G5', 'A5', 'C6', 'E6',
  'G6', 'A6', 'C7',
];

async function downloadFile(url, destPath) {
  try {
    const st = await fs.stat(destPath);
    if (st.size > 4000) return st.size;
  } catch {
    // Not downloaded yet
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 4000) {
    throw new Error(`Suspiciously small file (${buf.length} B) for ${url}`);
  }
  await fs.writeFile(destPath, buf);
  return buf.length;
}

async function fetchInstrument(id, baseUrl, notes, label, credit) {
  const dir = path.join(OUT_ROOT, id);
  await fs.mkdir(dir, { recursive: true });
  const anchors = [];
  let totalBytes = 0;

  // Fetch in small parallel batches of 6
  for (let i = 0; i < notes.length; i += 6) {
    const batch = notes.slice(i, i + 6);
    const results = await Promise.all(
      batch.map(async (note) => {
        const filename = `${note}.mp3`;
        const url = `${baseUrl}/${filename}`;
        const dest = path.join(dir, filename);
        const bytes = await downloadFile(url, dest);
        return {
          note,
          midi: noteNameToMidi(note),
          url: `/assets/samples/${id}/${filename}`,
          bytes,
        };
      }),
    );
    for (const r of results) {
      totalBytes += r.bytes;
      anchors.push({ note: r.note, midi: r.midi, url: r.url });
    }
  }

  anchors.sort((a, b) => a.midi - b.midi);
  console.log(`✓ [${id}] downloaded ${anchors.length} real multi-samples (${(totalBytes / 1024).toFixed(1)} KB)`);
  return { id, label, credit, anchors };
}

async function main() {
  await fs.mkdir(OUT_ROOT, { recursive: true });

  const piano = await fetchInstrument(
    'piano',
    'https://tonejs.github.io/audio/salamander',
    PIANO_NOTES,
    'Salamander Concert Grand Piano (Yamaha C5)',
    'Alexander Holm — Salamander Grand Piano V3 (CC-BY 3.0)',
  );

  const guitar = await fetchInstrument(
    'guitar-nylon',
    'https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/guitar-nylon',
    GUITAR_NOTES,
    'Concert Classical Nylon Guitar',
    'Tonejs-Instruments Acoustic Nylon Guitar Multi-Samples (MIT)',
  );

  const violin = await fetchInstrument(
    'violin',
    'https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/violin',
    VIOLIN_NOTES,
    'Concert Solo Violin (G3–C7)',
    'Tonejs-Instruments Acoustic Solo Violin Multi-Samples (MIT)',
  );

  const manifest = {
    version: 2,
    instruments: {
      piano,
      'guitar-nylon': guitar,
      violin,
    },
  };

  const manifestPath = path.join(OUT_ROOT, 'manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
  console.log(`\nSample manifest saved to ${manifestPath}`);
}

main().catch((err) => {
  console.error('Failed to fetch samples:', err);
  process.exit(1);
});
