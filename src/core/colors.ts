// 色の変換。Verse の color は ACES 2065-1（AP0）の線形値なので、画面に出すときに sRGB の線形値へ直す。
type V3 = [number, number, number];
const mul = (m: number[], [r, g, b]: V3): V3 => [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b];
const AP0_TO_SRGB = [2.5216861867, -1.1341309882, -0.3875551985, -0.2764799142, 1.3727190877, -0.0962391734, -0.015378065, -0.1529753359, 1.1683534008];
const SRGB_TO_AP0 = [0.4396329819, 0.3829886982, 0.1773783199, 0.0897764433, 0.8134394287, 0.096784128, 0.0175411704, 0.1115465500, 0.8709122796];
export const acesToLinear = (c: V3): V3 => mul(AP0_TO_SRGB, c);
export const linearToAces = (c: V3): V3 => mul(SRGB_TO_AP0, c);

// CSS の色名（Verse の NamedColors と同じ並び。sRGB の線形値）と、線形 ⇔ sRGB の変換
const T = "AliceBlue f0f8ff AntiqueWhite faebd7 Aqua 00ffff Aquamarine 7fffd4 Azure f0ffff Beige f5f5dc Bisque ffe4c4 Black 000000 BlanchedAlmond ffebcd Blue 0000ff BlueViolet 8a2be2 Brown a52a2a BurlyWood deb887 CadetBlue 5f9ea0 Chartreuse 7fff00 Chocolate d2691e Coral ff7f50 CornflowerBlue 6495ed Cornsilk fff8dc Crimson dc143c Cyan 00ffff DarkBlue 00008b DarkCyan 008b8b DarkGoldenrod b8860b DarkGray a9a9a9 DarkGreen 006400 DarkGrey a9a9a9 DarkKhaki bdb76b DarkMagenta 8b008b DarkOliveGreen 556b2f DarkOrange ff8c00 DarkOrchid 9932cc DarkRed 8b0000 DarkSalmon e9967a DarkSeaGreen 8fbc8f DarkSlateBlue 483d8b DarkSlateGray 2f4f4f DarkSlateGrey 2f4f4f DarkTurquoise 00ced1 DarkViolet 9400d3 DeepPink ff1493 DeepSkyBlue 00bfff DimGray 696969 DimGrey 696969 DodgerBlue 1e90ff FireBrick b22222 FloralWhite fffaf0 ForestGreen 228b22 Fuchsia ff00ff Gainsboro dcdcdc GhostWhite f8f8ff Gold ffd700 Goldenrod daa520 Gray 808080 Grey 808080 Green 008000 GreenYellow adff2f Honeydew f0fff0 HotPink ff69b4 IndianRed cd5c5c Indigo 4b0082 Ivory fffff0 Khaki f0e68c Lavender e6e6fa LavenderBlush fff0f5 LawnGreen 7cfc00 LemonChiffon fffacd LightBlue add8e6 LightCoral f08080 LightCyan e0ffff LightGoldenrodYellow fafad2 LightGray d3d3d3 LightGreen 90ee90 LightGrey d3d3d3 LightPink ffb6c1 LightSalmon ffa07a LightSeaGreen 20b2aa LightSkyBlue 87cefa LightSlateGray 778899 LightSlateGrey 778899 LightSteelBlue b0c4de LightYellow ffffe0 Lime 00ff00 LimeGreen 32cd32 Linen faf0e6 Magenta ff00ff Maroon 800000 MediumAquamarine 66cdaa MediumBlue 0000cd MediumOrchid ba55d3 MediumPurple 9370db MediumSeaGreen 3cb371 MediumSlateBlue 7b68ee MediumSpringGreen 00fa9a MediumTurquoise 48d1cc MediumVioletRed c71585 MidnightBlue 191970 MintCream f5fffa MistyRose ffe4e1 Moccasin ffe4b5 NavajoWhite ffdead Navy 000080 OldLace fdf5e6 Olive 808000 OliveDrab 6b8e23 Orange ffa500 OrangeRed ff4500 Orchid da70d6 PaleGoldenrod eee8aa PaleGreen 98fb98 PaleTurquoise afeeee PaleVioletRed db7093 PapayaWhip ffefd5 PeachPuff ffdab9 Peru cd853f Pink ffc0cb Plum dda0dd PowderBlue b0e0e6 Purple 800080 Red ff0000 RosyBrown bc8f8f RoyalBlue 4169e1 SaddleBrown 8b4513 Salmon fa8072 SandyBrown f4a460 SeaGreen 2e8b57 SeaShell fff5ee Sienna a0522d Silver c0c0c0 SkyBlue 87ceeb SlateBlue 6a5acd SlateGray 708090 SlateGrey 708090 Snow fffafa SpringGreen 00ff7f SteelBlue 4682b4 Tan d2b48c Teal 008080 Thistle d8bfd8 Tomato ff6347 Turquoise 40e0d0 Violet ee82ee Wheat f5deb3 White ffffff WhiteSmoke f5f5f5 Yellow ffff00 YellowGreen 9acd32".split(" ");
export const NAMED = new Map<string, [number, number, number]>();
export const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
export function hexToLinear(h: string): [number, number, number] | null {
  h = h.replace(/^#/, "");
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}/i.test(h)) return null;
  return [0, 2, 4].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16) / 255)) as [number, number, number];
}
for (let i = 0; i < T.length; i += 2) NAMED.set(T[i], hexToLinear(T[i + 1])!);
export function hsvToLinear(h: number, s: number, v: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const f = (n: number) => { const k = (n + h / 60) % 6; return toLinear(Math.max(0, Math.min(1, v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))); };
  return [f(5), f(3), f(1)];
}
