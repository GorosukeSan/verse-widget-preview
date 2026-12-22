// Verse のコードを「画面を組み立てる」ところまで仮に実行する。
// ゲームの世界にしか無い値（プレイヤー・エンティティなど）は Unk（不明な値）として流し、
// 分岐などで決めなければならない所は「仮定」として記録する（あとで切り替えられる）。
import { sampleColor } from "./values.ts";
import { Index, defAt, type Def, type Node, type Param, type VFile } from "./index.ts";
import { t as tr } from "./i18n.ts";
import { NAMED, linearToAces } from "./colors.ts";
import { bareType, elemType, shapeOf, typeName } from "./types.ts";
import { FAIL, NATIVES, Suspended } from "./natives.ts";
import {
  Cls, EnumV, Evt, Flt, Fn, Job, ModV, Obj, Opt, Tup, TypeV, Unk, VMap, charOf, numOf, sampleFloat, sampleInt, local, str,
  type Args, type Cell, type Env, type Field, type Frame, type Loc, type Value,
} from "./values.ts";

const BREAK = { brk: true };
export class Ret { constructor(readonly v: Value) {} }
export class Limit extends Error {}

export interface Assumption { key: string; loc: Loc; kind: "if" | "count"; text: string; value: boolean | number }
/** 書き換えられる値。param: 引数、field: メンバー、game: ゲーム中に決まる値 */
export type Group = "param" | "field" | "game";
export interface Input { key: string; name: string; group: Group; given: boolean; value: Value; type: Node | null; file: VFile | null; mod: string[]; loc: Loc | null }
export interface Options {
  choices?: Record<string, boolean | number>;
  samples?: Record<string, string>;
  /** Sleep で進めてよい秒数 */
  time?: number;
  /** 呼ばれたら（クラスなら作られたら）記録する定義 */
  watchDef?: Def | null;
  /** 値を記録するノード */
  watch?: Set<Node>;
  maxSteps?: number; until?: number;
  /** いるプレイヤーの数 */
  players?: number;
}
export interface Captured { value: Value; locals: Map<string, Cell>; self: Value | null; call: Loc | null }

// これらの名前は、プロジェクトに同名のものがあっても UI の API として扱う
export const WIDGETS = new Set(
  ("widget button canvas overlay stack_box color_block texture_block material_block text_base text_block text_button_base button_loud button_regular " +
    "button_quiet slider_regular canvas_slot overlay_slot stack_box_slot button_slot player_ui_slot anchors margin orientation horizontal_alignment " +
    "vertical_alignment text_justification text_overflow_policy text_wrapping_policy image_tiling widget_visibility ui_input_mode MakeCanvasSlot").split(" "),
);

/** 待ちのあと、続きから動かせる書き方。これ以外の中で待ちに入ったら、そこで終わりとする */
const RESUMABLE = new Set(["Clause", "Identifier", "PrePostCall", "Macro", "FlowIf", "Definition", "Assignment", "Control", "BinaryOpLogicalAnd"]);
const CONSTS = new Map([["PiFloat", Math.PI], ["Inf", Infinity], ["NaN", NaN]]);
const PLAYER: Node = { type: "Identifier", text: "player", children: [] } as unknown as Node;

const isExternal = (d: Def): boolean => { const only = d.body?.children.length === 1 ? d.body.children[0] : null; return only?.type === "Macro" && only.children[0].text === "external"; };

export class Interp {
  steps = 0;
  depth = 0;
  clock = 0;
  waited = false;
  assumptions = new Map<string, Assumption>();
  inputs = new Map<string, Input>();
  private born = new Map<string, number>();
  warnings = new Set<string>();
  /** 定義が見つからなかった名前 */
  missing = new Set<string>();
  /** 見ている部品を含んでいるかもしれない値（関数の返り値など） */
  outer: Value[] = [];
  /** 時間を待っている仕事 */
  timers: { at: number; go: (v: Value) => void; job: Job }[] = [];
  /** 待たれたことのあるイベント */
  events: Evt[] = [];
  /** 作った実体（部品と、部品を持ちうるクラス） */
  made: Obj[] = [];
  /** 画面を作る入口になった実体 */
  actors: Obj[] = [];
  private job = new Job();
  /** プレイヤーの画面に出ているもの。who: 何人目の画面か */
  screens: { widget: Obj; z: number; who: number; at?: number }[] = [];
  /** 文字の部品ごとに、画面に 1 フレーム以上出ていた前の文字（Slate は前のフレームの幅で折り返すので、配置の計算に使う） */
  shownTexts = new WeakMap<Obj, { texts: string[]; since: number }>();
  readonly people: Unk[] = [];
  private someone(i = 1): Unk { return this.people[i - 1] ?? this.people[0]; }
  /** エンジンの関数のうち、いる人が返るもの。name: つながった名前、v: その前の値 */
  private peopleOf(name: string, a: Args): Value | undefined {
    const last = name.split(".").pop()!, first = /^Player(\d+)\./.exec(name);
    if (/^(GetPlayers|GetParticipants|GetAgents|GetSpectators)$/.test(last)) return last === "GetSpectators" ? [] : [...this.people];
    if (first && last === "IsActive") return false;
    if (last === "GetAgent" || last === "GetInstigatorAgent") return this.someone(first ? Number(first[1]) : 1);
    if (/^(player|agent)$/.test(name) && a.pos.length === 1) return a.pos[0] instanceof Unk && a.pos[0].person ? a.pos[0] : this.someone();
    return undefined;
  }
  captured: Captured[] = [];
  watched = new Map<Node, Value>();
  private undo: (() => void)[] = [];
  private modVars = new Map<Def, Cell>();

  constructor(readonly index: Index, readonly prelude: Index, readonly opt: Options = {}) {
    for (let i = 1; i <= Math.max(opt.players ?? 1, 1); i++) { const p = new Unk(`Player${i}`, PLAYER); p.person = i; this.people.push(p); }
  }

  // ---- 位置と仮定 ----
  private spots = new Map<Node, string>();
  /** 場所の目印。上の行が増減しても変わらないように、定義の先頭から数える */
  private spot(n: Node, fr: { file: VFile | null }): string {
    let s = this.spots.get(n);
    if (s === undefined) {
      const l = this.loc(n, fr), defs = fr.file ? defAt(fr.file, l.line, l.col) : [], d = defs[defs.length - 1];
      this.spots.set(n, (s = `${l.file}#${defs.map((x) => x.name).join(".")}+${l.line - (d?.nameNode.span?.line ?? 0)}:${l.col}`));
    }
    return s;
  }
  loc(n: Node, fr: { file: VFile | null }): Loc { return { file: fr.file?.path ?? "", line: n.span?.line ?? 1, col: n.span?.col ?? 1 }; }
  textOf(n: Node | null, f: VFile | null): string {
    if (!f || !n?.span) return "";
    const s = n.span, ls = f.source.split(/\r\n|\n|\r/).slice(s.line - 1, s.endLine);
    if (!ls.length) return "";
    return ls.length === 1 ? [...ls[0]].slice(s.col - 1, s.endCol - 1).join("") : [...ls[0]].slice(s.col - 1).join("") + " …";
  }
  private assume(n: Node, e: Env, kind: "if" | "count", def: boolean | number): boolean | number {
    const loc = this.loc(n, e.fr);
    const key = `${this.spot(n, e.fr)}:${kind}`;
    const c = this.opt.choices?.[key];
    const value = typeof c === typeof def ? c! : def;
    if (!this.assumptions.has(key)) this.assumptions.set(key, { key, loc, kind, text: this.textOf(n, e.fr.file), value });
    return value;
  }
  decide(n: Node, e: Env, def = true): boolean { return this.assume(n, e, "if", def) as boolean; }
  count(n: Node, e: Env): number { return this.assume(n, e, "count", this.guessed ? 1 : 3) as number; }
  /** 数の分からない繰り返しの中にいる深さ（中の繰り返しは 1 個とみなし、3×3 に増えないようにする） */
  private guessed = 0;

