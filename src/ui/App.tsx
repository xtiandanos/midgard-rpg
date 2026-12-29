import { useEffect, useRef, useState } from 'react'
import CharacterSelect from './CharacterSelect'
import WorldScreen from './WorldScreen'
import { adoptHero, createCharacter, loadHero, rebalanceStatPoints, saveHero, type Character } from '../game/character'
import { audio } from '../game/audio'
import { supabase as supabaseClient, supabaseEnabled } from '../lib/supabase'
import { syncOnLogin, scheduleCloudPush, fetchMyProfile } from '../lib/cloudSync'
import AuthPanel from './AuthPanel'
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
  const [sessionEmail, setSessionEmail] = useState<string | null>(null)
  const [isDev, setIsDev] = useState(false)
  const [authChecking, setAuthChecking] = useState(true)
  const sb = supabaseClient
  const [authOpen, setAuthOpen] = useState(false)

  useEffect(() => {
    setSavedHero(loadHero())
    // Supabase session (Phase S1+S3): restores login, pulls the cloud save
    // (cloud wins, local backed up), migrates a fresh account's local save up
    let unsubAuth: (() => void) | null = null
    if (sb) {
      const applyLogin = async () => {
        const { data } = await sb.auth.getSession()
        setSessionEmail(data.session?.user?.email ?? null)
        if (!data.session?.user) {
          setAuthChecking(false)
          return
        }
        const cloud = await syncOnLogin()
        const profile = await fetchMyProfile()
        setIsDev(profile?.isDev ?? false)
        if (cloud && !heroRef.current) {
          heroRef.current = cloud
          saveHero(cloud)
          setHero({ ...cloud })
          setSavedHero({ ...cloud })
        }
        setAuthChecking(false)
      }
      void applyLogin()
      const { data } = sb.auth.onAuthStateChange((_event, s) => {
        setSessionEmail(s?.user?.email ?? null)
        if (s?.user && phase === 'title') {
          void syncOnLogin().then((cloud) => {
            if (cloud && !heroRef.current) {
              heroRef.current = cloud
              saveHero(cloud)
              setHero({ ...cloud })
              setSavedHero({ ...cloud })
            }
          })
          void fetchMyProfile().then((p) => setIsDev(p?.isDev ?? false))
        }
      })
      unsubAuth = () => data.subscription.unsubscribe()
    }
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
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstall)
      unsubAuth?.()
    }
  }, [])

  const updateHero = (c: Character) => {
    if (!heroRef.current) {
      heroRef.current = c
    } else {
      adoptHero(heroRef.current, c) // identity-guarded: same object = no wipe
    }
    rebalanceStatPoints(heroRef.current) // level changes rebalance the pool
    saveHero(heroRef.current)
    scheduleCloudPush(() => heroRef.current) // Phase S3: debounced cloud sync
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
          {/* login required: game entry appears only after signing in */}
          {supabaseEnabled && !authChecking && !sessionEmail && (
            <p className="mc-inv-empty">Sign in or register to enter Midgard —<br />your saves then sync to the cloud automatically.</p>
          )}
          {!authChecking && sessionEmail && savedHero && (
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
          {!authChecking && sessionEmail && (
            <button
              className={savedHero ? 'mc-btn' : 'mc-btn mc-start'}
              onClick={() => setPhase('select')}
            >
              {savedHero ? 'New Journey (overwrites save)' : 'New Journey'}
            </button>
          )}
          {supabaseEnabled && (
            sessionEmail ? (
              <div className="mc-auth-chip">
                <span title={`Signed in as ${sessionEmail}`}>👤 {sessionEmail}</span>
                <button
                  className="mc-btn"
                  onClick={() => {
                    void sb?.auth.signOut()
                    setSessionEmail(null)
                  }}
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button className="mc-btn" onClick={() => setAuthOpen(true)}>
                👤 Sign in / Register
              </button>
            )
          )}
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

      {authOpen && (
        <AuthPanel
          onClose={() => setAuthOpen(false)}
          onSignedIn={() => {
            void sb?.auth
              .getSession()
              .then(({ data }) => setSessionEmail(data.session?.user?.email ?? null))
              .catch(() => {})
          }}
        />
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
          authEmail={sessionEmail}
          isDev={isDev}
          onOpenAuth={() => setAuthOpen(true)}
          onSignOut={() => {
            void sb?.auth.signOut()
            setSessionEmail(null)
          }}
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
