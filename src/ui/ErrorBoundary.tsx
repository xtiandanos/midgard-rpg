import { Component, type ReactNode } from 'react'

interface State {
  error: Error | null
  info: string
}

// Catches React render crashes AND global runtime errors, showing the
// message on screen instead of a blank page — critical for debugging
// on mobile where there is no easy console.
let globalHandlerInstalled = false

export function installGlobalErrorHandlers(): void {
  if (globalHandlerInstalled) return
  globalHandlerInstalled = true
  const show = (msg: string) => {
    let el = document.getElementById('mc-crash-overlay')
    if (!el) {
      el = document.createElement('div')
      el.id = 'mc-crash-overlay'
      el.style.cssText =
        'position:fixed;inset:auto 10px 14px 10px;z-index:9999;background:#2a0a0a;color:#ffb4a8;' +
        'border:1px solid #ff7a6b;border-radius:10px;padding:10px 12px;font:12px monospace;white-space:pre-wrap;max-height:40vh;overflow:auto'
      document.body.appendChild(el)
    }
    el.textContent = `⚠ ${msg}`
  }
  window.addEventListener('error', (e) => show(e.message || 'Unknown error'))
  window.addEventListener('unhandledrejection', (e) => show(`Promise: ${String(e.reason)}`))
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, info: '' }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error, info: error.stack?.split('\n').slice(0, 4).join('\n') ?? '' }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Midgard crash]', error, info)
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="mc-crash">
          <h2>⚠ The game hit an error</h2>
          <pre className="mc-crash-msg">
            {this.state.error.message}
            {'\n'}
            {this.state.info}
          </pre>
          <p>Screenshot this screen and send it in — this is the exact bug.</p>
          <button className="mc-btn" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
