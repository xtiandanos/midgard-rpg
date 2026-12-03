import { useEffect, useState } from 'react'

type Phase = 'title' | 'loading' | 'world'
type UpdateStatus = 'installing' | 'ready' | 'offline-ready'

// App shell — Phase 0: title screen, PWA update/offline toasts, world stub.
// The HUD, character screens and canvas world arrive in Phases 1–2.
export default function App() {
  const [phase, setPhase] = useState<Phase>('title')
  const [update, setUpdate] = useState<UpdateStatus | null>(null)

  useEffect(() => {
    // vite-plugin-pwa injects a listener for service-worker lifecycle events
    void import('virtual:pwa-register').then(({ registerSW }) => {
      registerSW({
        immediate: true,
        onNeedRefresh() {
          setUpdate('installing')
        },
        onRegisteredSW(_url, registration) {
          if (registration) {
            registration.addEventListener('updatefound', () => setUpdate('installing'))
            registration.addEventListener('controllerchange', () => setUpdate('ready'))
          }
        },
      })
    })
    window.addEventListener('online', () => setUpdate('offline-ready'))
    window.addEventListener('offline', () => setUpdate('offline-ready'))
  }, [])

  return (
    <div className="mc-app">
      {phase === 'title' && (
        <div className="mc-title">
          <div className="mc-title-glyph">ᛗ</div>
          <h1>
            Midgard <span>Chronicles</span>
          </h1>
          <p className="mc-tagline">The World Tree is unraveling. Someone must climb it.</p>
          <button className="mc-btn mc-start" onClick={() => setPhase('loading')}>
            Enter Midgard
          </button>
          <p className="mc-install-hint">📱 Tip: "Add to Home Screen" to install and play offline</p>
        </div>
      )}

      {phase === 'loading' && (
        <div className="mc-loading">
          <div className="mc-title-glyph">ᛉ</div>
          <p>Forging the world…</p>
          <div className="mc-progress">
            <div className="mc-progress-fill" />
          </div>
          <button
            className="mc-btn"
            onClick={() => {
              setPhase('world')
              // auto-advance once the stub "load" finishes
            }}
          >
            Skip
          </button>
        </div>
      )}

      {phase === 'world' && (
        <div className="mc-world-stub">
          <h2>World placeholder</h2>
          <p>
            The isometric tile world, character creation and combat arrive in
            Phases 1–4 — see <code>docs/TODO.md</code>.
          </p>
          <button className="mc-btn" onClick={() => setPhase('title')}>
            Back to Title
          </button>
        </div>
      )}

      {update && (
        <div className="mc-toast">
          {update === 'installing' && '⏳ New version installing…'}
          {update === 'ready' && (
            <>
              ✅ Updated — restart to apply
              <button className="mc-btn mc-toast-btn" onClick={() => location.reload()}>
                Restart
              </button>
            </>
          )}
          {update === 'offline-ready' && '📴 Offline mode — progress keeps saving locally'}
        </div>
      )}
    </div>
  )
}
