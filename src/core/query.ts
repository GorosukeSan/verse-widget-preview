// カーソル位置 → 「何を、どの状況で動かして見せるか」を決めて、結果をまとめる。
import { Index, defAt, pathAt, type Def, type Node, type VFile } from "./index.ts";
import { t as tr } from "./i18n.ts";
import { Interp, Limit, Ret, type Assumption, type Group, type Options } from "./interp.ts";
import { FAIL, Suspended } from "./natives.ts";
import { Obj, Unk, type Loc, type Value } from "./values.ts";
import { ParamMaker, type Param } from "./params.ts";
import { TreeMaker } from "./tree.ts";
import { NO_ACTIONS, Stepper, type Actions, type Step } from "./steps.ts";
import { shows, slot, type View } from "./view.ts";

export interface Request { file: string; line: number; col: number; context?: string; choices?: Options["choices"]; samples?: Options["samples"]; time?: number; steps?: Step[]; /** いるプレイヤーの数 */ players?: number; /** 何人目の画面を見るか。0 なら全員 */ who?: number }
export interface Context { id: string; label: string; detail: string; loc: Loc }
/** 画面で書き換えられる値。text は、書き換えてあるときの式 */
export interface Sample { key: string; name: string; group: Group; type: string; text: string; changed: boolean; loc: Loc | null; param: Param }
export interface Item { label: string; view: View; screen: View | null; /** 誰の画面か */ who: number[] }
export interface Result {
  title: string; kind: string; loc: Loc | null; key: string;
  contexts: Context[]; context: string;
  items: Item[]; assumptions: Assumption[]; samples: Sample[]; warnings: string[]; waited: boolean; note: string; ms: number; /** 操作のあとで閉じた。見せているのは閉じる前のもの */ closed: boolean; stale: string[]; actions: Actions;
}
interface Run { actions: Stepper; closed: boolean; it: Interp; items: Item[]; score: number; visible: boolean }
/** extra: ほかの状況では何も見えないときだけためす */
interface Plan extends Context { run: () => Run; extra?: boolean }

/** 1 回の解析に使う時間（ミリ秒） */
const BUDGET = 1500;
const locOf = (f: VFile, n: Node): Loc => ({ file: f.path, line: n.span?.line ?? 1, col: n.span?.col ?? 1 });
const keyOf = (d: Def): string => `${d.file.path}#${d.owner ? d.owner.name + "." : ""}${d.name}`;
const titleOf = (d: Def): string => `${d.owner ? d.owner.name + "." : ""}${d.name}`;
const isType = (d: Def) => d.kind === "class" || d.kind === "struct" || d.kind === "interface";

export function makePrelude(source: string): Index {
  const ix = new Index();
  const f = ix.set("prelude", source, []);
  if (f.error) throw new Error("prelude: " + f.error);
  return ix;
}

export class Query {
  private missing = new Set<string>();
  /** この時刻を過ぎたら、ためすのをやめる */
  private until = Infinity;
  /** 調べもの用: ためした状況の一覧 */
  trace?: (lines: string[]) => void;
  constructor(readonly index: Index, readonly prelude: Index) {}
  private interp(req: Request, extra: Options = {}) { return new Interp(this.index, this.prelude, { choices: req.choices, samples: req.samples, time: req.time, players: req.players, until: this.until, ...extra }); }

