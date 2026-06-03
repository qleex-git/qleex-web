async function waitForHealth(
  url: string,
  timeoutMs: number,
  isReady: (r: Response) => boolean = (r) => r.ok,
): Promise<void> {
  const start = Date.now()
  const interval = 2000

  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url)
      if (isReady(response)) {
        console.log(`[E2E] ${url} is healthy (HTTP ${response.status})`)
        return
      }
    } catch {
      // Service not ready yet
    }
    await new Promise((r) => setTimeout(r, interval))
  }

  throw new Error(`[E2E] ${url} did not become healthy within ${timeoutMs}ms`)
}

export default async function globalSetup() {
  // Synthetic uptime mode: when BASE_URL points to a remote host (e.g. the
  // every-15-min synthetic.yml against https://qleex.com), there's no local
  // backend running on the GitHub Actions runner and the localhost health
  // check times out at 60s, failing the workflow on every tick. The remote
  // app is, by definition, already deployed — there's nothing to wait for.
  const baseUrl = process.env.BASE_URL ?? ''
  const isLocal =
    baseUrl === '' ||
    baseUrl.includes('localhost') ||
    baseUrl.includes('127.0.0.1')
  if (!isLocal) {
    console.log(`[E2E] Synthetic mode (BASE_URL=${baseUrl}) — skipping local health checks`)
    return
  }

  console.log('[E2E] Waiting for services...')
  // /actuator/health returns 503 in the e2e profile because the `email`
  // HealthIndicator is DOWN by design (Postbox unconfigured — MockEmailProvider
  // handles sends). 503 still means the Spring context loaded and Tomcat is
  // serving, which is all the tests need. Mirrors the workflow wait step.
  await waitForHealth(
    'http://localhost:8080/actuator/health',
    60_000,
    (r) => r.ok || r.status === 503,
  )
  await waitForHealth('http://localhost:3000', 30_000)
  console.log('[E2E] All services healthy, starting tests')
}
