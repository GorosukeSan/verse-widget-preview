// 拡張の入口。カーソルの位置を解析にかけ、結果を横の画面に送る。
import * as vscode from "vscode";
import { LANGS, setLang, t as tr } from "../core/i18n.ts";
import type { Request, Result } from "../core/query.ts";
import { readSkins } from "../core/skins.ts";
import { slot, type View } from "../core/view.ts";
import type { ToHost, ToView, WbpState } from "./messages.ts";
import { Project } from "./project.ts";
import { SkinFiles } from "./skinFiles.ts";
import { McpError, UefnMcp } from "./uefnMcp.ts";

const MAX_STEPS = 200;
const VIEW = "verseWidgetPreview";
const conf = () => vscode.workspace.getConfiguration(VIEW);
type Opts = Pick<Request, "context" | "choices" | "samples" | "time" | "steps" | "players" | "who">;

class Preview implements vscode.Disposable {
  private panel: vscode.WebviewPanel;
  private subs: vscode.Disposable[] = [];
  private project: Project | null = null;
  private at: { file: string; line: number; col: number } | null = null;
  private pinned = false;
  private result: Result | null = null;
  private shownAt: Preview["at"] = null; // result を出した場所
  private gone = false;
  private jumping = 0; // 「コードを開く」で動かしたカーソルを、あと何回無視するか
  private mcp: UefnMcp | null = null;
  private opts: Map<string, Opts>; // 見ているものごとの、切り替えた設定（ワークスペースに残す）
  private loaded = new Map<string, View>(); // 取得できた Widget Blueprint
  private wbp: Record<string, WbpState> = {};
  private readonly skins: SkinFiles;
  private timer: NodeJS.Timeout | undefined;
  private isReady = false;

