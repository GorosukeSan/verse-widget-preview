// Verse のファイル群を読み、モジュール階層・クラス・関数・参照箇所の表を作る。
import { parse } from "../../parser/verse_parse.ts";
import type { AstNode } from "../../parser/ast.ts";

import { bareType } from "./types.ts";

export type Node = AstNode;

export interface VFile {
  path: string;
  mod: string[]; // フォルダから決まるモジュールの道筋
  source: string;
  root: Node;
  usings: string[];
  error?: string;
  stale: boolean; // 今の文面は構文エラーで、root は直前の正しい版
  defs: Def[];
}

export type DefKind = "class" | "struct" | "interface" | "enum" | "module" | "func" | "var" | "alias";

export interface Param { name: string; type: Node | null; named: boolean; def: Node | null; tuple?: Param[] }

export interface Def {
  kind: DefKind;
  name: string;
  file: VFile;
  mod: string[];
  node: Node; // 定義の全体
  nameNode: Node;
  owner: Def | null; // クラスのメンバーなら、そのクラス
  specs: string[];
  // class / struct / interface
  bases: Node[];
  abstract: boolean;
  members: Def[];
  blocks: Node[];
  typeParams: boolean;
  // enum
  enumValues: string[];
  // func
  params: Param[];
  receiver: Param | null; // 拡張メソッドの (X:t).
  ret: Node | null;
  body: Node | null; // 関数の本体・変数の初期値
  type: Node | null; // 変数の型
  isVar: boolean;
}

/** sig: 型として書かれている（引数・返り値・メンバーの型・基底クラス） */
export interface Ref { file: VFile; node: Node; def: Def; sig: boolean }

const CLASSY = new Set(["class", "struct", "interface", "enum", "module"]);
export const specsOf = (n: Node): string[] =>
  (n.aux ?? []).filter((a) => a.tag === "spec").map((a) => a.children[0]?.text ?? "");

export function paramsOf(clause: Node | undefined): Param[] {
  const out: Param[] = [];
  if (!clause) return out;
  const items = clause.children.flatMap((c) => (c.type === "Where" ? [c.children[0]] : [c]));
  for (const c of items) out.push(...oneParam(c));
  return out;
}

function oneParam(c: Node): Param[] {
  if (c.type === "Where") return oneParam(c.children[0]);
  if (c.type === "Definition") {
    const [p] = oneParam(c.children[0]);
    return p ? [{ ...p, def: c.children[1] ?? null }] : [];
  }
  if (c.type === "TypeSpec") {
    if (c.children.length === 1) return [{ name: "_", type: c.children[0], named: false, def: null }];
    const [l, t] = c.children;
    if (l.type === "PrePostCall" && l.children[0]?.tag === "Option")
      return [{ name: l.children[1]?.text ?? "_", type: t, named: true, def: null }];
    return [{ name: l.text ?? "_", type: t, named: false, def: null }];
  }
  if (c.type === "Parens") return [{ name: "_", type: null, named: false, def: null, tuple: c.children.flatMap(oneParam) }];
  if (c.type === "Identifier") return [{ name: c.text ?? "_", type: null, named: false, def: null }];
  return [{ name: "_", type: c, named: false, def: null }];
}

