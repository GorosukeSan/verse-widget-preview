// 解析エンジン・配置計算・WBP の取得のテスト。  npm test
import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as path from "node:path";
import { check } from "../src/core/check.ts";
import { loadProject } from "../src/core/load.ts";
import prelude from "../src/core/prelude.verse";
import { acesToLinear, linearToAces, toSrgb } from "../src/core/colors.ts";
import en from "../src/i18n/en.json";
import ja from "../src/i18n/ja.json";
import { setLang, t } from "../src/core/i18n.ts";
import { Index } from "../src/core/index.ts";
import { measure } from "../src/core/metrics.ts";
import { Query, makePrelude, type Request, type Result } from "../src/core/query.ts";
import { DEFAULTS, readSkins, setSkins, skinOf } from "../src/core/skins.ts";
import type { Step } from "../src/core/steps.ts";
import { toVerse, type Param } from "../src/core/params.ts";
import { plainText } from "../src/core/umg.ts";
import { layout, naturalSize, type Box, type View } from "../src/core/view.ts";
import { UefnMcp } from "../src/host/uefnMcp.ts";
import { isMaterial, extract, Thumbs, WHITE } from "../src/host/thumbs.ts";
import { skinKeys } from "../src/core/skins.ts";

const pre = makePrelude(prelude);
const HEAD = "using { /UnrealEngine.com/Temporary/UI }\nusing { /Fortnite.com/UI }\nusing { /Verse.org/Colors }\n";
/** src の中で mark が最初に出る所にカーソルを置いて解析する */
function run(src: string, mark: string, opt: Partial<Request> = {}, more: Record<string, string> = {}): Result {
  const ix = new Index(), text = HEAD + src;
  for (const [k, v] of Object.entries(more)) ix.set(k, HEAD + v, []);
  ix.set("a.verse", text, []);
  const lines = text.split("\n"), l = lines.findIndex((x) => x.includes(mark));
  return new Query(ix, pre).analyze({ file: "a.verse", line: l + 1, col: lines[l].indexOf(mark) + 1, ...opt });
}
function boxes(v: View): Box[] { const [w, h] = naturalSize(v, measure); return layout(v, w, h, measure); }
const texts = (v: View): string[] => [...(v.text ? [v.text.text] : []), ...v.kids.flatMap((k) => texts(k.view))];
const rect = (b: Box) => [b.x, b.y, b.w, b.h].map(Math.round);

const ROW = `
row_data := struct{Title:string = "", Count:int = 2}
MakeRow<public>(Data:row_data):widget =
    Back := color_block{DefaultColor := NamedColors.Red, DefaultDesiredSize := vector2{X := 200.0, Y := 50.0}}
    Label := text_block{DefaultText := StringToMessage(Data.Title), DefaultTextSize := 20.0}
    Box := overlay{}
    Box.AddWidget(overlay_slot{Widget := Back})
    Box.AddWidget(overlay_slot{Widget := Label, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Center})
    Box
StringToMessage<localizes>(S:string):message = "{S}"
MakeMenu():widget =
    Stack := stack_box{Orientation := orientation.Vertical}
    for (I := 0..1):
        Stack.AddWidget(stack_box_slot{Widget := MakeRow(row_data{Title := "Row {I}"}), Padding := margin{Top := 10.0}})
    Stack
`;

test("関数: 見本の値で部品を組み立てる", () => {
  const r = run(ROW, "MakeRow<public>", { context: "self" });
  assert.equal(r.items.length, 1);
  assert.deepEqual(rect(boxes(r.items[0].view)[0]), [0, 0, 200, 50]);
  assert.deepEqual(texts(r.items[0].view), ["Title"]); // 空のままの文字は項目の名前で埋まる
  assert.equal(r.assumptions.length, 0);
});
test("関数: 呼び出し元から見ると、そこで渡した値になる", () => {
  const first = run(ROW, "MakeRow<public>"), from = first.contexts.find((c) => c.id.startsWith("from:") && c.label.includes("MakeMenu"));
  assert.ok(from);
  const r = run(ROW, "MakeRow<public>", { context: from.id });
  assert.deepEqual(r.items.flatMap((i) => texts(i.view)), ["Row 0", "Row 1"]);
  assert.ok(r.items[0].screen); // 呼び出し元の画面の中でも見られる
});
test("変数: 関数の中の部品だけを見る", () => {
  const r = run(ROW, "Label := text_block", { context: "self" });
  assert.equal(r.items[0].view.kind, "text");
  assert.equal(r.items[0].screen?.kind, "overlay");
});
test("見本の値を Verse の式で書き換えられる", () => {
  const r = run(ROW, "MakeRow<public>", { context: "self" }), key = r.samples[0].key;
  assert.deepEqual(texts(run(ROW, "MakeRow<public>", { context: "self", samples: { [key]: 'row_data{Title := "Hello"}' } }).items[0].view), ["Hello"]);
});
test("縦並び: 余白を足して積む", () => {
  const b = boxes(run(ROW, "MakeMenu()").items[0].view);
  assert.deepEqual(rect(b[0]), [0, 0, 200, 120]);
});

