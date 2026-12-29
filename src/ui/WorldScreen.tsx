import { useEffect, useRef, useState } from 'react'
import GameCanvas from '../game/GameCanvas'
import type { GameState } from '../game/engine'
import { castSkill, usePotion, useSpPotion, useTownPortal, respawnPlayer, addFloat, setTarget, currentMap } from '../game/engine'
import { useInventoryItem } from '../game/character'
import { derived, type Character } from '../game/character'
import { getSkillsFor } from '../game/skills'
import { GAME_VERSION } from '../game/version'
import { PETS } from '../game/pets'
import { supabase as supabaseClient } from '../lib/supabase'
import { getMap } from '../game/maps'
import LeaderboardPanel from './LeaderboardPanel'
import { CLASSES } from '../game/classes'
import StatsPanel from './StatsPanel'
import Bestiary from './Bestiary'
import { ShopPanel, SmithPanel } from './TownPanels'
import JobPanel from './JobPanel'
import QuestPanel from './QuestPanel'
import SettingsPanel from './SettingsPanel'
import GearPanel from './GearPanel'
import LootPanel from './LootPanel'
import PetPanel from './PetPanel'

// WorldScreen — HUD over the canvas, now with a working skill hotbar,
// potions, cooldown sweeps and the death overlay.
export default function WorldScreen({
  heroRef,
  onUpdate,
  onExit,
  authEmail,
  isDev,
  onOpenAuth,
  onSignOut,
}: {
  heroRef: React.MutableRefObject<Character | null>
  onUpdate: (c: Character) => void
  onExit: () => void
  authEmail: string | null
  isDev: boolean
  onOpenAuth: () => void
  onSignOut: () => void
}) {
  const gameRef = useRef<GameState | null>(null)
  const [travel, setTravel] = useState<string | null>(null)
  const [showSheet, setShowSheet] = useState(false)
  const [showBestiary, setShowBestiary] = useState(false)
  const [showGear, setShowGear] = useState(false)
  const [showLoot, setShowLoot] = useState(false)
  const [showBoard, setShowBoard] = useState(false)
  const [online, setOnline] = useState<{ name: string; map: string }[]>([])
  const [worldMap, setWorldMap] = useState('')
  const [showPets, setShowPets] = useState(false)
  const [npc, setNpc] = useState<'shop' | 'smith' | 'trainer' | 'board' | 'settings' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // HUD polls the engine ~8x/s: HP/SP/cooldowns live outside React.
  // Also syncs React's hero when the ENGINE changes it (death, skill costs).
  const [, setHudTick] = useState(0)
  const lastSnap = useRef('')
  const onUpdateRef = useRef(onUpdate)
  onUpdateRef.current = onUpdate
  useEffect(() => {
    const t = setInterval(() => {
      setHudTick((n) => n + 1)
      const g = gameRef.current
      if (g) {
        // sync the Settings panel's auto-potion trigger into the engine
        try {
          const st = JSON.parse(localStorage.getItem('midgard-settings') ?? '{}')
          if (typeof st.potionThreshold === 'number') g.potionThreshold = st.potionThreshold
        } catch {
          // ignore
        }
        const snap = JSON.stringify(g.char)
        if (snap !== lastSnap.current) {
          if (lastSnap.current !== '') onUpdateRef.current({ ...g.char })
          lastSnap.current = snap
        }
      }
    }, 140)
    return () => clearInterval(t)
  }, [])

  // the canonical hero: engine + panels + saves share this exact object
  const hero = gameRef.current?.char ?? heroRef.current!
  const cls = CLASSES.find((c) => c.id === hero.classId) ?? CLASSES[0]
  const d = derived(hero)
  const hpPct = Math.max(0, Math.min(100, (hero.hp / d.maxHp) * 100))
  const spPct = Math.max(0, Math.min(100, (hero.sp / d.maxSp) * 100))
  const skills = getSkillsFor(hero)
  const g = gameRef.current

  const onSkill = (i: number) => {
    const err = castSkill(gameRef.current!, i)
    if (err) {
      setNotice(err)
      setTimeout(() => setNotice(null), 1600)
    }
    // skill costs mutate the character object in place — sync React's copy
    if (gameRef.current) onUpdate({ ...gameRef.current.char })
  }

  const onPotion = () => {
    const err = usePotion(gameRef.current!)
    if (err) {
      setNotice(err)
      setTimeout(() => setNotice(null), 1600)
    }
    if (gameRef.current) onUpdate({ ...gameRef.current.char })
  }

  const onRespawn = () => {
    respawnPlayer(gameRef.current!)
    onUpdate({ ...gameRef.current!.char })
  }

  // ---- presence (Phase S4): show signed-in hunters across the shared world
  const presenceRef = useRef<ReturnType<NonNullable<typeof supabaseClient>['channel']> | null>(null)
  const gameMap = gameRef.current ? currentMap(gameRef.current).name : ''
  useEffect(() => {
    const sb = supabaseClient
    if (!sb || !authEmail || !heroRef.current) return
    const hero = heroRef.current
    const mapName = gameRef.current ? currentMap(gameRef.current).name : 'Meadows of Vigrid'
    const channel = sb.channel('midgard-presence', {
      config: { presence: { key: authEmail } },
    })
    presenceRef.current = channel
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ name: string; map: string }>()
        const list = Object.values(state)
          .flat()
          .map((p) => ({ name: p.name, map: p.map }))
        setOnline(list)
      })
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          void channel.track({ email: authEmail, name: hero.name, map: mapName })
        }
      })
    return () => {
      void channel.untrack()
      void sb.removeChannel(channel)
      presenceRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authEmail])

  // re-track presence when the hero changes maps
  useEffect(() => {
    if (!gameMap || !presenceRef.current || !authEmail) return
    void presenceRef.current.track({ email: authEmail, name: heroRef.current?.name ?? '', map: gameMap })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMap])

  return (
    <div className="mc-world">
      <div className="mc-hud-top">
        <button className="mc-btn mc-menu-btn" onClick={onExit} title="Back to title">
          ☰
        </button>
        <button className="mc-hud-name" onClick={() => setShowSheet(true)} title="Open character sheet">
          <span className="mc-hud-glyph">{cls.glyph}</span> {hero.name}
          <span className="mc-lv">Lv {hero.baseLv}</span>
        </button>
        <span className="mc-hud-class" style={{ color: cls.color }}>
          {cls.name} · J{hero.jobLv}
        </span>
        <span className="mc-hud-silver">🪙 {hero.silver}</span>
        <div className="mc-bars">
          <div className="mc-bar hp">
            <div className="mc-bar-fill" style={{ width: `${hpPct}%` }} />
            <span>
              {Math.ceil(hero.hp)}/{d.maxHp}
            </span>
          </div>
          <div className="mc-bar sp">
            <div className="mc-bar-fill" style={{ width: `${spPct}%` }} />
            <span>
              {Math.ceil(hero.sp)}/{d.maxSp}
            </span>
          </div>
        </div>
        <button className="mc-btn" onClick={() => setShowGear(true)} title="Gear — view and edit equipment">
          🛡️
        </button>
        <button className="mc-btn" onClick={() => setShowLoot(true)} title="Loot bag — materials, runes, gems, consumables">
          🎒
        </button>
        <button
          className="mc-btn"
          style={{ color: hero.petId ? PETS[hero.petId]?.color : undefined }}
          onClick={() => setShowPets(true)}
          title={hero.petId && PETS[hero.petId] ? `${PETS[hero.petId].name} — open the Kennel` : 'Kennel — adopt a pet that fetches your loot'}
        >
          {hero.petId && PETS[hero.petId] ? PETS[hero.petId].icon : '🐾'}
        </button>
        <button
          className="mc-btn"
          onClick={() => setNpc('board')}
          title="Quest Board — story chapters and hunting contracts (available everywhere)"
        >
          📜
        </button>
        <button className="mc-btn" onClick={() => setShowBestiary(true)} title="Bestiary">
          📖
        </button>
        <button className="mc-btn" onClick={() => setShowBoard(true)} title="Leaderboards — async shared world">
          🏆
        </button>
        <button
          className="mc-btn mc-auto-btn"
          data-on={(g?.autoAttack ?? true) || undefined}
          onClick={() => {
            if (g) g.autoAttack = !g.autoAttack
            setHudTick((n) => n + 1)
          }}
          title="Aggression: hero automatically attacks the nearest enemy"
        >
          {g?.autoAttack ?? true ? '🗡 Auto ON' : '🗡 Auto OFF'}
        </button>
        <button
          className="mc-btn mc-auto-btn"
          data-cast={(g?.autoCast ?? false) || undefined}
          onClick={() => {
            if (g) g.autoCast = !g.autoCast
            setHudTick((n) => n + 1)
          }}
          title="Auto-cast: hero uses ready skills on its own (heals below 65% HP)"
        >
          {g?.autoCast ?? false ? '✨ Cast ON' : '✨ Cast OFF'}
        </button>
        <button className="mc-btn mc-menu-btn" onClick={() => setNpc('settings')} title="Settings">
          ⚙️
        </button>
        {hero.statPoints > 0 && (
          <button className="mc-btn mc-points" onClick={() => setShowSheet(true)}>
            +{hero.statPoints} points
          </button>
        )}
      </div>

      <div className="mc-canvas-wrap">
        <GameCanvas
          gameRef={gameRef}
          char={hero}
          classColor={cls.color}
          onTravel={(mapName) => {
            setTravel(mapName)
            setTimeout(() => setTravel(null), 1500) // safety: never block the canvas
          }}
          onTravelDone={() => setTravel(null)}
          onNpc={(kind) => {
            if (kind === 'board') {
            setNpc('board')
            return
          }
          if (kind === 'healer') {
              const d = derived(hero)
              hero.hp = d.maxHp
              hero.sp = d.maxSp
              onUpdate({ ...hero })
              setNotice('Elder Sigrun restores you fully.')
              setTimeout(() => setNotice(null), 1600)
            } else {
              setNpc(kind)
            }
          }}
        />
        {hero.dead && (
          <div className="mc-death">
            <h2>You have fallen…</h2>
            <p>The Norns cut your thread — the fountain brings you back (small EXP loss).</p>
            <button className="mc-btn mc-start" onClick={onRespawn}>
              Return to the Fountain
            </button>
          </div>
        )}
        {travel && (
          <div className="mc-travel">
            <div className="mc-title-glyph">ᛘ</div>
            <p>
              Travelling to <strong>{travel}</strong>…
            </p>
          </div>
        )}
        {showSheet && (
          <StatsPanel
            hero={hero}
            onUpdate={onUpdate}
            onClose={() => setShowSheet(false)}
          />
        )}
        {showGear && <GearPanel hero={hero} onUpdate={onUpdate} onClose={() => setShowGear(false)} />}
        {showLoot && (
          <LootPanel
            hero={hero}
            onUpdate={onUpdate}
            onClose={() => setShowLoot(false)}
            onUse={(id) => {
              if (id === 'town-portal') {
                const err = useTownPortal(gameRef.current!)
                if (err) {
                  setNotice(err)
                  setTimeout(() => setNotice(null), 1600)
                } else setShowLoot(false)
                onUpdate({ ...hero })
                return
              }
              const r = useInventoryItem(hero, id)
              if (r?.buff && gameRef.current) {
                gameRef.current.buffs.push({
                  stat: r.buff.stat,
                  mult: 1 + r.buff.pct / 100,
                  until: gameRef.current.t + r.buff.dur,
                })
                addFloat(gameRef.current, gameRef.current.player.x, gameRef.current.player.y, 'Used!', '#ffe08a')
              }
              onUpdate({ ...hero })
            }}
          />
        )}
        {showBestiary && <Bestiary hero={hero} onClose={() => setShowBestiary(false)} />}
        {showBoard && <LeaderboardPanel heroName={hero.name} onClose={() => setShowBoard(false)} />}
        {showPets && (
          <PetPanel
            hero={hero}
            onUpdate={onUpdate}
            onClose={() => setShowPets(false)}
          />
        )}
        {npc === 'shop' && <ShopPanel hero={hero} onUpdate={onUpdate} onClose={() => setNpc(null)} />}
        {npc === 'smith' && <SmithPanel hero={hero} onUpdate={onUpdate} onClose={() => setNpc(null)} />}
        {npc === 'trainer' && <JobPanel hero={hero} onUpdate={onUpdate} onClose={() => setNpc(null)} gameRef={gameRef} />}
        {npc === 'board' && <QuestPanel hero={hero} onUpdate={onUpdate} onClose={() => setNpc(null)} gameRef={gameRef} />}
        {npc === 'settings' && (
          <SettingsPanel hero={hero} onUpdate={onUpdate} onClose={() => setNpc(null)} authEmail={authEmail} isDev={isDev} onOpenAuth={onOpenAuth} onSignOut={onSignOut} />
        )}
        {notice && <div className="mc-notice">{notice}</div>}
      </div>

      <div className="mc-hud-bottom">
        <div className="mc-skills">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const s = skills[i]
            const cd = s && g ? Math.max(0, (g.cooldowns[s.id] ?? 0) - (g.t ?? 0)) : 0
            const cdMax = s?.cd ?? 1
            const noSp = s && hero.sp < s.sp
            const noSilver = s ? s.silverCost != null && hero.silver < s.silverCost : false
            return s ? (
              <button
                key={i}
                className="mc-skill"
                disabled={!!noSp || !!noSilver}
                onClick={() => onSkill(i)}
                title={`${s.name} — ${s.desc} · ${s.sp} SP${s.silverCost ? ` · ${s.silverCost}s silver` : ''} · ${s.cd}s CD`}
              >
                {s.glyph}
                <span className="mc-key">{i + 1}</span>
                {cd > 0 && (
                  <>
                    <span className="mc-cd-overlay" style={{ height: `${(cd / cdMax) * 100}%` }} />
                    <span className="mc-cd-text">{cd > 1 ? Math.ceil(cd) : ''}</span>
                  </>
                )}
              </button>
            ) : (
              <button key={i} className="mc-skill locked" title={`Unlocks at higher job level (Phase 7)`}>
                🔒
                <span className="mc-key">{i + 1}</span>
              </button>
            )
          })}
        </div>
        <div className="mc-potions">
          <button
            className="mc-potion"
            onClick={onPotion}
            title={`Healing potion (45% HP) — belt ${hero.potions} + bag ${hero.inventory['potion'] ?? 0}`}
          >
            🧪
            <span className="mc-key mc-potion-count">{hero.potions + (hero.inventory['potion'] ?? 0)}</span>
          </button>
          <button
            className="mc-potion"
            onClick={() => {
              const err = useSpPotion(gameRef.current!)
              if (err) {
                setNotice(err)
                setTimeout(() => setNotice(null), 1600)
              }
              if (gameRef.current) onUpdate({ ...gameRef.current.char })
            }}
            title={`SP Potion (50% SP) — belt ${hero.spPotions} + bag ${hero.inventory['sp-potion'] ?? 0}`}
          >
            💧
            <span className="mc-key mc-potion-count">{hero.spPotions + (hero.inventory['sp-potion'] ?? 0)}</span>
          </button>
          {(hero.inventory['town-portal'] ?? 0) > 0 && (
            <button
              className="mc-potion"
              onClick={() => {
                const err = useTownPortal(gameRef.current!)
                if (err) {
                  setNotice(err)
                  setTimeout(() => setNotice(null), 1600)
                }
                if (gameRef.current) onUpdate({ ...gameRef.current.char })
              }}
              title={`Homebound Stone — crumbles to carry you home to Jarnvik (${hero.inventory['town-portal']} left)`}
            >
              🌀
              <span className="mc-key mc-potion-count">{hero.inventory['town-portal']}</span>
            </button>
          )}
          {(hero.inventory['bread'] ?? 0) > 0 && (
            <button
              className="mc-potion"
              onClick={() => {
                const r = useInventoryItem(hero, 'bread')
                if (r?.buff && gameRef.current) {
                  gameRef.current.buffs.push({
                    stat: r.buff.stat,
                    mult: 1 + r.buff.pct / 100,
                    until: gameRef.current.t + r.buff.dur,
                  })
                  addFloat(gameRef.current, gameRef.current.player.x, gameRef.current.player.y, 'Bread!', '#ffe08a')
                }
                onUpdate({ ...hero })
              }}
              title={`Vigrid Bread (+10% ASPD 60s) — ${hero.inventory['bread']} left`}
            >
              🍖
              <span className="mc-key mc-potion-count">{hero.inventory['bread']}</span>
            </button>
          )}
        </div>
      </div>
      {online.length > 0 && (
        <div className="mc-presence" title="Hunters signed in across the shared world">
          <strong>🟢 {online.length} online</strong>
          {online.map((p, i) => (
            <div key={i}>
              {p.name} — {p.map}
            </div>
          ))}
        </div>
      )}
      <p className="mc-world-hint">
        {GAME_VERSION} · WASD/arrows walk · click ground to move · click monster to attack ·
        left-side touch is a joystick · press R if you have fallen
      </p>
    </div>
  )
}
