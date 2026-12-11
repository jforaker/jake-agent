#!/usr/bin/env bash

set -euo pipefail

readonly cyan='\033[36m'
readonly green='\033[32m'
readonly yellow='\033[33m'
readonly bold='\033[1m'
readonly reset='\033[0m'
readonly rule='──────────────────────────────────────────────────────────────'

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

heading() {
  printf '\n%b%b%s%b\n' "$bold" "$cyan" "$1" "$reset"
}

command_line() {
  printf '  %b%-42s%b %s\n' "$cyan" "$1" "$reset" "${2:-}"
}

note() {
  printf '  %b%s%b\n' "$yellow" "$1" "$reset"
}

file_status() {
  local file="$1"
  if [[ -f "$file" ]]; then
    printf '  %-20s %bpresent%b\n' "$file" "$green" "$reset"
  else
    printf '  %-20s %bmissing%b\n' "$file" "$yellow" "$reset"
  fi
}

# Reads one value from .dev.vars. Never prints secrets: callers only test or show safe keys.
dev_var() {
  [[ -f .dev.vars ]] || return 0
  grep -E "^$1=" .dev.vars | tail -n 1 | cut -d= -f2- | tr -d '"' || true
}

setting_line() {
  printf '  %-20s %b%s%b\n' "$1" "$2" "$3" "$reset"
}

heading 'JF Agent · quick start'
printf '%s\n' "$rule"
cat <<'GUIDE'
  Run these commands from the repository root. For a new checkout, run
  `corepack enable` once, then `yarn install`. The first `yarn dev` creates
  .dev.vars from .dev.vars.example; it never replaces an existing file.

  Without OPENAI_API_KEY the app runs in fixture mode: a labelled stand-in
  model that still calls the real tools. Add a key to .dev.vars and restart
  `yarn dev` to use a real model.
GUIDE

heading 'Run locally · 1 terminal'
command_line 'yarn dev' 'Starts Vite and the Worker on http://localhost:5173.'
command_line 'yarn build && yarn preview' 'Serves the production build (public entries only).'
printf '\n'
printf '  Set %bAGENT_AUDIENCE%b in .dev.vars to choose what the agent can read:\n' "$yellow" "$reset"
command_line 'public' 'Approved public entries only. What production serves.'
command_line 'preview' 'Public entries, pending ones included. The default.'
command_line 'owner' 'Everything, including private entries. Local only.'
note 'Restart yarn dev after changing .dev.vars.'

heading 'Knowledge'
command_line 'yarn knowledge list' 'Every entry with visibility and clearance.'
command_line 'yarn knowledge check' 'Validate schema, ids and references.'
command_line 'yarn knowledge public' 'Exactly what a production build would ship.'
command_line 'yarn knowledge approve <id>' 'Publish a public entry (sets clearance: approved).'
command_line 'yarn knowledge unapprove <id>' 'Send an entry back to pending.'
command_line 'yarn knowledge reject <id>' 'Hide an entry from preview as well.'
cat <<'GUIDE'

  Entries live in knowledge/<category>/*.md. Edit them directly; the dev
  server reloads on save. See knowledge/README.md for the publishing rules.
GUIDE

heading 'Interview · needs OPENAI_API_KEY'
command_line 'yarn interview' 'Adaptive interview that proposes knowledge changes.'
command_line 'yarn interview --save-transcript' 'Also saves the transcript to .interviews/.'
note 'New entries are written private and pending. Nothing is written without your confirmation.'

heading 'Test and evaluate'
command_line 'yarn test' 'Deterministic tests. No network, no key.'
command_line 'yarn typecheck' 'Type-check client, server and scripts.'
command_line 'yarn check' 'Typecheck, tests and production build.'
command_line 'yarn eval' 'Live-model evals. Uses your OpenAI key and costs money.'
command_line 'yarn eval --case <id> --verbose' 'Run one eval case and print its answer.'

heading 'Deploy · only when you have decided to go public'
command_line 'npx wrangler secret put OPENAI_API_KEY' 'Save the key in Cloudflare (once).'
command_line 'yarn knowledge public' 'Check what will ship first.'
command_line 'yarn deploy' 'Runs yarn check, then wrangler deploy.'
note 'Production always serves the public audience. With no approved entries the agent knows nothing.'

heading 'Local configuration'
file_status '.dev.vars'
if [[ -f .dev.vars ]]; then
  if [[ -n "$(dev_var OPENAI_API_KEY)" ]]; then
    setting_line 'OPENAI_API_KEY' "$green" 'set (live model)'
  else
    setting_line 'OPENAI_API_KEY' "$yellow" 'empty (fixture mode)'
  fi
  setting_line 'OPENAI_MODEL' "$cyan" "$(dev_var OPENAI_MODEL || true)"
  setting_line 'AGENT_AUDIENCE' "$cyan" "$(dev_var AGENT_AUDIENCE || true)"
  setting_line 'ENVIRONMENT' "$cyan" "$(dev_var ENVIRONMENT || true)"
else
  note 'Run yarn dev once to create .dev.vars from .dev.vars.example.'
fi
printf '\n'