  analyze(req: Request): Result {
    const t0 = Date.now();
    this.missing.clear();
    this.until = t0 + BUDGET;
    this.index.build();
    const file = this.index.files.get(req.file);
    const empty = (note: string): Result => ({ title: "", kind: "", loc: null, key: "", contexts: [], context: "", items: [], assumptions: [], samples: [], warnings: [], waited: false, note, ms: Date.now() - t0, closed: false, stale: [], actions: NO_ACTIONS });
    if (!file) return empty(tr("q.notLoaded"));
    const path = pathAt(file.root, req.line, req.col);
    let defs = defAt(file, req.line, req.col);
    if (!defs.length) { const d = nearest(file, req.line); if (d) defs = [d]; } // コメントや空行の上なら、そのすぐ下の定義を見る
    const inner = defs[defs.length - 1];
    const ident = path[path.length - 1]?.type === "Identifier" ? path[path.length - 1] : null;
    if (!inner) return empty(file.error && !file.defs.length ? tr("q.syntax", file.error) : tr("q.place"));

    let best: { def: Def; plans: Plan[]; watch?: boolean } | null = null;
    // 1. 関数の中の変数や式 → その関数を動かして、そこでの値を見る
    if (ident && ident !== inner.nameNode && inner.kind === "func" && inner.body && path.includes(inner.body)) {
      const nodes = this.watchNodes(path, inner.body);
      const plans = this.funcPlans(inner, req, new Set(nodes), nodes);
      const r = this.choose(plans, req);
      if (r && r.run.items.length) return this.finish(`${ident.text}`, tr("k.inside", titleOf(inner)), locOf(file, ident), `${keyOf(inner)}@${ident.text}`, plans, r, t0);
      // 値が画面の部品でなければ、その名前が指す関数・クラスを見る
      const it = this.interp(req);
      const d = it.resolve(ident.text!, file, inner.mod) ?? inner.owner?.members.find((m) => m.name === ident.text) ?? null;
      if (d && d.file.path !== "prelude" && d !== inner && d.kind !== "module" && d.kind !== "enum") best = { def: d, plans: this.plansFor(d, req) };
    }
    const tries: { def: Def; plans: () => Plan[] }[] = [];
    if (best) { const b = best; tries.push({ def: b.def, plans: () => b.plans }); }
    for (const d of [...defs].reverse()) if (d.kind !== "module") tries.push({ def: d, plans: () => this.plansFor(d, req) });
    for (const t of tries) {
      const plans = t.plans();
      const r = this.choose(plans, req);
      if (r && r.run.items.length) {
        const kind = tr(t.def.kind === "var" && t.def.owner ? "k.field" : `k.${t.def.kind}`);
        return this.finish(titleOf(t.def), kind, locOf(t.def.file, t.def.nameNode), keyOf(t.def), plans, r, t0);
      }
    }
    // 3. 部品そのものではない（色・文言・データの型など）→ それを使っている画面を見る
    this.until = Math.max(this.until, Date.now() + BUDGET);
    const from = best?.def ?? this.pointed(ident, inner, file, req);
    for (const start of from && from !== inner ? [from, inner] : [inner]) {
      const u = this.users(start, req);
      if (u) return this.finish(titleOf(u.def), tr("k.via", titleOf(start)), locOf(u.def.file, u.def.nameNode), keyOf(u.def), u.plans, u.r, t0);
    }
    const miss = [...this.missing].slice(0, 5).join(", ");
    return { ...empty(miss ? tr("q.missing", miss) : tr("q.none")), title: titleOf(inner) };
  }

  /** カーソルの下の名前が指す定義 */
  private pointed(ident: Node | null, inner: Def, file: VFile, req: Request): Def | null {
    if (!ident?.text || ident === inner.nameNode) return null;
    const d = this.interp(req).resolve(ident.text, file, inner.mod) ?? (this.index.byMember.get(ident.text) ?? [])[0];
    return d && d.file.path !== "prelude" && d.kind !== "module" ? d : null;
  }
  /** d を使っている所を外へたどり、はじめて画面を組み立てられたものを返す */
  private users(d: Def, req: Request): { def: Def; plans: Plan[]; r: NonNullable<ReturnType<Query["choose"]>> } | null {
    const seen = new Set<Def>([d]), end = this.until;
    let wave = [d], spare: ReturnType<Query["users"]> = null;
    for (let depth = 0; depth < 5; depth++) {
      const next: Def[] = [];
      for (const x of wave) for (const r of this.index.refs.get(x.name) ?? []) {
        // クラスの中の値なら、まずそのクラスの画面を見る
        for (const u of r.def.owner && !seen.has(r.def.owner) ? [r.def, r.def.owner] : [r.def]) if (!seen.has(u)) { seen.add(u); next.push(u); }
      }
      if (isType(d) && depth === 0) for (const c of this.index.derived.get(d.name) ?? []) if (!seen.has(c)) { seen.add(c); next.push(c); }
      const near = (u: Def) => (u.file === d.file ? 0 : 1) + (/test|sample/i.test(u.file.path) ? 2 : 0);
      next.sort((a, b) => near(a) - near(b));
      for (const u of next) {
        if (Date.now() > end) return spare;
        // 1 つの候補に時間を使いすぎない
        this.until = Math.min(end, Date.now() + 400);
        const plans = this.plansFor(u, req), r = this.choose(plans, req, true);
        this.until = end;
        if (r?.run.visible) return { def: u, plans, r };
        if (r) spare ??= { def: u, plans, r }; // 何も見えないものは、ほかに無いときだけ使う
      }
      wave = next;
    }
    return spare;
  }

