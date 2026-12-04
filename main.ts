// Hand-in program for OVERPRINT: copies static game/ and screenshots/ to /output
// and writes /output/dossier.json using make.fun's vendored dossier builder.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryAssets(srcRoot: string, destRoot: string): void {
  mkdirSync(destRoot, { recursive: true });
  cpSync(join(srcRoot, 'game'), join(destRoot, 'game'), { recursive: true });
  const shotsSrc = join(srcRoot, 'screenshots');
  const shotsDest = join(destRoot, 'screenshots');
  mkdirSync(shotsDest, { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDest, { recursive: true });
  }
}

function writeEntryDossier(destRoot: string): void {
  try {
    const dossierBytes = buildDossier(destRoot, GATE_CAPS);
    writeFileSync(join(destRoot, 'dossier.json'), dossierBytes);
    if (process.env.MAKEFUN_OUTPUT_DIR) {
      console.log(`OVERPRINT v2 dossier written (${dossierBytes.byteLength} bytes) to ${destRoot}`);
    }
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Dossier rejected: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

copyEntryAssets(rootDir, outDir);
writeEntryDossier(outDir);