/** `Definition` / `TypeSpec` を 1 つの定義として読む。式なら null */
export function readDef(node: Node, file: VFile, mod: string[], owner: Def | null): Def | null {
  let lhs: Node, rhs: Node | null;
  if (node.type === "Definition") { lhs = node.children[0]; rhs = node.children[1] ?? null; }
  else if (node.type === "TypeSpec" && node.children.length === 2) { lhs = node; rhs = null; }
  else return null;
  const d: Def = {
    kind: "var", name: "", file, mod, node, nameNode: node, owner, specs: [], bases: [], abstract: false, members: [], blocks: [], typeParams: false,
    enumValues: [], params: [], receiver: null, ret: null, body: rhs, type: null, isVar: false,
  };
  let type: Node | null = null;
  if (lhs.type === "TypeSpec") { type = lhs.children[1] ?? null; lhs = lhs.children[0]; }
  if (lhs.type === "Where") lhs = lhs.children[0];
  if (lhs.type === "Mutation") { d.isVar = true; lhs = lhs.children[0]; }
  if (lhs.type === "Identifier") { d.name = lhs.text ?? ""; d.nameNode = lhs; d.specs = specsOf(lhs); d.type = type; }
  else if (lhs.type === "PrePostCall") {
    const call = lhs.children.find((c) => c.type === "Clause" && (c.tag === "SureCall" || c.tag === "FailCall"));
    const names = lhs.children.filter((c) => c.type === "Identifier");
    const nm = names[names.length - 1];
    if (!nm || !call) return null;
    d.kind = "func"; d.name = nm.text ?? ""; d.nameNode = nm; d.specs = [...specsOf(nm), ...specsOf(lhs)];
    d.params = paramsOf(call); d.ret = bareType(type);
    if (lhs.children[0].type === "Parens") d.receiver = oneParam(lhs.children[0].children[0])[0] ?? null;
  } else return null;
  if (!d.name) return null;

  // 右辺が class / struct / enum / module か
  const r = rhs && rhs.children.length === 1 ? rhs.children[0] : null;
  const mac = r && r.type === "Macro" ? r : null;
  const head = mac?.children[0];
  const word = head?.type === "Identifier" ? head.text! : head?.type === "PrePostCall" ? head.children[0]?.text ?? "" : "";
  if (!type && mac && CLASSY.has(word)) {
    d.typeParams = d.kind === "func";
    d.kind = word as DefKind;
    d.abstract = word === "interface" || [head!, ...head!.children].some((x) => specsOf(x).includes("abstract"));
    const clauses = mac.children.slice(1);
    const of = clauses.find((c) => c.tag === "of");
    d.bases = of?.children ?? [];
    const body = clauses.filter((c) => c !== of).pop();
    const inner = word === "module" ? [...mod, d.name] : mod;
    for (const c of body?.children ?? []) {
      if (word === "enum") { const t = c.type === "Identifier" ? c.text : c.children[0]?.text; if (t) d.enumValues.push(t); continue; }
      if (c.type === "Macro" && c.children[0].text === "block") { d.blocks.push(c.children[c.children.length - 1]); continue; }
      const m = readDef(c, file, inner, word === "module" ? null : d);
      if (m) d.members.push(m);
    }
    d.body = null;
  } else if (!type && d.kind === "var" && !d.isVar && mac && word === "type") d.kind = "alias";
  return d;
}

export class Index {
  files = new Map<string, VFile>();
  byName = new Map<string, Def[]>();
  /** クラス・構造体のメンバーの名前 → 定義 */
  byMember = new Map<string, Def[]>();
  refs = new Map<string, Ref[]>();
  /** 基底の名前 → それを直接継ぐクラス */
  derived = new Map<string, Def[]>();
  /** 返り値の型の名前 → それを返す関数 */
  makers = new Map<string, Def[]>();
  private dirty = true;

  /** rootDir からの相対フォルダがモジュールの道筋になる */
  set(path: string, source: string, mod: string[]): VFile {
    const old = this.files.get(path);
    if (old && old.source === source) return old;
    const ast = parse(source, path);
    const err = ast.diagnostics.find((d) => d.severity === "error");
    const root = err && old ? old.root : ast.root;
    const f: VFile = { path, mod, source, root, usings: [], defs: [], stale: !!err, error: err ? `${err.span?.line}:${err.span?.col} ${err.message}` : undefined };
    for (const n of root.children) {
      if (n.type === "Macro" && n.children[0].text === "using") {
        const t = n.children[1]?.children[0];
        if (t) f.usings.push(t.type === "PathLiteral" ? t.text! : t.type === "Identifier" ? t.text! : t.children.map((c) => c.text ?? "").join("."));
        continue;
      }
      const d = readDef(n, f, mod, null);
      if (d) f.defs.push(d);
    }
    this.files.set(path, f);
    this.dirty = true;
    return f;
  }
  remove(path: string) { if (this.files.delete(path)) this.dirty = true; }

