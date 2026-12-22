// Hand-written Verse parser that mirrors the UE6 parser
// (VerseGrammar.h for the grammar, ParserPass.cpp for the VST it builds).
// The cursor works on code points; spans are raw offsets that are trimmed
// to significant characters when written (see ast.ts).

import {
  type Node, mk, combine,
  FORM_SYNTHETIC, FORM_NO_SEMI, FORM_HAS_SEMI, FORM_PREPEND, FORM_APPEND,
} from "./ast.ts";

// ---------------------------------------------------------------------------
// Precedence (EPrec) and associativity.

const NEVER = 0, EXPR = 3, FUN = 4, DEF = 5, OR = 6, AND = 7, NOT = 8, EQ = 9,
  NOTEQ = 10, LESS = 11, GREATER = 12, CHOOSE = 13, TO = 14, ADD = 15, MUL = 16,
  PREFIX = 17, CALL = 18, BASE = 19, NOTHING = 20;
const A_NONE = 0, A_POSTFIX = 1, A_LEFT = 2, A_RIGHT = 3;

interface TokInfo { pre: number; postTok: number; post: number; assoc: number }
const TI = (pre: number, postTok = NEVER, post = NEVER, assoc = A_NONE): TokInfo => ({ pre, postTok, post, assoc });

// Token table (VerseGrammar.h Tokens[]). Special tokens start with '$'.
const TOK: Record<string, TokInfo> = {
  "": TI(NEVER), "$end": TI(NEVER), "$nl": TI(NEVER, CALL, CALL), "$alpha": TI(BASE), "$digit": TI(BASE),
  alias: TI(DEF), and: TI(BASE, AND, AND, A_RIGHT), at: TI(BASE, CALL, CALL), break: TI(DEF),
  catch: TI(NEVER), const: TI(NEVER), continue: TI(DEF), do: TI(NEVER), else: TI(NEVER),
  if: TI(BASE), in: TI(DEF, DEF, CHOOSE), is: TI(NEVER, DEF, DEF), live: TI(DEF), mutable: TI(NEVER),
  next: TI(BASE, FUN, FUN, A_RIGHT), not: TI(NOT), of: TI(BASE, CALL, CALL), or: TI(BASE, OR, OR, A_RIGHT),
  over: TI(BASE, FUN, FUN, A_LEFT), set: TI(DEF), ref: TI(DEF), return: TI(DEF), then: TI(NEVER),
  to: TI(BASE, TO, TO, A_RIGHT), until: TI(NEVER), when: TI(BASE, FUN, FUN, A_LEFT),
  where: TI(NEVER, DEF, DEF, A_RIGHT), while: TI(BASE, FUN, FUN, A_LEFT), with: TI(NEVER, CALL, CALL),
  yield: TI(DEF), var: TI(DEF),
  ",": TI(NEVER), ";": TI(NEVER), "!": TI(NOT), "\"": TI(BASE), "&": TI(DEF, MUL, MUL, A_LEFT),
  "'": TI(BASE), "(": TI(BASE, CALL, CALL), ")": TI(NEVER), "*": TI(PREFIX, MUL, MUL, A_LEFT),
  "*=": TI(NEVER, DEF, DEF, A_RIGHT), "+": TI(PREFIX, ADD, ADD, A_LEFT), "+=": TI(NEVER, DEF, DEF, A_RIGHT),
  "-": TI(PREFIX, ADD, ADD, A_LEFT), "-=": TI(NEVER, DEF, DEF, A_RIGHT), "->": TI(NEVER, TO, TO, A_RIGHT),
  ".": TI(NEVER, CALL, CALL, A_LEFT), "..": TI(DEF, TO, TO, A_RIGHT), "/": TI(BASE, MUL, MUL, A_LEFT),
  "/=": TI(NEVER, DEF, DEF, A_RIGHT), ":": TI(DEF, CALL, CHOOSE), ":=": TI(NEVER, DEF, DEF, A_RIGHT),
  ":)": TI(NEVER), ":>": TI(NEVER), "<": TI(BASE, CALL, LESS, A_RIGHT), "<=": TI(NEVER, LESS, LESS, A_RIGHT),
  "<>": TI(NEVER, NOTEQ, NOTEQ, A_LEFT), "=": TI(NEVER, EQ, EQ, A_LEFT), "==": TI(NEVER, EQ, NEVER),
  "=>": TI(NEVER, FUN, FUN, A_RIGHT), ">": TI(NEVER, GREATER, GREATER, A_RIGHT),
  ">=": TI(NEVER, GREATER, GREATER, A_RIGHT), "?": TI(PREFIX, CALL, CALL, A_POSTFIX),
  "@": TI(EXPR, EXPR, EXPR), "[": TI(PREFIX, CALL, PREFIX, A_RIGHT), "]": TI(NEVER),
  "^": TI(PREFIX, CALL, CALL, A_POSTFIX), "{": TI(NEVER, CALL, CALL), "|": TI(NEVER, CHOOSE, CHOOSE, A_RIGHT),
  "}": TI(NEVER),
};
const WORDS = new Set(["alias", "and", "at", "break", "catch", "const", "continue", "do", "else", "if", "in", "is",
  "live", "mutable", "next", "not", "of", "or", "over", "set", "ref", "return", "then", "to", "until", "when",
  "where", "while", "with", "yield", "var"]);
const SYM2 = new Set(["*=", "+=", "-=", "->", "..", "/=", ":=", ":)", ":>", "<=", "<>", "==", "=>", ">="]);
const SYM1 = new Set([",", ";", "!", "\"", "&", "'", "(", ")", "*", "+", "-", ".", "/", ":", "<", "=", ">", "?",
  "@", "[", "]", "^", "{", "|", "}"]);

function rightPrec(t: string): number {
  const i = TOK[t];
  return i.assoc === A_RIGHT ? i.post : i.post + 1;
}

const set = (...xs: string[]): Set<string> => new Set(xs);
const STOP_LIST = set(":)", ")", "]", "}", "$nl", "$end");
const STOP_DEF = set(":)", ")", "]", "}", "$nl", "$end", ";", ",", "@", "=>", "next", "over", "when", "while");
const DEF_POSTFIXES = set("=", ":=", "+=", "-=", "*=", "/=");
const INVOKE_POSTFIXES = ["{", ".", ":", "(", "with", "<", "in", "$nl"];
const NEWLINE_POSTFIX_KEYS = set("is", "with", "{", ">", ":>", ".", ",", ";");
const NEWLINE_INVOKE_KEYS = ["catch", "do", "else", "then", "until", "with", "{", ">", ":>", ",", ";"];
// Right-operand masks: tokens that are an immediate error after '<' / '<>'.
const DENY_LESS = set(">", ">=");
const DENY_NOTEQ = set(">", ">=", "<", "<=");

// Character classes (VerseGrammar.h).
const isSpace = (c: number): boolean => c === 32 || c === 9;
const isAlpha = (c: number): boolean => (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95;
const isDigit = (c: number): boolean => c >= 48 && c <= 57;
const isAlnum = (c: number): boolean => isAlpha(c) || isDigit(c);
const isHex = (c: number): boolean => isDigit(c) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102);
const hexVal = (c: number): number => (isDigit(c) ? c - 48 : (c | 32) - 87);

