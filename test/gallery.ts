// 使い方: node out/test/gallery.js <一覧.json> <出力フォルダ>
// 画面と同じ webview.js を見えないブラウザで動かし、一覧の場所ごとに 1 枚ずつ撮る。playwright-core の場所は環境変数 PLAYWRIGHT。
// 一覧: [{ name, root, file, find, context?, samples?: {名前: 式}, choices?, screen?, time?, bg? }]  find は最初に出る文字列（"#2:" を付けると 2 番目）
import * as fs from "node:fs";
import * as path from "node:path";
import { loadProject } from "../src/core/load.ts";
import { toVerse } from "../src/core/params.ts";
import { Thumbs } from "../src/host/thumbs.ts";
import { setLang } from "../src/core/i18n.ts";
import type { View } from "../src/core/view.ts";
import { Query, makePrelude, type Request } from "../src/core/query.ts";
import { drive, type Act } from "../src/cli/drive.ts";
import prelude from "../src/core/prelude.verse";
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
interface Job { name: string; root: string; file: string; find: string; context?: string; samples?: Record<string, string>; choices?: Record<string, boolean>; screen?: boolean; time?: number; bg?: string; bgFile?: string; late?: Record<string, string>; skins?: object; skinImages?: Record<string, string>; pick?: string; tab?: string; click?: string[]; steps?: Act[]; w?: number; h?: number }
setLang("ja");
const thumbs = new Map<string, Thumbs>();
const pre = makePrelude(prelude), projects = new Map<string, Query>();
(async () => {
  const jobs: Job[] = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), out = process.argv[3], media = path.resolve(__dirname, "../../media");
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.CHANNEL || "msedge", headless: true });
  for (const j of jobs) {
    let q = projects.get(j.root);
    if (!q) projects.set(j.root, (q = new Query(loadProject(j.root), pre)));
    const file = [...q.index.files.keys()].find((f) => f.replace(/\\/g, "/").endsWith(j.file));
    if (!file) { console.log(j.name, "× ファイルが無い"); continue; }
    const m = /^#(\d+):/.exec(j.find), lines = q.index.files.get(file)!.source.split(/\r?\n/), text = m ? j.find.slice(m[0].length) : j.find;
    let n = m ? Number(m[1]) : 1;
    const line = lines.findIndex((l) => l.includes(text) && --n === 0);
    if (line < 0) { console.log(j.name, "× 文字列が無い"); continue; }
    const at: Request = { file, line: line + 1, col: lines[line].indexOf(text) + 1, context: j.context, time: j.time };
    let r = q.analyze(at);
    if (j.context && !j.context.includes("\\")) { const c = r.contexts.find((x) => x.label.includes(j.context!) || x.id === j.context); at.context = c?.id; r = q.analyze(at); }
    r = drive(q, at, r, j, (s) => console.log(j.name, s));
    for (const d of r.actions.done) if (!d.ok || d.text) console.log("   ", j.name, d.step.kind === "wait" ? "wait" : d.step.label, d.ok, d.text);
    const images: Record<string, string> = {}, th = thumbs.get(j.root) ?? new Thumbs(j.root);
    thumbs.set(j.root, th);
    const look = async (v: View): Promise<void> => { if (v.image) { const u = await th.get(v.image); if (u) images[v.image] = u; } for (const k of v.kids) await look(k.view); };
    for (const i of r.items) { await look(i.view); if (i.screen) await look(i.screen); }
    const page = await browser.newPage({ viewport: { width: j.w ?? 1300, height: 1200 }, deviceScaleFactor: 1 });
    const errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(e.message));
    await page.setContent(`<!DOCTYPE html><html><head><style>${fs.readFileSync(path.join(media, "webview.css"), "utf8")} #app{grid-template-rows:auto ${j.h ?? 700}px 22px minmax(150px,1fr)!important} body{--vscode-editor-background:#1f1f1f;color:#ccc;font-family:"Segoe UI","Meiryo"}</style></head><body class="vscode-dark" data-lang="ja" data-want="ja"><div id="app"></div></body></html>`);
    await page.evaluate((s: object) => { (window as any).acquireVsCodeApi = () => ({ postMessage() {}, getState: () => s, setState() {} }); }, { screen: !!j.screen, bg: j.bg ?? "dark", tab: j.tab ?? "props" });
    await page.addScriptTag({ content: fs.readFileSync(path.join(media, "webview.js"), "utf8") });
    await page.evaluate((x: object) => window.postMessage(x, "*"), { type: "result", result: r, pinned: false, time: 0, changed: false, wbp: {}, images: {} });
    await page.evaluate((x: object) => window.postMessage(x, "*"), { type: "images", images });
    if (j.skins) await page.evaluate((x: object) => window.postMessage(x, "*"), { type: "skins", skins: j.skins, images: Object.fromEntries(Object.entries(j.skinImages ?? {}).map(([k, f]) => [k, `data:image/png;base64,${fs.readFileSync(f).toString("base64")}`])), missing: [] });
    if (j.pick) { await page.waitForTimeout(200); await page.locator(".node", { hasText: j.pick }).first().click(); }
    if (j.bgFile) { await page.setInputFiles(".file", j.bgFile); await page.waitForTimeout(600); }
    await page.waitForTimeout(250);
    const stage = await page.$(j.tab ? "#app" : ".stage");
    if (stage) await stage.screenshot({ path: path.join(out, j.name + ".png") });
    else { errors.push("画面が出ない"); await page.screenshot({ path: path.join(out, j.name + ".png") }); }
    await page.close();
    console.log([j.name, `${r.title}（${r.kind}）`, r.contexts.find((c) => c.id === r.context)?.label, `部品${r.items.length}`, `仮定${r.assumptions.length}`, `${r.ms}ms`, ...r.warnings, ...errors].join(" | "));
    if (process.env.VALUES) for (const s of r.samples) console.log("     ", s.name, "=", (toVerse(s.param) ?? "").slice(0, 200));
  }
  await browser.close();
})();
