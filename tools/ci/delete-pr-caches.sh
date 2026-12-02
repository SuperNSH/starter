#!/usr/bin/env bash
# Delete the GitHub Actions caches a pull request's runs saved (ref refs/pull/<n>/merge).
# Only that pull request's runs can read them, so once it is closed they only take space
# from master's caches in the repository's 10 GB.
#   GH_TOKEN=... tools/ci/delete-pr-caches.sh <pr number> [owner/repo]
# DRY_RUN=1 lists them without deleting.
set -euo pipefail

pr="${1:?usage: $0 <pr number> [owner/repo]}"
repo="${2:-${GITHUB_REPOSITORY:?pass owner/repo or set GITHUB_REPOSITORY}}"
ref="refs/pull/$pr/merge"

ids=$(gh api --paginate "repos/$repo/actions/caches?ref=$ref&per_page=100" --jq '.actions_caches[] | "\(.id) \(.size_in_bytes) \(.key)"')
if [ -z "$ids" ]; then
  echo "no caches for $ref"
  exit 0
fi

count=0
bytes=0
while read -r id size key; do
  echo "${DRY_RUN:+would }delete $key ($size bytes)"
  if [ -z "${DRY_RUN:-}" ]; then
    # Another run of the cleanup may have deleted it already.
    gh api -X DELETE "repos/$repo/actions/caches/$id" >/dev/null || echo "  already gone"
  fi
  count=$((count + 1))
  bytes=$((bytes + size))
done <<<"$ids"
echo "${DRY_RUN:+would have }deleted $count cache(s), $((bytes / 1048576)) MB, of $ref"
