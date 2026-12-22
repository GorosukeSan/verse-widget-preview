// プレビューの画面。配置の計算（layout）はここで行い、絶対座標の要素として描く。
import { LANGS, setLang, t as tr } from "../core/i18n.ts";
import { lineHeight, measure } from "../core/metrics.ts";
import { setSkins, skinOf, type Skin, type Skins } from "../core/skins.ts";
import type { Result } from "../core/query.ts";
import { buttonText, layout, naturalSize, shows, sizeOfText, type Box, type TextStyle, type View } from "../core/view.ts";
import type { ToHost, ToView, WbpState } from "../host/messages.ts";
import { css, h, icon, iconOf, segments } from "./dom.ts";
import { openImage, thumb, toSkin, toWide } from "./background.ts";
import { actionPanel } from "./actions.ts";
import { skinPanel } from "./skins.ts";
import { valueEditor } from "./values.ts";

declare function acquireVsCodeApi(): { postMessage(m: ToHost): void; getState(): unknown; setState(s: unknown): void };
const vs = acquireVsCodeApi();
const send = (m: ToHost) => vs.postMessage(m);
const want = document.body.dataset.want ?? "auto";
setLang(LANGS.includes(want) ? want : document.body.dataset.lang ?? "en");

// ---- 状態 ----
let res: Result | null = null, boxes: Box[] = [], sel: number | null = null, hover: number | null = null;
let skins: Skins = {}, skinImages: Record<string, string> = {};
let images: Record<string, string> = {}, wbp: Record<string, WbpState> = {}, pinned = false, time = 0, players = 1, who = 1, font = "";
const saved = (vs.getState() ?? {}) as { screen?: boolean; bg?: string; tab?: string; ghost?: boolean; touch?: boolean };
const ui = { screen: saved.screen ?? false, bg: saved.bg ?? "dark", tab: saved.tab ?? "props", ghost: saved.ghost ?? false, touch: saved.touch ?? false };
const keep = () => vs.setState(ui);
/** いま見ているもの。変更がどれに対するものかを伝える */
const of = () => res?.key ?? "";
const closed = new Set<number>();
let delay = 0;
const later = (f: () => void) => { clearTimeout(delay); delay = window.setTimeout(f, 120); };

// ---- 骨組み（大きさは状態で変えない） ----
const title = h("div", { class: "title" }), status = h("div", { class: "status", role: "status" });
const ctxSel = h("select", { class: "ctx", title: tr("u.context"), "aria-label": tr("u.context"), change: () => send({ type: "context", id: ctxSel.value, of: of() }) });
const crowdSel = h("select", { class: "crowd", title: tr("u.players"), "aria-label": tr("u.players"), change: () => { const [players, who] = crowdSel.value.split("/").map(Number); send({ type: "players", players, who, of: of() }); } },
  ...[["1/1", tr("u.alone")], ["2/1", tr("u.ofTwo", 1)], ["2/2", tr("u.ofTwo", 2)]].map(([value, label]) => h("option", { value }, label)));
const tool = (ic: string, label: string, f: () => void) => h("button", { class: "ib", title: label, "aria-label": label, click: f }, icon(ic));
const pinB = tool("pin", tr("u.pin"), () => send({ type: "pin", on: !pinned }));
const touchB = tool("touch", tr("s.touch"), () => { ui.touch = !ui.touch; keep(); paintTouch(); if (ui.touch) { ui.tab = "act"; tabs.paint(); drawDetail(); } });
function paintTouch() { touchB.setAttribute("aria-pressed", String(ui.touch)); stage.classList.toggle("touch", ui.touch); }
const eyeB = tool("eye", tr("u.ghost"), () => { ui.ghost = !ui.ghost; keep(); draw(); });
const undoB = tool("undo", tr("u.reset"), () => send({ type: "reset" }));
const where = segments([["only", tr("u.only")], ["screen", tr("u.screen")]], () => (inScreen() ? "screen" : "only"), (v) => { ui.screen = v === "screen"; keep(); draw(); });
const bgSel = h("select", { class: "bg", title: tr("u.bg"), "aria-label": tr("u.bg"), change: () => { if (bgSel.value === "image" && !bgImage) { bgSel.value = ui.bg; pickB.click(); } else setBg(bgSel.value); } },
  ...[["dark", "u.bgDark"], ["light", "u.bgLight"], ["check", "u.bgCheck"], ["image", "u.bgImage"]].map(([v, k]) => h("option", { value: v }, tr(k))));
