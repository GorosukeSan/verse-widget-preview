// 選んだ画像を、使う大きさに整える。

/** 貼り付けられたものの中の画像 */
export const openImage = (d: DataTransfer | null): File | null => [...(d?.files ?? [])].find((f) => f.type.startsWith("image/")) ?? null;

/** 中央を 16:9 に切り抜いて 1920x1080 の JPEG（data URL）にする */
export async function toWide(f: Blob): Promise<string> {
  const b = await createImageBitmap(f), W = 1920, H = 1080, k = Math.max(W / b.width, H / b.height);
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = W;
  c.height = H;
  g.imageSmoothingQuality = "high";
  g.fillRect(0, 0, W, H); // 透けている所は黒
  g.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k);
  b.close();
  return c.toDataURL("image/jpeg", 0.9);
}

/** 部品の見た目に使う画像。透けはそのままに、大きすぎるものだけ縮めた PNG（data URL）にする */
export async function toSkin(f: Blob): Promise<string> {
  const b = await createImageBitmap(f), k = Math.min(1, 1024 / Math.max(b.width, b.height));
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = Math.max(Math.round(b.width * k), 1);
  c.height = Math.max(Math.round(b.height * k), 1);
  g.imageSmoothingQuality = "high";
  g.drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return c.toDataURL("image/png");
}

const thumbs = new Map<string, Promise<string>>();
/** アセットに入っている見本の絵。JPEG は赤と青が逆に保存されているので、入れ替える */
export function thumb(src: string): Promise<string> {
  if (!src.startsWith("data:image/jpeg")) return Promise.resolve(src);
  let p = thumbs.get(src);
  if (!p) thumbs.set(src, (p = (async () => {
    const i = new Image();
    i.src = src;
    await i.decode();
    const c = document.createElement("canvas"), g = c.getContext("2d")!;
    c.width = i.naturalWidth;
    c.height = i.naturalHeight;
    g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), b = d.data;
    for (let k = 0; k < b.length; k += 4) { const r = b[k]; b[k] = b[k + 2]; b[k + 2] = r; }
    g.putImageData(d, 0, 0);
    return c.toDataURL("image/png");
  })().catch(() => src)));
  return p;
}
