'use client'

import { Component, type ReactNode, type ErrorInfo } from 'react'
import * as Sentry from '@sentry/nextjs'
import { Button } from '@/components/ui/button'
import { track } from '@/lib/analytics'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('ErrorBoundary caught:', error, info)
    }
    // F9 — Sentry capture for cross-stack visibility. The `track()` call
    // remains for analytics correlation (digest tag flows into our
    // first-party event stream), but without Sentry every render-time
    // crash silently swallows the stacktrace and groups badly. Sentry
    // adds: stacktrace + componentStack via mechanism.handled=true (the
    // boundary intentionally caught it), plus the React `componentStack`
    // from info.
    Sentry.captureException(error, {
      contexts: { react: { componentStack: info.componentStack } },
      tags: { mechanism: 'react_error_boundary' },
    })
    track('error_boundary', {
      digest: (error as Error & { digest?: string }).digest,
    })
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div className="flex flex-col items-center justify-center py-8 text-center gap-2">
          <p className="text-sm text-text-muted">Что-то пошло не так</p>
          <Button variant="outline" size="sm" onClick={this.handleReset}>
            Попробовать снова
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}