const CLS = `
panel_base := class<abstract>:
    Title:string = "Base"
    GetColor():color = NamedColors.White
    CreateWidget():widget =
        Root := canvas{}
        Root.AddWidget(canvas_slot{Widget := text_block{DefaultText := ToMessage(Title)}, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true})
        Root.AddWidget(canvas_slot{Widget := color_block{DefaultColor := GetColor()}, Offsets := margin{Left := 10.0, Top := 20.0, Right := 30.0, Bottom := 40.0}, SizeToContent := false})
        Root
ToMessage<localizes>(S:string):message = "{S}"
panel_child := class(panel_base):
    Title<override>:string = "Child"
    GetColor<override>():color = NamedColors.Lime
`;
test("継承: 基底の画面を、派生の値と上書きで組み立てる", () => {
  const r = run(CLS, "panel_child := class"), v = r.items[0].view;
  assert.deepEqual(texts(v), ["Child"]);
  const b = boxes(v), block = b.find((x) => x.view.kind === "color")!;
  assert.deepEqual(rect(block), [10, 20, 30, 40]);
  assert.deepEqual(block.view.color!.map((x) => Math.round(toSrgb(Math.max(x, 0)) * 255)), [0, 255, 0]);
  const t0 = b.find((x) => x.view.kind === "text")!;
  assert.ok(Math.abs(t0.x + t0.w / 2 - 960) < 1 && Math.abs(t0.y + t0.h / 2 - 540) < 1);
});

const IFS = `
hud := class:
    Show(Player:player):void =
        if (UI := GetPlayerUI[Player]):
            Root := canvas{}
            Label := text_block{DefaultText := M("start")}
            Root.AddWidget(canvas_slot{Widget := Label, SizeToContent := true})
            UI.AddWidget(Root)
            if (IsAlly[Player]):
                Label.SetText(M("ally"))
            spawn{Tick(Label)}
    Tick(Label:text_block)<suspends>:void =
        loop:
            Sleep(1.0)
            Label.SetText(M("later"))
M<localizes>(S:string):message = "{S}"
IsAlly(P:player)<decides><transacts>:void = external {}
`;
test("仮定: 決まらない分岐は記録され、切り替えられる", () => {
  const r = run(IFS, "hud := class");
  assert.deepEqual(texts(r.items[0].view), ["ally"]);
  const a = r.assumptions.find((x) => x.text.includes("IsAlly"))!;
  assert.deepEqual(texts(run(IFS, "hud := class", { choices: { [a.key]: false } }).items[0].view), ["start"]);
});
test("時間: Sleep の先は、時間を進めると見える", () => {
  assert.ok(run(IFS, "hud := class").waited);
  assert.deepEqual(texts(run(IFS, "hud := class", { time: 1.5 }).items[0].view), ["later"]);
});
const WRAP = (align: string, first: string, ...then: string[]) => `
hud := class:
    Show(Player:player):void =
        if (UI := GetPlayerUI[Player]):
            Label := text_block{DefaultText := M("${first}"), DefaultTextSize := 16.0, AutoWrap := true, WrapWidth := 600.0}
            UI.AddWidget(canvas{Slots := array{canvas_slot{Offsets := margin{Right := 900.0, Bottom := 400.0}, SizeToContent := false, Widget := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := Label, HorizontalAlignment := horizontal_alignment.${align}}}}}}})
            spawn{Later(Label)}
    Later(Label:text_block)<suspends>:void =
${then.map((x) => `        Sleep(1.0)\n        Label.SetText(M("${x}"))`).join("\n")}
M<localizes>(S:string):message = "{S}"
`;
test("折り返し: Left の文字は、SetText の前に出ていた幅で折れる（実機の Slate と同じ）", () => {
  const LONG = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん ABCDEFGHIJ 0123456789 おわり";
  const lines = (src: string) => boxes(run(src, "hud := class", { time: 5 }).items[0].view).find((b) => b.view.kind === "text" && b.view.text!.text === LONG)!.lines!.map((l) => l.text);
  // 最初から長い文字: WrapWidth で折れる
  assert.equal(lines(WRAP("Left", LONG))[0], "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆ");
  // 短い文字のあとに長い文字: 短い文字の幅に縛られ、切れない語（ABCDEFGHIJ）の幅まで広がる
  assert.equal(lines(WRAP("Left", "みじかい", LONG))[0], "あいうえおか");
  // 間に空の文字をはさむと縛りが外れる
  assert.equal(lines(WRAP("Left", "みじかい", "", LONG)).length, 2);
  // Fill なら縛られない
  assert.equal(lines(WRAP("Fill", "みじかい", LONG)).length, 2);
});
test("構文エラーの間は、直前の正しい版で動く", () => {
  const ix = new Index(), q = new Query(ix, pre);
  ix.set("a.verse", HEAD + ROW, []);
  ix.set("a.verse", HEAD + ROW + "\nBroken( := {{", []);
  const r = q.analyze({ file: "a.verse", line: 6, col: 2, context: "self" });
  assert.equal(r.items.length, 1);
  assert.equal(r.stale.length, 1);
});
test("範囲つきの型への変換は、範囲の外なら失敗する", () => {
  const src = `ratio := type{_X:float where 0.0 <= _X, _X <= 1.0}\nMake():widget = color_block{DefaultOpacity := if (R := ratio[2.0]) then R else 0.25}\n`;
  assert.equal(run(src, "Make()").items[0].view.alpha, 0.25);
});
test("色: ACES → sRGB（実機の画面で測った値と同じになる）", () => {
  const hex = (c: [number, number, number]) => acesToLinear(c).map((x) => Math.round(toSrgb(x) * 255));
  const top: [number, number, number] = [0.02, 0.03, 0.13], mid: [number, number, number] = [0.17, 0.06, 0.3];
  const k = (24.5 / 48) / 0.55; // 背景の帯 24 本目
  assert.deepEqual(hex(top.map((x, i) => x + (mid[i] - x) * k) as [number, number, number]), [130, 21, 154]);
  assert.deepEqual(linearToAces([0, 1, 0]).map((x) => Number(x.toFixed(3))), [0.383, 0.813, 0.112]);
});
test("文字の幅: 実機で測った文との差が 4% より小さい", () => {
  for (const [s, size, w] of [["Select a Map", 52, 329], ["Pick a stage to start", 20, 195], ["Bumper Climb", 30, 199.5], ["catches the beam above. Let go to fly.", 18, 333]] as const) assert.ok(Math.abs(measure(s, size) / w - 1) < 0.04, s);
});

