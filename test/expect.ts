// 書いた人の期待（NAME.json）と、プレビューの結果を突き合わせる。
// 使い方: node out/test/expect.js <NAME.verse…> [-v]
import * as fs from "node:fs";
import * as path from "node:path";
import { check } from "../src/core/check.ts";
import { setLang } from "../src/core/i18n.ts";
import { Index } from "../src/core/index.ts";
import { measure } from "../src/core/metrics.ts";
import prelude from "../src/core/prelude.verse";
import { Query, makePrelude, type Result } from "../src/core/query.ts";
import type { Step } from "../src/core/steps.ts";
import { layout } from "../src/core/view.ts";

interface Todo { do: "click" | "wait" | "hover" | "unhover"; on?: string; sec?: number; see?: string[]; gone?: string[] }
setLang("ja");
const pre = makePrelude(prelude), more = process.argv.includes("-v"), tight = (s: string) => s.replace(/\s+/g, " ").trim();
const textsOf = (r: Result): string[] => (r.closed ? [] : r.items).flatMap((i) => layout(i.screen ?? i.view, 1920, 1080, measure).filter((b) => b.view.text && !b.hidden && b.opacity > 0.02).map((b) => tight(b.view.text!.text)));
let all = 0, good = 0, held = 0;
for (const file of process.argv.slice(2).filter((a) => a !== "-v")) {
  if (!fs.existsSync(file.replace(/\.verse$/, ".json"))) continue;
  const want = JSON.parse(fs.readFileSync(file.replace(/\.verse$/, ".json"), "utf8")) as { first: string[]; opens?: string; steps: Todo[]; rects?: { hex: string; x: number; y: number; w: number; h: number; why?: string; /** 実機の値を誰も測っておらず、どちらが正しいか決められない */ unsure?: string }[] };
  const src = fs.readFileSync(file, "utf8"), index = new Index(), name = path.basename(path.dirname(file)) + "/" + path.basename(file, ".verse");
  index.set(file, src, []);
  index.build();
  // component があればそこから、なければ仕掛けの OnBegin から始める
  const f = [...index.files.values()][0], begin = ["OnSimulate", "OnBeginSimulation", "OnBegin"].flatMap((x) => f.defs.filter((d) => d.kind === "class").flatMap((d) => d.members.filter((m) => m.name === x)))[0];
  if (f.error || !begin) { console.log(`## ${name}: 読めない ${f.error ?? "始める所が無い"}`); continue; }
  const q = new Query(index, pre), at = { file, line: begin.nameNode.span!.line, col: begin.nameNode.span!.col }, steps: Step[] = [], bad: string[] = [];
  const t0 = Date.now();
  let r = q.analyze(at), n = 0, ok = 0;
  const first = r;
  const judge = (label: string, see: string[] = [], gone: string[] = []) => {
    const got = textsOf(r), no = see.map(tight).filter((s) => s && !got.includes(s)), left = gone.map(tight).filter((s) => s && got.includes(s));
    n++;
    if (no.length || left.length) bad.push(`${label}: ${[no.length ? `無い ${JSON.stringify(no)}` : "", left.length ? `残っている ${JSON.stringify(left)}` : "", more ? `今 ${JSON.stringify(got)}` : ""].filter(Boolean).join(" ")}`); else ok++;
  };
  judge("はじめ", want.first);
  for (const s of want.steps) {
    if (s.do === "wait") steps.push({ kind: "wait", sec: s.sec! });
    else {
      const kind = { click: "OnClick", hover: "HighlightEvent", unhover: "UnhighlightEvent" }[s.do];
      const ev = r.actions.events.find((e) => e.name === kind && tight(e.label) === tight(s.on!)) ?? r.actions.events.find((e) => e.name === kind && tight(e.label).includes(tight(s.on!)));
      if (!ev) { n++; bad.push(`「${s.on}」を押せない（押せるもの: ${r.actions.events.map((e) => `${e.name}:${e.label}`).slice(0, 8).join(", ")}）`); continue; }
      steps.push({ kind: "event", key: ev.key, label: s.on! });
    }
    r = q.analyze({ ...at, steps, context: first.context });
    judge(s.do === "wait" ? `${s.sec} 秒` : `「${s.on}」`, s.see, s.gone);
  }
  // 色で見分けた color_block の位置と大きさ
  const blocks = first.items.flatMap((i) => layout(i.screen ?? i.view, 1920, 1080, measure).filter((b) => b.view.kind === "color" && !b.hidden));
  const hexOf = (v: (typeof blocks)[number]["view"]) => v.props.find((p) => p.name === "DefaultColor")?.value ?? "";
  for (const w of want.rects ?? []) {
    if (w.unsure) { held++; continue; }
    const near = (a: number[], b: number[]) => a.every((x, i) => Math.abs(x - b[i]) < 0.02);
    const rgb = [0, 2, 4].map((k) => parseInt(w.hex.replace("#", "").slice(k, k + 2), 16) / 255).map((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
    const b = blocks.find((x) => near(x.view.color!, rgb));
    n++;
    if (!b) bad.push(`#${w.hex} が無い（例 ${JSON.stringify(blocks[0]?.view.color)} ${hexOf(blocks[0]?.view)}） ${w.why ?? ""}`);
    else if (near([b.x, b.y, b.w, b.h].map((x) => x / 100), [w.x, w.y, w.w, w.h].map((x) => x / 100))) ok++;
    else bad.push(`#${w.hex}: 期待 ${[w.x, w.y, w.w, w.h]} 結果 ${[b.x, b.y, b.w, b.h].map((x) => Math.round(x * 10) / 10)} :${b.view.loc?.line} ${w.why ?? ""}`);
  }
  all += n; good += ok;
  const issues = first.items.flatMap((i) => check(i.screen ?? i.view, measure));
  console.log(`## ${name}: ${ok}/${n}  ${Date.now() - t0}ms  状況「${first.contexts.find((c) => c.id === first.context)?.label ?? ""}」 仮定 ${first.assumptions.length}${want.opens ? `  開くきっかけ: ${want.opens}` : ""}${first.note ? `  注意: ${first.note}` : ""}${first.warnings.length ? `  警告: ${first.warnings.join(" / ").slice(0, 200)}` : ""}`);
  for (const b of bad) console.log("  ✗ " + b.slice(0, more ? 2000 : 330));
  if (more) for (const i of issues) console.log(`  点検 ${JSON.stringify(i).slice(0, 200)}`);
}
console.log(`\n合計 ${good}/${all}${held ? `（ほかに、実機の値が分からず比べていないもの ${held}）` : ""}`);
if (good < all) process.exitCode = 1;
