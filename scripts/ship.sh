#!/usr/bin/env bash
# ship: aktuellen Branch per PR in main mergen, main pullen, deployen, zurück zum Branch.
# Art des Releases als Argument (Standard minor), siehe CHANGELOG.md:
#   npm run ship -- patch   Bugfix              6.0.0 -> 6.0.1
#   npm run ship -- minor   neue Funktion       6.0.1 -> 6.1.0
#   npm run ship -- major   großes Release      6.1.0 -> 7.0.0
set -euo pipefail

bump=${1:-minor}
case $bump in
  patch | minor | major) ;;
  *)
    echo "ship: unbekannte Release-Art „$bump“ (patch, minor oder major)" >&2
    exit 1
    ;;
esac

branch=$(git branch --show-current)
if [[ -z $branch || $branch == main ]]; then
  echo "ship: nicht auf einem Feature-Branch" >&2
  exit 1
fi
if [[ -n $(git status --porcelain) ]]; then
  echo "ship: uncommittete Änderungen – erst committen" >&2
  exit 1
fi

git push -u origin "$branch"
if [[ $(gh pr view "$branch" --json state -q .state 2>/dev/null) != OPEN ]]; then
  gh pr create --base main --head "$branch" --fill
fi
gh pr merge "$branch" --merge

# Ab hier immer zurück zum Branch, auch wenn Pull oder Deploy scheitern
trap 'git switch "$branch"' EXIT
git switch main
git pull --ff-only
npm run "release:$bump"
