// 画面に出す部品のツリー（Verse の widget からも Widget Blueprint からも、この形にそろえる）と、
// Slate と同じ順番の配置計算（下から希望サイズ → 上から割り当て）。

import { lineHeight } from "./metrics.ts";
import { DEFAULTS, skinOf, userSkin } from "./skins.ts";

export interface Src { file: string; line: number; col: number }
export interface Prop { name: string; value: string; src?: Src | null; set: boolean }
export type HAlign = "Left" | "Center" | "Right" | "Fill";
export type VAlign = "Top" | "Center" | "Bottom" | "Fill";
export interface Pad { l: number; t: number; r: number; b: number }
export interface Slot {
  h: HAlign; v: VAlign; pad: Pad;
  /** stack: 余りの配分比。null は中身の大きさ */
  fill: number | null;
  /** grid: 行と列 */
  cell?: [number, number];
  /** canvas */
  amin: [number, number]; amax: [number, number]; off: Pad; auto: boolean; align: [number, number]; z: number;
}
export type Kind = "canvas" | "overlay" | "stack" | "button" | "textbutton" | "color" | "image" | "text" | "slider" | "size" | "scale" | "wrap" | "grid" | "wbp" | "unknown";
export type RGB = [number, number, number]; // 線形
export interface TextStyle {
  text: string; color: RGB; size: number; opacity: number; justify: "Left" | "Center" | "Right"; wrap: boolean; wrapWidth: number; perChar: boolean; ellipsis: boolean;
  /** 前に画面に出ていた文字（古い順）。AutoWrap は前のフレームの幅で折るので、これを順に流してから今の文字を置く */
  before?: string[];
  shadow: { x: number; y: number; color: RGB; opacity: number } | null; outline: number; outlineColor: RGB;
}
export interface View {
  id: number; kind: Kind; cls: string; label: string;
  vis: "Visible" | "Hidden" | "Collapsed"; enabled: boolean; opacity: number;
  /** 操作の欄で、この部品の関数を呼ぶための目印 */
  ref?: string; funcs?: string;
  loc: Src | null; stack: Src[]; props: Prop[]; kids: { slot: Slot; view: View }[];
  color?: RGB; alpha?: number; w?: number; h?: number; image?: string; tint?: RGB; rounded?: number;
  /** 絵を元の大きさで敷き詰めるか（横・縦）。texture_block の Repeat */
  tile?: [boolean, boolean];
  /** material_block。中身は描けないので仮の見た目（widgetStyles で決められる） */
  material?: boolean;
  text?: TextStyle; loudness?: "loud" | "regular" | "quiet"; vertical?: boolean; value?: number; /** スライダーに出す値（最小と最大の間の値） */ amount?: number;
  minW?: number; minH?: number; maxW?: number; maxH?: number;
  /** grid: どのマスも同じ大きさにする */
  uniform?: boolean;
  /** 配置したあとにずらす量 */
  shift?: [number, number];
  /** 中身の後ろに color / image を敷く（Border） */
  fillBack?: boolean;
  /** Widget Blueprint: 取得に使う名前 */
  asset?: string; note?: string;
}
export interface Box { view: View; x: number; y: number; w: number; h: number; opacity: number; hidden: boolean; enabled: boolean; lines?: Line[];
  /** 描く順番（Slate の LayerId）。大きいほど手前。並んだ箱（stack）の子は同じ番号から、重ねる箱（overlay・canvas）の子は前の子より手前から始まる */
  layer: number }
export interface Line { text: string; w: number }
export type Measure = (text: string, size: number) => number;

export const noPad = (): Pad => ({ l: 0, t: 0, r: 0, b: 0 });
export const slot = (s: Partial<Slot> = {}): Slot => ({ h: "Fill", v: "Fill", pad: noPad(), fill: null, amin: [0, 0], amax: [0, 0], off: noPad(), auto: false, align: [0, 0], z: 0, ...s });
export const sizeOfText = (t: TextStyle) => t.size || (userSkin("text_block").textSize ?? DEFAULTS.text_block.textSize!);
/** 標準ボタンに出る文字 */
export const buttonText = (v: View): string => (skinOf(v).uppercase ? v.text!.text.toUpperCase() : v.text!.text);

