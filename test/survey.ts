// 使い方: node out/test/survey.js <フォルダ…>
// widget を返す関数とクラスを全部ためして、画面まで組み立てられた割合と、引っかかった所を数える。
import { loadProject } from "../src/core/load.ts";
import { Query, makePrelude } from "../src/core/query.ts";
import { Interp } from "../src/core/interp.ts";
import { layout, naturalSize, type View } from "../src/core/view.ts";
import { measure } from "../src/core/metrics.ts";
import { toVerse } from "../src/core/params.ts";
import type { Def } from "../src/core/index.ts";
import prelude from "../src/core/prelude.verse";
const pre = makePrelude(prelude);
for (const root of process.argv.slice(2).filter((x) => !x.startsWith("--"))) {
  const index = loadProject(root), q = new Query(index, pre), it = new Interp(index, pre);
  index.build();
  const bad = [...index.files.values()].filter((f) => f.error);
  let n = 0, shown = 0, clean = 0, ms: number[] = [];
  const miss: string[] = [], rough: string[] = [], crash: string[] = [];
  let trips = 0; const off: string[] = [];
  const visit = (d: Def) => {
    if (["class", "module", "interface"].includes(d.kind)) d.members.forEach(visit);
    if (d.kind !== "func" || !d.body || /_?Test|_Samples/.test(d.file.path)) return;
    const r = d.ret?.type === "Identifier" ? it.resolve(d.ret.text!, d.file, d.mod) : null;
    if (!r || !it.isWidgetDef(r)) return;
    n++;
    const id = `${d.file.path.split(/[\\/]/).pop()}:${d.nameNode.span!.line} ${d.name}`;
    try {
      const x = q.analyze({ file: d.file.path, line: d.nameNode.span!.line, col: d.nameNode.span!.col });
      ms.push(x.ms);
      if (!x.items.length) { miss.push(id); return; }
      shown++;
      let unk = 0;
      const walk = (v: View) => { if (v.kind === "unknown" || v.text?.text.includes("‹")) unk++; v.kids.forEach((k) => walk(k.view)); };
      for (const i of x.items) { walk(i.view); const [w, h] = naturalSize(i.view, measure); layout(i.view, w, h, measure); }
      // 値を編集の形にして書き戻しても、見た目が変わらないこと
      if (process.argv.includes("--roundtrip")) {
        const face = (r: typeof x) => JSON.stringify(r.items.map((i) => i.view), (k, v) => (["id", "loc", "stack", "src", "props"].includes(k) ? undefined : v));
        for (const s of x.samples) {
          const text = toVerse(s.param);
          if (!text) continue;
          trips++;
          const y = q.analyze({ file: d.file.path, line: d.nameNode.span!.line, col: d.nameNode.span!.col, context: x.context, samples: { [s.key]: text } });
          const a = face(x), b = face(y);
          if (a !== b || y.warnings.length > x.warnings.length) { let i = 0; while (a[i] === b[i] && i < a.length) i++; off.push(`${id} [${s.group}] ${s.name} = ${text.slice(0, 160)}\n        ${a.slice(Math.max(0, i - 30), i + 70)}\n        ${b.slice(Math.max(0, i - 30), i + 70)} ${y.warnings.join().slice(0, 100)}`); }
        }
      }
      if (unk || x.warnings.length) rough.push(`${id} 不明${unk} ${x.warnings.join()}`); else clean++;
    } catch (e) { crash.push(`${id} ${(e as Error)?.stack?.split("\n").slice(0, 3).join(" ") ?? JSON.stringify(e)}`); }
  };
  for (const f of index.files.values()) f.defs.forEach(visit);
  // UI を使うファイルの、いろいろな位置から（--anywhere=個数 おきの識別子）
  const step = Number(/--anywhere=(\d+)/.exec(process.argv.join(" "))?.[1] ?? 0);
  if (step) {
    let all = 0, hit = 0, slow = 0, sum = 0, worst = 0; const none = new Map<string, number>();
    for (const f of index.files.values()) {
      if (!f.usings.some((u) => /\/UI$/.test(u)) || /_?Test|_Samples|Digest/.test(f.path)) continue;
      const ids: { l: number; c: number; t: string }[] = [];
      const walk = (n: any) => { if (n.type === "Identifier" && n.span) ids.push({ l: n.span.line, c: n.span.col, t: n.text }); n.children.forEach(walk); };
      walk(f.root);
      for (let i = 0; i < ids.length; i += step) {
        const p = ids[i]; all++;
        try { const x = q.analyze({ file: f.path, line: p.l, col: p.c }); if (x.items.length) hit++; else { const k = `${f.path.split(/[\\/]/).pop()} (${x.title})`; none.set(k, (none.get(k) ?? 0) + 1); } sum += x.ms; worst = Math.max(worst, x.ms); if (x.ms > 500) { slow++; if (process.argv.includes("--slow")) console.log(x.ms, f.path.split(/[\\/]/).pop(), p.l, p.c, p.t, x.title, x.kind); } }
        catch (e) { crash.push(`${f.path}:${p.l}:${p.c} ${(e as Error)?.stack?.split("\n").slice(0, 4).join(" ") ?? JSON.stringify(e)}`); }
      }
    }
    console.log(`\nどこからでも: ${hit} / ${all}（${((hit / all) * 100).toFixed(1)}%）、平均 ${Math.round(sum / all)}ms、最大 ${worst}ms、0.5 秒超え ${slow}`);
    console.log("   " + [...none].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${v} ${k}`).join("\n   "));
  }
  ms.sort((a, b) => a - b);
  console.log(`\n== ${root}\n${index.files.size} files, 構文エラー ${bad.length}\nwidget を返す関数 ${n}、表示できた ${shown}、不明な部品なし ${clean}、ms 中央 ${ms[ms.length >> 1]} 最大 ${ms[ms.length - 1]}`);
  for (const [t, l] of [["出ない", miss], ["不明あり", rough], ["落ちた", crash], [`書き戻すと変わる ${off.length} / ${trips}`, off]] as const) if (l.length) console.log(`-- ${t}\n   ` + l.slice(0, 25).join("\n   "));
  if (bad.length) console.log(bad.slice(0, 5).map((f) => `${f.path} ${f.error}`).join("\n"));
}
