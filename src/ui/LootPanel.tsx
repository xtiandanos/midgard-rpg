import { useState } from 'react'

import { ITEMS, type ItemDef } from '../game/items'
import type { Character } from '../game/character'

// LootPanel — the hero's stackable loot bag, on its own HUD button, with
// filters by item kind (materials / runes / gems / consumables).
const FILTERS: { key: 'all' | ItemDef['kind']; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'mat', label: 'Materials' },
  { key: 'rune', label: 'Runes' },
  { key: 'gem', label: 'Gems' },
  { key: 'consumable', label: 'Consumables' },
]

export default function LootPanel({
  hero,
  onUpdate,
  onClose,
  onUse,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
  onUse: (itemId: string) => void
}) {
  const [filter, setFilter] = useState<'all' | ItemDef['kind']>('all')
  const entries = Object.entries(hero.inventory).filter(
    ([id, n]) => n > 0 && ITEMS[id] && (filter === 'all' || ITEMS[id].kind === filter),
  )
  const totalValue = entries.reduce((sum, [id, n]) => sum + (ITEMS[id]?.value ?? 0) * n, 0)
  const totalItems = Object.values(hero.inventory).reduce((a, b) => a + b, 0)

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>🎒 Loot Bag</h2>
        <span className="mc-sheet-class">
          {totalItems} items · 🪙 {totalValue.toLocaleString()} value
        </span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="mc-loot-chips">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`mc-btn mc-loot-chip${filter === f.key ? ' active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mc-inv">
        {entries.length === 0 && <p className="mc-inv-empty">Nothing {filter === 'all' ? 'yet — go hunting.' : 'in this category.'}</p>}
        {entries.map(([id, n]) => {
          const item = ITEMS[id]
          // potions are drunk from the hotbar (belt-then-bag) — only
          // buff items like bread need a Use button here
          const usable = !!item.buff
          return (
            <span key={id} className="mc-inv-item" title={`${item.desc} — worth ${item.value} silver`}>
              {item.icon} {item.name} ×{n}
              <em className="mc-loot-value">🪙 {item.value}</em>
              {usable && (
                <button
                  className="mc-use-btn"
                  title={`Use ${item.name} — ${item.desc}`}
                  onClick={() => {
                    onUse(id)
                    onUpdate({ ...hero })
                  }}
                >
                  Use
                </button>
              )}
            </span>
          )
        })}
      </div>
    </div>
  )
}
