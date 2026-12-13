// Ashen Banner entrypoint: hands the static game, its screenshots and the
// dossier to the grader. Run with Node 22:  node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

for (const part of ["game", "screenshots"]) {
  const src = join(here, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ beside main.ts`);
  const dest = join(outDir, part);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

const shots = readdirSync(join(outDir, "screenshots")).filter(f => /\.(png|jpe?g)$/i.test(f));
if (shots.length < 3 || shots.length > 4) throw new Error(`need 3-4 screenshots, found ${shots.length}`);

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log(`Ashen Banner handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outDir}`);
