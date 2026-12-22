# Verse Widget Preview

> **Unofficial, independently maintained tool. Distributed under the Unreal Engine EULA — see [NOTICE.md](NOTICE.md) and [LICENSE.md](LICENSE.md).**
> 日本語: [README.ja.md](README.ja.md)

A VS Code extension (experimental) for UEFN. Put the cursor on a Verse variable, function or class, and it shows that widget's look and its widget tree side by side — without starting a UEFN session.

## Usage

1. Open a `.verse` file and press `Ctrl+Alt+W` (or the button at the top right of the editor) to open the preview.
2. Put the cursor on the variable, function or class you want to see. On a color constant or a data type, it finds a screen that uses it.
3. In the bar at the top, choose which caller the preview is for.

| Panel | What it does |
| --- | --- |
| Tree | The widget tree. Selecting a widget shows where it is on screen; double-click opens the code |
| Properties | The selected widget's values and where each value is written |
| Assumptions | Branches the code alone cannot decide. Toggle whether each holds |
| Values | Edit arguments, member variables and values decided at run time. Arrays can be added to, duplicated, reordered and trimmed |
| Actions | Fire events, call functions, advance time. Every action is kept in order and can be undone one by one |

- It runs as one player. Choosing "player 1 / player 2 of 2" in the top bar finds code that changes the other player's screen, or only updates the last player's screen.
- Code changes are picked up automatically: open files as you type, other files when saved. The refresh button reloads everything.
- With the arrow button (interact) on, you can click buttons inside the preview. Code waiting for a click (`Await`, `Subscribe`) continues from there.
- The eye button shows hidden widgets faintly. It turns on by itself when nothing is visible.
- Buttons, sliders and other standard widgets use stand-in looks. Select one and change its color, size or image per widget type under "Look" in Properties. Widget Blueprints can be given an image to show instead.
- The `<>` button in Values lets you write a Verse expression directly, e.g. `for (I := 1..5) do shop_item{Title := "Item {I}"}`
- Edited values are kept per workspace. Your Verse code is never changed.
- The image button (or `Ctrl+V`) sets a background. Images that are not 16:9 are cropped from the center.
- For Widget Blueprints, "Try to load" reads the layout from a running UEFN through its MCP server (read only).

## Settings

| Setting | Meaning |
| --- | --- |
| `verseWidgetPreview.language` | Display language (`auto` / `ja` / `en`) |
| `verseWidgetPreview.font` | Font used for text |
| `verseWidgetPreview.widgetStyles` | Overrides for the look of standard widgets (example below) |
| `verseWidgetPreview.extraRoots` | Extra Verse folders to read (shared libraries, etc.) |
| `verseWidgetPreview.mcpUrl` | Address of the UEFN MCP server |

```json
"verseWidgetPreview.widgetStyles": {
  "button_loud": { "background": "#ff8800", "radius": 8, "height": 72 },
  "button_regular": { "image": "art/button.png", "slice": 24 },
  "WBP_Card": { "image": "art/card.png", "width": 400, "height": 200 }
}
```

- Only the keys you write change. Colors are `#RRGGBB` or `#RRGGBBAA`; sizes are px on a 1080p screen.
- `slice` is the width of the image corners to keep (9-slice). Relative image paths start at the workspace folder.
- Changes made in the "Look" panel go to user settings, or to workspace settings when the workspace already has that widget type.

## Limits

- Glyphs come from a stand-in font. Text widths are matched to measurements from the real game.
- Standard buttons and sliders are drawn as simple shapes with sizes and colors measured from the game. The in-game art cannot be extracted; use `widgetStyles` to match its texture.
- Actions run only as far as the code shows. Server round trips and events raised by devices do not happen unless you fire them. Waits the preview cannot resume stop there.
- `AutoWrap` text is limited by the width of the text shown before, as in the game (for `Left` / `Center` slots). Only text that was on screen for at least one frame before `SetText` counts. With `PerCharacter`, as in the game, only words that do not fit on a line are broken between characters.
- Materials (`material_block`, or a material in a Widget Blueprint image) cannot be drawn; a stand-in with the material name is shown. The preview image stored in the asset (a sphere, or a checkerboard where it is transparent) is not used. To match the look, set an image or color under "Look" (`widgetStyles` keyed by the material name). A material that is not for UI (Material Domain other than User Interface) is drawn as a white square (or in its tint color), as in the game, when it can be traced inside the same project.
- Textures are drawn from the preview image stored in the asset. If that image is a JPEG, transparent areas show black. `Repeat` tiling treats the preview image size as the texture size (textures larger than 256 px tile finer than in the game).
- Text widths are measured from the game one character at a time. Some word combinations come out 2-3% wider than in the game.
- Rotation and scale are shown as notes only.
- Values set in a Widget Blueprint's Verse public fields are not applied to the loaded layout.
- Loading a Widget Blueprint asks UEFN about twice per widget. With UEFN in the background each call took 0.33 s; 21 widgets took about 15 s (UEFN v44.00).
- GridPanel spans and stretching columns, and WrapBox wrapping, are not supported. Collapsed widgets that the designer still shows are hidden, as at run time.
- Values set on placed actors in the level are not read. Start from the sample values and adjust them in Values.

## Build

```
npm install
npm run build        # dist and media/webview.js
npm test             # engine, layout, colors, value edits, WBP loading
node out/test/expect.js test/patterns/*/*.verse   # compare with the expected results (.json of the same name)
npm run package      # build the .vsix
```

- `src/core`: interpreter (interp), what to run (query), layout (view), value edits (params), actions (steps), standard widget looks (skins). No VS Code dependency.
- `src/host`: the extension host and UEFN communication. `src/webview`: the UI.
- `parser`: the Verse parser (derived from Unreal Engine source; see NOTICE.md).
- To add a language: add `src/i18n/<lang>.json` and `package.nls.<lang>.json`, then add it to `src/core/i18n.ts` and the setting's choices.
- Source comments are mostly in Japanese.

## License

Unreal Engine End User License Agreement — see [LICENSE.md](LICENSE.md) and [NOTICE.md](NOTICE.md).
