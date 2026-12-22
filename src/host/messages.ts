// 拡張の本体と画面（webview）の間でやり取りするもの。
import type { Result } from "../core/query.ts";
import type { Skin, Skins } from "../core/skins.ts";
import type { Step } from "../core/steps.ts";
export interface WbpState { state: "loading" | "ok" | "error"; text: string }
export type ToView =
  | { type: "result"; result: Result; pinned: boolean; time: number; players: number; who: number; changed: boolean; wbp: Record<string, WbpState>; images: Record<string, string> }
  | { type: "status"; text: string; busy: boolean; pinned?: boolean }
  | { type: "images"; images: Record<string, string> }
  | { type: "config"; lang: string; font: string }
  /** 標準の部品などの見た目。images は、設定に書かれた場所 → data URL */
  | { type: "skins"; skins: Skins; images: Record<string, string>; missing: string[] }
  /** 背景の画像（data URL）。無ければ空 */
  | { type: "background"; data: string };
export type ToHost =
  | { type: "skin"; cls: string; patch: { [K in keyof Skin]?: Skin[K] | null } | null } | { type: "skinImage"; cls: string; data: string } | { type: "settings" }
  | { type: "ready" } | { type: "refresh" } | { type: "reset" }
  | { type: "open"; loc: { file: string; line: number; col: number } }
  | { type: "context"; id: string; of: string } | { type: "choice"; key: string; value: boolean | number; of: string } | { type: "sample"; key: string; text: string; of: string }
  | { type: "time"; value: number; of: string } | { type: "players"; players: number; who: number; of: string } | { type: "steps"; steps: Step[]; context: string; of: string } | { type: "pin"; on: boolean } | { type: "load"; asset: string }
  | { type: "background"; data: string };
