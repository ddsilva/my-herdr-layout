#!/usr/bin/env bash
# Installs this repo's layout and mods into Herdr, and keeps them updated.
#   sync.sh apply [--force]   copy repo files into Herdr (skips files edited locally unless --force)
#   sync.sh check             fetch and report: up-to-date | behind <n> <sha> <subject> | blocked <reason>
#   sync.sh update            pull (fast-forward only), then apply
#   sync.sh status            show local edits that block an apply
set -euo pipefail

REPO=$(cd "$(dirname "$0")/.." && pwd -P)
HERDR_HOME=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
STATE="$HERDR_HOME/.my-herdr-layout"
MANIFEST="$STATE/manifest"

hash_file() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

# Repo-relative paths that get installed: the layout and every file under mods/, minus caches.
tracked() {
  (cd "$REPO" && find layouts -maxdepth 1 -name '*.json' -type f
   cd "$REPO" && find mods -type f ! -path '*/.cache/*' ! -name '.DS_Store' ! -name '*.d.ts' ! -name 'jsconfig.json') | sort
}

recorded() { [ -f "$MANIFEST" ] && awk -v p="$1" '$2 == p { print $1 }' "$MANIFEST" || true; }

# A destination is locally edited when it exists and matches neither the repo nor what we last installed.
edited() {
  local path=$1 dest="$HERDR_HOME/$1" source="$REPO/$1" installed current
  [ -f "$dest" ] || return 1
  current=$(hash_file "$dest")
  [ "$current" = "$(hash_file "$source")" ] && return 1
  installed=$(recorded "$path")
  [ -n "$installed" ] && [ "$current" = "$installed" ] && return 1
  return 0
}

apply() {
  local force=${1:-} path skipped=0 copied=0 next
  mkdir -p "$STATE"
  next=$(mktemp)
  while IFS= read -r path; do
    if [ "$force" != "--force" ] && edited "$path"; then
      echo "skipped (edited locally): $path" >&2
      skipped=$((skipped + 1))
      recorded "$path" | sed "s|\$| $path|" >> "$next"
      continue
    fi
    mkdir -p "$(dirname "$HERDR_HOME/$path")"
    if ! cmp -s "$REPO/$path" "$HERDR_HOME/$path"; then
      cp "$REPO/$path" "$HERDR_HOME/$path"
      copied=$((copied + 1))
    fi
    echo "$(hash_file "$REPO/$path") $path" >> "$next"
  done < <(tracked)
  mv "$next" "$MANIFEST"
  git -C "$REPO" rev-parse HEAD > "$STATE/installed-commit"
  git -C "$REPO" log -1 --format='%h %s' > "$STATE/last-applied"
  echo "applied $(git -C "$REPO" rev-parse --short HEAD): $copied file(s) changed, $skipped skipped"
  [ "$skipped" -eq 0 ]
}

check() {
  local branch upstream behind ahead
  branch=$(git -C "$REPO" rev-parse --abbrev-ref HEAD)
  upstream=$(git -C "$REPO" rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null) || { echo "blocked no upstream for $branch"; return; }
  git -C "$REPO" fetch --quiet 2>/dev/null || { echo "blocked fetch failed"; return; }
  behind=$(git -C "$REPO" rev-list --count "HEAD..$upstream")
  ahead=$(git -C "$REPO" rev-list --count "$upstream..HEAD")
  if [ -n "$(git -C "$REPO" status --porcelain --untracked-files=no)" ]; then echo "blocked repo has uncommitted changes"; return; fi
  if [ "$behind" -gt 0 ] && [ "$ahead" -gt 0 ]; then echo "blocked repo diverged from $upstream"; return; fi
  if [ "$behind" -gt 0 ]; then
    echo "behind $behind $(git -C "$REPO" log -1 --format='%h %s' "$upstream")"
  elif [ "$(cat "$STATE/installed-commit" 2>/dev/null)" != "$(git -C "$REPO" rev-parse HEAD)" ]; then
    echo "behind 0 $(git -C "$REPO" log -1 --format='%h %s') (not applied yet)"
  else
    echo "up-to-date"
  fi
}

case "${1:-}" in
  apply) apply "${2:-}" ;;
  check) check ;;
  update) git -C "$REPO" pull --ff-only --quiet && apply ;;
  status) tracked | while IFS= read -r path; do if edited "$path"; then echo "edited locally: $path"; fi; done ;;
  *) sed -n '2,7p' "$0"; exit 2 ;;
esac