  // ---- 見本の値 ----
  /** 画面で書き換えられる値として記録する。given: 外から渡さないと決まらない値 */
  input(key: string, name: string, group: Group, given: boolean, value: Value, type: Node | null, file: VFile | null, mod: string[], loc: Loc | null) {
    if (!this.inputs.has(key)) this.inputs.set(key, { key, name, group, given, value, type, file, mod, loc });
  }
  /** 式 n の所で生まれた、ゲーム中に決まる値に目印を付ける。画面で書き換えてあれば、その値にする */
  private arise(v: Value, n: Node, fr: { file: VFile | null; mod: string[] }, type: Node | null = null, at: { file: VFile | null; mod: string[] } = fr): Value {
    const loc = this.loc(n, fr), base = this.spot(n, fr), i = (this.born.get(base) ?? 0) + 1;
    if (v instanceof Unk && (v.origin || v.person)) return v;
    this.born.set(base, i);
    const key = `${base}#${i}`, name = this.textOf(n, fr.file) + (i > 1 ? `  #${i}` : ""), over = this.opt.samples?.[key]?.trim();
    const x = over ? this.evalText(over, at.file, at.mod) : undefined;
    const t = type ?? (v instanceof Unk ? v.type : null), w = v instanceof Unk && v.type ? v : at;
    if (x !== undefined) { this.input(key, name, "game", true, x, t, w.file, w.mod, loc); return x; }
    if (v instanceof Unk) v.origin = { key, name, loc }; else if (type) this.input(key, name, "game", true, v, t, w.file, w.mod, loc);
    return v;
  }
  /** 不明な値が、画面に関わる所で使われた */
  seen(v: Value): Value {
    if (v instanceof Unk && v.origin) this.input(v.origin.key, v.origin.name, "game", true, v, v.type, v.file, v.mod, v.origin.loc);
    return v;
  }
  /** 不明な値を並びとして使う（中身は見本で埋める） */
  private listOf(u: Unk, n: Node, e: Env, name: string): Value[] {
    if (Array.isArray(u.made)) return u.made;
    if (/^(player|agent)$/.test(bareType(elemType(u.type))?.text ?? "")) return (u.made = [...this.people]);
    const x = this.arise(u, n, e.fr);
    if (Array.isArray(x)) { u.made = x; return x; }
    u.made = Array.from({ length: this.guessed ? 1 : 3 }, (_, i) => this.sample(elemType(u.type) ?? u.type, `${name}${i + 1}`, u.file, u.mod));
    this.seen(u);
    return u.made;
  }
  /** 型と名前から見本の値を作る。key を渡すと、画面で書き換えられる値として記録する */
  sample(type: Node | null, name: string, file: VFile | null, mod: string[], key?: string, loc: Loc | null = null): Value {
    if (key) {
      const over = this.opt.samples?.[key]?.trim();
      const v = over ? this.evalText(over, file, mod) : undefined;
      const made = v ?? this.sample(type, name, file, mod);
      if (made instanceof Unk && loc && !made.person) made.origin = { key, name, loc };
      this.input(key, name, key.includes("(") ? "param" : "field", true, made, type, file, mod, loc);
      return made;
    }
    const t = bareType(type);
    if (!t) return new Unk(name, null, file, mod);
    const shape = shapeOf(t);
    if (shape.kind === "refined") return shape.base ? this.sample(shape.base, name, file, mod) : new Unk(name, null, file, mod);
    if (t.type === "Identifier") {
      switch (t.text) {
        case "int": return sampleInt(name);
        case "float": return new Flt(sampleFloat(name));
        case "logic": return !/disabled|hidden|locked|selected|pressed|highlighted|chosen/i.test(name);
        case "string": case "message": return name.replace(/^In(?=[A-Z])/, "") || "Text";
        case "void": return false;
        case "player": case "agent": return this.someone();
        case "color": return this.color(...linearToAces(sampleColor(name)));
        case "vector2": return this.struct("vector2", { X: new Flt(200), Y: new Flt(100) });
      }
      const d = this.resolve(t.text!, file, mod);
      if (d?.kind === "enum") return new EnumV(d, d.enumValues[0] ?? "");
      if (d?.kind === "alias") return this.sample(d.body?.children[0] ?? null, name, d.file, d.mod);
    }
    return new Unk(name, t, file, mod);
  }
  /** 画面で書かれた Verse の式を計算する */
  evalText(src: string, file: VFile | null, mod: string[]): Value | undefined {
    const f = new Index().set("(見本)", `V():any = ${src}`, mod);
    const d = f.defs[0];
    // 1 行の「for (…): 値」は Verse では型の指定と読まれる。値ではないので受け付けない
    if (!f.error && d?.body && d.body.children[0]?.type !== "TypeSpec") {
      const fr: Frame = { def: null, self: null, file, mod, cls: null, call: null, up: null };
      try { return this.ev(d.body, { vars: new Map(), up: null, fr }); } catch (x) { if (x instanceof Limit) throw x; }
    }
    this.warnings.add(tr("w.sample", src));
    return undefined;
  }
  /** 型の分かっている不明な値に触ったとき、クラスなら見本の実体を作る */
  solid(v: Value): Value {
    if (!(v instanceof Unk)) return v;
    if (v.made !== undefined) return v.made;
    const t = bareType(v.type);
    if (!t) return v;
    const named = typeName(t), shape = shapeOf(t), d = named ? this.resolve(named, v.file, v.mod) : null;
    if (d && (d.kind === "class" || d.kind === "struct" || d.kind === "interface") && !WIDGETS.has(d.name)) { this.seen(v); return (v.made = this.sampleObj(d)); }
    if (shape.kind === "tuple")
      return (v.made = new Tup(shape.items.map((c, i) => this.sample(c, `${v.name}${i}`, v.file, v.mod))));
    return v;
  }

  /** 見本の実体。空のままの文字は、見て分かるように項目の名前で埋める */
  sampleObj(d: Def): Obj {
    // 部品を必ず渡すクラスは、それを作る関数があれば、その関数に作らせる（中身まで本物になる）
    if (!this.making.has(d) && this.making.size < 3 && this.chain(d).some((c) => c.members.some((m) => m.kind === "var" && !m.body && this.holdsWidget(m)))) {
      const f = (this.index.makers.get(d.name) ?? []).find((x) => x.body && this.resolve(d.name, x.file, x.mod) === d);
      if (f) {
        this.making.add(d);
        const args = f.params.filter((p) => !p.named).map((p) => this.sample(p.type, p.name, f.file, f.mod));
        try { const r = this.task(() => this.invoke(f, null, { pos: args, named: new Map() }, null, null)); if (r?.v instanceof Obj) { r.v.madeBy = { def: f, args }; return r.v; } } finally { this.making.delete(d); }
      }
    }
    const o = this.make(this.concrete(d), new Map(), null, null);
    o.sample = true;
    for (const f of o.f.values()) {
      const init = f.init, t = bareType(f.type)?.text;
      // 自分の ID（course_map の MapId など）は、ほかの見本と区別できるように番号を付ける
      const id = /^(\w*?)_?Id$/.exec(f.name);
      if (init && t === "string" && id && d.name.includes(id[1].toLowerCase())) {
        const n = (this.turn.get(d) ?? 0) + 1;
        this.turn.set(d, n);
        f.init = () => { const v = init(); return v === "" ? `${f.name}${n}` : v; };
      } else if (init && (t === "string" || t === "message") && /(title|name|text|label|description|subtitle|badge|caption|heading|message|detail|body|hint)$/i.test(f.name)) f.init = () => { const v = init(); return v === "" ? f.name : v; };
    }
    return o;
  }

  private making = new Set<Def>();
  private holdsWidget(m: Def): boolean { const s = shapeOf(m.type), r = s.kind === "name" ? this.resolve(s.name, m.file, m.mod) : null; return !!r && this.isWidgetDef(r); }
  private names = new WeakMap<object, Map<string, Value>>();
  private static readonly NOWHERE = {};
  /** 同じものの同じ名前は、何度たずねても同じ（不明な）値にする */
  private same(owner: Value | null, name: string, make: () => Unk): Value {
    const k = owner !== null && typeof owner === "object" ? owner : Interp.NOWHERE;
    let m = this.names.get(k);
    if (!m) this.names.set(k, (m = new Map()));
    let u = m.get(name);
    if (u === undefined) {
      const x = make();
      if (owner instanceof Obj) x.owner = owner;
      m.set(name, (u = x));
    }
    return u;
  }
  private answers = new Map<unknown, { self: Value | null; args: Value[]; v: Value }[]>();
  /** 中身の見えない関数は、同じ相手・同じ引数なら同じ答えを返すとみなす */
  private once(f: unknown, self: Value | null, args: Value[], ask: () => Value): Value {
    let l = this.answers.get(f);
    if (!l) this.answers.set(f, (l = []));
    const hit = l.find((x) => x.args.length === args.length && (x.self === self || (x.self !== null && self !== null && this.eq(x.self, self))) && x.args.every((y, i) => this.eq(y, args[i])));
    if (hit) return hit.v;
    const v = ask();
    if (l.length < 300) l.push({ self, args, v });
    return v;
  }
  private turn = new Map<Def, number>();
  /** 抽象クラス・インターフェースなら、実際に使われる派生クラスを順番に選ぶ */
  private concrete(d: Def): Def {
    if (!d.abstract) return d;
    const all: Def[] = [], seen = new Set<Def>([d]);
    for (let wave = [d]; wave.length && seen.size < 200; ) {
      const next: Def[] = [];
      for (const b of wave) for (const c of this.index.derived.get(b.name) ?? []) if (!seen.has(c) && this.baseOf(c).includes(b)) { seen.add(c); next.push(c); if (!c.abstract && c.kind === "class") all.push(c); }
      wave = next;
    }
    const real = all.filter((c) => !/test|sample|fake|dummy|example/i.test(c.name + c.mod.join())), list = real.length ? real : all;
    const i = this.turn.get(d) ?? 0;
    this.turn.set(d, i + 1);
    return list.length ? list[i % list.length] : d;
  }

