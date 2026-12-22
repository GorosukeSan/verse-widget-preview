// 配置を計算したあとの部品から、見た目や操作の問題になりやすい所を機械的に見つける。
// 画面の大きさは 1920x1080。良し悪しの好みは見ない（それは画像を見て決める）。
import { lineHeight } from "./metrics.ts";
import type { Measure } from "./view.ts";
import { breakLines, buttonText, layout, naturalSize, shows, sizeOfText, type Box, type RGB, type Src, type View } from "./view.ts";
import { skinOf } from "./skins.ts";

export interface Issue { level: "error" | "warn"; rule: string; text: string; loc: Src | null }
interface Rect { x: number; y: number; w: number; h: number }

const W = 1920, H = 1080, SMALL = 18;
const n = (x: number) => String(Math.round(x));
const cross = (a: Rect, b: Rect): number => Math.max(Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), 0) * Math.max(Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), 0);
const lum = (c: RGB): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export const contrast = (a: RGB, b: RGB): number => { const [x, y] = [lum(a), lum(b)].map((v) => Math.min(Math.max(v, 0), 1)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const nameOf = (v: View): string => { const s = (v.text?.text ?? "").replace(/\s+/g, " ").trim(); return s ? `「${s.length > 24 ? s.slice(0, 24) + "…" : s}」` : v.label && v.label !== v.cls ? `${v.cls} ${v.label}` : v.cls; };
const hex = (c: string): RGB | null => { const m = /^#(..)(..)(..)/.exec(c); return m ? (m.slice(1).map((x) => { const s = parseInt(x, 16) / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }) as RGB) : null; };

/** 文字が実際に出る範囲。箱の大きさではなく、行の幅と高さから求める */
function ink(b: Box, m: Measure): Rect | null {
  const v = b.view;
  if (v.kind === "text") {
    const t = v.text!, ls = b.lines ?? [], w = Math.max(0, ...ls.map((l) => l.w)), h = ls.length * lineHeight(sizeOfText(t));
    if (!t.text.trim() || t.opacity < 0.05) return null;
    return { x: b.x + (t.justify === "Right" ? b.w - w : t.justify === "Center" ? (b.w - w) / 2 : 0), y: b.y, w, h };
  }
  if (v.kind === "textbutton" && v.text!.text.trim()) { const size = skinOf(v).textSize!, w = m(buttonText(v), size), h = lineHeight(size); return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h }; }
  return null;
}

export function check(root: View, m: Measure): Issue[] {
  const out: Issue[] = [];
  const add = (level: Issue["level"], rule: string, v: View, text: string) => out.push({ level, rule, text: `${nameOf(v)}: ${text}`, loc: v.loc });
  const screen = root.kind === "canvas";
  if (!shows(root)) { add("warn", "blank", root, "何も見えない（隠れている・透明・空の文字だけ）。あとから出すものなら、--do か --time で出したあとを見る"); return out; }
  const [rw, rh] = screen ? [W, H] : naturalSize(root, m);
  const boxes = layout(root, rw, rh, m).filter((b) => !b.hidden && b.opacity > 0.05);
  const leaf = (b: Box) => !b.view.kids.length && (["text", "textbutton", "slider", "image", "wbp", "unknown"].includes(b.view.kind) || (b.view.kind === "color" && (b.view.alpha ?? 1) > 0.05));

  // 同じ実体が 2 つの親に入っている
  const times = new Map<number, number>();
  for (const b of boxes) if (b.view.id) times.set(b.view.id, (times.get(b.view.id) ?? 0) + 1);
  for (const b of boxes) if ((times.get(b.view.id) ?? 0) > 1) { times.set(b.view.id, 0); add("error", "two-parents", b.view, "同じ部品を 2 か所以上に入れている。部品は親を 1 つしか持てないので、場所ごとに作る"); }

  const under = new Map<View, View[]>(); // 部品 → その中に入っている部品すべて
  const walk = (v: View): View[] => { const all = v.kids.flatMap((k) => [k.view, ...walk(k.view)]); under.set(v, all); return all; };
  walk(root);

  const inks = boxes.map((b) => ({ b, r: ink(b, m) })).filter((x): x is { b: Box; r: Rect } => !!x.r);
  // 中身に合わせる枠では、Offsets に書いた幅と高さは使われない
  for (const b of boxes) if (b.view.kind === "canvas") for (const { slot: s, view: v } of b.view.kids) {
    const c = s.auto && boxes.find((x) => x.view === v);
    if (!c) continue;
    const lost = [s.off.r, s.off.b].map((want, i) => s.amin[i] === s.amax[i] && want > 0 && Math.abs(want - [c.w, c.h][i]) > 2);
    if (lost[0] || lost[1]) add("error", "size-ignored", v, `Offsets の大きさ ${n(s.off.r)}x${n(s.off.b)} は使われず、${n(c.w)}x${n(c.h)} になる。SizeToContent を false と書く（省くと true）`);
  }
  boxes.forEach((b) => {
    const v = b.view;
    if (leaf(b) && (b.w < 1 || b.h < 1) && !(v.kind === "text" && !v.text!.text.trim()) && !(v.kind === "color" && (v.w === 0 || v.h === 0))) add("error", "zero-size", v, `大きさが ${n(b.w)}x${n(b.h)}。枠の大きさを入れるか、SizeToContent を true にする`);
    if (v.kind === "text" && v.text!.wrap && v.text!.before?.length && b.lines) {
      // Slate の AutoWrap は前のフレームでもらった幅で折る。Left などで置くと、前の短い文字の幅に縛られる
      const parent = boxes.find((p) => p.view.kids.some((k) => k.view === v)), s = parent?.view.kids.find((k) => k.view === v)?.slot;
      const room = parent && s ? parent.w - s.pad.l - s.pad.r : 0, t = v.text!;
      const limit = t.wrapWidth > 0 && room > 0 ? Math.min(t.wrapWidth, room) : t.wrapWidth > 0 ? t.wrapWidth : room;
      if (limit > 0 && breakLines(t, limit, m).length < b.lines.length) add("warn", "wrap-latch", v, `前に出ていた文字の幅に縛られ、幅 ${n(b.w)} で折れている（Slate は前のフレームの幅で折り返す）。この文字の slot の HorizontalAlignment を Fill にする`);
    }
    if (v.text?.shadow && (v.text.shadow.x || v.text.shadow.y) && v.text.shadow.opacity <= 0) add("warn", "shadow-hidden", v, "影の位置だけ決めていて、影が見えない。DefaultShadowOpacity も書く（省くと 0）");
    if (v.kind === "unknown" && !v.kids.length) add("warn", "unknown", v, "中身が分からない部品。ここより先の見た目は確かめられていない");
    if (screen && leaf(b) && b.w >= 1 && b.h >= 1) {
      const r = v.kind === "text" ? ink(b, m) : b;
      if (r) {
        const big = r.w >= W - 1 || r.h >= H - 1, seen = cross(r, { x: 0, y: 0, w: W, h: H }) / (r.w * r.h);
        if (seen <= 0.001) add("warn", "off-screen", v, `画面の外にある（${n(r.x)},${n(r.y)}）`);
        else if (seen < 0.99 && !big) add(v.text ? "error" : "warn", "off-screen", v, `画面から ${n((1 - seen) * 100)}% はみ出している（右端 ${n(r.x + r.w)}、下端 ${n(r.y + r.h)}）`);
      }
    }
  });
  for (const { b, r } of inks) {
    const v = b.view, size = v.kind === "text" ? sizeOfText(v.text!) : skinOf(v).textSize!;
    if (b.w >= 1 && b.h >= 1) {
      if (r.w > b.w + 1) add("error", "text-overflow", v, `文字の幅 ${n(r.w)} が枠の幅 ${n(b.w)} より大きい`);
      else if (r.h > b.h + size * 0.3) add("error", "text-overflow", v, `文字の高さ ${n(r.h)} が枠の高さ ${n(b.h)} より大きい`);
    }
    if (size < SMALL) add("warn", "small-text", v, `文字の大きさが ${n(size)}。1080p で ${SMALL} 未満は読みにくい`);
  }
  for (let i = 0; i < inks.length; i++) for (let j = i + 1; j < inks.length; j++) {
    const a = inks[i], b = inks[j];
    if (a.b.view.id === b.b.view.id || nameOf(a.b.view) === nameOf(b.b.view)) continue; // ずらして重ねた影の文字
    const share = cross(a.r, b.r) / Math.min(a.r.w * a.r.h, b.r.w * b.r.h);
    if (share > 0.08 && !boxes.slice(boxes.indexOf(a.b), boxes.indexOf(b.b)).some((c) => solid(c) && cross(c, a.r) > a.r.w * a.r.h * 0.95)) add("error", "text-overlap", b.b.view, `${nameOf(a.b.view)} と文字が重なっている`);
  }
  // 文字の色と、その真後ろの色
  for (const { b, r } of inks) {
    const v = b.view, button = v.kind === "textbutton", k = skinOf(v), at = { x: r.x + r.w / 2, y: r.y + r.h / 2, w: 1, h: 1 };
    let back: RGB | null = button ? hex(b.enabled ? k.background ?? "" : "") : null;
    if (!button) for (const c of boxes.slice(0, boxes.indexOf(b))) {
      if (!cross(c, at)) continue;
      const a = (c.view.alpha ?? 1) * c.opacity;
      if (c.view.kind === "color") back = a > 0.98 ? c.view.color! : back ? (c.view.color!.map((x, q) => x * a + back![q] * (1 - a)) as RGB) : null;
      else if (c.view.kind === "image" || c.view.kind === "textbutton" || c.view.kind === "wbp") back = null; // 絵の上は、色が決められない
    }
    const fore = button ? hex(k.color ?? "") : v.text!.color;
    if (!back || !fore || (v.text?.outline ?? 0) > 0 || v.text?.shadow) continue;
    const c = contrast(fore, back), size = button ? k.textSize! : sizeOfText(v.text!), need = size >= 24 ? 3 : 4.5;
    if (c < need) add("warn", "contrast", v, `後ろの色との明るさの差が小さい（比 ${c.toFixed(1)}、目安 ${need} 以上）`);
  }
  // ボタンの上に別の部品がかぶさっている
  boxes.forEach((b, i) => {
    if (!["button", "textbutton", "slider"].includes(b.view.kind) || b.w < 1 || b.h < 1) return;
    const inside = new Set(under.get(b.view)), over = boxes.slice(i + 1).find((c) => !inside.has(c.view) && ["color", "image", "button", "textbutton"].includes(c.view.kind) && cross(c, b) > b.w * b.h * 0.25);
    if (over) add("error", "covered", b.view, `上に ${nameOf(over.view)} がかぶさっていて、押せない可能性がある`);
    else {
      const near = boxes.slice(i + 1).find((c) => !inside.has(c.view) && ["button", "textbutton", "slider"].includes(c.view.kind) && Math.min(b.x + b.w, c.x + c.w) - Math.max(b.x, c.x) > 4 && Math.min(b.y + b.h, c.y + c.h) - Math.max(b.y, c.y) > 4);
      if (near) add("warn", "button-overlap", b.view, `${nameOf(near.view)} と端が重なっている。文字が長いと幅が伸びるので、stack_box に並べる`);
    }
    if (b.view.kind !== "slider" && (b.w < 44 || b.h < 32)) add("warn", "small-button", b.view, `ボタンが ${n(b.w)}x${n(b.h)} と小さい`);
  });
  // overlay の下地より、上に置いた中身のほうが大きい
  const boxOf = new Map(boxes.map((b) => [b.view, b])), inkOf = new Map(inks.map((x) => [x.b.view, x.r]));
  for (const b of boxes) {
    const [first, ...rest] = b.view.kind === "overlay" ? b.view.kids.map((k) => k.view) : [], back = first && boxOf.get(first);
    if (!back || back.view.kind !== "color" || (back.view.alpha ?? 1) * back.opacity < 0.4 || back.w < 1 || back.h < 1) continue;
    const parts = rest.flatMap((v) => [v, ...(under.get(v) ?? [])]).flatMap((v) => { const r = v.kind === "text" ? inkOf.get(v) : ["button", "textbutton", "slider", "image", "wbp"].includes(v.kind) ? boxOf.get(v) : undefined; return r && r.w >= 1 && r.h >= 1 ? [{ v, r }] : []; });
    // ほとんど外にあるもの（角の飾りなど）は、わざと出しているとみなす
    const worst = parts.filter(({ r }) => cross(r, back) > r.w * r.h * 0.5 || (cross(r, back) > 0 && r.x < back.x + back.w / 2 && r.y < back.y + back.h / 2)).map(({ v, r }) => ({ v, x: r.x + r.w - back.x - back.w, y: r.y + r.h - back.y - back.h })).sort((p, q) => Math.max(q.x, q.y) - Math.max(p.x, p.y))[0];
    if (worst && Math.max(worst.x, worst.y) > 3) add("error", "out-of-back", first, `下地 ${n(back.w)}x${n(back.h)} より中身が大きい。${nameOf(worst.v)} が${worst.x > 3 ? `右へ ${n(worst.x)}` : ""}${worst.x > 3 && worst.y > 3 ? "、" : ""}${worst.y > 3 ? `下へ ${n(worst.y)}` : ""} はみ出す。下地を Fill にすると、中身に合わせて広がる`);
  }
  // くり返しで作った部品は同じ行から同じ問題が出るので、1 つにまとめる
  const groups = new Map<string, Issue[]>();
  for (const x of out) { const k = x.loc ? [x.rule, x.loc.file, x.loc.line].join() : x.rule + x.text; groups.set(k, [...(groups.get(k) ?? []), x]); }
  return [...groups.values()].map((l) => { const more = new Set(l.map((x) => x.text)).size - 1; return more ? { ...l[0], text: `${l[0].text}（同じ行でほかに ${more} 件）` } : l[0]; }).sort((a, b) => Number(a.level === "warn") - Number(b.level === "warn"));
}
const solid = (b: Box): boolean => b.view.kind === "color" && (b.view.alpha ?? 1) * b.opacity > 0.95;
