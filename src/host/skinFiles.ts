// 見た目の設定（widgetStyles）の読み書きと、そこで使う画像。
import * as fs from "node:fs";
import * as path from "node:path";
import { createHash } from "node:crypto";
import * as vscode from "vscode";
import { readSkins, type Skin, type Skins } from "../core/skins.ts";

const KEY = "widgetStyles", LIMIT = 8 << 20;
const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml" };

export class SkinFiles {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private readonly section: string, private readonly store: vscode.Uri) {}
  private conf() { return vscode.workspace.getConfiguration(this.section); }
  read(): Skins { return readSkins(this.conf().get(KEY)); }

  /** 画像を data URL にして、設定に書かれた場所ごとに返す */
  async images(skins: Skins): Promise<{ images: Record<string, string>; missing: string[] }> {
    const i = this.conf().inspect<Record<string, Skin>>(KEY), shared = { ...i?.workspaceValue, ...i?.workspaceFolderValue };
    const images: Record<string, string> = {}, missing: string[] = [];
    await Promise.all([...new Set(Object.values(skins).flatMap((s) => (s.image ? [s.image] : [])))].map(async (name) => {
      const file = this.locate(name, Object.values(shared).some((s) => s?.image?.trim() === name)), mime = file && MIME[path.extname(file).toLowerCase()];
      try {
        if (!file || !mime) throw new Error();
        const st = await fs.promises.stat(file);
        if (!st.isFile() || st.size > LIMIT) throw new Error();
        images[name] = `data:${mime};base64,${(await fs.promises.readFile(file)).toString("base64")}`;
      } catch { missing.push(name); }
    }));
    return { images, missing };
  }
  /** 相対の場所はワークスペースから。ネットワークの場所（\\server\…）は読まない。
   *  ワークスペースの設定（shared）は他人が書いたものかもしれないので、ワークスペースの中と、この拡張が置いた画像だけにする */
  private locate(name: string, shared: boolean): string | null {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const p = path.isAbsolute(name) ? path.normalize(name) : root ? path.resolve(root, name) : null;
    if (!p || /^[\\/]{2}/.test(p)) return null;
    const within = (dir: string | undefined) => { const r = dir && path.relative(dir, p); return !!r && !r.startsWith("..") && !path.isAbsolute(r); };
    return !shared || within(root) || within(vscode.Uri.joinPath(this.store, "styles").fsPath) ? p : null;
  }
  async saveImage(data: string): Promise<string | null> {
    const b = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(data);
    if (!b) return null;
    const bytes = Buffer.from(b[1], "base64"), dir = vscode.Uri.joinPath(this.store, "styles");
    const file = vscode.Uri.joinPath(dir, createHash("sha1").update(bytes).digest("hex").slice(0, 16) + ".png");
    await vscode.workspace.fs.createDirectory(dir);
    await vscode.workspace.fs.writeFile(file, bytes);
    return file.fsPath;
  }
  /** 1 種類ぶんを書き換える。ワークスペースの設定にその種類があればそちらを、無ければユーザーの設定を変える */
  write(cls: string, f: (s: Record<string, unknown>) => void): Promise<void> {
    const run = async () => {
      const c = this.conf(), now = c.inspect<Record<string, Skin>>(KEY), inWork = !!now?.workspaceValue?.[cls];
      const all: Record<string, Record<string, unknown>> = { ...((inWork ? now?.workspaceValue : now?.globalValue) as object) };
      const one = { ...all[cls] };
      f(one);
      if (Object.keys(one).length) all[cls] = one; else delete all[cls];
      await c.update(KEY, Object.keys(all).length ? all : undefined, inWork ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global);
    };
    const p = this.queue.then(run);
    this.queue = p.catch(() => {}); // 1 回しくじっても、次の書き換えは続ける
    return p;
  }
}
