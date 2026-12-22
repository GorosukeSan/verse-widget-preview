// 標準の部品（ボタン・スライダーなど）と、中身が分からない部品の見た目。
// UEFN の中の絵は取り出せないので、仮の見た目を持っておき、種類ごとに上書きできるようにする。
import type { View } from "./view.ts";

/** 色は #RGB / #RRGGBB / #RRGGBBAA、大きさは 1080p の画面での px */
export interface Skin {
  background?: string; color?: string; borderColor?: string; border?: number; radius?: number;
  width?: number; height?: number; paddingX?: number; textSize?: number; uppercase?: boolean;
  disabledBackground?: string; disabledColor?: string;
  track?: string; fill?: string; thickness?: number; knob?: number; knobColor?: string;
  /** 画像の場所。slice を入れると、四隅を保ったまま伸ばす */
  image?: string; slice?: number;
}
export type Skins = Record<string, Skin>;
export type Field = keyof Skin;
export const COLORS: Field[] = ["background", "color", "borderColor", "disabledBackground", "disabledColor", "track", "fill", "knobColor"];
export const NUMBERS: Field[] = ["border", "radius", "width", "height", "paddingX", "textSize", "thickness", "knob", "slice"];

// 大きさと色は実機（1920x1080）の画面から測った値。半透明の色は、暗い背景に重ねたときの色が実機と合うようにしてある
const BUTTON: Skin = { background: "#ffffffab", color: "#0f0d1c", borderColor: "#000000", border: 0, radius: 20, height: 80, paddingX: 26, textSize: 40, uppercase: true, disabledBackground: "#ffffff22", disabledColor: "#0f0d1cc0" };
/** 値の文字を真ん中に出す、太い棒のスライダー。knob が棒の太さより細いときは、つまみを縦の線で描く */
const SLIDER: Skin = { width: 200, height: 50, track: "#0b195a", fill: "#3ab9fe", thickness: 50, knob: 2, knobColor: "#55ffff", textSize: 22, color: "#ffffff" };
const PROGRESS: Skin = { width: 320, height: 20, track: "#00000080", fill: "#ffffff", thickness: 20, knob: 0 };
/** 仮の見た目 */
export const DEFAULTS: Skins = {
  button_loud: { ...BUTTON, background: "#f7ff1a" },
  button_regular: BUTTON,
  button_quiet: { ...BUTTON, background: "#cdcdcd80", height: 56, textSize: 28, paddingX: 24 },
  slider_regular: SLIDER,
  ProgressBar: PROGRESS,
  text_block: { textSize: 32 },
};

let user: Skins = {};
export const setSkins = (s: Skins) => { user = s; };
export const userSkin = (key: string): Skin => user[key] ?? {};

/** 見た目を決める名前。広いもの（標準の種類）から順に並べ、後ろほど優先する */
export function skinKeys(v: View): string[] {
  const std = v.kind === "textbutton" ? `button_${v.loudness ?? "regular"}` : v.kind === "slider" ? (/ProgressBar$/.test(v.cls) ? "ProgressBar" : "slider_regular") : v.kind === "text" ? "text_block" : "";
  if (v.material) return ["material_block", (v.image ?? "").split(".").pop() ?? ""].filter((k) => /^\w+$/.test(k));
  const own = v.kind === "wbp" ? v.asset ?? v.cls : v.kind === "unknown" || std ? v.cls : "";
  return [...new Set([std, own])].filter((k) => /^\w+$/.test(k));
}
export const skinOf = (v: View): Skin => Object.assign({}, ...skinKeys(v).flatMap((k) => [DEFAULTS[k] ?? {}, userSkin(k)]));

/** その部品で変えられる項目 */
export function skinFields(v: View): Field[] {
  switch (v.kind) {
    case "textbutton": return ["background", "color", "textSize", "height", "width", "paddingX", "radius", "border", "borderColor", "uppercase", "disabledBackground", "disabledColor", "image", "slice"];
    case "slider": return ["track", "fill", "thickness", "knob", "knobColor", "width", "height", "textSize", "color"];
    case "text": return ["textSize"];
    case "wbp": case "unknown": return v.kids.length ? [] : ["image", "slice", "width", "height", "background", "radius", "border", "borderColor"];
    case "image": return v.material ? ["image", "slice", "background", "radius", "border", "borderColor"] : [];
    default: return [];
  }
}

/** 設定に書かれたものから、使える値だけを取り出す */
export function readSkins(raw: unknown): Skins {
  const out: Skins = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [cls, s] of Object.entries(raw)) {
    if (!/^\w+$/.test(cls) || cls === "__proto__" || !s || typeof s !== "object") continue;
    const from = s as Record<string, unknown>, to: Record<string, unknown> = {};
    for (const k of COLORS) if (typeof from[k] === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test((from[k] as string).trim())) to[k] = (from[k] as string).trim();
    for (const k of NUMBERS) if (typeof from[k] === "number" && Number.isFinite(from[k])) to[k] = Math.min(Math.max(from[k] as number, k === "textSize" || k === "width" || k === "height" ? 1 : 0), 4000);
    if (typeof from.uppercase === "boolean") to.uppercase = from.uppercase;
    if (typeof from.image === "string" && from.image.trim()) to.image = from.image.trim();
    if (Object.keys(to).length) out[cls] = to as Skin;
  }
  return out;
}
