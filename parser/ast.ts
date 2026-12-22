// VST-like node model and the verse-ast/1 JSON writer.

/** Clause forms that matter for output (aux holders). */
export const FORM_NONE = 0;
export const FORM_SYNTHETIC = 1;
export const FORM_NO_SEMI = 2;
export const FORM_HAS_SEMI = 3;
export const FORM_PREPEND = 4; // @attr holder
export const FORM_APPEND = 5; // <spec> holder

export interface Node {
  type: string;
  tag: number; // raw VST tag; its meaning depends on the parent
  text?: string;
  s: number; // raw span start (code-point offset), -1 = invalid
  e: number; // raw span end (exclusive)
  children: Node[];
  aux: Node[] | null; // attribute / specifier holder clauses
  form: number;
}

export function mk(type: string, s: number, e: number, children: Node[] = [], text?: string): Node {
  const n: Node = { type, tag: 0, s, e, children, aux: null, form: FORM_NONE };
  if (text !== undefined) n.text = text;
  return n;
}

/** Union of two raw spans (SLocus |=). */
export function combine(n: Node, s: number, e: number): void {
  if (n.s < 0) { n.s = s; n.e = e; return; }
  if (s < n.s) n.s = s;
  if (e > n.e) n.e = e;
}

export interface Span { line: number; col: number; endLine: number; endCol: number }
export interface Diagnostic { code: string; severity: string; message: string; span: Span | null }
export interface AstNode {
  type: string;
  tag?: string;
  text?: string;
  span: Span | null;
  aux?: AstNode[];
  children: AstNode[];
}
export interface Ast {
  format: string;
  source: string;
  sha256: string;
  diagnostics: Diagnostic[];
  root: AstNode;
}

// Tag names per parent type (spec/ast_format.md 2.2).
const IF_TAGS = ["if_identifier", "condition", "then_body", "else_body"];
const RES_TAGS = ["none", "of", "if", "else", "upon", "where", "catch", "do", "then", "until", "return", "yield", "break", "continue", "at", "var", "set", "and", "or", "not"];
const PPC_TAGS = ["Expression", "Option", "Pointer", "DotIdentifier", "SureCall", "FailCall"];
const CMP_TAGS = ["lt", "lteq", "gt", "gteq", "eq", "noteq"];
const ASSIGN_TAGS = ["assign", "addAssign", "subAssign", "mulAssign", "divAssign"];

function named(names: string[], raw: number): string {
  return raw < names.length ? names[raw] : String(raw);
}

function tagName(n: Node, parent: Node | null, index: number): string {
  if (!parent) return "";
  switch (parent.type) {
    case "FlowIf": return named(IF_TAGS, n.tag);
    case "Macro": return index === 0 ? "" : named(RES_TAGS, n.tag);
    case "PrePostCall": return named(PPC_TAGS, n.tag);
    case "BinaryOpCompare": return index === 1 ? named(CMP_TAGS, n.tag) : "";
    case "BinaryOpAddSub":
    case "BinaryOpMulDivInfix": return n.tag === 0 ? "Operator" : n.tag === 1 ? "Operand" : String(n.tag);
    case "Assignment": return index === 1 ? named(ASSIGN_TAGS, n.tag) : "";
  }
  return "";
}

/** Converts raw spans to trimmed 1-based line / code-point column spans. */
export class SpanWriter {
  private sig: Uint8Array;
  private starts: number[];
  private n: number;
  constructor(sig: Uint8Array, starts: number[]) {
    this.sig = sig;
    this.starts = starts;
    this.n = sig.length;
  }
  pos(off: number): [number, number] {
    let lo = 0, hi = this.starts.length;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.starts[mid] <= off) lo = mid; else hi = mid;
    }
    return [lo + 1, off - this.starts[lo] + 1];
  }
  span(b: number, e: number, trim: boolean): Span {
    b = Math.min(Math.max(b, 0), this.n);
    e = Math.min(Math.max(e, 0), this.n);
    if (e < b) e = b;
    if (trim) {
      let first = b;
      while (first < e && !this.sig[first]) first++;
      if (first === e) e = b;
      else {
        let last = e;
        while (last > first && !this.sig[last - 1]) last--;
        b = first;
        e = last;
      }
    }
    const [l0, c0] = this.pos(b);
    const [l1, c1] = this.pos(e);
    return { line: l0, col: c0, endLine: l1, endCol: c1 };
  }
  node(n: Node, parent: Node | null, index: number, forced?: string): AstNode {
    const out: AstNode = { type: n.type } as AstNode;
    const tag = forced !== undefined ? forced : tagName(n, parent, index);
    if (tag) out.tag = tag;
    if (n.text !== undefined) out.text = n.text;
    out.span = n.s >= 0 ? this.span(n.s, n.e, true) : null;
    if (n.aux && n.aux.length) {
      out.aux = n.aux.map((a) =>
        this.node(a, null, -1, a.form === FORM_PREPEND ? "attr" : a.form === FORM_APPEND ? "spec" : ""));
    }
    out.children = n.children.map((c, i) => this.node(c, n, i));
    return out;
  }
}
