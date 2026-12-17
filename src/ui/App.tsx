import { useEffect, useRef, useState } from 'react'
import CharacterSelect from './CharacterSelect'
import WorldScreen from './WorldScreen'
import { adoptHero, createCharacter, loadHero, rebalanceStatPoints, saveHero, type Character } from '../game/character'
import { audio } from '../game/audio'
import { GAME_VERSION } from '../game/version'

type Phase = 'title' | 'select' | 'world'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
}

// App shell — Phase 3: persistent hero (local save), title shows Continue,
// WorldScreen edits the character object and App autosaves.
export default function App() {
  const [phase, setPhase] = useState<Phase>('title')
  const [hero, setHero] = useState<Character | null>(null)
  // THE canonical hero object — the engine and every panel share this
  // exact reference. Display copies are made for React, never mutated.
  const heroRef = useRef<Character | null>(null)
  const [savedHero, setSavedHero] = useState<Character | null>(null)
  const [update, setUpdate] = useState<'installing' | 'ready' | 'offline-ready' | null>(null)
  const [installEvt, setInstallEvt] = useState<InstallPromptEvent | null>(null)

  useEffect(() => {
    setSavedHero(loadHero())
    void import('virtual:pwa-register').then(({ registerSW }) => {
      registerSW({
        immediate: true,
        onNeedRefresh() {
          setUpdate('installing')
        },
        onRegisteredSW(_url, registration) {
          if (registration) {
            registration.addEventListener('updatefound', () => setUpdate('installing'))
            registration.addEventListener('controllerchange', () => {
              // a NEW service worker took control — this page is running
              // stale assets, so reload once (guard prevents loops)
              if (navigator.serviceWorker.controller && !sessionStorage.getItem('mc-reloaded')) {
                sessionStorage.setItem('mc-reloaded', '1')
                location.reload()
              }
              setUpdate('ready')
            })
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

  const updateHero = (c: Character) => {
    if (!heroRef.current) {
      heroRef.current = c
    } else {
      adoptHero(heroRef.current, c) // identity-guarded: same object = no wipe
    }
    rebalanceStatPoints(heroRef.current) // level changes rebalance the pool
    saveHero(heroRef.current)
    setHero({ ...heroRef.current })
    setSavedHero({ ...heroRef.current })
  }

  return (
    <div className="mc-app">
      <div className="mc-version" title="Loaded game version">{GAME_VERSION}</div>
      {phase === 'title' && (
        <div className="mc-title">
          <div className="mc-title-glyph">ᛗ</div>
          <h1>
            Midgard <span>Chronicles</span>
          </h1>
          <p className="mc-tagline">The World Tree is unraveling. Someone must climb it.</p>
          {savedHero && (
            <button
              className="mc-btn mc-start"
              onClick={() => {
                audio.init()
                heroRef.current = savedHero
                setHero({ ...savedHero })
                setPhase('world')
              }}
            >
              Continue as {savedHero.name} (Lv {savedHero.baseLv})
            </button>
          )}
          <button
            className={savedHero ? 'mc-btn' : 'mc-btn mc-start'}
            onClick={() => setPhase('select')}
          >
            {savedHero ? 'New Journey (overwrites save)' : 'New Journey'}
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
          <p className="mc-install-hint">{GAME_VERSION} · 📱 "Add to Home Screen" — plays offline once installed</p>
        </div>
      )}

      {phase === 'select' && (
        <CharacterSelect
          onEnter={(name, classId) => {
            audio.init()
            const c = createCharacter(name, classId)
            heroRef.current = c
            updateHero(c)
            setPhase('world')
          }}
        />
      )}

      {phase === 'world' && heroRef.current && (
        <WorldScreen
          heroRef={heroRef}
          onUpdate={updateHero}
          onExit={() => setPhase('title')}
        />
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
