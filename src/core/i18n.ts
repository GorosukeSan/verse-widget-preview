// 表示の文言。言語を増やすときは src/i18n に JSON を 1 つ足し、ここの表に加える（足りない文言は英語になる）。
import en from "../i18n/en.json";
import ja from "../i18n/ja.json";

const TABLES: Record<string, Record<string, string>> = { en, ja };
export const LANGS = Object.keys(TABLES);
let table: Record<string, string> = en;
export let lang = "en";

/** "ja-JP" のような指定から、持っている言語を選ぶ */
export function setLang(want: string): void {
  lang = LANGS.find((l) => l === want.toLowerCase()) ?? LANGS.find((l) => l === want.toLowerCase().split(/[-_]/)[0]) ?? "en";
  table = TABLES[lang];
}
export const t = (key: string, ...args: unknown[]): string =>
  (table[key] ?? en[key as keyof typeof en] ?? key).replace(/\{(\d)\}/g, (_, i) => String(args[Number(i)] ?? ""));
