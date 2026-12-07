# Agent guide

You are setting up or maintaining this Herdr layout on one machine. Read Herdr's own guide first (`~/.config/herdr-app/AGENTS.md`, or `$HERDR_APP_HOME/AGENTS.md`): it explains layouts, mods, `herdr-app check` and the commands used below.

## Rules

- **The repo is the source of truth.** Change files here, then run `scripts/sync.sh apply`. Never edit the installed copies in `~/.config/herdr-app` to change the shared layout.
- **Nothing machine-specific goes in the repo.** Organizations, workspaces, emails, hostnames, home paths and tokens live in `~/.config/herdr-app/my-herdr-layout.local.json`.
- **Never edit Herdr's shipped mods or layouts** (`changes`, `sheet-tabs`, `main`, …). Herdr replaces them on every start. Ours are clones with a `my-` prefix.
- **Don't run `sync.sh apply --force`** on a machine without showing the person `scripts/sync.sh status` first: it overwrites local edits.
- Commit and push only when the person asks, following [CONTRIBUTING.md](CONTRIBUTING.md). Never push to `main`: changes go through a branch and a pull request.

## First install on a machine

1. **Check the requirements.** Herdr desktop app running (`herdr-app status`), `git`. Note the app version: this layout was built on 0.1.20; on a much newer Herdr, read [UPSTREAM.md](UPSTREAM.md) before installing.
   Then check the coding agents Herdr will run. Agents only appear in Herdr's Agents list (and in the Images panel) when they report their status with OSC 7501:
   - `which -a claude` must list the newest install first. A stale system-wide copy (often `/usr/local/bin/claude`) can shadow the current one in `~/.local/bin` and runs instead of it.
   - `claude --version`: 2.1.337 is confirmed to report its status; 2.1.81 does not. If it's older than 2.1.337, suggest `claude update` (and removing the stale copy) before going on.
   - To confirm on a running session: `hc get <terminal> --json` shows `"reported": true`.
2. **Clone the repo** where the person keeps code (ask; default `~/dev/code/my-herdr-layout`).
3. **Ask the person**, one question at a time, and explain each choice:
   - **Pull requests panel:** GitHub filtered to one organization (which?), GitHub with all their PRs, Bitbucket (workspace, Atlassian email, and how to read the API token: suggest storing it in the Keychain and a `security find-generic-password -s <name> -w` command), or off. For GitHub, check `gh auth status`.
   - **Updates:** `auto` (update and announce), `notify` (an **Update theme** button), or `off`; and the interval (default 30 minutes).
   - **Images panel:** it needs [herdr-mobile-relay](https://github.com/0cv/herdr-mobile-relay)'s session hooks. If the relay isn't installed, say the panel will only show a hint; don't install the relay unless asked.
4. **Write the local config** to `~/.config/herdr-app/my-herdr-layout.local.json` (shape in [config.example.json](config.example.json); `repo` may start with `~/`).
5. **Install:** `scripts/sync.sh apply`. If it skips files, run `scripts/sync.sh status`, show the person the differences, and use `--force` only with their OK.
6. **Verify:** `herdr-app check <repo>/mods/<name>` for each mod, then `herdr-app do layout.switch '{"name":"my-layout"}'`, then `herdr-app status` must show `"errors": []`. Ask the person to look at the window: Images and PRs buttons on the right of the tab bar, colored diffs in Changes.

## Updating a machine

- `scripts/sync.sh update`: fast-forward pull, then apply. It refuses to pull over uncommitted changes or a diverged branch.
- `scripts/sync.sh check`: what the tab bar's update check runs (`up-to-date`, `behind <n> <sha> <subject>`, or `blocked <reason>`).
- Files the person edited in `~/.config/herdr-app` are skipped, never overwritten. To keep such an edit, move it into the repo and commit it; to drop it, `apply --force` after asking.

## Changing the layout

1. Edit the files in this repo.
2. `scripts/sync.sh apply`, then `herdr-app check` the mods you touched and `herdr-app status` for errors. Herdr reloads mods on save; look at the window, or `herdr-app shot` it.
3. Follow [CONTRIBUTING.md](CONTRIBUTING.md): commit message, README, screenshot.

## How it fits together

- `scripts/sync.sh` copies `layouts/*.json` and `mods/**` into Herdr's home (`$HERDR_APP_HOME`, default `~/.config/herdr-app`). It copies instead of symlinking because Herdr's file watcher does not follow symlinks: a symlinked mod is not reloaded when its file changes. It keeps a hash manifest in `~/.config/herdr-app/.my-herdr-layout/` to tell its own copies from local edits, and writes the applied commit to `last-applied`.
- `mods/my-sheet-tabs/update.js` reads the local config, adds the Images/PRs panels, runs `sync.sh check` on the interval, shows the **Update theme** button (or updates on its own in `auto` mode), and announces an applied version once with a Herdr toast.
- `mods/my-prs` reads `prs` from the local config: GitHub through `gh api graphql`, Bitbucket through its REST API with the token from `tokenCommand`.
- `mods/my-images` reads the focused terminal's `herdr-mobile-relay.session` label, finds `/tmp/claude-<uid>/*/<session>/images`, and copies the images into its own `.cache/` (Herdr's `image()` only reads files under its home).
