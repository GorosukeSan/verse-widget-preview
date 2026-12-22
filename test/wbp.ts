// 使い方: node out/test/wbp.js <名前> [MCP のアドレス]  「ロードを試す」と同じ取得をして、できたツリーを出す。
import { layout, naturalSize, type View } from "../src/core/view.ts";
import { measure } from "../src/core/metrics.ts";
import { setLang } from "../src/core/i18n.ts";
import { UefnMcp } from "../src/host/uefnMcp.ts";
setLang("ja");
const t0 = Date.now();
new UefnMcp(process.argv[3] ?? "http://127.0.0.1:8000/mcp").load(process.argv[2]).then((r) => {
  console.log(r.asset, r.count, `${Date.now() - t0}ms`);
  const [w, h] = naturalSize(r.view, measure), b = new Map(layout(r.view, w, h, measure).map((x) => [x.view, x]));
  const p = (v: View, d: number) => { const x = b.get(v); console.log("  ".repeat(d) + `${v.cls} "${v.label}" ${v.kind} ${x ? [x.x, x.y, x.w, x.h].map(Math.round) : "-"} ${v.note ?? ""}`); v.kids.forEach((k) => p(k.view, d + 1)); };
  p(r.view, 0);
}, (e) => console.log("失敗:", e.message));