  private finish(title: string, kind: string, loc: Loc, key: string, plans: Plan[], r: { plan: Plan; run: Run; alive: Plan[] }, t0: number): Result {
    const it = r.run.it, assumptions = [...it.assumptions.values()], warnings = [...it.warnings, ...(r.run.closed ? [tr("s.closed")] : [])], waited = it.waited;
    const actions = this.actions(r.run);
    const used = new Set([loc.file, r.plan.loc.file]);
    return {
      title, kind, loc, key, contexts: r.alive.map(({ id, label, detail, loc: l }) => ({ id, label, detail, loc: l })), context: r.plan.id, items: r.run.items,
      actions, assumptions, samples: this.params(it), warnings, waited, note: "", ms: Date.now() - t0, closed: r.run.closed,
      stale: [...used].flatMap((p) => { const f = this.index.files.get(p); return f?.stale ? [`${p.split(/[\\/]/).pop()}: ${f.error}`] : []; }),
    };
  }

  private actions(run: Run): Actions {
    run.it.steps = 0;
    run.it.opt.until = Date.now() + 400;
    try { return run.actions.list(run.items.map((i) => i.screen ?? i.view)); } catch (x) { if (x instanceof Limit || x instanceof Suspended || x instanceof Ret || x === FAIL) return { ...NO_ACTIONS, done: run.actions.done }; throw x; }
  }
  /** 書き換えられる値を、編集できる形にする */
  private params(it: Interp): Sample[] {
    const order = { param: 0, field: 1, game: 2 }, over = it.opt.samples ?? {};
    const list = [...it.inputs.values()].sort((a, b) => order[a.group] - order[b.group] || Number(b.given) - Number(a.given));
    const out: Sample[] = [];
    it.steps = 0;
    it.opt.until = Date.now() + 300;
    for (const x of list) {
      if (out.length >= 80) break;
      let param: Param = { kind: "raw", type: "", text: "" };
      try { param = new ParamMaker(it).make(x.value, x.type, x, x.name); } catch (e) { if (!(e instanceof Limit) && !(e instanceof Suspended) && !(e instanceof Ret) && e !== FAIL) throw e; }
      const changed = !!over[x.key]?.trim();
      // 編集しようのないもの（しくみ側の値や部品そのもの）は出さない
      if (!changed && param.kind === "raw" && x.group !== "param") continue;
      if (!changed && param.kind === "object" && !param.fields.length) continue;
      out.push({ key: x.key, name: x.name, group: x.group, type: it.textOf(x.type, x.file), text: over[x.key] ?? "", changed, loc: x.loc, param });
    }
    return out;
  }

