// .verse の画面を PNG にし、部品の一覧と問題の候補を出すコマンド。使い方は HELP。
import * as fs from "node:fs";
import * as path from "node:path";
import { check, type Issue } from "../core/check.ts";
import { setLang } from "../core/i18n.ts";
import type { Def, Node } from "../core/index.ts";
import { Interp } from "../core/interp.ts";
import { loadProject, projectRoot } from "../core/load.ts";
import { measure } from "../core/metrics.ts";
import { toVerse } from "../core/params.ts";
import prelude from "../core/prelude.verse";
import { Query, makePrelude, type Item, type Request, type Result } from "../core/query.ts";
import { layout, naturalSize, shows, slot, type View } from "../core/view.ts";
import { Thumbs } from "../host/thumbs.ts";
import { UefnMcp } from "../host/uefnMcp.ts";
import { drive, type Act, type Plan } from "./drive.ts";
import { findBrowser, shot, uiPage } from "./shot.ts";

const HELP = `使い方: node dist/cli.js <ファイル.verse>[:行] [オプション]
  行も --find も無ければ、そのファイルの中で画面が出る関数・クラスを全部見る。

  --find <文字列>       見る場所（最初に出てくる行）。関数名・クラス名など
  --out <フォルダ>      PNG の保存先（既定: 一時フォルダ）      --no-image  画像を作らない
  --ctx <文字列>        どこから呼ばれたときか（「状況」に出る名前の一部）
  --set <名前=式>       引数やメンバーの値を Verse の式で決める（何度でも）
  --if <文字列=true>    仮定した分岐の成否を決める（何度でも）
  --do <操作>           順に当てる（何度でも）: click:文字 / event:名前 / call:関数(引数=式,…) / wait:秒
  --time <秒>           最初に進めておく時間
  --players <人数>      いるプレイヤーの数（既定 1）。--who <番号> で、何人目の画面を見るか（0 なら全員）
  --wbp                 Widget Blueprint の中身を、開いている UEFN から MCP で読む（読み取りだけ）
  --root <フォルダ>     プロジェクトの根（既定: 自動）           --max <数>  見る場所の上限（既定 12）
  --json                結果を JSON で出す`;

interface Shown { title: string; kind: string; at: string; context: string; contexts: string[]; images: string[]; tree: string[]; issues: (Issue & { where: string })[]; notes: string[]; events: string[]; calls: string[]; values: string[] }

function args(argv: string[]) {
  const o: Record<string, string[]> = {}, rest: string[] = [], flags = new Set(["no-image", "json", "wbp", "help"]);
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([\w-]+)(?:=([\s\S]*))?$/.exec(argv[i]);
    if (!m) rest.push(argv[i]); else (o[m[1]] ??= []).push(m[2] ?? (flags.has(m[1]) ? "" : argv[++i] ?? ""));
  }
  return { o, rest };
}
const pairs = (l: string[] = []): Record<string, string> => Object.fromEntries(l.map((s) => { const i = s.indexOf("="); return [s.slice(0, i).trim(), s.slice(i + 1).trim()]; }));
function act(s: string): Act {
  const [, kind, what] = /^(\w+):([\s\S]*)$/.exec(s) ?? [];
  if (kind === "wait") return { wait: Number(what) || 1 };
  if (kind === "click" || kind === "event") return { event: what };
  if (kind === "call") { const m = /^(?:(.+)\.)?(\w+)\s*(?:\(([\s\S]*)\))?$/.exec(what); if (m) return { on: m[1], call: m[2], args: m[3] ? pairs(m[3].split(/,(?![^(]*\))/)) : {} }; }
  throw new Error(`--do の書き方が分からない: ${s}`);
}

/** ファイルの中で画面が出そうな場所: 画面を作るクラス、widget を返す関数、プレイヤーの画面に足す関数 */
function places(defs: Def[], returnsWidget: (d: Def) => boolean): Def[] {
  const out: Def[] = [];
  const visit = (d: Def) => {
    if (d.kind === "module") d.members.forEach(visit);
    else if (d.kind === "class") { out.push(d); d.members.forEach(visit); }
    else if (d.kind === "func" && d.body && (returnsWidget(d) || says(d.body, "GetPlayerUI"))) out.push(d);
  };
  defs.forEach(visit);
  return out;
}
/** 2 人で同じことをしても、1 人目の画面が同じに変わるか。部品を 1 つの変数に入れていると、最後の人の分しか変わらない */
function mixed(q: Query, req: Request): boolean {
  const look = (players: number) => { const r = q.analyze({ ...req, players, who: 1 }); return r.items.map((i) => face(i.view)).join("\n"); };
  return look(1) !== look(2);
}
const says = (x: Node, name: string): boolean => x.text === name || x.children.some((c) => says(c, name));
const face = (v: View): string => JSON.stringify(v, (k, x) => (["id", "loc", "stack", "props", "ref"].includes(k) ? undefined : x));

