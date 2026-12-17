import { useEffect, useRef, useState } from 'react'

import { PETS, type PetDef } from '../game/pets'
import { drawPetCreature } from '../game/GameCanvas'
import { buyPet, type Character } from '../game/character'

// PetPanel — the kennel: a live animated showcase of the selected pet
// (hopping after a drifting loot gem), plus the full roster with
// adopt/swap. Click the stage to praise your pet.
export default function PetPanel({
  hero,
  onUpdate,
  onClose,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
}) {
  const [selId, setSelId] = useState<string>(hero.petId ?? 'raven-munin')
  const [hearts, setHearts] = useState<{ id: number; x: number }[]>([])
  const [msg, setMsg] = useState('')
  const heartId = useRef(0)
  const stageCv = useRef<HTMLCanvasElement>(null)
  const sel: PetDef = PETS[selId] ?? PETS['raven-munin']
  const active: PetDef | null = hero.petId ? PETS[hero.petId] ?? null : null

  // live showcase: the creature chases a drifting gem across the stage,
  // drawn with the same renderer the world uses
  useEffect(() => {
    let raf = 0
    const loop = (tms: number) => {
      const cv = stageCv.current
      const ctx = cv?.getContext('2d')
      if (cv && ctx) {
        const t = tms / 1000
        ctx.clearRect(0, 0, cv.width, cv.height)
        const gemX = 60 + ((t * 52) % (cv.width - 150))
        const petX = Math.max(46, gemX - 42)
        const groundY = cv.height - 24
        drawPetCreature(ctx, petX, groundY, {
          color: PETS[selId]?.color ?? '#c9d8f4',
          fly: !!PETS[selId]?.fly,
          walkT: t * 9,
          time: t,
          facing: 1,
        })
        ctx.font = '16px system-ui'
        ctx.textAlign = 'center'
        ctx.fillText('💎', gemX, groundY - (PETS[selId]?.fly ? 34 : 10))
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [selId])

  const apply = (fn: (c: Character) => boolean, okMsg?: string) => {
    if (fn(hero) && okMsg) setMsg(okMsg)
    onUpdate({ ...hero })
  }

  // hearts drift up and fade — cleaned on a timer per heart
  const praise = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const id = ++heartId.current
    setHearts((h) => [...h, { id, x }])
    setTimeout(() => setHearts((h) => h.filter((v) => v.id !== id)), 1200)
  }
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(''), 2200)
    return () => clearTimeout(t)
  }, [msg])

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>🐾 Kennel</h2>
        <span className="mc-sheet-class">🪙 {hero.silver}</span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>

      {/* live showcase stage */}
      <div className={`pet-stage${active && active.id === sel.id ? ' mine' : ''}`} onClick={praise} title="Click to praise your pet">
        <div className="pet-stage-ground" />
        <canvas ref={stageCv} width={560} height={120} className="pet-stage-cv" />
        <div className="pet-stage-name" style={{ color: sel.color }}>
          {sel.name}
          {active && active.id === sel.id && ' — following you'}
        </div>
        {hearts.map((h) => (
          <span key={h.id} className="pet-heart" style={{ left: `${h.x}%` }}>
            💚
          </span>
        ))}
      </div>

      <div className="pet-info">
        <p className="pet-desc">{sel.desc}</p>
        <p className="pet-stats">
          Speed <strong>{sel.speed.toFixed(1)}</strong> tiles/s · Value 🪙 {sel.value.toLocaleString()} ·{' '}
          {active?.id === sel.id ? (
            <em className="pet-status on">Active companion</em>
          ) : hero.petId === sel.id ? (
            <em className="pet-status">Owned</em>
          ) : (
            <em className="pet-status">At the kennel</em>
          )}
        </p>
        {active && active.id !== sel.id && (
          <p className="pet-desc dim">{active.icon} {active.name} is currently fetching your loot — adopting a pet swaps it.</p>
        )}
      </div>

      {/* roster */}
      <div className="mc-shop-list">
        {Object.values(PETS).map((p) => {
          const isSel = p.id === selId
          const isActive = hero.petId === p.id
          const affordable = hero.silver >= p.value
          return (
            <div
              key={p.id}
              className={`mc-shop-row pet-row${isSel ? ' selected' : ''}`}
              onClick={() => setSelId(p.id)}
              title="Click to preview on the stage"
            >
              <span className="mc-shop-icon" style={{ color: p.color }}>
                {p.icon}
              </span>
              <div className="mc-shop-info">
                <strong style={{ color: p.color }}>
                  {p.name}
                  {isActive && ' — following you'}
                </strong>
                <small>{p.desc}</small>
              </div>
              {isActive ? (
                <span className="pet-tag on">🐾 With you</span>
              ) : hero.petId ? (
                <button
                  className="mc-btn"
                  disabled={!affordable}
                  title={affordable ? `Swap ${active?.name} for ${p.name}` : 'Not enough silver'}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    apply((c) => buyPet(c, p.id, p.value), `${p.name} joins you!`)
                    setSelId(p.id)
                  }}
                >
                  Swap {p.value}g
                </button>
              ) : (
                <button
                  className="mc-btn"
                  disabled={!affordable}
                  title={affordable ? `Adopt ${p.name}` : 'Not enough silver'}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    apply((c) => buyPet(c, p.id, p.value), `${p.name} joins you!`)
                    setSelId(p.id)
                  }}
                >
                  Adopt {p.value}g
                </button>
              )}
            </div>
          )
        })}
      </div>
      {msg && <p className="mc-shop-msg">{msg}</p>}
    </div>
  )
}
