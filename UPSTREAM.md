# Upstream

What this repo copied from Herdr, from which version, and what it changed. Use it to rebuild a clone on a newer Herdr: clone the shipped piece again (`herdr-app do mod.clone '{"name":"changes","as":"my-changes"}'` into a scratch Herdr home, or copy it from the app's home), reapply the changes below, check, and update the version here.

| Ours | Herdr original | Cloned from | 
| --- | --- | --- |
| `layouts/my-layout.json` | `main` layout | 0.1.20 |
| `mods/my-changes` | `changes` mod | 0.1.20 |
| `mods/my-sheet-tabs` | `sheet-tabs` mod | 0.1.20 |

`mods/my-images` and `mods/my-prs` are this repo's own.

## `my-layout.json`

- The tab bar block uses `my-sheet-tabs` instead of `sheet-tabs`.
- In the `panel-body` stack: the Changes block uses `my-changes`, and two blocks were added: `images` (`my-images`, `{"bare": true}`) and `prs` (`my-prs`, `{"bare": true}`).

## `my-changes/main.js`

- **Row colors (`diffRow`):** added/removed rows get the theme's `ansi2`/`ansi1` at alpha `38` instead of `18`; a `+`/`−` column in the same color; the line number takes that color too. The diff's minimum width adds 32px instead of 20 for the new column.
- **Syntax highlighting:** `tokenize(rows, path)` (before the class) splits each diff line into keyword, string, function, type, number and comment tokens for JS/TS, JSON, CSS and PHP, carrying a block comment across lines within a hunk. `setLines` calls it after `diffRows`; `diffRow` draws the tokens as an `h_flex` of colored `div`s; `syntax(type, t)` maps them to `ansi5`, `ansi3`, `ansi4`, `ansi6` and `dim`. Other files render as before.

## `my-sheet-tabs/main.js`

- Imports `extraPanels`, `startThemeUpdates` and `themeUpdateButton` from `./update.js` (ours).
- `init` calls `startThemeUpdates(this, cx)`.
- `enabled` is `shared("workspace.panels")` plus `extraPanels(this)`: Files, Changes, Images, and PRs unless `prs.provider` is `off`. Herdr's welcome writes `workspace.panels`, and it can leave it empty (`[]`), which would hide Files and Changes, so this layout always adds all of its panels instead of relying on it.
- `panelWidths` and `iconWidths` count the Images (80px) and PRs (60px) buttons.
- The right side of the tab bar draws `themeUpdateButton(this, t)` before the panel buttons, and two panel buttons after Changes: `images` (`mods/my-images/image.svg`) and `prs` (`mods/my-prs/pr.svg`).
