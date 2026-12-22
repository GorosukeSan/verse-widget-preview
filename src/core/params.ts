// 画面で編集できるパラメータの形。値と型から組み立て（core）、編集した結果を Verse の式に戻す（webview）。
import { acesToLinear, toSrgb } from "./colors.ts";
import type { Def, Node, VFile } from "./index.ts";
import type { Interp } from "./interp.ts";
import { bareType, shapeOf } from "./types.ts";
import { Cls, EnumV, Flt, Obj, Opt, Tup, Unk, VMap, numOf, type Value } from "./values.ts";

export type Param =
  | { kind: "int" | "float"; value: number }
  | { kind: "logic"; value: boolean }
  | { kind: "string"; value: string }
  | { kind: "enum"; type: string; value: string; options: string[] }
  | { kind: "color"; value: string; was: string; expr: string }
  | { kind: "option"; item: Param | null; elem: Param }
  | { kind: "array"; type: string; items: Param[]; elem: Param }
  | { kind: "map"; items: [Param, Param][]; elem: [Param, Param] }
  | { kind: "tuple"; items: Param[] }
  /** call: 部品を持つクラスは、それを作る関数の引数として編集する */
  | { kind: "object"; type: string; call: boolean; fields: { name: string; value: Param }[] }
  /** 中身を分けられないもの。text が空なら、おまかせ */
  | { kind: "raw"; type: string; text: string };

const quote = (s: string): string => `"${s.replace(/[\\"{}<>&#~]/g, "\\$&").replace(/\r\n?|\n|[\u2028\u2029]/g, "\\n").replace(/\t/g, "\\t").replace(/[\u0000-\u001f]/g, "")}"`;
/** 指数（1e-7 など）を使わずに書く */
const plain = (x: number): string => (/e/.test(String(x)) ? (Math.abs(x) >= 1 ? BigInt(Math.round(x)).toString() : x.toFixed(20).replace(/0+$/, "").replace(/\.$/, "")) : String(x));
const float = (x: number): string => { const s = Number.isFinite(x) ? plain(x) : "0"; return s.includes(".") ? s : s + ".0"; };