  /** 状況を全部ためし、部品が出たものだけを残す。指定が無ければ、仮定のいちばん少ないものを選ぶ */
  private choose(plans: Plan[], req: Request, quick = false): { plan: Plan; run: Run; alive: Plan[] } | null {
    const all: { plan: Plan; run: Run }[] = [], t0 = Date.now(), want = plans.find((p) => p.id === req.context);
    for (const plan of [...(want ? [want] : []), ...plans.filter((p) => p !== want && !p.extra), ...plans.filter((p) => p !== want && p.extra)]) {
      const found = all.some((x) => x.run.visible);
      if (plan.extra && found && plan !== want) break;
      if (req.steps?.length && want && all.some((x) => x.plan === want && x.run.items.length)) break; // 操作は、選んだ状況にだけ当てる
      if ((found && (quick || Date.now() - t0 > 500)) || Date.now() > this.until) break;
      all.push({ plan, run: plan.run() });
    }
    this.trace?.(all.map((x) => `${x.plan.id}: items=${x.run.items.length} score=${x.run.score} steps=${x.run.it.steps} captured=${x.run.it.captured.length} waited=${x.run.it.waited} ${[...x.run.it.warnings]}`));
    if (all[0] && !all.some((x) => x.run.items.length)) this.missing = new Set([...all[0].run.it.missing].filter((n) => !/^(Entity|external|super)/.test(n)));
    const done = all.filter((x) => x.run.items.length);
    if (!done.length) return null;
    const pick = done.find((x) => x.plan.id === req.context) ?? done.reduce((a, b) => (b.run.score < a.run.score ? b : a));
    return { ...pick, alive: plans.filter((p) => { const x = all.find((y) => y.plan === p); return x ? x.run.items.length && (!p.extra || x.run.visible) : !p.extra; }) } // まだためしていないものも選べるようにしておく;
  }

  /** 選んだ場所で値を記録するノード（内側から順に使う） */
  private watchNodes(path: Node[], body: Node): Node[] {
    const out: Node[] = [];
    for (let i = path.length - 1; i >= 0 && path[i] !== body; i--) {
      const n = path[i], up = path[i - 1];
      if (n.type === "Identifier" && up?.type === "Definition" && up.children[0] === n) { out.push(up.children[1]); break; }
      if (n.type === "Identifier" && up?.type === "TypeSpec" && path[i - 2]?.type === "Definition") { out.push(path[i - 2].children[1]); break; }
      if (n.type === "Mutation" || up?.type === "Mutation") { const d = path.slice(0, i).reverse().find((x) => x.type === "Definition" || x.type === "Assignment"); if (d) out.push(d.children[1]); break; }
      out.push(n);
      // 名前だけでなく、呼び出しや実体化の全体までは見る（それより外は別のもの）
      if (n.type === "PrePostCall" || n.type === "Macro" || n.type === "Clause") break;
    }
    return out;
  }

  // ---- どう動かすか ----
  private plansFor(d: Def, req: Request): Plan[] {
    if (d.kind === "func") return this.funcPlans(d, req);
    if (isType(d)) return this.classPlans(d, req);
    if (d.kind === "var" && d.owner) return this.classPlans(d.owner, req, d.name);
    if (d.kind === "var") return [{ id: "value", label: tr("c.value"), detail: "", loc: locOf(d.file, d.nameNode), run: () => this.exec(req, {}, (it) => { const v = [it.defValue([d], null)]; return () => v; }) }];
    return [];
  }

  private funcPlans(d: Def, req: Request, watch?: Set<Node>, order?: Node[]): Plan[] {
    if (!d.body) return [];
    const read = (it: Interp, fallback: () => Value[]): Value[] => {
      if (!order) return fallback();
      for (const n of order) { const v = it.watched.get(n); if (v !== undefined && new TreeMaker(it).roots([v]).length) return [v]; }
      return [];
    };
    const plans: Plan[] = [{
      id: "self", label: d.params.some((p) => !p.def) ? tr("c.sample") : tr("c.call"), detail: "", loc: locOf(d.file, d.nameNode),
      run: () => this.exec(req, { watch }, (it) => { const r = this.enter(it, d); return () => { const v = r(); it.outer.push(...v); return read(it, () => v); }; }),
    }];
    if (!watch && d.owner) plans.push(...this.afterPlans(d.owner, d, req));
    for (const c of this.callers(d)) plans.push({
      id: "from:" + keyOf(c), label: tr("c.from", titleOf(c)), detail: c.file.path.split(/[\\/]/).pop()!, loc: locOf(c.file, c.nameNode),
      run: () => this.exec(req, { watch, watchDef: d }, (it) => {
        const r = this.enter(it, c);
        return () => {
          it.outer.push(...r());
          if (!it.captured.length) return [];
          it.outer.push(...it.captured.map((x) => x.value));
          it.actors.push(...it.captured.flatMap((x) => (x.self instanceof Obj ? [x.self] : [])));
          return read(it, () => it.captured.flatMap((x) => this.pickValues(it, x.value, x.self, [...x.locals.values()].map((y) => y.v))));
        };
      }),
    });
    return plans;
  }

