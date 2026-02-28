async function waitForHealth(url: string, timeoutMs: number): Promise<void> {
  const start = Date.now()
  const interval = 2000

  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url)
      if (response.ok) {
        console.log(`[E2E] ${url} is healthy`)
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
  console.log('[E2E] Waiting for services...')
  await waitForHealth('http://localhost:8080/actuator/health', 60_000)
  await waitForHealth('http://localhost:3000', 30_000)
  console.log('[E2E] All services healthy, starting tests')
}
