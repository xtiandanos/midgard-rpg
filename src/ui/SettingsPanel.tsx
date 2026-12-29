import { useEffect, useState } from 'react'
import { audio } from '../game/audio'
import { GAME_VERSION } from '../game/version'
import { clearHero, migrateCharacter, type Character } from '../game/character'

const KEY = 'midgard-settings'

interface Settings {
  music: number
  sfx: number
  muted: boolean
  potionThreshold: number // auto-potion fires when HP/SP fall below this fraction
}

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw)
      return {
        music: typeof s.music === 'number' ? s.music : 0.4,
        sfx: typeof s.sfx === 'number' ? s.sfx : 0.6,
        muted: !!s.muted,
        potionThreshold: typeof s.potionThreshold === 'number' ? s.potionThreshold : 0.1,
      }
    }
  } catch {
    // ignore
  }
  return { music: 0.4, sfx: 0.6, muted: false, potionThreshold: 0.1 }
}

// SettingsPanel — audio volumes, save export/import, wipe save.
export default function SettingsPanel({
  hero,
  onUpdate,
  onClose,
  authEmail,
  isDev,
  onOpenAuth,
  onSignOut,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
  authEmail: string | null
  isDev: boolean
  onOpenAuth: () => void
  onSignOut: () => void
}) {
  const [settings, setSettings] = useState<Settings>(load)
  const [io, setIo] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    audio.setMusicVolume(settings.music)
    audio.setSfxVolume(settings.sfx)
    audio.setMuted(settings.muted)
    try {
      localStorage.setItem(KEY, JSON.stringify(settings))
    } catch {
      // ignore
    }
  }, [settings])

  const exportSave = () => {
    setIo(JSON.stringify(hero))
    setMsg('Save exported into the box — copy it somewhere safe.')
  }

  const importSave = () => {
    try {
      const c = migrateCharacter(JSON.parse(io) as Partial<Character>)
      if (!c) {
        setMsg('Not a valid Midgard save (missing name or class).')
        return
      }
      onUpdate(c)
      setMsg(`Save imported — welcome back, ${c.name}!`)
    } catch {
      setMsg('Invalid save data — expected raw JSON.')
    }
  }

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>⚙️ Settings</h2>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>
      <label className="mc-slider">
        <span>🎵 Music</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={settings.music}
          onChange={(e) => setSettings((s) => ({ ...s, music: +e.target.value }))}
        />
        <em>{Math.round(settings.music * 100)}%</em>
      </label>
      <label className="mc-slider">
        <span>⚔️ Sound effects</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={settings.sfx}
          onChange={(e) => setSettings((s) => ({ ...s, sfx: +e.target.value }))}
        />
        <em>{Math.round(settings.sfx * 100)}%</em>
      </label>
      <label className="mc-check">
        <input
          type="checkbox"
          checked={settings.muted}
          onChange={(e) => setSettings((s) => ({ ...s, muted: e.target.checked }))}
        />
        <span>Mute everything</span>
      </label>
      <label className="mc-slider">
        <span>🧪 Auto-potion trigger</span>
        <input
          type="range"
          min="0.05"
          max="0.3"
          step="0.05"
          value={settings.potionThreshold}
          onChange={(e) => setSettings((s) => ({ ...s, potionThreshold: +e.target.value }))}
          title="Auto ON: potions are drunk automatically when HP or SP fall below this"
        />
        <em>{Math.round(settings.potionThreshold * 100)}%</em>
      </label>
      <p className="mc-inv-empty" style={{ margin: 0 }}>
        With Auto ON, HP/SP potions are auto-drunk when the bar falls below this value (belt first, then bag).
      </p>

      <h3 className="mc-contracts-title">Account</h3>
      {authEmail ? (
        <div className="mc-quest-row">
          <span className="mc-trial-ok">👤 {authEmail}</span>
          <button className="mc-btn" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      ) : (
        <div className="mc-quest-row">
          <span className="mc-inv-empty">Playing as guest — saves stay on this device.</span>
          <button className="mc-btn" onClick={onOpenAuth}>
            👤 Sign in / Register
          </button>
        </div>
      )}

      <p className="mc-inv-empty" style={{ marginTop: 0 }}>Game version: {GAME_VERSION}</p>
      <h3 className="mc-contracts-title">Save data</h3>
      {!isDev && (
        <p className="mc-inv-empty" style={{ margin: 0 }}>
          Export / Import / Wipe are developer tools — hidden on player accounts.
        </p>
      )}
      {isDev && (
      <div className="mc-quest-row">
        <button
          className="mc-btn"
          onClick={() => {
            setIo(JSON.stringify(hero))
            setMsg('Save exported into the box — copy it somewhere safe.')
          }}
        >
          Export
        </button>
        <button className="mc-btn" onClick={importSave} disabled={!io.trim()}>
          Import from box
        </button>
        <button
          className="mc-btn mc-sell"
          onClick={() => {
            clearHero()
            setMsg('Save wiped — reload the page for a new journey.')
          }}
        >
          Wipe save
        </button>
      </div>
      )}
      {isDev && (
        <textarea
          className="mc-io"
          placeholder="Save data appears here on export; paste a save and press Import."
          value={io}
          onChange={(e) => setIo(e.target.value)}
        />
      )}
      {msg && <p className="mc-shop-msg">{msg}</p>}
    </div>
  )
}
