// ASHEN QUILL — entry hand-in.
//
// This program assembles the submission folder for the make.fun bounty:
// it mirrors the playable game and its screenshots into the output
// directory, then asks the kit library to describe that folder as a
// dossier. Nothing here touches the network and nothing is random, so
// the same input folder always produces the same output bytes —
// running this twice must give two identical trees.
//
// Usage:
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
// Without the variable the output goes to /output, the folder the
// grader mounts for the entry.

import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as dossierKit from './vendor/makefun-game.ts';

// --- knobs ---------------------------------------------------------------

// Where the finished entry lands. The grader mounts its own folder at
// /output; a local run points somewhere disposable instead.
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The folders of this repo that make up the entry. The dossier only ever
// looks at these two, so nothing else in the repo can leak into it.
const HAND_IN_DIRS = ['game', 'screenshots'] as const;

// The dossier caps come from the bounty gate. Only the text budget
// shapes the dossier bytes; the rest only refuse an oversized entry,
// so they are set to the gate's own numbers and never tuned.
const TEXT_BUDGET_BYTES = 163840;
const SHOT_COUNT_LIMIT = 4;
const SHOT_SIZE_LIMIT = 262144;
const GAME_ENTRY_LIMIT = 993;
const GAME_SIZE_LIMIT = 50331648;

// --- copying -------------------------------------------------------------

/**
 * Mirror one directory tree into another, file by file, byte for byte.
 * Directories are created as they are met; every regular file is copied
 * over whatever was there before. Anything that is neither a file nor a
 * directory (a link, a socket) is skipped here — the dossier builder
 * refuses such entries in game/ anyway, so they can never slip through.
 */
function mirrorTree(fromDir: string, toDir: string): { files: number; bytes: number } {
  mkdirSync(toDir, { recursive: true });
  let files = 0;
  let bytes = 0;
  for (const name of readdirSync(fromDir)) {
    const from = join(fromDir, name);
    const to = join(toDir, name);
    const info = statSync(from);
    if (info.isDirectory()) {
      const sub = mirrorTree(from, to);
      files += sub.files;
      bytes += sub.bytes;
    } else if (info.isFile()) {
      copyFileSync(from, to);
      files += 1;
      bytes += info.size;
    }
  }
  return { files, bytes };
}

// --- the hand-in ---------------------------------------------------------

/**
 * Copy the entry into `outDir` and write its dossier next to it.
 * The dossier is built from the copied tree, never from the repo, so
 * what the scorer reads is exactly what was handed in.
 */
function handIn(repoRoot: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  let copiedFiles = 0;
  let copiedBytes = 0;
  for (const dir of HAND_IN_DIRS) {
    const part = mirrorTree(join(repoRoot, dir), join(outDir, dir));
    copiedFiles += part.files;
    copiedBytes += part.bytes;
  }

  const caps = {
    text_max_bytes: TEXT_BUDGET_BYTES,
    screenshots: { max: SHOT_COUNT_LIMIT, max_bytes: SHOT_SIZE_LIMIT },
    game_max_files: GAME_ENTRY_LIMIT,
    game_max_bytes: GAME_SIZE_LIMIT,
  };
  const dossier = dossierKit.buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  console.log(
    `ASHEN QUILL handed in: ${copiedFiles} files (${copiedBytes} bytes) copied, ` +
      `dossier.json ${dossier.length} bytes -> ${outDir}`,
  );
}

// The folder this file lives in is the repo root, wherever the program
// was launched from.
const repoRoot = dirname(fileURLToPath(import.meta.url));
handIn(repoRoot, OUTPUT_DIR);