test("言語: どの辞書も同じ項目と同じ穴（{0}）を持つ", () => {
  assert.deepEqual(Object.keys(ja).sort(), Object.keys(en).sort());
  for (const k of Object.keys(en) as (keyof typeof en)[]) assert.deepEqual((ja[k].match(/\{\d\}/g) ?? []).sort(), (en[k].match(/\{\d\}/g) ?? []).sort(), k);
  setLang("ja-JP"); assert.equal(t("u.load"), "ロードを試す");
  setLang("fr"); assert.equal(t("u.load"), "Try to load");
});

const mock = require(path.resolve("test/mockMcp.js")) as { start(o: object): Promise<{ url: string; calls: string[]; close(): void }> };
test("WBP: 取得して配置まで計算する（入れ子も）", async () => {
  for (const toolset of ["UMGEditor.WidgetBlueprintEditorSubsystem", "UMGToolSet.UMGToolSet"]) {
    const s = await mock.start({ name: "W_Demo", toolset });
    try {
      const r = await new UefnMcp(s.url).load("UI.W_Demo"), b = layout(r.view, 1920, 1080, measure);
      assert.deepEqual(texts(r.view), ["Snowball Fight", "READY", "READY", "READY", "Note"]);
      assert.deepEqual(rect(b.find((x) => x.view.label === "Panel")!), [600, 60, 720, 200]);
      const title = b.find((x) => x.view.label === "Snowball Fight")!, Y = Math.round(title.y + title.h + 8);
      assert.equal(title.view.text!.size, 64); // 48pt
      assert.deepEqual(b.filter((x) => x.view.label === "Back").map(rect), [[0, 1016, 200, 64], [748, Y, 200, 64], [972, Y, 200, 64]]);
      assert.deepEqual([0, 3].map((i) => rect(b.find((x) => x.view.label === "Cell" + i)!)), [[5, 20, 90, 60], [105, 120, 90, 60]]);
      assert.deepEqual([...new Set(s.calls)].sort(), ["GetAssetContentRoots", "GetProperties", "GetWidgets", "ListWidgetBlueprints"]); // 読み取りだけ
    } finally { s.close(); }
  }
});
test("WBP: 失敗の理由を伝える", async () => {
  setLang("en");
  const s = await mock.start({}), b = await mock.start({ busy: true });
  try {
    await assert.rejects(new UefnMcp(s.url).load("W_None"), /was not found/);
    await assert.rejects(new UefnMcp(b.url).load("W_Demo"), /slow task/);
  } finally { s.close(); b.close(); }
  await assert.rejects(new UefnMcp(s.url).load("W_Demo"), /Cannot reach/);
});
test("UMG の文字: NSLOCTEXT などから本文を取り出す", () => {
  assert.equal(plainText('NSLOCTEXT("[A]", "B", "Say \\"hi\\"")'), 'Say "hi"');
  assert.equal(plainText("plain"), "plain");
});

