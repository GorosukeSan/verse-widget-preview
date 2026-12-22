// Widget Blueprint の部品一覧（UEFN から取得したもの）→ 画面に出すツリー（View）。
import { t as tr } from "./i18n.ts";
import { noPad, slot, type HAlign, type Kind, type Pad, type RGB, type Slot, type VAlign, type View } from "./view.ts";

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
/** 1 つの部品。props と slotProps は UEFN が返したまま */
export interface UmgNode { name: string; cls: string; parent: string | null; props: Json; slotProps: Json; /** 入れ子の Widget Blueprint の中身 */ inner?: View | null }

/** UMG の文字の大きさはポイント（72 dpi）。画面の単位（96 dpi）に直す */
const PX_PER_PT = 96 / 72;
const PANEL_SLOT = ["Padding", "Size", "HorizontalAlignment", "VerticalAlignment"];
/** スロットのクラスごとに読む値 */
export const slotPropsOf = (cls: string): string[] =>
  /Canvas/.test(cls) ? ["LayoutData", "bAutoSize", "ZOrder"] : /Grid/.test(cls) ? ["Row", "Column", "HorizontalAlignment", "VerticalAlignment", ...(/Uniform/.test(cls) ? [] : ["Padding"])] : /Horizontal|Vertical|Stack/.test(cls) ? PANEL_SLOT : PANEL_SLOT.filter((x) => x !== "Size");
/** 部品のクラスごとに読む値 */
export function propsOf(cls: string): string[] {
  const c = ["Visibility", "RenderOpacity", "bIsEnabled", "RenderTransform"];
  if (/TextBlock$|RichText/.test(cls)) return [...c, "Text", "Font", "ColorAndOpacity", "Justification", "AutoWrapText", "WrapTextAt", "ShadowOffset", "ShadowColorAndOpacity"];
  if (/Image$/.test(cls)) return [...c, "Brush", "ColorAndOpacity"];
  if (/SizeBox$/.test(cls)) return [...c, "WidthOverride", "HeightOverride", "MinDesiredWidth", "MinDesiredHeight", "MaxDesiredWidth", "MaxDesiredHeight", "bOverride_WidthOverride", "bOverride_HeightOverride", "bOverride_MinDesiredWidth", "bOverride_MinDesiredHeight", "bOverride_MaxDesiredWidth", "bOverride_MaxDesiredHeight"];
  if (/Border$/.test(cls)) return [...c, "Background", "BrushColor", "Padding", "HorizontalAlignment", "VerticalAlignment"];
  if (/Spacer$/.test(cls)) return [...c, "Size"];
  if (/UniformGridPanel$/.test(cls)) return [...c, "SlotPadding"];
  if (/StackBox$|ScrollBox$/.test(cls)) return [...c, "Orientation"];
  if (/ProgressBar$/.test(cls)) return [...c, "Percent", "FillColorAndOpacity"];
  if (/Slider$/.test(cls)) return [...c, "Value", "MinValue", "MaxValue"];
  return c;
}

/** 大文字小文字と先頭の b を気にせずに値を取る */
export function get(o: Json | undefined, ...path: string[]): Json | undefined {
  let v = o;
  for (const p of path) {
    if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
    const want = p.toLowerCase();
    const k = Object.keys(v).find((x) => x.toLowerCase() === want) ?? Object.keys(v).find((x) => x.toLowerCase() === want.replace(/^b/, "") || "b" + x.toLowerCase() === want);
    v = k === undefined ? undefined : v[k];
  }
  return v;
}
const num = (v: Json | undefined, d = 0): number => (typeof v === "number" ? v : d);
const vec = (v: Json | undefined, d: [number, number] = [0, 0]): [number, number] => [num(get(v, "x"), d[0]), num(get(v, "y"), d[1])];
const pad = (v: Json | undefined): Pad => (v === undefined ? noPad() : typeof v === "number" ? { l: v, t: v, r: v, b: v } : { l: num(get(v, "left")), t: num(get(v, "top")), r: num(get(v, "right")), b: num(get(v, "bottom")) });
const word = (v: Json | undefined): string => (typeof v === "string" ? v.replace(/^.*::/, "").replace(/^[A-Za-z]+_/, "") : "");
/** 色（SlateColor の specifiedColor に包まれていることもある） */
function rgba(v: Json | undefined): { c: RGB; a: number } {
  const x = get(v, "specifiedColor") ?? v;
  return { c: [num(get(x, "r"), 1), num(get(x, "g"), 1), num(get(x, "b"), 1)], a: num(get(x, "a"), 1) };
}
const refName = (v: Json | undefined): string => { const p = typeof v === "string" ? v : get(v, "refPath"); return typeof p === "string" && p !== "None" ? p.split(/[./]/).pop()! : ""; };
/** NSLOCTEXT("ns", "key", "本文") / INVTEXT("本文") → 本文 */
export function plainText(v: Json | undefined): string {
  if (typeof v !== "string") return v && typeof v === "object" ? plainText(get(v, "sourceString") ?? get(v, "text")) : "";
  const m = /^(?:NSLOCTEXT|LOCTEXT|INVTEXT|LOCGEN_\w+)\s*\(([\s\S]*)\)$/.exec(v.trim());
  if (!m) return v;
  const parts = m[1].match(/"(?:[^"\\]|\\.)*"/g);
  try { return parts ? JSON.parse(parts[parts.length - 1]) : v; } catch { return v; }
}

