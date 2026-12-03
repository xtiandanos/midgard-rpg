import { useEffect, useState } from 'react'
import CharacterSelect from './CharacterSelect'
import WorldScreen from './WorldScreen'

type Phase = 'title' | 'select' | 'world'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
}

// App shell — Phase 1: title → character select → world (canvas + HUD),
// PWA install prompt and update/offline toasts.
export default function App() {
  const [phase, setPhase] = useState<Phase>('title')
  const [hero, setHero] = useState<{ name: string; classId: string } | null>(null)
  const [update, setUpdate] = useState<'installing' | 'ready' | 'offline-ready' | null>(null)
  const [installEvt, setInstallEvt] = useState<InstallPromptEvent | null>(null)

  useEffect(() => {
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
    const onInstall = (e: Event) => {
      e.preventDefault()
      setInstallEvt(e as InstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onInstall)
    return () => window.removeEventListener('beforeinstallprompt', onInstall)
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
          <button className="mc-btn mc-start" onClick={() => setPhase('select')}>
            New Journey
          </button>
          {installEvt && (
            <button
              className="mc-btn"
              onClick={async () => {
                await installEvt.prompt()
                setInstallEvt(null)
              }}
            >
              📲 Install App
            </button>
          )}
          <p className="mc-install-hint">📱 Or "Add to Home Screen" — plays offline once installed</p>
        </div>
      )}

      {phase === 'select' && (
        <CharacterSelect
          onEnter={(name, classId) => {
            setHero({ name, classId })
            setPhase('world')
          }}
        />
      )}

      {phase === 'world' && hero && (
        <WorldScreen name={hero.name} classId={hero.classId} onExit={() => setPhase('title')} />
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
