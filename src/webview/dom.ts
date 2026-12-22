// 画面の部品を作る小さな道具とアイコン。
import type { RGB, View } from "../core/view.ts";

type Attrs = Record<string, string | number | boolean | ((e: any) => void) | undefined>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, a: Attrs = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) {
    if (typeof v === "function") e.addEventListener(k, v);
    else if (v === undefined || v === false) continue;
    else if (k === "style") e.style.cssText = String(v);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  e.append(...kids.filter((k): k is Node | string => !!k));
  return e;
}

const ICONS: Record<string, string> = {
  pin: '<path d="M9.5 1.8l4.7 4.7-1.3.6-2.6 2.6-.5 3-1.4 1.2-6.3-6.3 1.2-1.4 3-.5 2.6-2.6zM5 11l-3.2 3.2"/>',
  refresh: '<path d="M13.2 6A5.6 5.6 0 1 0 13.6 9M13.6 2.4V6H10"/>',
  undo: '<path d="M3 6h6.5a3.5 3.5 0 0 1 0 7H6M5.6 3.2L2.8 6l2.8 2.8"/>',
  open: '<path d="M4 6l4 4 4-4"/>',
  eye: '<path d="M1.500 8S4 3.500 8 3.500 14.500 8 14.500 8 12 12.500 8 12.500 1.500 8 1.500 8z"/><circle cx="8" cy="8" r="2"/>',
  play: '<path d="M5 3l8 5-8 5z" fill="currentColor" fill-opacity=".35"/>',
  touch: '<path d="M4 2l8.500 6.200-3.700.600 2 4-1.700.800-2-4L4 12z"/>',
  add: '<path d="M8 3v10M3 8h10"/>',
  remove: '<path d="M3 4.500h10M6 4.500V3h4v1.500M4.200 4.500l.6 8.500h6.400l.6-8.500M6.800 7v3.500M9.200 7v3.500"/>',
  copy: '<rect x="5.500" y="5.500" width="8" height="8"/><path d="M10.500 5.500v-3h-8v8h3"/>',
  up: '<path d="M8 13V3.500M4 7.500l4-4 4 4"/>',
  code: '<path d="M5.500 4.500L2 8l3.500 3.500M10.500 4.500L14 8l-3.500 3.500"/>',
  form: '<path d="M2.500 4h3M7.500 4h6M2.500 8h3M7.500 8h6M2.500 12h3M7.500 12h6"/>',
  shut: '<path d="M6 4l4 4-4 4"/>',
  load: '<path d="M8 2v8M5 7.2l3 3 3-3M2.500 11v2.500h11V11"/>',
  text: '<path d="M3 4V3h10v1M8 3v10M6 13h4"/>',
  canvas: '<rect x="2" y="3" width="12" height="10"/><path d="M4.500 5.500h3v2h-3z"/>',
  overlay: '<rect x="2" y="2" width="8.500" height="8.500"/><rect x="5.500" y="5.500" width="8.500" height="8.500"/>',
  vstack: '<rect x="3" y="2" width="10" height="3"/><rect x="3" y="6.500" width="10" height="3"/><rect x="3" y="11" width="10" height="3"/>',
  hstack: '<rect x="2" y="3" width="3" height="10"/><rect x="6.500" y="3" width="3" height="10"/><rect x="11" y="3" width="3" height="10"/>',
  button: '<rect x="1.800" y="4.500" width="12.400" height="7" rx="2.500"/><path d="M5 8h6"/>',
  image: '<rect x="2" y="3" width="12" height="10"/><path d="M2 11l3.500-3.500 3 3 2-2L14 12"/>',
  color: '<rect x="3" y="3" width="10" height="10" fill="currentColor" fill-opacity=".35"/>',
  slider: '<path d="M2 8h12"/><circle cx="9" cy="8" r="2.200" fill="currentColor"/>',
  wbp: '<path d="M8 1.800L13.500 5v6L8 14.200 2.500 11V5zM2.500 5L8 8l5.500-3M8 8v6"/>',
  size: '<path d="M2 2v12M14 2v12M4 8h8M6 6L4 8l2 2M10 6l2 2-2 2"/>',
  unknown: '<circle cx="8" cy="8" r="6"/><path d="M6.300 6.300a1.700 1.700 0 1 1 2.500 1.500c-.6.3-.8.6-.8 1.200M8 11v.6"/>',
};
export function icon(name: string): SVGSVGElement {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 16 16");
  s.setAttribute("class", "i");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = ICONS[name] ?? ICONS.unknown;
  return s;
}
export const iconOf = (v: View): string =>
  v.kind === "stack" ? (v.vertical ? "vstack" : "hstack") : v.kind === "textbutton" ? "button" : v.kind === "scale" || v.kind === "wrap" || v.kind === "grid" ? "overlay" : v.kind;

const toSrgb = (x: number) => { const c = Math.min(Math.max(x, 0), 1); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); };
export const css = (c: RGB, a = 1): string => `rgba(${c.map(toSrgb).join(",")},${a})`;

/** 2 つ以上から 1 つを選ぶボタンの列 */
export function segments(names: [string, string][], now: () => string, pick: (v: string) => void) {
  const buttons = names.map(([v, l]) => h("button", { class: "seg", click: () => { pick(v); paint(); } }, l));
  const paint = () => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(names[i][0] === now())));
  paint();
  return { el: h("div", { class: "segs" }, ...buttons), paint, buttons };
}
