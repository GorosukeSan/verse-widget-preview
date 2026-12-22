// 「値」の欄。引数やゲーム中に決まる値を、型に合った入力欄で書き換える。
import { t as tr } from "../core/i18n.ts";
import { toVerse, type Param } from "../core/params.ts";
import type { Sample } from "../core/query.ts";
import { h, icon } from "./dom.ts";

/** shape: 行の数や並びが変わった */
type Done = (shape?: boolean) => void;
type Link = (l: { file: string; line: number; col: number }) => HTMLElement;
const copy = (p: Param): Param => structuredClone(p);
/** 1 行で中身が分かる短い文 */
function brief(p: Param): string {
  switch (p.kind) {
    case "string": return p.value;
    case "int": case "float": case "logic": return String(p.value);
    case "enum": return p.value;
    case "array": case "map": return tr("u.items", p.items.length);
    case "option": return p.item ? brief(p.item) : "false";
    case "object": { const f = p.fields.find((x) => x.value.kind === "string" && x.value.value); return f ? brief(f.value) : ""; }
    case "raw": return p.text;
    default: return "";
  }
}
const size = (p: Param): number => p.kind === "object" ? 1 + p.fields.reduce((a, f) => a + size(f.value), 0) : p.kind === "array" || p.kind === "tuple" ? 1 + p.items.reduce((a, x) => a + size(x), 0) : 1;

