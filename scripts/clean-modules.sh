#!/usr/bin/env bash
#
# Delete every node_modules directory in the repo and reinstall from the
# lockfile. `turbo run clean` drops node_modules inside each workspace, but bun
# hoists most of the install into the root, which turbo can't remove while
# it's running out of it.
#
set -euo pipefail

# Repo root = parent of this script's dir.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "Removing node_modules under $ROOT"

while IFS= read -r dir; do
  rm -rf "$dir"
  echo "  removed $dir"
done < <(find . -type d -name .git -prune -o -type d -name node_modules -prune -print)

echo "Reinstalling..."
bun install
