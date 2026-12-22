// 画面ができたあとの操作（イベントを起こす・関数を呼ぶ・時間を進める）と、できる操作の一覧。
// 操作は並びとして覚えておき、計算のたびに最初から同じ順で当て直す。
import { t as tr } from "./i18n.ts";
import type { Def } from "./index.ts";
import type { Interp } from "./interp.ts";
import { FAIL } from "./natives.ts";
import { ParamMaker, type Param } from "./params.ts";
import { TreeMaker } from "./tree.ts";
import { Evt, Flt, Obj, Tup, show, type Loc, type Value } from "./values.ts";
import type { View } from "./view.ts";

export type Step =
  | { kind: "event"; key: string; label: string; args?: Record<string, string> }
  | { kind: "call"; on: string; fn: string; label: string; args?: Record<string, string> }
  | { kind: "wait"; sec: number };
export interface Done { step: Step; ok: boolean; text: string }
export interface Arg { name: string; type: string; param: Param }
/** view: イベントを出す部品。label: その部品の文字 */
export interface EventInfo { key: string; name: string; view: number | null; label: string; loc: Loc | null; args: Arg[] }
export interface FuncInfo { id: string; name: string; args: Arg[]; returns: string; loc: Loc | null }
/** view: この実体が持っている部品（どれのことか示すため） */
export interface Target { key: string; label: string; cls: string; view: number | null }
export interface Actions { done: Done[]; events: EventInfo[]; targets: Target[]; funcs: Record<string, FuncInfo[]>; /** 次に何かが起きるまでの秒数 */ next: number | null }
export const NO_ACTIONS: Actions = { done: [], events: [], targets: [], funcs: {}, next: null };

const idOf = (d: Def): string => `${d.file.path}#${d.owner?.name ?? ""}.${d.name}/${d.params.map((p) => p.name).join(",")}`;
const outside = (d: Def): boolean => d.file.path === "prelude" || d.file.path.startsWith("(");

export class Stepper {
  readonly done: Done[] = [];
  constructor(private readonly it: Interp) {}

  apply(steps: Step[]): void { for (const step of steps) this.done.push({ step, ...this.one(step) }); }
  private one(s: Step): { ok: boolean; text: string } {
    const it = this.it;
    if (s.kind === "wait") { it.advance(it.clock + s.sec); return { ok: true, text: "" }; }
    if (s.kind === "event") {
      const ev = it.events.find((e) => e.key === s.key);
      if (!ev?.heard) return { ok: false, text: tr("s.noEvent") };
      it.fire(ev, this.payload(ev, s.args ?? {}));
      return { ok: true, text: "" };
    }
    const o = it.made.find((x) => x.key === s.on), d = o && this.funcs(o.def).find((f) => idOf(f) === s.fn);
    if (!o || !d) return { ok: false, text: tr("s.noFunc") };
    const pos: Value[] = [], named = new Map<string, Value>();
    for (const p of d.params) {
      const src = s.args?.[p.name]?.trim();
      let v = src ? it.evalText(src, d.file, d.mod) : undefined;
      if (v === undefined) { if (p.def) continue; v = it.sample(p.type, this.nameOf(d, p.name), d.file, d.mod); }
      if (p.named) named.set(p.name, v); else pos.push(v);
    }
    const run = () => it.invoke(d, o, { pos, named }, null, null);
    const why = { failed: false };
    const r = d.specs.includes("decides") ? it.attempt(run) : it.task(() => { try { return run(); } catch (x) { why.failed = x === FAIL; throw x; } });
    if (why.failed || (!r && d.specs.includes("decides"))) return { ok: false, text: tr("s.failed") };
    if (!r) return { ok: true, text: tr("s.waiting") };
    return { ok: true, text: !d.ret || d.ret.text === "void" ? "" : show(r.v).slice(0, 120) };
  }

