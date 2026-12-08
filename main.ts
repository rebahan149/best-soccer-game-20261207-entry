// LOWTIDE LEAGUE — the hand-in program for the make.fun soccer bounty.
//
// The game itself is the static site in game/ (open game/index.html in a
// desktop browser and play; it asks the network for nothing). This program
// is what hands the entry in: it copies game/ and screenshots/ from beside
// this file into the output directory and writes dossier.json there with
// buildDossier from the kit's vendor library, so the judge reads exactly
// the files that were handed in.
//
// Run it locally the way the grader does, with MAKEFUN_OUTPUT_DIR as the
// stand-in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// It runs on Node 22 with the standard library only, and writes the same
// bytes every run: the copy is a plain recursive copy and buildDossier is
// deterministic over the same tree.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this bounty, as the kit states them: the dossier text
// is capped at 160 KiB, screenshots at 4 files of 256 KiB, game/ at 993
// entries and 48 MiB with no path over 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

/** Total bytes of a directory tree, for the one-line summary at the end. */
function treeBytes(dir: string): number {
  let total = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    total += st.isDirectory() ? treeBytes(p) : st.size;
  }
  return total;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const kb = (n: number): string => `${(n / 1024).toFixed(1)} KiB`;
  console.log(`lowtide: game/ ${kb(treeBytes(join(outDir, 'game')))}, dossier.json ${kb(dossier.length)} -> ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`lowtide: the dossier library refused this entry: ${err.message}`);
    console.error('lowtide: fix the named file or cap, then run main.ts again before submitting.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