const SHOP = `
rank := enum{Low, High}
shop_item := struct{Title:string = "", Price:int = 5, Accent:color = NamedColors.SteelBlue, Rank:rank = rank.Low, Note:?string = false}
Shop(Items:[]shop_item):widget =
    List := stack_box{Orientation := orientation.Vertical}
    for (Item : Items):
        Mark := if (Item.Rank = rank.High) then "!" else ""
        Note := if (N := Item.Note?) then N else "-"
        List.AddWidget(stack_box_slot{Widget := text_block{DefaultText := M("{Item.Title}{Mark} {Item.Price} {Note}"), DefaultTextColor := Item.Accent}})
    List
M<localizes>(S:string):message = "{S}"
`;
test("値の編集: 配列を増やし、型に合わせて中身を変える", () => {
  const r = run(SHOP, "Shop(Items"), s = r.samples[0];
  assert.equal(s.group, "param");
  const p = structuredClone(s.param) as Extract<Param, { kind: "array" }>;
  assert.equal(p.items.length, 3);
  assert.deepEqual(texts(run(SHOP, "Shop(Items", { samples: { [s.key]: toVerse(p)! } }).items[0].view), texts(r.items[0].view)); // 変えなければ同じ
  p.items.push(structuredClone(p.elem));
  const f = (p.items[3] as Extract<Param, { kind: "object" }>).fields;
  const at = (n: string) => f.find((x) => x.name === n)!;
  at("Title").value = { kind: "string", value: 'A "b" {c}\\' };
  at("Price").value = { kind: "int", value: 70 };
  (at("Rank").value as { value: string }).value = "High";
  (at("Accent").value as { value: string }).value = "#ff8000";
  (at("Note").value as Extract<Param, { kind: "option" }>).item = { kind: "string", value: "memo" };
  const v = run(SHOP, "Shop(Items", { samples: { [s.key]: toVerse(p)! } });
  assert.equal(texts(v.items[0].view)[3], 'A "b" {c}\\! 70 memo');
  assert.deepEqual(v.items[0].view.kids[3].view.text!.color.map((x) => Math.round(toSrgb(Math.max(x, 0)) * 255)), [255, 128, 0]);
  assert.ok(v.samples[0].changed);
  p.items.length = 0;
  assert.equal(run(SHOP, "Shop(Items", { samples: { [s.key]: toVerse(p)! } }).samples[0].key, s.key);
});
test("値の編集: 上に行を足しても、変えた値は残る", () => {
  const src = `Load():[]string = external {}\nMake():widget =\n    List := stack_box{Orientation := orientation.Vertical}\n    for (X : Load()):\n        List.AddWidget(stack_box_slot{Widget := text_block{DefaultText := M(X)}})\n    List\nM<localizes>(S:string):message = "{S}"\n`;
  const s = run(src, "Make()").samples.find((x) => x.group === "game")!;
  assert.ok(s);
  const samples = { [s.key]: 'array{"a", "b"}' };
  assert.deepEqual(texts(run(src, "Make()", { samples }).items[0].view), ["a", "b"]);
  assert.deepEqual(texts(run("\n# x\n" + src, "Make()", { samples }).items[0].view), ["a", "b"]);
});
test("どこからでも: 定数やデータの型からも、使っている画面へたどる", () => {
  const src = `Big:float = 40.0\n` + ROW.replace("DefaultTextSize := 20.0", "DefaultTextSize := Big");
  for (const m of ["Big:float", "row_data := struct", "StringToMessage<localizes>"]) assert.ok(run(src, m).items.length, m);
});
test("パッケージの説明文: 日英で同じ項目を持つ", () => {
  const fs = require("node:fs") as typeof import("node:fs"), read = (f: string) => Object.keys(JSON.parse(fs.readFileSync(f, "utf8"))).sort();
  assert.deepEqual(read("package.nls.json"), read("package.nls.ja.json"));
});
test("値の編集: 読めない式は、黙って空にせず知らせる", () => {
  const key = run(SHOP, "Shop(Items").samples[0].key, go = (x: string) => run(SHOP, "Shop(Items", { samples: { [key]: x } });
  assert.equal(texts(go('for (I := 1..5) do shop_item{Title := "T{I}"}').items[0].view).length, 5);
  assert.ok(go('for (I := 1..5): shop_item{Title := "T{I}"}').warnings.length);
});

// ---- イベントと関数呼び出し ----
const MENU = `
menu := class:
    Count:text_block = text_block{DefaultText := "0"}
    Plus:button_loud = button_loud{DefaultText := "Plus"}
    Open:button_quiet = button_quiet{DefaultText := "Open"}
    Info:text_block = text_block{DefaultText := "closed"}
    Done<private>:event(int) = event(int){}
    var N:int = 0
    MakeRoot<public>():widget =
        Open.OnClick().Subscribe(OnOpen)
        spawn{Run()}
        spawn{Finish()}
        stack_box{Slots := array{stack_box_slot{Widget := Count}, stack_box_slot{Widget := Plus}, stack_box_slot{Widget := Open}, stack_box_slot{Widget := Info}}}
    Run()<suspends>:void =
        loop:
            Plus.OnClick().Await()
            set N += 1
            Count.SetText("{N}")
            if (N >= 3):
                break
        Count.SetText("end")
    Finish()<suspends>:void =
        Got := Done.Await()
        defer:
            Info.SetText("bye")
        race:
            block:
                Sleep(2.0)
                Info.SetText("slow {Got}")
            block:
                Open.OnClick().Await()
                Info.SetText("fast {Got}")
        Info.SetText("after {Got}")
        Sleep(1.0)
    OnOpen(Message:widget_message):void =
        Info.SetText("open")
    SetCount(Value:int):void =
        set N = Value
        Count.SetText("{N}")
    Send(Value:int):void =
        Done.Signal(Value)
    Check(Value:int)<decides>:void =
        Value > N
`;
type Do = { fire: string } | { call: string; args?: Record<string, string> } | { wait: number };
function act(src: string, mark: string, ...list: Do[]): Result {
  let r = run(src, mark);
  const steps: Step[] = [];
  for (const d of list) {
    if ("wait" in d) steps.push({ kind: "wait", sec: d.wait });
    else if ("fire" in d) { const e = r.actions.events.find((x) => `${x.label}.${x.name}` === d.fire || x.name === d.fire); assert.ok(e, d.fire + " / " + r.actions.events.map((x) => `${x.label}.${x.name}`)); steps.push({ kind: "event", key: e.key, label: "" }); }
    else { const t = r.actions.targets[0], f = r.actions.funcs[t.cls].find((x) => x.name === d.call)!; steps.push({ kind: "call", on: t.key, fn: f.id, label: "", args: d.args }); }
    r = run(src, mark, { steps, context: r.context });
  }
  return r;
}
const shown = (r: Result) => texts(r.items[0].view).filter((x) => !["Plus", "Open"].includes(x)).join("|");