/** Characters allowed as text (Printable): no control chars, no C1, no U+2028/2029. */
function isPrintable(c: number): boolean {
  if (c === 9) return true;
  if (c < 0x20 || c === 0x7f) return false;
  if (c >= 0x80 && c <= 0x9f) return false;
  if (c === 0x2028 || c === 0x2029) return false;
  return true;
}
function isBackslashLiteral(c0: number, c1: number): boolean {
  return c0 === 114 || c0 === 110 || c0 === 116 || c0 === 92 || c0 === 34 || c0 === 39 ||
    (c0 === 60 && c1 !== 35) || c0 === 62 || (c0 === 35 && c1 !== 62) || c0 === 38 || c0 === 126 ||
    c0 === 123 || c0 === 125;
}
function unescape(c: number): number {
  return c === 110 ? 10 : c === 114 ? 13 : c === 116 ? 9 : c;
}
function isQuotable(c0: number, c1: number): boolean {
  return c0 >= 0x20 && c0 <= 0x7e && c0 !== 123 && c0 !== 125 && c0 !== 34 && c0 !== 39 && c0 !== 92 &&
    (c0 !== 60 || c1 !== 35) && (c0 !== 35 || c1 !== 62);
}

// ---------------------------------------------------------------------------
// Errors.

/** A fatal syntax error: the real parser builds no tree at all. */
export class VerseSyntaxError extends Error {
  code: string;
  pos: number;
  constructor(code: string, message: string, pos: number) {
    super(message);
    this.code = code;
    this.pos = pos;
  }
}

export interface RawDiag { code: string; severity: string; message: string; s: number; e: number }

// ---------------------------------------------------------------------------
// Blocks (SBlock).

const P_NONE = 0, P_BRACES = 1, P_PARENS = 2, P_BRACKETS = 3, P_ANGLE = 4, P_DOT = 6, P_COLON = 7, P_IND = 8;

interface Block {
  elements: Node[];
  commas: boolean; // Form == Commas
  punct: number;
  s: number; // snippet
  e: number;
  token: string; // keyword before the block (then / else / do ...)
  specs: Node[]; // specifiers applied when the block becomes a clause
}

function newBlock(punct: number, s: number): Block {
  return { elements: [], commas: false, punct, s, e: s, token: "", specs: [] };
}

// Invocation state (SInvoke).
interface Call { open: boolean; block: Block }
interface Invoke {
  start: number;
  target: Node;
  startToken: string;
  inTokens: string[];
  postTokens: string[];
  allow: Set<string>;
  calls: Call[];
  of: Call | null;
  clauses: (Block | null)[];
  prior: Block | null;
}
interface InvokeResult { node: Node; less: boolean }

// ---------------------------------------------------------------------------

interface Ctx { bi: number; nest: boolean }

export class Parser {
  private t: Int32Array;
  private n: number;
  private starts: number[];
  pos = 0;
  private tok = "";
  private tokSize = 0;
  private tokEnd = 0; // end of the last token before its trailing space
  private ctx: Ctx = { bi: -1, nest: true };
  private notSpecAt = new Set<number>();
  diags: RawDiag[] = [];

  constructor(t: Int32Array, starts: number[]) {
    this.t = t;
    this.n = t.length;
    this.starts = starts;
  }

  // ----- low level -----------------------------------------------------------

