#!/usr/bin/env bash
#
# Delete regenerable build caches repo-wide. Everything here is gitignored and
# rebuilt on the next `build` / `dev`. See `bun run clean:cache`.
#
# Targets:
#   - **/.turbo                turbo task cache + logs
#   - **/.next, **/.open-next  Next.js / OpenNext build output and caches
#   - **/*.tsbuildinfo         TypeScript incremental build state
#   - **/.eslintcache          ESLint result cache (keys on file content only,
#                              so it can serve stale type-aware results)
#   - **/.react-email          React Email preview build
#   - **/.wrangler/tmp,cache   wrangler scratch files
#
# NEVER touches **/.wrangler/state — that is the local D1 / R2 / KV data.
#
set -euo pipefail

# Repo root = parent of this script's dir.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "Cleaning build caches under $ROOT"

# -prune stops the walk at node_modules (and at each match, so nested copies
# like .open-next/**/.next go with their parent).
while IFS= read -r path; do
  rm -rf "$path"
  echo "  cleared $path"
done < <(
  find . -type d \( -name node_modules -o -name .git \) -prune -o \
    \( -type d \( -name .turbo -o -name .next -o -name .open-next -o -name .react-email \) -prune -print \) -o \
    \( -type d \( -path '*/.wrangler/tmp' -o -path '*/.wrangler/cache' \) -prune -print \) -o \
    \( -type f \( -name '*.tsbuildinfo' -o -name .eslintcache \) -print \)
)

echo "Done."
