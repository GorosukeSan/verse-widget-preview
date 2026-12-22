// 仮実行でできた widget の実体 → 画面に出すツリー（View）。
import { acesToLinear } from "./colors.ts";
import type { Interp } from "./interp.ts";
import { t as tr } from "./i18n.ts";
import { EnumV, Flt, Obj, Opt, Tup, Unk, VMap, numOf, show, str, type Value } from "./values.ts";
import { noPad, slot, type HAlign, type Kind, type Pad, type Prop, type RGB, type Slot, type TextStyle, type VAlign, type View } from "./view.ts";

const SLOTS = new Set(["canvas_slot", "overlay_slot", "stack_box_slot", "button_slot"]);
const isSlot = (v: Obj): boolean => SLOTS.has(v.def.name);

export class TreeMaker {
  private seen = new Set<Obj>();
  constructor(readonly it: Interp) {}

  private num(o: Obj, k: string, d = 0): number { return numOf(this.it.get(o, k)) ?? d; }
  private enumOf(o: Obj, k: string, d: string): string { const v = this.it.get(o, k); return v instanceof EnumV ? v.name : d; }
  private struct(v: Value): Obj | null { const s = this.it.solid(v); return s instanceof Obj ? s : null; }
  private pad(o: Obj, k: string): Pad { const p = this.struct(this.it.get(o, k)); return p ? { l: this.num(p, "Left"), t: this.num(p, "Top"), r: this.num(p, "Right"), b: this.num(p, "Bottom") } : noPad(); }
  private vec(v: Value, d: [number, number]): [number, number] { const p = this.struct(v); return p ? [this.num(p, "X"), this.num(p, "Y")] : d; }
  private rgb(o: Obj, k: string, d: RGB = [1, 1, 1]): RGB { const c = this.struct(this.it.get(o, k)); return c ? acesToLinear([this.num(c, "R"), this.num(c, "G"), this.num(c, "B")]) : d; }

  slot(s: Obj): Slot {
    const a = this.struct(this.it.get(s, "Anchors"));
    const dist = this.it.get(s, "Distribution");
    return slot({
      h: this.enumOf(s, "HorizontalAlignment", "Fill") as HAlign, v: this.enumOf(s, "VerticalAlignment", "Fill") as VAlign,
      pad: this.pad(s, "Padding"), fill: dist instanceof Opt ? numOf(dist.v) ?? 1 : null,
      amin: a ? this.vec(this.it.get(a, "Minimum"), [0, 0]) : [0, 0], amax: a ? this.vec(this.it.get(a, "Maximum"), [0, 0]) : [0, 0],
      off: this.pad(s, "Offsets"), auto: this.it.get(s, "SizeToContent") === true, align: this.vec(this.it.get(s, "Alignment"), [0, 0]), z: this.num(s, "ZOrder"),
    });
  }

