#!/usr/bin/env bash
# scripts/cloud-setup.sh — make a cloud session ready to work.
#
# Idempotent. Ensures a fresh login shell resolves Node 20 (the major CI uses
# in .github/workflows/ci.yml) and runs `npm ci` when node_modules is missing
# or package-lock.json has changed.
#
# Cursor runs this as a login shell (`bash -lc`). On nvm images that shell
# sources ~/.bashrc, which puts nvm's Node ahead of /usr/local/bin. Setting
# nvm's default to 20 is what makes the next login shell resolve Node 20.
# Images without nvm get a SHA-256-checked Node 20 tarball in /usr/local.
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

# nvm.sh reads unset variables. Callers must `set +u` first and restore it.
source_nvm() {
  local nvm_sh="$1"
  set +e
  # shellcheck disable=SC1090
  \. "$nvm_sh"
  set -e
}

ensure_node_20_nvm() {
  local nvm_sh="$1"
  log "using nvm (${nvm_sh})"
  # nvm.sh is not safe under `set -u`.
  set +u
  source_nvm "$nvm_sh"

  local installed=""
  installed="$(nvm version 20 2>/dev/null || true)"
  if [[ -z "$installed" || "$installed" == "N/A" || "$installed" == "none" ]]; then
    log "nvm install 20"
    nvm install 20
  else
    log "nvm Node ${installed} already installed"
  fi

  # Login shells source nvm and activate this alias. `nvm use` only changes
  # the current process, so the alias is what `bash -lc 'node -v'` sees.
  log "nvm alias default 20"
  nvm alias default 20
  nvm use 20 >/dev/null
  set -u
  hash -r
}

ensure_node_20_tarball() {
  if [[ "$(node_major)" == "20" ]]; then
    log "Node $(node -v) already on PATH"
    return 0
  fi
  log "installing Node 20 tarball (found $(command -v node 2>/dev/null || echo none) $(node -v 2>/dev/null || true))"
  local tmp name
  tmp="$(mktemp -d)"
  curl -fsSL "https://nodejs.org/dist/latest-v20.x/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
  name="$(awk '/node-v20\.[0-9]+\.[0-9]+-linux-x64\.tar\.xz$/ { print $2; exit }' "$tmp/SHASUMS256.txt")"
  if [[ -z "$name" ]]; then
    log "could not find a linux-x64 Node 20 tarball in SHASUMS256.txt"
    exit 1
  fi
  curl -fsSL "https://nodejs.org/dist/latest-v20.x/$name" -o "$tmp/$name"
  (cd "$tmp" && grep "  $name\$" SHASUMS256.txt | sha256sum -c -)
  as_root tar -xJf "$tmp/$name" -C /usr/local --strip-components=1 --no-same-owner
  rm -rf "$tmp"
  hash -r
}

ensure_node_20() {
  local nvm_sh=""
  if [[ -n "${NVM_DIR:-}" && -s "${NVM_DIR}/nvm.sh" ]]; then
    nvm_sh="${NVM_DIR}/nvm.sh"
  elif [[ -s "${HOME}/.nvm/nvm.sh" ]]; then
    export NVM_DIR="${HOME}/.nvm"
    nvm_sh="${NVM_DIR}/nvm.sh"
  fi

  if [[ -n "$nvm_sh" ]]; then
    ensure_node_20_nvm "$nvm_sh"
  else
    ensure_node_20_tarball
  fi

  hash -r
  if [[ "$(node_major)" != "20" ]]; then
    log "Node on PATH is still $(command -v node 2>/dev/null || echo none) $(node -v 2>/dev/null || true); wanted major 20"
    exit 1
  fi

  local login_version login_major
  login_version="$(bash -lc 'node -v' 2>/dev/null | tail -n 1 || true)"
  login_major="${login_version#v}"
  login_major="${login_major%%.*}"
  if [[ "$login_major" != "20" ]]; then
    log "a fresh login shell resolves Node ${login_version:-none}, not major 20"
    exit 1
  fi
}

ensure_node_20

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