  // ---- できる操作の一覧 ----
  list(views: View[]): Actions {
    const it = this.it, shownBy = new Set<number>(), at = new Map<number, View>(), until = Date.now() + 250;
    const walk = (v: View) => { at.set(v.id, v); v.kids.forEach((k) => walk(k.view)); };
    views.forEach(walk);
    const order = [...at.keys()], events: EventInfo[] = [];
    for (const ev of it.events) {
      if (!ev.heard) continue;
      const v = ev.owner && at.get(ev.owner.id);
      events.push({ key: ev.key, name: ev.name, view: v ? v.id : null, label: v ? wordsIn(v) || v.label : ev.owner?.varName ?? "", loc: ev.loc, args: this.eventArgs(ev) });
    }
    const place = new Map(order.map((x, i) => [x, i])), rank = (v: number | null) => (v === null ? order.length : place.get(v) ?? order.length);
    const first = ["OnClick", "OnValueChanged", "HighlightEvent", "UnhighlightEvent"], kind = (e: EventInfo) => { const i = first.indexOf(e.name); return i < 0 ? first.length : i; };
    events.sort((a, b) => rank(a.view) - rank(b.view) || kind(a) - kind(b));

    const targets: Target[] = [], funcs: Record<string, FuncInfo[]> = {}, seen = new Set<Obj>(), total = new Map<Def, number>();
    const learn = (d: Def): string => {
      const id = outside(d) ? d.name : `${d.file.path}#${d.name}`;
      if (!funcs[id]) funcs[id] = Date.now() > until ? [] : this.funcs(d).map((f) => this.info(f));
      return id;
    };
    const holds = it.made.filter((o) => !it.isWidget(o as Value) && !outside(o.def) && this.widgetIn(o) !== null);
    const spot = new Map(holds.map((o) => [o, rank(this.widgetIn(o))]));
    holds.sort((a, b) => spot.get(a)! - spot.get(b)!); // 画面に出ている順
    for (const o of [...it.actors, ...holds]) {
      const part = this.widgetIn(o), main = it.actors.includes(o);
      // 同じ部品を持つものがいくつもあれば、最初に作られたもの（その部品の持ち主）だけにする
      if (seen.has(o) || targets.length >= 40 || (!main && shownBy.has(part!))) continue;
      seen.add(o);
      if (part !== null) shownBy.add(part);
      const cls = learn(o.def), n = (total.get(o.def) ?? 0) + 1;
      total.set(o.def, n);
      const on = part === null || main ? undefined : at.get(part), words = on ? wordsIn(on) : "";
      if (funcs[cls].length) targets.push({ key: o.key, label: o.def.name + (n > 1 ? ` #${n}` : "") + (words ? `  ${words.slice(0, 30)}` : ""), cls, view: part });
    }
    // 画面の部品そのものの関数（SetText など）
    const byId = new Map(it.made.map((o) => [o.id, o]));
    for (const v of at.values()) { const o = byId.get(v.id); if (o && it.isWidget(o)) { v.ref = o.key; v.funcs = learn(o.def); } }
    const next = it.timers.reduce<number | null>((a, t) => (t.job.dead || (a !== null && a <= t.at) ? a : t.at), null);
    return { done: this.done, events, targets, funcs, next: next === null ? null : Math.max(next - it.clock, 0) };
  }
  /** すでに作られている部品を持っていれば、その番号（?widget は、ほかの人の部品を指しているだけのことが多いので見ない） */
  private widgetIn(o: Obj): number | null {
    for (const f of o.f.values()) for (const v of Array.isArray(f.v) ? f.v : [f.v]) if (v !== undefined && this.it.isWidget(v)) return v.id;
    return null;
  }
  private funcs(cls: Def): Def[] {
    const out: Def[] = [], seen = new Set<string>(), ui = this.it.isWidgetDef(cls);
    for (const c of this.it.chain(cls)) {
      if (outside(c) && !ui) continue;
      for (const m of c.members) {
        const id = `${m.name}/${m.params.length}`;
        if (m.kind !== "func" || !m.body || seen.has(id)) continue;
        seen.add(id);
        // 組み込みの部品は、見た目を変えるものだけ
        if (outside(c) && (!/^Set/.test(m.name) || m.params.some((p) => /slot|widget$/.test(p.type?.text ?? "")))) continue;
        out.push(m);
      }
    }
    const quiet = (d: Def) => (d.ret && !/^(void|logic)$/.test(d.ret.text ?? "") ? 1 : 0);
    return out.sort((a, b) => quiet(a) - quiet(b)).slice(0, 80);
  }
  /** 引数の見本に使う名前。SetText(In:message) のような短い名前は、関数の名前から取る */
  private nameOf(d: Def, name: string): string { return name.length < 3 ? d.name.replace(/^Set/, "") : name; }
  private arg(name: string, sample: string, type: Def["ret"], at: { file: Def["file"] | null; mod: string[] }): Arg {
    return { name, type: this.it.textOf(type, at.file), param: new ParamMaker(this.it).make(this.it.sample(type, sample, at.file, at.mod), type, at, sample) };
  }
  private info(d: Def): FuncInfo {
    return {
      id: idOf(d), name: d.name, returns: d.ret && d.ret.text !== "void" ? this.it.textOf(d.ret, d.file) : "",
      args: d.params.map((p) => {
        const a = this.arg(p.name, this.nameOf(d, p.name), p.type, d), v = p.def ? this.it.evalText(this.it.textOf(p.def, d.file), d.file, d.mod) : undefined;
        return v === undefined ? a : { ...a, param: new ParamMaker(this.it).make(v, p.type, d, p.name) };
      }),
      loc: outside(d) ? null : { file: d.file.path, line: d.nameNode.span?.line ?? 1, col: d.nameNode.span?.col ?? 1 },
    };
  }

