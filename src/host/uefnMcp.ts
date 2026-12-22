// UEFN の MCP サーバーから Widget Blueprint の配置を読む。使うのは読み取りの機能だけで、プロジェクトは変えない。
import * as http from "node:http";
import { t as tr } from "../core/i18n.ts";
import { get, propsOf, slotPropsOf, umgTree, type Json, type UmgNode } from "../core/umg.ts";
import type { View } from "../core/view.ts";

const WBP_TOOLS = ["UMGEditor.WidgetBlueprintEditorSubsystem", "UMGToolSet.UMGToolSet"]; // 新しい版 → 43.x まで
const ASSETS = "EditorToolset.AssetToolset", OBJECTS = "EditorToolset.ObjectToolset";
export class McpError extends Error {}

/** 同じ中身を何か所にも出すときの写し。部品の番号は別にする */
let seq = -1_000_000;
const fresh = (v: View): View => ({ ...v, id: --seq, kids: v.kids.map((k) => ({ ...k, view: fresh(k.view) })) });

export interface Loaded { view: View; count: number; asset: string }

export class UefnMcp {
  private session: string | undefined;
  private ready = false;
  /** 1 回の取得の中で、同じ Widget Blueprint は 1 度だけ読む */
  private trees = new Map<string, Promise<View | null>>();
  private seq = 1;
  private tools: string | null = null;
  /** プロジェクトにある Widget Blueprint */
  private all: string[] = [];
  /** クラスごとの、読めないと分かった値 */
  private bad = new Map<string, Set<string>>();
  constructor(readonly url: string, private readonly timeout = 30_000) {}

