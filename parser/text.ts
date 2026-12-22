// Text helpers: newline normalization, SHA-256, code points, and the
// "significant character" mask used to trim spans (spec/ast_format.md 3.1).

/** Replace CRLF and lone CR with LF. */
export function normalizeNewlines(s: string): string {
  return s.replace(/\r\n?/g, "\n");
}

// ---------------------------------------------------------------------------
// SHA-256 (pure TS so parse() also works in a browser).

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Hex(data: Uint8Array): string {
  const len = data.length;
  const total = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(data);
  buf[len] = 0x80;
  const bits = len * 8;
  const view = new DataView(buf.buffer);
  view.setUint32(total - 4, bits >>> 0);
  view.setUint32(total - 8, Math.floor(bits / 0x100000000));
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
  }
  let out = "";
  for (let i = 0; i < 8; i++) out += h[i].toString(16).padStart(8, "0");
  return out;
}

// ---------------------------------------------------------------------------
// Code points.

/** Split a string into Unicode code points (columns are counted in these). */
export function toCodePoints(s: string): Int32Array {
  const out = new Int32Array(s.length);
  let n = 0;
  for (const ch of s) out[n++] = ch.codePointAt(0)!;
  return out.slice(0, n);
}

/** Start offsets of every line (offset 0 is line 1). */
export function lineStarts(cps: Int32Array): number[] {
  const starts = [0];
  for (let i = 0; i < cps.length; i++) if (cps[i] === 10) starts.push(i + 1);
  return starts;
}

// ---------------------------------------------------------------------------
// Significance mask (port of FAstWriter::BuildMask in VerseFlowExportMain.cpp).

const SP = 32, TAB = 9, LF = 10, CR = 13;

export function buildMask(t: Int32Array): Uint8Array {
  const n = t.length;
  const sig = new Uint8Array(n).fill(1);
  const at = (k: number): number => (k < n ? t[k] : 0);
  // frame stack: isString, brace depth (for interpolation code)
  const stack: { str: boolean; depth: number }[] = [{ str: false, depth: 0 }];
  let i = 0;
  while (i < n) {
    const c = t[i];
    const top = stack[stack.length - 1];
    if (top.str) {
      if (c === 92) { i += 2; continue; } // backslash
      if (c === 34) { stack.pop(); i++; continue; } // "
      if (c === 123) { stack.push({ str: false, depth: 0 }); i++; continue; } // {
      if (c === LF) { stack.pop(); sig[i] = 0; i++; continue; } // unterminated
      i++;
      continue;
    }
    if (c === SP || c === TAB || c === CR || c === LF) { sig[i] = 0; i++; continue; }
    if (c === 60 && at(i + 1) === 35 && at(i + 2) === 62) {
      // <#> indented comment: rest of line + following deeper or blank lines
      let lb = i;
      while (lb > 0 && t[lb - 1] !== LF) lb--;
      let base = 0;
      while (lb + base < n && (t[lb + base] === SP || t[lb + base] === TAB)) base++;
      let k = i;
      while (k < n && t[k] !== LF) sig[k++] = 0;
      while (k < n) {
        const next = k + 1;
        let ind = 0;
        while (next + ind < n && (t[next + ind] === SP || t[next + ind] === TAB)) ind++;
        const blank = next + ind >= n || t[next + ind] === LF || t[next + ind] === CR;
        if (!blank && ind <= base) break;
        sig[k++] = 0;
        while (k < n && t[k] !== LF) sig[k++] = 0;
      }
      i = k;
      continue;
    }
    if (c === 60 && at(i + 1) === 35) {
      // <# #> block comment (nested)
      let depth = 0;
      let k = i;
      while (k < n) {
        if (t[k] === 60 && at(k + 1) === 35) { depth++; sig[k] = 0; if (k + 1 < n) sig[k + 1] = 0; k += 2; continue; }
        if (t[k] === 35 && at(k + 1) === 62) { depth--; sig[k] = 0; if (k + 1 < n) sig[k + 1] = 0; k += 2; if (depth === 0) break; continue; }
        sig[k++] = 0;
      }
      i = k;
      continue;
    }
    if (c === 35) { // # line comment
      while (i < n && t[i] !== LF) sig[i++] = 0;
      continue;
    }
    if (c === 34) { stack.push({ str: true, depth: 0 }); i++; continue; }
    if (c === 39) {
      // char literal or quoted identifier part
      let k = i + 1;
      while (k < n && t[k] !== 39 && t[k] !== LF) k += t[k] === 92 ? 2 : 1;
      i = k < n && t[k] === 39 ? k + 1 : k;
      continue;
    }
    if (stack.length > 1) {
      if (c === 123) top.depth++;
      else if (c === 125) {
        if (top.depth === 0) { stack.pop(); i++; continue; }
        top.depth--;
      }
    }
    i++;
  }
  return sig;
}
