// Zephyr Ledger — hand-in script.
// Copies the finished game and its screenshots to the output folder,
// then asks the kit helper to summarise everything into dossier.json.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The caps the competition grader enforces for this entry.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) {
    throw new Error(`missing ${name}/ next to main.ts — nothing to hand in`);
  }
  cpSync(from, join(outDir, name), { recursive: true });
  // Sorted hand-in listing, so a human can eyeball exactly what shipped.
  const listing = readdirSync(from, { recursive: true })
    .map(String)
    .sort();
  console.log(`copied ${name}/ -> ${join(outDir, name)} (${listing.length} entries)`);
  for (const entry of listing) console.log(`  ${name}/${entry}`);
  if (name === 'screenshots' && (listing.length < 3 || listing.length > 4)) {
    console.warn(
      `warning: screenshots/ holds ${listing.length} file(s); the rules want 3 or 4`,
    );
  }
  if (name === 'game' && !existsSync(join(from, 'index.html'))) {
    console.warn('warning: game/index.html is missing — the entry will not open');
  }
}

function main(): void {
  mkdirSync(outDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`wrote dossier.json (${dossier.length} bytes)`);
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
  } else {
    console.error(`hand-in failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exitCode = 1;
}