test("操作: クリックを待つ loop が、起こした回数だけ進む", () => {
  assert.equal(shown(act(MENU, "menu := class")), "0|closed");
  assert.equal(shown(act(MENU, "menu := class", { fire: "Plus.OnClick" })), "1|closed");
  assert.equal(shown(act(MENU, "menu := class", { fire: "Plus.OnClick" }, { fire: "Plus.OnClick" })), "2|closed");
  const end = act(MENU, "menu := class", ...Array(3).fill({ fire: "Plus.OnClick" }));
  assert.equal(shown(end), "end|closed");
  assert.ok(!end.actions.events.some((e) => e.label === "Plus"), "break のあとは、もう待っていない");
});
test("操作: Subscribe した関数が呼ばれ、関数を引数つきで呼べる", () => {
  assert.equal(shown(act(MENU, "menu := class", { fire: "Open.OnClick" })), "0|open");
  assert.equal(shown(act(MENU, "menu := class", { call: "SetCount", args: { Value: "41" } }, { fire: "Plus.OnClick" })), "end|closed");
  const no = act(MENU, "menu := class", { call: "Check", args: { Value: "-1" } });
  assert.equal(no.actions.done[0].ok, false);
});
test("操作: Signal・race・Sleep・defer を、順番どおりに動かす", () => {
  const sent = { call: "Send", args: { Value: "7" } };
  assert.equal(shown(act(MENU, "menu := class", sent)), "0|closed");
  assert.equal(shown(act(MENU, "menu := class", sent, { wait: 1 })), "0|closed");
  assert.equal(shown(act(MENU, "menu := class", sent, { wait: 2 })), "0|after 7");
  assert.equal(shown(act(MENU, "menu := class", sent, { fire: "Open.OnClick" })), "0|open"); // 待っていたもの → 登録された関数の順
  assert.equal(shown(act(MENU, "menu := class", sent, { wait: 3 })), "0|bye");
  assert.equal(act(MENU, "menu := class", sent).actions.next, 2);
});
test("操作: 部品の関数も呼べる。見つからない操作は、その行だけ失敗になる", () => {
  const r = run(MENU, "menu := class"), text = r.items[0].view.kids[0].view, f = r.actions.funcs[text.funcs!].find((x) => x.name === "SetText")!;
  const n = run(MENU, "menu := class", { context: r.context, steps: [{ kind: "event", key: "none", label: "" }, { kind: "call", on: text.ref!, fn: f.id, label: "", args: { In: '"hi"' } }] });
  assert.deepEqual(n.actions.done.map((d) => d.ok), [false, true]);
  assert.equal(shown(n), "hi|closed");
});

test("見本: 空の分類での絞り込みは、合うものとみなす。仮定で切り替えられる", () => {
  const src = `
entry := class:
    Category:string = ""
    Title:string = ""
MakeList(Entries:[]entry):widget =
    stack_box{Slots := for (Entry : Entries, Entry.Category = "item") { stack_box_slot{Widget := text_block{DefaultText := Entry.Title}} }}
`;
  const r = run(src, "MakeList");
  assert.equal(r.items[0].view.kids.length, 3);
  const a = r.assumptions.find((x) => x.text.includes("Category"))!;
  assert.equal(run(src, "MakeList", { choices: { [a.key]: false } }).items[0].view.kids.length, 0);
});

