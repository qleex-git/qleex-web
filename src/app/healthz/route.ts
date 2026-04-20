// NOTE: this endpoint is publicly reachable by load-balancer liveness probes,
// so it MUST NOT leak build identifiers (commit SHA / package version) — those
// help attackers fingerprint specific vulnerable builds. Ops can still pull the
// commit SHA from CI logs or a separately-deployed authenticated /version endpoint.
export function GET() {
  return Response.json(
    { status: 'ok', timestamp: new Date().toISOString() },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
