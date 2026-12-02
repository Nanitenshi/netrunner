#!/usr/bin/env bash
# Run on the existing BATUSMTG host. No private GitHub credentials required.
set -euo pipefail
umask 077

repo=Nanitenshi/netrunner
base=claude/mobile-game-concept-yj5t0a
live=https://batusmtg.2-29-40-106.sslip.io
sha=${1:-}
[[ $# == 1 && $sha =~ ^[0-9a-f]{40}$ ]] || { echo 'Usage: deploy-github.sh <tested commit SHA>' >&2; exit 2; }
for executable in curl docker flock git jq tar; do command -v "$executable" >/dev/null; done

cd /opt/batusmtg
[[ -f .env.production && -f compose.yaml ]] || { echo 'Existing Compose setup not found' >&2; exit 1; }
exec 9>.github-deploy.lock
flock -n 9 || { echo 'Another deployment is running' >&2; exit 1; }
compose=(docker compose --env-file .env.production -f compose.yaml)
"${compose[@]}" config --quiet
running=$("${compose[@]}" ps -q app)
[[ -n $running && $running != *$'\n'* ]] || { echo 'Expected exactly one running app; nothing changed' >&2; exit 1; }
old_id=$(docker inspect --format '{{.Image}}' "$running")
[[ $old_id =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1

# Only deploy a commit that actually belongs to the default branch and passed its check.
api="https://api.github.com/repos/$repo"
curl -fsS --max-time 25 "$api/compare/$sha...$base" | jq -e --arg sha "$sha" '.merge_base_commit.sha == $sha and (.status == "ahead" or .status == "identical")' >/dev/null
curl -fsS --max-time 25 "$api/commits/$sha/check-runs?per_page=100" | jq -e --arg sha "$sha" 'any(.check_runs[]; .name == "check" and .head_sha == $sha and .app.slug == "github-actions" and .conclusion == "success")' >/dev/null

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/source"
git -C "$work/source" init --quiet
git -C "$work/source" fetch --quiet --depth=1 "https://github.com/$repo.git" "$sha"
[[ $(git -C "$work/source" rev-parse FETCH_HEAD) == "$sha" ]]
git -C "$work/source" archive FETCH_HEAD | tar -xf - -C "$work/source"
new_image="batusmtg-release:$sha"
old_image="batusmtg-rollback:${old_id#sha256:}"
docker build --label "org.opencontainers.image.revision=$sha" --tag "$new_image" "$work/source"
new_id=$(docker image inspect --format '{{.Id}}' "$new_image")
[[ $new_id != "$old_id" ]] || { echo "Already deployed: $sha"; exit 0; }
docker image tag "$old_id" "$old_image"

printf 'services:\n  app:\n    image: %s\n' "$new_image" >"$work/deploy.yml"
printf 'services:\n  app:\n    image: %s\n' "$old_image" >"$work/rollback.yml"
"${compose[@]}" -f "$work/deploy.yml" config --quiet
"${compose[@]}" -f "$work/rollback.yml" config --quiet
# SQLite's live backup and integrity check must succeed before the current app is replaced.
"${compose[@]}" exec -T app node scripts/backup.mjs

verify() {
  local id
  id=$("${compose[@]}" ps -q app) && [[ -n $id ]] &&
    [[ $(docker inspect --format '{{.Image}}' "$id") == "$1" ]] &&
    curl -fsS --retry 8 --retry-delay 2 --max-time 8 "$live/healthz" | jq -e '.ok == true' >/dev/null
}

# Do not recreate Caddy, delete volumes or overwrite the host's environment file.
if "${compose[@]}" -f "$work/deploy.yml" up -d --no-deps --no-build --pull never --wait --wait-timeout 120 app && verify "$new_id"; then
  echo "Deployed $sha and verified public health"
else
  echo 'Deployment failed; restoring the preceding app image' >&2
  if "${compose[@]}" -f "$work/rollback.yml" up -d --no-deps --no-build --pull never --wait --wait-timeout 120 app && verify "$old_id"; then
    echo 'Previous app is healthy again; the SQLite volume was not overwritten' >&2
  else
    echo 'Rollback not verified; contact the server owner before doing anything with volumes' >&2
  fi
  exit 1
fi