  private classPlans(d: Def, req: Request, field?: string): Plan[] {
    const plans: Plan[] = [];
    const of = (it: Interp, o: Value, v: Value[]): Value[] => (field && o instanceof Obj ? [it.get(o, field)] : v);
    const probe = this.interp(req);
    if (d.kind !== "interface") for (const m of this.entries(probe, d).slice(0, 6)) plans.push({
      id: "entry:" + m.name, label: tr("c.entry", m.name), detail: m.owner !== d ? tr("c.inherited", m.owner?.name) : "", loc: locOf(m.file, m.nameNode),
      run: () => this.exec(req, {}, (it) => { const o = this.actor(it, d), v = this.callOn(it, m, o); return () => of(it, o, v()); }),
    });
    const first = d.kind !== "interface" ? this.entries(probe, d)[0] : undefined;
    if (first) plans.push(...this.afterPlans(d, first, req, (it, o, v) => of(it, o, v)));
    plans.push({
      id: "new", label: tr("c.new"), detail: "", loc: locOf(d.file, d.nameNode),
      run: () => this.exec(req, {}, (it) => { const o = this.actor(it, d); return () => of(it, o, [o]); }, 3),
    });
    for (const c of this.callers(d)) plans.push({
      id: "from:" + keyOf(c), label: tr("c.from", titleOf(c)), detail: c.file.path.split(/[\\/]/).pop()!, loc: locOf(c.file, c.nameNode),
      run: () => this.exec(req, { watchDef: d }, (it) => { const r = this.enter(it, c); return () => { it.outer.push(...r()); it.actors.push(...it.captured.flatMap((x) => (x.value instanceof Obj ? [x.value] : []))); return it.captured.flatMap((x) => of(it, x.value, [x.value])); }; }),
    });
    return plans;
  }

  /** 画面を作ったあとに、ほかの関数も呼んだ状態（作った直後は空で、あとから文字や部品を入れる HUD のため） */
  private afterPlans(cls: Def, first: Def, req: Request, pick: (it: Interp, o: Value, v: Value[]) => Value[] = (_, __, v) => v): Plan[] {
    const it = this.interp(req), out: { m: Def; s: number }[] = [], seen = new Set<string>([first.name]);
    for (const c of it.chain(cls)) for (const m of c.members) {
      if (m.kind !== "func" || !m.body || seen.has(m.name)) continue;
      seen.add(m.name);
      if (c.name === "component" || /^(close|hide|remove|stop|end|clear|get|is|find|can|onend|oninit|onadd|onremov)/i.test(m.name)) continue;
      if (m.ret && m.ret.text !== "void" && m.ret.text !== "logic") continue;
      out.push({ m, s: (/^(show|open|set|notify|add|update|start|play)/i.test(m.name) ? 2 : 0) + (m.owner === cls ? 1 : 0) - m.params.length * 0.1 });
    }
    return out.sort((a, b) => b.s - a.s).slice(0, 8).map(({ m }) => ({
      id: `then:${first.name}>${m.name}`, label: tr("c.then", first.name, m.name), detail: "", loc: locOf(m.file, m.nameNode), extra: true,
      run: () => this.exec(req, {}, (x) => { const o = this.actor(x, cls), v = this.callOn(x, first, o); this.callOn(x, m, o); return () => pick(x, o, v()); }),
    }));
  }

