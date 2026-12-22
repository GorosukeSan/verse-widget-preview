import { toVerse } from "../src/core/params.ts";
// 使い方: node out/test/cli.js <file.verse> <行> <列|名前> [--ctx id] [--time 秒] [--json]
import { loadProject, projectRoot } from "../src/core/load.ts";
import { Query, makePrelude } from "../src/core/query.ts";
import { layout, naturalSize, type View } from "../src/core/view.ts";
import { measure } from "../src/core/metrics.ts";
import prelude from "../src/core/prelude.verse";
import * as path from "node:path";
import * as fs from "node:fs";
const [f0, line, what, ...rest] = process.argv.slice(2);
const opt = (n: string) => { const i = rest.indexOf(n); return i < 0 ? undefined : rest[i + 1]; };
const file = path.resolve(f0), root = opt("--root") ?? projectRoot(file);
let t = Date.now();
const index = loadProject(root);
const q = new Query(index, makePrelude(prelude));
if (rest.includes("--trace")) q.trace = (l) => console.error(l.join("\n"));
const src = fs.readFileSync(file, "utf8").split(/\r?\n/);
let ln = Number(line), col = Number(what);
if (!ln) { ln = src.findIndex((l) => l.includes(line)) + 1; }
if (!col) col = src[ln - 1].indexOf(what ?? line) + 1;
console.error(`${index.files.size} files ${Date.now() - t}ms at ${ln}:${col}`);
const r = q.analyze({ file, line: ln, col, context: opt("--ctx"), time: Number(opt("--time") ?? 0) });
if (rest.includes("--json")) { fs.writeFileSync(opt("--json")!, JSON.stringify(r)); }
const m = measure;
console.log(`${r.title} [${r.kind}] ctx=${r.context} ${r.ms}ms ${r.note}`);
console.log("contexts:", r.contexts.map((c) => `${c.id === r.context ? "*" : ""}${c.label}`).join(" | "));
for (const i of r.items) {
  const s = i.view.kind === "canvas" ? [1920, 1080] : naturalSize(i.view, m);
  const box = new Map(layout(i.view, s[0], s[1], m).map((b) => [b.view, b]));
  const p = (v: View, d: number) => {
    const b = box.get(v);
    console.log("  ".repeat(d) + `${v.cls}${v.label !== v.cls ? ` "${v.label}"` : ""} ${b ? `${b.x.toFixed(0)},${b.y.toFixed(0)} ${b.w.toFixed(0)}x${b.h.toFixed(0)}` : "-"}${v.vis !== "Visible" ? " " + v.vis : ""}${v.alpha !== undefined ? ` a=${v.alpha}` : ""}${v.note ? ` (${v.note})` : ""}`);
    v.kids.forEach((k) => p(k.view, d + 1));
  };
  console.log(`-- ${i.label} ${s.map((x) => x.toFixed(0)).join("x")}${i.screen ? " (画面あり)" : ""}`);
  p(i.view, 1);
}
console.log("仮定:", r.assumptions.map((a) => `${path.basename(a.loc.file)}:${a.loc.line} ${a.text} = ${a.value}`).join("\n      "));
console.log("値:", r.samples.map((a) => `[${a.group}] ${a.name}:${a.type} = ${toVerse(a.param) ?? ""}`.slice(0, 400)).join("\n      "));
console.log("イベント:", r.actions.events.map((e) => `${e.label}.${e.name}(${e.args.map((a) => a.name).join()})`).join(" | "), "次:", r.actions.next);
for (const t of r.actions.targets) console.log("関数:", t.label, r.actions.funcs[t.cls].map((f) => `${f.name}(${f.args.map((a) => a.name).join()})`).join(" ").slice(0, 700));
if (r.warnings.length) console.log("警告:", r.warnings);
