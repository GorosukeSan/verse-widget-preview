// 本物の VS Code（いつもの設定とは別のフォルダ）で拡張を動かし、画面を撮る。
// 使い方: node test/vscode.js <作業フォルダ> <手順.js> （playwright-core の場所は環境変数 PLAYWRIGHT で渡す）
// 手順.js は module.exports = async ({ open, command, frame, page, shot, wait }) => { … }
const path = require("node:path"), fs = require("node:fs");
const { _electron } = require(process.env.PLAYWRIGHT || "playwright-core");
const EXE = process.env.CODE_EXE || "C:/Program Files/Microsoft VS Code/Code.exe";
(async () => {
  const [work, script, locale = "ja"] = process.argv.slice(2).map((x, i) => (i < 2 ? path.resolve(x) : x));
  const user = path.join(work, "user" + Date.now()), shots = path.join(work, "shots");
  fs.mkdirSync(path.join(user, "User"), { recursive: true });
  fs.mkdirSync(shots, { recursive: true });
  fs.writeFileSync(path.join(user, "User", "settings.json"), JSON.stringify({
    "workbench.startupEditor": "none", "security.workspace.trust.enabled": false, "telemetry.telemetryLevel": "off", "update.mode": "none", "workbench.colorTheme": "Default Dark Modern", "window.restoreWindows": "none",
    "extensions.autoCheckUpdates": false, "extensions.autoUpdate": false, "workbench.secondarySideBar.defaultVisibility": "hidden", "chat.disableAIFeatures": true, "editor.minimap.enabled": false, "workbench.tips.enabled": false, "files.associations": { "*.verse": "verse" },
    "verseWidgetPreview.language": locale, ...JSON.parse(process.env.VWP_SETTINGS || "{}"),
  }));
  const ext = path.resolve(__dirname, "..");
  const app = await _electron.launch({
    executablePath: EXE,
    args: ["--user-data-dir=" + user, "--extensions-dir=" + path.join(work, "ext"), "--extensionDevelopmentPath=" + ext, "--skip-welcome", "--skip-release-notes", "--disable-workspace-trust", "--new-window", "--no-sandbox", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"],
  });
  const page = await app.firstWindow();
  const wait = (ms) => page.waitForTimeout(ms);
  await page.waitForSelector(".monaco-workbench", { timeout: 60000 });
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setSize(1600, 1000); });
  await wait(2500);
  const command = async (text) => { await page.keyboard.press("F1"); await wait(400); await page.keyboard.type(text); await wait(700); await page.keyboard.press("Enter"); await wait(700); };
  /** ファイルを開き、行と列へ移る */
  const open = async (file, line, col = 1) => {
    await page.keyboard.press("Control+1"); await wait(200);
    // 動いている VS Code に、もう一度起動した側から「この場所を開く」と頼む
    require("node:child_process").spawnSync(EXE, ["--user-data-dir=" + user, "--reuse-window", "--goto", `${path.normalize(file)}:${line}:${col}`], { timeout: 15000, stdio: "ignore" });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].focus());
    await wait(1500);
  };
  const frame = async () => {
    for (let i = 0; i < 40; i++) { for (const f of page.frames()) if (await f.$("#app").catch(() => null)) return f; await wait(250); }
    throw new Error("webview が見つかりません");
  };
  const shot = (name) => page.screenshot({ scale: "css", path: path.join(shots, name + ".png") }).then(() => console.log("shot", path.join(shots, name + ".png")));
  let code = 0;
  try { await require(script)({ open, command, frame, page, shot, wait, app }); } catch (e) { code = 1; console.error(e); await shot("error").catch(() => {}); }
  await app.close().catch(() => {});
  process.exit(code);
})();