  private post(body: object): Promise<{ text: string; session?: string }> {
    const u = new URL(this.url), data = JSON.stringify(body);
    return new Promise((ok, ng) => {
      const req = http.request(u, {
        method: "POST", timeout: this.timeout,
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "Content-Length": Buffer.byteLength(data), ...(this.session ? { "Mcp-Session-Id": this.session } : {}) },
      }, (res) => {
        const buf: Buffer[] = [];
        res.on("data", (c) => buf.push(c));
        res.on("error", ng);
        res.on("end", () => {
          const text = Buffer.concat(buf).toString("utf8");
          if ((res.statusCode ?? 500) >= 400) ng(new McpError(tr("e.mcp", `HTTP ${res.statusCode} ${text.slice(0, 200)}`)));
          else ok({ text, session: res.headers["mcp-session-id"] as string | undefined });
        });
      });
      req.on("timeout", () => req.destroy(new McpError(tr("e.timeout"))));
      req.on("error", (e) => ng(e instanceof McpError ? e : new McpError(tr("e.refused", this.url))));
      req.end(data);
    });
  }
  private async connect() {
    const r = await this.post({ jsonrpc: "2.0", id: this.seq++, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "verse-widget-preview", version: "1" } } });
    this.session = r.session;
    await this.post({ jsonrpc: "2.0", method: "notifications/initialized" });
    this.ready = true;
  }
  private async call(toolset: string, tool: string, args: object): Promise<Json> {
    if (!this.ready) await this.connect();
    const { text } = await this.post({ jsonrpc: "2.0", id: this.seq++, method: "tools/call", params: { name: "call_tool", arguments: { toolset_name: toolset, tool_name: tool, arguments: args } } });
    const raw = text.trimStart().startsWith("{") ? text : text.split(/\r?\n/).filter((l) => l.startsWith("data:")).pop()?.slice(5) ?? "";
    let msg: { error?: { message?: string }; result?: { isError?: boolean; content?: { type: string; text?: string }[] } };
    try { msg = JSON.parse(raw); } catch { throw new McpError(tr("e.mcp", raw.slice(0, 200))); }
    const body = msg.result?.content?.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n") ?? "";
    if (/running a slow task/i.test(body)) throw new McpError(tr("e.busy"));
    if (msg.error || msg.result?.isError) throw new McpError(tr("e.mcp", (msg.error?.message ?? body).slice(0, 300)));
    let v: Json;
    try { v = JSON.parse(body); } catch { return body; }
    if (v && typeof v === "object" && !Array.isArray(v) && "returnValue" in v) v = v.returnValue;
    if (typeof v === "string" && /^\s*[[{]/.test(v)) try { v = JSON.parse(v); } catch { /* 文字のまま返す */ }
    return v;
  }

  /** プロジェクトの中の Widget Blueprint の道筋 */
  private async list(): Promise<string[]> {
    const roots = await this.call(ASSETS, "GetAssetContentRoots", { contains: "", bWritable: true });
    const folders = [...new Set(Array.isArray(roots) ? roots.filter((r): r is string => typeof r === "string") : [])];
    let last: unknown = null;
    for (const ts of this.tools ? [this.tools] : WBP_TOOLS) {
      const out: string[] = [];
      try {
        for (const folderPath of folders) {
          const r = await this.call(ts, "ListWidgetBlueprints", { folderPath });
          for (const x of Array.isArray(r) ? r : []) { const p = typeof x === "string" ? x : get(x, "refPath"); if (typeof p === "string") out.push(p); }
        }
        this.tools = ts;
        return out;
      } catch (e) { last = e; if (e instanceof McpError && e.message === tr("e.busy")) throw e; }
    }
    throw last instanceof McpError && !/not found|unknown|no tool/i.test(last.message) ? last : new McpError(tr("e.noTool"));
  }
  private async props(refPath: string, cls: string, names: string[]): Promise<Json> {
    const bad = this.bad.get(cls) ?? new Set<string>();
    this.bad.set(cls, bad);
    let want = names.filter((n) => !bad.has(n));
    const read = (properties: string[]) => this.call(OBJECTS, "GetProperties", { instance: { refPath }, properties });
    try { const r = await read(want); if (r && typeof r === "object") return r; } catch (e) {
      if (!(e instanceof McpError) || e.message === tr("e.busy")) throw e;
      // 読めない値の名前が書かれていれば、それを除いてもう一度まとめて読む
      const no = /could not be read: ([\w, ]+)/.exec(e.message)?.[1].split(/,\s*/) ?? [];
      no.forEach((n) => bad.add(n));
      want = want.filter((n) => !bad.has(n));
      if (no.length) try { const r = await read(want); if (r && typeof r === "object") return r; } catch (x) { if (!(x instanceof McpError) || x.message === tr("e.busy")) throw x; }
    }
    // それでも読めなければ 1 つずつ読んで、だめなものを覚える
    const out: { [k: string]: Json } = {};
    for (const n of want) {
      try { const r = await read([n]); if (r && typeof r === "object" && !Array.isArray(r)) Object.assign(out, r); else bad.add(n); } catch { bad.add(n); }
    }
    return out;
  }
  private async once(ref: string, depth: number, total: { n: number }): Promise<View | null> {
    let t = this.trees.get(ref);
    if (!t) this.trees.set(ref, (t = this.tree(ref, depth, total)));
    const v = await t;
    return v && fresh(v);
  }
  private async tree(ref: string, depth: number, total: { n: number }): Promise<View | null> {
    const r = await this.call(this.tools!, "GetWidgets", { widgetBlueprint: { refPath: ref } });
    const list = Array.isArray(r) ? r : get(r, "widgets");
    const path = (v: Json | undefined): string | null => { const p = typeof v === "string" ? v : get(v, "refPath"); return typeof p === "string" && p && p !== "None" ? p : null; };
    const leaf = (p: string) => p.split(/[.:/]/).pop()!;
    const nodes: UmgNode[] = [];
    for (const w of Array.isArray(list) ? list : []) {
      const me = path(get(w, "widget")), clsPath = path(get(w, "widgetClassPath")) ?? "";
      if (!me) continue;
      total.n++;
      const cls = leaf(clsPath), sl = path(get(w, "slot")), parent = path(get(w, "parent")) ?? path(get(w, "namedSlotHost"));
      const upCls = nodes.find((n) => n.name === (parent ? leaf(parent) : ""))?.cls ?? "";
      // クラスの道筋は、末尾に _C が付くことも付かないこともある。プロジェクトの外のもの（UEFN_TextBlock など）は中身を読めない
      const nested = this.all.includes(clsPath.replace(/_C$/, ""));
      const inner = nested && depth < 4 ? await this.once(clsPath.replace(/_C$/, ""), depth + 1, total).catch((e) => { if (e instanceof McpError && e.message === tr("e.busy")) throw e; return null; }) : undefined;
      nodes.push({ name: leaf(me), cls, parent: parent ? leaf(parent) : null, props: await this.props(me, cls, propsOf(nested ? "" : cls.replace(/_C$/, ""))), slotProps: sl ? await this.props(sl, "slot:" + upCls, slotPropsOf(upCls)) : null, inner });
    }
    return umgTree(nodes);
  }

  /** Verse から見えている名前（W_Foo や UI.W_Foo）の配置を取ってくる */
  async load(name: string): Promise<Loaded> {
    this.trees.clear();
    const all = (this.all = await this.list()), want = name.split(".").pop()!.toLowerCase();
    const dir = name.split(".").slice(0, -1).join("/").toLowerCase();
    const hits = all.filter((p) => p.split(/[./]/).pop()!.toLowerCase() === want);
    const ref = hits.find((p) => dir && p.toLowerCase().includes(`/${dir}/`)) ?? hits[0];
    if (!ref) throw new McpError(tr("e.notFound", name, all.length));
    const total = { n: 0 }, view = await this.tree(ref, 0, total);
    if (!view) throw new McpError(tr("e.mcp", "GetWidgets: 0"));
    return { view, count: total.n, asset: ref };
  }
}
