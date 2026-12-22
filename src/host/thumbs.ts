// テクスチャの .uasset に入っている見本の絵（コンテンツブラウザに出るもの）を取り出す。
// マテリアルの見本の絵は、球や面に貼った見本か、透けた所を市松模様で埋めた絵なので、UI の見た目の代わりにならない。使わない。
// ただし UI 用（Material Domain が User Interface）でないマテリアルは、実機の UI では白い四角になるので、白い絵を返す。
import * as fs from "node:fs";
import * as path from "node:path";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), IEND = Buffer.from("IEND"), JPG = Buffer.from([0xff, 0xd8, 0xff]);

export class Thumbs {
  private files: Promise<Map<string, string>> | null = null;
  private cache = new Map<string, string | null>();
  constructor(private readonly root: string) {}

  private async scan(): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const walk = async (d: string): Promise<void> => {
      const es = await fs.promises.readdir(d, { withFileTypes: true }).catch(() => []);
      for (const e of es) {
        if (e.isDirectory()) { if (!/^(__External|\.|Intermediate|Saved)/.test(e.name)) await walk(path.join(d, e.name)); }
        else if (e.name.endsWith(".uasset")) out.set(e.name.slice(0, -7).toLowerCase(), path.join(d, e.name));
      }
    };
    await walk(this.root);
    return out;
  }
  /** 名前の最後の部分が同じアセットの見本の絵（data URI）。無ければ null */
  async get(name: string): Promise<string | null> {
    const key = name.split(".").pop()!.toLowerCase();
    const had = this.cache.get(key);
    if (had !== undefined) return had;
    const f = (await (this.files ??= this.scan())).get(key);
    const uri = f ? await fs.promises.readFile(f).then(async (b) => (isMaterial(b) ? ((await this.domain(b, 0)) === "other" ? WHITE : null) : extract(b)), () => null) : null;
    this.cache.set(key, uri);
    return uri;
  }
  /** マテリアルが UI 用か。インスタンスは、同じプロジェクトにある親をたどる。親が見つからなければ分からない */
  private async domain(b: Buffer, depth: number): Promise<"ui" | "other" | "unknown"> {
    if (!b.includes("MaterialInstanceConstant")) return b.includes("MD_UI") ? "ui" : "other";
    if (depth > 8) return "unknown";
    const files = await (this.files ??= this.scan());
    for (const m of b.toString("latin1").matchAll(/\/[A-Za-z0-9_]+(?:\/[A-Za-z0-9_]+)+/g)) {
      const f = files.get(m[0].split("/").pop()!.toLowerCase());
      if (!f) continue;
      const p = await fs.promises.readFile(f).catch(() => null);
      if (p && p !== b && isMaterial(p) && !p.equals(b)) return this.domain(p, depth + 1);
    }
    return "unknown";
  }
}
/** 白い 1x1 の絵 */
export const WHITE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg==";
/** マテリアル（インスタンスを含む）の .uasset か。テクスチャにはこの名前が入らない */
export function isMaterial(b: Buffer): boolean {
  return b.includes("MaterialInstanceConstant") || b.includes("MaterialExpression") || b.includes("MaterialEditorOnlyData");
}
export function extract(b: Buffer): string | null {
  const p = b.lastIndexOf(PNG);
  if (p >= 0) { const e = b.indexOf(IEND, p); if (e > 0) return "data:image/png;base64," + b.subarray(p, e + 8).toString("base64"); }
  // 後ろから探し、中身のある JPEG を使う（たまたま同じ並びになった数バイトは飛ばす）
  for (let j = b.lastIndexOf(JPG); j >= 0; j = j > 0 ? b.lastIndexOf(JPG, j - 1) : -1) {
    const e = b.indexOf(Buffer.from([0xff, 0xd9]), j);
    if (e - j > 200) return "data:image/jpeg;base64," + b.subarray(j, e + 2).toString("base64");
  }
  return null;
}