/** Verse の式にする。書けない所（おまかせ）は null */
export function toVerse(p: Param): string | null {
  switch (p.kind) {
    case "int": return plain(Math.round(Math.min(Math.max(p.value, -Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER)));
    case "float": return float(p.value);
    case "logic": return String(p.value);
    case "string": return quote(p.value);
    case "enum": return `${p.type}.${p.value}`;
    case "color": return p.value === p.was ? p.expr : `MakeColorFromHex("${p.value.replace("#", "")}")`;
    case "option": return p.item ? `option{${toVerse(p.item) ?? "Any()"}}` : "false";
    case "array": return `array{${p.items.map((x) => toVerse(x) ?? (p.type ? `SampleOf(${p.type})` : "Any()")).join(", ")}}`;
    case "map": return `map{${p.items.map(([k, v]) => `${toVerse(k) ?? "Any()"} => ${toVerse(v) ?? "Any()"}`).join(", ")}}`;
    case "tuple": return `(${p.items.map((x) => toVerse(x) ?? "Any()").join(", ")})`;
    case "object":
      if (p.call) return `${p.type}(${p.fields.map((f) => toVerse(f.value) ?? "Any()").join(", ")})`;
      return `${p.type}{${p.fields.flatMap((f) => { const v = toVerse(f.value); return v === null ? [] : [`${f.name} := ${v}`]; }).join(", ")}}`;
    case "raw": return p.text.trim() || null;
  }
}

type At = { file: VFile | null; mod: string[] };
const MAX_DEPTH = 6, MAX_NODES = 600;
// 編集しても画面に関係しない、しくみ側の型
const SKIP = /^(event|listenable|awaitable|subscribable|signalable|cancelable|agent|player|entity|component|task|weak_map|session|fort_playspace|generator|mutex|semaphore)$/;

export class ParamMaker {
  private count = 0;
  private path = new Set<unknown>();
  constructor(private readonly it: Interp) {}

  /** type に合う形を、値 v から組み立てる。型が分からなければ値の形に合わせる */
  make(v: Value | undefined, type: Node | null, at: At, name: string, depth = 0): Param {
    if (v instanceof Unk && v.made !== undefined) v = v.made;
    const t = bareType(type), shape = shapeOf(t), text = t ? this.it.textOf(t, at.file) : "", raw: Param = { kind: "raw", type: text, text: "" };
    if (++this.count > MAX_NODES || depth > MAX_DEPTH) return raw;
    const again = (x: Value | undefined, ty: Node | null, n = name) => this.make(x, ty, at, n, depth + 1);
    const blank = (ty: Node | null, n = name) => this.make(this.it.sample(ty, n, at.file, at.mod), ty, at, n, depth + 1);

    switch (shape.kind) {
      case "option": return { kind: "option", item: v instanceof Opt ? again(v.v, shape.elem) : null, elem: blank(shape.elem) };
      case "map": {
        const { key, elem } = shape;
        return { kind: "map", items: v instanceof VMap ? v.entries.slice(0, 50).map(([k, x]): [Param, Param] => [again(k, key), again(x, elem)]) : [], elem: [blank(key, "Key"), blank(elem)] };
      }
      case "array": if (shape.elem?.type === "Identifier" && shape.elem.text === "char") return { kind: "string", value: typeof v === "string" ? v : "" }; // falls through
      case "generator": return this.list(Array.isArray(v) ? v : [], shape.elem, at, name, depth);
      case "tuple": return { kind: "tuple", items: shape.items.map((x, i) => again(v instanceof Tup ? v.items[i] : this.it.sample(x, name, at.file, at.mod), x)) };
    }
    if (t?.type === "Identifier") {
      switch (t.text) {
        case "int": return { kind: "int", value: numOf(v) ?? 0 };
        case "float": return { kind: "float", value: numOf(v) ?? 0 };
        case "logic": return { kind: "logic", value: v === true };
        case "string": case "message": return { kind: "string", value: typeof v === "string" ? v : "" };
      }
      if (SKIP.test(t.text!)) return raw;
      const d = this.it.resolve(t.text!, at.file, at.mod);
      if (d?.kind === "alias" && !(v instanceof Obj)) {
        const same = bareType(d.body?.children[0]), s = shapeOf(same), ty = s.kind === "refined" ? s.base : same;
        return ty ? this.make(v, ty, { file: d.file, mod: d.mod }, name, depth + 1) : raw;
      }
      // 1 個の型しか分からないが、並びとして使われたもの
      if (d && d.kind !== "alias" && Array.isArray(v)) return this.list(v, t, at, name, depth);
      if (d && (d.kind === "class" || d.kind === "struct" || d.kind === "interface") && !(v instanceof Obj)) {
        if (this.it.isWidgetDef(d)) return raw;
        v = this.it.sampleObj(d);
      }
    } else if (t) return raw;
    return this.byValue(v, raw, name, at, depth);
  }
  private list(items: Value[], el: Node | null, at: At, name: string, depth: number): Param {
    const type = el?.type === "Identifier" ? el.text! : "";
    return { kind: "array", type, items: items.slice(0, 100).map((x) => this.make(x, el, at, name, depth + 1)), elem: this.make(this.it.sample(el, name, at.file, at.mod), el, at, name, depth + 1) };
  }
  private byValue(v: Value | undefined, raw: Param, name: string, at: At, depth: number): Param {
    if (typeof v === "number") return { kind: "int", value: v };
    if (v instanceof Flt) return { kind: "float", value: v.v };
    if (typeof v === "boolean") return { kind: "logic", value: v };
    if (typeof v === "string") return { kind: "string", value: v };
    if (v instanceof EnumV) return { kind: "enum", type: v.def.name, value: v.name, options: v.def.enumValues };
    if (Array.isArray(v)) return this.list(v, v[0] instanceof Obj ? v[0].def.nameNode : null, v[0] instanceof Obj ? v[0].def : at, name, depth);
    if (v instanceof Opt) { const x = this.make(v.v, null, at, name, depth + 1); return { kind: "option", item: x, elem: x }; }
    if (v instanceof Tup) return { kind: "tuple", items: v.items.map((x) => this.make(x, null, at, name, depth + 1)) };
    if (v instanceof Cls) return { kind: "raw", type: "", text: v.def.name };
    if (v instanceof Obj) return this.object(v, raw, depth);
    return raw;
  }
  private object(o: Obj, raw: Param, depth: number): Param {
    const d = o.def;
    if (d.name === "color") {
      const aces = ["R", "G", "B"].map((k) => numOf(this.it.get(o, k)) ?? 0) as [number, number, number];
      const value = "#" + acesToLinear(aces).map((x) => Math.round(Math.min(Math.max(toSrgb(x), 0), 1) * 255).toString(16).padStart(2, "0")).join("");
      return { kind: "color", value, was: value, expr: `color{R := ${float(aces[0])}, G := ${float(aces[1])}, B := ${float(aces[2])}}` };
    }
    const widget: boolean = this.it.isWidget(o);
    if (widget || this.path.has(o) || d.file.path.startsWith("(")) return raw;
    this.path.add(o);
    try {
      if (o.madeBy) {
        const f = o.madeBy.def;
        return { kind: "object", type: f.name, call: true, fields: f.params.filter((p) => !p.named).map((p, i) => ({ name: p.name, value: this.make(o.madeBy!.args[i], p.type, f, p.name, depth + 1) })) };
      }
      const fields: { name: string; value: Param }[] = [], seen = new Set<string>();
      for (const c of this.it.chain(d)) for (const m of c.members) {
        if (m.kind !== "var" || seen.has(m.name)) continue;
        seen.add(m.name);
        const own = o.f.get(m.name);
        // 型が書かれていない・しくみ側の値は出さない
        if (!own || (this.hidden(m) && !own.src)) continue;
        const p = this.make(this.it.get(o, m.name), m.type ?? own.type, m, m.name, depth + 1);
        if (p.kind !== "raw" || p.text || (m.type && this.isWidgetType(m))) fields.push({ name: m.name, value: p });
      }
      return { kind: "object", type: d.name, call: false, fields };
    } finally { this.path.delete(o); }
  }
  private hidden(m: Def): boolean { const t = bareType(m.type); return t?.type === "Identifier" ? SKIP.test(t.text!) : t?.type === "PrePostCall" && SKIP.test(t.children[0].text ?? ""); }
  private isWidgetType(m: Def): boolean { const s = shapeOf(m.type), d = s.kind === "name" ? this.it.resolve(s.name, m.file, m.mod) : null; return !!d && this.it.isWidgetDef(d); }
}
