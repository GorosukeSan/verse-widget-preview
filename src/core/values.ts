// 仮実行で流れる値の種類と、文字にする関数。
import type { Def, Node, VFile } from "./index.ts";

export interface Loc { file: string; line: number; col: number }
export class Flt { constructor(readonly v: number) {} }
export class Opt { constructor(readonly v: Value) {} }
export class Tup { constructor(readonly items: Value[]) {} }
export class VMap { constructor(readonly entries: [Value, Value][]) {} }
export class EnumV { constructor(readonly def: Def, readonly name: string) {} }
export class ModV { constructor(readonly path: string[]) {} }
export class TypeV { constructor(readonly node: Node, readonly file: VFile | null) {} }
export class Cls { constructor(readonly def: Def) {} }
export class Fn { constructor(readonly defs: Def[], readonly self: Value | null, readonly native?: (a: Args, n: Node, e: Env) => Value) {} }
/** 分からない値。type が分かっていれば、触ったときに見本を作る */
export interface Origin { key: string; name: string; loc: Loc }
export class Unk {
  made?: Value;
  /** どこで生まれたか（画面で書き換えるときの目印） */
  origin?: Origin;
  /** この名前を持っていた実体（Button.OnClick() の Button） */
  owner?: Obj;
  /** プレイヤーなら、何人目か（1 から） */
  person?: number;
  constructor(readonly name: string, public type: Node | null = null, public file: VFile | null = null, public mod: string[] = []) {}
}
/** 並行する仕事。取り消すと、中で始めた仕事も止まる */
export class Job {
  dead = false;
  private readonly kids = new Set<Job>();
  /** 取り消されたときに動かすもの（defer） */
  undo: (() => void)[] = [];
  constructor(private readonly up: Job | null = null) { up?.kids.add(this); }
  /** 終わった。この中で動いたままの仕事（branch など）は、ここで取り消す */
  end() { this.up?.kids.delete(this); [...this.kids].forEach((k) => k.cancel()); }
  cancel() {
    if (this.dead) return;
    this.dead = true;
    this.end();
    this.undo.splice(0).forEach((f) => f());
  }
}
/** イベント。待っている仕事と、登録された関数を持つ */
export class Evt {
  waiters: { go: (v: Value) => void; job: Job }[] = [];
  subs: { f: Value; n: Node; e: Env }[] = [];
  last: Value | undefined;
  /** はじめて待たれた・登録された所で決まる目印 */
  key = "";
  loc: Loc | null = null;
  /** ボタンなど、このイベントを出す部品 */
  owner: Obj | null = null;
  constructor(public name: string, readonly type: Node | null, readonly file: VFile | null, readonly mod: string[], readonly sticky = false) {}
  get heard() { return this.subs.length > 0 || this.waiters.some((w) => !w.job.dead); }
}
export interface Field { v?: Value; init?: () => Value; src?: Loc; name: string; type: Node | null }
let objSeq = 0;
export class Obj {
  readonly id = ++objSeq;
  /** 動かし直しても変わらない目印（作った場所と、そこで何個めか） */
  key = "";
  f = new Map<string, Field>();
  loc: Loc | null = null;
  /** 最初に入れた変数の名前（部品の見分けに使う） */
  varName?: string;
  /** 中身が分からず、見本として作ったもの */
  sample?: boolean;
  /** 見本を作るのに使った関数と引数 */
  madeBy?: { def: Def; args: Value[] };
  /** この実体を作るまでの呼び出し元（内側から） */
  stack: Loc[] = [];
  constructor(readonly def: Def) {}
  get isStruct() { return this.def.kind === "struct"; }
}
export type Value = number | Flt | boolean | string | null | Value[] | Opt | Tup | VMap | EnumV | ModV | TypeV | Cls | Fn | Unk | Obj | Evt;
export interface Args { pos: Value[]; named: Map<string, Value> }
export interface Cell { v: Value }
export interface Env { vars: Map<string, Cell>; up: Env | null; fr: Frame }
export interface Frame { def: Def | null; self: Value | null; file: VFile | null; mod: string[]; cls: Def | null; call: Loc | null; up: Frame | null }

export const numOf = (v: Value | undefined): number | null => (v instanceof Flt ? v.v : typeof v === "number" ? v : null);