function slotOf(parentKind: Kind, s: Json): Slot {
  const h = word(get(s, "HorizontalAlignment")) || "Fill", v = word(get(s, "VerticalAlignment")) || "Fill";
  const out = slot({ h: h as HAlign, v: v as VAlign, pad: pad(get(s, "Padding")) });
  if (parentKind === "stack") {
    const size = get(s, "Size");
    if (/fill/i.test(word(get(size, "sizeRule")) || String(get(size, "sizeRule") ?? ""))) out.fill = num(get(size, "value"), 1);
  }
  if (parentKind === "grid") out.cell = [num(get(s, "Row")), num(get(s, "Column"))];
  if (parentKind === "canvas") {
    const l = get(s, "LayoutData");
    out.off = l === undefined ? { l: 0, t: 0, r: 100, b: 30 } : pad(get(l, "offsets"));
    out.amin = vec(get(l, "anchors", "minimum"));
    out.amax = vec(get(l, "anchors", "maximum"));
    out.align = vec(get(l, "alignment"));
    out.auto = get(s, "bAutoSize") === true;
    out.z = num(get(s, "ZOrder"));
  }
  return out;
}

function brush(out: View, b: Json | undefined, color: { c: RGB; a: number }) {
  const tint = rgba(get(b, "tintColor")), img = refName(get(b, "resourceObject")), as = word(get(b, "drawAs")) || String(get(b, "drawAs") ?? "");
  const c: RGB = [tint.c[0] * color.c[0], tint.c[1] * color.c[1], tint.c[2] * color.c[2]], a = tint.a * color.a;
  if (img) { out.kind = "image"; out.image = img; out.tint = c; out.alpha = a; out.label = img; }
  else { out.kind = "color"; out.color = c; out.alpha = /NoDraw/.test(as) ? 0 : a; }
  const radii = get(b, "outlineSettings", "cornerRadii");
  if (/Rounded/.test(as)) out.rounded = num(get(radii, "x"), 0) || (/HalfHeight/.test(String(get(b, "outlineSettings", "roundingType") ?? "")) ? 999 : 0);
}