  view(v: Value): View {
    if (v instanceof Unk && v.made !== undefined) v = v.made;
    const base = (kind: Kind, cls: string, label: string): View => ({ id: 0, kind, cls, label, vis: "Visible", enabled: true, opacity: 1, loc: null, stack: [], props: [], kids: [] });
    if (!(v instanceof Obj)) return { ...base("unknown", "widget", v instanceof Unk ? v.name : "?"), note: tr("n.lost") };
    const o = v;
    if (this.seen.has(o)) return { ...base("unknown", o.def.name, o.def.name), id: o.id, note: tr("n.self") };
    this.seen.add(o);
    const name = this.it.chain(o.def).find((d) => d.file.path === "prelude")?.name ?? "";
    const out: View = { ...base("unknown", o.def.name, o.varName ?? o.def.name), id: o.id, loc: o.loc, stack: o.stack, props: this.props(o) };
    if (name) {
      out.vis = this.enumOf(o, "Visibility", "Visible") as View["vis"];
      out.enabled = this.it.get(o, "Enabled") !== false;
    }
    switch (name) {
      case "canvas": case "overlay": case "stack_box": {
        out.kind = name === "stack_box" ? "stack" : name;
        if (name === "stack_box") out.vertical = this.enumOf(o, "Orientation", "Vertical") === "Vertical";
        const slots = this.it.get(o, "Slots");
        for (const s of Array.isArray(slots) ? slots : []) if (s instanceof Obj) out.kids.push({ slot: this.slot(s), view: this.view(this.it.get(s, "Widget")) });
        break;
      }
      case "button": {
        out.kind = "button";
        const s = this.struct(this.it.get(o, "Slot"));
        if (s) out.kids.push({ slot: this.slot(s), view: this.view(this.it.get(s, "Widget")) });
        break;
      }
      case "button_loud": case "button_regular": case "button_quiet": case "text_button_base":
        out.kind = "textbutton";
        out.loudness = name === "button_loud" ? "loud" : name === "button_quiet" ? "quiet" : "regular";
        out.text = this.text(o, str(this.it.get(o, "DefaultText")));
        out.label = out.text.text;
        break;
      case "color_block":
        out.kind = "color";
        out.color = this.rgb(o, "DefaultColor");
        out.alpha = this.num(o, "DefaultOpacity", 1);
        [out.w, out.h] = this.vec(this.it.get(o, "DefaultDesiredSize"), [32, 32]);
        break;
      case "texture_block": case "material_block": case "image_block_base": {
        out.kind = "image";
        out.tint = this.rgb(o, "DefaultTint");
        const i = this.it.get(o, "DefaultImage");
        out.image = i instanceof Unk ? i.name : i instanceof Obj ? i.def.name : "";
        out.label = out.image || o.def.name;
        if (name === "material_block") { out.material = true; out.note = tr("n.material"); }
        const rep = (k: string) => this.enumOf(o, k, "Stretch") === "Repeat";
        if (rep("DefaultHorizontalTiling") || rep("DefaultVerticalTiling")) out.tile = [rep("DefaultHorizontalTiling"), rep("DefaultVerticalTiling")];
        [out.w, out.h] = this.vec(this.it.get(o, "DefaultDesiredSize"), [32, 32]);
        break;
      }
      case "text_block": case "text_base": {
        out.kind = "text";
        out.text = this.text(o, str(this.it.get(o, "DefaultText")));
        out.label = out.text.text || o.varName || "";
        break;
      }
      case "slider_regular": {
        out.kind = "slider";
        const a = this.num(o, "DefaultMinValue"), b = this.num(o, "DefaultMaxValue", 1);
        out.value = b > a ? Math.min(Math.max((this.num(o, "DefaultValue") - a) / (b - a), 0), 1) : 0;
        out.amount = a + out.value * (b - a);
        break;
      }
      default:
        if (o.def.file.path === "(Widget Blueprint)" || this.it.isWidgetDef(o.def)) { out.kind = "wbp"; out.label = out.asset = o.def.name; }
        else { out.label = o.def.name; out.note = tr("n.undef"); }
    }
    this.seen.delete(o);
    return out;
  }
  private text(o: Obj, text: string): TextStyle {
    const j = this.enumOf(o, "DefaultJustification", "Left").replace("Invariant", "") as TextStyle["justify"];
    const sh = this.it.get(o, "DefaultShadowOffset");
    const off = sh instanceof Opt ? this.vec(sh.v, [0, 0]) : null;
    return {
      text, color: this.rgb(o, "DefaultTextColor"), size: this.num(o, "DefaultTextSize"), opacity: this.num(o, "DefaultTextOpacity", 1), justify: j,
      before: this.it.shownTexts.get(o)?.texts.slice(),
      wrap: this.it.get(o, "AutoWrap") === true, wrapWidth: this.num(o, "WrapWidth"), perChar: this.enumOf(o, "WrappingPolicy", "") === "PerCharacter",
      ellipsis: this.enumOf(o, "DefaultOverflowPolicy", "Clip") === "Ellipsis",
      shadow: off ? { x: off[0], y: off[1], color: this.rgb(o, "DefaultShadowColor", [0, 0, 0]), opacity: this.num(o, "DefaultShadowOpacity", 1) } : null,
      outline: 0, outlineColor: [0, 0, 0],
    };
  }
  private props(o: Obj): Prop[] {
    const out: Prop[] = [];
    for (const [k, f] of o.f) {
      if (k === "Slots" || k === "Slot") continue;
      out.push({ name: k, value: show(this.it.get(o, k)), src: f.src ?? null, set: !!f.src });
    }
    return out.sort((a, b) => Number(b.set) - Number(a.set));
  }

  /** ウィジェットの直接の子 */
  children(o: Obj): Obj[] {
    const s = this.it.get(o, "Slots") ?? this.it.get(o, "Slot");
    return (Array.isArray(s) ? s : [s]).flatMap((x) => { const w = x instanceof Obj ? this.it.get(x, "Widget") : null; return w instanceof Obj ? [w] : []; });
  }
  /** 値の中にあるウィジェットのうち、ほかのものに入っていない「根」を集める */
  roots(values: Value[]): Obj[] {
    const found: Obj[] = [], seen = new Set<Value>();
    const walk = (v: Value, depth: number) => {
      if (v instanceof Unk) { if (v.made === undefined) return; v = v.made; }
      if (v === null || typeof v !== "object" || seen.has(v) || depth > 4) return;
      seen.add(v);
      if (v instanceof Flt) return;
      if (v instanceof Opt) return walk(v.v, depth);
      if (v instanceof Tup) return v.items.forEach((x) => walk(x, depth + 1));
      if (Array.isArray(v)) return v.slice(0, 40).forEach((x) => walk(x, depth + 1));
      if (v instanceof VMap) return v.entries.slice(0, 20).forEach(([, x]) => walk(x, depth + 1));
      if (!(v instanceof Obj)) return;
      if (this.it.isWidget(v)) { found.push(v); return; }
      const o: Obj = v;
      if (isSlot(o)) return walk(this.it.get(o, "Widget"), depth);
      for (const [k, f] of o.f) if (f.v !== undefined || (f.type && this.mayHoldWidget(f.type, o))) walk(this.it.get(o, k), depth + 1);
    };
    values.forEach((v) => walk(v, 0));
    const inner = new Set<Obj>();
    const mark = (o: Obj) => { for (const c of this.children(o)) if (!inner.has(c)) { inner.add(c); mark(c); } };
    found.forEach(mark);
    return [...new Set(found)].filter((o) => !inner.has(o));
  }
  private mayHoldWidget(t: { type: string; text?: string; children: unknown[] }, owner: Obj): boolean {
    if (t.type === "Identifier") { const d = this.it.resolve(t.text!, owner.def.file, owner.def.mod); return !!d && (this.it.isWidgetDef(d) || SLOTS.has(d.name)); }
    return (t.children as typeof t[]).some((c) => this.mayHoldWidget(c, owner));
  }
  /** root の下で target を探し、あれば true */
  contains(root: Obj, target: Obj, seen = new Set<Obj>()): boolean {
    if (root === target) return true;
    if (seen.has(root)) return false;
    seen.add(root);
    return this.children(root).some((c) => this.contains(c, target, seen));
  }
}