bgSel.value = ui.bg;
// 背景の画像。ゲーム画面の写真などを 16:9 に切り抜いて、部品の後ろに敷く
let bgImage = "";
const setBg = (v: string) => { ui.bg = bgSel.value = v; keep(); stage.dataset.bg = v; fit(); };
async function useImage(f: Blob) {
  try { bgImage = await toWide(f); } catch { status.textContent = tr("u.badImage"); return; }
  setBg("image");
  send({ type: "background", data: bgImage });
}
const file = h("input", { type: "file", accept: "image/*", class: "file", tabindex: -1, "aria-hidden": "true", change: () => { const f = file.files?.[0]; file.value = ""; if (f) void useImage(f); } });
const pickB = tool("image", tr("u.setBg"), () => file.click());
window.addEventListener("paste", (e) => { const f = /^(input|textarea)$/i.test((e.target as Element | null)?.tagName ?? "") ? null : openImage(e.clipboardData); if (f) { e.preventDefault(); void useImage(f); } });
const timeText = h("span", { class: "sec" });
const timeR = h("input", { type: "range", min: 0, max: 10, step: 0.1, value: 0, "aria-label": tr("u.time"), input: () => {
  timeText.textContent = tr("u.sec", Number(timeR.value).toFixed(1));
  later(() => send({ type: "time", value: Number(timeR.value), of: of() }));
} });
const timeBox = h("label", { class: "time none" }, h("span", {}, tr("u.time")), timeR, timeText);
const canvas = h("div", { class: "screen" }), marks = h("div", { class: "marks" }), back = h("div", { class: "back" }), stage = h("div", { class: "stage" }, back, canvas, marks);
stage.dataset.bg = ui.bg;
const tree = h("div", { class: "tree", role: "tree", tabindex: 0, "aria-label": tr("u.tree") }), detail = h("div", { class: "detail" });
const tabs = segments([["props", tr("u.props")], ["assume", tr("u.assume")], ["samples", tr("u.samples")], ["act", tr("s.tab")]], () => ui.tab, (v) => { ui.tab = v; keep(); drawDetail(); });
document.getElementById("app")!.append(
  h("header", {},
    h("div", { class: "row" }, title, h("div", { class: "tools" }, touchB, eyeB, undoB, tool("refresh", tr("u.refresh"), () => send({ type: "refresh" })), pinB)),
    h("div", { class: "row" }, ctxSel, crowdSel, where.el, h("div", { class: "bgs" }, bgSel, pickB, file)), h("div", { class: "row" }, timeBox)),
  stage, status,
  h("main", {}, h("section", {}, h("h2", {}, tr("u.tree")), tree), h("section", {}, tabs.el, detail)),
);

paintTouch();

// ---- 描く ----
function hasScreen(): boolean { return !!res?.items.some((i) => i.screen); }
function inScreen(): boolean { return ui.screen && hasScreen(); }
/** 隠れている部品も薄く見せているか。何も見えないときは自動でそうする */
let ghost = false;
let roots: { view: View; x: number; y: number; w: number; h: number }[] = [], full: [number, number] = [1920, 1080];

function arrange() {
  roots = [];
  boxes = [];
  if (!res) return;
  const list = inScreen() ? [...new Map(res.items.flatMap((i) => (i.screen ? [[i.screen.id, i.screen] as const] : []))).values()] : res.items.map((i) => i.view);
  if (list.every((v) => v.kind === "canvas")) { // 画面いっぱいのものは重ねる
    full = [1920, 1080];
    roots = list.map((view) => ({ view, x: 0, y: 0, w: 1920, h: 1080 }));
  } else { // 部品がいくつかあるときは縦に並べる
    let y = 0, w = 0;
    for (const view of list) { const [a, b] = naturalSize(view, measure); roots.push({ view, x: 0, y, w: a, h: b }); y += b + 24; w = Math.max(w, a); }
    full = [w, y - 24];
  }
  for (const r of roots) for (const b of layout(r.view, r.w, r.h, measure)) boxes.push({ ...b, x: b.x + r.x, y: b.y + r.y });
}