test("見た目: 仮の寸法が設定で変わり、書いていない項目と使えない値は仮のまま", () => {
  const v = run("Make():widget =\n    button_loud{DefaultText := \"Play\"}", "Make").items[0].view;
  const [w, h] = naturalSize(v, measure);
  assert.equal(h, 80);
  setSkins(readSkins({ button_loud: { height: 100, paddingX: "x", background: "url(x)", color: "#fff" }, button_quiet: { height: 10 }, "a;b": { height: 1 }, bad: 3 }));
  try {
    assert.deepEqual(naturalSize(v, measure), [w, 100]);
    assert.equal(skinOf(v).background, DEFAULTS.button_loud.background);
    assert.equal(skinOf(v).color, "#fff");
    assert.deepEqual(Object.keys(readSkins({ "a;b": { height: 1 }, bad: 3, ok: { uppercase: false } })), ["ok"]);
  } finally { setSkins({}); }
});

const body = (lines: string) => `
panel := class:
    Info:text_block = text_block{DefaultText := "-"}
    var N:int = 0
    Go:button_loud = button_loud{DefaultText := "Go"}
    MakeRoot():widget =
        spawn{Main()}
        stack_box{Slots := array{stack_box_slot{Widget := Info}, stack_box_slot{Widget := Go}}}
    Add():void =
        set N += 1
        Info.SetText("{N}")
    Helper()<suspends>:void =
        Sleep(1.0)
        Sleep(1.0)
    Main()<suspends>:void =
${lines.split("\n").map((x) => "        " + x).join("\n")}
`;
const info = (src: string, ...list: Do[]) => texts(act(src, "panel := class", ...list).items[0].view)[0];
test("並行: rush は残りも続け、race は取り消す", () => {
  const two = (w: string) => body(`${w}:\n    block:\n        Sleep(1.0)\n        Info.SetText("a")\n    block:\n        Sleep(2.0)\n        Info.SetText("b")\nSleep(9.0)`);
  assert.equal(info(two("rush"), { wait: 3 }), "b");
  assert.equal(info(two("race"), { wait: 3 }), "a");
});
test("並行: 2 回目の待ちのあとに取り消されても、defer は 1 回だけ動く", () => {
  assert.equal(info(body(`race:\n    block:\n        defer:\n            Add()\n        Helper()\n    Sleep(1.5)`), { wait: 5 }), "1");
});
test("並行: branch は、関数が終わるまで", () => {
  const src = body(`branch:\n    loop:\n        Sleep(1.0)\n        Add()\nSleep(2.5)`);
  assert.equal(info(src, { wait: 2 }), "2");
  assert.equal(info(src, { wait: 10 }), "2");
});
test("待ちが多すぎるとき・続きを覚えられないときは、知らせる", () => {
  const many = act(body(`loop:\n    Sleep(0.001)\n    Add()`), "panel := class", { wait: 600 });
  assert.ok(many.warnings.length > 0 && many.ms < 4000, String(many.ms));
  const lost = run(body(`Info.SetText("{Go.OnClick().Await().Player}x")`), "panel := class");
  assert.ok(lost.warnings.includes(t("w.lost")));
});
test("type{_X:[]int where …} の型からも、見本を作る", () => {
  const r = run(`counts := type{_X:[]int where _X.Length > 0}\nMakeList(Counts:counts):widget =\n    Box := stack_box{Orientation := orientation.Vertical}\n    for (C : Counts):\n        Box.AddWidget(stack_box_slot{Widget := text_block{DefaultText := ToText("{C + 1}")}})\n    Box\nToText<localizes>(S:string):message = "{S}"`, "MakeList");
  const got = texts(r.items[0].view);
  assert.equal(got.length, 3);
  assert.ok(got.every((x) => /^\d+$/.test(x)), got.join());
});

const rough = loadProject(path.resolve("test/rough")), rq = new Query(rough, makePrelude(prelude));
const at = (file: string, find: string, more: object = {}) => { const f = path.resolve("test/rough", file), l = rough.files.get(f)!.source.split(/\r?\n/), i = l.findIndex((x) => x.includes(find)); return rq.analyze({ file: f, line: i + 1, col: l[i].indexOf(find) + 1, ...more }); };
test("荒い書き方: 登録するだけの関数は、画面を作ったあとに動かす", () => {
  const r = at("one_giant.verse", "Hit(Ag");
  assert.deepEqual(texts(r.items[r.items.length - 1].view), ["SCORE 0", "HP OK"]);
});
test("荒い書き方: 1 つの式の入れ子・文字列の鍵・再帰・super の鎖", () => {
  assert.deepEqual(texts(at("nested_literal.verse", "MakeShopWrong").items[0].view), ["SHOP", "Sword", "100 G", "Shield", "800 G", "Potion of Very Long Name", "FREE", "Bow", "FREE"]);
  assert.deepEqual(texts(at("string_keys.verse", "make_settings").items[0].view), ["SETTINGS", "Sound", "ON", "Music (old)", "ON", "Voice", "CLOSE", "ON"]);
  assert.deepEqual(texts(at("async_state.verse", "DoIt").items[0].view), ["Find 3 keys", "Win a match", "???"]);
  assert.deepEqual(texts(at("more_rough.verse", "ShowRank").items[0].view), ["RESULT", "-- from the middle class --", "Score 7350 / Rank A", "extra 0:0", "extra 1:4"]);
});
test("点検: 仕込んだ問題を全部見つけ、問題の無い画面では何も言わない", () => {
  const rules = (r: ReturnType<typeof at>) => check(r.items[0].view, measure).map((x) => x.rule).sort();
  assert.deepEqual(rules(at("broken_layout.verse", "Make()")), ["contrast", "covered", "off-screen", "size-ignored", "small-text", "text-overflow", "text-overlap", "two-parents", "zero-size"]);
  assert.deepEqual(rules(at("string_keys.verse", "make_settings")), []);
  assert.deepEqual(rules(at("more_rough.verse", "ShowRank")), []);
});

