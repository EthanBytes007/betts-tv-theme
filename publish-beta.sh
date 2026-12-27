#!/bin/bash
# Sends the beta branch to TVs on beta updates and to browsers on the beta website.
# Everyone else keeps what is on main: only the "beta" folder there changes.
set -euo pipefail
cd "$(dirname "$0")"
git push origin beta
git fetch -q origin main
work=$(mktemp -d); export GIT_INDEX_FILE="$work/index"
git read-tree origin/main
git rm -rq --cached --ignore-unmatch beta
git ls-tree -r beta | grep -vP '\t(beta/|tests/|tv/|\.github/|theme/src/|seasons/[^/]+/tv/)' | sed 's/\t/\tbeta\//' | git update-index --index-info
tree=$(git write-tree)
[ "$tree" != "$(git rev-parse 'origin/main^{tree}')" ] || { echo "The beta website is already up to date"; exit 0; }
git push origin "$(git commit-tree "$tree" -p origin/main -m "Beta website: $(git log -1 --format=%s beta)"):main"
