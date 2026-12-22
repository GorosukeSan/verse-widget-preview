// 開いているファイルが属するプロジェクトの .verse をまとめて読み、変更に追いつかせる。
import * as fs from "node:fs";
import * as vscode from "vscode";
import prelude from "../core/prelude.verse";
import { Index } from "../core/index.ts";
import { moduleOf, projectRoot, walkVerse } from "../core/load.ts";
import { Query, makePrelude } from "../core/query.ts";
import { Thumbs } from "./thumbs.ts";

/** p が root の中にあるか（大文字小文字と区切りの違いは見ない） */
const norm = (x: string) => x.toLowerCase().replace(/\\/g, "/").replace(/\/+$/, "");
const inside = (root: string, p: string) => norm(p).startsWith(norm(root) + "/");
const pause = () => new Promise<void>((r) => setImmediate(r));

export class Project implements vscode.Disposable {
  readonly index = new Index();
  readonly query = new Query(this.index, makePrelude(prelude));
  readonly thumbs: Thumbs;
  readonly ready: Promise<void>;
  private readonly roots: string[];
  private readonly watchers: vscode.FileSystemWatcher[] = [];
  private gone = false;
  constructor(readonly root: string, extra: string[], private readonly onChange: () => void, progress: (done: number, all: number) => void) {
    this.thumbs = new Thumbs(root);
    const roots = (this.roots = [root, ...extra.filter((x) => fs.existsSync(x))]);
    this.ready = this.load(roots, progress);
    for (const r of roots) {
      const w = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(r), "**/*.verse"));
      const read = (u: vscode.Uri) => { if (!this.isOpen(u.fsPath)) void fs.promises.readFile(u.fsPath, "utf8").then((s) => { this.set(u.fsPath, s, r); this.changed(); }, () => {}); };
      w.onDidChange(read); w.onDidCreate(read);
      w.onDidDelete((u) => { this.index.remove(u.fsPath); this.changed(); });
      this.watchers.push(w);
    }
  }
  private changed() { if (!this.gone) this.onChange(); }
  private isOpen(p: string): boolean { return vscode.workspace.textDocuments.some((d) => d.uri.fsPath === p); }
  private set(p: string, text: string, root: string) { if (!p.endsWith(".digest.verse")) this.index.set(p, text, moduleOf(root, p)); }
  private async load(roots: string[], progress: (done: number, all: number) => void) {
    const files: { p: string; r: string }[] = [];
    let n = 0;
    for (const r of roots) for (const found of walkVerse(r)) {
      files.push(...found.map((p) => ({ p, r })));
      if (++n % 50 === 0) { await pause(); if (this.gone) return; } // 読む間も、ほかの拡張や入力を止めない
    }
    for (let i = 0; i < files.length; i += 32) {
      const part = files.slice(i, i + 32);
      const text = await Promise.all(part.map((f) => fs.promises.readFile(f.p, "utf8").catch(() => null)));
      part.forEach((f, k) => { if (text[k] !== null) this.set(f.p, text[k]!, f.r); });
      progress(Math.min(i + 32, files.length), files.length);
      await pause();
      if (this.gone) return;
    }
    for (const d of vscode.workspace.textDocuments) this.edit(d);
  }
  /** ファイルの中身を読み直す */
  async reread(p: string) {
    const r = this.roots.find((x) => inside(x, p)), s = r && (await fs.promises.readFile(p, "utf8").catch(() => null));
    if (r && typeof s === "string" && !this.isOpen(p) && this.index.files.get(p)?.source !== s) { this.set(p, s, r); this.changed(); }
  }
  has(p: string): boolean { return this.roots.some((r) => inside(r, p)); }
  /** 編集中（未保存）の文面を反映する */
  edit(d: vscode.TextDocument) {
    const r = d.uri.scheme === "file" && d.uri.fsPath.endsWith(".verse") ? this.roots.find((x) => inside(x, d.uri.fsPath)) : undefined;
    if (r) this.set(d.uri.fsPath, d.getText(), r);
  }
  dispose() { this.gone = true; this.watchers.forEach((w) => w.dispose()); }
  static rootOf(file: string): string { return projectRoot(file); }
}
