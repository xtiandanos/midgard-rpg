import { useState } from 'react'

import {
  EQUIPMENT,
  ITEMS,
  RARITY_COLORS,
  SHOP_STOCK,
  type EquipInst,
} from '../game/items'
import {
  buyItem,
  buyEquip,
  sellStackable,
  sellEquip,
  refineCost,
  refineChance,
  refineEquip,
  socketRune,
  type Character,
} from '../game/character'

// ShopPanel — Sigrid's store: buy tab (stock) + sell tab (your loot bag
// and spare gear at half value).
export function ShopPanel({
  hero,
  onUpdate,
  onClose,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
}) {
  const [tab, setTab] = useState<'buy' | 'sell'>('buy')
  const [qty, setQty] = useState(1) // bulk quantity for consumables
  const apply = (fn: (c: Character) => boolean, okMsg?: string) => {
    if (fn(hero) && okMsg) setMsg(okMsg)
    onUpdate({ ...hero })
  }
  const [msg, setMsg] = useState('')

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>🛒 Sigrid's Store</h2>
        <span className="mc-sheet-class">🪙 {hero.silver}</span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="mc-tabs">
        <button className={`mc-tab${tab === 'buy' ? ' active' : ''}`} onClick={() => setTab('buy')}>
          Buy
        </button>
        <button className={`mc-tab${tab === 'sell' ? ' active' : ''}`} onClick={() => setTab('sell')}>
          Sell
        </button>
      </div>
      <div className="mc-shop-list">
        {tab === 'buy' && (
          <div className="mc-bulk-row">
            <span>Quantity:</span>
            {[1, 5, 10, 25].map((q) => (
              <button
                key={q}
                className={`mc-tab${qty === q ? ' active' : ''}`}
                onClick={() => setQty(q)}
              >
                ×{q}
              </button>
            ))}
            <span className="mc-bulk-note">auto-limited by your silver</span>
          </div>
        )}
        {tab === 'buy' &&
          SHOP_STOCK.map((entry) => {
            const affordable = hero.silver >= entry.price
            if (entry.kind === 'item') {
              const item = ITEMS[entry.id]
              if (!item) return null
              // auto-limit: never select more than the silver affords
              const maxAffordable = Math.max(1, Math.floor(hero.silver / entry.price))
              const effQty = Math.min(qty, maxAffordable)
              const price = entry.price * effQty
              const capped = effQty < qty
              return (
                <div className="mc-shop-row" key={entry.id}>
                  <span className="mc-shop-icon">{item.icon}</span>
                  <div className="mc-shop-info">
                    <strong>
                      {item.name}
                      {effQty > 1 ? ` ×${effQty}` : ''}
                    </strong>
                    <small>
                      {item.desc}
                      {capped && ` — limited to ${effQty} by your silver`}
                    </small>
                  </div>
                  <button
                    className="mc-btn"
                    disabled={hero.silver < entry.price}
                    onClick={() =>
                      apply(
                        (c) => buyItem(c, entry.id, entry.price, effQty),
                        `Bought ${item.name} ×${effQty}`,
                      )
                    }
                  >
                    {price}g
                  </button>
                </div>
              )
            }
            const def = EQUIPMENT[entry.id]
            if (!def) return null
            const wrongClass = def.classId && def.classId !== hero.classId
            return (
              <div className="mc-shop-row" key={entry.id}>
                <span className="mc-shop-icon" style={{ color: RARITY_COLORS[def.rarity] }}>
                  {def.icon}
                </span>
                <div className="mc-shop-info">
                  <strong style={{ color: RARITY_COLORS[def.rarity] }}>{def.name}</strong>
                  <small>
                    {def.slot} · {describeBonus(def.bonus)}
                    {wrongClass ? ' · wrong class!' : ''}
                  </small>
                </div>
                <button
                  className="mc-btn"
                  disabled={!affordable || !!wrongClass}
                  onClick={() => apply((c) => buyEquip(c, entry.id, entry.price), `Bought ${def.name}`)}
                >
                  {entry.price}g
                </button>
              </div>
            )
          })}
        {tab === 'sell' && (
          <>
            {Object.keys(hero.inventory).length === 0 && hero.equipBag.length === 0 && (
              <p className="mc-inv-empty">Your bags are empty. Go hunting!</p>
            )}
            {Object.entries(hero.inventory)
              .filter(([id]) => ITEMS[id])
              .map(([id, n]) => {
                const item = ITEMS[id]
                const price = Math.max(1, Math.round(item.value * 0.5))
                // sell quantity auto-limited by how many you own
                const effQty = Math.min(qty, n)
                return (
                  <div className="mc-shop-row" key={id}>
                    <span className="mc-shop-icon">{item.icon}</span>
                    <div className="mc-shop-info">
                      <strong>
                        {item.name} ×{n}
                      </strong>
                      <small>
                        {price}g each · selling {effQty} = {price * effQty}g
                      </small>
                    </div>
                    <div className="mc-quest-row">
                      <button className="mc-btn" onClick={() => apply((c) => sellStackable(c, id), 'Sold')}>
                        Sell 1
                      </button>
                      <button
                        className="mc-btn"
                        onClick={() =>
                          apply((c) => sellStackable(c, id, effQty), `Sold ${effQty} ${item.name}`)
                        }
                      >
                        Sell {effQty}
                      </button>
                    </div>
                  </div>
                )
              })}
            {hero.equipBag.map((inst) => {
              const def = EQUIPMENT[inst.defId]
              if (!def) return null
              const price = Math.round(def.value * 0.5 * (1 + inst.plus * 0.25))
              return (
                <div className="mc-shop-row" key={inst.instId}>
                  <span className="mc-shop-icon" style={{ color: RARITY_COLORS[def.rarity] }}>
                    {def.icon}
                  </span>
                  <div className="mc-shop-info">
                    <strong>
                      {def.name} {plusLabel(inst)}
                    </strong>
                    <small>{price}g</small>
                  </div>
                  <button className="mc-btn" onClick={() => apply((c) => sellEquip(c, inst.instId), 'Sold')}>
                    Sell
                  </button>
                </div>
              )
            })}
          </>
        )}
      </div>
      {msg && <p className="mc-shop-msg">{msg}</p>}
    </div>
  )
}