/** 折り返し。空白と、日本語などの文字の境目で折る */
export function breakLines(t: TextStyle, max: number, m: Measure): Line[] {
  const size = sizeOfText(t), out: Line[] = [];
  for (const para of t.text.split(/\r\n|\n/)) {
    if (!(max > 0) || m(para, size) <= max + 0.01) { out.push({ text: para, w: m(para, size) }); continue; }
    // PerCharacter は「1 行に入らない語だけ 1 文字ずつ折る」（Slate の AllowPerCharacterWrapping）。ふつうは語の境目で折る
    const words = para.match(/[　-鿿＀-￯]|[^\s　-鿿＀-￯]+\s*|\s+/g) ?? [para];
    const parts = t.perChar ? words.flatMap((p) => (m(p.trimEnd(), size) > max ? [...p] : [p])) : words;
    let cur = "";
    for (const p of parts) {
      if (cur && m((cur + p).trimEnd(), size) > max) { out.push({ text: cur.trimEnd(), w: m(cur.trimEnd(), size) }); cur = p; } else cur += p;
    }
    out.push({ text: cur.trimEnd(), w: m(cur.trimEnd(), size) });
  }
  return out;
}

export function layout(root: View, width: number, height: number, m: Measure): Box[] {
  const memo = new Map<View, [number, number]>();
  /** 前のフレームでもらった幅（Slate の CachedSize）。AutoWrap はこの幅で折る */
  const wrapAt = new Map<View, number>();
  /** 前の文字を流している間だけ、文字を差し替える */
  const stage = new Map<View, string>();
  const shown = (v: View): TextStyle => { const s = stage.get(v); return s === undefined ? v.text! : { ...v.text!, text: s }; };
  /** 折り返す幅。0 は「折らない」で、両方あれば狭いほう */
  const both = (a: number, b: number) => (a > 0 && b > 0 ? Math.min(a, b) : a > 0 ? a : b > 0 ? b : 0);
  const desired = (v: View): [number, number] => {
    if (v.vis === "Collapsed") return [0, 0];
    let d = memo.get(v);
    if (!d) memo.set(v, (d = clampSize(v, raw(v))));
    return d;
  };
  const clampSize = (v: View, [w, h]: [number, number]): [number, number] =>
    [Math.min(Math.max(w, v.minW ?? 0), v.maxW || Infinity), Math.min(Math.max(h, v.minH ?? 0), v.maxH || Infinity)];
  const live = (v: View) => v.kids.filter((k) => k.view.vis !== "Collapsed");
  const sum = (l: number[]) => l.reduce((a, x) => a + x, 0);
  /** 格子の行（0）か列（1）ごとの大きさ。いちばん大きい中身に合わせる */
  const tracks = (v: View, k: 0 | 1): number[] => {
    const out: number[] = [];
    for (const { slot: s, view } of live(v)) {
      const i = s.cell?.[k] ?? 0, d = desired(view);
      while (out.length <= i) out.push(0);
      out[i] = Math.max(out[i], k ? d[0] + s.pad.l + s.pad.r : d[1] + s.pad.t + s.pad.b);
    }
    return v.uniform ? out.map(() => Math.max(...out)) : out;
  };
  const raw = (v: View): [number, number] => {
    if (v.w !== undefined && v.h !== undefined) return [v.w, v.h];
    let w = 0, h = 0;
    switch (v.kind) {
      case "text": {
        const t = shown(v), limit = both(t.wrapWidth, t.wrap ? wrapAt.get(v) ?? 0 : 0);
        const ls = breakLines(t, limit, m);
        return [Math.max(...ls.map((l) => l.w)), ls.length * lineHeight(sizeOfText(t))];
      }
      case "textbutton": { const k = skinOf(v); return [k.width ?? m(buttonText(v), k.textSize!) + k.paddingX! * 2, k.height!]; }
      case "slider": { const k = skinOf(v); return [k.width!, k.height!]; }
      case "wbp": case "unknown": if (!v.kids.length) { const k = skinOf(v); return [k.width ?? Math.max(160, m(v.label, 18) + 40), k.height ?? 60]; } break;
      case "canvas":
        for (const { slot: s, view } of live(v)) {
          const [dw, dh] = s.auto ? desired(view) : [s.off.r, s.off.b];
          const dockX = s.amin[0] === s.amax[0] && (s.amin[0] === 0 || s.amin[0] === 1), dockY = s.amin[1] === s.amax[1] && (s.amin[1] === 0 || s.amin[1] === 1);
          w = Math.max(w, dw + (dockX ? Math.abs(s.off.l) : 0));
          h = Math.max(h, dh + (dockY ? Math.abs(s.off.t) : 0));
        }
        return [w, h];
      case "grid": return [sum(tracks(v, 1)), sum(tracks(v, 0))];
    }
    for (const { slot: s, view } of live(v)) {
      const [dw, dh] = desired(view), cw = dw + s.pad.l + s.pad.r, ch = dh + s.pad.t + s.pad.b;
      if (v.kind === "stack" && v.vertical) { w = Math.max(w, cw); h += ch; }
      else if (v.kind === "stack" || v.kind === "wrap") { w += cw; h = Math.max(h, ch); }
      else { w = Math.max(w, cw); h = Math.max(h, ch); }
    }
    return [v.w ?? w, v.h ?? h];
  };
  const axis = (a: string, size: number, want: number, p0: number, p1: number): [number, number] => {
    const room = size - p0 - p1;
    if (a === "Fill") return [p0, Math.max(room, 0)];
    const s = Math.max(Math.min(want, room), 0);
    return [a === "Right" || a === "Bottom" ? size - p1 - s : a === "Center" ? (size - s) / 2 + p0 - p1 : p0, s]; // 中央寄せの余白は、Slate では半分にならず、差がそのまま効く
  };

  /** 置いたものの中でいちばん手前の layer を返す */
  const place = (out: Box[], v: View, x: number, y: number, w: number, h: number, op: number, hidden: boolean, enabled: boolean, layer: number): number => {
    if (v.vis === "Collapsed") return layer;
    if (v.shift) { x += v.shift[0]; y += v.shift[1]; }
    const b: Box = { view: v, x, y, w, h, opacity: op * v.opacity, hidden: hidden || v.vis === "Hidden", enabled: enabled && v.enabled, layer };
    out.push(b);
    // overlay・canvas は子ごとに前の子より手前へ。ほかは子をみな同じ layer から描く（SPanel）
    const stacked = v.kind === "overlay" || v.kind === "canvas";
    let top = layer, first = true;
    const put = (k: View, kx: number, ky: number, kw: number, kh: number) => {
      const at = stacked && !first ? top + 1 : layer + (v.kind === "button" || v.kind === "textbutton" ? 1 : 0);
      first = false;
      top = Math.max(top, place(out, k, x + kx, y + ky, kw, kh, b.opacity, b.hidden, b.enabled, at));
    };
    if (v.kind === "text") {
      const t = shown(v), limit = both(t.wrapWidth, t.wrap ? w : 0);
      if (t.wrap && wrapAt.get(v) !== w) wrapAt.set(v, w);
      b.lines = breakLines(t, limit, m);
      return layer;
    }
    const kids = live(v);
    if (v.kind === "canvas") {
      for (const { slot: s, view } of [...kids].sort((a, c) => a.slot.z - c.slot.z)) {
        const l = s.amin[0] * w, t = s.amin[1] * h, r = s.amax[0] * w, bt = s.amax[1] * h;
        const [dw, dh] = s.auto ? desired(view) : [s.off.r, s.off.b];
        const sx = s.amin[0] !== s.amax[0], sy = s.amin[1] !== s.amax[1];
        const kx = sx ? l + s.off.l : l + s.off.l - dw * s.align[0], ky = sy ? t + s.off.t : t + s.off.t - dh * s.align[1];
        put(view, kx, ky, sx ? r - kx - s.off.r : dw, sy ? bt - ky - s.off.b : dh);
      }
    } else if (v.kind === "stack") {
      const main = v.vertical ? h : w;
      let fixed = 0, sum = 0;
      for (const { slot: s, view } of kids) {
        const d = desired(view);
        fixed += v.vertical ? s.pad.t + s.pad.b : s.pad.l + s.pad.r;
        if (s.fill === null) fixed += v.vertical ? d[1] : d[0]; else sum += s.fill;
      }
      const rest = Math.max(main - fixed, 0);
      let at = 0;
      for (const { slot: s, view } of kids) {
        const d = desired(view), pads = v.vertical ? s.pad.t + s.pad.b : s.pad.l + s.pad.r;
        const len = (s.fill === null ? (v.vertical ? d[1] : d[0]) : sum ? (rest * s.fill) / sum : 0) + pads;
        const [kx, kw] = axis(s.h, v.vertical ? w : len, d[0], s.pad.l, s.pad.r), [ky, kh] = axis(s.v, v.vertical ? len : h, d[1], s.pad.t, s.pad.b);
        if (v.vertical) put(view, kx, at + ky, kw, kh); else put(view, at + kx, ky, kw, kh);
        at += len;
      }
    } else if (v.kind === "grid") {
      const cut = (k: 0 | 1, room: number) => { const t = tracks(v, k); return v.uniform ? t.map(() => room / t.length) : t; }; // 均等な格子は、もらった場所を等分する
      const rows = cut(0, h), cols = cut(1, w);
      for (const { slot: s, view } of kids) {
        const [r, c] = s.cell ?? [0, 0], d = desired(view);
        const [kx, kw] = axis(s.h, cols[c], d[0], s.pad.l, s.pad.r), [ky, kh] = axis(s.v, rows[r], d[1], s.pad.t, s.pad.b);
        put(view, sum(cols.slice(0, c)) + kx, sum(rows.slice(0, r)) + ky, kw, kh);
      }
    } else for (const { slot: s, view } of kids) {
      const d = desired(view);
      let [kx, kw] = axis(s.h, w, d[0], s.pad.l, s.pad.r), [ky, kh] = axis(s.v, h, d[1], s.pad.t, s.pad.b);
      put(view, kx, ky, kw, kh);
    }
    return top;
  };
  // 幅が決まってから折り返す文字があるので、Slate と同じく落ち着くまで繰り返す
  // 前に出ていた文字があれば、古い順に置いてから今の文字を置く（Left などで置いた文字は、前の幅に縛られる）
  const texts: View[] = [];
  const walk = (v: View) => { if (v.kind === "text" && v.text!.wrap && v.text!.before?.length) texts.push(v); for (const k of v.kids) walk(k.view); };
  walk(root);
  const rounds = Math.max(0, ...texts.map((v) => v.text!.before!.length));
  let out: Box[] = [];
  for (let r = 0; r <= rounds; r++) {
    stage.clear();
    for (const v of texts) { const b = v.text!.before!, i = r - (rounds - b.length); if (i >= 0 && i < b.length) stage.set(v, b[i]); }
    for (let i = 0; i < 4; i++) {
      const before = [...wrapAt.values()].join();
      memo.clear();
      out = [];
      place(out, root, 0, 0, width, height, 1, false, true, 0);
      if ([...wrapAt.values()].join() === before) break;
    }
  }
  return out;
}

