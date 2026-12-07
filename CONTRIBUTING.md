# Contributing

For people and coding agents. Every machine that uses this layout pulls `main`, so whatever lands there reaches all of them, possibly without anyone clicking anything. Keep `main` working: changes reach it only through pull requests, never a direct push.

## Workflow

1. Change the files in this repo, never the installed copies in `~/.config/herdr-app`.
2. Apply and check:
   ```sh
   scripts/sync.sh apply
   herdr-app check mods/<each mod you touched>
   herdr-app status   # "errors": [] is required
   ```
3. Look at the result in the Herdr window (or `herdr-app shot`).
4. Update the docs and the screenshot if needed (below).
5. Commit on a branch (`<type>/<short-name>`, e.g. `feat/bitbucket-ci`), push it and open a pull request to `main`. Merge it once it's checked on a machine.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/), one line, no body:

```text
<type>(<scope>): <what changed, in the imperative>
```

- **Types:** `feat` (something new people see), `fix` (a bug), `refactor` (same behavior), `docs` (README, guides), `chore` (scripts, config, housekeeping), `style` (look only: colors, spacing).
- **Scopes:** the mod or area: `my-changes`, `my-images`, `my-prs`, `my-sheet-tabs`, `layout`, `sync`, `screenshot`.

Examples:

```text
feat(my-prs): show the CI state for Bitbucket pull requests
fix(sync): keep files edited locally when the manifest is missing
style(my-changes): soften the removed-line background
docs: explain the Bitbucket token setup
```

## Keep the docs in step

In the same commit as the change:

- **README.md:** the "What's in it" table when a mod is added, removed or does something new; the settings table when the local config changes.
- **config.example.json:** every new setting, with its default.
- **AGENTS.md:** anything an agent installing or updating a machine needs to know or ask.
- **UPSTREAM.md:** any change to a cloned mod (`my-changes`, `my-sheet-tabs`) or to the layout's structure.

## Screenshot

The README shows `preview.png` from the `screenshots` branch. Retake it when the look changes (colors, panels, the tab bar), never by hand:

```sh
scripts/screenshot.sh /tmp/preview.png   # macOS: starts a throwaway Herdr with made-up data
scripts/publish-screenshot.sh /tmp/preview.png
```

`screenshot.sh` runs a separate Herdr (its own home and core session) filled with a fictional project and agents from `scripts/demo/`, so no real work can end up in a public picture. It opens a window for about 20 seconds and cleans up after itself. Look at the PNG before publishing, and publish only after the pull request is merged: the README shows the branch's image right away. `publish-screenshot.sh` commits it to the `screenshots` branch (`docs(screenshot): update preview`) and pushes; `main` never holds images.

## Settings and secrets

Nothing machine-specific in the repo: no organizations, workspaces, emails, hostnames, absolute home paths or tokens. Put it in the local config and read it from there. Before pushing, a quick check:

```sh
git grep -n -i -E "/Users/|/home/|token|password" -- ':!*.md' ':!LICENSE'
```

## Cloned Herdr mods

`my-changes` and `my-sheet-tabs` are modified copies of Herdr's shipped mods, and `layouts/my-layout.json` of its `main` layout. They don't receive Herdr's updates. Keep our changes small and listed in [UPSTREAM.md](UPSTREAM.md), and keep the one-line modification notice at the top of each cloned file (Apache-2.0 asks for it). Put new logic in separate files (like `my-sheet-tabs/update.js`) rather than inside the upstream code.

## Publishing on herdr.dev

Optional. Add the repo topic `herdr-layout` and a `RECIPE.md` (Herdr's AGENTS.md, "Layouts and mods other people made", describes it); it appears at herdr.dev/layouts within the hour.