  constructor(private readonly ctx: vscode.ExtensionContext, private readonly done: () => void, panel?: vscode.WebviewPanel) {
    this.skins = new SkinFiles(VIEW, ctx.globalStorageUri);
    const media = vscode.Uri.joinPath(ctx.extensionUri, "media");
    this.opts = new Map(Object.entries(ctx.workspaceState.get<Record<string, Opts>>("opts", {})));
    this.panel = panel ?? vscode.window.createWebviewPanel(VIEW, "", { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true }, { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media] });
    this.panel.webview.options = { enableScripts: true, localResourceRoots: [media] };
    this.panel.iconPath = { light: vscode.Uri.joinPath(media, "preview-light.svg"), dark: vscode.Uri.joinPath(media, "preview-dark.svg") };
    this.panel.onDidDispose(() => this.dispose());
    this.panel.webview.onDidReceiveMessage((m: ToHost) => void this.onMessage(m).catch((x) => this.fail(x)));
    this.subs.push(
      vscode.window.onDidChangeTextEditorSelection((e) => { if (!this.pinned && !this.jumping) this.follow(e.textEditor, 120); }),
      vscode.window.onDidChangeActiveTextEditor((e) => { if (e && !this.pinned && !this.jumping) this.follow(e, 60); }),
      vscode.workspace.onDidChangeTextDocument((e) => this.onEdit(e)),
      // 保存せずに閉じたら、ファイルの中身に戻す
      vscode.workspace.onDidCloseTextDocument((d) => { if (d.uri.scheme === "file" && d.uri.fsPath.endsWith(".verse")) void this.project?.reread(d.uri.fsPath); }),
      vscode.workspace.onDidChangeConfiguration((e) => {
        const on = (k: string) => e.affectsConfiguration(`${VIEW}.${k}`);
        if (on("widgetStyles")) this.sendSkins();
        if (on("font")) this.sendFont();
        if (on("extraRoots")) this.drop();
        if (on("extraRoots") || on("language")) this.start();
      }),
    );
    this.start();
  }
  private start() {
    const want = conf().get<string>("language", "auto");
    setLang(want === "auto" ? vscode.env.language : want);
    this.panel.title = tr("u.title");
    this.isReady = false;
    this.panel.webview.html = this.html();
    if (!this.at && vscode.window.activeTextEditor) this.follow(vscode.window.activeTextEditor, 0);
  }
  reveal(e: vscode.TextEditor | undefined) { this.panel.reveal(undefined, true); if (e) { this.pinned = false; this.follow(e, 0); } }
  private post(m: ToView) { if (!this.gone) void this.panel.webview.postMessage(m); }
  private fail(x: unknown) { console.error(x); this.post({ type: "status", text: String((x as Error)?.message ?? x), busy: false }); }
  private drop() { this.project?.dispose(); this.project = null; }

  private follow(e: vscode.TextEditor, wait: number) {
    const d = e.document;
    if (d.uri.scheme !== "file" || !d.uri.fsPath.endsWith(".verse")) return;
    const p = e.selection.active;
    // 列は文字（コードポイント）で数える
    this.at = { file: d.uri.fsPath, line: p.line + 1, col: [...d.lineAt(p.line).text.slice(0, p.character)].length + 1 };
    this.later(wait);
  }
  private onEdit(e: vscode.TextDocumentChangeEvent) {
    if (!this.project || !e.document.uri.fsPath.endsWith(".verse") || !e.contentChanges.length) return;
    if (this.at?.file === e.document.uri.fsPath && this.pinned) // 固定した場所が、上の行の増減でずれないようにする
    {
      const line = this.at.line; // 変更の位置は、どれも編集前の行で届く
      for (const c of e.contentChanges) if (c.range.end.line + 1 < line) this.at.line += c.text.split("\n").length - 1 - (c.range.end.line - c.range.start.line);
    }
    this.project.edit(e.document);
    this.later(250);
  }
  private later(ms: number) { clearTimeout(this.timer); this.timer = setTimeout(() => void this.update(), ms); }

  private async update() {
    const at = this.at;
    if (!at || !this.isReady || this.gone) return;
    if (!this.project?.has(at.file)) {
      this.drop();
      this.project = new Project(Project.rootOf(at.file), conf().get<string[]>("extraRoots", []), () => this.later(200), (a, b) => this.post({ type: "status", text: tr("u.loading", a, b), busy: true }));
    }
    const p = this.project;
    try { await p.ready; } catch (x) { if (p === this.project) { this.drop(); this.fail(x); } return; }
    if (p !== this.project || at !== this.at) return;
    let r: Result;
    try {
      // 何が見えるかは解析するまで分からない。前と同じ場所なら、前に見えたものの設定で始める
      const was = this.shownAt, same = was && was.file === at.file && was.line === at.line && was.col === at.col ? this.opts.get(this.result!.key) : undefined;
      r = p.query.analyze({ ...at, ...same });
      const o = r.key ? this.opts.get(r.key) : undefined;
      if (o !== same) r = p.query.analyze({ ...at, ...o });
    } catch (x) { this.fail(x); return; }
    if (!r.items.length) { this.post({ type: "status", text: this.result ? `${tr("u.keep")} ${r.note}` : r.note, busy: false, pinned: this.pinned }); return; }
    this.result = r;
    this.shownAt = at;
    this.send(p);
  }
  private send(p: Project | null = this.project) {
    const r = this.result;
    if (!r || !p) return;
    const names = new Set<string>();
    const fill = (v: View): View => {
      if (v.image) names.add(v.image);
      const got = v.kind === "wbp" && v.asset ? this.loaded.get(v.asset) : undefined;
      if (got) return { ...v, kids: [{ slot: slot(), view: fill(got) }] };
      return v.kids.length ? { ...v, kids: v.kids.map((k) => ({ ...k, view: fill(k.view) })) } : v;
    };
    const o = this.opts.get(r.key);
    const result: Result = { ...r, items: r.items.map((i) => ({ ...i, view: fill(i.view), screen: i.screen && fill(i.screen) })) };
    this.post({ type: "result", result, pinned: this.pinned, time: o?.time ?? 0, players: o?.players ?? 1, who: o?.who ?? 1, changed: !!o, wbp: this.wbp, images: {} });
    if (names.size) void Promise.all([...names].map(async (n) => [n, await p.thumbs.get(n)] as const)).then((l) => {
      if (this.result === r) this.post({ type: "images", images: Object.fromEntries(l.filter((x): x is [string, string] => !!x[1])) });
    });
  }
  private set(k: string, f: (o: Opts) => void) {
    if (!k) return;
    const o = this.opts.get(k) ?? {};
    f(o);
    // 最後に変えたものを後ろへ。古いものから捨てる
    this.opts.delete(k);
    if (Object.values(o).some((x) => (typeof x === "object" ? Object.keys(x).length : x))) this.opts.set(k, o);
    this.saveOpts();
    if (k !== this.result?.key) return; // 送っている間に、見るものが変わった
    this.at = this.shownAt; // カーソルが部品の無い所へ動いていても、見えているものを計算し直す
    void this.update();
  }

  private saveOpts() {
    for (const k of this.opts.keys()) { if (this.opts.size <= 100) break; this.opts.delete(k); }
    void this.ctx.workspaceState.update("opts", Object.fromEntries(this.opts));
  }
  // ---- 背景の画像（拡張の保存場所に 1 枚だけ置く） ----
  private get bgFile() { return vscode.Uri.joinPath(this.ctx.globalStorageUri, "background.jpg"); }
  private async sendBackground() {
    let data = "";
    try { data = "data:image/jpeg;base64," + Buffer.from(await vscode.workspace.fs.readFile(this.bgFile)).toString("base64"); } catch { /* まだ設定していない */ }
    this.post({ type: "background", data });
  }
  private sendFont() { this.post({ type: "config", lang: vscode.env.language, font: conf().get<string>("font", "") }); }
  private skinTurn = 0;
  private sendSkins() {
    const skins = this.skins.read(), turn = ++this.skinTurn;
    void this.skins.images(skins).then((r) => { if (turn === this.skinTurn) this.post({ type: "skins", skins, ...r }); });
  }
  private async saveSkin(cls: string, f: (s: Record<string, unknown>) => void) {
    try { await this.skins.write(cls, f); } catch (x) { void vscode.window.showErrorMessage(tr("k.failed", String((x as Error)?.message ?? x))); }
    this.sendSkins(); // 書けなかったときや、使えない値だったときも、画面を設定に合わせ直す
  }
  private async saveBackground(data: string) {
    const b = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(data);
    if (!b) return;
    await vscode.workspace.fs.createDirectory(this.ctx.globalStorageUri);
    await vscode.workspace.fs.writeFile(this.bgFile, Buffer.from(b[1], "base64"));
  }

  private async onMessage(m: ToHost) {
    switch (m.type) {
      case "ready":
        this.isReady = true;
        this.sendFont();
        this.sendSkins();
        void this.sendBackground();
        if (this.at) void this.update(); else this.post({ type: "status", text: tr("u.hint"), busy: false });
        break;
      case "refresh": this.drop(); void this.update(); break;
      case "reset": if (this.result) { this.opts.delete(this.result.key); this.saveOpts(); this.at = this.shownAt; } void this.update(); break;
      case "context": this.set(m.of, (o) => { o.context = m.id; delete o.steps; }); break;
      case "choice": this.set(m.of, (o) => { o.choices = { ...o.choices, [m.key]: m.value }; }); break;
      case "sample": this.set(m.of, (o) => { o.samples = { ...o.samples, [m.key]: m.text }; if (!m.text.trim()) delete o.samples[m.key]; }); break;
      case "players": this.set(m.of, (o) => { o.players = m.players > 1 ? m.players : undefined; o.who = m.who > 1 ? m.who : undefined; }); break;
      case "time": this.set(m.of, (o) => { o.time = m.value; }); break;
      case "steps":
        if (m.steps.length > MAX_STEPS) { this.post({ type: "status", text: tr("s.max", MAX_STEPS), busy: false }); return; }
        this.set(m.of, (o) => { o.steps = m.steps; if (m.steps.length) o.context = m.context; }); break;
      case "pin":
        this.pinned = m.on;
        if (!m.on && vscode.window.activeTextEditor) this.follow(vscode.window.activeTextEditor, 0); else this.send();
        break;
      case "open": {
        // 開く先は、読み込んだ Verse ファイルだけにする
        if (!this.project?.index.files.has(m.loc.file)) return;
        const d = await vscode.workspace.openTextDocument(vscode.Uri.file(m.loc.file));
        const line = Math.min(Math.max(m.loc.line - 1, 0), d.lineCount - 1), text = d.lineAt(line).text;
        const pos = new vscode.Position(line, [...text].slice(0, m.loc.col - 1).join("").length);
        const col = vscode.window.visibleTextEditors.find((e) => e.document === d)?.viewColumn ?? vscode.window.visibleTextEditors.find((e) => e.viewColumn !== this.panel.viewColumn)?.viewColumn ?? vscode.ViewColumn.One;
        this.jumping++; // 見ているものは変えず、場所だけ見せる
        let e: vscode.TextEditor;
        try { e = await vscode.window.showTextDocument(d, { viewColumn: col }); } catch (x) { this.jumping--; throw x; }
        e.selection = new vscode.Selection(pos, pos);
        e.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
        setTimeout(() => { this.jumping--; }, 200);
        break;
      }
      case "background": await this.saveBackground(m.data); break;
      case "skin":
        if (!/^\w+$/.test(m.cls)) return;
        await this.saveSkin(m.cls, (s) => {
          const ok: Record<string, unknown> = { ...readSkins({ [m.cls]: m.patch })[m.cls] }; // 使えない値は書かない
          for (const k of Object.keys(m.patch ?? s)) if (!m.patch || m.patch[k as keyof typeof m.patch] === null) delete s[k]; else if (k in ok) s[k] = ok[k];
        });
        break;
      case "skinImage": {
        const file = /^\w+$/.test(m.cls) ? await this.skins.saveImage(m.data) : null;
        if (file) await this.saveSkin(m.cls, (s) => { s.image = file; });
        break;
      }
      case "settings": await vscode.commands.executeCommand("workbench.action.openSettings", VIEW + ".widgetStyles"); break;
      case "load": await this.load(m.asset); break;
    }
  }
  /** 「ロードを試す」: UEFN から Widget Blueprint の配置を取ってくる */
  private async load(asset: string) {
    if (this.wbp[asset]?.state === "loading") return;
    this.wbp[asset] = { state: "loading", text: tr("u.loadingW") };
    this.send();
    try {
      const url = conf().get<string>("mcpUrl", "http://127.0.0.1:8000/mcp");
      if (this.mcp?.url !== url) this.mcp = new UefnMcp(url);
      const r = await this.mcp.load(asset);
      this.loaded.set(asset, r.view);
      this.wbp[asset] = { state: "ok", text: tr("u.loaded", r.count) };
    } catch (x) {
      this.mcp = null; // 次は、つなぎ直すところから
      this.wbp[asset] = { state: "error", text: x instanceof McpError ? x.message : String(x) };
    }
    this.send();
  }

  private html(): string {
    const w = this.panel.webview, uri = (f: string) => w.asWebviewUri(vscode.Uri.joinPath(this.ctx.extensionUri, "media", f));
    const nonce = [...Array(24)].map(() => Math.floor(Math.random() * 36).toString(36)).join("");
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; img-src data:; style-src ${w.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';"><link rel="stylesheet" href="${uri("webview.css")}"></head><body data-lang="${vscode.env.language}" data-want="${LANGS.find((l) => l === conf().get<string>("language", "auto")) ?? "auto"}"><div id="app"></div><script nonce="${nonce}" src="${uri("webview.js")}"></script></body></html>`;
  }
  dispose() { if (this.gone) return; this.gone = true; clearTimeout(this.timer); this.drop(); this.subs.forEach((s) => s.dispose()); this.done(); }
}

export function activate(ctx: vscode.ExtensionContext) {
  let one: Preview | null = null;
  ctx.subscriptions.push(
    vscode.commands.registerCommand(VIEW + ".open", () => {
      const e = vscode.window.activeTextEditor;
      if (one) one.reveal(e); else one = new Preview(ctx, () => { one = null; });
    }),
    vscode.window.registerWebviewPanelSerializer(VIEW, { async deserializeWebviewPanel(panel) { if (one) panel.dispose(); else one = new Preview(ctx, () => { one = null; }, panel); } }),
    { dispose: () => one?.dispose() },
  );
}
export function deactivate() {}