// SmithPanel — Brom's forge: refine gear (+1..+10, fail risk) and socket runes.
export function SmithPanel({
  hero,
  onUpdate,
  onClose,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
}) {
  const [msg, setMsg] = useState('')
  const all: EquipInst[] = [
    ...Object.values(hero.equipment).filter((e): e is EquipInst => !!e),
    ...hero.equipBag,
  ]
  const runes = Object.keys(hero.inventory).filter((id) => ITEMS[id]?.kind === 'rune' && ITEMS[id]?.bonus)

  const doRefine = (instId: string) => {
    const r = refineEquip(hero, instId)
    setMsg(r.msg)
    onUpdate({ ...hero })
  }
  const doSocket = (instId: string, runeId: string) => {
    const r = socketRune(hero, instId, runeId)
    setMsg(r.msg)
    onUpdate({ ...hero })
  }

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>🔨 Brom's Forge</h2>
        <span className="mc-sheet-class">🪙 {hero.silver}</span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>
      {all.length === 0 && <p className="mc-inv-empty">No gear yet — buy some from Sigrid.</p>}
      <div className="mc-shop-list">
        {all.map((inst) => {
          const def = EQUIPMENT[inst.defId]
          if (!def) return null
          return (
            <div className="mc-shop-row forge" key={inst.instId}>
              <span className="mc-shop-icon" style={{ color: RARITY_COLORS[def.rarity] }}>
                {def.icon}
              </span>
              <div className="mc-shop-info">
                <strong style={{ color: RARITY_COLORS[def.rarity] }}>
                  {def.name} {plusLabel(inst)}
                  {inst.rune && ` 🔹${ITEMS[inst.rune]?.name}`}
                </strong>
                <small>
                  Refine +{inst.plus + 1}: {refineCost(inst)}g ({Math.round(refineChance(inst) * 100)}% —
                  fail drops a level)
                </small>
                <div className="mc-runes">
                  {inst.rune ? (
                    <em className="mc-rune-socketed">Rune socketed</em>
                  ) : (
                    runes.map((r) => (
                      <button key={r} className="mc-btn mc-rune-btn" onClick={() => doSocket(inst.instId, r)}>
                        Socket {ITEMS[r].icon} ({hero.inventory[r]})
                      </button>
                    ))
                  )}
                </div>
              </div>
              <button
                className="mc-btn"
                disabled={hero.silver < refineCost(inst) || inst.plus >= 10}
                onClick={() => doRefine(inst.instId)}
              >
                Refine
              </button>
            </div>
          )
        })}
      </div>
      {msg && <p className="mc-shop-msg">{msg}</p>}
    </div>
  )
}

export function plusLabel(inst: EquipInst): string {
  return inst.plus > 0 ? `+${inst.plus}` : ''
}

function describeBonus(b: import('../game/items').EquipBonus): string {
  const parts: string[] = []
  const labels: Record<string, string> = {
    str: 'STR', agi: 'AGI', vit: 'VIT', int: 'INT', dex: 'DEX', luk: 'LUK',
    atk: 'ATK', matk: 'MATK', def: 'DEF', hp: 'HP', aspdPct: 'ASPD%',
  }
  for (const [k, v] of Object.entries(b)) {
    if (v) parts.push(`+${v} ${labels[k] ?? k}`)
  }
  return parts.join(', ') || 'no bonuses'
}