  private cp(i: number): number {
    return i < this.n && i >= 0 ? this.t[i] : 0;
  }
  private str(s: number, e: number): string {
    let out = "";
    for (let i = s; i < e; i++) out += String.fromCodePoint(this.t[i]);
    return out;
  }
  private fail(sCode: string, msg: string, pos = this.pos): never {
    throw new VerseSyntaxError("V3100", `vErr:${sCode}: ${msg}`, pos);
  }
  private unimplemented(msg: string, pos = this.pos): never {
    throw new VerseSyntaxError("V3101", msg, pos);
  }
  private glitch(code: string, msg: string, s: number, e: number, severity = "error"): void {
    this.diags.push({ code, severity, message: msg, s, e });
  }
  private lineStartOf(p: number): number {
    let lo = 0, hi = this.starts.length;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.starts[mid] <= p) lo = mid; else hi = mid;
    }
    return this.starts[lo];
  }
  private setPos(p: number): void {
    this.pos = p;
    this.updateToken();
  }

  /** Token at the cursor (ParseToken + keyword demotion before ':='). */
  private updateToken(): void {
    const p = this.pos;
    const c = this.cp(p);
    if (p >= this.n || c === 0) { this.tok = "$end"; this.tokSize = 0; return; }
    if (c === 10) { this.tok = "$nl"; this.tokSize = 0; return; }
    if (isAlpha(c)) {
      let q = p + 1;
      while (isAlnum(this.cp(q))) q++;
      const w = this.str(p, q);
      if (WORDS.has(w)) {
        const r = this.skipSpace(q);
        if (this.cp(r) === 58 && this.cp(r + 1) === 61) { this.tok = "$alpha"; this.tokSize = 0; return; }
        this.tok = w; this.tokSize = q - p; return;
      }
      this.tok = "$alpha"; this.tokSize = 0; return;
    }
    if (isDigit(c)) { this.tok = "$digit"; this.tokSize = 0; return; }
    if (c < 128) {
      const c1 = this.cp(p + 1);
      if (c1 > 0 && c1 < 128) {
        const two = String.fromCharCode(c, c1);
        if (SYM2.has(two)) { this.tok = two; this.tokSize = 2; return; }
      }
      const one = String.fromCharCode(c);
      if (SYM1.has(one)) { this.tok = one; this.tokSize = 1; return; }
    }
    this.tok = ""; this.tokSize = 0;
  }
  private eatToken(): void {
    this.pos += this.tokSize;
  }

  /** Skip blanks and comments on this line (block comments may span lines). */
  private skipSpace(p: number): number {
    for (;;) {
      const c = this.cp(p);
      if (c === 32 || c === 9) { p++; continue; }
      if (c === 35) {
        if (this.cp(p + 1) === 62) this.fail("S05", "Unexpected '#>'", p);
        while (p < this.n && this.t[p] !== 10) p++;
        continue;
      }
      if (c === 60 && this.cp(p + 1) === 35) {
        p = this.cp(p + 2) !== 62 ? this.skipBlockComment(p) : this.skipIndComment(p);
        continue;
      }
      return p;
    }
  }
  private skipBlockComment(p: number): number {
    const start = p;
    p += 2;
    for (;;) {
      if (p >= this.n) this.fail("S04", "Block comment beginning here was never closed", start);
      const c = this.t[p];
      if (c === 35 && this.cp(p + 1) === 62) return p + 2;
      if (c === 60 && this.cp(p + 1) === 35) {
        if (this.cp(p + 2) !== 62) { p = this.skipBlockComment(p); continue; }
        p += 3;
        continue;
      }
      if (c !== 10 && !isPrintable(c)) this.fail("S02", "Unexpected character in block comment", p);
      p++;
    }
  }
  private skipIndComment(p: number): number {
    const lb = this.lineStartOf(p);
    let base = 0;
    while (isSpace(this.cp(lb + base))) base++;
    while (p < this.n && this.t[p] !== 10) p++;
    while (p < this.n) {
      const next = p + 1;
      let ind = 0;
      while (isSpace(this.cp(next + ind))) ind++;
      const blank = next + ind >= this.n || this.cp(next + ind) === 10;
      if (!blank && ind <= base) break;
      p = next + ind;
      while (p < this.n && this.t[p] !== 10) p++;
    }
    return p;
  }

  /** Space := {blank | comment}, then refresh the token. */
  private space(): void {
    this.pos = this.skipSpace(this.pos);
    this.updateToken();
  }
  /** Record the end of the token just read, then skip trailing space. */
  private trail(): void {
    this.tokEnd = this.pos;
    this.space();
  }
  private ending(): boolean {
    const c = this.cp(this.pos);
    return this.pos >= this.n || c === 10 || c === 0;
  }
  private blockIndChar(k: number): number {
    return this.ctx.bi < 0 ? 0 : this.cp(this.ctx.bi + k);
  }

  /** Line: take the next line if it belongs to the current block. */
  private line(): boolean {
    if (this.cp(this.pos) !== 10) return false;
    const saved = this.pos;
    let p = this.pos + 1;
    let k = 0;
    while (isSpace(this.cp(p)) && this.cp(p) === this.blockIndChar(k)) { p++; k++; }
    const hasMore = isSpace(this.cp(p));
    if ((hasMore || this.ctx.nest) && !isSpace(this.blockIndChar(k))) {
      this.pos = this.skipSpace(p);
      return true;
    }
    if (p >= this.n || this.cp(p) === 10) { this.pos = p; return true; } // blank line
    if (hasMore) this.fail("S89", "Inconsistent indentation", p);
    // A less indented line: keep it only if it holds nothing but comments
    // and the block continues after it.
    const q = this.skipSpace(p);
    if (this.cp(q) === 10) {
      this.pos = q;
      let any = false;
      while (this.line()) any = true;
      if (!any) { this.pos = saved; return false; }
      return true;
    }
    this.pos = saved;
    return false;
  }
  /** Scan := Space {Line} */
  private scan(): void {
    this.pos = this.skipSpace(this.pos);
    while (this.line()) { /* keep reading lines of this block */ }
    this.updateToken();
  }
  /** ScanKey: look for one of the tokens, possibly on a following line. */
  private scanKey(keys: Set<string>): string | null {
    const save = this.pos;
    this.space();
    this.scan();
    if (keys.has(this.tok)) return this.tok;
    this.setPos(save);
    return null;
  }

  // ----- entry -----------------------------------------------------------------

  /** File := List end. Returns the top-level elements. */
  parseFile(): Node[] {
    this.setPos(0);
    const b = this.list(P_NONE, 0);
    if (this.pos < this.n) this.fail("S70", "Unexpected text at end of file");
    return b.elements;
  }

  // ----- lists ---------------------------------------------------------------

  /** List := Scan [Commas {(';'|NewLine) Scan Commas} [';'|NewLine]] */
  private list(punct: number, blockStart: number): Block {
    const b = newBlock(punct, blockStart);
    this.scan();
    let some = false;
    if (!STOP_LIST.has(this.tok)) {
      for (;;) {
        const cb = this.commas(EXPR, this.pos);
        let more = false;
        if (this.tok === ";" || this.ending()) {
          if (this.cp(this.pos) === 59) this.pos++;
          this.space();
          this.scan();
          more = !STOP_LIST.has(this.tok);
        }
        if (more || some) {
          some = true;
          b.elements.push(this.bse(cb));
        } else {
          b.commas = cb.commas;
          b.elements = cb.elements;
        }
        if (!more) break;
      }
    }
    if (!STOP_LIST.has(this.tok)) this.fail("S77", "Unexpected text following expression");
    b.e = this.pos;
    return b;
  }

  /** Commas := Expr {',' Scan Expr} */
  private commas(prec: number, start: number): Block {
    const b = newBlock(P_NONE, start);
    for (;;) {
      const e = this.parseExpr(prec);
      const more = this.cp(this.pos) === 44;
      b.elements.push(e);
      if (!more) { b.e = this.tokEnd; return b; }
      this.pos++;
      b.commas = true;
      this.scan();
    }
  }

  // ----- blocks --------------------------------------------------------------

  private singleton(s: number, e: Node, punct = P_NONE): Block {
    const b = newBlock(punct, s);
    b.elements.push(e);
    b.e = this.tokEnd;
    return b;
  }

  /** Brace := '{' List '}' */
  private brace(blockStart: number): Block {
    this.eatToken();
    const b = this.list(P_BRACES, this.pos);
    if (this.cp(this.pos) !== 125) this.fail("S84", "Expected '}'");
    this.pos++;
    b.s = blockStart;
    b.e = this.pos;
    this.trail();
    return b;
  }

  /** Ind List Ded */
  private indList(blockStart: number, punct: number): Block {
    const saved = this.ctx;
    this.ctx = { bi: this.lineStartOf(this.pos), nest: false };
    const b = this.list(punct, blockStart);
    this.ctx = saved;
    if (!this.ending()) this.fail("S88", "Expected end of indented block");
    this.updateToken();
    this.trail();
    return b;
  }

  /** BlockHelper. Returns null when `fails` and nothing matched. */
  private blockHelper(prec: number, blockStart: number, allowOpen: boolean, allowInd: boolean,
    allowCommas: boolean, fails: boolean): Block | null {
    let t = this.tok;
    if (t === "$nl" || t === "$end") {
      if (this.scanKey(set("{"))) t = "{";
      else if (allowInd) return this.indList(blockStart, P_IND);
      else return this.badBlock(fails);
    }
    if (t === "{") return this.brace(blockStart);
    if (t === ".") {
      if (allowOpen && isSpace(this.cp(this.pos + 1))) {
        this.eatToken();
        this.space();
        const r = this.parseExpr(DEF);
        return this.singleton(blockStart, r, P_DOT);
      }
      return this.badBlock(fails);
    }
    if (t === ":" && allowOpen) {
      const colon = this.pos;
      this.eatToken();
      this.space();
      if (this.ending()) return this.indList(blockStart, P_COLON);
      this.setPos(colon);
    }
    if (prec !== NOTHING) {
      if (allowCommas) return this.commas(prec, blockStart);
      const r = this.parseExpr(prec);
      return this.singleton(blockStart, r);
    }
    return this.badBlock(fails);
  }
  private badBlock(fails: boolean): null {
    if (fails) return null;
    this.fail("S71", "Expected block");
  }
  /** BraceInd := Brace | Ind List Ded | expression */
  private braceInd(prec: number): Block {
    const blockStart = this.pos;
    this.space();
    return this.blockHelper(prec, blockStart, false, true, false, false)!;
  }
  private keyBlock(prec: number, blockStart: number, token: string): Block {
    const b = this.blockHelper(prec, blockStart, true, false, false, false)!;
    b.token = token;
    return b;
  }

  // ----- expressions ---------------------------------------------------------

  /** WhenExpr: Base then Postfix at `prec`. */
  private parseExpr(prec: number, deny: Set<string> | null = null): Node {
    const start = this.pos;
    const node = this.base(prec);
    return this.postfix(prec, start, node, deny);
  }

  private base(prec: number): Node {
    const t = this.tok;
    const info = TOK[t] ?? TOK[""];
    if (prec > info.pre) {
      if (info.pre === NEVER) this.fail("S71", `Expected expression, got ${t || "unknown token"}`);
      this.fail("S60", `Precedence error at '${t}'`);
    }
    const start = this.pos;
    switch (t) {
      case "$digit": { const n = this.digit(); this.trail(); return n; }
      case "\"": { const n = this.quote(); this.trail(); return n; }
      case "'": { const n = this.charLit(); this.trail(); return n; }
      case "$alpha": case "(": case "at": case "of": case "to": case "next": case "over":
      case "when": case "while": case "and": case "or": {
        const n = this.qualIdent(true);
        this.trail();
        return n;
      }
      case "@": return this.attribute(prec);
      case "<": return this.unimplemented("Markup is not supported", start);
      case "/": { const n = this.path(); this.trail(); return n; }
      case ":": case "in": return this.inExpr(start);
      case "var": case "set": case "ref": case "alias": case "live": return this.varKeyword(start);
      case "..": case "not": return this.notExpr(start);
      case "&": {
        this.eatToken();
        this.space();
        const r = this.parseExpr(DEF);
        return mk("Escape", start, this.tokEnd, [r]);
      }
      case "^": case "?": case "+": case "-": case "*": return this.arithmetic(start);
      case "[": return this.leftBracket(start);
      case "if": return this.ifExpr(start);
      case "return": case "yield": case "break": case "continue": return this.control(start);
      case "!": return this.fail("S62", "Use 'not' instead of '!'");
    }
    return this.fail("S71", "Unexpected token");
  }

  private postfix(prec: number, start: number, left: Node, deny: Set<string> | null): Node {
    for (;;) {
      const postfixStart = this.pos;
      let t = this.tok;
      if (t === "$nl") t = this.scanKey(NEWLINE_POSTFIX_KEYS) ?? "";
      const info = TOK[t] ?? TOK[""];
      if (!(prec <= info.postTok)) {
        this.setPos(postfixStart);
        return left;
      }
      if (deny && deny.has(t)) this.fail("S61", `Unexpected '${t}'`);
      switch (t) {
        case "&": case "|":
          if (this.cp(this.pos + 1) === this.cp(this.pos)) this.fail("S62", "Use 'and' / 'or'");
          return this.unimplemented(`Infix \`${t}\` operator is unimplemented.`);
        case ">": case "*": case "/": case "+": case "-": case "to": case "..": case "->":
        case ">=": case "<=": case "<>": case "=": case "and": case "or": {
          this.eatToken();
          this.scan();
          const right = this.parseExpr(rightPrec(t), t === "<=" ? DENY_LESS : t === "<>" ? DENY_NOTEQ : null);
          left = this.infixToken(start, this.tokEnd, left, t, right);
          continue;
        }
        case "^": case "?": case "ref": {
          this.eatToken();
          left = this.postfixToken(start, this.pos, left, t);
          this.trail();
          continue;
        }
        case "[": {
          this.eatToken();
          const b = this.list(P_BRACKETS, this.pos);
          if (this.cp(this.pos) !== 93) this.fail("S83", "Expected ']'");
          this.pos++;
          b.s = postfixStart;
          b.e = this.pos;
          left = this.genCall(start, this.pos, false, true, left, b);
          this.trail();
          continue;
        }
        case "@":
          return this.unimplemented("Postfixed attributes are not yet supported.");
        case "at": case "of": {
          this.eatToken();
          this.space();
          const r = this.keyBlock(FUN, postfixStart, t);
          left = this.genCall(start, this.tokEnd, false, t === "at", left, r);
          continue;
        }
        case "=>": case ":=": case "next": {
          this.eatToken();
          const r = this.braceInd(rightPrec(t));
          left = this.infixBlock(start, this.tokEnd, left, t, r);
          continue;
        }
        case ".":
          if (!isSpace(this.cp(this.pos + 1))) {
            this.eatToken();
            const id = this.qualIdent(false);
            left = this.infixToken(start, this.pos, left, ".", id);
            this.trail();
            continue;
          }
        // falls through: '. expr' block of a macro invocation
        case "{": case ":": case "<": case "(": case "in": case "with": {
          const r = this.macroInvoke(prec, start, left, postfixStart, t);
          if (r === null) { this.setPos(postfixStart); return left; }
          left = r.node;
          if (r.less) {
            // '<' turned out to be less-than; it belongs to the level that allows it.
            if (prec > LESS) return left;
            if (deny && deny.has("<")) this.fail("S61", "Unexpected '<'");
            this.eatToken();
            this.space();
            const right = this.parseExpr(LESS, DENY_LESS);
            left = this.infixToken(start, this.tokEnd, left, "<", right);
          }
          continue;
        }
        case "is": {
          this.eatToken();
          this.space();
          const r = this.keyBlock(DEF, postfixStart, "is");
          left = this.infixBlock(start, this.tokEnd, left, "is", r);
          continue;
        }
        case "over": case "when": case "where": case "while": {
          this.eatToken();
          this.space();
          const r = this.blockHelper(DEF, postfixStart, true, false, true, false)!;
          r.token = t;
          left = this.infixBlock(start, this.tokEnd, left, t, r);
          continue;
        }
        case "==": return this.fail("S65", "Use '=' for comparison");
        case "+=": case "-=": case "*=": case "/=": return this.fail("S66", `'${t}' needs 'set'`);
      }
      this.setPos(postfixStart);
      return left;
    }
  }

  // ----- macro invocation ------------------------------------------------------

  /** PostfixMacroInvoke. Returns null to stop the postfix loop. */
  private macroInvoke(prec: number, start: number, left: Node, postfixStart: number, t: string): InvokeResult | null {
    const inv = this.newInvoke(start, left, "", ["do"], ["until", "catch"]);
    const r = this.invoke(inv, postfixStart);
    if (r.less) return r;
    if (this.pos === postfixStart && (t === ":" || t === "in")) {
      if (prec > DEF) return null;
      // Tokenless definition `X:t`.
      const inStart = this.pos;
      const e = this.parseExpr(DEF);
      const inBlock = this.singleton(inStart, e);
      return { node: this.infixBlock(start, this.tokEnd, r.node, "", inBlock), less: false };
    }
    return r;
  }

  private newInvoke(start: number, target: Node, startToken: string, inTokens: string[], postTokens: string[]): Invoke {
    return {
      start, target, startToken, inTokens, postTokens, allow: new Set(INVOKE_POSTFIXES),
      calls: [], of: null, clauses: [null, null, null], prior: null,
    };
  }

  private invoke(inv: Invoke, blockStart: number): InvokeResult {
    for (;;) {
      const t = this.tok;
      if (!inv.allow.has(t)) return this.finishInvoke(inv);
      switch (t) {
        case "(": {
          this.eatToken();
          const b = this.list(P_PARENS, this.pos);
          if (this.cp(this.pos) === 58 && this.cp(this.pos + 1) === 41) this.unimplemented("Qualifier here is not supported");
          if (this.cp(this.pos) !== 41) this.fail("S82", "Expected ')'");
          this.pos++;
          b.s = blockStart;
          b.e = this.pos;
          this.trail();
          const call: Call = { open: true, block: b };
          inv.calls.push(call);
          inv.of = call;
          inv.allow.delete("(");
          for (const x of inv.inTokens) inv.allow.add(x);
          if (inv.startToken === "if") { inv.allow.delete("with"); inv.allow.delete("<"); }
          blockStart = this.pos;
          continue;
        }
        case "<": case "with": {
          const spec = this.specifier(blockStart, t);
          if (!spec) return { node: this.finishInvoke(inv).node, less: true };
          inv.calls.push({ open: false, block: spec });
          blockStart = this.pos;
          continue;
        }
        case "{": case ".": case ":": case "in": {
          const b = this.blockHelper(NOTHING, blockStart, true, false, false, true);
          if (!b) return this.finishInvoke(inv);
          for (const x of ["(", "{", ".", ":"]) inv.allow.delete(x);
          for (const x of inv.inTokens) inv.allow.add(x);
          for (const x of inv.postTokens) inv.allow.add(x);
          if (inv.of) for (const x of inv.inTokens) inv.allow.delete(x);
          if (inv.startToken === "if") { inv.allow.delete("with"); inv.allow.delete("<"); }
          this.invokeClause(inv, inv.of ? 1 : 0, b);
          blockStart = this.pos;
          continue;
        }
        case "do": case "then": {
          this.eatToken();
          this.space();
          const b = this.keyBlock(DEF, blockStart, t);
          for (const x of inv.inTokens) inv.allow.delete(x);
          for (const x of inv.postTokens) inv.allow.add(x);
          this.invokeClause(inv, 1, b);
          blockStart = this.pos;
          continue;
        }
        case "until": {
          this.eatToken();
          this.space();
          const b = this.keyBlock(DEF, blockStart, t);
          inv.allow.clear();
          this.invokeClause(inv, 2, b);
          blockStart = this.pos;
          continue;
        }
        case "catch":
          return this.unimplemented("catch is not supported by this parser");
        case "else": {
          this.eatToken();
          this.space();
          inv.allow.clear();
          let b: Block;
          if (this.tok === "if") {
            const e = this.parseExpr(BASE);
            b = this.singleton(blockStart, e);
            b.token = "else";
          } else {
            b = this.keyBlock(DEF, blockStart, "else");
          }
          this.invokeClause(inv, 2, b);
          blockStart = this.pos;
          continue;
        }
        case "$nl": {
          const keys = new Set(NEWLINE_INVOKE_KEYS.filter((k) => inv.allow.has(k)));
          if (!this.scanKey(keys)) return this.finishInvoke(inv);
          continue;
        }
      }
      return this.finishInvoke(inv);
    }
  }

  /** Specs := [with] '<' Choose '>'. Returns null when it is a less-than instead. */
  private specifier(blockStart: number, t: string): Block | null {
    if (t === "with") {
      this.eatToken();
      this.space();
      if (this.tok !== "<") this.fail("S78", "Expected '<' after 'with'");
    }
    const lessPos = this.pos;
    if (t !== "with" && this.notSpecAt.has(lessPos)) return null;
    const savedEnd = this.tokEnd;
    const savedDiags = this.diags.length;
    this.eatToken();
    this.space();
    const inner = this.parseExpr(CHOOSE);
    if (this.cp(this.pos) === 62) {
      this.pos++;
      const b = newBlock(P_ANGLE, blockStart);
      b.elements.push(inner);
      b.e = this.pos;
      b.token = t === "with" ? "with" : "";
      this.trail();
      return b;
    }
    if (t === "with") this.fail("S79", "Expected '>'");
    this.notSpecAt.add(lessPos);
    this.diags.length = savedDiags;
    this.tokEnd = savedEnd;
    this.setPos(lessPos);
    return null;
  }

  private invokeClause(inv: Invoke, which: number, b: Block): void {
    let specs: Node[] = [];
    let firstSpec = -1;
    while (inv.calls.length) {
      const call = inv.calls.shift()!;
      if (call.open) {
        if (firstSpec >= 0) call.block.s = firstSpec;
        call.block.specs = specs;
        inv.clauses[0] = call.block;
        inv.of = null;
        specs = [];
        firstSpec = -1;
      } else {
        if (!specs.length) firstSpec = call.block.s;
        specs.push(this.bse(call.block));
      }
    }
    if (firstSpec >= 0) b.s = firstSpec;
    b.specs = specs;
    inv.clauses[which] = b;
    inv.prior = b;
  }

  private finishInvoke(inv: Invoke): InvokeResult {
    if (inv.clauses[0]) {
      const node = this.genInvoke(inv.start, inv.prior!.e, inv.target, inv.clauses);
      if (inv.calls.length) {
        const nested = this.newInvoke(inv.start, node, "", ["do"], ["until", "catch"]);
        nested.calls = inv.calls;
        return this.invoke(nested, this.pos);
      }
      return { node, less: false };
    }
    if (!inv.startToken) {
      let node = inv.target;
      for (const call of inv.calls) node = this.genCall(inv.start, call.block.e, !call.open, false, node, call.block);
      return { node, less: false };
    }
    return this.fail("S76", `Expected block after '${inv.startToken}'`);
  }

  // ----- base forms ------------------------------------------------------------

  /** QualIdent := ['(' List ':)'] Ident, or a parenthesis. */
  private qualIdent(allowParens: boolean): Node {
    const start = this.pos;
    if (isAlpha(this.cp(this.pos))) {
      const name = this.ident();
      return mk("Identifier", start, this.pos, [], name);
    }
    if (this.cp(this.pos) === 40) {
      this.pos++;
      const b = this.list(P_PARENS, this.pos);
      if (this.cp(this.pos) === 58 && this.cp(this.pos + 1) === 41) {
        this.pos += 2;
        this.space();
        if (!isAlpha(this.cp(this.pos))) this.fail("S23", "Expected identifier after ':)'");
        const name = this.ident();
        if (!b.commas && b.elements.length > 1) this.unimplemented("Semicolons and newlines in qualified identifiers are not yet implemented.");
        return mk("Identifier", start, this.pos, b.elements, name);
      }
      if (!allowParens) this.fail("S23", "Expected ':)'");
      if (this.cp(this.pos) !== 41) this.fail("S81", "Expected ')'");
      this.pos++;
      b.s = start;
      b.e = this.pos;
      return this.bse(b);
    }
    return this.fail("S20", "Expected identifier");
  }

  private ident(): string {
    const p0 = this.pos;
    do this.pos++; while (isAlnum(this.cp(this.pos)));
    if (this.cp(this.pos) === 39) {
      this.pos++;
      while (this.pos < this.n && isQuotable(this.cp(this.pos), this.cp(this.pos + 1))) this.pos++;
      if (this.cp(this.pos) !== 39) this.fail("S24", "Expected closing quote in identifier");
      this.pos++;
    }
    return this.str(p0, this.pos);
  }

  private path(): Node {
    const start = this.pos;
    this.pos++;
    if (this.cp(this.pos) === 47) this.fail("S68", "Use '#' for comments");
    this.label();
    if (this.cp(this.pos) === 64) { this.pos++; this.label(); }
    while (this.cp(this.pos) === 47) {
      this.pos++;
      if (this.cp(this.pos) === 40) this.unimplemented("Qualified path segment is not supported");
      if (!isAlpha(this.cp(this.pos))) this.fail("S20", "Expected identifier in path");
      this.ident();
    }
    return mk("PathLiteral", start, this.pos, [], this.str(start, this.pos));
  }
  private label(): void {
    if (!isAlnum(this.cp(this.pos))) this.fail("S26", "Expected path label");
    this.pos++;
    for (;;) {
      const c = this.cp(this.pos);
      if (isAlnum(c) || c === 45 || c === 46) this.pos++;
      else break;
    }
  }

  private digit(): Node {
    const start = this.pos;
    const c1 = this.cp(this.pos + 1);
    if (this.cp(this.pos) === 48 && (c1 === 111 || c1 === 117) && isHex(this.cp(this.pos + 2))) {
      const isO = c1 === 111;
      this.pos += 2;
      let v = 0, digits = 0;
      const maxDigits = isO ? 2 : 6, maxVal = isO ? 0xff : 0x10ffff;
      while (isHex(this.cp(this.pos))) {
        v = v * 16 + hexVal(this.cp(this.pos));
        digits++;
        if (digits > maxDigits || v > maxVal) this.fail(isO ? "S18" : "S19", "Character code out of range");
        this.pos++;
      }
      if (isAlnum(this.cp(this.pos))) this.fail("S16", "Unexpected character after character code");
      if (!isO && v >= 0xd800 && v <= 0xdfff) throw new VerseSyntaxError("V3110", "Character literal is not a Unicode scalar", start);
      const hex = v.toString(16).toUpperCase();
      const text = isO ? "0o" + hex.padStart(2, "0") : "0u" + hex.padStart(5, "0");
      return mk("CharLiteral", start, this.pos, [], text);
    }
    return this.num();
  }

  private num(): Node {
    const start = this.pos;
    if (this.cp(this.pos) === 48 && this.cp(this.pos + 1) === 120 && isHex(this.cp(this.pos + 2))) {
      this.pos += 2;
      while (isHex(this.cp(this.pos))) this.pos++;
      const dot = this.cp(this.pos) === 46 ? 1 : 0;
      if (isAlnum(this.cp(this.pos + dot))) this.fail("S15", "Unexpected character after number");
      return mk("IntLiteral", start, this.pos, [], this.str(start, this.pos));
    }
    while (isDigit(this.cp(this.pos))) this.pos++;
    const digits = this.str(start, this.pos);
    let frac = "";
    if (this.cp(this.pos) === 46 && isDigit(this.cp(this.pos + 1))) {
      const f0 = this.pos + 1;
      this.pos += 2;
      while (isDigit(this.cp(this.pos))) this.pos++;
      frac = this.str(f0, this.pos);
    }
    let expSign = "", exp = "";
    const ce = this.cp(this.pos);
    if (ce === 101 || ce === 69) {
      const c1 = this.cp(this.pos + 1);
      const hasSign = c1 === 43 || c1 === 45 ? 1 : 0;
      if (isDigit(this.cp(this.pos + 1 + hasSign))) {
        expSign = hasSign ? String.fromCharCode(c1) : "";
        this.pos += 1 + hasSign;
        const e0 = this.pos;
        while (isDigit(this.cp(this.pos))) this.pos++;
        exp = this.str(e0, this.pos);
      }
    }
    let text = digits;
    if (frac) text += "." + frac;
    if (exp) text += "e" + expSign + exp;
    let node = mk(frac || exp ? "FloatLiteral" : "IntLiteral", start, this.pos, [], text);
    if (isAlpha(this.cp(this.pos))) {
      const u0 = this.pos;
      do this.pos++; while (isAlnum(this.cp(this.pos)));
      const units = this.str(u0, this.pos);
      if (units[0] === "f") {
        const bits = units.slice(1);
        if (!bits) throw new VerseSyntaxError("V3109", "Unrecognized float literal bit width", start);
        if (!/^[0-9]+$/.test(bits)) this.unimplemented(`Unrecognized suffix on number literal \`${text}${units}\``, start);
        if (bits !== "16" && bits !== "32" && bits !== "64") throw new VerseSyntaxError("V3109", `Unrecognized float literal bit width \`${bits}\``, start);
        node = mk("FloatLiteral", start, this.pos, [], text + units);
      } else {
        this.unimplemented(`Unrecognized suffix on number literal \`${text}${units}\``, start);
      }
    }
    const dot = this.cp(this.pos) === 46 ? 1 : 0;
    if (isDigit(this.cp(this.pos + dot))) this.fail("S15", "Unexpected digits after number");
    return node;
  }

  private charLit(): Node {
    const start = this.pos;
    this.pos++;
    const c = this.cp(this.pos);
    if (this.pos >= this.n || !isPrintable(c) || (c === 60 && this.cp(this.pos + 1) === 35) || (c === 35 && this.cp(this.pos + 1) === 62)) {
      this.fail("S30", "Expected character in character literal");
    }
    let text: string;
    if (c === 92 && this.cp(this.pos + 1) !== 0 && this.cp(this.pos + 2) === 39) {
      this.pos++;
      const e = this.cp(this.pos);
      if (!isBackslashLiteral(e, this.cp(this.pos + 1))) this.fail("S34", "Bad escape in character literal");
      const v = unescape(e);
      text = "'\\" + (v === 9 ? "t" : v === 10 ? "n" : v === 13 ? "r" : String.fromCodePoint(v)) + "'";
      this.pos++;
    } else {
      text = "'" + String.fromCodePoint(c) + "'";
      this.pos++;
    }
    if (this.cp(this.pos) !== 39) this.fail("S31", "Expected closing quote in character literal");
    this.pos++;
    return mk("CharLiteral", start, this.pos, [], text);
  }

  /** String := '"' {Interp | CharEsc | Text} '"' */
  private quote(): Node {
    const start = this.pos;
    this.pos++;
    const splices: Node[] = [];
    for (;;) {
      const textStart = this.pos;
      let value = "";
      for (;;) {
        const c = this.cp(this.pos);
        if (this.pos >= this.n || c === 34 || c === 123 || c === 125 || c === 10) break;
        if (c === 92) {
          const e = this.cp(this.pos + 1);
          if (this.pos + 1 < this.n && isBackslashLiteral(e, this.cp(this.pos + 2))) {
            value += String.fromCodePoint(unescape(e));
            this.pos += 2;
            continue;
          }
          this.fail("S34", "Bad escape in string literal", this.pos + 1);
        }
        if (c === 60 && this.cp(this.pos + 1) === 35) {
          if (this.cp(this.pos + 2) !== 62) { this.pos = this.skipBlockComment(this.pos); continue; }
          value += "<#>";
          this.pos += 3;
          continue;
        }
        if (c === 35 && this.cp(this.pos + 1) === 62) this.fail("S05", "Unexpected '#>'");
        if (!isPrintable(c)) break;
        value += String.fromCodePoint(c);
        this.pos++;
      }
      if (this.pos !== textStart) splices.push(mk("StringLiteral", textStart, this.pos, [], value));
      if (this.cp(this.pos) === 123) {
        const is = this.pos;
        this.pos++;
        const b = this.list(P_NONE, this.pos);
        if (this.cp(this.pos) !== 125) this.fail("S86", "Expected '}' in string interpolation");
        this.pos++;
        splices.push(mk("Interpolant", is, this.pos, [this.paramClause(b)]));
        continue;
      }
      break;
    }
    if (this.cp(this.pos) !== 34) this.fail("S32", "Unexpected end of line or missing end quote in string literal");
    this.pos++;
    if (splices.length === 0) return mk("StringLiteral", start, this.pos, [], "");
    if (splices.length === 1 && splices[0].type === "StringLiteral") return splices[0];
    return mk("InterpolatedString", start + 1, this.pos - 1, splices);
  }

  /** '@' attr Scan Expr */
  private attribute(prec: number): Node {
    const at = this.pos;
    this.eatToken();
    const atEnd = this.pos;
    this.space();
    const attr = this.parseExpr(CALL);
    this.scan();
    const rightStart = this.pos;
    const c = this.cp(this.pos);
    if (c !== 64 && c !== 40 && !isAlnum(c)) this.fail("S67", "Expected definition after attribute");
    let right = this.base(prec);
    right = this.postfix(prec, rightStart, right, null);
    const holder = mk("Clause", Math.min(attr.s, at), Math.max(attr.e, atEnd), [attr]);
    holder.form = FORM_PREPEND;
    combine(right, holder.s, holder.e);
    (right.aux ??= []).unshift(holder);
    return right;
  }

  /** In := (':' | 'in') Space (In | Choose), then Postfix to NotEq and DefPostfix. */
  private inExpr(start: number): Node {
    const ins: { s: number; tok: string; next: number }[] = [];
    let s = start;
    while (this.tok === ":" || this.tok === "in") {
      const tok = this.tok;
      this.eatToken();
      const next = this.pos;
      this.space();
      ins.push({ s, tok, next });
      s = this.pos;
    }
    let node = this.parseExpr(CHOOSE);
    const end = this.tokEnd;
    for (let i = ins.length - 1; i >= 0; i--) {
      const b = newBlock(P_NONE, ins[i].next);
      b.elements.push(node);
      b.e = end;
      node = this.prefixToken(ins[i].s, end, ins[i].tok, b);
    }
    node = this.postfix(NOTEQ, start, node, null);
    return this.defPostfix(start, node);
  }

  private defPostfix(start: number, target: Node): Node {
    const t = this.tok;
    if (!DEF_POSTFIXES.has(t)) return target;
    this.eatToken();
    const r = this.braceInd(DEF);
    return this.infixBlock(start, this.tokEnd, target, t, r);
  }

  private varKeyword(start: number): Node {
    const t = this.tok;
    let live = t === "live";
    this.eatToken();
    const specs: Node[] = [];
    if (t === "var") {
      for (;;) {
        this.space();
        if (this.tok !== "<") break;
        this.eatToken();
        this.space();
        specs.push(this.parseExpr(CHOOSE));
        this.space();
        if (this.cp(this.pos) !== 62) this.fail("S85", "Expected '>'");
        this.pos++;
      }
    }
    let chooseStart = this.pos;
    this.space();
    if ((t === "var" || t === "set") && this.tok === "live") {
      this.eatToken();
      live = true;
      chooseStart = this.pos;
      this.space();
    }
    const e = this.parseExpr(CHOOSE);
    const b = this.singleton(chooseStart, e);
    const node = this.prefixToken(start, this.tokEnd, t, b, specs, live);
    if (DEF_POSTFIXES.has(this.tok)) return this.defPostfix(start, node);
    return node;
  }

  private notExpr(start: number): Node {
    const t = this.tok;
    this.eatToken();
    const rightStart = this.pos;
    this.space();
    const e = this.parseExpr(TOK[t].pre);
    const b = this.singleton(rightStart, e);
    return this.prefixToken(start, this.tokEnd, t, b);
  }

  /** Prefix := ('^'|'?'|'+'|'-'|'*') (Brace | Prefix) */
  private arithmetic(start: number): Node {
    const t = this.tok;
    this.eatToken();
    const b = this.whenBraceCall(PREFIX);
    return this.prefixToken(start, this.tokEnd, t, b, [], false, b.punct === P_BRACES);
  }
  private whenBraceCall(prec: number): Block {
    const blockStart = this.pos;
    this.space();
    if (this.tok === "{" || this.tok === "$nl") return this.blockHelper(prec, blockStart, false, false, false, false)!;
    const e = this.parseExpr(prec);
    return this.singleton(blockStart, e);
  }

  /** '[' List ']' (Brace | Prefix) */
  private leftBracket(start: number): Node {
    this.eatToken();
    const left = this.list(P_NONE, this.pos);
    if (this.cp(this.pos) !== 93) this.fail("S85", "Expected ']'");
    this.pos++;
    const right = this.whenBraceCall(PREFIX);
    const end = this.tokEnd;
    if (right.punct === P_BRACES) this.unimplemented("Braced operator '[]' is not currently supported");
    const rightExpr = this.bse(right);
    const ppc = rightExpr.type === "PrePostCall" ? rightExpr : mk("PrePostCall", rightExpr.s, rightExpr.e, [rightExpr]);
    const args = mk("Clause", left.s - 1, left.e + 1, left.elements);
    args.form = left.elements.length ? this.clauseForm(left) : FORM_SYNTHETIC;
    args.tag = 5; // FailCall
    ppc.children.unshift(args);
    combine(ppc, start, end);
    return ppc;
  }

  private ifExpr(start: number): Node {
    this.eatToken();
    const id = mk("Identifier", start, this.pos, [], "if");
    this.trail();
    const inv = this.newInvoke(start, id, "if", ["then"], ["else"]);
    return this.invoke(inv, this.pos).node;
  }

  private control(start: number): Node {
    const t = this.tok;
    this.eatToken();
    const rightStart = this.pos;
    this.space();
    let elements: Node[] = [];
    if (!STOP_DEF.has(this.tok)) {
      elements = this.keyBlock(DEF, rightStart, "").elements;
    } else {
      this.tokEnd = rightStart;
    }
    const end = this.tokEnd;
    if (t === "yield" || t === "continue") {
      this.glitch("V3101", `'${t}' is reserved for future use...`, start, end);
      return mk("Placeholder", start, end, [], "");
    }
    const node = mk("Control", start, end, [], t);
    node.children = elements;
    return node;
  }

  // ----- VST generation (ParserPass.cpp) ---------------------------------------

  private clauseForm(b: Block): number {
    return !b.commas && b.elements.length > 1 ? FORM_HAS_SEMI : FORM_NO_SEMI;
  }

  /** Union of element spans, or the block snippet when empty. */
  private elementsSpan(b: Block): [number, number] {
    if (!b.elements.length) return [b.s, b.e];
    let s = b.elements[0].s, e = b.elements[0].e;
    for (const x of b.elements) { if (x.s < s) s = x.s; if (x.e > e) e = x.e; }
    return [s, e];
  }

  /** BlockAsSingleExpression */
  private bse(b: Block): Node {
    const [s, e] = this.elementsSpan(b);
    if (b.punct === P_PARENS) return mk("Parens", s, e, b.elements);
    if (b.elements.length === 1 && b.punct !== P_BRACES) return b.elements[0];
    const form = this.clauseForm(b);
    if (form === FORM_NO_SEMI && b.punct === P_NONE) return mk("Commas", s, e, b.elements);
    const c = mk("Clause", s, e, b.elements);
    c.form = form;
    return c;
  }

  private wrapClause(x: Node): Node {
    if (x.type === "Clause") return x;
    const c = mk("Clause", x.s, x.e, [x]);
    c.form = FORM_NO_SEMI;
    return c;
  }

  private paramClause(b: Block): Node {
    const c = mk("Clause", b.s, b.e, b.elements);
    c.form = this.clauseForm(b);
    return c;
  }

  private appendSpecifier(base: Node, spec: Node): void {
    const holder = mk("Clause", spec.s, spec.e, [spec]);
    holder.form = FORM_APPEND;
    (base.aux ??= []).push(holder);
  }

  /** Gen.Call: f(x), f[x], f<spec>. */
  private genCall(s: number, e: number, withMode: boolean, canFail: boolean, recv: Node, b: Block): Node {
    if (withMode) {
      if (b.elements.length !== 1) this.glitch("V3100", "Specifier must be single identifier.", b.s, b.e);
      this.appendSpecifier(recv, this.bse(b));
      return recv;
    }
    const pc = this.paramClause(b);
    pc.tag = canFail ? 5 : 4;
    if (recv.type === "PrePostCall") {
      if (recv.aux && recv.aux.length) {
        const last = recv.children[recv.children.length - 1];
        (last.aux ??= []).push(...recv.aux);
        recv.aux = null;
      }
      recv.children.push(pc);
      combine(recv, s, e);
      return recv;
    }
    const ppc = mk("PrePostCall", Math.min(s, recv.s), Math.max(e, recv.e), [recv, pc]);
    return ppc;
  }

  /** Gen.Invoke: macro, FlowIf or Placeholder. */
  private genInvoke(s: number, e: number, cmd: Node, blocks: (Block | null)[]): Node {
    const clauses: Node[] = [];
    const b1 = blocks[0]!;
    for (const sp of b1.specs) this.appendSpecifier(cmd, sp);
    const mkClause = (b: Block): Node => {
      const c = mk("Clause", b.s, b.e, b.elements);
      c.tag = this.tokenToRes(b);
      c.form = this.clauseForm(b);
      return c;
    };
    const arg = mkClause(b1);
    clauses.push(arg);
    if (blocks[1]) {
      for (const sp of blocks[1].specs) this.appendSpecifier(arg, sp);
      clauses.push(mkClause(blocks[1]));
    }
    if (blocks[2]) {
      for (const sp of blocks[2].specs) this.appendSpecifier(clauses[clauses.length - 1], sp);
      clauses.push(mkClause(blocks[2]));
    }
    if (cmd.type !== "Identifier") return mk("Macro", s, e, [cmd, ...clauses]);
    if (cmd.text === "stub") {
      const first = clauses[0].children[0];
      return mk("Placeholder", s, e, [], first ? prettyPrint(first) : "");
    }
    if (cmd.text === "if") return this.genIf(s, e, cmd, clauses);
    return mk("Macro", s, e, [cmd, ...clauses]);
  }

  private tokenToRes(b: Block): number {
    switch (b.token) {
      case "": return b.punct === P_PARENS || b.punct === P_BRACKETS ? 1 : 0;
      case "of": return 1;
      case "do": return 7;
      case "if": return 2;
      case "else": return 3;
      case "then": return 8;
    }
    return 0;
  }

  private genIf(s: number, e: number, cmd: Node, clauses: Node[]): Node {
    const flow = mk("FlowIf", s, e);
    const idc = mk("Clause", cmd.s, cmd.e);
    idc.form = FORM_SYNTHETIC;
    idc.tag = 0;
    flow.children.push(idc);
    let hasCond = false, hasThen = false, hasElse = false;
    for (const c of clauses) {
      const res = hasElse ? 255 : c.tag;
      if (res === 1) { c.tag = 1; flow.children.push(c); hasCond = true; }
      else if (res === 8) {
        if (!hasCond) this.glitch("V3100", "Expected a condition block before `then` block while parsing `if`.", c.s, c.e);
        c.tag = 2; flow.children.push(c); hasThen = true;
      } else if (res === 0) {
        if (!hasCond) { c.tag = 1; flow.children.push(c); hasCond = true; continue; }
        if (!hasThen) { c.tag = 2; flow.children.push(c); hasThen = true; continue; }
        this.glitch("V3100", "Unexpected clause while parsing `if`.", c.s, c.e);
      } else if (res === 3) {
        if (c.children.length === 1 && c.children[0].type === "FlowIf") {
          flow.children.push(...c.children[0].children);
        } else {
          c.tag = 3;
          flow.children.push(c);
        }
        hasElse = true;
      } else {
        this.glitch("V3100", "Unexpected clause while parsing `if`.", c.s, c.e);
      }
    }
    return flow;
  }

  private prefixToken(s: number, e: number, sym: string, b: Block, specs: Node[] = [], live = false, lift = false): Node {
    if (lift) {
      this.glitch("V3100", `Lifting prefix operator '${sym}' is not yet supported.`, s, e);
      return mk("Placeholder", s, e, [], "");
    }
    const right = this.bse(b);
    const tokS = s, tokE = s + sym.length;
    switch (sym) {
      case "-": case "+": {
        const op = mk("Operator", tokS, tokE, [], sym);
        op.tag = 0;
        right.tag = 1;
        return mk("BinaryOpAddSub", s, e, [op, right]);
      }
      case ":": return mk("TypeSpec", s, e, [right]);
      case "?": case "^": {
        const ppc = right.type === "PrePostCall" ? right : mk("PrePostCall", s, e, [right]);
        const c = mk("Clause", tokS, tokE);
        c.tag = sym === "?" ? 1 : 2;
        c.form = FORM_SYNTHETIC;
        ppc.children.unshift(c);
        combine(ppc, tokS, tokE);
        return ppc;
      }
      case "not": return mk("PrefixOpLogicalNot", s, e, [right]);
      case "set": return mk("Mutation", s, e, [right], live ? "set live" : "set");
      case "var": {
        const m = mk("Mutation", s, e, [right], live ? "var live" : "var");
        for (const sp of specs) this.appendSpecifier(m, sp);
        return m;
      }
      case "live": return mk("Mutation", s, e, [right], "live");
    }
    return this.unimplemented(`Prefix \`${sym}\` operator is unimplemented.`, s);
  }

  private infixToken(s: number, e: number, left: Node, sym: string, right: Node): Node {
    const symS = left.e, symE = right.s;
    switch (sym) {
      case "=": case "<>": case "<": case "<=": case ">": case ">=": {
        right.tag = ["<", "<=", ">", ">=", "=", "<>"].indexOf(sym); // BinaryOpCompare::op
        return mk("BinaryOpCompare", s, e, [left, right]);
      }
      case "+": case "-": case "*": case "/": {
        const type = sym === "+" || sym === "-" ? "BinaryOpAddSub" : "BinaryOpMulDivInfix";
        const op = mk("Operator", symS, symE, [], sym);
        op.tag = 0;
        right.tag = 1;
        if (left.type === type) {
          left.children.push(op, right);
          combine(left, right.s, right.e);
          return left;
        }
        left.tag = 1;
        return mk(type, s, e, [left, op, right]);
      }
      case ".": {
        right.tag = 3;
        if (left.type === "PrePostCall") {
          left.children.push(right);
          combine(left, right.s, right.e);
          return left;
        }
        return mk("PrePostCall", s, e, [left, right]);
      }
      case "and": return mk("BinaryOpLogicalAnd", s, e, [left, right]);
      case "or": return mk("BinaryOpLogicalOr", s, e, [left, right]);
      case ":": return mk("TypeSpec", s, e, [left, right]);
      case "..": return mk("BinaryOpRange", s, e, [left, right]);
      case "->": return mk("BinaryOpArrow", s, e, [left, right]);
    }
    return this.unimplemented(`Infix \`${sym}\` operator is unimplemented.`, s);
  }

  private infixBlock(s: number, e: number, left: Node, sym: string, b: Block): Node {
    if (left.type === "TypeSpec" && left.children.length) {
      const rhs = left.children[left.children.length - 1];
      if (rhs.aux && rhs.aux.length) this.unimplemented("Specifiers on the definition type are not yet supported.", s);
    }
    if (sym === "") return this.defineFromType(s, e, left, b);
    const dangling = b.elements.length === 0 && b.punct !== P_BRACES;
    if (sym === ":=" || sym === "is") {
      if (dangling) this.glitch("V3104", "Dangling `=` with no expressions", s, e);
      return mk("Definition", s, e, [left, this.wrapClause(this.bse(b))]);
    }
    if (sym === "=>") return mk("Lambda", s, e, [left, this.wrapClause(this.bse(b))]);
    if (sym === "where") {
      if (!b.commas && b.elements.length > 1) this.unimplemented("Semicolons and newlines in `where` clauses are not yet implemented.", s);
      return mk("Where", s, e, [left, ...b.elements]);
    }
    const ops: Record<string, number> = { "=": 0, "+=": 1, "-=": 2, "*=": 3, "/=": 4 };
    if (sym in ops) {
      if (dangling) this.glitch("V3104", `Dangling \`${sym}\` with no expressions`, s, e);
      const right = this.bse(b);
      right.tag = ops[sym];
      return mk("Assignment", s, e, [left, right]);
    }
    return this.unimplemented(`Infix \`${sym}\` operator is unimplemented.`, s);
  }

  private defineFromType(s: number, e: number, left: Node, b: Block): Node {
    const right = this.bse(b);
    if (right.type === "TypeSpec" && right.children.length === 1) {
      right.children.unshift(left);
      combine(right, left.s, left.e);
      return right;
    }
    if (right.type === "Where" && right.children.length && right.children[0].type === "TypeSpec" && right.children[0].children.length === 1) {
      const wl = right.children[0];
      wl.children.unshift(left);
      combine(wl, left.s, left.e);
      combine(right, left.s, left.e);
      return right;
    }
    if (right.type === "Assignment") {
      const la = right.children[0];
      if (right.children[1].tag === 0 && la.type === "TypeSpec") {
        la.children.unshift(left);
        combine(la, left.s, left.e);
        const wc = this.wrapClause(right.children[1]);
        return mk("Definition", Math.min(left.s, right.s), Math.max(left.e, right.e), [la, wc]);
      }
    }
    if (right.type === "Definition" && right.children[0].type === "TypeSpec") {
      const ld = right.children[0];
      ld.children.unshift(left);
      combine(ld, left.s, left.e);
      combine(right, ld.s, ld.e);
      return right;
    }
    // `a:b<op>c` becomes `a:type{:b<op>c}`
    const rc = mk("Clause", right.s, right.e, [right]);
    rc.form = FORM_NO_SEMI;
    const typeMacro = mk("Macro", right.s, right.e, [mk("Identifier", right.s, right.s, [], "type"), rc]);
    return mk("TypeSpec", s, e, [left, typeMacro]);
  }

  private postfixToken(s: number, e: number, left: Node, sym: string): Node {
    if (sym === "ref") this.unimplemented("Postfix `ref` is unimplemented", s);
    const ppc = left.type === "PrePostCall" ? left : mk("PrePostCall", left.s, left.e, [left]);
    const c = mk("Clause", e - sym.length, e);
    c.tag = sym === "?" ? 1 : 2;
    c.form = FORM_SYNTHETIC;
    ppc.children.push(c);
    combine(ppc, s, e);
    return ppc;
  }
}

/** Minimal pretty printer (only used for `stub{...}` placeholders). */
function prettyPrint(n: Node): string {
  if (n.text !== undefined && !n.children.length) return n.text;
  if (n.type === "BinaryOpAddSub" || n.type === "BinaryOpMulDivInfix") return n.children.map(prettyPrint).join(" ");
  return "";
}
