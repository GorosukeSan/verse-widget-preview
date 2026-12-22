// Verse / UEFN の組み込み関数のうち、画面の組み立てでよく使うもの。
import type { Interp } from "./interp.ts";
import type { Node } from "./index.ts";
import { acesToLinear, hexToLinear, linearToAces, hsvToLinear, toLinear, toSrgb } from "./colors.ts";
import { Cls, Flt, Fn, type Job, Obj, Tup, Unk, VMap, numOf, str, type Args, type Env, type Value } from "./values.ts";

export const FAIL = { fail: true };
/**
 * 待ち（イベントや時間）に入った。wait に「再開のしかた」を渡しておくと、あとで k から続きを動かせる。
 * 途中で続きを覚えられない書き方を通ったときは wait を消し、そこで終わりとする。
 */
export class Suspended {
  k: (v: Value) => Value = (v) => v;
  /** 待っている間に取り消されたら動かすもの（defer） */
  undo: (() => void)[] = [];
  constructor(readonly why: string, public wait: ((go: (v: Value) => void, job: Job) => void) | null = null) {}
}

type Nat = (it: Interp, a: Args, n: Node, e: Env) => Value;

const f1 = (f: (x: number) => number): Nat => (_, a) => { const x = numOf(a.pos[0]); return x === null ? a.pos[0] ?? new Unk("?") : new Flt(f(x)); };
const keep = (a: Value, b: Value, f: (x: number, y: number) => number): Value => {
  const x = numOf(a), y = numOf(b);
  if (x === null) return b;
  if (y === null) return a;
  return typeof a === "number" && typeof b === "number" ? f(x, y) : new Flt(f(x, y));
};
const toInt = (f: (x: number) => number): Nat => (_, a) => {
  const x = numOf(a.pos[0]);
  if (x === null) return new Unk("int");
  if (!isFinite(x)) throw FAIL;
  return f(x);
};
const roundEven = (x: number) => { const r = Math.round(x); return Math.abs(x % 1) === 0.5 && r % 2 ? r - 1 : r; };
const floorMod = (x: number, y: number) => ((x % y) + Math.abs(y)) % Math.abs(y);
const rgb = (make: (c: number[]) => [number, number, number]): Nat => (it, a) => {
  const c = a.pos.map(numOf);
  return c.length < 3 || c.some((x) => x === null) ? new Unk("color") : it.color(...linearToAces(make(c as number[])));
};

const text: Nat = (it, a) => str(it.seen(a.pos[0]));

const lost = (): never => { throw FAIL; };
const parentOf = (it: Interp, w: Value): Obj | undefined => it.made.find((o) => o !== w && (o.f.has("Slots") || o.f.has("Slot")) && it.isWidget(o) && ((l) => Array.isArray(l) ? l : [l])(it.get(o, o.f.has("Slots") ? "Slots" : "Slot")).some((s) => s instanceof Obj && it.get(s, "Widget") === w));