  /** 動かして部品をまとめる。見たい所に届かなければ、仮定を 1 つずつ逆にして届く道を探す */
  private exec(req: Request, opt: Options, f: (it: Interp) => () => Value[], penalty = 0): Run {
    const first = this.once(req, opt, f, penalty);
    if (first.items.length || !(opt.watchDef || opt.watch)) return first;
    const t0 = Date.now(), tried = new Set(Object.keys(req.choices ?? {}));
    let flips: Options["choices"] = {}, run = first;
    for (let round = 0; round < 3; round++) {
      let next: { run: Run; key: string; value: boolean } | null = null;
      for (const a of run.it.assumptions.values()) {
        if (a.kind !== "if" || tried.has(a.key)) continue;
        if (Date.now() - t0 > 400) return first;
        tried.add(a.key);
        const value = !a.value, r = this.once({ ...req, choices: { ...flips, [a.key]: value, ...req.choices } }, opt, f, penalty);
        if (r.items.length) return r;
        // 届かなくても、いちばん先まで進んだものから次を探す
        if (r.it.steps > (next?.run ?? run).it.steps * 1.1) next = { run: r, key: a.key, value };
      }
      if (!next) return first;
      flips = { ...flips, [next.key]: next.value };
      run = next.run;
    }
    return first;
  }
  private once(req: Request, opt: Options, f: (it: Interp) => () => Value[], penalty = 0): Run {
    const it = this.interp(req, opt);
    let vals: Value[] = [], closed = false;
    const steps = new Stepper(it);
    try {
      const get = f(it);
      it.advance(req.time ?? 0);
      vals = get();
      if (req.steps?.length) {
        const was = new Set(it.screens.map((s) => s.widget)), shown = vals;
        steps.apply(req.steps);
        vals = get();
        const tm = new TreeMaker(it), now = tm.roots(vals);
        if (!now.length) { vals = shown; closed = true; } // 閉じたあとは、最後に出ていたものを見せておく
        else vals = [...vals, ...it.screens.map((s) => s.widget).filter((w) => !was.has(w) && !now.some((r) => r === w || tm.contains(r, w) || tm.contains(w, r)))];
      }
    } catch (x) { if (x instanceof Limit) it.warnings.add(x.message); else if (!(x instanceof Suspended) && !(x instanceof Ret) && x !== FAIL) throw x; }
    const tm = new TreeMaker(it);
    const items: Item[] = [];
    let unknown = 0;
    try {
      for (const r of tm.roots(vals).slice(0, 24)) {
        const view = tm.view(r);
        unknown += JSON.stringify(view.kids).split("‹").length - 1;
        const top = it.screens.find((s) => s.widget !== r && tm.contains(s.widget, r));
        const outer = top?.widget ?? tm.roots(it.outer).find((o) => o !== r && tm.contains(o, r));
        const who = [...new Set(it.screens.filter((s) => s.widget === r || s === top).map((s) => s.who))];
        if (who.length && req.who !== 0 && !who.includes(req.who ?? 1)) continue; // ほかの人の画面
        items.push({ label: r.def.name, view, screen: outer ? tm.view(outer) : null, who });
      }
    } catch (x) { if (x instanceof Limit) it.warnings.add(x.message); else throw x; }
    const visible = items.some((i) => shows(i.view));
    return { actions: steps, closed, it, items, visible, score: (visible ? 0 : 100) + it.assumptions.size + [...it.inputs.values()].reduce((a, x) => a + (x.group === "game" ? 1 : x.given ? 2 : 0), 0) + unknown * 3 + penalty + ([...it.warnings].some((w) => w !== tr("w.lost")) ? 20 : 0) };
  }

