const esbuild = require("esbuild");
const prod = process.argv.includes("--production");
const fs = require("fs");
// parser のうち、コマンドとして動かす部分（Node の API を使う所）は入れない
const cutCli = { name: "cut-cli", setup(b) { b.onLoad({ filter: /[\\/]parser[\\/].*\.ts$/ }, (a) => ({ contents: fs.readFileSync(a.path, "utf8").split("// --- CLI (not bundled) ---")[0], loader: "ts" })); } };
const common = { plugins: [cutCli], bundle: true, logLevel: "info", minify: prod, sourcemap: !prod, loader: { ".verse": "text" } };
const jobs = process.argv.includes("--test")
  ? [{ ...common, entryPoints: ["test/engine.test.ts", "test/cli.ts", "test/survey.ts", "test/expect.ts", "test/wbp.ts", "test/list.ts", "test/gallery.ts"], platform: "node", format: "cjs", outdir: "out/test", minify: false }]
  : [
      { ...common, entryPoints: ["src/host/extension.ts"], platform: "node", format: "cjs", target: "node18", outfile: "dist/extension.js", external: ["vscode"] },
      { ...common, entryPoints: ["src/cli/main.ts"], platform: "node", format: "cjs", target: "node18", outfile: "dist/cli.js" },
      { ...common, entryPoints: ["src/webview/main.ts"], platform: "browser", format: "iife", target: "es2022", outfile: "media/webview.js" },
    ];
Promise.all(jobs.map((j) => esbuild.build(j))).catch(() => process.exit(1));