/** <localizes> の引数にした数値の書き方。3 桁ごとのカンマと、小数 3 桁まで（文字列への埋め込みとは違う） */
const LOCAL = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3, roundingMode: "halfEven" } as Intl.NumberFormatOptions);
export function local(v: Value): string {
  const x = numOf(v);
  return x === null || !isFinite(x) ? str(v) : LOCAL.format(x).replace(/^-0$/, "0");
}
export function str(v: Value): string {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (v instanceof Flt) return isFinite(v.v) ? v.v.toFixed(6) : v.v > 0 ? "Inf" : v.v < 0 ? "-Inf" : "NaN";
  if (v instanceof Unk) return `‹${v.name.split(".").pop()}›`;
  if (typeof v === "boolean") return String(v);
  if (v instanceof EnumV) return v.name;
  if (v instanceof Tup) return `(${v.items.map(str).join(", ")})`;
  if (Array.isArray(v)) return v.every((x) => typeof x === "string") ? v.join("") : `(${v.map(str).join(", ")})`;
  return "‹…›";
}

/** 値を Verse の書き方で（見本の値の欄と、プロパティの表示に使う） */
export function show(v: Value, depth = 0): string {
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number") return String(v);
  if (v instanceof Flt) { const s = String(Math.round(v.v * 10000) / 10000); return /[.e]/.test(s) ? s : s + ".0"; }
  if (typeof v === "boolean") return String(v);
  if (v instanceof Opt) return `option{${show(v.v, depth)}}`;
  if (v instanceof EnumV) return `${v.def.name}.${v.name}`;
  if (v instanceof Tup) return `(${v.items.map((x) => show(x, depth)).join(", ")})`;
  if (Array.isArray(v)) return depth > 1 ? `array(${v.length})` : `array{${v.slice(0, 6).map((x) => show(x, depth + 1)).join(", ")}${v.length > 6 ? ", …" : ""}}`;
  if (v instanceof Obj) {
    if (!v.isStruct || depth > 1) return v.def.name;
    return `${v.def.name}{${[...v.f].filter(([, f]) => f.v !== undefined).map(([k, f]) => `${k} := ${show(f.v!, depth + 1)}`).join(", ")}}`;
  }
  if (v instanceof Unk) return v.name;
  if (v instanceof Cls) return v.def.name;
  return "…";
}

export function charOf(t: string): string {
  const m = /^'(.*)'$/s.exec(t);
  if (m) { const s = m[1]; return s[0] === "\\" ? ({ n: "\n", t: "\t", r: "\r" } as Record<string, string>)[s[1]] ?? s.slice(1) : s; }
  const h = /^0[uo]([0-9a-fA-F]+)$/.exec(t);
  return h ? String.fromCodePoint(parseInt(h[1], 16)) : t;
}

// 見本の数。名前から、それらしい大きさを選ぶ
export function sampleInt(n: string): number {
  if (/zorder|index|layer|offset|page(?!s)/i.test(n)) return 0;
  return /max|total/i.test(n) ? 10 : 3;
}
export function sampleFloat(n: string): number {
  if (/ratio|^center[xy]$|^align/i.test(n)) return 0.5;
  if (/opacity|alpha|amount|scale|fill$|percent|progress/i.test(n)) return 1;
  if (/width/i.test(n)) return 320;
  if (/height/i.test(n)) return 120;
  if (/image.*size|icon.*size|^size$|side/i.test(n)) return 96;
  if (/text.*size|font/i.test(n)) return 24;
  if (/gap|padding|space|margin|border/i.test(n)) return 8;
  if (/seconds|time/i.test(n)) return 30;
  return 1;
}
/** 文字と背景が同じ色になって読めなくならないように、名前から選ぶ（線形 sRGB） */
export function sampleColor(n: string): [number, number, number] {
  if (/text|font|label|title|foreground|^fore/i.test(n)) return [1, 1, 1];
  if (/back|^bg|bg$|panel|cover|dark|base/i.test(n)) return [0.02, 0.035, 0.08];
  if (/accent|border|highlight|mark|outline/i.test(n)) return [1, 0.5, 0.05];
  return [0.1, 0.32, 0.8];
}
