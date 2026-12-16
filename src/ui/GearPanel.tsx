import { EQUIPMENT, ITEMS, RARITY_COLORS, socketCount, socketedItems, type EquipSlot } from '../game/items'
import {
  equipFromBag,
  unequipSlot,
  sellEquip,
  refineCost,
  refineChance,
  type Character,
} from '../game/character'

const SLOTS: { slot: EquipSlot; label: string; icon: string }[] = [
  { slot: 'weapon', label: 'Weapon', icon: '⚔️' },
  { slot: 'armor', label: 'Armor', icon: '🧥' },
  { slot: 'headgear', label: 'Headgear', icon: '🧢' },
  { slot: 'accessory', label: 'Accessory', icon: '💍' },
  { slot: 'boots', label: 'Boots', icon: '🥾' },
]

function bonusText(b: import('../game/items').EquipBonus): string {
  const labels: Record<string, string> = {
    str: 'STR', agi: 'AGI', vit: 'VIT', int: 'INT', dex: 'DEX', luk: 'LUK',
    atk: 'ATK', matk: 'MATK', def: 'DEF', hp: 'HP', sp: 'SP',
    aspdPct: 'ASPD%', regenHp: 'HP/s', regenSp: 'SP/s',
  }
  return (
    Object.entries(b)
      .filter(([, v]) => v)
      .map(([k, v]) => `+${v} ${labels[k] ?? k}`)
      .join(', ') || 'no bonuses'
  )
}

function instLabel(inst: { defId: string; plus: number; rune?: string }): string {
  const def = EQUIPMENT[inst.defId]
  return `${def?.name ?? inst.defId}${inst.plus > 0 ? ` +${inst.plus}` : ''}${inst.rune ? ' 🔹 socketed' : ''}`
}

// GearPanel — view and edit everything the hero is wearing.
export default function GearPanel({
  hero,
  onUpdate,
  onClose,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
}) {
  const apply = (fn: (c: Character) => boolean) => {
    if (fn(hero)) onUpdate({ ...hero })
  }

  const unequipped = SLOTS.map((s) => ({ ...s, inst: hero.equipment[s.slot] }))

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>🛡️ Gear</h2>
        <span className="mc-sheet-class">Equipment</span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>

      <h3 className="mc-contracts-title">Equipped</h3>
      <div className="mc-shop-list">
        {unequipped.map(({ slot, label, icon, inst }) => (
          <div className="mc-shop-row" key={slot}>
            {inst && EQUIPMENT[inst.defId] ? (
              (() => {
                const def = EQUIPMENT[inst.defId]
                return (
                  <>
                    <span className="mc-shop-icon" style={{ color: RARITY_COLORS[def.rarity] }}>
                      {def.icon}
                    </span>
                    <div className="mc-shop-info">
                      <strong style={{ color: RARITY_COLORS[def.rarity] }}>
                        {def.name}
                        {inst.plus > 0 ? ` +${inst.plus}` : ''}
                      </strong>
                      <small>{bonusText(def.bonus)}</small>
                      <small className="mc-job-skill">
                        {socketedItems(inst).length > 0
                          ? `🔹 ${socketedItems(inst).map((id) => ITEMS[id]?.name ?? id).join(', ')}`
                          : socketCount(def) > 0
                            ? `Sockets: ${socketCount(def)} (set at Brom's forge)`
                            : ''}
                      </small>
                    </div>
                    <button
                      className="mc-btn"
                      onClick={() => apply((c) => unequipSlot(c, slot))}
                      title="Move to bag"
                    >
                      Remove
                    </button>
                  </>
                )
              })()
            ) : (
              <div className="mc-shop-info">
                <strong style={{ color: 'var(--mc-dim)' }}>Empty {label}</strong>
                <small>Buy gear from Sigrid, then equip it from the bag below.</small>
              </div>
            )}
          </div>
        ))}
      </div>

      <h3 className="mc-contracts-title">Bag — click Equip to wear</h3>
      <div className="mc-shop-list">
        {hero.equipBag.length === 0 && (
          <p className="mc-inv-empty">Bag is empty. Sigrid sells starter gear.</p>
        )}
        {hero.equipBag.map((inst) => {
          const def = EQUIPMENT[inst.defId]
          if (!def) return null
          const wrongClass = def.classId && def.classId !== hero.classId
          return (
            <div className="mc-shop-row" key={inst.instId}>
              <span className="mc-shop-icon" style={{ color: RARITY_COLORS[def.rarity] }}>
                {def.icon}
              </span>
              <div className="mc-shop-info">
                <strong style={{ color: RARITY_COLORS[def.rarity] }}>
                  {def.name}
                  {inst.plus > 0 ? ` +${inst.plus}` : ''}
                </strong>
                <small>
                  {def.slot} · {bonusText(def.bonus)}
                  {wrongClass ? ' · wrong class!' : ''}
                </small>
              </div>
              <div className="mc-quest-row">
                <button
                  className="mc-btn"
                  disabled={!!wrongClass}
                  onClick={() => apply((c) => equipFromBag(c, inst.instId))}
                >
                  Equip
                </button>
                <button
                  className="mc-btn mc-sell"
                  title="Sell to Sigrid at half value"
                  onClick={() => apply((c) => sellEquip(c, inst.instId))}
                >
                  Sell
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <p className="mc-inv-empty">
        Tip: refine gear at Brom's forge (+1..+10) — each level boosts the item's bonuses by 12%.
      </p>
    </div>
  )
}

