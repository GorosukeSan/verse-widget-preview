// Verse parser CLI: node ts\verse_parse.ts <src.verse>
// Prints the verse-ast/1 JSON to stdout; exit code 1 when there are error diagnostics.
// Also exports parse(source) for use in other code (no Node APIs needed there).

import { type Ast, type Diagnostic, SpanWriter, mk } from "./ast.ts";
import { Parser, VerseSyntaxError } from "./parser.ts";
import { buildMask, lineStarts, normalizeNewlines, sha256Hex, toCodePoints } from "./text.ts";

/** Parse Verse source text (may start with a BOM) into a verse-ast/1 object. */
export function parse(source: string, sourceName = ""): Ast {
  const text = normalizeNewlines(source);
  const sha256 = sha256Hex(new TextEncoder().encode(text));
  const body = text.startsWith("﻿") ? text.slice(1) : text;
  const cps = toCodePoints(body);
  const starts = lineStarts(cps);
  const writer = new SpanWriter(buildMask(cps), starts);
  const parser = new Parser(cps, starts);
  const diagnostics: Diagnostic[] = [];
  let root = mk("Snippet", -1, -1);
  try {
    const elements = parser.parseFile();
    root.children = elements;
    for (const e of elements) {
      if (root.s < 0 || e.s < root.s) root.s = e.s;
      if (e.e > root.e) root.e = e.e;
    }
    for (const d of parser.diags) {
      diagnostics.push({ code: d.code, severity: d.severity, message: d.message, span: writer.span(d.s, d.e, false) });
    }
  } catch (err) {
    if (!(err instanceof VerseSyntaxError)) throw err;
    root = mk("Snippet", -1, -1);
    diagnostics.length = 0;
    diagnostics.push({ code: err.code, severity: "error", message: err.message, span: writer.span(err.pos, err.pos, false) });
  }
  return { format: "verse-ast/1", source: sourceName, sha256, diagnostics, root: writer.node(root, null, -1) };
}

// --- CLI (not bundled) ---
async function main(): Promise<void> {
  const { readFileSync, writeSync } = await import("node:fs");
  const file = process.argv[2];
  if (!file) {
    process.stderr.write("usage: node verse_parse.ts <src.verse>\n");
    process.exit(2);
  }
  const bytes = readFileSync(file);
  const source = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  const ast = parse(source, file);
  const out = JSON.stringify(ast) + "\n";
  writeSync(1, out);
  process.exitCode = ast.diagnostics.some((d) => d.severity === "error") ? 1 : 0;
}

if (typeof process !== "undefined" && process.argv[1] && /verse_parse\.ts$/.test(process.argv[1])) {
  await main();
}