  /** 画面を作る側の実体。操作の欄で、この実体の関数を呼べるようにする */
  private actor(it: Interp, d: Def): Obj { const o = it.make(d, new Map(), null, null, true); it.actors.push(o); return o; }
  /** 関数を入口として呼ぶ（足りない引数は見本の値）。見せるものは、時間を進めたあとにたずねる */
  private enter(it: Interp, d: Def): () => Value[] {
    let self: Value | null = null;
    if (d.owner) self = this.actor(it, d.owner);
    else if (d.receiver) self = it.sample(d.receiver.type, d.receiver.name, d.file, d.mod, `${keyOf(d)}(${d.receiver.name})`, locOf(d.file, d.nameNode));
    if (d.kind === "var") { const v = [d.owner && self instanceof Obj ? it.get(self, d.name) : it.defValue([d], null)]; return () => v; }
    if (!d.owner || !(self instanceof Obj)) return this.callOn(it, d, self);
    // void のメソッドは、画面を作る入口を先に呼んでおく（作ってから変える関数が多い）
    if (!d.ret || d.ret.text === "void") {
      const first = this.entries(it, d.owner)[0];
      if (first && first !== d && !this.reaches(it, first, d) && !this.reaches(it, d, first)) this.callOn(it, first, self);
    }
    return this.callOn(it, d, self);
  }
  private callOn(it: Interp, d: Def, self: Value | null): () => Value[] {
    const pos: Value[] = [], named = new Map<string, Value>();
    for (const p of d.params) {
      const key = `${keyOf(d)}(${p.name})`;
      if (p.def) { // 既定値のある引数は、書き換えたときだけ渡す
        const o = it.opt.samples?.[key]?.trim();
        const v = o ? it.evalText(o, d.file, d.mod) : undefined;
        it.input(key, p.name, "param", false, v !== undefined ? v : it.evalText(it.textOf(p.def, d.file), d.file, d.mod) ?? null, p.type, d.file, d.mod, locOf(d.file, d.nameNode));
        if (v !== undefined) { if (p.named) named.set(p.name, v); else pos.push(v); }
      } else {
        const v = it.sample(p.type, p.name, d.file, d.mod, key, locOf(d.file, d.nameNode));
        if (p.named) named.set(p.name, v); else pos.push(v);
      }
    }
    let out: Value = null;
    it.task(() => it.invoke(d, self, { pos, named }, null, null), (v) => { out = v; });
    return () => this.pickValues(it, out, self, pos);
  }
  /** 返り値 → 画面に足したもの → 自分の部品 → 渡した部品、の順で見せるものを選ぶ */
  private pickValues(it: Interp, ret: Value, self: Value | null, rest: Value[]): Value[] {
    const tm = new TreeMaker(it);
    const framed = this.framed(it, ret);
    if (framed) return [framed];
    if (ret !== null && tm.roots([ret]).length) return [ret];
    if (it.screens.length) return [...new Set([...it.screens].sort((a, b) => a.z - b.z).map((s) => s.widget))];
    if (self !== null && tm.roots([self]).length) return [self];
    return rest.filter((v) => !(v instanceof Unk) || v.made !== undefined);
  }

  /** 置き方（canvas_slot など）だけを返す関数は、それを入れる部品で包んで見せる */
  private framed(it: Interp, ret: Value): Obj | null {
    const list = Array.isArray(ret) ? ret : [ret], box = list[0] instanceof Obj && { canvas_slot: "canvas", overlay_slot: "overlay", stack_box_slot: "stack_box" }[list[0].def.name];
    if (!box || !list.every((x) => x instanceof Obj && x.def === (list[0] as Obj).def)) return null;
    return it.make(it.prelude.lookup(box, null, [])[0], new Map([["Slots", { v: [...list] as Value }]]), null, null);
  }

  // ---- 呼び出し元と入口 ----
  /** d を使っている関数（近いものから、3 段まで） */
  private callers(d: Def): Def[] {
    const out: Def[] = [], seen = new Set<Def>([d]);
    let wave = [d];
    for (let depth = 0; depth < 3 && out.length < 10; depth++) {
      const next: Def[] = [];
      for (const x of wave) for (const r of this.index.refs.get(x.name) ?? []) {
        if (r.sig || seen.has(r.def) || isType(r.def)) continue;
        seen.add(r.def);
        next.push(r.def);
      }
      out.push(...next.slice(0, 10 - out.length));
      wave = next;
    }
    return out;
  }