test("プレイヤー: 既定は 1 人。2 人なら、押した人の画面だけが変わる", () => {
  const src = `dev := class(creative_device):
    var Cards:[player]text_block = map{}
    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers(), UI := GetPlayerUI[P]):
            Card := text_block{DefaultText := ToText("idle")}
            Go := button_loud{DefaultText := ToText("Go")}
            Go.OnClick().Subscribe(Press)
            if (set Cards[P] = Card) {}
            UI.AddWidget(stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := Card}, stack_box_slot{Widget := Go}}})
    Press(M:widget_message):void = if (C := Cards[M.Player]) then C.SetText(ToText("pressed"))
ToText<localizes>(S:string):message = "{S}"`;
  const look = (more: Partial<Request>) => run(src, "OnBegin", more).items.map((i) => texts(i.view)[0]);
  assert.deepEqual(look({}), ["idle"]);
  const press = (n: number) => ({ players: 2, who: 0, steps: [{ kind: "event" as const, key: run(src, "OnBegin", { players: 2, who: 0 }).actions.events.filter((e) => e.name === "OnClick")[n].key, label: "Go" }] });
  assert.deepEqual(look(press(0)), ["pressed", "idle"]);
  assert.deepEqual(look(press(1)), ["idle", "pressed"]);
  assert.deepEqual(look({ ...press(1), who: 2 }), ["pressed"]);
});
test("canvas_slot を返す関数は、画面の中の置き場所ごと見せる", () => {
  const r = run(`MakeSpot(Name:string):canvas_slot =\n    canvas_slot{Widget := color_block{DefaultDesiredSize := vector2{X := 100.0, Y := 40.0}}, Anchors := anchors{Minimum := vector2{X := 1.0, Y := 1.0}, Maximum := vector2{X := 1.0, Y := 1.0}}, Alignment := vector2{X := 1.0, Y := 1.0}, SizeToContent := true}`, "MakeSpot");
  assert.equal(r.items[0].view.kind, "canvas");
  assert.deepEqual(rect(layout(r.items[0].view, 1920, 1080, measure).find((b) => b.view.kind === "color")!), [1820, 1040, 100, 40]);
});
test("点検: 下地より中身が大きい", () => {
  const card = (slot: string) => run(`Make():widget =\n    overlay{Slots := array{overlay_slot{Widget := color_block{DefaultDesiredSize := vector2{X := 60.0, Y := 30.0}}${slot}}, overlay_slot{Widget := text_block{DefaultText := ToText("A long item name")}}}}\nToText<localizes>(S:string):message = "{S}"`, "Make");
  const rules = (r: Result) => check(r.items[0].view, measure).map((x) => x.rule);
  assert.ok(rules(card("")).includes("out-of-back"));
  assert.ok(rules(run(`Make():widget =\n    overlay{Slots := array{overlay_slot{Widget := color_block{DefaultOpacity := 0.7, DefaultDesiredSize := vector2{X := 60.0, Y := 30.0}}}, overlay_slot{Widget := text_block{DefaultText := ToText("A long item name")}}}}\nToText<localizes>(S:string):message = "{S}"`, "Make")).includes("out-of-back"), "半透明の下地");
  assert.ok(!rules(card(", HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Fill")).includes("out-of-back"));
});
test("canvas_slot: SizeToContent を省くと中身の大きさ。?Size := (0,0) は省いたのとは違う", () => {
  const size = (slot: string) => { const r = run(`Make():canvas =\n    canvas{Slots := array{${slot}}}`, "Make"); return rect(layout(r.items[0].view, 1920, 1080, measure).find((b) => b.view.kind === "color")!); };
  const block = "color_block{DefaultDesiredSize := vector2{X := 60.0, Y := 30.0}}", off = "Offsets := margin{Left := 5.0, Top := 6.0, Right := 200.0, Bottom := 100.0}";
  assert.deepEqual(size(`canvas_slot{Widget := ${block}, ${off}}`), [5, 6, 60, 30]);
  assert.deepEqual(size(`canvas_slot{Widget := ${block}, ${off}, SizeToContent := false}`), [5, 6, 200, 100]);
  assert.deepEqual(size(`MakeCanvasSlot(${block}, vector2{X := 5.0, Y := 6.0})`), [5, 6, 60, 30]);
  assert.deepEqual(size(`MakeCanvasSlot(${block}, vector2{X := 5.0, Y := 6.0}, ?Size := vector2{})`), [5, 6, 0, 0]);
});
test("待ち: branch の中の繰り返しが取り消されたときも defer が動く", () => {
  const r = run(`dev := class(creative_device):
    A:text_block = text_block{DefaultText := ToText("-")}
    Tick()<suspends>:void =
        defer:
            A.SetText(ToText("stopped"))
        loop:
            Sleep(1.0)
    Work()<suspends>:void =
        branch:
            Tick()
        Sleep(2.5)
    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers(), UI := GetPlayerUI[P]):
            UI.AddWidget(A)
        Work()
ToText<localizes>(S:string):message = "{S}"`, "OnBegin", { steps: [{ kind: "wait", sec: 4 }] });
  assert.deepEqual(texts(r.items[0].view), ["stopped"]);
});
test("localizes の引数の数値は、カンマと小数 3 桁までになる", () => {
  const one = (type: string, v: string) => texts(run(`Put<localizes>(V:${type}):message = "v={V}"\nMake():widget = text_block{DefaultText := Put(${v})}`, "Make").items[0].view)[0];
  assert.deepEqual([one("int", "1234"), one("int", "-1234567"), one("int", "999"), one("float", "1.0"), one("float", "1234.5"), one("float", "0.123456789"), one("float", "0.000123")], ["v=1,234", "v=-1,234,567", "v=999", "v=1", "v=1,234.5", "v=0.123", "v=0"]);
  assert.equal(one("string", `"{1234} {1.5}"`), "v=1234 1.500000");
});
test("点検: 位置だけ決めた影は見えない", () => {
  const rules = (more: string) => check(run(`Make():widget = text_block{DefaultText := M("a"), DefaultTextColor := NamedColors.White, DefaultShadowOffset := option{vector2{X := 2.0, Y := 2.0}}${more}}\nM<localizes>(S:string):message = "{S}"`, "Make").items[0].view, measure).map((x) => x.rule);
  assert.ok(rules("").includes("shadow-hidden"));
  assert.ok(!rules(", DefaultShadowOpacity := 0.8").includes("shadow-hidden"));
});
test("点検: ボタンの端どうしの重なり", () => {
  const rules = (x: number) => check(run(`Make():canvas = canvas{Slots := array{MakeCanvasSlot(button_regular{DefaultText := M("Alpha")}, vector2{X := 100.0, Y := 100.0}), MakeCanvasSlot(button_regular{DefaultText := M("Beta")}, vector2{X := ${x}.0, Y := 100.0})}}\nM<localizes>(S:string):message = "{S}"`, "Make").items[0].view, measure).map((i) => i.rule);
  assert.deepEqual([rules(250).includes("button-overlap"), rules(1200).includes("button-overlap")], [true, false]);
});
test("マテリアル: 見本の絵を使わず、仮の見た目にする。見た目はアセットの名前で決められる", () => {
  const v = run(`Make():widget = material_block{DefaultImage := Materials.M_Bar_material{}, DefaultDesiredSize := vector2{X := 400.0, Y := 40.0}}`, "Make").items[0].view;
  assert.deepEqual([v.kind, v.material, !!v.note, v.w, v.h], ["image", true, true, 400, 40]);
  assert.deepEqual(skinKeys(v), ["material_block", "M_Bar_material"]);
  const t2 = run(`Make():widget = texture_block{DefaultImage := Textures.T_Icon}`, "Make").items[0].view;
  assert.equal(t2.material, undefined);
  assert.deepEqual([isMaterial(Buffer.from("..MaterialInstanceConstant..")), isMaterial(Buffer.from("..MaterialExpressionScalarParameter..")), isMaterial(Buffer.from("..Texture2D.."))], [true, true, false]);
  assert.equal(isMaterial(Buffer.from("..MaterialEditorOnlyData..")), true); // 式の無い空のマテリアル
  // 中身の無い JPEG の並びが後ろにあっても、前にある本物の絵を使う
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 1), Buffer.from([0xff, 0xd9]), Buffer.alloc(50), Buffer.from([0xff, 0xd8, 0xff, 0xd9])]);
  assert.equal(extract(jpg)?.length, "data:image/jpeg;base64,".length + Math.ceil(306 / 3) * 4);
});

test("マテリアル: UI 用でないものは白い絵、UI 用と親の分からないものは仮の見た目", async () => {
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "vwp-mat-"));
  try {
    const put = (n: string, s: string) => fs.writeFileSync(path.join(d, n + ".uasset"), s);
    put("M_Surface", "..MaterialExpressionMultiply..MaterialDomain..");
    put("M_Ui", "..MaterialExpressionMultiply..MaterialDomain..MD_UI..");
    put("MI_Surface", "..MaterialInstanceConstant../Pkg/Mat/M_Surface..");
    put("MI_Ui", "..MaterialInstanceConstant../Pkg/Mat/M_Ui..");
    put("MI_Elsewhere", "..MaterialInstanceConstant../Other/Mat/M_NotHere..");
    const t = new Thumbs(d);
    assert.deepEqual(await Promise.all(["M_Surface", "MI_Surface", "M_Ui", "MI_Ui", "MI_Elsewhere"].map((n) => t.get("Mat." + n))), [WHITE, WHITE, null, null, null]);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
