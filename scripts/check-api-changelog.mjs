#!/usr/bin/env node
/**
 * check-api-changelog.mjs
 *
 * CI guard: if src/openapi.yaml changed in this commit/PR,
 * CHANGELOG_API.md must also have been updated.
 *
 * Usage: node scripts/check-api-changelog.mjs
 * Exit 0 — OK (openapi.yaml unchanged, or both files changed)
 * Exit 1 — openapi.yaml changed but CHANGELOG_API.md was not touched
 */

import { execSync } from 'node:child_process'

const SCHEMA_FILE = 'src/openapi.yaml'
const CHANGELOG_FILE = 'CHANGELOG_API.md'

// In a GitHub Actions PR, compare base → head.
// On a direct push (or locally), compare HEAD~1 → HEAD.
const baseSha = process.env.GITHUB_BASE_SHA ?? 'HEAD~1'
const headSha = process.env.GITHUB_SHA ?? 'HEAD'

let changedFiles
try {
  const output = execSync(`git diff --name-only ${baseSha} ${headSha}`, {
    encoding: 'utf-8',
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  changedFiles = output.trim().split('\n').filter(Boolean)
} catch {
  // Can't determine diff (e.g. shallow clone, first commit) — skip check
  console.log(`[api-changelog] ℹ Could not diff ${baseSha}..${headSha} — skipping check.`)
  process.exit(0)
}

const schemaChanged = changedFiles.includes(SCHEMA_FILE)
const changelogChanged = changedFiles.includes(CHANGELOG_FILE)

if (!schemaChanged) {
  console.log(`[api-changelog] ✓ ${SCHEMA_FILE} not changed — no update required.`)
  process.exit(0)
}

if (changelogChanged) {
  console.log(`[api-changelog] ✓ ${SCHEMA_FILE} changed and ${CHANGELOG_FILE} was updated.`)
  process.exit(0)
}

console.error(`[api-changelog] ✗ ${SCHEMA_FILE} changed but ${CHANGELOG_FILE} was NOT updated.`)
console.error('')
console.error('  Add an entry under [Unreleased] in CHANGELOG_API.md and include it in your commit.')
console.error('  See CHANGELOG_API.md for format conventions.')
process.exit(1)
