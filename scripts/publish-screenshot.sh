#!/usr/bin/env bash
# Commits a PNG as preview.png on the screenshots branch and pushes it; main never holds images.
#   publish-screenshot.sh <file.png>
set -euo pipefail
REPO=$(cd "$(dirname "$0")/.." && pwd -P)
PNG=$(cd "$(dirname "$1")" && pwd -P)/$(basename "$1")
[ -f "$PNG" ] || { echo "no such file: $1" >&2; exit 1; }
WORK=$(mktemp -d)
trap 'git -C "$REPO" worktree remove --force "$WORK" 2>/dev/null || rm -rf "$WORK"' EXIT

if git -C "$REPO" fetch --quiet origin screenshots 2>/dev/null; then
  git -C "$REPO" worktree add --quiet -B screenshots "$WORK" origin/screenshots
else
  git -C "$REPO" worktree add --quiet --detach "$WORK"
  git -C "$WORK" checkout --quiet --orphan screenshots
  git -C "$WORK" rm -rf --quiet .
fi
cp "$PNG" "$WORK/preview.png"
git -C "$WORK" add preview.png
git -C "$WORK" diff --cached --quiet && { echo "screenshot unchanged"; exit 0; }
git -C "$WORK" commit --quiet -m "docs(screenshot): update preview"
git -C "$WORK" push --quiet origin screenshots
echo "published https://raw.githubusercontent.com/$(git -C "$REPO" remote get-url origin | sed -E 's#.*github.com[:/]##; s#\.git$##')/screenshots/preview.png"
