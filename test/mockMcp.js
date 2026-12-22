// UEFN の MCP の代わり。Widget Blueprint を 1 つ持っているふりをする（取得と変換のテスト用）。
// 使い方: node test/mockMcp.js [ポート] [Widget Blueprint の名前]
const http = require("node:http");
const c = (r, g, b, a = 1) => ({ r, g, b, a });
const canvasSlot = (l, t, r, b, ax, ay, al, auto = false, z = 0) => ({ LayoutData: { offsets: { left: l, top: t, right: r, bottom: b }, anchors: { minimum: { x: ax, y: ay }, maximum: { x: ax, y: ay } }, alignment: { x: al[0], y: al[1] } }, bAutoSize: auto, ZOrder: z });
const text = (s, size, justify = "Left") => ({ Text: `NSLOCTEXT("[T]", "K", "${s}")`, Font: { fontObject: { refPath: "/Engine/F" }, typefaceFontName: "Black", size, outlineSettings: { outlineSize: 0 } }, ColorAndOpacity: { specifiedColor: c(1, 1, 1) }, Justification: "ETextJustify::" + justify, AutoWrapText: false, WrapTextAt: 0 });
function build(name) {
  const base = `/Demo/UI/${name}.${name}`, inner = "/Demo/UI/W_Part.W_Part";
  const W = (bp, n, cls, parent, props, slot) => ({ bp, n, cls, parent, props, slot });
  const all = [
    W(base, "Root", "/Script/UMG.CanvasPanel", null, {}),
    W(base, "Panel", "/Script/UMG.Image", "Root", { Brush: { imageSize: { x: 32, y: 32 }, resourceObject: null, tintColor: { specifiedColor: c(0.02, 0.05, 0.2, 0.9) }, drawAs: "RoundedBox", outlineSettings: { cornerRadii: { x: 24, y: 24, z: 24, w: 24 } } }, ColorAndOpacity: c(1, 1, 1) }, canvasSlot(0, 60, 720, 200, 0.5, 0, [0.5, 0])),
    W(base, "Box", "/Script/UMG.VerticalBox", "Root", {}, canvasSlot(0, 84, 0, 0, 0.5, 0, [0.5, 0], true, 1)),
    W(base, "Title", "/Script/UMG.TextBlock", "Box", text("Snowball Fight", 48, "Center"), { Padding: { left: 0, top: 0, right: 0, bottom: 8 }, Size: { value: 1, sizeRule: "Automatic" }, HorizontalAlignment: "HAlign_Center", VerticalAlignment: "VAlign_Fill" }),
    W(base, "Row", "/Script/UMG.HorizontalBox", "Box", {}, { Padding: { left: 0, top: 0, right: 0, bottom: 0 }, Size: { value: 1, sizeRule: "Automatic" }, HorizontalAlignment: "HAlign_Center", VerticalAlignment: "VAlign_Fill" }),
    ...["A", "B"].map((x) => W(base, "Part" + x, inner + "_C", "Row", {}, { Padding: { left: 12, top: 0, right: 12, bottom: 0 }, Size: { value: 1, sizeRule: "Automatic" }, HorizontalAlignment: "HAlign_Fill", VerticalAlignment: "VAlign_Center" })),
    // 44.00 の実物と同じ形: 入れ子のクラスに _C が付かない、文字は /Game の UEFN_TextBlock、格子の余白は格子の側
    W(base, "Plain", inner, "Root", {}, canvasSlot(0, 0, 200, 64, 0, 1, [0, 1])),
    W(base, "Note", "/Game/Valkyrie/UMG/UEFN_TextBlock.UEFN_TextBlock_C", "Root", text("Note", 20), canvasSlot(0, 0, 0, 0, 1, 1, [1, 1], true)),
    W(base, "Grid", "/Script/UMG.UniformGridPanel", "Root", { SlotPadding: { left: 5, top: 5, right: 5, bottom: 5 } }, canvasSlot(0, 0, 200, 200, 0, 0, [0, 0])),
    ...[0, 1, 2, 3].map((i) => W(base, "Cell" + i, "/Script/UMG.Image", "Grid", { Brush: { imageSize: { x: 60, y: 60 } }, ColorAndOpacity: c(1, 1, 1) }, { Row: i >> 1, Column: i % 2, HorizontalAlignment: "HAlign_Fill", VerticalAlignment: "VAlign_Center" })),
    W(inner, "Size", "/Script/UMG.SizeBox", null, { WidthOverride: 200, HeightOverride: 64 }),
    W(inner, "Over", "/Script/UMG.Overlay", "Size", {}, { Padding: { left: 0, top: 0, right: 0, bottom: 0 }, HorizontalAlignment: "HAlign_Fill", VerticalAlignment: "VAlign_Fill" }),
    W(inner, "Back", "/Script/UMG.Image", "Over", { Brush: { imageSize: { x: 32, y: 32 }, tintColor: { specifiedColor: c(1, 1, 1) }, drawAs: "Image" }, ColorAndOpacity: c(0.9, 0.3, 0.05) }, { HorizontalAlignment: "HAlign_Fill", VerticalAlignment: "VAlign_Fill" }),
    W(inner, "Label", "/Script/UMG.TextBlock", "Over", text("READY", 26), { HorizontalAlignment: "HAlign_Center", VerticalAlignment: "VAlign_Center" }),
  ];
  return { base, inner, all };
}
/** toolset: 古い版の名前にすると、新しい名前は「見つからない」と答える */
function start({ port = 0, name = "W_Demo", toolset = "UMGEditor.WidgetBlueprintEditorSubsystem", busy = false } = {}) {
  const { base, inner, all } = build(name), calls = [];
  const ok = (v) => ({ content: [{ type: "text", text: JSON.stringify({ returnValue: v }) }] });
  const bad = (t) => ({ isError: true, content: [{ type: "text", text: t }] });
  const ref = (w) => `${w.bp}:WidgetTree.${w.n}`;
  const run = ({ toolset_name: ts, tool_name: tn, arguments: a }) => {
    calls.push(tn);
    if (busy) return { content: [{ type: "text", text: "The editor is running a slow task: Saving" }] };
    if (tn === "GetAssetContentRoots") return ok(["/Demo/"]);
    if (tn === "GetProperties") {
      const slot = a.instance.refPath.endsWith(".Slot"), w = all.find((x) => ref(x) === a.instance.refPath.replace(/\.Slot$/, "")), have = { Visibility: "ESlateVisibility::Visible", RenderOpacity: 1, bIsEnabled: true, ...w.props };
      const src = slot ? w.slot : have, no = a.properties.find((p) => !(p in src));
      return no ? bad(`Property '${no}' not found`) : ok(JSON.stringify(Object.fromEntries(a.properties.map((p) => [p, src[p]]))));
    }
    if (ts !== toolset) return bad(`Toolset '${ts}' not found`);
    if (tn === "ListWidgetBlueprints") return ok([{ refPath: base }, { refPath: inner }]);
    if (tn === "GetWidgets") return ok({ info: {}, widgets: all.filter((w) => w.bp === a.widgetBlueprint.refPath).map((w) => ({ widget: { refPath: ref(w) }, parent: w.parent ? { refPath: `${w.bp}:WidgetTree.${w.parent}` } : null, slot: w.slot ? { refPath: ref(w) + ".Slot" } : null, namedSlotHost: null, widgetClassPath: { refPath: w.cls }, widgetName: w.n })) });
    return bad("unknown tool");
  };
  const s = http.createServer((q, r) => {
    let b = "";
    q.on("data", (x) => (b += x));
    q.on("end", () => {
      const m = JSON.parse(b);
      if (m.method === "initialize") { r.setHeader("Mcp-Session-Id", "test"); return r.end(JSON.stringify({ jsonrpc: "2.0", id: m.id, result: {} })); }
      if (!m.id) { r.statusCode = 202; return r.end(); }
      r.setHeader("Content-Type", "text/event-stream");
      r.end(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: m.id, result: run(m.params.arguments) })}\n\n`);
    });
  });
  return new Promise((done) => s.listen(port, "127.0.0.1", () => done({ url: `http://127.0.0.1:${s.address().port}/mcp`, calls, close: () => s.close() })));
}
module.exports = { start };
if (require.main === module) start({ port: Number(process.argv[2] || 8123), name: process.argv[3] }).then((x) => console.log(x.url));