/** 何か 1 つでも目に見えるものがあるか（隠れている・透明・空の文字だけなら false） */
export function shows(v: View): boolean {
  if (v.vis !== "Visible" || v.opacity < 0.02) return false;
  if (v.kids.some((k) => shows(k.view))) return true;
  switch (v.kind) {
    case "text": return !!v.text!.text.trim() && v.text!.opacity > 0.02;
    case "color": return (v.alpha ?? 1) > 0.02 && v.w !== 0 && v.h !== 0;
    case "image": return (v.alpha ?? 1) > 0.02;
    case "textbutton": case "slider": return true;
    case "wbp": case "unknown": return !v.kids.length;
    default: return !!v.fillBack && (v.alpha ?? 1) > 0.02;
  }
}

/** 部品だけを見るときの大きさ（画面いっぱいに広がるものは 1920x1080） */
export function naturalSize(v: View, m: Measure): [number, number] {
  if (v.kind === "canvas") return [1920, 1080];
  const probe: View = { ...v, id: -1, kind: "canvas", w: undefined, h: undefined, kids: [{ slot: slot({ auto: true }), view: v }], vis: "Visible", enabled: true, opacity: 1 };
  const b = layout(probe, 1920, 1080, m)[1];
  return b && b.w > 0 && b.h > 0 ? [b.w, b.h] : [320, 120];
}
