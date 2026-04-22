import { writeFileSync } from 'fs'

// Springdoc serialises DTO properties in classpath-scan order — stable within
// one JVM run but non-deterministic across process restarts. We canonicalise
// by sorting every map's keys recursively so the committed file is stable and
// the matching CI drift check on the backend side diffs cleanly.
//
// Cross-repo canonical form (re-audit N17):
// Both this script and qleex-backend/scripts/dump-openapi.sh now emit the
// SAME byte-identical canonical JSON: recursive key-sort then
// `JSON.stringify(sorted, null, 2)` on the JS side /
// `json.dumps(..., sort_keys=True, indent=2)` on the Python side. Those two
// produce identical output for the same input because JSON is deterministic
// when keys are sorted. A diff between the two committed copies across repos
// is now meaningful (semantic content drift) rather than emitter noise.
function sortDeep(node) {
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    return Object.fromEntries(
      Object.keys(node).sort().map((k) => [k, sortDeep(node[k])]),
    )
  }
  if (Array.isArray(node)) return node.map(sortDeep)
  return node
}

const url = process.env.OPENAPI_URL ?? 'http://localhost:8080/v3/api-docs'

const res = await fetch(url)
if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText} — is the backend running?`)

const raw = await res.json()
// Trailing newline for POSIX-friendliness; matches the Python emitter.
const canonical = JSON.stringify(sortDeep(raw), null, 2) + '\n'
writeFileSync('src/openapi.json', canonical)
console.log('✓ src/openapi.json updated from', url, '(canonicalised)')
