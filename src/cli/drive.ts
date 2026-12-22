// 名前で指した値・仮定・操作を、解析の指定に直して順に当てる。
import type { Query, Request, Result } from "../core/query.ts";
import type { Step } from "../core/steps.ts";

export interface Act { event?: string; call?: string; on?: string; args?: Record<string, string>; wait?: number }
export interface Plan { samples?: Record<string, string>; choices?: Record<string, boolean>; steps?: Act[]; late?: Record<string, string> }
const EVENTS: Record<string, string> = { OnClick: "クリック", HighlightEvent: "カーソルを乗せる", UnhighlightEvent: "カーソルを外す", OnValueChanged: "値を変える" };

/** at は書き換える。当てられなかったものは say で知らせ、残りを続ける */
export function drive(q: Query, at: Request, r: Result, plan: Plan, say: (s: string) => void): Result {
  for (const [name, v] of Object.entries(plan.samples ?? {})) {
    const s = r.samples.find((x) => x.name === name) ?? r.samples.find((x) => x.name.startsWith(name));
    if (!s) { say(`値が無い: ${name} | ある: ${r.samples.map((x) => x.name).join(", ").slice(0, 600)}`); continue; }
    at.samples = { ...at.samples, [s.key]: v };
    r = q.analyze(at);
  }
  for (const [name, v] of Object.entries(plan.choices ?? {})) {
    const a = r.assumptions.find((x) => x.text.includes(name));
    if (!a) { say(`仮定が無い: ${name} | ある: ${r.assumptions.map((x) => x.text).join(" / ").slice(0, 600)}`); continue; }
    at.choices = { ...at.choices, [a.key]: v };
    r = q.analyze(at);
  }
  // イベントは「名前」か「部品の文字」、関数は名前で指す
  for (const s of plan.steps ?? []) {
    const a = r.actions;
    let step: Step | null = null;
    if (s.wait) step = { kind: "wait", sec: s.wait };
    else if (s.event) {
      const want = s.event, e = a.events.find((x) => x.label === want || x.name === want || (x.name === "OnClick" && x.label.toUpperCase().includes(want.toUpperCase())) || `${x.label}.${x.name}` === want);
      if (e) step = { kind: "event", key: e.key, label: `${EVENTS[e.name] ?? e.name} 「${e.label}」`, args: s.args };
    } else for (const t of a.targets.filter((x) => !s.on || x.label.includes(s.on))) {
      const f = a.funcs[t.cls].find((x) => x.name === s.call);
      if (f) { step = { kind: "call", on: t.key, fn: f.id, label: `${t.label}.${f.name}(${Object.values(s.args ?? {}).join(", ")})`, args: s.args }; break; }
    }
    if (!step) { say(`操作が無い: ${JSON.stringify(s)} | イベント: ${a.events.map((x) => `${x.label}.${x.name}`).join(", ").slice(0, 400)} | 関数: ${a.targets.map((t) => `${t.label}: ${a.funcs[t.cls].map((f) => f.name).join(" ")}`).join(" / ").slice(0, 900)}`); continue; }
    at.context = r.context;
    at.steps = [...(at.steps ?? []), step];
    r = q.analyze(at);
  }
  // 操作のあとに初めて使われる値
  for (const [name, v] of Object.entries(plan.late ?? {})) {
    const x = r.samples.find((y) => y.name === name);
    if (!x) { say(`値が無い: ${name}`); continue; }
    at.samples = { ...at.samples, [x.key]: v };
    r = q.analyze(at);
  }
  return r;
}