  // ---- 名前と継承 ----
  resolveAll(name: string, file: VFile | null, mod: string[]): Def[] {
    if (WIDGETS.has(name)) return this.prelude.lookup(name, null, []);
    const l = this.index.lookup(name, file, mod);
    return l.length ? l : this.prelude.lookup(name, null, []);
  }
  resolve(name: string, file: VFile | null, mod: string[]): Def | null { return this.resolveAll(name, file, mod)[0] ?? null; }
  baseOf(d: Def): Def[] {
    const out: Def[] = [];
    for (const b of d.bases) {
      const n = b.type === "Identifier" ? b.text! : b.type === "PrePostCall" ? [...b.children].reverse().find((c) => c.type === "Identifier")?.text ?? "" : "";
      const r = n ? this.resolve(n, d.file, d.mod) : null;
      if (r && r !== d) out.push(r);
    }
    return out;
  }
  /** 派生 → 基底の順 */
  chain(d: Def, seen = new Set<Def>()): Def[] {
    if (seen.has(d)) return [];
    seen.add(d);
    return [d, ...this.baseOf(d).flatMap((b) => this.chain(b, seen))];
  }
  isA(d: Def, base: Def): boolean { return this.chain(d).includes(base); }
  isWidgetDef(d: Def): boolean { return this.chain(d).some((c) => c.name === "widget" && c.file.path === "prelude"); }
  isWidget(v: Value | undefined): v is Obj { return v instanceof Obj && this.isWidgetDef(v.def); }
  struct(name: string, f: Record<string, Value>): Obj {
    const o = new Obj(this.prelude.lookup(name, null, [])[0]);
    for (const [k, v] of Object.entries(f)) o.f.set(k, { v, name: k, type: null });
    return o;
  }
  color(r: number, g: number, b: number): Obj { return this.struct("color", { R: new Flt(r), G: new Flt(g), B: new Flt(b) }); }

  private counts = new Map<string, number>();
  /** 同じ場所で何個めかを付けた目印 */
  private nth(base: string): string { const i = (this.counts.get(base) ?? 0) + 1; this.counts.set(base, i); return `${base}#${i}`; }

  // ---- 実体 ----
  /** open: メンバーの初期値も、画面で書き換えられるようにする */
  make(d: Def, args: Map<string, { v: Value; src?: Loc }>, loc: Loc | null, e: Env | null, open = false, spot = ""): Obj {
    const o = new Obj(d);
    o.loc = loc;
    if (d.kind !== "struct" && this.made.length < 3000) { o.key = this.nth(`obj:${spot || d.file.path + "#" + d.name}`); this.made.push(o); }
    for (let f: Frame | null = e?.fr ?? null; f && o.stack.length < 12; f = f.up) if (f.call) o.stack.push(f.call);
    const ch = this.chain(d);
    for (const c of ch) for (const m of c.members) {
      if (m.kind !== "var") continue;
      const had = o.f.get(m.name);
      if (had) { had.type ??= m.type; continue; }
      const a = args.get(m.name);
      const field: Field = { name: m.name, type: m.type };
      if (a) { field.v = this.nameIt(this.adopt(a.v, m), m.name); field.src = a.src; }
      else if (m.body) {
        const fr: Frame = { def: m, self: o, file: m.file, mod: m.mod, cls: c, call: null, up: null };
        const init = () => this.nameIt(this.adopt(this.ev(m.body!, { vars: new Map(), up: null, fr }), m), m.name);
        field.init = !open ? init : () => {
          const key = `${m.file.path}#${c.name}.${m.name}`, over = this.opt.samples?.[key]?.trim();
          const v = (over ? this.evalText(over, m.file, m.mod) : undefined) ?? init();
          this.input(key, m.name, "field", false, v, m.type, m.file, m.mod, this.loc(m.nameNode, m));
          return v;
        };
      } else field.init = () => this.sample(m.type, m.name, m.file, m.mod, `${m.file.path}#${c.name}.${m.name}`, this.loc(m.nameNode, m));
      o.f.set(m.name, field);
    }
    for (const [k, a] of args) if (!o.f.has(k)) o.f.set(k, { v: a.v, src: a.src, name: k, type: null });
    for (const c of [...ch].reverse()) for (const b of c.blocks) {
      const fr: Frame = { def: null, self: o, file: c.file, mod: c.mod, cls: c, call: loc, up: e?.fr ?? null };
      this.task(() => this.ev(b, { vars: new Map(), up: null, fr }));
    }
    if (d === this.opt.watchDef && loc && this.captured.length < 40) this.captured.push({ value: o, locals: new Map(), self: null, call: loc });
    return o;
  }
  /** 型の分からない不明な値に、入れ物の型を付ける */
  private adopt(v: Value, d: { type: Node | null; file: VFile | null; mod: string[] }): Value {
    // 部品のイベントなどは、どこへ渡しても同じものでなければならない
    if (v instanceof Unk && v.person) return v;
    if (v instanceof Unk && !v.type && v.made === undefined && !v.owner && /^(player|agent)$/.test(bareType(d.type)?.text ?? "")) return this.someone();
    if (v instanceof Unk && (v.owner || this.names.has(v))) { if (!v.type && d.type) { v.type = bareType(d.type); v.file = d.file; v.mod = d.mod; } return v; }
    return v instanceof Unk && !v.type && d.type && v.made === undefined ? new Unk(v.name, bareType(d.type), d.file, d.mod) : v;
  }
  get(o: Obj, name: string): Value {
    const f = o.f.get(name);
    if (!f) return null;
    if (f.v === undefined) {
      const init = f.init;
      f.init = undefined;
      f.v = new Unk(name);
      if (init) try { f.v = init(); } catch (x) { if (x !== FAIL && !(x instanceof Suspended) && !(x instanceof Ret)) throw x; }
    }
    return f.v;
  }
  /** クラスのメソッド（派生側の上書きを優先し、引数の数が違うオーバーロードは基底からも集める） */
  method(d: Def, name: string, skipSelf = false): Def[] {
    const found: Def[] = [];
    for (const c of skipSelf ? this.chain(d).slice(1) : this.chain(d)) for (const m of c.members) {
      if (m.kind !== "func" || m.name !== name) continue;
      const i = found.findIndex((x) => x.params.length === m.params.length && x.owner !== m.owner);
      if (i < 0) found.push(m);
      else if (!found[i].body && m.body) found[i] = m;
    }
    return found;
  }

  // ---- イベント ----
  private unkEvents = new WeakMap<Unk, Evt>();
  /** エンジン側のイベントなど、中身の分からないものをイベントとして扱う */
  private eventOf(u: Unk): Evt {
    let ev = this.unkEvents.get(u);
    if (!ev) {
      const t = bareType(u.type), arg = t?.type === "PrePostCall" && t.children[1]?.tag === "SureCall" ? t.children[1].children[0] ?? null : null;
      this.unkEvents.set(u, (ev = new Evt(u.name.replace(/\.Await$/, ""), arg, u.file, u.mod)));
      ev.owner = u.owner ?? null;
    }
    return ev;
  }
  private hear(ev: Evt, n: Node, e: Env): void {
    if (ev.key) return;
    ev.key = this.nth(`ev:${this.spot(n, e.fr)}`);
    ev.loc = this.loc(n, e.fr);
    this.events.push(ev);
  }
  private awaitEvent(ev: Evt, n: Node, e: Env): Value {
    if (ev.sticky && ev.last !== undefined) return ev.last;
    throw new Suspended(ev.name, (go, job) => { this.hear(ev, n, e); ev.waiters = ev.waiters.filter((w) => !w.job.dead); ev.waiters.push({ go, job }); });
  }
  /** 中身を決めた、その場かぎりの実体 */
  thing(name: string, members: Record<string, Value>): Unk {
    const u = new Unk(name);
    this.names.set(u, new Map(Object.entries(members)));
    return u;
  }
  private eventMember(ev: Evt, name: string): Fn | null {
    switch (name) {
      case "Await": return new Fn([], null, (_, n, e) => this.awaitEvent(ev, n, e));
      case "Signal": return new Fn([], null, (a) => { this.fire(ev, a.pos.length === 1 ? a.pos[0] : new Tup(a.pos)); return false; });
      case "Subscribe": return new Fn([], null, (a, n, e) => {
        this.hear(ev, n, e);
        const s = { f: a.pos[0], n, e };
        ev.subs.push(s);
        return this.thing("subscription", { Cancel: new Fn([], null, () => { ev.subs = ev.subs.filter((x) => x !== s); return false; }) });
      });
    }
    return null;
  }
  private firing = 0;
  /** イベントを起こす。待っている仕事を続きから動かし、登録された関数を呼ぶ */
  fire(ev: Evt, v: Value): void {
    if (this.firing > 60) throw new Limit(tr("w.depth"));
    this.firing++;
    try {
      if (ev.sticky) ev.last = v;
      for (const w of ev.waiters.splice(0)) if (!w.job.dead) w.go(v);
      for (const s of [...ev.subs]) this.task(() => this.call(s.f, { pos: [v], named: new Map() }, s.n, s.e, false));
    } finally { this.firing--; }
  }
  /** 画面から起こすときに渡す値。部品のイベントなら、操作したプレイヤーとその部品 */
  payload(ev: Evt, who = 1): Value {
    if (ev.owner && this.isWidget(ev.owner)) return this.thing("Message", { Player: this.someone(who), Source: ev.owner });
    const ts = this.eventTypes(ev), vs = ts.map((t) => this.sample(t.type, t.name, ev.file, ev.mod));
    return ts.length === 1 && ts[0].name === "Value" ? vs[0] : new Tup(vs);
  }
  /** イベントが渡す値の型。tuple は 1 つずつに分ける */
  eventTypes(ev: Evt): { name: string; type: Node }[] {
    const t = bareType(ev.type);
    if (!t) return [];
    const shape = shapeOf(t);
    if (shape.kind === "tuple") return shape.items.map((c, i) => ({ name: `Value${i + 1}`, type: c }));
    return [{ name: "Value", type: t }];
  }
  /** at 秒になったら go を呼ぶ */
  wake(at: number, go: (v: Value) => void, job: Job) {
    if (this.timers.length > 200) this.timers = this.timers.filter((t) => !t.job.dead);
    this.timers.push({ at, go, job });
  }
  /** 時計を to 秒まで進め、その間に起きる仕事を順に動かす */
  advance(to: number): void {
    for (let i = 0; ; i++) {
      let next = -1;
      this.timers.forEach((t, j) => { if (!t.job.dead && t.at <= to + 1e-9 && (next < 0 || t.at < this.timers[next].at)) next = j; });
      if (next < 0) break;
      if (i >= 20_000) { this.warnings.add(tr("w.time", this.clock.toFixed(1))); return; }
      const [t] = this.timers.splice(next, 1);
      this.clock = t.at;
      t.go(false);
    }
    this.timers = this.timers.filter((t) => !t.job.dead);
    this.clock = Math.max(to, this.clock);
  }

