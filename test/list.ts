// 使い方: node out/test/list.js <フォルダ> ： 画面が出る関数・クラスを、部品の種類と数つきで並べる（1 行 1 件のタブ区切り）。
import { loadProject } from "../src/core/load.ts";
import { Query, makePrelude } from "../src/core/query.ts";
import type { View } from "../src/core/view.ts";
import type { Def } from "../src/core/index.ts";
import prelude from "../src/core/prelude.verse";
const index = loadProject(process.argv[2]), q = new Query(index, makePrelude(prelude));
index.build();
const visit = (d: Def) => {
  if (d.kind === "module") return d.members.forEach(visit);
  if (!d.file.usings.some((u) => /\/UI$/.test(u)) || /Digest/.test(d.file.path)) return;
  if (d.kind === "class") d.members.filter((m) => m.kind === "func").forEach(visit);
  if (d.kind !== "class" && d.kind !== "func") return;
  const s = d.nameNode.span!, r = q.analyze({ file: d.file.path, line: s.line, col: s.col });
  if (!r.items.length) return;
  const n = new Map<string, number>();
  const walk = (v: View) => { n.set(v.kind, (n.get(v.kind) ?? 0) + 1); v.kids.forEach((k) => walk(k.view)); };
  r.items.forEach((i) => walk(i.view));
  console.log([d.file.path, s.line, s.col, (d.owner ? d.owner.name + "." : "") + d.name, r.title, r.kind, r.items.length, r.items[0].view.kind, [...n].map(([k, c]) => k + c).join(","), r.ms].join("\t"));
};
for (const f of index.files.values()) f.defs.forEach(visit);
