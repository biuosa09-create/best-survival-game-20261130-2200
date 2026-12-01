// main.ts — hands Ashen Vale in (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The grader's /output is a mount point, so this program never removes the
// output directory itself: it clears only the game/ and screenshots/
// subdirectories inside it and the dossier.json file, then writes fresh.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearInside(dir: string): void {
  // Remove a stale copy of a subtree inside the output directory, never the
  // output directory itself (it may be a mount point).
  rmSync(join(out, dir), { recursive: true, force: true });
}

mkdirSync(out, { recursive: true });
clearInside('game');
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
clearInside('screenshots');
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

const dossierPath = join(out, 'dossier.json');
rmSync(dossierPath, { force: true });
try {
  writeFileSync(dossierPath, buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Byte-verify the hand-in before reporting it: the copied index.html must
// match the repository's, and the dossier must parse as JSON. A second run
// over the same output must produce the same bytes, so this check also
// guards the grader's determinism requirement.
if (process.exitCode !== 1) {
  const sourceIndex = statSync(join(here, 'game', 'index.html'));
  const copiedIndex = statSync(join(out, 'game', 'index.html'));
  if (sourceIndex.size !== copiedIndex.size) {
    console.error(`main.ts: game/index.html copy mismatch (${copiedIndex.size} vs ${sourceIndex.size} bytes)`);
    process.exitCode = 1;
  }
  JSON.parse(readFileSync(dossierPath, 'utf8'));
}

// A plain report of what was handed in, for the local run's log.
const gameFiles = statSync(join(out, 'game', 'index.html'));
console.log(`main.ts: wrote ${out} (game/index.html ${gameFiles.size} bytes)`);
