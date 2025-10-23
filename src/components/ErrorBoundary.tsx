import React, { Component, ErrorInfo, ReactNode } from 'react'
import { submitSupportRequest } from '~/utils/feedbackSupport'
import { auth } from '~/utils/firebase'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
  showDetails: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false
    }
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Caught error:', error, errorInfo)

    this.setState({ errorInfo })

    // Auto-submit support request in background (silent failure)
    this.submitErrorReport(error, errorInfo).catch((err) => {
      console.error('[ErrorBoundary] Failed to submit error report:', err)
    })
  }

  private async submitErrorReport(error: Error, errorInfo: ErrorInfo) {
    try {
      const user = auth.currentUser
      const userInfo = user
        ? { uid: user.uid, email: user.email || 'unknown' }
        : { fingerprint: this.getBrowserFingerprint() }

      const description = `
**Auto-generated error report**

**Error:** ${error.message}

**Stack:**
\`\`\`
${error.stack || 'No stack trace'}
\`\`\`

**Component Stack:**
\`\`\`
${errorInfo.componentStack}
\`\`\`

**User:** ${JSON.stringify(userInfo)}
**URL:** ${window.location.href}
**Browser:** ${navigator.userAgent}
**Timestamp:** ${new Date().toISOString()}
      `.trim()

      // Call submitSupportRequest with correct signature: (category, message, userDoc, contactEmail)
      await submitSupportRequest(
        'technical_support',
        description,
        null, // userDoc - we'll let the function use contactEmail instead
        user?.email || undefined
      )
    } catch (err) {
      // Silent failure - don't block UI
      console.error('[ErrorBoundary] submitErrorReport failed:', err)
    }
  }

  private getBrowserFingerprint(): string {
    // Simple browser fingerprint for anonymous users
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.textBaseline = 'top'
      ctx.font = '14px Arial'
      ctx.fillText('PolarTask', 2, 2)
    }
    const canvasData = canvas.toDataURL()

    const fingerprint = `${navigator.userAgent}_${navigator.language}_${screen.width}x${screen.height}_${canvasData.slice(0, 50)}`

    // Simple hash
    let hash = 0
    for (let i = 0; i < fingerprint.length; i++) {
      const char = fingerprint.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash
    }

    return Math.abs(hash).toString(36)
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleGoToGmail = () => {
    window.location.hash = '#inbox'
    this.setState({ hasError: false, error: null, errorInfo: null, showDetails: false })
  }

  private toggleDetails = () => {
    this.setState({ showDetails: !this.state.showDetails })
  }

  private handleCopyError = () => {
    const { error, errorInfo } = this.state
    const errorText = `
Error: ${error?.message || 'Unknown error'}

Stack:
${error?.stack || 'No stack trace'}

Component Stack:
${errorInfo?.componentStack || 'No component stack'}

URL: ${window.location.href}
Browser: ${navigator.userAgent}
Timestamp: ${new Date().toISOString()}
    `.trim()

    navigator.clipboard.writeText(errorText).then(() => {
      alert('Error details copied to clipboard')
    }).catch((err) => {
      console.error('Failed to copy:', err)
    })
  }

  render() {
    if (this.state.hasError) {
      const { error, errorInfo, showDetails } = this.state

      return (
        <>
          <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <h2 className="text-lg font-semibold text-slate-900 mb-2">
                Something went wrong
              </h2>

              <p className="text-sm text-slate-600 mb-4">
                We've been notified and are looking into it. Try reloading the extension.
              </p>

              {/* Error message */}
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200">
                <p className="text-sm text-red-800 font-medium">
                  {error?.message || 'An unexpected error occurred'}
                </p>
              </div>

              {/* Expandable technical details */}
              <div className="mb-6">
                <button
                  onClick={this.toggleDetails}
                  className="text-sm text-indigo-600 hover:text-indigo-700 underline underline-offset-2"
                >
                  {showDetails ? 'Hide' : 'Show'} technical details
                </button>

                {showDetails && (
                  <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 max-h-48 overflow-auto">
                    <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono">
                      {error?.stack || 'No stack trace available'}
                    </pre>
                    {errorInfo?.componentStack && (
                      <>
                        <div className="mt-2 pt-2 border-t border-slate-300">
                          <div className="text-xs font-semibold text-slate-600 mb-1">Component Stack:</div>
                          <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono">
                            {errorInfo.componentStack}
                          </pre>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-3">
                <button
                  onClick={this.handleReload}
                  className="w-full px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 transition-colors"
                >
                  Reload Extension
                </button>

                <button
                  onClick={this.handleGoToGmail}
                  className="w-full px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 transition-colors"
                >
                  Go to Gmail
                </button>

                <button
                  onClick={this.handleCopyError}
                  className="text-sm text-slate-600 hover:text-slate-700 underline underline-offset-2"
                >
                  Copy error details
                </button>
              </div>
            </div>
          </div>

          {/* Self-contained Tailwind styles */}
          <style>{`
            .fixed { position: fixed; }
            .inset-0 { top: 0; right: 0; bottom: 0; left: 0; }
            .z-50 { z-index: 50; }
            .flex { display: flex; }
            .flex-col { flex-direction: column; }
            .items-center { align-items: center; }
            .justify-center { justify-content: center; }
            .p-4 { padding: 1rem; }
            .p-6 { padding: 1.5rem; }
            .p-3 { padding: 0.75rem; }
            .w-full { width: 100%; }
            .max-w-md { max-width: 28rem; }
            .max-h-48 { max-height: 12rem; }
            .rounded-2xl { border-radius: 16px; }
            .rounded-xl { border-radius: 12px; }
            .rounded-lg { border-radius: 8px; }
            .bg-white { background-color: #ffffff; }
            .bg-slate-50 { background-color: #f8fafc; }
            .bg-slate-900\\/20 { background-color: rgba(15, 23, 42, 0.2); }
            .bg-red-50 { background-color: #fef2f2; }
            .bg-indigo-600 { background-color: #4f46e5; }
            .backdrop-blur-sm { backdrop-filter: blur(4px); }
            .shadow-xl { box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04); }
            .text-lg { font-size: 1.125rem; line-height: 1.75rem; }
            .text-sm { font-size: 0.875rem; line-height: 1.25rem; }
            .text-xs { font-size: 0.75rem; line-height: 1rem; }
            .font-semibold { font-weight: 600; }
            .font-medium { font-weight: 500; }
            .font-mono { font-family: ui-monospace, monospace; }
            .text-slate-900 { color: #0f172a; }
            .text-slate-700 { color: #334155; }
            .text-slate-600 { color: #475569; }
            .text-red-800 { color: #991b1b; }
            .text-indigo-600 { color: #4f46e5; }
            .text-white { color: #ffffff; }
            .border { border-width: 1px; }
            .border-slate-200 { border-color: #e2e8f0; }
            .border-slate-300 { border-color: #cbd5e1; }
            .border-red-200 { border-color: #fecaca; }
            .border-t { border-top-width: 1px; }
            .mb-2 { margin-bottom: 0.5rem; }
            .mb-4 { margin-bottom: 1rem; }
            .mb-6 { margin-bottom: 1.5rem; }
            .mt-2 { margin-top: 0.5rem; }
            .pt-2 { padding-top: 0.5rem; }
            .gap-3 { gap: 0.75rem; }
            .overflow-auto { overflow: auto; }
            .whitespace-pre-wrap { white-space: pre-wrap; }
            .underline { text-decoration: underline; }
            .underline-offset-2 { text-underline-offset: 2px; }
            .hover\\:bg-indigo-500:hover { background-color: #6366f1; }
            .hover\\:bg-slate-50:hover { background-color: #f8fafc; }
            .hover\\:text-indigo-700:hover { color: #4338ca; }
            .hover\\:text-slate-700:hover { color: #334155; }
            .focus\\:outline-none:focus { outline: none; }
            .focus-visible\\:ring-2:focus-visible { box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.5); }
            .transition-colors { transition-property: color, background-color, border-color; transition-duration: 150ms; }
            pre { margin: 0; }
            button { cursor: pointer; }
          `}</style>
        </>
      )
    }

    return this.props.children
  }
}
