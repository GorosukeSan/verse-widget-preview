// 「操作」の欄。イベントを起こす・関数を呼ぶ・時間を進める。したことは並びとして残り、1 つずつ取り消せる。
import { t as tr } from "../core/i18n.ts";
import { toVerse, type Param } from "../core/params.ts";
import type { Actions, Arg, EventInfo, FuncInfo, Step } from "../core/steps.ts";
import type { View } from "../core/view.ts";
import { h, icon } from "./dom.ts";

type Link = (l: { file: string; line: number; col: number }) => HTMLElement;
interface Host {
  steps(s: Step[]): void;
  link: Link;
  /** 値の入力欄 */
  field(name: string, p: Param, id: string, done: (shape?: boolean) => void): HTMLElement;
  redraw(): void;
  hover(view: number | null): void;
}
const EVENT_NAMES: Record<string, string> = { OnClick: "s.click", HighlightEvent: "s.highlight", UnhighlightEvent: "s.unhighlight", OnValueChanged: "s.value" };
export const eventName = (e: EventInfo): string => (e.view !== null || e.label) && EVENT_NAMES[e.name] ? tr(EVENT_NAMES[e.name]) : e.name || "event";

export function actionPanel(host: Host) {
  const drafts = new Map<string, Param>(), opened = new Set<string>(); // 入力の途中の値と、開いている関数
  let target = "", words = "", sec = 1, owner = "";
  // 送ったばかりの並び。結果が届く前に続けて押しても、前の操作を落とさない
  let list: Step[] = [], sentAt = 0, taken = "";
  const put = (l: Step[]) => { list = l; sentAt = Date.now(); host.steps(l); };
  const add = (s: Step) => put([...list, s]);
  const run = (label: string, f: () => void) => h("button", { class: "run", click: (e) => { e.preventDefault(); e.stopPropagation(); f(); } }, icon("play"), h("span", {}, label));

  const value = (id: string, a: Arg): Param => drafts.get(`${id}(${a.name})`) ?? a.param;
  const fields = (id: string, args: Arg[]) => args.map((a) => { const key = `${id}(${a.name})`, p = value(id, a); return host.field(a.name, p, key, (shape) => { drafts.set(key, p); if (shape) host.redraw(); }); });
  const given = (id: string, args: Arg[]): Record<string, string> => Object.fromEntries(args.flatMap((a) => { const v = toVerse(value(id, a)); return v === null ? [] : [[a.name, v]]; }));
  const short = (args: Record<string, string>) => { const s = Object.values(args).join(", "); return s.length > 60 ? s.slice(0, 59) + "…" : s; };

  function fire(e: EventInfo) {
    const args = given(e.key, e.args);
    add({ kind: "event", key: e.key, label: `${eventName(e)}${e.label ? ` 「${e.label}」` : ""}${e.args.length ? ` (${short(args)})` : ""}`, args });
  }
  const call = (on: string, who: string, f: FuncInfo) => { const args = given(on + f.id, f.args); add({ kind: "call", on, fn: f.id, label: `${who}.${f.name}(${short(args)})`, args }); };

  function history(a: Actions): HTMLElement[] {
    if (!a.done.length) return [h("p", { class: "help" }, tr("s.help"))];
    const steps = a.done.map((d) => d.step);
    return [
      h("h3", { class: "cr" }, tr("s.done"), h("button", { class: "link", click: () => put([]) }, tr("s.clear"))),
      h("ol", { class: "steps" }, ...a.done.map((d, i) => h("li", { class: d.ok ? "" : "bad" },
        h("span", { class: "what", title: label(d.step) }, label(d.step)), h("span", { class: "dim what", title: d.text }, d.text),
        h("button", { class: "ib sm", title: tr("s.undo"), "aria-label": tr("s.undo"), click: () => put(steps.filter((_, j) => j !== i)) }, icon("remove"))))),
    ];
  }
  const label = (s: Step) => (s.kind === "wait" ? tr("s.waited", String(Math.round(s.sec * 1000) / 1000)) : s.label);

  const func = (on: string, who: string, f: FuncInfo): HTMLElement => {
    const id = on + f.id, sig = `(${f.args.map((x) => `${x.name}:${x.type}`).join(", ")})${f.returns ? ":" + f.returns : ""}`;
    const head = [h("code", { title: f.name + sig }, f.name, h("span", { class: "dim" }, sig)), run(tr("s.call"), () => call(on, who, f))];
    if (!f.args.length) return h("div", { class: "fn" }, h("span", { class: "i" }), ...head);
    const box: HTMLDetailsElement = h("details", { open: opened.has(id), toggle: () => { if (box.open) opened.add(id); else opened.delete(id); } }, h("summary", { class: "fn" }, icon("shut"), ...head),
      h("div", { class: "pk" }, ...fields(id, f.args), f.loc ? host.link(f.loc) : null));
    return box;
  };

  return {
    fire,
    /** 計算の結果が届いた。並びを合わせる */
    take(a: Actions, key: string) {
      const now = a.done.map((d) => d.step), same = JSON.stringify(now) === JSON.stringify(list);
      if (same) sentAt = 0;
      else if (key !== taken || Date.now() - sentAt > 3000) { list = now; sentAt = 0; }
      taken = key;
    },
    draw(a: Actions, key: string, sel: View | null): Node[] {
      if (key !== owner) { owner = key; drafts.clear(); opened.clear(); target = words = ""; }
      const out: Node[] = [...history(a)];
      out.push(h("h3", {}, tr("s.events")));
      if (!a.events.length) out.push(h("p", { class: "help" }, tr("s.noEvents")));
      // 同じ部品のイベントは 1 行にまとめる
      const groups = new Map<string, EventInfo[]>();
      for (const e of a.events) { const k = e.view === null ? e.key : String(e.view); groups.set(k, [...(groups.get(k) ?? []), e]); }
      for (const g of groups.values()) {
        const e = g[0], part = e.view !== null;
        out.push(h("div", { class: "card", mouseenter: () => host.hover(e.view), mouseleave: () => host.hover(null) },
          h("div", { class: "cr" }, part ? h("b", { class: "what", title: e.label }, e.label) : h("span", { class: "what", title: eventName(e) }, eventName(e), e.label ? h("b", {}, `  ${e.label}`) : null),
            !part && e.loc ? host.link(e.loc) : null, ...g.filter((x, i) => g.findIndex((y) => y.name === x.name) === i).map((x) => run(part ? eventName(x) : tr("s.fire"), () => fire(x)))),
          ...g.flatMap((x) => fields(x.key, x.args))));
      }

      const secs = h("input", { type: "number", "data-id": "sec", min: 0.01, max: 600, step: 0.1, value: sec, "aria-label": tr("s.sec"), change: () => { const x = Number(secs.value); if (x > 0) sec = Math.min(x, 600); secs.value = String(sec); } });
      out.push(h("h3", {}, tr("s.time")), h("div", { class: "pr" }, secs, h("span", {}, tr("s.sec")), run(tr("s.go"), () => add({ kind: "wait", sec })),
        h("button", { class: "link", disabled: a.next === null, click: () => add({ kind: "wait", sec: Math.ceil(a.next! * 1000) / 1000 }) }, a.next === null ? tr("s.noNext") : tr("s.next", a.next.toFixed(2)))));

      if (sel?.ref && a.funcs[sel.funcs ?? ""]?.length) out.push(h("h3", {}, tr("s.part", sel.cls)), ...a.funcs[sel.funcs!].map((f) => func(sel.ref!, sel.label || sel.cls, f)));

      const on = a.targets.find((t) => t.key === target) ?? a.targets[0];
      if (on) {
        const find = h("input", { type: "text", "data-id": "find", value: words, placeholder: tr("s.find"), "aria-label": tr("s.find"), input: () => { words = find.value; found.replaceChildren(...rows()); } });
        const rows = () => a.funcs[on.cls].filter((f) => f.name.toLowerCase().includes(words.trim().toLowerCase())).map((f) => func(on.key, on.label, f));
        const found = h("div", {}, ...rows());
        out.push(h("h3", {}, tr("s.funcs")), h("div", { class: "pr pick" },
          h("select", { "data-id": "on", "aria-label": tr("s.on"), mouseenter: () => host.hover(on.view), mouseleave: () => host.hover(null), change: (e) => { target = e.target.value; host.redraw(); } }, ...a.targets.map((t) => h("option", { value: t.key, selected: t === on }, t.label))), find), found);
      }
      return out;
    },
  };
}
