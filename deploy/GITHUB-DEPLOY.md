# Existing live server: release from a tested GitHub commit

This is the server-side release step for the existing Hetzner install in
`/opt/batusmtg`. It does not expose a new endpoint, store a root key in GitHub,
or replace the multiplayer server with GitHub Pages. Nothing runs on a merge.

## First release

1. Sign in to the existing host through its authorized console (Hetzner's web
   console can be opened from a phone), or through existing trusted SSH access.
   Do not send passwords, private keys or `.env.production` through chat or Git.
2. Review the script in this change, then install a copy on the server. It needs
   Bash, Git, curl, jq, flock, tar, and Docker Compose with `up --wait` support.
   Confirm disk space for another image, the backup, and the build cache. Start
   when nobody is in a match: the app service restarts and Forge tables held
   only in memory will not survive the restart.
3. Run `bash deploy-github.sh <40-character commit SHA>` with the full GitHub
   SHA of the desired, green default-branch commit. Check the public homepage
   from a browser and confirm the expected version and lobby load after health
   turns green. The website-only release from PR #29 is
   `93069a3fe201dd26462998f1feace52016d75ce5`.

The script builds from GitHub without reading the server's environment into
Docker's build context. It refuses to release a commit not on the default branch
or without a successful `check` status. It verifies a live SQLite backup before
replacing the app, preserves the existing Compose volumes and proxy, and tries
restoring the previous app image if the public health endpoint fails. Image
rollback is not database rollback: review compatibility before any future
release containing a database migration. Files on the host are not overwritten
with repository files. A later plain `docker compose up --build` may deploy the
old source on disk; use the release command rather than mixing release methods.

## What still needs configuration

The command needs authorized server access. This PR does not grant GitHub Actions
server access, install a runner, set up automatic releases, or claim a production
rollout. After the first verified deploy, a manual GitHub Actions release can
invoke the same reviewed command through a dedicated, restricted deploy identity.
Do not use the historical PC's root SSH key for that workflow.
