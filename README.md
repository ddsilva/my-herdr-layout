# my-herdr-layout

My layout and mods for the [Herdr](https://herdr.dev) desktop app, kept in one repo so every machine runs the same setup and picks up changes on its own.

![The layout with made-up data: three agents, the Preview panel showing a code file with syntax highlighting, and the Images and PRs buttons](https://raw.githubusercontent.com/ddsilva/my-herdr-layout/screenshots/preview.png)

## What's in it

| Piece | What it does |
| --- | --- |
| `my-layout` | Herdr's default layout, with the right panel extended by Preview, Images and PRs. |
| `my-changes` | Herdr's Changes panel with stronger added/removed line colors, a `+`/`−` gutter and syntax highlighting (JS/TS, JSON, CSS, PHP). |
| `my-images` | Thumbnails of the images pasted into the focused Claude Code session, numbered like `[Image #N]`, with a full-size view and previous/next. |
| `my-preview` | File preview with syntax highlighting. Lists files the agent mentions; Cmd-click a file path in the terminal to open it here. Based on [herdr-preview](https://github.com/jjeff/herdr-preview). |
| `my-prs` | Your open pull requests from GitHub (one org or all) or Bitbucket, with CI and review state. |
| `my-sheet-tabs` | Herdr's tab bar with the Preview, Images and PRs buttons and an **Update theme** button when this repo has a newer version. |

## Install on a machine

Ask the coding agent running in Herdr:

```text
Read https://github.com/ddsilva/my-herdr-layout/blob/main/AGENTS.md and install this layout here.
```

It clones the repo, asks how this machine should behave (which pull requests to list, how to update) and installs everything. [AGENTS.md](AGENTS.md) has the steps if you'd rather do it by hand.

## Per-machine settings

Each machine keeps its own settings in `~/.config/herdr-app/my-herdr-layout.local.json`, never in this repo. [config.example.json](config.example.json) shows the shape:

| Key | Values |
| --- | --- |
| `repo` | Where this repo is cloned on the machine. |
| `sync.mode` | `auto`: update on its own and say so. `notify`: show an **Update theme** button. `off`: never check. |
| `sync.intervalMinutes` | How often to check (minimum 5, default 30). |
| `prs.provider` | `github`, `bitbucket` or `off` (hides the PRs button). |
| `prs.org` | GitHub only: an organization to filter by, or `null` for all of yours. |
| `prs.workspace`, `prs.email`, `prs.tokenCommand` | Bitbucket only: the workspace, your Atlassian email, and a command that prints an API token (for example `security find-generic-password -s bitbucket-api -w`). |

## Requirements

- Herdr desktop app (built against 0.1.20).
- `git`, and `gh` logged in for GitHub pull requests.
- A Claude Code recent enough to report its status to Herdr (2.1.337 does; 2.1.81 doesn't), and no older copy ahead of it on the `PATH` (`which -a claude`).
- The Images panel finds a session through the `herdr-mobile-relay.session` label that [herdr-mobile-relay](https://github.com/0cv/herdr-mobile-relay)'s hooks put on Claude Code terminals. Without the relay it shows a hint instead of images.

## Updating

Machines with `sync.mode` `auto` or `notify` check this repo on their own. To update by hand:

```sh
~/dev/code/my-herdr-layout/scripts/sync.sh update
```

A file you edited directly in `~/.config/herdr-app` is never overwritten: the sync skips it and says so (`scripts/sync.sh status` lists them).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Two of the mods are modified copies of Herdr's own; [UPSTREAM.md](UPSTREAM.md) records where they came from and what changed.

## License

Apache-2.0, like Herdr. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
