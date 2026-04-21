import { writeFileSync } from 'fs'
import yaml from 'js-yaml'

// Springdoc serialises DTO properties in classpath-scan order — stable within
// one JVM run but non-deterministic across process restarts. We canonicalise
// by sorting every map's keys recursively so the committed file is stable and
// the matching CI drift check on the backend side diffs cleanly.
//
// Cross-repo note (re-audit N17):
// This emitter is js-yaml; qleex-backend/scripts/dump-openapi.sh uses PyYAML.
// Both produce semantically identical content (same recursive key sort over the
// same /v3/api-docs.yaml source) but textually different output due to distinct
// quoting / escaping / line-break conventions. Intentionally not byte-unified —
// each repo's CI only diffs its own committed copy against its own live spec,
// and the frontend's `check:api-sync` (yaml ↔ api-generated.ts) is the gate that
// actually matters here. If a shared canonical snapshot is ever needed, swap
// both emitters to a JSON-intermediate round-trip (Python `json.dumps` / JS
// `JSON.stringify` with sorted keys).
function sortDeep(node) {
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    return Object.fromEntries(
      Object.keys(node).sort().map((k) => [k, sortDeep(node[k])]),
    )
  }
  if (Array.isArray(node)) return node.map(sortDeep)
  return node
}

const url = process.env.OPENAPI_URL ?? 'http://localhost:8080/v3/api-docs.yaml'

const res = await fetch(url)
if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText} — is the backend running?`)

const raw = await res.text()
const canonical = yaml.dump(sortDeep(yaml.load(raw)), { lineWidth: 100000, sortKeys: false })
writeFileSync('src/openapi.yaml', canonical)
console.log('✓ src/openapi.yaml updated from', url, '(canonicalised)')
