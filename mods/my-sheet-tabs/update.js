// my-herdr-layout: per-machine config and the theme update check, kept out of the upstream sheet-tabs code.
import { div } from "gpui-kit";
import { exec, appHome, home, readTextFile, notify, checking, window } from "herdr";

const CONFIG = "my-herdr-layout.local.json";
const NOTIFIED = "my-herdr-layout.notified";

const remembered = () => { try { return localStorage.getItem(NOTIFIED); } catch { return null; } };
const remember = (value) => { try { localStorage.setItem(NOTIFIED, value); } catch {} };

/** Panels this layout always shows, whatever Herdr's welcome left in workspace.panels (it can be empty). */
export function extraPanels(view) {
  return view.layoutConfig?.prs?.provider === "off" ? ["files", "changes", "images", "preview"] : ["files", "changes", "images", "prs", "preview"];
}

/** Loads the local config, then checks the repo for a newer theme on the configured interval. */
export function startThemeUpdates(view, cx) {
  view.layoutConfig = null; view.themeUpdate = null; view.themeBusy = false;
  if (checking()) return;
  cx.spawn(async (cx) => {
    const text = await readTextFile(`${appHome()}/${CONFIG}`).catch(() => null);
    try { view.layoutConfig = text ? JSON.parse(text) : {}; } catch { view.layoutConfig = {}; }
    cx.notify();
    const sync = view.layoutConfig.sync ?? {};
    await announceApplied();
    if (!view.layoutConfig.repo || (sync.mode ?? "notify") === "off") return;
    const minutes = Math.max(5, sync.intervalMinutes ?? 30);
    cx.timer.after(10000, (cx) => checkThemeUpdate(view, cx));
    cx.timer.every(minutes * 60000, (cx) => { if (window()?.visible) checkThemeUpdate(view, cx); });
  });
}

// sync.sh writes the applied commit; the copy that runs after a reload announces it once.
async function announceApplied() {
  const applied = (await readTextFile(`${appHome()}/.my-herdr-layout/last-applied`).catch(() => null))?.trim();
  if (!applied || applied === remembered()) return;
  if (remembered() !== null) notify({ title: "Theme updated", body: applied.replace(/^\S+ /, ""), level: "info" });
  remember(applied);
}

const script = (view) => `${view.layoutConfig.repo.replace(/^~(?=\/)/, home())}/scripts/sync.sh`;

function checkThemeUpdate(view, cx) {
  if (view.themeBusy) return;
  cx.spawn(async (cx) => {
    const result = await exec(script(view), ["check"], { timeout: 60000 }).catch((error) => ({ code: 1, stdout: "", stderr: String(error) }));
    const line = result.stdout.trim();
    const behind = /^behind \d+ (\S+) (.*)$/.exec(line);
    if (behind && (view.layoutConfig.sync?.mode ?? "notify") === "auto") return runThemeUpdate(view, cx);
    view.themeUpdate = behind ? { subject: behind[2] } : line.startsWith("blocked") ? { blocked: line.slice(8) } : null;
    cx.notify();
  });
}

function runThemeUpdate(view, cx) {
  view.themeBusy = true; cx.notify();
  cx.spawn(async (cx) => {
    const result = await exec(script(view), ["update"], { timeout: 120000 }).catch((error) => ({ code: 1, stdout: "", stderr: String(error) }));
    view.themeBusy = false;
    if (result.code !== 0) {
      const skipped = /edited locally/.test(result.stderr);
      notify({ title: skipped ? "Theme updated, some files kept" : "Theme update failed", level: "warning",
        body: skipped ? "Files edited on this machine were not replaced. Run scripts/sync.sh status in the repo." : (result.stderr || result.stdout).trim().slice(0, 300) });
    }
    view.themeUpdate = null;
    await announceApplied();
    cx.notify();
  });
}

/** The tab bar's "Update theme" button, or nothing when the theme is current. */
export function themeUpdateButton(view, t) {
  const update = view.themeUpdate;
  if (!update && !view.themeBusy) return null;
  if (update?.blocked) {
    return div().id("theme-update").h(28).px(9).mr(6).flex().items_center().rounded(7).text_size(12).text_color(t.blocked)
      .tooltip(`Theme sync is paused: ${update.blocked}`).child("Theme sync paused");
  }
  return div().id("theme-update").h(28).px(10).mr(6).flex().items_center().rounded(7).text_size(12)
    .bg(t.accent).text_color(t.accent_foreground).cursor_pointer()
    .when(Boolean(update?.subject), (el) => el.tooltip(`New theme version: ${update.subject}`))
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click((_e, cx) => { if (!view.themeBusy) runThemeUpdate(view, cx); })
    .child(view.themeBusy ? "Updating theme…" : "Update theme");
}
