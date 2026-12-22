// ディスクの .verse を読み、フォルダからモジュールの道筋を決める（VS Code には依存しない）。
import * as fs from "node:fs";
import * as path from "node:path";
import { Index } from "./index.ts";

/** .verse の置き場の根（UEFN のプロジェクトなら Content、無ければ見つけた一番上の Verse フォルダ） */
export function projectRoot(file: string): string {
  let d = path.dirname(file), top = d, gap = 0;
  for (let i = 0; i < 24; i++) {
    let names: string[] = [];
    try { names = fs.readdirSync(d); } catch { break; }
    if (names.some((n) => /\.(uefnproject|uplugin|uproject)$/i.test(n))) { const c = path.join(d, "Content"); return file.startsWith(c) ? c : d; }
    if (names.some((n) => n.endsWith(".verse")) || path.basename(d) === "Content") { if (gap <= 2) { top = d; gap = 0; } } else gap++; // 離れた親にたまたまある .verse までは広げない
    if (path.basename(d) === "Content") return d;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return top;
}
/** root の下の .verse を、名前の順に少しずつ返す。大きすぎる場所を選ばれても終わるように、数に上限を置く */
export function* walkVerse(root: string, left = { files: 6000, dirs: 20000 }): Generator<string[]> {
  if (left.dirs-- <= 0) return;
  let es: fs.Dirent[], found: string[] = [];
  try { es = fs.readdirSync(root, { withFileTypes: true }); } catch { return; } // 読めないフォルダは飛ばす
  for (const e of es) {
    if (left.files <= 0) break;
    const p = path.join(root, e.name);
    if (e.isDirectory()) {
      if (/^(node_modules|\.|Intermediate|Saved|Binaries|__External)/.test(e.name)) continue;
      yield found;
      found = [];
      yield* walkVerse(p, left);
    } else if (e.name.endsWith(".verse") && !e.name.endsWith(".digest.verse")) { found.push(p); left.files--; }
  }
  yield found;
}
export const moduleOf = (root: string, file: string): string[] => path.relative(root, path.dirname(file)).split(path.sep).filter((x) => x && x !== "..");
export function loadProject(root: string, index = new Index()): Index {
  for (const f of [...walkVerse(root)].flat()) index.set(f, fs.readFileSync(f, "utf8"), moduleOf(root, f));
  return index;
}
