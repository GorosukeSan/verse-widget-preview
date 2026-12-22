// 型として書かれたノードを、扱いやすい形に読み分ける。
import type { Node } from "./index.ts";

export type Shape =
  | { kind: "name"; name: string }
  | { kind: "option" | "array" | "generator"; elem: Node | null }
  | { kind: "map"; key: Node; elem: Node | null }
  | { kind: "tuple"; items: Node[] }
  | { kind: "refined"; base: Node | null } // type{_X:int where …}。関数の型（type{_():void}）なら base は null
  | { kind: "other" };

/** `where` と余分な括弧を外す */
export function bareType(n: Node | null | undefined): Node | null {
  while (n && (n.type === "Where" || (n.type === "Clause" && n.children.length === 1))) n = n.children[0];
  return n ?? null;
}

export function shapeOf(type: Node | null | undefined): Shape {
  const t = bareType(type);
  if (t?.type === "Identifier") return { kind: "name", name: t.text! };
  if (t?.type === "Macro" && t.children[0].text === "type") {
    const inner = bareType(t.children[1]?.children[0]);
    const [name, base] = inner?.type === "TypeSpec" ? inner.children : [];
    return { kind: "refined", base: name?.type === "Identifier" ? base ?? name : null };
  }
  if (t?.type !== "PrePostCall") return { kind: "other" };
  const [head, ...rest] = t.children;
  if (head.type === "Clause") { // ?t / []t / [k]t
    const elem = rest.length === 1 ? rest[0] : { ...t, children: rest };
    return head.tag === "Option" ? { kind: "option", elem } : head.children.length ? { kind: "map", key: head.children[0], elem } : { kind: "array", elem };
  }
  if (rest[0]?.tag === "SureCall") {
    if (head.text === "tuple") return { kind: "tuple", items: rest[0].children };
    if (head.text === "generator") return { kind: "generator", elem: rest[0].children[0] ?? null };
  }
  return { kind: "other" };
}

/** []T / ?T / [K]T / generator(T) → T */
export function elemType(type: Node | null): Node | null {
  const s = shapeOf(type);
  return "elem" in s ? s.elem : null;
}

/** 型の名前。モジュールつき（A.b）なら、いちばん後ろの名前 */
export function typeName(type: Node | null | undefined): string | null {
  const t = bareType(type), last = t?.type === "PrePostCall" ? t.children[t.children.length - 1] : null;
  return t?.type === "Identifier" ? t.text! : last?.tag === "DotIdentifier" ? last.text! : null;
}