export function valueEditor(change: (key: string, text: string) => void, link: Link) {
  const opened = new Map<string, boolean>(), asText = new Set<string>(); // 開いている所と、式で書いている値
  let owner = "", composing = false;
  const sent = new WeakMap<Element, string>(); // もう送った文字
  document.addEventListener("compositionstart", () => { composing = true; });
  document.addEventListener("compositionend", () => { composing = false; });
  document.addEventListener("change", (e) => { const a = e.target; if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) sent.set(a, a.value); }, true);

  const btn = (ic: string, label: string, f: () => void, off = false) => h("button", { class: "ib sm", title: label, "aria-label": label, disabled: off, click: (e) => { e.preventDefault(); e.stopPropagation(); f(); } }, icon(ic));
  const field = (id: string, label: string, a: Parameters<typeof h>[1]) => h("input", { "data-id": id, "aria-label": label, spellcheck: "false", ...a });

  /** name の行。入れ子になるものは折りたためる箱にする */
  function row(name: string, p: Param, id: string, depth: number, done: Done, tools: HTMLElement[] = []): HTMLElement {
    const nested = (p.kind === "object" && p.fields.length) || p.kind === "array" || p.kind === "map" || p.kind === "tuple" || (p.kind === "option" && p.item && !leaf(p.item));
    const head = h("span", { class: "pn", title: name }, name);
    if (!nested) return h("div", { class: "pr" }, head, h("div", { class: "pv" }, input(p, name, id, done)), h("div", { class: "pt" }, ...tools));
    const open = opened.get(id) ?? (depth < 2 && size(p) < 40);
    const note = h("span", { class: "dim pb" }, brief(p));
    const box: HTMLDetailsElement = h("details", { class: "pg", open, toggle: () => { opened.set(id, box.open); } }, h("summary", {}, icon("shut"), head, note, h("div", { class: "pt" }, ...tools)), h("div", { class: "pk" }, ...kids(p, id, depth, done)));
    return box;
  }
  const leaf = (p: Param) => !["object", "array", "map", "tuple", "option"].includes(p.kind);

  function kids(p: Param, id: string, depth: number, done: Done): HTMLElement[] {
    if (p.kind === "object") return p.fields.map((f) => row(f.name, f.value, `${id}.${f.name}`, depth + 1, done));
    if (p.kind === "tuple") return p.items.map((x, i) => row(String(i), x, `${id}(${i})`, depth + 1, done));
    if (p.kind === "option") return [
      toggle(p, tr("u.has"), id, done), ...(p.item ? [row("", p.item, `${id}?`, depth + 1, done)] : [])];
    if (p.kind === "map") return [counter(p.items, () => [copy(p.elem[0]), copy(p.elem[1])], id, done), ...p.items.map(([k, v], i) =>
      h("div", { class: "pair" }, row("Key", k, `${id}[${i}]k`, depth + 1, done, [btn("remove", tr("u.remove"), () => { p.items.splice(i, 1); done(true); })]), row("Value", v, `${id}[${i}]v`, depth + 1, done)))];
    if (p.kind === "array") return [counter(p.items, () => copy(p.elem), id, done), ...p.items.map((x, i) => row(`[${i}]`, x, `${id}[${i}]`, depth + 1, done, [
      btn("up", tr("u.up"), () => { p.items.splice(i - 1, 2, p.items[i], p.items[i - 1]); done(true); }, i === 0),
      btn("copy", tr("u.copy"), () => { p.items.splice(i + 1, 0, copy(x)); done(true); }, p.items.length >= MAX),
      btn("remove", tr("u.remove"), () => { p.items.splice(i, 1); done(true); }),
    ]))];
    return [];
  }
  const MAX = 100;
  /** 個数の欄と「増やす」。増やすときは、最後の要素と同じものを足す */
  function counter<T>(items: T[], blank: () => T, id: string, done: Done): HTMLElement {
    const set = (n: number) => { const to = Math.min(Math.max(Math.round(n) || 0, 0), MAX); while (items.length > to) items.pop(); while (items.length < to) items.push(items.length ? structuredClone(items[items.length - 1]) : blank()); done(true); };
    return h("div", { class: "pr count" }, h("span", { class: "pn" }, tr("u.count")),
      h("div", { class: "pv" }, field(id + "#", tr("u.count"), { type: "number", min: 0, max: MAX, value: items.length, change: (e) => { if (e.target.value.trim()) set(Number(e.target.value)); else e.target.value = String(items.length); } })),
      h("div", { class: "pt" }, btn("add", tr("u.add"), () => set(items.length + 1), items.length >= MAX)));
  }
  const toggle = (p: Extract<Param, { kind: "option" }>, label: string, id: string, done: Done) =>
    h("label", { class: "ck" }, h("input", { type: "checkbox", "data-id": id + "?on", checked: !!p.item, change: (e) => { p.item = e.target.checked ? copy(p.elem) : null; done(true); } }), label);

  function input(p: Param, name: string, id: string, done: Done): HTMLElement {
    switch (p.kind) {
      case "int": case "float": return field(id, name, { type: "number", step: p.kind === "int" ? 1 : "any", value: p.value, change: (e) => { const x = Number(e.target.value); if (!e.target.value.trim() || !Number.isFinite(x)) { e.target.value = String(p.value); return; } p.value = x; done(); } });
      case "logic": return h("label", { class: "ck" }, h("input", { type: "checkbox", "data-id": id, "aria-label": name, checked: p.value, change: (e) => { p.value = e.target.checked; done(); } }), tr(p.value ? "u.on" : "u.off"));
      case "string": {
        const a: HTMLTextAreaElement = h("textarea", { "data-id": id, "aria-label": name, spellcheck: "false", rows: Math.min(p.value.split("\n").length + (p.value.length > 40 ? 1 : 0), 5), change: () => { p.value = a.value; done(); },
          keydown: (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (a.value !== p.value) { p.value = a.value; sent.set(a, a.value); done(); } } } }, p.value);
        return a;
      }
      case "enum": return h("select", { "data-id": id, "aria-label": name, change: (e) => { p.value = e.target.value; done(); } }, ...p.options.map((o) => h("option", { value: o, selected: o === p.value }, o)));
      case "color": return h("div", { class: "pc" }, h("input", { type: "color", "data-id": id + "c", "aria-label": name, value: p.value, change: (e) => { p.value = e.target.value; done(); } }),
        field(id, name, { type: "text", value: p.value, change: (e) => { const m = /^#?([0-9a-f]{6})$/i.exec(e.target.value.trim()); if (m) p.value = "#" + m[1].toLowerCase(); done(); } }));
      case "option": return h("div", { class: "pc" }, toggle(p, p.item ? "" : "false", id, done), p.item ? input(p.item, name, id + "?", done) : null);
      case "raw": return field(id, name, { type: "text", value: p.text, placeholder: `${tr("u.auto")}${p.type ? ` (${p.type})` : ""}`, change: (e) => { p.text = e.target.value; done(); } });
      default: return h("span", { class: "dim" }, p.kind === "object" ? `${p.type}{}` : brief(p));
    }
  }

  function card(s: Sample): HTMLElement {
    const p = s.param, text = asText.has(s.key) || p.kind === "raw";
    // 増減したときは返事を待たずに描き直し、続けて操作しても番号がずれないようにする
    const done: Done = (shape) => { s.changed = true; change(s.key, toVerse(p) ?? ""); if (shape) redraw(); };
    const big = !leaf(p) && !(p.kind === "option" && (!p.item || leaf(p.item)));
    const tools = h("div", { class: "pt" },
      btn(text ? "form" : "code", tr(text ? "u.form" : "u.expr"), () => { if (asText.has(s.key)) asText.delete(s.key); else asText.add(s.key); redraw(); }, p.kind === "raw"),
      btn("undo", tr("u.revert"), () => change(s.key, ""), !s.changed));
    const body = text
      ? (() => { const a: HTMLTextAreaElement = h("textarea", { class: "expr", "data-id": s.key + "=", "aria-label": s.name, spellcheck: "false", rows: 3, placeholder: s.type, change: () => change(s.key, a.value) }, s.text || toVerse(p) || ""); return a; })()
      : big ? h("div", { class: "pk top" }, ...(p.kind === "object" && size(p) >= 40 || (p.kind === "array" && size(p) >= 120) ? [row(p.kind === "object" ? p.type : "[ ]", p, s.key, 2, done)] : kids(p, s.key, 0, done)))
        : input(p, s.name, s.key, done);
    return h("div", { class: "card" + (s.changed ? " mod" : "") }, h("div", { class: "cr" }, h("code", { title: s.type }, s.name, s.type ? h("span", { class: "dim" }, ":" + s.type) : null), s.loc ? link(s.loc) : null, tools), body);
  }

  let last: Sample[] = [], redraw = () => {};
  return {
    row,
    draw(list: Sample[], key: string): Node[] {
      if (key !== owner) { owner = key; opened.clear(); asText.clear(); }
      last = list;
      const out: Node[] = [h("p", { class: "help" }, tr(list.length ? "u.samplesHelp" : "u.noSamples"))];
      for (const g of ["param", "field", "game"] as const) {
        const l = last.filter((s) => s.group === g);
        if (l.length) out.push(h("h3", {}, tr(`u.g.${g}`)), ...l.map(card));
      }
      return out;
    },
    /** 文字の欄を書き換えている途中か */
    typing(el: HTMLElement): boolean {
      const a = document.activeElement;
      return a instanceof HTMLElement && el.contains(a) && (composing || ((a instanceof HTMLTextAreaElement || (a instanceof HTMLInputElement && /text|number/.test(a.type))) && a.value !== a.defaultValue && a.value !== sent.get(a)));
    },
    /** 描き直しても、入力している欄とスクロールの位置を保つ */
    remember(el: HTMLElement): () => void {
      const on = document.activeElement as HTMLInputElement | null, id = on && el.contains(on) ? on.dataset.id : undefined, top = el.scrollTop;
      redraw = () => { const back = this.remember(el); el.replaceChildren(...this.draw(last, owner)); back(); };
      return () => { el.scrollTop = top; if (id) el.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); };
    },
  };
}