  member(v: Value, name: string, n: Node, e: Env): Value {
    v = this.solid(v);
    const ev = v instanceof Evt ? v : v instanceof Unk && (name === "Await" || name === "Subscribe") && !this.names.get(v)?.has(name) ? this.eventOf(v) : null;
    const em = ev && this.eventMember(ev, name);
    if (em) return em;
    if (v instanceof Obj) {
      if (v.f.has(name)) { const x = this.get(v, name); if (x === "" && v.sample) this.blank = true; return x; }
      const ms = this.method(v.def, name);
      if (ms.length) return new Fn(ms, v);
    }
    if (v instanceof Cls) {
      if (v.def.kind === "enum") return new EnumV(v.def, name);
      const m = v.def.members.filter((x) => x.name === name);
      if (m.length) return this.defValue(m, e);
    }
    if (v instanceof ModV) {
      if (v.path[v.path.length - 1] === "NamedColors") { const c = NAMED.get(name); if (c) return this.color(...linearToAces(c)); }
      if (WIDGETS.has(name)) return this.defValue(this.prelude.lookup(name, null, []), e);
      const want = v.path.join(".");
      this.index.build();
      const ds = (this.index.byName.get(name) ?? []).filter((d) => { const m = d.mod.join("."); return m === want || m.endsWith("." + want); });
      if (ds.length) return this.defValue(ds, e);
      return this.hasModule([...v.path, name]) ? new ModV([...v.path, name]) : new Unk(name);
    }
    if (name === "Length") {
      if (typeof v === "string") return [...v].length;
      if (Array.isArray(v)) return v.length;
      if (v instanceof VMap) return v.entries.length;
      if (v instanceof Unk) return this.listOf(v, n, e, v.name).length;
    }
    const ext = this.extension(v, name, e) ?? this.nativeMethod(v, name);
    if (ext) return ext;
    return this.same(v, name, () => new Unk(v instanceof Unk ? `${v.name}.${name}` : name));
  }
  private modCache: Set<string> | null = null;
  private hasModule(p: string[]): boolean {
    if (!this.modCache) {
      this.modCache = new Set(["NamedColors"]);
      for (const f of this.index.files.values()) for (let i = 0; i < f.mod.length; i++) for (let j = i + 1; j <= f.mod.length; j++) this.modCache.add(f.mod.slice(i, j).join("."));
    }
    return this.modCache.has(p.join("."));
  }
  private extension(v: Value, name: string, e: Env): Fn | null {
    const ds = this.resolveAll(name, e.fr.file, e.fr.mod)
      .filter((d) => d.kind === "func" && d.receiver)
      .map((d) => ({ d, s: this.fits(v, d.receiver!.type, d) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s);
    return ds.length ? new Fn(ds.filter((x) => x.s === ds[0].s).map((x) => x.d), v) : null;
  }

  /** 値が型に合うか（0: 合わない、1: 分からない、2: 合う） */
  fits(v: Value, type: Node | null, at: { file: VFile | null; mod: string[] }): number {
    const t = bareType(type);
    const u = v instanceof Unk;
    if (!t || (u && !v.type)) return 1;
    const shape = shapeOf(t), no = u ? 1 : 0;
    switch (shape.kind) {
      case "option": return v instanceof Opt || v === false ? 2 : no;
      case "map": return v instanceof VMap ? 2 : no;
      case "array": return Array.isArray(v) ? 2 : typeof v === "string" ? (shape.elem?.text === "char" ? 2 : 0) : no;
      case "tuple": return v instanceof Tup ? (v.items.length === shape.items.length ? 2 : 0) : no;
    }
    if (t.type !== "Identifier") return 1;
    if (u) return v.type?.text === t.text ? 2 : 1;
    switch (t.text) {
      case "int": return typeof v === "number" ? 2 : 0;
      case "float": return v instanceof Flt ? 2 : 0;
      case "logic": return typeof v === "boolean" ? 2 : 0;
      case "string": case "message": case "char": return typeof v === "string" ? 2 : 0;
      case "any": case "comparable": case "t": return 1;
    }
    const d = this.resolve(t.text!, at.file, at.mod);
    if (!d) return v instanceof Obj ? (this.chain(v.def).some((c) => c.bases.some((b) => b.text === t.text)) ? 2 : 0) : 0;
    if (v instanceof Obj) return this.isA(v.def, d) ? 2 : 0;
    if (v instanceof EnumV) return v.def === d ? 2 : 0;
    return d.kind === "alias" || d.kind === "func" ? 1 : 0;
  }

  defValue(ds: Def[], e: Env | null): Value {
    const d = ds[0];
    if (d.kind === "func") return new Fn(ds.filter((x) => x.kind === "func"), null);
    if (d.kind === "alias") return new TypeV(d.body!, d.file);
    if (d.kind !== "var") return new Cls(d);
    let c = this.modVars.get(d);
    if (!c) {
      c = { v: new Unk(d.name, d.type, d.file, d.mod) };
      this.modVars.set(d, c);
      if (d.body) {
        const fr: Frame = { def: d, self: null, file: d.file, mod: d.mod, cls: null, call: null, up: e?.fr ?? null };
        try { c.v = this.adopt(this.ev(d.body, { vars: new Map(), up: null, fr }), d); } catch (x) { if (x !== FAIL && !(x instanceof Suspended)) throw x; }
      }
    }
    return c.v;
  }
  private ident(n: Node, e: Env): Value {
    const name = n.text!;
    if (name === "true") return true;
    if (name === "false") return false;
    if (name === "Self") return e.fr.self;
    for (let s: Env | null = e; s; s = s.up) { const c = s.vars.get(name); if (c) return c.v; }
    const self = e.fr.self;
    if (self instanceof Obj) {
      if (self.f.has(name)) return this.get(self, name);
      const ms = this.method(self.def, name);
      if (ms.length) return new Fn(ms, self);
    }
    if (CONSTS.has(name)) return new Flt(CONSTS.get(name)!);
    const nat = NATIVES[name];
    const native = nat ? (a: Args, m: Node, x: Env) => nat(this, a, m, x) : undefined;
    const ds = this.resolveAll(name, e.fr.file, e.fr.mod).filter((d) => !d.receiver);
    if (ds.length) return native && ds[0].kind === "func" ? new Fn(ds, null, native) : this.defValue(ds, e);
    if (native) return new Fn([], null, native);
    const ext = self instanceof Obj ? this.extension(self, name, e) : null;
    if (ext) return ext;
    const c = e.fr.file?.usings.some((u) => u.endsWith("NamedColors")) ? NAMED.get(name) : undefined;
    if (c) return this.color(...linearToAces(c));
    if (this.hasModule([name])) return new ModV([name]);
    this.missing.add(name);
    return this.same(self, name, () => new Unk(name));
  }

  // ---- 呼び出し ----
  call(f: Value, a: Args, n: Node, e: Env, fallible: boolean): Value {
    if (f instanceof Fn) {
      const d = this.pick(f.defs, a, f.defs.length === 1 && !f.native) ?? (f.native ? null : f.defs[0]);
      const crowd = d && d.body && !isExternal(d) ? undefined : this.peopleOf(d?.name ?? "", a);
      if (crowd !== undefined) return crowd;
      if (d) {
        if (d.specs.includes("suspends") && (!d.body || isExternal(d)) && d.params.length === 0 && /^Await/.test(d.name)) return this.awaitEvent(this.eventOf(this.same(f.self, d.name, () => new Unk(d.name, null, d.file, d.mod)) as Unk), n, e);
        return this.after(() => this.invoke(d, f.self, a, this.loc(n, e.fr), e.fr), (v) => {
        // 中身は追えなくても、返り値の型が分かっていれば見本の値にする
        if (v instanceof Unk && v.made === undefined && d.body && /^(int|float|string|message|logic)$/.test(d.ret?.text ?? "")) return this.once(d, f.self, a.pos, () => this.arise(this.sample(d.ret, d.name.replace(/^Get/, ""), d.file, d.mod), n, e.fr, d.ret, d));
        // 中身が見えない関数（エンジン側）の返り値
        return !d.body || isExternal(d) ? (d.ret?.text === "void" ? v : this.once(d, f.self, a.pos, () => this.arise(v, n, e.fr, d.ret, d))) : v;
        });
      }
      return f.native ? f.native(a, n, e) : new Unk("call");
    }
    const i = a.pos[0];
    if (f instanceof Tup) return typeof i === "number" ? f.items[i] ?? new Unk("tuple") : new Unk("tuple");
    if (Array.isArray(f) || typeof f === "string") {
      const l: Value[] = typeof f === "string" ? [...f] : f;
      if (i instanceof Unk && l.length && this.decide(n, e)) return l[0];
      if (typeof i !== "number" || i < 0 || i >= l.length) throw FAIL;
      return l[i];
    }
    if (f instanceof VMap) {
      const hit = f.entries.find(([k]) => this.eq(k, i));
      if (hit) return hit[1];
      throw FAIL;
    }
    if (f instanceof Cls) { // 型の変換 cls[X] / cls(X)、型引数つきのクラス
      if (f.def.typeParams) return f;
      if (!fallible) return i ?? new Unk(f.def.name);
      const s = i instanceof Unk && i.type ? this.solid(i) : i;
      if (s instanceof Obj) { if (this.isA(s.def, f.def)) return s; throw FAIL; }
      if (this.decide(n, e)) return new Unk(f.def.name, f.def.nameNode, f.def.file, f.def.mod);
      throw FAIL;
    }
    if (f instanceof Unk) {
      const t = this.solid(f);
      if (!(t instanceof Unk)) return this.call(t, a, n, e, fallible);
      if (/(^|\.)Await\w*$/.test(f.name)) return this.awaitEvent(this.eventOf(f), n, e);
      const crowd = this.peopleOf(f.name, a);
      if (crowd !== undefined) return crowd;
      if (fallible && !this.decide(n, e)) throw FAIL;
      // GetComponent[my_component] のように型を渡す関数は、その型のものを返すとみなす
      const of = a.pos.find((x): x is Cls => x instanceof Cls && x.def.kind !== "enum");
      if (of) return this.once(f, null, a.pos, () => this.arise(new Unk(f.name, of.def.nameNode, of.def.file, of.def.mod), n, e.fr));
      const el = elemType(f.type);
      return this.once(f, null, a.pos, () => {
        const u = el ? this.sample(el, f.name, f.file, f.mod) : new Unk(f.name);
        if (u instanceof Unk && f.owner) u.owner = f.owner;
        return this.arise(u, n, e.fr, el, f);
      });
    }
    if (f instanceof TypeV && a.pos.length === 1) { // 範囲つきの型への変換 T[X]
      if (fallible && i !== undefined && !(i instanceof Unk)) this.inRange(f, i, e);
      return i;
    }
    if (fallible && !this.decide(n, e)) throw FAIL;
    return new Unk("call");
  }
  /** type{_X:float where 0.0 <= _X} の条件を確かめる（合わなければ失敗） */
  private inRange(t: TypeV, v: Value, e: Env): void {
    let w: Node | undefined = t.node;
    while (w && w.type !== "Where") w = w.type === "Macro" ? w.children[1] : w.children[0];
    const name = w?.children[0].type === "TypeSpec" ? w.children[0].children[0].text : undefined;
    if (!w || !name) return;
    this.block(w.children.slice(1), { vars: new Map([[name, { v }]]), up: null, fr: { ...e.fr, self: null, file: t.file } });
  }
  private pick(defs: Def[], a: Args, lone: boolean): Def | null {
    if (lone) return defs[0];
    let best: Def | null = null, bs = -1;
    for (const d of defs) {
      const pos = d.params.filter((p) => !p.named);
      const t0 = a.pos[0];
      const spread = (pos.length === 1 && a.pos.length > 1) || (a.pos.length === 1 && t0 instanceof Tup && pos.length === t0.items.length);
      if (!spread && (a.pos.length < pos.filter((p) => !p.def).length || a.pos.length > pos.length)) continue;
      if ([...a.named.keys()].some((k) => !d.params.some((p) => p.named && p.name === k))) continue;
      const fit = spread ? [1] : a.pos.map((v, i) => this.fits(v, pos[i].type, d));
      if (fit.includes(0)) continue;
      const s = fit.reduce((x, y) => x + y, d.body ? 0.5 : 0);
      if (s > bs) { bs = s; best = d; }
    }
    return best;
  }
  /** 関数を呼ぶ。self はメソッドの持ち主か、拡張メソッドの受け手 */
  invoke(d: Def, self: Value | null, a: Args, loc: Loc | null, up: Frame | null): Value {
    const fr: Frame = { def: d, self: d.receiver ? null : self, file: d.file, mod: d.mod, cls: d.owner, call: loc, up };
    const env: Env = { vars: new Map(), up: null, fr };
    if (d.receiver) env.vars.set(d.receiver.name, { v: self });
    let pos = a.pos;
    const ps = d.params.filter((p) => !p.named);
    if (ps.length === 1 && !ps[0].tuple && pos.length > 1) pos = [new Tup(pos)];
    else if (ps.length > 1 && pos.length === 1 && pos[0] instanceof Tup) pos = pos[0].items;
    const bind = (p: Param, v: Value | undefined) => {
      if (p.tuple) { const t = v instanceof Tup ? v.items : []; p.tuple.forEach((q, i) => bind(q, t[i])); return; }
      v ??= p.def ? this.ev(p.def, env) : this.sample(p.type, p.name, d.file, d.mod);
      env.vars.set(p.name, { v: this.adopt(v, { type: p.type, file: d.file, mod: d.mod }) });
    };
    ps.forEach((p, i) => bind(p, pos[i]));
    for (const p of d.params) if (p.named) bind(p, a.named.get(p.name));
    return this.run(d, env);
  }
  private run(d: Def, env: Env): Value {
    if (!d.body || isExternal(d)) {
      if (/^Await/.test(d.name)) throw new Suspended(d.name);
      if (d.specs.includes("decides") && !this.decide(d.nameNode, env)) throw FAIL;
      return this.sample(d.ret, d.name, d.file, d.mod);
    }
    if (this.depth > 120) throw new Limit(tr("w.depth"));
    const depth = this.depth++;
    const done = (v: Value) => { if (d === this.opt.watchDef && this.captured.length < 40) this.captured.push({ value: v, locals: env.vars, self: env.fr.self, call: env.fr.call }); };
    const ok = (v: Value): Value => {
      this.depth = depth;
      v = d.ret?.text === "void" ? false : this.adopt(v, { type: d.ret, file: d.file, mod: d.mod });
      done(v);
      return v;
    };
    const hold = d.specs.includes("suspends") ? new Job(this.job) : null; // branch は、この関数が終わるまで
    const body = () => this.ev(d.body!, env);
    try { return this.after(hold ? () => this.within(hold, body) : body, (v) => { hold?.end(); return ok(v); }, (x) => { hold?.end(); if (x instanceof Ret) return ok(x.v); throw x; }); } catch (x) { if (x instanceof Suspended) done(false); throw x; } finally { this.depth = depth; }
  }

  // ---- 待ちと並行 ----
  /** 続きを覚えられない所での待ち。そこで終わりにする */
  private lose(x: Suspended) { if (x.wait) { x.wait = null; this.warnings.add(tr("w.lost")); } }
  /** f のあとに ok を続ける。f の途中で待ちに入ったら、再開したあとに続ける */
  private after(f: () => Value, ok: (v: Value) => Value, bad?: (x: unknown) => Value): Value {
    let v: Value;
    try { v = f(); } catch (x) {
      if (x instanceof Suspended) { if (x.wait) { const k = x.k; x.k = (u) => this.after(() => k(u), ok, bad); } throw x; }
      if (bad) return bad(x);
      throw x;
    }
    return ok(v);
  }
  /** branch と、rush で残った仕事の持ち主。持ち主の関数（か仕事）が終わると取り消される */
  private hold = this.job;
  private within(hold: Job, f: () => Value): Value {
    const was = this.hold;
    this.hold = hold;
    try { return f(); } catch (x) {
      if (x instanceof Suspended && x.wait) { const k = x.k; x.k = (u) => this.within(hold, () => k(u)); }
      throw x;
    } finally { this.hold = was; }
  }
  /** 並行する仕事を 1 つ動かす。待ちに入ったら（変更は残したまま）null。再開して終わったら then を呼ぶ */
  task(f: () => Value, then?: (v: Value) => void, job = new Job()): { v: Value } | null {
    const was = { depth: this.depth, clock: this.clock, guessed: this.guessed, job: this.job, hold: this.hold };
    this.job = this.hold = job;
    let r: { v: Value } | null = null, paused = false;
    try { r = { v: f() }; } catch (x) {
      if (x instanceof Suspended) {
        paused = true;
        job.undo = x.undo; // defer は、待つたびに登録し直される
        x.wait?.((v) => { if (!job.dead) { job.undo = []; this.task(() => x.k(v), then, job); } }, job);
      } else if (x !== FAIL) throw x;
    } finally { Object.assign(this, was); }
    if (!paused) job.end();
    if (r) then?.(r.v);
    return r;
  }
  /** race（先に終わった 1 つ。残りは取り消す）・rush（残りも続ける）・sync（全部）。どれも待ちに入ったら、終わったときに続きを動かす */
  private together(items: Node[], e: Env, kind: "race" | "rush" | "sync"): Value {
    const all = kind === "sync", hold = this.hold;
    const jobs: Job[] = [], got: Value[] = [];
    let left = items.length, go: ((v: Value) => void) | null = null, out: { v: Value } | null = null;
    const end = (i: number) => (v: Value) => {
      got[i] = v;
      if (out || (all && --left > 0)) return;
      out = { v: all ? new Tup(got) : v };
      if (kind === "race") jobs.forEach((j, k) => k !== i && j.cancel());
      go?.(out.v);
    };
    for (let i = 0; i < items.length && (kind !== "race" || !out); i++) {
      jobs.push(new Job(kind === "rush" ? hold : this.job));
      this.task(() => this.within(hold, () => this.ev(items[i], this.scope(e))), end(i), jobs[i]);
    }
    if (out) return (out as { v: Value }).v;
    throw new Suspended(kind, (f) => { go = f; });
  }
  private spawn(items: Node[], e: Env, job: Job): Value {
    const done = new Evt("task", null, null, [], true);
    this.task(() => this.block(items, this.scope(e)), (v) => this.fire(done, v), job);
    return this.thing("task", { Await: this.eventMember(done, "Await")!, Cancel: new Fn([], null, () => { job.cancel(); return false; }) });
  }
  private loop(items: Node[], e: Env): Value {
    const bad = (x: unknown): Value => { if (x === BREAK) return false; throw x; };
    for (let i = 0; i < 5000; i++) {
      try { this.block(items, this.scope(e)); } catch (x) {
        if (x instanceof Suspended) { if (x.wait) { const k = x.k; x.k = (u) => this.after(() => k(u), () => this.loop(items, e), bad); } throw x; }
        return bad(x);
      }
    }
    this.warnings.add(tr("w.loop"));
    return false;
  }

  // ---- 式 ----
  ev(n: Node, e: Env): Value {
    if (++this.steps > (this.opt.maxSteps ?? 1_500_000)) throw new Limit(tr("w.steps"));
    if ((this.steps & 1023) === 0 && this.opt.until && Date.now() > this.opt.until) throw new Limit(tr("w.steps"));
    let v: Value;
    try { v = this.ev1(n, e); } catch (x) {
      if (x instanceof Suspended && !RESUMABLE.has(n.type) && !((n.type === "Parens" || n.type === "Commas") && n.children.length === 1)) this.lose(x);
      throw x;
    }
    if (this.opt.watch?.has(n)) this.watched.set(n, v);
    return v;
  }
  /** 文を順に動かす。defer は、終わるとき（取り消されたときも）に後ろから動かす */
  private block(list: Node[], e: Env, from = 0, v: Value = false, defers: Node[] = []): Value {
    const close = () => { while (defers.length) { const d = defers.pop()!; this.attempt(() => this.block(d.children[d.children.length - 1].children, this.scope(e))); } };
    let i = from;
    try {
      for (; i < list.length; i++) {
        const c = list[i];
        if (c.type === "Macro" && c.children[0].text === "defer") defers.push(c); else v = this.ev(c, e);
      }
    } catch (x) {
      if (x instanceof Suspended && x.wait) {
        // 続きの中でまた待ちに入っても、取り消されたときに defer が動くようにする
        const again = (k: (u: Value) => Value) => (u: Value): Value => { try { return k(u); } catch (y) { if (y instanceof Suspended && defers.length) { y.undo.push(close); y.k = again(y.k); } throw y; } };
        const k = again(x.k);
        x.k = (u) => this.after(() => k(u), (w) => this.block(list, e, i + 1, w, defers), (y) => { close(); throw y; });
        if (defers.length) x.undo.push(close);
      } else if (defers.length && x !== FAIL) close();
      throw x;
    }
    if (defers.length) close();
    return v;
  }
  private scope(e: Env): Env { return { vars: new Map(), up: e, fr: e.fr }; }
  private rollback(mark: number) { while (this.undo.length > mark) this.undo.pop()!(); }
  /** 失敗したら変更を巻き戻して null を返す */
  attempt<T>(f: () => T): { v: T } | null {
    const mark = this.undo.length, depth = this.depth;
    try { return { v: f() }; } catch (x) {
      if (x instanceof Suspended) this.lose(x); // 条件の途中からは続けられない
      if (x !== FAIL) throw x;
      this.depth = depth;
      this.rollback(mark);
      return null;
    }
  }
  private ev1(n: Node, e: Env): Value {
    const c = n.children;
    switch (n.type) {
      case "Clause": return this.block(c, e);
      case "Identifier": return this.ident(n, e);
      case "IntLiteral": return Number(n.text!.replace(/_/g, ""));
      case "FloatLiteral": return new Flt(parseFloat(n.text!));
      case "StringLiteral": return n.text ?? "";
      case "CharLiteral": return charOf(n.text!);
      case "InterpolatedString": { const put = e.fr.def?.specs.includes("localizes") ? local : str; return c.map((x) => (x.type === "StringLiteral" ? x.text ?? "" : x.children[0] ? put(this.seen(this.ev(x.children[0], e))) : "")).join(""); }
      case "PathLiteral": return new Unk(n.text ?? "");
      case "Parens": case "Commas": return c.length === 1 ? this.ev(c[0], e) : new Tup(c.map((x) => this.ev(x, e)));
      case "PrePostCall": return this.postfix(n, c.length, e);
      case "Macro": return this.macro(n, e);
      case "FlowIf": return this.flowIf(n, e);
      case "Definition": return this.define(n, e);
      case "Assignment": return this.assign(n, e);
      case "BinaryOpAddSub": case "BinaryOpMulDivInfix": return this.arith(n, e);
      case "BinaryOpCompare": return this.compare(n, e);
      case "BinaryOpLogicalAnd": return this.block(c, e);
      case "BinaryOpLogicalOr":
        for (const x of c.slice(0, -1)) { const r = this.attempt(() => this.ev(x, e)); if (r) return r.v; }
        return this.ev(c[c.length - 1], e);
      case "PrefixOpLogicalNot": {
        const mark = this.undo.length;
        if (this.attempt(() => this.ev(c[0], e))) { this.rollback(mark); throw FAIL; }
        return false;
      }
      case "BinaryOpRange": {
        const a = this.ev(c[0], e), b = this.ev(c[1], e), out: number[] = [];
        if (typeof a !== "number" || typeof b !== "number") return Array.from({ length: this.count(n, e) }, (_, i) => i);
        for (let i = a; i <= b && out.length < 2000; i++) out.push(i);
        return out;
      }
      case "Control":
        if (n.text === "break") throw BREAK;
        if (n.text === "return") return this.after(() => this.block(c, e), (v) => { throw new Ret(v); });
        return false;
      case "TypeSpec": return new TypeV(c[1] ?? n, e.fr.file);
      case "Where": case "Mutation": return this.ev(c[0], e);
      default: return new Unk(n.type);
    }
  }
  private args(c: Node, e: Env): Args {
    const a: Args = { pos: [], named: new Map() };
    for (const x of c.children) {
      const l = x.type === "Definition" ? x.children[0] : null;
      if (l?.type === "PrePostCall" && l.children[0]?.tag === "Option") a.named.set(l.children[1].text!, this.ev(x.children[1], e));
      else a.pos.push(this.ev(x, e));
    }
    return a;
  }
  /** a.b(c)[d]? の鎖を、先頭から upto 個めまで計算する */
  private postfix(n: Node, upto: number, e: Env): Value {
    const ch = n.children;
    if (ch[0].type === "Clause") return new TypeV(n, e.fr.file); // ?t / []t / [k]v
    if (ch[0].type === "Identifier" && ch[0].children[0]?.text === "super" && e.fr.self instanceof Obj && e.fr.cls) {
      const ms = this.method(e.fr.cls, ch[0].text!, true);
      return this.links(n, 1, upto, ms.length ? new Fn(ms, e.fr.self) : new Fn([], null, () => new Unk(`super.${ch[0].text}`)), e);
    }
    return this.links(n, 0, upto, false, e);
  }
  private links(n: Node, from: number, upto: number, v: Value, e: Env): Value {
    let i = from, args = false;
    try {
      for (; i < upto; i++) {
        const c = n.children[i];
        if (!i) v = this.ev(c, e);
        else if (c.tag === "DotIdentifier") v = this.member(v, c.text!, c, e);
        else if (c.tag === "Option") v = this.query(v, n, e);
        else if (c.tag === "SureCall" || c.tag === "FailCall") { args = true; const a = this.args(c, e); args = false; v = this.call(v, a, n, e, c.tag === "FailCall"); }
      }
    } catch (x) {
      if (x instanceof Suspended && x.wait) {
        const c = n.children[i], f = v;
        // 引数が 1 つなら、その値が来てから呼ぶ。2 つ以上の途中では続けられない
        if (args && (c.children.length !== 1 || c.children[0].type === "Definition")) this.lose(x);
        else if (args || i + 1 < upto) { const k = x.k, call = args; x.k = (u) => this.after(() => k(u), (w) => this.after(() => (call ? this.call(f, { pos: [w], named: new Map() }, n, e, c.tag === "FailCall") : w), (y) => this.links(n, i + 1, upto, y, e))); }
      }
      throw x;
    }
    return v;
  }
  private query(v: Value, n: Node, e: Env): Value {
    if (v === false || v === null) throw FAIL;
    if (v instanceof Opt) return v.v;
    if (v instanceof Unk) {
      if (!this.decide(n, e)) throw FAIL;
      if (!(v.made instanceof Opt)) v.made = new Opt(this.sample(elemType(v.type), v.name, v.file, v.mod));
      return v.made.v;
    }
    return v;
  }
  private flowIf(n: Node, e: Env): Value {
    const c = n.children;
    for (let i = 0; i < c.length; i++) {
      if (c[i].tag === "condition") {
        const s = this.scope(e);
        const then = c[i + 1]?.tag === "then_body" ? c[i + 1] : null;
        if (this.attempt(() => { this.block(c[i].children, s); return true; })) return then ? this.ev(then, this.scope(s)) : false;
        if (then) i++;
      } else if (c[i].tag === "else_body") return this.ev(c[i], this.scope(e));
    }
    return false;
  }
  private nameIt(v: Value, name: string): Value {
    if (v instanceof Obj && !v.isStruct) v.varName ??= name;
    if (v instanceof Evt) v.name ||= name.replace(/Internal$/, "");
    return v;
  }
  private define(n: Node, e: Env): Value {
    let l = n.children[0], type: Node | null = null;
    if (l.type === "TypeSpec") { type = l.children[1]; l = l.children[0]; }
    if (l.type === "Mutation") l = l.children[0];
    return this.after(() => this.ev(n.children[1], e), (x) => this.bindTo(l, this.adopt(x, { type, file: e.fr.file, mod: e.fr.mod }), e));
  }
  private bindTo(l: Node, v: Value, e: Env): Value {
    if (l.type === "Parens" || l.type === "Commas") {
      const t = this.solid(v);
      l.children.forEach((c, i) => c.text && e.vars.set(c.text, { v: t instanceof Tup ? t.items[i] : new Unk(c.text) }));
    } else if (l.text) { e.vars.set(l.text, { v }); this.nameIt(v, l.text); }
    return v;
  }
  private assign(n: Node, e: Env): Value {
    const target = n.children[0].type === "Mutation" ? n.children[0].children[0] : n.children[0];
    const rn = n.children[1], op = { addAssign: "+", subAssign: "-", mulAssign: "*", divAssign: "/" }[rn.tag ?? ""];
    return this.after(() => this.ev(rn, e), (x) => {
      const v = op ? this.op(op, this.ev(target, e), x) : x;
      this.store(target, target.children.length, v, e, this.loc(rn, e.fr));
      return v;
    });
  }
  private setCell(c: { v?: Value; init?: () => Value; src?: Loc }, v: Value, src?: Loc) {
    const old = { v: c.v, init: c.init, src: c.src };
    this.undo.push(() => Object.assign(c, old));
    c.v = v;
    c.init = undefined;
    if (src) c.src = src;
  }
  private store(t: Node, upto: number, v: Value, e: Env, src: Loc): void {
    if (t.type === "PrePostCall" && upto === 1) t = t.children[0];
    if (t.type === "Identifier") {
      const name = t.text!;
      for (let s: Env | null = e; s; s = s.up) { const c = s.vars.get(name); if (c) return this.setCell(c, v); }
      const self = e.fr.self;
      // 組み込みの Set* の中では、呼び出した側の場所を出どころにする
      if (self instanceof Obj && self.f.has(name)) return this.setCell(self.f.get(name)!, v, e.fr.file?.path === "prelude" ? e.fr.call ?? undefined : src);
      const d = this.resolve(name, e.fr.file, e.fr.mod);
      if (d?.kind === "var") { this.defValue([d], e); this.setCell(this.modVars.get(d)!, v); }
      return;
    }
    if (t.type !== "PrePostCall") return;
    const last = t.children[upto - 1];
    if (last.tag !== "DotIdentifier" && last.tag !== "FailCall") return;
    const base = this.solid(this.postfix(t, upto - 1, e));
    if (last.tag === "DotIdentifier") {
      if (!(base instanceof Obj)) return;
      const name = last.text!, f = base.f.get(name) ?? { name, type: null };
      if (base.isStruct) {
        const c = new Obj(base.def);
        c.loc = base.loc;
        c.f = new Map(base.f);
        c.f.set(name, { name, type: f.type, v, src });
        return this.store(t, upto - 1, c, e, src);
      }
      base.f.set(name, f);
      return this.setCell(f, v, src);
    }
    const k = this.ev(last.children[0], e);
    if (Array.isArray(base)) {
      if (typeof k !== "number" || k < 0 || k >= base.length) throw FAIL;
      return this.store(t, upto - 1, base.map((x, i) => (i === k ? v : x)), e, src);
    }
    if (base instanceof VMap) {
      const en = base.entries.slice(), i = en.findIndex(([x]) => this.eq(x, k));
      if (i >= 0) en[i] = [k, v]; else en.push([k, v]);
      return this.store(t, upto - 1, new VMap(en), e, src);
    }
  }

  // ---- 演算 ----
  private arith(n: Node, e: Env): Value {
    let acc: Value | undefined, neg = false, op = "+";
    for (const c of n.children) {
      if (c.tag === "Operator") { op = /[-*/+]/.exec(c.text!)?.[0] ?? "+"; if (acc === undefined) neg = op === "-"; continue; }
      const v = this.ev(c, e);
      if (acc === undefined) acc = neg ? (typeof v === "number" ? -v : this.op("*", v, new Flt(-1))) : v;
      else acc = this.op(op, acc, v);
    }
    return acc ?? false;
  }
  op(op: string, a: Value, b: Value): Value {
    const x = numOf(a), y = numOf(b);
    if (x !== null && y !== null) {
      const ints = typeof a === "number" && typeof b === "number";
      if (ints && op === "/" && !y) throw FAIL;
      const r = op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : x / y;
      return ints ? r : new Flt(r);
    }
    if (op === "+") {
      if (typeof a === "string" && typeof b === "string") return a + b;
      if (Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
      if (Array.isArray(a) || typeof a === "string") return a;
      if (Array.isArray(b) || typeof b === "string") return b;
    }
    this.seen(a);
    this.seen(b);
    const o = a instanceof Obj ? a : b instanceof Obj ? b : null;
    if (o) { // vector2 や color の、成分ごとの計算
      const out = new Obj(o.def);
      for (const k of o.f.keys()) out.f.set(k, { v: this.op(op, a instanceof Obj ? this.get(a, k) : a, b instanceof Obj ? this.get(b, k) : b), name: k, type: null });
      return out;
    }
    return new Unk(a instanceof Unk ? a.name : b instanceof Unk ? b.name : "?");
  }
  eq(a: Value, b: Value): boolean {
    if (a instanceof Unk && a.made !== undefined) a = a.made;
    if (b instanceof Unk && b.made !== undefined) b = b.made;
    if (a === b) return true;
    if (a instanceof Flt && b instanceof Flt) return a.v === b.v;
    if (a instanceof Opt && b instanceof Opt) return this.eq(a.v, b.v);
    if (a instanceof EnumV && b instanceof EnumV) return a.name === b.name && a.def === b.def;
    if (a instanceof Cls && b instanceof Cls) return a.def === b.def;
    const l = a instanceof Tup ? a.items : a, r = b instanceof Tup ? b.items : b;
    if (Array.isArray(l) && Array.isArray(r)) return l.length === r.length && l.every((x, i) => this.eq(x, r[i]));
    if (a instanceof Obj && b instanceof Obj && a.isStruct && b.isStruct) return a.def === b.def && [...a.f.keys()].every((k) => this.eq(this.get(a as Obj, k), this.get(b as Obj, k)));
    return false;
  }
  /** 見本の、空のままの文字を読んだ */
  private blank = false;
  private compare(n: Node, e: Env): Value {
    this.blank = false;
    const a = this.ev(n.children[0], e), b = this.ev(n.children[1], e), op = n.children[1].tag, blank = this.blank;
    const x = numOf(a), y = numOf(b);
    let ok: boolean;
    if (op === "eq" || op === "noteq") {
      ok = this.eq(a, b) === (op === "eq");
      // 見本の分類などは空なので、決まった文字での絞り込みに全部落ちてしまう。合うものとみなす
      if (blank && !ok && op === "eq" && typeof a === "string" && typeof b === "string") ok = this.decide(n, e);
      // 分からない値どうしは「違う」とみなす（同じものを指していれば「同じ」）
      if ((a instanceof Unk || b instanceof Unk) && !this.eq(a, b)) ok = this.decide(n, e, op === "noteq");
    } else if (x === null || y === null) ok = this.decide(n, e);
    else ok = op === "lt" ? x < y : op === "lteq" ? x <= y : op === "gt" ? x > y : x >= y;
    if (!ok) throw FAIL;
    return a;
  }

  // ---- マクロ（クラスの実体化・for・case など） ----
  private macro(n: Node, e: Env): Value {
    const head = n.children[0];
    const body = n.children.length > 1 ? n.children[n.children.length - 1] : null;
    const items = body?.children ?? [];
    const whole = <T>(f: () => T): T => { try { return f(); } catch (x) { if (x instanceof Suspended) this.lose(x); throw x; } }; // 途中からは続けられないもの
    const word = head.type === "Identifier" ? head.text! : head.type === "PrePostCall" && head.children.length === 2 && head.children[1].tag === "SureCall" ? head.children[0].text ?? "" : "";
    switch (word) {
      case "array": return whole(() => items.map((c) => this.ev(c, e)));
      case "option": { const r = this.attempt(() => this.block(items, this.scope(e))); return r ? new Opt(r.v) : false; }
      case "logic": return !!this.attempt(() => this.block(items, this.scope(e)));
      case "map": return whole(() => new VMap(items.filter((c) => c.children.length === 2).map((c): [Value, Value] => [this.ev(c.children[0], e), this.ev(c.children[1], e)])));
      case "block": case "profile": case "do": return this.block(items, this.scope(e));
      case "for": return this.forLoop(n, e);
      case "first": { const l = this.forLoop(n, e) as Value[]; if (!l.length) throw FAIL; return l[0]; } // 条件に合う最初の 1 つ
      case "case": return this.caseOf(n, e);
      case "loop": return this.loop(items, e);
      case "spawn": return this.spawn(items, e, new Job());
      case "branch": return this.spawn(items, e, new Job(this.hold));
      case "race": case "rush": case "sync": return this.together(items, e, word);
      case "defer": return false;
      case "event": case "sticky_event": case "subscribable_event": return new Evt("", head.children[1]?.children[0] ?? null, e.fr.file, e.fr.mod, word === "sticky_event");
      case "external": return new Unk(word);
      case "type": case "class": case "struct": case "interface": case "enum": case "module": case "using": return new TypeV(n, e.fr.file);
    }
    // クラス・構造体の実体化
    const c = whole(() => this.ev(head, e));
    const args = new Map<string, { v: Value; src?: Loc }>();
    for (const d of items) {
      if (d.type !== "Definition") continue;
      const l = d.children[0].type === "TypeSpec" ? d.children[0].children[0] : d.children[0];
      if (l.type === "Identifier") args.set(l.text!, { v: whole(() => this.ev(d.children[1], e)), src: this.loc(d.children[1], e.fr) });
    }
    if (c instanceof Cls && c.def.kind !== "module" && c.def.kind !== "enum") return this.make(c.def, args, this.loc(n, e.fr), e, false, this.spot(n, e.fr));
    return this.make(this.opaque(c instanceof Unk ? c.name : word), args, this.loc(n, e.fr), e, false, this.spot(n, e.fr));
  }
  private opaques = new Map<string, Def>();
  /** 定義が見つからないクラス（Widget Blueprint、マテリアル、エンジンのクラスなど） */
  private opaque(name: string): Def {
    let d = this.opaques.get(name);
    if (!d) {
      const w = /^(W|WBP|UMG|UW|WB)_/i.test(name.split(".").pop()!);
      d = new Index().set(w ? "(Widget Blueprint)" : "(不明)", `X := class${w ? "(widget)" : ""}{}`, []).defs[0];
      d.name = name;
      this.opaques.set(name, d);
    }
    return d;
  }
  private caseOf(n: Node, e: Env): Value {
    return this.after(() => this.ev(n.children[1].children[0], e), (v) => this.arm(n, v, e));
  }
  private arm(n: Node, v: Value, e: Env): Value {
    for (const a of n.children[2]?.children ?? []) {
      if (a.type !== "Lambda") continue;
      const hit = a.children[0].text === "_" || (v instanceof Unk ? this.decide(a.children[0], e) : this.eq(v, this.ev(a.children[0], e)));
      if (hit) return this.ev(a.children[1], this.scope(e));
    }
    throw FAIL;
  }
  private forLoop(n: Node, e: Env): Value { return this.rounds(n.children[2], this.each(n.children[1].children, 0, this.scope(e)), []); }
  private rounds(body: Node | undefined, it: Generator<Env>, out: Value[]): Value {
    for (;;) {
      const r = it.next();
      if (r.done) return out;
      try { out.push(body ? this.ev(body, this.scope(r.value)) : false); } catch (x) {
        if (x instanceof Suspended && x.wait) { const k = x.k; x.k = (u) => this.after(() => k(u), (w) => { out.push(w); return this.rounds(body, it, out); }); } else it.return(undefined);
        throw x;
      }
    }
  }
  /** for の条件に合う組を 1 つずつ出す */
  private *each(conds: Node[], i: number, s: Env): Generator<Env> {
    if (i === conds.length) { yield s; return; }
    const c = conds[i];
    if (c.type === "TypeSpec" || (c.type === "Definition" && c.children[1]?.children[0]?.type === "BinaryOpRange")) {
      const l = c.children[0];
      const [k, v] = l.type === "BinaryOpArrow" ? [l.children[0].text!, l.children[1].text!] : [null, l.text!];
      const src = this.ev(c.children[1], s), list = this.items(src, c.children[1], s, v), was = this.guessed, deep = was + (src instanceof Unk ? 1 : 0);
      try {
        for (const [x, y] of list) {
          this.guessed = deep;
          const t = this.scope(s);
          if (k) t.vars.set(k, { v: x });
          t.vars.set(v, { v: y });
          yield* this.each(conds, i + 1, t);
        }
      } finally { this.guessed = was; }
      return;
    }
    if (this.attempt(() => { this.ev(c, s); return true; })) yield* this.each(conds, i + 1, s);
  }
  private items(src: Value, n: Node, e: Env, name: string): [Value, Value][] {
    if (src instanceof Unk) {
      src = this.listOf(src, n, e, name);
    }
    if (src instanceof VMap) return src.entries;
    const l: Value[] = typeof src === "string" ? [...src] : Array.isArray(src) ? src : src instanceof Tup ? src.items : [];
    return l.map((v, i) => [i, v]);
  }

  // ---- 配列と文字列のメソッド ----
  private nativeMethod(v: Value, name: string): Fn | null {
    if (!Array.isArray(v) && typeof v !== "string") return null;
    const L: Value[] = typeof v === "string" ? [...v] : v;
    const out = (x: Value[]): Value => (typeof v === "string" ? x.join("") : x);
    const idx = (x: Value, max = L.length) => { if (typeof x !== "number" || x < 0 || x > max) throw FAIL; return x; };
    const find = (x: Value) => { const i = L.findIndex((y) => this.eq(x, y)); if (i < 0) throw FAIL; return i; };
    const fns: Record<string, (p: Value[]) => Value> = {
      Slice: (p) => { const s = idx(p[0]), t = p.length > 1 ? idx(p[1]) : L.length; if (s > t) throw FAIL; return out(L.slice(s, t)); },
      Find: (p) => find(p[0]),
      Last: (p) => L[idx(L.length - 1 - (typeof p[0] === "number" ? p[0] : 0), L.length - 1)],
      Remove: (p) => out([...L.slice(0, idx(p[0])), ...L.slice(idx(p[1]))]),
      RemoveElement: (p) => { const s = idx(p[0], L.length - 1); return out(L.filter((_, i) => i !== s)); },
      RemoveFirstElement: (p) => { const s = find(p[0]); return out(L.filter((_, i) => i !== s)); },
      RemoveAllElements: (p) => out(L.filter((x) => !this.eq(x, p[0]))),
      Insert: (p) => { const s = idx(p[0]); return out([...L.slice(0, s), ...(Array.isArray(p[1]) ? p[1] : []), ...L.slice(s)]); },
      ReplaceElement: (p) => { const s = idx(p[0], L.length - 1); return out(L.map((x, i) => (i === s ? p[1] : x))); },
    };
    return Object.hasOwn(fns, name) ? new Fn([], v, (a) => fns[name](a.pos)) : null;
  }
}