  // ---- イベントに渡す値 ----
  private slider(ev: Evt): Obj | null { return ev.name === "OnValueChanged" && ev.owner?.f.has("DefaultValue") ? ev.owner : null; }
  private types(ev: Evt): { name: string; type: Def["ret"] }[] {
    return ev.owner && this.it.isWidget(ev.owner) ? [] : this.it.eventTypes(ev);
  }
  private eventArgs(ev: Evt): Arg[] {
    const s = this.slider(ev);
    if (s) return [{ name: "Value", type: "float", param: new ParamMaker(this.it).make(this.it.get(s, "DefaultValue"), null, { file: null, mod: [] }, "Value") }];
    return this.types(ev).map((x) => this.arg(x.name, x.name, x.type, ev)).filter((a) => a.param.kind !== "raw");
  }
  private payload(ev: Evt, args: Record<string, string>): Value {
    const it = this.it, s = this.slider(ev), given = (n: string) => (args[n]?.trim() ? it.evalText(args[n], ev.file, ev.mod) : undefined);
    if (s) { const v = given("Value"), f = s.f.get("DefaultValue")!; if (v !== undefined) { f.v = typeof v === "number" ? new Flt(v) : v; f.init = undefined; } }
    const tm = new TreeMaker(it), on = ev.owner && it.isWidget(ev.owner) ? it.screens.find((x) => tm.contains(x.widget, ev.owner!)) : undefined;
    const base = it.payload(ev, on?.who), ts = this.types(ev);
    if (!ts.length) return base;
    const vals = ts.map((x, i) => given(x.name) ?? (base instanceof Tup ? base.items[i] : base));
    return base instanceof Tup ? new Tup(vals) : vals[0];
  }
}

/** 部品の中で最初に出てくる文字 */
function wordsIn(v: View): string {
  if (v.text?.text.trim()) return v.text.text.trim();
  for (const k of v.kids) { const s = wordsIn(k.view); if (s) return s; }
  return "";
}
