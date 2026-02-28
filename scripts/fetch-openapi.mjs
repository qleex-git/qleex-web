import { writeFileSync } from 'fs'

const url = process.env.OPENAPI_URL ?? 'http://localhost:8080/v3/api-docs.yaml'

const res = await fetch(url)
if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText} — is the backend running?`)

writeFileSync('src/openapi.yaml', await res.text())
console.log('✓ src/openapi.yaml updated from', url)