  /** from を動かすと to に届くか（名前だけを見る） */
  /** name を呼んでいるか。Subscribe(name) のように渡すだけなら、あとで呼ばれるものなので数えない */
  private calls(n: Node, name: string): boolean {
    if (n.type === "PrePostCall") { const i = n.children.map((c) => c.type === "Identifier" && c.text === name).lastIndexOf(true); if (i >= 0 && i < n.children.length - 1) return true; }
    return n.children.some((c) => this.calls(c, name));
  }
  private reaches(it: Interp, from: Def, to: Def, depth = 0, seen = new Set<Def>()): boolean {
    if (from === to) return true;
    if (depth > 4 || seen.has(from) || !from.body) return false;
    seen.add(from);
    return this.calls(from.body, to.name) || names(from.body).some((n) => n !== to.name && this.calls(from.body!, n) && this.targets(it, n, from).some((d) => this.reaches(it, d, to, depth + 1, seen)));
  }
  private targets(it: Interp, name: string, at: Def): Def[] {
    const own = at.owner ? it.method(at.owner, name) : [];
    return own.length ? own : (this.index.byName.get(name) ?? []).filter((d) => d.kind === "func").slice(0, 2);
  }
  private touchesUI(it: Interp, d: Def, depth = 0, seen = new Set<Def>()): boolean {
    if (depth > 4 || seen.has(d) || !d.body) return false;
    seen.add(d);
    const ns = names(d.body);
    return ns.includes("GetPlayerUI") || ns.some((n) => this.targets(it, n, d).some((x) => this.touchesUI(it, x, depth + 1, seen)));
  }
  /** クラスの中で、画面を作っていそうな関数（有力な順） */
  private entries(it: Interp, cls: Def): Def[] {
    const list: { d: Def; s: number }[] = [], seen = new Set<string>();
    for (const c of it.chain(cls)) for (const m of c.members) {
      if (m.kind !== "func" || !m.body || seen.has(m.name)) continue;
      seen.add(m.name);
      const r = m.ret?.type === "Identifier" ? it.resolve(m.ret.text!, m.file, m.mod) : null;
      let s = 0;
      if (r && it.isWidgetDef(r)) s = 100 + (m.name === "CreateWidget" ? 60 : 0) - (/^(get|find|make)/i.test(m.name) ? 15 : 0);
      else if (this.touchesUI(it, m)) s = 80 + (/^(open|show|create|start|onbegin|onsimulate|init|add)/i.test(m.name) ? 12 : 0) - (/close|hide|remove|stop|end/i.test(m.name) ? 60 : 0);
      if (!s) continue;
      if (m.owner === cls) s += 30;
      list.push({ d: m, s: s - m.params.filter((p) => !p.def).length });
    }
    return list.sort((a, b) => b.s - a.s).map((x) => x.d);
  }
}

/** 行 line のすぐ下にある定義（無ければ、いちばん近い上の定義） */
function nearest(file: VFile, line: number): Def | null {
  const at = (d: Def) => d.node.span?.line ?? 0;
  return file.defs.find((d) => at(d) >= line) ?? file.defs[file.defs.length - 1] ?? null;
}

const nameCache = new WeakMap<Node, string[]>();
function names(n: Node): string[] {
  let l = nameCache.get(n);
  if (!l) {
    const s = new Set<string>();
    const walk = (x: Node) => { if (x.type === "Identifier" && x.text) s.add(x.text); x.children.forEach(walk); };
    walk(n);
    nameCache.set(n, (l = [...s]));
  }
  return l;
}

/** 画面の部品を 1920x1080 の中に置く（部品だけを見るときは使わない） */
export function onScreen(v: View): View {
  return v.kind === "canvas" ? v : { ...v, id: -1, kind: "overlay", cls: "screen", label: "screen", props: [], kids: [{ slot: slot(), view: v }] };
}
