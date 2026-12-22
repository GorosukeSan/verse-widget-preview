// 標準の部品などの、仮の見た目を変える欄。
import { t as tr } from "../core/i18n.ts";
import { COLORS, DEFAULTS, skinFields, skinKeys, skinOf, userSkin, type Field, type Skin } from "../core/skins.ts";
import type { View } from "../core/view.ts";
import { h, icon } from "./dom.ts";

interface Host {
  /** 値を変える。null で元に戻す。done=false は選んでいる途中 */
  change(cls: string, patch: { [K in Field]?: Skin[K] | null }, done: boolean): void;
  image(cls: string, f: File): void;
  clear(cls: string): void;
  settings(): void;
}
/** #RGB / #RRGGBBAA → 色選びの部品が受け付ける #RRGGBB と、残りの濃さ */
const split = (c: string): [string, string] => { const x = c.length === 4 ? "#" + [...c.slice(1)].map((y) => y + y).join("") : c; return [x.slice(0, 7), x.slice(7)]; };

export function skinPanel(v: View, host: Host): Node[] {
  const fields = skinFields(v), cls = skinKeys(v).pop();
  if (!fields.length || !cls) return [];
  const now = skinOf(v), mine = userSkin(cls);
  const set = (k: Field, x: unknown, done = true) => host.change(cls, { [k]: x }, done);
  const input = (k: Field): (Node | null)[] => {
    const id = `skin.${cls}.${k}`, name = tr("k." + k), x = now[k];
    if (k === "uppercase") return [h("span", { class: "pv" }, h("input", { type: "checkbox", "data-id": id, "aria-label": name, checked: x === true, change: (e) => set(k, e.target.checked) }))];
    if (k === "image") {
      const file = h("input", { type: "file", accept: "image/*", class: "file", tabindex: -1, "aria-hidden": "true", change: () => { const f = file.files?.[0]; file.value = ""; if (f) host.image(cls, f); } });
      return [h("span", { class: "pv dim cut", title: String(x ?? "") }, x ? String(x).split(/[\\/]/).pop()! : tr("k.none")), h("button", { class: "run", "data-id": id, click: () => file.click() }, icon("image"), h("span", {}, tr("k.pick"))), file];
    }
    if (COLORS.includes(k)) {
      const [rgb, a] = split(String(x ?? "#000000"));
      const text = h("input", { type: "text", "data-id": id, "aria-label": name, spellcheck: "false", placeholder: "#RRGGBBAA", value: String(x ?? ""), change: () => set(k, text.value.trim() || null) });
      const pick = h("input", { type: "color", "data-id": id + "c", "aria-label": name, value: rgb, input: () => { text.value = pick.value + a; set(k, text.value, false); }, change: () => set(k, pick.value + a) });
      return [h("span", { class: "pv pc" }, pick, text)];
    }
    return [h("span", { class: "pv" }, h("input", { type: "number", "data-id": id, "aria-label": name, min: 0, max: 4000, step: "any", placeholder: tr("u.auto"), value: x === undefined ? "" : String(x), change: (e) => set(k, e.target.value === "" ? null : Number(e.target.value)) }))];
  };
  return [
    h("h3", { class: "cr" }, h("span", {}, tr("k.title", cls)), h("button", { class: "link", click: () => host.settings() }, tr("k.settings"))),
    h("p", { class: "help" }, tr(DEFAULTS[skinKeys(v)[0]] ? "k.help" : "k.helpOwn")),
    h("div", { class: "card skin" }, ...fields.map((k) => h("div", { class: "pr" + (k in mine ? " set" : "") }, h("span", { class: "pn", title: tr("k." + k) }, tr("k." + k)), ...input(k),
      h("button", { class: "ib sm", title: tr("k.undo"), "aria-label": tr("k.undo"), style: k in mine ? "" : "visibility:hidden", click: () => set(k, null) }, icon("undo"))))),
    h("button", { class: "link", disabled: !Object.keys(mine).length, click: () => host.clear(cls) }, tr("k.clear")),
  ];
}
