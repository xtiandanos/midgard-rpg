import { useState } from 'react'

import { EQUIPMENT, ITEMS, RARITY_COLORS, bonusText, socketCount, socketedItems, type ItemDef } from '../game/items'
import { GEAR_SKILLS } from '../game/skills'
import { PETS } from '../game/pets'
import type { Character } from '../game/character'

// LootPanel — everything the hero has looted, on its own HUD button, with
// filters: stackable loot by kind (materials/runes/gems/consumables) plus
// the equipment bag (weapon/armor instances with +levels and gems).
const FILTERS: { key: 'all' | 'equip' | ItemDef['kind']; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'equip', label: 'Equipment' },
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
  const [filter, setFilter] = useState<'all' | 'equip' | ItemDef['kind']>('all')
  const showStack = filter === 'all' || filter !== 'equip'
  const showEquip = filter === 'all' || filter === 'equip'
  const entries = Object.entries(hero.inventory).filter(
    ([id, n]) => n > 0 && ITEMS[id] && (filter === 'all' || ITEMS[id].kind === filter),
  )
  // belt potions live outside inventory as plain counters — surface them here
  const belt: [string, number][] = [
    ['potion', hero.potions],
    ['sp-potion', hero.spPotions],
  ]
  const beltEntries = belt.filter(
    ([id, n]) => n > 0 && ITEMS[id] && (filter === 'all' || ITEMS[id].kind === filter),
  )
  const totalValue = entries.reduce((sum, [id, n]) => sum + (ITEMS[id]?.value ?? 0) * n, 0)
  const totalItems =
    Object.values(hero.inventory).reduce((a, b) => a + b, 0) +
    hero.potions +
    hero.spPotions +
    hero.equipBag.length

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>🎒 Loot Bag</h2>
        <span className="mc-sheet-class">
          {totalItems} items · 🪙 {totalValue.toLocaleString()} in materials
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

      {hero.petId && PETS[hero.petId] && (
        <p className="mc-inv-empty" style={{ margin: '4px 0' }}>
          {PETS[hero.petId].icon} <strong style={{ color: PETS[hero.petId].color }}>{PETS[hero.petId].name}</strong> is following you and fetches loot on the ground.
        </p>
      )}

      {showEquip && (
        <div className="mc-inv">
          <h3>Equipment — open the Gear window to equip</h3>
          {hero.equipBag.length === 0 && (
            <p className="mc-inv-empty">No gear in the bag — bosses and some monsters drop equipment.</p>
          )}
          {hero.equipBag.map((inst) => {
            const def = EQUIPMENT[inst.defId]
            if (!def) return null
            const gems = socketedItems(inst)
            return (
              <span
                key={inst.instId}
                className="mc-inv-item"
                style={{ color: RARITY_COLORS[def.rarity] }}
                title={`${def.desc}${def.skill ? ` — Grants: ${GEAR_SKILLS[def.skill]?.name ?? def.skill}` : ''}`}
              >
                {def.icon} {def.name}
                {inst.plus > 0 ? ` +${inst.plus}` : ''}
                <em className="mc-loot-value">
                  {def.slot} · {bonusText(def.bonus)}
                  {gems.length > 0 && ` · ${gems.map((id) => bonusText(ITEMS[id]?.bonus ?? {})).join(' + ')}`}
                  {def.skill && ` · ⚜ ${GEAR_SKILLS[def.skill]?.name ?? def.skill}`}
                  {socketCount(def) > 0 ? ` · socket ${gems.length}/${socketCount(def)}` : ''}
                </em>
              </span>
            )
          })}
        </div>
      )}

      {showStack && (
        <div className="mc-inv">
          <h3>Materials, runes, gems & consumables</h3>
          {entries.length === 0 && beltEntries.length === 0 && (
            <p className="mc-inv-empty">Nothing {filter === 'all' ? 'yet — go hunting.' : 'in this category.'}</p>
          )}
          {beltEntries.map(([id, n]) => {
            const item = ITEMS[id]
            return (
              <span key={`belt-${id}`} className="mc-inv-item" title={`${item.desc} — on your potion belt, drunk from the hotbar`}>
                {item.icon} {item.name} ×{n}
                <em className="mc-loot-value">{item.desc}</em>
                <em className="mc-loot-value">🪙 {item.value}</em>
                <em className="mc-loot-value">belt</em>
              </span>
            )
          })}
          {entries.map(([id, n]) => {
            const item = ITEMS[id]
            // potions are drunk from the hotbar (belt-then-bag) — only
            // buff items like bread need a Use button here
            const usable = !!item.buff
            return (
              <span key={id} className="mc-inv-item" title={`${item.desc} — worth ${item.value} silver`}>
                {item.icon} {item.name} ×{n}
                {item.kind === 'consumable' && <em className="mc-loot-value">{item.desc}</em>}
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
      )}
    </div>
  )
}