function treeOf(v: View): string[] {
  const [w, h] = naturalSize(v, measure), box = new Map(layout(v, w, h, measure).map((b) => [b.view, b])), out: string[] = [];
  const put = (x: View, d: number) => {
    const b = box.get(x), t = x.text?.text.replace(/\s+/g, " ").slice(0, 40);
    out.push(`${"  ".repeat(d)}${x.cls}${t !== undefined ? ` "${t}"` : x.label && x.label !== x.cls ? ` ${x.label}` : ""}${b ? ` ${[b.x, b.y].map(Math.round)} ${Math.round(b.w)}x${Math.round(b.h)}` : ""}${x.vis !== "Visible" ? ` [${x.vis}]` : ""}${x.enabled ? "" : " [無効]"}${x.loc ? ` :${x.loc.line}` : ""}`);
    x.kids.forEach((k) => put(k.view, d + 1));
  };
  put(v, 0);
  return out;
}

async function main() {
  const { o, rest } = args(process.argv.slice(2));
  if (!rest[0] || o.help) { console.log(HELP); return; }
  setLang("ja");
  const m = /^(.*\.verse)(?::(\d+))?(?::\d+)?$/i.exec(rest[0]);
  if (!m || !fs.existsSync(m[1])) throw new Error(`.verse ファイルが見つからない: ${rest[0]}`);
  const file = path.resolve(m[1]), root = path.resolve(o.root?.[0] ?? projectRoot(file));
  const index = loadProject(root), q = new Query(index, makePrelude(prelude));
  index.build();
  const f = index.files.get(file);
  if (!f) throw new Error(`根 ${root} の中に無いファイル。--root で指定する`);
  const lines = f.source.split(/\r?\n/), at: Request[] = [];
  const find = o.find?.[0], line = m[2] ? Number(m[2]) : find ? lines.findIndex((l) => l.includes(find)) + 1 : 0;
  if (find && !line) throw new Error(`「${find}」がファイルの中に無い`);
  const auto = !line, players = Number(o.players?.[0] ?? 1), crowd = { players, who: Number(o.who?.[0] ?? (players > 1 ? 0 : 1)) };
  if (line) at.push({ ...crowd, file, line, col: (find ? lines[line - 1].indexOf(find) : lines[line - 1]?.search(/\S/) ?? 0) + 1 });
  else { const it = new Interp(index, q.prelude); for (const d of places(f.defs, (x) => { const t = x.ret?.type === "Identifier" ? it.resolve(x.ret.text!, x.file, x.mod) : null; return !!t && it.isWidgetDef(t); })) at.push({ ...crowd, file, line: d.nameNode.span!.line, col: d.nameNode.span!.col }); }

  const thumbs = new Thumbs(root), browser = o["no-image"] ? null : findBrowser(), out = path.resolve(o.out?.[0] ?? path.join(process.env.TEMP ?? ".", "verse-widget-preview"));
  if (browser) fs.mkdirSync(out, { recursive: true });
  const mcp = o.wbp ? new UefnMcp(process.env.UEFN_MCP_URL ?? "http://127.0.0.1:8000/mcp") : null, loaded = new Map<string, View | string>();
  const fill = async (v: View, notes: Set<string>): Promise<View> => {
    if (v.kind === "wbp" && v.asset) {
      if (!mcp) { notes.add(`Widget Blueprint ${v.asset} の中身は見ていない（--wbp を付けると UEFN から読む）`); return v; }
      if (!loaded.has(v.asset)) loaded.set(v.asset, await mcp.load(v.asset).then((x) => x.view, (e: Error) => e.message));
      const got = loaded.get(v.asset)!;
      if (typeof got === "string") { notes.add(`${v.asset}: ${got}`); return v; }
      return { ...v, kids: [{ slot: slot(), view: got }] };
    }
    const kids: View["kids"] = [];
    for (const k of v.kids) kids.push({ ...k, view: await fill(k.view, notes) });
    return { ...v, kids };
  };

  const shown: Shown[] = [], had = new Set<string>(), max = Number(o.max?.[0] ?? 12), blank: string[] = [];
  const hidden: string[] = [];
  let more = 0;
  for (const req of at) {
    let r: Result = q.analyze(req);
    const notes = new Set<string>(), plan: Plan = { samples: pairs(o.set), choices: Object.fromEntries(Object.entries(pairs(o.if)).map(([k, v]) => [k, v !== "false"])), steps: (o.do ?? []).map(act) };
    if (o.time) { req.time = Number(o.time[0]); r = q.analyze(req); }
    if (o.ctx) { const c = r.contexts.find((x) => x.id === o.ctx[0]) ?? r.contexts.find((x) => x.label.includes(o.ctx[0])); if (c) { req.context = c.id; r = q.analyze(req); } else notes.add(`状況が無い: ${o.ctx[0]}`); }
    r = drive(q, req, r, plan, (s) => notes.add(s));
    if (auto && r.loc && (r.loc.file !== file || r.loc.line !== req.line)) continue; // 画面ではないものから、使っている画面へ飛んだだけ
    if (!r.items.length) { if (!auto) blank.push(`${req.line} 行目: ${r.note}`); continue; }
    // 呼び出し元の画面が分かっていれば、その画面で確かめる
    const views = new Map<string, Item>();
    for (const i of r.items) { const v = await fill(i.screen && !auto ? i.screen : i.view, notes); views.set(face(v), { label: i.label, view: v, screen: null, who: i.who }); }
    if (auto && ![...views.values()].some((i) => shows(i.view))) { hidden.push(r.title); continue; }
    const key = [...views.keys()].join("\n");
    if (auto && had.has(key)) continue; // 同じ画面が別の入口から出ただけ
    had.add(key);
    if (shown.length >= max) { more++; continue; }
    if (mixed(q, req)) notes.add("同じコードで作った画面なのに、プレイヤーごとに中身が違う。部品を 1 つの変数に入れていて、最後の人の分しか更新していないかもしれない");
    for (const [k, d] of r.actions.done.entries()) notes.add(`操作 ${k + 1}: ${d.step.kind === "wait" ? `${d.step.sec} 秒待つ` : d.step.label} → ${d.ok ? "できた" : "できなかった"}${d.text ? `（${d.text}）` : ""}`);
    r.warnings.forEach((w) => notes.add(w));
    r.stale.forEach((w) => notes.add(`構文エラーのため前の内容: ${w}`));
    r.assumptions.forEach((a) => notes.add(`仮定: ${a.text} = ${a.value}（${path.basename(a.loc.file)}:${a.loc.line}）`));
    const s: Shown = {
      title: r.title, kind: r.kind, at: `${file}:${r.loc?.line ?? req.line}`, context: r.contexts.find((c) => c.id === r.context)?.label ?? "", contexts: r.contexts.map((c) => c.label), images: [], tree: [], issues: [], notes: [],
      events: r.actions.events.map((e) => `${e.label}.${e.name}`), calls: r.actions.targets.flatMap((t) => r.actions.funcs[t.cls].map((x) => `${t.label}.${x.name}`)).slice(0, 30), values: r.samples.map((x) => `${x.name}: ${x.type} = ${(toVerse(x.param) ?? "").slice(0, 100)}`).slice(0, 30),
    };
    if (o.ui?.[0] && !shown.length) await uiPage(r, thumbs, o.ui[0]); // 開発用: 拡張の画面全体を HTML に
    let n = 0;
    for (const i of [...views.values()].slice(0, 4)) {
      s.tree.push(...treeOf(i.view));
      for (const x of check(i.view, measure)) s.issues.push({ ...x, where: x.loc ? `${x.loc.file}:${x.loc.line}` : "" });
      if (!browser) continue;
      const png = path.join(out, `${path.basename(file, ".verse")}_${r.title.replace(/[^\w.-]+/g, "_")}${n++ ? `_${n}` : ""}.png`);
      await shot(browser, r, i, thumbs, png).then(() => s.images.push(png), (e: Error) => { notes.add(`画像を作れなかった: ${e.message.slice(0, 200)}`); });
    }
    s.notes = [...notes];
    shown.push(s);
  }
  if (!o["no-image"] && !browser) blank.push("Edge / Chrome が見つからないので画像は無い（BROWSER_EXE で場所を指定できる）");
  if (f.error) blank.unshift(`構文エラー: ${f.error}`);
  if (hidden.length) blank.push(`はじめは何も見えない: ${hidden.slice(0, 12).join("、")}（--find で選び、--do や --time で出したあとを見る）`);
  if (more) blank.push(`ほかに ${more} 件。--max か :行 で見る`);
  if (o.json) { console.log(JSON.stringify({ file, root, screens: shown, notes: blank }, null, 1)); return; }
  const list = (head: string, l: string[], cut = 60) => { if (l.length) console.log(`${head}\n${l.slice(0, cut).map((x) => "  " + x).join("\n")}${l.length > cut ? `\n  … ほか ${l.length - cut}` : ""}`); };
  for (const s of shown) {
    console.log(`\n## ${s.title}（${s.kind}） ${s.at}`);
    console.log(`状況: ${s.context}${s.contexts.length > 1 ? ` ／ 選べる: ${s.contexts.join("、")}` : ""}`);
    list("画像", s.images);
    list("問題の候補", s.issues.map((x) => `${x.level === "error" ? "×" : "△"} [${x.rule}] ${x.text}  ${x.where}`));
    list("気をつけること", s.notes, 20);
    list("部品（位置 大きさ :行）", s.tree, auto ? 24 : 80);
    if (!auto) { list("できる操作", [...s.events.map((e) => `--do event:"${e}"`), ...(s.calls.length ? [`--do call: ${s.calls.join(", ")}`] : [])], 14); list("変えられる値（--set）", s.values, 20); }
  }
  list(shown.length ? "\nほか" : "画面が出る場所が無い", blank);
}
main().then(() => process.exit(0), (e: Error) => { console.error("失敗: " + e.message); process.exit(1); });
