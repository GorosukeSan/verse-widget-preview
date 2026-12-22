// 画面の描画（media/webview.js）を、見えない Edge / Chrome で動かして PNG にする。
import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { Result } from "../core/query.ts";
import type { Item } from "../core/query.ts";
import { naturalSize, type View } from "../core/view.ts";
import { measure } from "../core/metrics.ts";
import { Thumbs } from "../host/thumbs.ts";

const media = path.resolve(__dirname, "../media");
export function findBrowser(): string | null {
  const roots = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter((x): x is string => !!x);
  const all = [process.env.BROWSER_EXE ?? "", ...["Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"].flatMap((p) => roots.map((r) => path.join(r, p)))];
  return all.find((p) => p && fs.existsSync(p)) ?? null;
}
/** 見た目だけの HTML。枠や一覧は隠し、画面の部分を全体に広げる */
async function html(r: Result, item: Item, thumbs: Thumbs, width: number, height: number): Promise<string> {
  const images: Record<string, string> = {};
  const look = async (v: View): Promise<void> => { if (v.image && !(v.image in images)) { const u = await thumbs.get(v.image); if (u) images[v.image] = u; } for (const k of v.kids) await look(k.view); };
  await look(item.view);
  const one: Result = { ...r, items: [{ ...item, screen: null }], warnings: [], samples: [], assumptions: [], actions: { ...r.actions, events: [], targets: [], funcs: {} } };
  const put = (x: unknown) => `window.dispatchEvent(new MessageEvent("message",{data:${JSON.stringify(x).replace(/</g, "\\u003c")}}));`;
  const css = fs.readFileSync(path.join(media, "webview.css"), "utf8"), js = fs.readFileSync(path.join(media, "webview.js"), "utf8").replace(/<\/script/g, "<\\/script");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}
html,body{margin:0;overflow:hidden}body{--vscode-editor-background:#1f1f1f;color:#ccc}#app>:not(.stage){display:none!important}
#app{display:block!important}.stage{position:fixed!important;inset:0;width:${width}px;height:${height}px;border:0!important}</style></head><body class="vscode-dark" data-lang="ja" data-want="ja"><div id="app"></div>
<script>window.acquireVsCodeApi=()=>({postMessage(){},getState:()=>({screen:false,bg:"dark",tab:"props"}),setState(){}});</script><script>${js}</script>
<script>${put({ type: "result", result: one, pinned: false, time: 0, changed: false, wbp: {}, images: {} })}${put({ type: "images", images })}</script></body></html>`;
}
export async function shot(browser: string, r: Result, item: Item, thumbs: Thumbs, out: string): Promise<void> {
  // 画面全体は 1920x1080 を 0.8 倍で、部品だけのときは中身に合わせた大きさで撮る
  const [w, h] = naturalSize(item.view, measure), full = item.view.kind === "canvas";
  const width = full ? 1560 : Math.round(Math.min(Math.max(w + 48, 320), 1560)), height = full ? 888 : Math.round(Math.min(Math.max((h * Math.min((width - 24) / w, 1.5)) + 48, 120), 1600));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vwp-"));
  try {
    const page = path.join(dir, "p.html");
    fs.writeFileSync(page, await html(r, item, thumbs, width, height));
    fs.rmSync(out, { force: true });
    await new Promise<void>((ok, ng) => execFile(browser, ["--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars", "--force-device-scale-factor=1", `--user-data-dir=${path.join(dir, "u")}`, `--window-size=${width},${height}`, "--virtual-time-budget=1500", `--screenshot=${out}`, "file:///" + page.replace(/\\/g, "/")], { timeout: 40000, windowsHide: true }, (e) => (fs.existsSync(out) ? ok() : ng(e ?? new Error("画像ができなかった")))));
  } finally { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); } catch { /* ブラウザの後始末が残っていても、結果には関わらない */ } }
}

/** VS Code の暗い配色（Dark Modern）に近い値。拡張の画面を丸ごと見直すための開発用 */
const THEME = `--vscode-font-family:"Segoe UI",sans-serif;--vscode-font-size:13px;--vscode-editor-font-family:Consolas,monospace;--vscode-foreground:#cccccc;--vscode-descriptionForeground:#9d9d9d;
--vscode-editor-background:#1f1f1f;--vscode-panel-border:#2b2b2b;--vscode-widget-border:#313131;--vscode-focusBorder:#0078d4;--vscode-textLink-foreground:#4daafc;
--vscode-button-background:#0078d4;--vscode-button-foreground:#ffffff;--vscode-button-hoverBackground:#026ec1;--vscode-button-secondaryBackground:#313131;--vscode-button-secondaryForeground:#cccccc;--vscode-button-secondaryHoverBackground:#3c3c3c;
--vscode-dropdown-background:#313131;--vscode-dropdown-border:#3c3c3c;--vscode-dropdown-foreground:#cccccc;--vscode-input-background:#313131;--vscode-input-border:#3c3c3c;--vscode-input-foreground:#cccccc;
--vscode-inputOption-activeBackground:#2489db82;--vscode-inputOption-activeForeground:#ffffff;--vscode-list-activeSelectionBackground:#04395e;--vscode-list-activeSelectionForeground:#ffffff;--vscode-list-hoverBackground:#2a2d2e;
--vscode-toolbar-hoverBackground:#5a5d5e50;--vscode-editorWarning-foreground:#cca700;--vscode-editorGutter-modifiedBackground:#0078d4;`;
/** 拡張の画面全体（一覧・プロパティ・操作の欄も）を 1 枚の HTML にする。開発で UI を見直すときに使う */
export async function uiPage(r: Result, thumbs: Thumbs, out: string): Promise<void> {
  const images: Record<string, string> = {};
  const look = async (v: View): Promise<void> => { if (v.image && !(v.image in images)) { const u = await thumbs.get(v.image); if (u) images[v.image] = u; } for (const k of v.kids) await look(k.view); };
  for (const i of r.items) await look(i.view);
  const put = (x: unknown) => `window.dispatchEvent(new MessageEvent("message",{data:${JSON.stringify(x).replace(/</g, "\\u003c")}}));`;
  const css = fs.readFileSync(path.join(media, "webview.css"), "utf8"), js = fs.readFileSync(path.join(media, "webview.js"), "utf8").replace(/<\/script/g, "<\\/script");
  fs.writeFileSync(out, `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}
html,body{margin:0;height:100%}body{${THEME}background:var(--vscode-editor-background);color:var(--vscode-foreground);font-family:var(--vscode-font-family);font-size:var(--vscode-font-size)}</style></head><body class="vscode-dark" data-lang="ja" data-want="ja"><div id="app"></div>
<script>window.acquireVsCodeApi=()=>({postMessage(m){console.log("post",JSON.stringify(m))},getState:()=>null,setState(){}});</script><script>${js}</script>
<script>${put({ type: "result", result: r, pinned: false, time: 0, players: 1, who: 1, changed: false, wbp: {}, images: {} })}${put({ type: "images", images })}</script></body></html>`);
}
