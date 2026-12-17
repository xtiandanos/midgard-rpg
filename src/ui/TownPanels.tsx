import { useState } from 'react'

import {
  EQUIPMENT,
  ITEMS,
  RARITY_COLORS,
  SHOP_STOCK,
  bonusText,
  gemFits,
  socketCount,
  socketedItems,
  type EquipInst,
} from '../game/items'
import { PETS } from '../game/pets'
import {
  buyItem,
  buyEquip,
  buyPet,
  sellStackable,
  sellEquip,
  refineCost,
  refineChance,
  refineEquip,
  socketGem,
  unsocketGem,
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
  const [filter, setFilter] = useState<'all' | 'weapon' | 'armor' | 'headgear' | 'accessory' | 'consumable' | 'pet'>('all')
  const [priceSort, setPriceSort] = useState<'none' | 'asc' | 'desc'>('none')
  const apply = (fn: (c: Character) => boolean, okMsg?: string) => {
    if (fn(hero) && okMsg) setMsg(okMsg)
    onUpdate({ ...hero })
  }
  const [msg, setMsg] = useState('')

  // --- row builders for buy/sell (filtered + sorted)
  type Row = {
    key: string
    icon: string
    name: string
    color?: string
    small: string
    label: string
    price: number
    affordable?: boolean
    onClick: () => void
    filterKey: string
    qtyLabel?: string
  }

  const consumableBuyRows = SHOP_STOCK.filter((e) => e.kind === 'item').map((e) => {
    const item = ITEMS[e.id]
    const maxAffordable = Math.max(1, Math.floor(hero.silver / e.price))
    const effQty = Math.min(qty, maxAffordable)
    const price = e.price * effQty
    const capped = effQty < qty
    return {
      key: e.id,
      icon: item?.icon ?? '?',
      name: item?.name ?? e.id,
      color: undefined,
      small: (item?.desc ?? '') + (capped ? ` — limited to ${effQty} by your silver` : ''),
      label: `${price}g`,
      price,
      affordable: hero.silver >= price,
      onClick: () => apply((c) => buyItem(c, e.id, e.price, effQty), `Bought ${item?.name} ×${effQty}`),
      filterKey: 'consumable',
      qtyLabel: effQty > 1 ? `×${effQty}` : '',
    }
  })

  const equipBuyRows = SHOP_STOCK.filter((e) => e.kind === 'equip').map((e) => {
    const def = EQUIPMENT[e.id]
    const wrongClass = !!def?.classId && def.classId !== hero.classId
    const label = ['weapon', 'armor', 'headgear', 'accessory'].includes(def?.slot ?? '') ? def?.slot ?? '' : 'consumable'
    return {
      key: e.id,
      icon: def?.icon ?? '?',
      name: `${def?.name ?? e.id}${wrongClass ? ' ⚠' : ''}`,
      color: def?.rarity ? ({ common: '#c9d8f4', fine: '#8fdc6a', rare: '#6ab8f0', epic: '#c07adf', legendary: '#ffd76b' } as Record<string, string>)[def.rarity] : undefined,
      small: `${def?.slot} · ${describeBonus(def?.bonus ?? {})}${wrongClass ? ' — wrong class!' : ''}`,
      label: `${e.price}g`,
      price: e.price,
      affordable: hero.silver >= e.price && !wrongClass,
      onClick: () => apply((c) => buyEquip(c, e.id, e.price), `Bought ${def?.name}`),
      filterKey: def?.slot ?? '',
      qtyLabel: '',
    }
  })

  const petBuyRows = SHOP_STOCK.filter((e) => e.kind === 'pet').map((e) => {
    const pet = PETS[e.id]
    const active = hero.petId === e.id
    return {
      key: e.id,
      icon: pet?.icon ?? '🐾',
      name: `${pet?.name ?? e.id}${active ? ' — following you' : hero.petId ? ' (swaps your pet)' : ''}`,
      color: pet?.color,
      small: pet?.desc ?? '',
      label: active ? 'Owned' : `${e.price}g`,
      price: e.price,
      affordable: !active && hero.silver >= e.price,
      onClick: () => apply((c) => buyPet(c, e.id, e.price), `${pet?.name} joins you!`),
      filterKey: 'pet',
      qtyLabel: '',
    }
  })

  const buyRows: Row[] = [...consumableBuyRows, ...equipBuyRows, ...petBuyRows]

  const sellStackRows = Object.entries(hero.inventory)
    .filter(([id]) => ITEMS[id])
    .map(([id, n]) => {
      const item = ITEMS[id]
      const price = Math.max(1, Math.round(item.value * 0.5))
      const effQty = Math.min(qty, n)
      return {
        key: id,
        icon: item.icon,
        name: item.name,
        n,
        price,
        effQty,
        total: price * effQty,
        filterKey: 'consumable',
      }
    })

  const sellGearRows = hero.equipBag.map((inst) => {
    const def = EQUIPMENT[inst.defId]
    const price = Math.round((def?.value ?? 20) * 0.5 * (1 + inst.plus * 0.25))
    return {
      key: inst.instId,
      icon: def?.icon ?? '❔',
      name: `${def?.name ?? inst.defId}${inst.plus > 0 ? ` +${inst.plus}` : ''}`,
      slot: def?.slot ?? '',
      filterKey: def?.slot ?? '',
      color: def?.rarity ? ({ common: '#c9d8f4', fine: '#8fdc6a', rare: '#6ab8f0', epic: '#c07adf', legendary: '#ffd76b' } as Record<string, string>)[def.rarity] : undefined,
      price,
    }
  })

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
        {/* type filter chips — work on both tabs */}
        <div className="mc-bulk-row">
          <span>Type:</span>
          {([['all', 'All'], ['weapon', '⚔️ Weapons'], ['armor', '🧥 Armor'], ['headgear', '🧢 Headgear'], ['accessory', '💍 Accessories'], ['consumable', '🧪 Consumables'], ['pet', '🐾 Pets']] as const).map(([f, label]) => (
            <button
              key={f}
              className={`mc-tab${filter === f ? ' active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {label}
            </button>
          ))}
          <button
            className="mc-tab"
            onClick={() => setPriceSort(priceSort === 'asc' ? 'desc' : 'asc')}
            title="Sort by price"
          >
            {priceSort === 'asc' ? 'Price ↑' : 'Price ↓'}
          </button>
        </div>

        <div className="mc-bulk-row">
          <span>Quantity (consumables):</span>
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

        {tab === 'buy' && (
          <>
          {buyRows
            .filter((r) => filter === 'all' || r.filterKey === filter)
            .sort((a, b) => (priceSort === 'none' ? 0 : priceSort === 'asc' ? a.price - b.price : b.price - a.price))
            .map((r) => (
            <div className="mc-shop-row" key={r.key}>
              <span className="mc-shop-icon" style={{ color: r.color }}>{r.icon}</span>
              <div className="mc-shop-info">
                <strong style={{ color: r.color }}>{r.name}{r.qtyLabel ? ` ${r.qtyLabel}` : ''}</strong>
                <small>{r.small}</small>
              </div>
              <button className="mc-btn" disabled={!r.affordable} onClick={r.onClick}>
                {r.label}
              </button>
            </div>
            ))}
          </>
        )}

        {tab === 'sell' && (
          <>
          {sellStackRows
            .filter((r) => filter === 'all' || filter === 'consumable')
            .sort((a, b) => (priceSort === 'none' ? 0 : priceSort === 'asc' ? a.total - b.total : b.total - a.total))
            .map((r) => (
            <div className="mc-shop-row" key={r.key}>
              <span className="mc-shop-icon">{r.icon}</span>
              <div className="mc-shop-info">
                <strong>{r.name} ×{r.n}</strong>
                <small>{r.price}g each · selling {r.effQty} = {r.total}g</small>
              </div>
              <div className="mc-quest-row">
                <button className="mc-btn" onClick={() => apply((c) => sellStackable(c, r.key), 'Sold')}>Sell 1</button>
                <button className="mc-btn" onClick={() => apply((c) => sellStackable(c, r.key, r.effQty), `Sold ${r.effQty}`)}>
                  Sell {r.effQty}
                </button>
              </div>
            </div>
            ))}
          {sellGearRows
            .filter((r) => filter === 'all' || r.filterKey === filter)
            .sort((a, b) => (priceSort === 'none' ? 0 : priceSort === 'asc' ? a.price - b.price : b.price - a.price))
            .map((r) => (
            <div className="mc-shop-row" key={r.key}>
              <span className="mc-shop-icon" style={{ color: r.color }}>{r.icon}</span>
              <div className="mc-shop-info">
                <strong style={{ color: r.color }}>{r.name}</strong>
                <small>{r.slot} · {r.price}g</small>
              </div>
              <button className="mc-btn" onClick={() => apply((c) => sellEquip(c, r.key), 'Sold')}>Sell</button>
            </div>
            ))}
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
  const stones = Object.keys(hero.inventory).filter(
    (id) => (ITEMS[id]?.kind === 'rune' || ITEMS[id]?.kind === 'gem') && ITEMS[id]?.bonus,
  )

  const doRefine = (instId: string) => {
    const r = refineEquip(hero, instId)
    setMsg(r.msg)
    onUpdate({ ...hero })
  }
  const doSocket = (instId: string, gemId: string) => {
    const r = socketGem(hero, instId, gemId)
    setMsg(r.msg)
    onUpdate({ ...hero })
  }
  const doUnsocket = (instId: string, gemIndex: number) => {
    const r = unsocketGem(hero, instId, gemIndex)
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
          const socketed = socketedItems(inst)
          const cap = socketCount(def)
          const full = socketed.length >= cap
          const fitting = stones.filter((s) => gemFits(ITEMS[s], def.slot))
          return (
            <div className="mc-shop-row forge" key={inst.instId}>
              <span className="mc-shop-icon" style={{ color: RARITY_COLORS[def.rarity] }}>
                {def.icon}
              </span>
              <div className="mc-shop-info">
                <strong style={{ color: RARITY_COLORS[def.rarity] }}>
                  {def.name} {plusLabel(inst)}
                  {socketed.length > 0 && ` 🔹${socketed.map((id) => ITEMS[id]?.icon ?? '🔹').join('')}`}
                </strong>
                <small>
                  Refine +{inst.plus + 1}: {refineCost(inst)}g ({Math.round(refineChance(inst) * 100)}% —
                  fail drops a level) · {cap === 0 ? 'No gem socket (rare+ gear)' : socketed.length > 0 ? 'Socket filled — Remove to swap' : 'Socket: empty'}
                </small>
                <div className="mc-runes">
                  {socketed.map((id, gi) => (
                    <span
                      key={id + gi}
                      className="mc-rune-socketed"
                      title={`${ITEMS[id]?.desc ?? ''}${ITEMS[id]?.fits ? ` — fits: ${ITEMS[id]?.fits.join('/')}` : ''}`}
                    >
                      {ITEMS[id]?.icon} {ITEMS[id]?.name ?? id} {ITEMS[id]?.bonus ? `(${bonusText(ITEMS[id].bonus)})` : ''}{' '}
                      <button
                        className="mc-btn mc-rune-btn"
                        title="Remove the gem — it goes back to your bag"
                        onClick={() => doUnsocket(inst.instId, gi)}
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                  {!full && fitting.length > 0 &&
                    fitting.map((s) => (
                      <button
                        key={s}
                        className="mc-btn mc-rune-btn"
                        title={`${ITEMS[s].desc}${ITEMS[s].fits ? ` — fits: ${ITEMS[s].fits.join('/')}` : ''}`}
                        onClick={() => doSocket(inst.instId, s)}
                      >
                        Socket {ITEMS[s].icon} ({hero.inventory[s]})
                      </button>
                    ))}
                  {!full && fitting.length === 0 && (
                    <em className="mc-rune-socketed">No fitting gems in your bag for {def.slot}s</em>
                  )}
                </div>
              </div>
              {inst.plus >= 10 ? (
                <span className="mc-shop-msg">Max +10</span>
              ) : (
                <button
                  className="mc-btn"
                  disabled={hero.silver < refineCost(inst)}
                  onClick={() => doRefine(inst.instId)}
                >
                  Refine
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