const FACE = '"Segoe UI Black","Arial Black","Noto Sans JP","Yu Gothic UI",sans-serif';
const family = () => (font ? `"${font.replace(/["\\;]/g, "")}",${FACE}` : FACE);
const pen = document.createElement("canvas").getContext("2d")!;
/** 1 行の文字。実機の幅 w に合うように横へ伸び縮みさせる */
function line(s: string, w: number, x: number, y: number, size: number, style = ""): HTMLElement {
  pen.font = `900 ${size}px ${family()}`;
  const real = pen.measureText(s).width || 1, lh = lineHeight(size);
  return h("div", { class: "line", style: `left:${x}px;top:${y}px;height:${lh}px;line-height:${lh}px;font-size:${size}px;transform:scaleX(${w / real});${style}` }, s);
}
const textStyle = (t: TextStyle): string =>
  `color:${css(t.color, t.opacity)};` + (t.shadow ? `text-shadow:${t.shadow.x}px ${t.shadow.y}px 0 ${css(t.shadow.color, t.shadow.opacity)};` : "") +
  (t.outline ? `-webkit-text-stroke:${t.outline * 2}px ${css(t.outlineColor)};paint-order:stroke fill;` : "");

/** 設定で決めた下地（色・枠・画像）。何も決めていなければ null */
function plate(k: Skin, b: Box, back: string | undefined): HTMLElement | null {
  const src = skinImages[k.image ?? ""], edge = k.border ?? 0;
  if (!src && !back && !edge) return null;
  const st = [back && !src ? `background:${back}` : "", edge ? `box-shadow:inset 0 0 0 ${edge}px ${k.borderColor ?? "#000000"}` : "", k.radius ? `border-radius:${Math.min(k.radius, b.h / 2)}px` : ""];
  if (src && k.slice) st.push(`border-style:solid;border-width:${Math.min(k.slice, b.h / 2, b.w / 2)}px;border-image:url("${src}") ${k.slice} fill / ${Math.min(k.slice, b.h / 2, b.w / 2)}px stretch`);
  else if (src) st.push(`background:url("${src}") 0 0 / 100% 100% no-repeat`);
  return h("i", { class: "plate", style: st.filter(Boolean).join(";") });
}

/** data URI の PNG・JPEG の大きさ（頭の部分だけ読む） */
const sizes = new Map<string, [number, number] | null>();
function pictureSize(uri: string): [number, number] | null {
  if (sizes.has(uri)) return sizes.get(uri)!;
  let out: [number, number] | null = null;
  try {
    const bin = atob(uri.slice(uri.indexOf(",") + 1, uri.indexOf(",") + 1 + 65536 - (65536 % 4)));
    const at = (i: number) => bin.charCodeAt(i), u16 = (i: number) => (at(i) << 8) | at(i + 1);
    if (bin.startsWith("\x89PNG")) out = [(u16(16) << 16) | u16(18), (u16(20) << 16) | u16(22)];
    else for (let i = 2; i + 9 < bin.length; ) {
      if (at(i) !== 0xff) break;
      const mk = at(i + 1);
      if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) { out = [u16(i + 7), u16(i + 5)]; break; }
      i += 2 + u16(i + 2);
    }
  } catch { out = null; }
  sizes.set(uri, out && out[0] > 0 && out[1] > 0 ? out : null);
  return sizes.get(uri)!;
}