const flat = (o: Json, pre = ""): [string, string][] =>
  o && typeof o === "object" && !Array.isArray(o) ? Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${pre}${k}.`) : [[pre + k, String(v)] as [string, string]])) : [];

function one(n: UmgNode, id: number): View {
  const p = n.props, cls = n.cls.replace(/_C$/, "");
  const vis = word(get(p, "Visibility")) || String(get(p, "Visibility") ?? "Visible");
  const out: View = {
    id, kind: "overlay", cls, label: n.name, vis: vis === "Collapsed" || vis === "Hidden" ? vis : "Visible", enabled: get(p, "bIsEnabled") !== false,
    opacity: num(get(p, "RenderOpacity"), 1), loc: null, stack: [], kids: [],
    props: [...flat(p), ...flat(n.slotProps, "Slot.")].map(([name, value]) => ({ name, value, set: false })),
  };
  const tf = get(p, "RenderTransform"), [tx, ty] = vec(get(tf, "translation")), [sx, sy] = vec(get(tf, "scale"), [1, 1]);
  if (tx || ty) out.shift = [tx, ty];
  if (num(get(tf, "angle")) || sx !== 1 || sy !== 1) out.note = tr("m.transform");
  if (n.inner) { out.kids = [{ slot: slot(), view: n.inner }]; return out; }
  if (/CanvasPanel$/.test(cls)) out.kind = "canvas";
  else if (/HorizontalBox$|VerticalBox$|StackBox$|ScrollBox$/.test(cls)) { out.kind = "stack"; out.vertical = /Vertical/.test(cls) || (/Stack|Scroll/.test(cls) && !/Horizontal/i.test(String(get(p, "Orientation") ?? ""))); }
  else if (/GridPanel$/.test(cls)) { out.kind = "grid"; out.uniform = /Uniform/.test(cls); }
  else if (/WrapBox$/.test(cls)) { out.kind = "wrap"; out.note = tr("m.unsupported"); }
  else if (/TextBlock$|RichText/.test(cls)) {
    out.kind = "text";
    const c = rgba(get(p, "ColorAndOpacity")), f = get(p, "Font"), sh = vec(get(p, "ShadowOffset")), sc = rgba(get(p, "ShadowColorAndOpacity"));
    const j = word(get(p, "Justification")) || String(get(p, "Justification") ?? "");
    const wrapAt = num(get(p, "WrapTextAt"));
    out.text = {
      text: plainText(get(p, "Text")), color: c.c, opacity: c.a, size: num(get(f, "size"), 24) * PX_PER_PT, justify: /Center/.test(j) ? "Center" : /Right/.test(j) ? "Right" : "Left",
      wrap: get(p, "AutoWrapText") === true, wrapWidth: wrapAt, perChar: false, ellipsis: false,
      shadow: (sh[0] || sh[1]) && sc.a > 0 && get(p, "ShadowColorAndOpacity") !== undefined ? { x: sh[0], y: sh[1], color: sc.c, opacity: sc.a } : null,
      outline: num(get(f, "outlineSettings", "outlineSize")), outlineColor: rgba(get(f, "outlineSettings", "outlineColor")).c,
    };
    out.label = out.text.text || n.name;
  } else if (/Image$/.test(cls)) {
    const b = get(p, "Brush");
    brush(out, b, rgba(get(p, "ColorAndOpacity")));
    [out.w, out.h] = vec(get(b, "imageSize"), [32, 32]);
  } else if (/SizeBox$/.test(cls)) {
    out.kind = "size";
    const over = (k: string) => { const v = num(get(p, k)), on = get(p, "bOverride_" + k); return on === false || (on === undefined && !v) ? undefined : v; };
    const w = over("WidthOverride"), h = over("HeightOverride");
    if (w !== undefined) out.w = w;
    if (h !== undefined) out.h = h;
    out.minW = over("MinDesiredWidth"); out.minH = over("MinDesiredHeight"); out.maxW = over("MaxDesiredWidth"); out.maxH = over("MaxDesiredHeight");
  } else if (/Border$/.test(cls)) { out.fillBack = true; brush(out, get(p, "Background"), rgba(get(p, "BrushColor"))); out.kind = "overlay"; out.label = n.name; }
  else if (/Spacer$/.test(cls)) { out.kind = "color"; out.color = [0, 0, 0]; out.alpha = 0; [out.w, out.h] = vec(get(p, "Size"), [1, 1]); }
  else if (/ProgressBar$|Slider$/.test(cls)) {
    out.kind = "slider";
    const a = num(get(p, "MinValue")), b = num(get(p, "MaxValue"), 1);
    out.value = Math.min(Math.max((num(get(p, "Percent") ?? get(p, "Value")) - a) / (b - a || 1), 0), 1);
    out.color = rgba(get(p, "FillColorAndOpacity")).c;
  } else if (/Button$/.test(cls)) out.kind = "button";
  else if (!/Overlay$|ScaleBox$|SafeZone$|NamedSlot$|InvalidationBox$|RetainerBox$|BackgroundBlur$|WidgetSwitcher$/.test(cls)) { out.kind = "unknown"; out.note = tr("m.unsupported"); }
  return out;
}

let seq = -1000;
/** 部品の一覧（親が先）からツリーを作る。根が無ければ null */
export function umgTree(nodes: UmgNode[]): View | null {
  const made = new Map<string, View>();
  let root: View | null = null;
  for (const n of nodes) {
    const v = one(n, --seq);
    made.set(n.name, v);
    const up = n.parent === null ? null : made.get(n.parent);
    if (up) {
      const s = slotOf(up.kind, n.slotProps);
      if (/Button$/.test(up.cls) && get(n.slotProps, "HorizontalAlignment") === undefined) { s.h = "Center"; s.v = "Center"; }
      if (up.uniform) s.pad = pad(get(nodes.find((x) => x.name === n.parent)?.props, "SlotPadding")); // 余白はマスではなく格子の側に書かれている
      up.kids.push({ slot: s, view: v });
    } else root ??= v;
  }
  return root;
}
