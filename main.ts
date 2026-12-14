// main.ts — Lantern Pier entry program (Node 22, standard library only).
// The game itself is game/index.html plus game/src/*.js; screenshots/ holds
// four real renders (reel, title, shop, day-end) taken from ?shot= presets.
// Copies game/ and screenshots/ next to this file into the output directory
// and writes dossier.json with the vendored make.fun library, exactly as the
// kit starter does. Outside the grader: MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The scorer's caps for this competition (see RULES.txt): 3-4 screenshots of
// at most 256 KiB, game/ at most 993 entries and 48 MiB, dossier text 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): number {
  // Fail loudly here, where the maker can read it, if the hand-in is
  // incomplete: the grader's run output is not shown to entrants.
  if (!existsSync(join(here, 'game', 'index.html'))) {
    console.error('game/index.html is missing — nothing to hand in');
    return 1;
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(out, 'screenshots'), { recursive: true });
  }
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`Lantern Pier dossier written (${dossier.length} bytes) to ${out}`);
    return 0;
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
    } else {
      console.error(`dossier failed: ${(err as Error).message}`);
    }
    return 1;
  }
}

process.exitCode = handIn();