function drawBox(b: Box): HTMLElement | null {
  const v = b.view;
  if (ghost && v.kind === "text" && !v.text!.text.trim()) return h("div", { class: "w ghost-text", style: `left:${b.x + b.w / 2}px;top:${b.y}px;height:${b.h}px;font-size:${Math.max(b.h * 0.6, 14)}px` }, v.label || v.cls);
  if ((b.hidden && !ghost) || b.w <= 0 || b.h <= 0) return null;
  const e = h("div", { class: `w k-${v.kind}`, style: `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;opacity:${b.opacity};z-index:${b.layer}` });
  const faint = ghost && (b.hidden || b.opacity < 0.02 || (v.kind === "color" && (v.alpha ?? 1) < 0.02) || (v.kind === "text" && v.text!.opacity < 0.02));
  if (faint) { e.classList.add("ghost"); e.style.opacity = ""; }
  if (v.rounded) e.style.borderRadius = Math.min(v.rounded, b.h / 2) + "px";
  if (v.kind === "color" || (v.fillBack && !v.image)) e.style.background = css(v.color ?? [0, 0, 0], faint ? Math.max(v.alpha ?? 0, 0.3) : v.alpha ?? 0);
  else if (v.material && !images[v.image ?? ""]) { // 設定で決めた見た目。無ければ仮の見た目に名前を出す（UI 用でないマテリアルは、白い絵として下で描く）
    const p = plate(skinOf(v), b, skinOf(v).background);
    if (p) e.append(p);
    else { e.classList.add("ph", "mat"); if (b.w > 60 && b.h > 18) e.append(h("span", {}, v.image || v.cls)); }
    if (v.tint?.some((x) => x < 0.999)) e.style.backgroundColor = css(v.tint, 0.7);
    e.style.opacity = String(b.opacity * (v.alpha ?? 1));
  } else if (v.kind === "image" || v.fillBack) {
    const src = images[v.image ?? ""];
    if (src) {
      // Repeat の向きは、絵の元の大きさで左上から敷き詰める（見本の絵の大きさを元の大きさとみなす）
      const [nw, nh] = v.tile ? pictureSize(src) ?? [b.w, b.h] : [b.w, b.h];
      const size = `${v.tile?.[0] ? nw + "px" : "100%"} ${v.tile?.[1] ? nh + "px" : "100%"}`, rep = `${v.tile?.[0] ? "repeat" : "no-repeat"} ${v.tile?.[1] ? "repeat" : "no-repeat"}`;
      e.style.backgroundImage = `url("${src}")`;
      e.style.backgroundSize = size; e.style.backgroundRepeat = rep;
      if (v.tint?.some((x) => x < 0.999)) { // 色を掛ける。透けている所には色を付けない
        e.style.maskImage = e.style.backgroundImage; e.style.maskSize = size; e.style.maskRepeat = rep; e.style.backgroundColor = css(v.tint); e.style.backgroundBlendMode = "multiply"; }
      e.style.opacity = String(b.opacity * (v.alpha ?? 1));
    } else {
      e.classList.add("ph");
      if (v.tint?.some((x) => x < 0.999)) e.style.backgroundColor = css(v.tint, 0.7); // 絵が無くても、掛ける色だけは分かる
      if (b.w > 60 && b.h > 18) e.append(h("span", {}, v.image || v.cls));
    }
  } else if (v.kind === "text") {
    const t = v.text!, size = sizeOfText(t), st = textStyle(faint ? { ...t, opacity: Math.max(t.opacity, 0.8) } : t);
    (b.lines ?? []).forEach((l, i) => e.append(line(l.text, l.w, t.justify === "Right" ? b.w - l.w : t.justify === "Center" ? (b.w - l.w) / 2 : 0, i * lineHeight(size), size, st)));
  } else if (v.kind === "textbutton") {
    const k = skinOf(v), s = buttonText(v), size = k.textSize!, w = measure(s, size), p = plate(k, b, b.enabled ? k.background : k.disabledBackground);
    if (p) { if (!b.enabled && skinImages[k.image ?? ""]) p.style.opacity = ".5"; e.append(p); }
    // 文字は左右の余白の内側に置く。入りきらないときは左に寄せ、はみ出した所は切る（実機と同じ）
    const pad = Math.min(k.paddingX ?? 0, b.w / 2), room = b.w - pad * 2;
    const inner = h("i", { class: "bar", style: `left:${pad}px;top:0;width:${room}px;height:100%;overflow:hidden` });
    inner.append(line(s, w, w <= room ? (room - w) / 2 : 0, (b.h - lineHeight(size)) / 2, size, `color:${b.enabled ? k.color : k.disabledColor}`));
    e.append(inner);
  } else if (v.kind === "slider") {
    // 棒はもらった高さに合わせず、決まった高さで上に寄せて描く（実機の slider_regular も枠より高ければはみ出す）
    const k = skinOf(v), at = Math.min(Math.max(v.value ?? 0, 0), 1), area = Math.min(k.height ?? b.h, Math.max(b.h, k.height ?? 0)), t = Math.min(k.thickness!, area), n = k.knob ?? 0;
    const round = n >= t ? t / 2 : 0, bar = `top:${(area - t) / 2}px;height:${t}px;border-radius:${round}px;`;
    e.append(h("i", { class: "bar", style: `${bar}width:100%;background:${k.track}` }), h("i", { class: "bar", style: `${bar}width:${at * 100}%;background:${v.color ? css(v.color) : k.fill}` }));
    if (n >= t) e.append(h("i", { class: "bar", style: `left:${(b.w - n) * at}px;top:${(area - n) / 2}px;width:${n}px;height:${n}px;border-radius:50%;background:${k.knobColor}` }));
    else if (n > 0) e.append(h("i", { class: "bar", style: `left:${Math.max(b.w * at - n, 0)}px;${bar}width:${n}px;background:${k.knobColor}` }));
    if (k.textSize && v.amount !== undefined) {
      const s = String(Number(v.amount.toFixed(2))), size = k.textSize, w = measure(s, size);
      e.append(line(s, w, (b.w - w) / 2, (area - lineHeight(size)) / 2, size, `color:${k.color ?? "#ffffff"}`));
    }
  } else if ((v.kind === "wbp" || v.kind === "unknown") && !v.kids.length) {
    const k = skinOf(v), p = plate(k, b, k.background);
    if (p) { e.append(p); return e; } // 見た目を決めてあるものは、それだけを出す
    e.classList.add("ph");
    e.append(h("span", {}, v.label));
    if (v.kind === "wbp") e.append(loadButton(v));
  } else return null;
  return e;
}
function loadButton(v: View): HTMLElement {
  const s = wbp[v.asset ?? ""];
  return h("button", { class: "load", disabled: s?.state === "loading", click: (e) => { e.stopPropagation(); send({ type: "load", asset: v.asset! }); } },
    icon("load"), h("span", {}, tr(s?.state === "ok" ? "u.reload" : "u.load")));
}