  build() {
    if (!this.dirty) return;
    this.dirty = false;
    this.byName.clear();
    this.byMember.clear();
    this.refs.clear();
    this.derived.clear();
    this.makers.clear();
    const add = (d: Def) => {
      const l = this.byName.get(d.name);
      if (l) l.push(d); else this.byName.set(d.name, [d]);
      for (const b of d.bases) {
        const n = b.type === "Identifier" ? b.text : [...b.children].reverse().find((c) => c.type === "Identifier")?.text;
        if (n) this.derived.set(n, [...(this.derived.get(n) ?? []), d]);
      }
      if (d.kind === "func" && !d.receiver && d.ret?.type === "Identifier") this.makers.set(d.ret.text!, [...(this.makers.get(d.ret.text!) ?? []), d]);
      if (d.kind === "module") d.members.forEach(add);
      else for (const m of d.members) { const l = this.byMember.get(m.name); if (l) l.push(m); else this.byMember.set(m.name, [m]); }
    };
    const walkDef = (d: Def) => {
      if (d.kind === "module" || d.kind === "class" || d.kind === "struct" || d.kind === "interface") { d.members.forEach(walkDef); d.blocks.forEach((b) => walk(b, d, false)); }
      else if (d.body) walk(d.body, d, false);
      const types = [...d.bases, d.type, d.ret, d.receiver?.type, ...d.params.flatMap((p) => [p.type, ...(p.tuple ?? []).map((q) => q.type)])];
      for (const t of types) if (t) walk(t, d, true);
      for (const p of d.params) if (p.def) walk(p.def, d, false);
    };
    const walk = (n: Node, d: Def, sig: boolean) => {
      if (n.type === "Identifier" && n.text) {
        const l = this.refs.get(n.text); const r = { file: d.file, node: n, def: d, sig };
        if (l) l.push(r); else this.refs.set(n.text, [r]);
      }
      for (const c of n.children) walk(c, d, sig);
    };
    for (const f of this.files.values()) for (const d of f.defs) { add(d); walkDef(d); }
  }

  lookup(name: string, from: VFile | null, mod: string[]): Def[] {
    this.build();
    const all = this.byName.get(name);
    if (!all) return [];
    if (all.length === 1) return all;
    let best = -1, out: Def[] = [];
    for (const d of all) {
      let s = 0;
      if (from && d.file === from) s += 1000;
      let k = 0;
      while (k < d.mod.length && k < mod.length && d.mod[k] === mod[k]) k++;
      s += k * 10 + (k === d.mod.length ? 5 : 0);
      const dm = d.mod.join(".");
      if (from?.usings.some((u) => dm === u || dm.endsWith("." + u) || u.endsWith("/" + dm.replace(/\./g, "/")))) s += 500;
      if (s > best) { best = s; out = [d]; } else if (s === best) out.push(d);
    }
    // 同じ名前の関数は、別のファイルのオーバーロードも候補に残す
    if (out[0]?.kind === "func") for (const d of all) if (d.kind === "func" && !out.includes(d)) out.push(d);
    return out;
  }
}

/** 位置（1 始まり）を含む、いちばん内側のノードまでの道筋 */
export function pathAt(root: Node, line: number, col: number): Node[] {
  const out: Node[] = [];
  const has = (n: Node) => {
    const s = n.span; if (!s) return false;
    return (line > s.line || (line === s.line && col >= s.col)) && (line < s.endLine || (line === s.endLine && col <= s.endCol));
  };
  let cur: Node | undefined = root;
  while (cur) {
    out.push(cur);
    const kids: Node[] = [...(cur.aux ?? []), ...cur.children].filter(has);
    // 境目では、Identifier を優先し、次に後ろの方を選ぶ
    cur = kids.find((k) => k.type === "Identifier") ?? kids[kids.length - 1];
  }
  return out;
}

export function defAt(file: VFile, line: number, col: number): Def[] {
  const out: Def[] = [];
  const has = (n: Node) => !!n.span && (line > n.span.line || (line === n.span.line && col >= n.span.col)) && (line < n.span.endLine || (line === n.span.endLine && col <= n.span.endCol));
  let list = file.defs;
  for (;;) {
    const d = list.find((x) => has(x.node));
    if (!d) return out;
    out.push(d);
    list = d.members;
  }
}
