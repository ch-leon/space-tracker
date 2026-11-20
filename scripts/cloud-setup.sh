#!/usr/bin/env bash
# scripts/cloud-setup.sh — make a cloud session ready to work.
#
# Idempotent. Keeps the Node already on PATH when it is 20 or newer and npm
# is available (Cursor's /exec-daemon/node, a Claude image, or CI). Otherwise
# installs the current Node 22 LTS tarball into /usr/local, checked against
# SHASUMS256.txt. Then runs `npm ci` when node_modules is missing or
# package-lock.json has changed.
#
#   bash scripts/cloud-setup.sh          Cursor install, or a person proving it.
#                                        A failure exits non-zero.
#   bash scripts/cloud-setup.sh --hook   Claude Code SessionStart. Does the work
#                                        only when CLAUDE_CODE_REMOTE=true, and
#                                        logs and exits 0 if setup fails.
set -euo pipefail

log() { printf 'cloud-setup: %s\n' "$*" >&2; }

# Claude's hook must not take a session down with it. Cursor's install must
# fail the build when setup fails, so the two entry points disagree on purpose.
# Exit before any other work when this is not a remote Claude session.
if [[ "${1:-}" == "--hook" ]]; then
  if [[ "${CLAUDE_CODE_REMOTE:-}" != "true" ]]; then
    exit 0
  fi
  if "$0" >&2; then
    echo "cloud-setup: ready"
  else
    echo "cloud-setup: failed; session continues. Node or dependencies may be missing."
  fi
  exit 0
elif [[ -n "${1:-}" ]]; then
  log "unknown argument: $1"
  exit 2
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

as_root() {
  if [[ "$(id -u)" -eq 0 ]]; then
    "$@"
  else
    sudo -n "$@"
  fi
}

node_major() {
  if ! command -v node >/dev/null 2>&1; then
    echo none
    return 0
  fi
  node -p "process.versions.node.split('.')[0]"
}

node_is_ready() {
  local major
  major="$(node_major)"
  [[ "$major" != "none" && "$major" -ge 20 ]] && command -v npm >/dev/null 2>&1
}

install_node_22() {
  log "installing Node 22 (found $(command -v node 2>/dev/null || echo none) $(node -v 2>/dev/null || true))"
  local tmp name
  tmp="$(mktemp -d)"
  curl -fsSL "https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
  name="$(awk '/node-v22\.[0-9]+\.[0-9]+-linux-x64\.tar\.xz$/ { print $2; exit }' "$tmp/SHASUMS256.txt")"
  if [[ -z "$name" ]]; then
    log "could not find a linux-x64 Node 22 tarball in SHASUMS256.txt"
    exit 1
  fi
  curl -fsSL "https://nodejs.org/dist/latest-v22.x/$name" -o "$tmp/$name"
  (cd "$tmp" && grep "  $name\$" SHASUMS256.txt | sha256sum -c -)
  as_root tar -xJf "$tmp/$name" -C /usr/local --strip-components=1 --no-same-owner
  rm -rf "$tmp"
  hash -r
}

if node_is_ready; then
  log "Node $(node -v) already on PATH ($(command -v node))"
else
  major="$(node_major)"
  if [[ "$major" == "none" || "$major" -lt 20 ]]; then
    install_node_22
  fi
  hash -r
  if ! node_is_ready; then
    log "Node on PATH is still $(command -v node 2>/dev/null || echo none) $(node -v 2>/dev/null || true); wanted Node 20+ with npm"
    exit 1
  fi
fi

lock_hash="$(sha256sum package-lock.json | awk '{ print $1 }')"
stamp="node_modules/.cache/cloud-setup-lock.sha256"
if [[ ! -d node_modules || ! -f "$stamp" || "$(cat "$stamp")" != "$lock_hash" ]]; then
  log "npm ci"
  npm ci
  mkdir -p node_modules/.cache
  printf '%s\n' "$lock_hash" > "$stamp"
else
  log "node_modules matches package-lock.json"
fi

log "ready: node $(node -v)"