function say(extra: string) {
  if (!res) return;
  status.textContent = [...res.stale.map((s) => tr("u.stale", s)), ...res.warnings, extra].filter(Boolean).join("  ");
  status.title = status.textContent;
  status.classList.remove("busy");
}
let scale = 1;
function fit() {
  const W = stage.clientWidth, H = stage.clientHeight;
  scale = Math.max(Math.min((W - 24) / full[0], (H - 24) / full[1], 1.5), 0.02);
  const x = (W - full[0] * scale) / 2, y = (H - full[1] * scale) / 2;
  canvas.style.cssText = `width:${full[0]}px;height:${full[1]}px;transform:translate(${x}px,${y}px) scale(${scale})`;
  canvas.style.fontFamily = family();
  // 画面全体を見ているときは画面にぴったり、部品だけのときは枠いっぱいに敷く
  const image = ui.bg === "image" && bgImage ? `url("${bgImage}")` : "", wide = full[0] === 1920 && full[1] === 1080;
  back.style.cssText = !image ? "display:none" : (wide ? `left:${x}px;top:${y}px;width:${full[0] * scale}px;height:${full[1] * scale}px;` : "inset:0;") + `background-image:${image}`;
  marks.style.cssText = `transform:translate(${x}px,${y}px)`;
  drawMarks();
}
function drawMarks() {
  const focus = inScreen() && sel === null ? res!.items.map((i) => i.view.id) : [];
  marks.replaceChildren(...boxes.flatMap((b) => {
    const c = b.view.id === sel ? "sel" : b.view.id === hover ? "hov" : focus.includes(b.view.id) ? "foc" : "";
    return c ? [h("div", { class: "mark " + c, style: `left:${b.x * scale}px;top:${b.y * scale}px;width:${b.w * scale}px;height:${b.h * scale}px` })] : [];
  }));
}
/** 部品の絵だけを描き直す */
const paint = () => { canvas.replaceChildren(...boxes.map(drawBox).filter((x): x is HTMLElement => !!x)); fit(); };
function draw() {
  arrange();
  const blank = !!roots.length && !roots.some((r) => shows(r.view));
  ghost = ui.ghost || blank;
  eyeB.setAttribute("aria-pressed", String(ghost));
  say(blank ? tr("u.ghostAuto") : "");
  paint();
  where.buttons[1].disabled = !hasScreen();
  where.paint();
  fit();
  drawTree();
  refreshDetail();
}