export const NATIVES: Record<string, Nat> = {
  Max: (_, a) => keep(a.pos[0], a.pos[1], Math.max),
  Min: (_, a) => keep(a.pos[0], a.pos[1], Math.min),
  Clamp: (_, a) => keep(keep(a.pos[0], keep(a.pos[1], a.pos[2], Math.min), Math.max), keep(a.pos[1], a.pos[2], Math.max), Math.min),
  Abs: (_, a) => { const v = a.pos[0]; return typeof v === "number" ? Math.abs(v) : v instanceof Flt ? new Flt(Math.abs(v.v)) : v; },
  Sgn: (_, a) => { const v = a.pos[0]; return typeof v === "number" ? Math.sign(v) : v instanceof Flt ? new Flt(Math.sign(v.v)) : v; },
  Sin: f1(Math.sin), Cos: f1(Math.cos), Tan: f1(Math.tan), Sqrt: f1(Math.sqrt), Exp: f1(Math.exp), Ln: f1(Math.log),
  DegreesToRadians: f1((x) => (x * Math.PI) / 180), RadiansToDegrees: f1((x) => (x * 180) / Math.PI),
  Pow: (_, a) => keep(a.pos[0], a.pos[1], Math.pow),
  Lerp: (it, a) => it.op("+", a.pos[0], it.op("*", it.op("-", a.pos[1], a.pos[0]), a.pos[2])),
  Floor: toInt(Math.floor), Ceil: toInt(Math.ceil), Round: toInt(roundEven), Int: toInt(Math.trunc),
  Mod: (_, a) => { const x = numOf(a.pos[0]), y = numOf(a.pos[1]); if (x === null || y === null) return 0; if (!y) throw FAIL; return floorMod(x, y); },
  Quotient: (_, a) => { const x = numOf(a.pos[0]), y = numOf(a.pos[1]); if (x === null || y === null) return 1; if (!y) throw FAIL; return (x - floorMod(x, y)) / y; },
  ToString: text, Localize: text, StringToMessage: text, ToDiagnostic: text,
  // 外に見せるためのイベント。中身は元のイベントと同じもの
  ...Object.fromEntries(["Listenable", "Awaitable", "Subscribable"].map((x): [string, Nat] => [`MakeProxy${x}`, (_, a) => a.pos[0]])),
  // 見本の値を書くときだけ使う: Any() はおまかせの値、SampleOf(型) はその型の見本
  Any: () => new Unk("Any"),
  SampleOf: (it, a) => (a.pos[0] instanceof Cls && !it.isWidgetDef(a.pos[0].def) ? it.sampleObj(a.pos[0].def) : new Unk("Any")),
  Concatenate: (it, a) => {
    const l = a.pos.length === 1 && Array.isArray(a.pos[0]) ? a.pos[0] : a.pos;
    return l.reduce((x: Value, y: Value) => it.op("+", x, y), (typeof l[0] === "string" ? "" : []) as Value);
  },
  Join: (_, a) => (Array.isArray(a.pos[0]) ? a.pos[0].map(str).join(str(a.pos[1] ?? "")) : ""),
  GetRandomInt: (_, a) => a.pos[0] ?? 0,
  GetRandomFloat: (it, a) => it.op("*", it.op("+", a.pos[0], a.pos[1]), new Flt(0.5)),
  Shuffle: (_, a) => a.pos[0],
  ConcatenateMaps: (it, a) => {
    const out: [Value, Value][] = [];
    for (const m of a.pos) if (m instanceof VMap) for (const [k, v] of m.entries) { const i = out.findIndex(([x]) => it.eq(x, k)); if (i < 0) out.push([k, v]); else out[i] = [k, v]; }
    return new VMap(out);
  },
  MakeSuccess: (it, a) => it.thing("result", { GetSuccess: new Fn([], null, () => a.pos[0] ?? false), GetError: new Fn([], null, () => { throw FAIL; }) }),
  MakeError: (it, a) => it.thing("result", { GetSuccess: new Fn([], null, () => { throw FAIL; }), GetError: new Fn([], null, () => a.pos[0] ?? false) }),
  IsAlmostEqual: (_, a) => { const [x, y, d] = a.pos.map(numOf); if (x !== null && y !== null && Math.abs(x - y) > (d ?? 0)) throw FAIL; return false; },
  ArcSin: f1(Math.asin), ArcCos: f1(Math.acos), ArcTan: (_, a) => { const [y, x] = a.pos.map(numOf); return y === null ? a.pos[0] : new Flt(x === undefined || x === null ? Math.atan(y) : Math.atan2(y, x)); },
  // 数が 2 つなら対数、そうでなければ記録
  Log: (_, a) => { const [b, x] = a.pos.map(numOf); return a.pos.length === 2 && b !== null && x !== null ? new Flt(Math.log(x) / Math.log(b)) : false; },
  Print: () => false, Err: () => { throw new Suspended("Err"); },
  Sleep: (it, a) => {
    it.waited = true;
    const s = Math.max(numOf(a.pos[0]) ?? 1, 1 / 60);
    const at = it.clock + s;
    if (at === Infinity) throw new Suspended("Sleep", () => {}); // 取り消されるまで待つ
    throw new Suspended("Sleep", (go, job) => it.wake(at, go, job));
  },
  NextTick: (it, _, n, e) => NATIVES.Sleep(it, { pos: [new Flt(0)], named: new Map() }, n, e),
  GetSimulationElapsedTime: (it) => new Flt(it.clock),
  GetSecondsSinceEpoch: (it) => new Flt(it.clock),
  MakeColorFromSRGB: rgb((c) => [toLinear(c[0]), toLinear(c[1]), toLinear(c[2])]),
  MakeColorFromSRGBValues: rgb((c) => [toLinear(c[0] / 255), toLinear(c[1] / 255), toLinear(c[2] / 255)]),
  MakeColorFromHSV: rgb((c) => hsvToLinear(c[0], c[1], c[2])),
  MakeColorFromHex: (it, a) => it.color(...linearToAces(hexToLinear(str(a.pos[0])) ?? [0, 0, 0])),
  MakeSRGBFromColor: (it, a) => {
    const o = a.pos[0];
    return o instanceof Obj ? new Tup(acesToLinear([0, 1, 2].map((i) => numOf(it.get(o, "RGB"[i])) ?? 0) as [number, number, number]).map((x) => new Flt(toSrgb(x)))) : new Unk("color");
  },
  ParentWidgetOf: (it, a) => parentOf(it, a.pos[0]) ?? lost(),
  // SetText の前に呼ぶ。今の文字が画面に 1 フレーム以上出ていたら覚える
  PreviewNoteTextShown: (it, a) => {
    const o = a.pos[0];
    if (!(o instanceof Obj)) return false;
    let root: Obj = o;
    for (let i = 0, up = parentOf(it, root); up && i < 200; i++, up = parentOf(it, root)) root = up;
    const on = it.screens.find((s) => s.widget === root), log = it.shownTexts.get(o) ?? { texts: [], since: -1 };
    if (on && Math.max(log.since, on.at ?? 0) < it.clock) { log.texts.push(str(it.get(o, "DefaultText"))); if (log.texts.length > 8) log.texts.shift(); }
    log.since = it.clock;
    it.shownTexts.set(o, log);
    return false;
  },
  // 一番上の部品。画面に出ているときだけ取れる
  RootWidgetOf: (it, a) => {
    let w = a.pos[0] as Obj;
    for (let i = 0, up = parentOf(it, w); up && i < 200; i++, up = parentOf(it, w)) w = up;
    return it.screens.some((s) => s.widget === w) ? w : lost();
  },
  GetPlayerUI: (it, arg) => {
    const p = arg.pos[0], who = (p instanceof Unk && p.person) || 1;
    const ui = new Obj(it.prelude.lookup("player_ui_slot", null, [])[0]);
    const put = (name: string, f: (a: Args) => void) => ui.f.set(name, { v: new Fn([], null, (a) => { f(a); return false; }), name, type: null });
    const drop = (w: Value) => { it.screens = it.screens.filter((s) => s.widget !== w || s.who !== who); };
    put("AddWidget", (a) => {
      const w = a.pos[0], slot = a.pos[1] ?? null;
      if (!it.isWidget(w)) return;
      drop(w);
      it.screens.push({ widget: w, z: slot instanceof Obj ? numOf(it.get(slot, "ZOrder")) ?? 0 : 0, who, at: it.clock });
    });
    put("RemoveWidget", (a) => drop(a.pos[0]));
    put("SetFocus", () => {});
    return ui;
  },
};
