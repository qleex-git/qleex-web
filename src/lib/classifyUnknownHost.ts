/**
 * Bucket an unknown-host value into a label class for metric/log tagging.
 *
 * Used by the unknown-host observability hook in middleware — labels must
 * be a bounded cardinality (never the raw host) so OpenTelemetry /
 * Prometheus / Loki indexes don't blow up under a probe burst.
 *
 * Buckets:
 *   - empty            : Host header missing entirely (HTTP/1.0 / misconfigured)
 *   - non_ascii        : stripPort returned '' due to IDN/unicode reject
 *   - trailing_dot     : ends with '.' before stripPort normalisation
 *   - ipv4             : numeric-only IPv4
 *   - ipv6             : square-bracket-enclosed IPv6
 *   - idn              : starts with 'xn--' (A-label punycode form)
 *   - unknown_subdomain: anything else — most attacker probes land here
 *
 * Owner: routing — see CODEOWNERS.
 */
export type UnknownHostClass =
  | 'empty'
  | 'non_ascii'
  | 'trailing_dot'
  | 'ipv4'
  | 'ipv6'
  | 'idn'
  | 'unknown_subdomain'

export function classifyUnknownHost(rawHost: string): UnknownHostClass {
  if (!rawHost) return 'empty'
  if (/[^\x00-\x7f]/.test(rawHost)) return 'non_ascii'
  if (rawHost.endsWith('.')) return 'trailing_dot'
  if (rawHost.startsWith('[')) return 'ipv6'
  if (/^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(rawHost)) return 'ipv4'
  if (rawHost.toLowerCase().startsWith('xn--') || rawHost.toLowerCase().includes('.xn--')) {
    return 'idn'
  }
  return 'unknown_subdomain'
}