/** その場所でいちばん上にある、見えている部品 */
const FRAMES = new Set(["canvas", "overlay", "stack", "size", "scale", "wrap", "grid", "button"]);
function hit(e: MouseEvent): Box | null {
  const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
  const at = boxes.filter((b) => (!b.hidden || ghost) && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  const solid = at.filter((b) => !FRAMES.has(b.view.kind) && !(b.view.kind === "color" && !b.view.alpha));
  return solid[solid.length - 1] ?? at[at.length - 1] ?? null;
}
const setHover = (id: number | null) => { if (id !== hover) { hover = id; drawMarks(); } };
stage.addEventListener("mousemove", (e) => setHover(hit(e)?.view.id ?? null));
stage.addEventListener("mouseleave", () => setHover(null));
/** 「さわる」のときに、その場所で押せるボタン */
function buttonAt(e: MouseEvent): Box | null {
  const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
  return boxes.filter((b) => !b.hidden && (b.view.kind === "button" || b.view.kind === "textbutton") && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h).pop() ?? null;
}
stage.addEventListener("click", (e) => {
  const b = ui.touch ? buttonAt(e) : null;
  if (!b) return select(hit(e)?.view.id ?? null, true);
  const ev = res!.actions.events.find((x) => x.view === b.view.id && x.name === "OnClick");
  if (!b.enabled) say(tr("s.off")); else if (ev) panel.fire(ev); else say(tr("s.deaf"));
});
stage.addEventListener("dblclick", (e) => { const l = hit(e)?.view.loc; if (l) send({ type: "open", loc: l }); });
new ResizeObserver(fit).observe(stage);

// ---- 構成 ----
function find(l: View[], id: number | null): View | null {
  for (const v of l) { if (v.id === id) return v; const x = find(v.kids.map((k) => k.view), id); if (x) return x; }
  return null;
}
const selected = () => find(roots.map((r) => r.view), sel);
function select(id: number | null, scroll: boolean) {
  sel = id;
  if (id !== null) for (const r of roots) reveal(r.view, id);
  drawMarks();
  drawTree();
  drawDetail();
  if (scroll) tree.querySelector(".on")?.scrollIntoView({ block: "nearest" });
}
function reveal(v: View, id: number): boolean {
  if (v.id === id) return true;
  if (!v.kids.some((k) => reveal(k.view, id))) return false;
  closed.delete(v.id);
  return true;
}
function drawTree() {
  const out: HTMLElement[] = [], box = new Map(boxes.map((b) => [b.view, b]));
  const row = (v: View, d: number) => {
    const shut = closed.has(v.id), off = v.vis !== "Visible" || box.get(v)?.hidden;
    const fold = (e: Event) => { e.stopPropagation(); if (shut) closed.delete(v.id); else closed.add(v.id); drawTree(); };
    out.push(h("div", {
      class: `node${v.id === sel ? " on" : ""}${off ? " off" : ""}`, role: "treeitem", "aria-selected": String(v.id === sel), "aria-expanded": v.kids.length ? String(!shut) : undefined, style: `padding-left:${d * 12 + 4}px`,
      click: () => select(v.id, false), dblclick: () => v.loc && send({ type: "open", loc: v.loc }), mouseenter: () => setHover(v.id), mouseleave: () => setHover(null),
    },
      h("button", { class: "tw", tabindex: -1, "aria-hidden": "true", style: v.kids.length ? "" : "visibility:hidden", click: fold }, icon(shut ? "shut" : "open")),
      icon(iconOf(v)), h("span", { class: "cls" }, v.cls), v.label && v.label !== v.cls ? h("span", { class: "lab" }, v.label) : null));
    if (!shut) v.kids.forEach((k) => row(k.view, d + 1));
  };
  roots.forEach((r) => row(r.view, 0));
  tree.replaceChildren(...out);
}
tree.addEventListener("keydown", (e) => {
  const order: number[] = [];
  const walk = (v: View) => { order.push(v.id); if (!closed.has(v.id)) v.kids.forEach((k) => walk(k.view)); };
  roots.forEach((r) => walk(r.view));
  const i = order.indexOf(sel ?? NaN);
  if (e.key === "ArrowDown") select(order[Math.min(i + 1, order.length - 1)] ?? null, true);
  else if (e.key === "ArrowUp") select(order[Math.max(i - 1, 0)] ?? null, true);
  else if (e.key === "ArrowLeft" && sel !== null) { closed.add(sel); drawTree(); }
  else if (e.key === "ArrowRight" && sel !== null) { closed.delete(sel); drawTree(); }
  else if (e.key === "Enter") { const l = selected()?.loc; if (l) send({ type: "open", loc: l }); }
  else return;
  e.preventDefault();
});

// ---- 右下の欄 ----
type Place = { file: string; line: number; col: number };
const link = (l: Place) => h("button", { class: "link", title: tr("u.jump"), click: () => send({ type: "open", loc: l }) }, `${l.file.split(/[\\/]/).pop()}:${l.line}`);
const help = (text: string, warn = false) => h("p", { class: "help" + (warn ? " warn" : "") }, text);

function assumptions(): Node[] {
  const l = res?.assumptions ?? [];
  return [help(tr(l.length ? "u.assumeHelp" : "u.noAssume")), ...l.map((a) => h("div", { class: "card" },
    h("div", { class: "cr" }, h("code", {}, a.text || "…"), link(a.loc)),
    a.kind === "if"
      ? h("select", { "aria-label": a.text, change: (e) => send({ type: "choice", key: a.key, value: e.target.value === "1", of: of() }) }, ...[1, 0].map((x) => h("option", { value: x, selected: !!x === a.value }, tr(x ? "u.yes" : "u.no"))))
      : h("input", { type: "number", min: 0, max: 50, value: Number(a.value), "aria-label": a.text, change: (e) => send({ type: "choice", key: a.key, value: Math.min(Math.max(Math.round(Number(e.target.value) || 0), 0), 50), of: of() }) })))];
}
const editor = valueEditor((key, text) => send({ type: "sample", key, text, of: of() }), link);
const panel = actionPanel({
  steps: (steps) => send({ type: "steps", steps, context: res?.context ?? "", of: of() }), link,
  field: (name, p, id, done) => editor.row(name, p, id, 0, done),
  redraw: () => drawDetail(), hover: (id) => setHover(id),
});
const skinHost = {
  change(cls: string, patch: { [K in keyof Skin]?: Skin[K] | null }, done: boolean) {
    if (done) return send({ type: "skin", cls, patch });
    setSkins({ ...skins, [cls]: { ...skins[cls], ...(patch as Skin) } }); // 色を選んでいる途中は、絵だけを変える
    arrange();
    paint();
  },
  image: (cls: string, f: File) => void toSkin(f).then((data) => send({ type: "skinImage", cls, data }), () => { status.textContent = tr("u.badImage"); }),
  clear: (cls: string) => send({ type: "skin", cls, patch: null }),
  settings: () => send({ type: "settings" }),
};
function props(): Node[] {
  const v = selected();
  if (!v) return [help(tr("u.noSel"))];
  const b = boxes.find((x) => x.view === v), out: Node[] = [];
  out.push(h("div", { class: "cr" }, h("code", { class: "big" }, v.cls), b ? h("span", { class: "dim" }, `${Math.round(b.x)}, ${Math.round(b.y)}  ${Math.round(b.w)} × ${Math.round(b.h)}`) : null));
  if (v.note) out.push(help(v.note, true));
  if (v.kind === "wbp") { const s = wbp[v.asset ?? ""]; out.push(help(s?.text ?? tr("u.wbp"), s?.state === "error"), loadButton(v)); }
  if (v.loc) out.push(h("div", { class: "kv" }, h("span", {}, tr("u.made")), link(v.loc)));
  if (v.stack.length) out.push(h("div", { class: "kv" }, h("span", {}, tr("u.calledFrom")), h("span", { class: "links" }, ...v.stack.slice(0, 4).map(link))));
  out.push(...skinPanel(v, skinHost));
  out.push(h("div", { class: "table" }, ...v.props.map((p) => h("div", { class: "kv" + (p.set ? "" : " def") },
    h("span", { title: p.name }, p.name), h("span", { class: "val", title: p.value }, p.value), p.src ? link(p.src) : h("span", { class: "dim" }, v.loc ? tr("u.def") : "")))));
  return out;
}
function drawDetail() { const back = editor.remember(detail); detail.replaceChildren(...(ui.tab === "assume" ? assumptions() : ui.tab === "samples" ? editor.draw(res?.samples ?? [], res?.key ?? "") : ui.tab === "act" ? (res ? panel.draw(res.actions, res.key, selected()) : []) : props())); back(); }

/** 計算の結果が届いたとき。文字を打っている途中なら、打ち終わるまで待つ（日本語の変換も途中で消さない） */
let waiting = false;
function refreshDetail() { if (editor.typing(detail)) waiting = true; else { waiting = false; drawDetail(); } }
detail.addEventListener("focusout", () => setTimeout(() => { if (waiting) refreshDetail(); }, 0));

// ---- 受け取る ----
function trail(id: number): number[] | null {
  const walk = (v: View, p: number[]): number[] | null => (v.id === id ? p : v.kids.reduce<number[] | null>((a, k, i) => a ?? walk(k.view, [...p, i]), null));
  return roots.reduce<number[] | null>((a, r, i) => a ?? walk(r.view, [i]), null);
}
function paintPin() {
  const text = tr(pinned ? "u.unpin" : "u.pin");
  pinB.title = text;
  pinB.setAttribute("aria-label", text);
  pinB.setAttribute("aria-pressed", String(pinned));
}
function show(m: Extract<ToView, { type: "result" }>) {
  const same = res?.key === m.result.key;
  // 同じものを計算し直したときは、選んでいる部品を木の中の位置で引き継ぐ
  const path = same && sel !== null ? trail(sel) : null;
  const r = (res = m.result);
  ({ wbp, pinned, time, players, who } = m);
  panel.take(r.actions, r.key);
  if (!same) { // 子がとても多いもの（背景の帯など）は、最初は畳んでおく
    closed.clear();
    const fold = (v: View) => { if (v.kids.length > 20) closed.add(v.id); v.kids.forEach((k) => fold(k.view)); };
    for (const i of r.items) { i.view.kids.forEach((k) => fold(k.view)); i.screen?.kids.forEach((k) => fold(k.view)); }
  }
  sel = null;
  title.replaceChildren(h("b", {}, r.title), h("span", { class: "dim" }, r.kind + (r.items.length > 1 ? `  ${tr("u.items", r.items.length)}` : "")));
  ctxSel.replaceChildren(...r.contexts.map((c) => h("option", { value: c.id, selected: c.id === r.context }, c.label + (c.detail ? `  (${c.detail})` : ""))));
  paintPin();
  undoB.disabled = !m.changed;
  timeBox.classList.toggle("none", !r.waited && !time);
  crowdSel.value = `${players}/${who}`;
  if (document.activeElement !== timeR) timeR.value = String(time);
  timeText.textContent = tr("u.sec", time.toFixed(1));
  tabs.buttons[1].textContent = `${tr("u.assume")} (${r.assumptions.length})`;
  tabs.buttons[2].textContent = `${tr("u.samples")} (${r.samples.length})`;
  tabs.buttons[3].textContent = tr("s.tab") + (r.actions.done.length ? ` (${r.actions.done.length})` : "");
  arrange();
  const v = path?.reduce<View | undefined>((a, i, n) => (n ? a?.kids[i]?.view : roots[i]?.view), undefined);
  if (v) { sel = v.id; for (const x of roots) reveal(x.view, v.id); }
  draw();
}
window.addEventListener("message", (ev: MessageEvent<ToView>) => {
  const m = ev.data;
  if (m.type === "config") { font = m.font; if (res) paint(); }
  else if (m.type === "skins") { skins = m.skins; skinImages = m.images; setSkins(skins); if (res) draw(); if (m.missing.length) say(tr("k.missing", m.missing.join(", "))); }
  else if (m.type === "images") void Promise.all(Object.entries(m.images).map(async ([k, v]) => [k, await thumb(v)])).then((l) => { images = { ...images, ...Object.fromEntries(l) }; if (res) paint(); });
  else if (m.type === "status") { status.textContent = m.text; status.classList.toggle("busy", m.busy); if (m.pinned !== undefined) { pinned = m.pinned; paintPin(); } if (!res) title.textContent = tr("u.title"); }
  else if (m.type === "background") { bgImage = m.data; if (!bgImage) { if (ui.bg === "image") setBg("dark"); } else if (!saved.bg) setBg("image"); else fit(); }
  else if (m.type === "result") show(m);
});
send({ type: "ready" });
