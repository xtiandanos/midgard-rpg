import { useEffect, useRef, useState } from 'react'
import { CLASSES } from '../game/classes'
import { EQUIPMENT, ITEMS, RARITY_COLORS, bonusText, socketCount, socketedItems, type EquipSlot, type Rarity } from '../game/items'
import { GEAR_SKILLS } from '../game/skills'
import {
  derived,
  equipFromBag,
  gearStatBonuses,
  sellEquip,
  unequipSlot,
  type Character,
} from '../game/character'
import { drawPlayer } from '../game/GameCanvas'
import { worldToScreen } from '../game/iso'

// same rarity hues as the game's palette, darkened for the beige RO skin
const RO_NAME_COLORS: Record<Rarity, string> = {
  common: '#5a6474',
  fine: '#3e7a2a',
  rare: '#2a6ab8',
  epic: '#a44ad0',
  legendary: '#b8860b',
  mythic: '#0e9e86',
}

// type icon per equipment slot, shown before the item name
const TYPE_ICONS: Record<EquipSlot, string> = {
  weapon: '⚔️',
  armor: '🧥',
  headgear: '🧢',
  accessory: '💍',
  boots: '🥾',
}

const SLOTS: { slot: EquipSlot; label: string; icon: string }[] = [
  { slot: 'weapon', label: 'Weapon', icon: '⚔️' },
  { slot: 'armor', label: 'Armor', icon: '🧥' },
  { slot: 'headgear', label: 'Headgear', icon: '🧢' },
  { slot: 'accessory', label: 'Accessory', icon: '💍' },
  { slot: 'boots', label: 'Boots', icon: '🥾' },
]

// classic-RO style equip window: slot boxes flanking the character,
// status table with blue "+gear" values underneath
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

  // item list filter: jump straight to the slot you want to equip
  const [bagFilter, setBagFilter] = useState<'all' | EquipSlot>('all')
  const bagCounts: Record<string, number> = {}
  for (const inst of hero.equipBag) {
    const s = EQUIPMENT[inst.defId]?.slot
    if (s) bagCounts[s] = (bagCounts[s] ?? 0) + 1
  }

  // paper-doll: the real hero renderer, so equipped gear shows on the body
  const avatarRef = useRef<HTMLCanvasElement>(null)
  const cls = CLASSES.find((c) => c.id === hero.classId)
  const clsColor = cls?.color ?? '#4e6ec4'
  useEffect(() => {
    const cv = avatarRef.current
    if (!cv) return
    const dpr = 2
    const scale = 2 // big paper-doll
    const w = 160
    const h = 190
    cv.width = w * dpr
    cv.height = h * dpr
    const ctx = cv.getContext('2d')!
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const fake = {
      t: 0.4,
      player: { x: 0, y: 0, tx: 0, ty: 0, moving: false, facing: 1 as 1 | -1 },
      char: hero,
      attackCd: 0,
    } as unknown as Parameters<typeof drawPlayer>[1]
    // hero feet land at world-screen (0,0); shift the camera to center them
    drawPlayer(ctx, fake, clsColor, -(w / 2) / scale, -(h - 22) / scale)
  }, [hero, clsColor])
  const gear = gearStatBonuses(hero)
  const d = derived(hero)
  const slot = (s: EquipSlot) => ({ s, inst: hero.equipment[s] })

  const leftSlots = [slot('headgear'), slot('accessory')]
  const rightSlots = [slot('armor'), slot('weapon'), slot('boots')]

  const statRows: [string, number, number][] = (
    [
      ['Str', 'str'],
      ['Agi', 'agi'],
      ['Vit', 'vit'],
      ['Int', 'int'],
      ['Dex', 'dex'],
      ['Luk', 'luk'],
    ] as const
  ).map(([label, k]) => [label, hero.stats[k], gear[k]])

  const combatRows: [string, string][] = [
    ['Atk', String(d.atk)],
    ['Matk', String(d.matk)],
    ['Def', String(d.def)],
    ['Flee', String(d.flee)],
    ['Hit', String(d.hit)],
    ['Critical', `${Math.round(d.crit * 100)}%`],
    ['Aspd', String(Math.round(d.aspd * 100))],
    ['HP Regen', `${Math.round(d.regenHp * 10) / 10}/s`],
    ['SP Regen', `${Math.round(d.regenSp * 10) / 10}/s`],
    ['Status Point', String(hero.statPoints)],
  ]

  return (
    <div className="mc-sheet ro-skin">
      <div className="ro-titlebar">
        <strong>Equip</strong>
        <span className="ro-tab active">General</span>
        <span className="ro-tab" title="Not yet">Costume</span>
        <button className="mc-btn ro-close" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="ro-grid">
        <div className="ro-col">
          {leftSlots.map(({ s, inst }) => (
            <SlotBox key={s} label={SLOTS.find((x) => x.slot === s)!.label} inst={inst} onRemove={() => apply((c) => unequipSlot(c, s))} />
          ))}
        </div>
        <div className="ro-hero">
          <canvas ref={avatarRef} className="ro-hero-avatar" />
          <div className="ro-hero-name">{hero.name}</div>
          <div className="ro-hero-sub">
            {cls?.name} · Lv {hero.baseLv}
          </div>
          <div className="ro-hero-sub">Job Lv {hero.jobLv}</div>
        </div>
        <div className="ro-col">
          {rightSlots.map(({ s, inst }) => (
            <SlotBox key={s} label={SLOTS.find((x) => x.slot === s)!.label} inst={inst} onRemove={() => apply((c) => unequipSlot(c, s))} />
          ))}
        </div>
      </div>

      <div className="ro-status">
        <div className="ro-status-col">
          {statRows.map(([label, base, bonus]) => (
            <div className="ro-status-row" key={label}>
              <span className="ro-status-label">{label}</span>
              <span className="ro-status-value">
                {base}
                {bonus > 0 && <em> +{bonus}</em>}
              </span>
            </div>
          ))}
        </div>
        <div className="ro-status-col">
          {combatRows.map(([label, value]) => (
            <div className="ro-status-row" key={label}>
              <span className="ro-status-label">{label}</span>
              <span className="ro-status-value">{value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="ro-bag-title">Item List — click Equip to wear</div>
      <div className="ro-bag-filters">
        {([['all', 'All'], ['weapon', '⚔️ Weapon'], ['armor', '🧥 Armor'], ['headgear', '🧢 Head'], ['boots', '🥾 Boots'], ['accessory', '💍 Acc']] as const).map(([f, label]) => (
          <button
            key={f}
            className={`mc-loot-chip mc-btn${bagFilter === f ? ' active' : ''}`}
            onClick={() => setBagFilter(f)}
          >
            {label} {f === 'all' ? `(${hero.equipBag.length})` : bagCounts[f] ? `(${bagCounts[f]})` : ''}
          </button>
        ))}
      </div>
      <div className="ro-bag">
        {hero.equipBag.filter((inst) => {
          const def = EQUIPMENT[inst.defId]
          return def && (bagFilter === 'all' || def.slot === bagFilter)
        }).map((inst) => {
          const def = EQUIPMENT[inst.defId]
          if (!def) return null
          const wrongClass = def.classId && def.classId !== hero.classId
          const gems = socketedItems(inst)
          return (
            <div className="ro-slot bag" key={inst.instId}>
              <div className="ro-slot-name" style={{ color: RO_NAME_COLORS[def.rarity] }}>
                <span className="ro-slot-type" title={def.slot}>
                  {TYPE_ICONS[def.slot]}
                </span>
                {def.name}
                {inst.plus > 0 ? ` +${inst.plus}` : ''}
                <span className={`ro-slot-rarity ro-rar-${def.rarity}`}>{def.rarity}</span>
                {gems.length > 0 && (
                  <span
                    className="ro-slot-gems"
                    title={gems.map((id) => `${ITEMS[id]?.name ?? id} — ${bonusText(ITEMS[id]?.bonus ?? {})}`).join('\n')}
                  >
                    {' '}
                    {gems.map((id) => ITEMS[id]?.icon ?? '🔹').join('')}
                  </span>
                )}
                <small className="ro-slot-sub">
                  {def.slot} · {bonusText(def.bonus)}
                  {gems.length > 0 &&
                    ` · ${gems.map((id) => bonusText(ITEMS[id]?.bonus ?? {})).join(' + ')}`}
                  {def.skill && ` · ⚜ Grants: ${GEAR_SKILLS[def.skill]?.name ?? def.skill}`}
                  {socketCount(def) > 0 ? ` · socket ${gems.length}/${socketCount(def)}` : ''}
                  {wrongClass ? ' · wrong class!' : ''}
                </small>
              </div>
              <div className="ro-slot-actions">
                <button className="ro-btn" disabled={!!wrongClass} onClick={() => apply((c) => equipFromBag(c, inst.instId))}>
                  Equip
                </button>
                <button className="ro-btn" title="Sell to Sigrid at half value" onClick={() => apply((c) => sellEquip(c, inst.instId))}>
                  Sell
                </button>
              </div>
            </div>
          )
        })}
        {hero.equipBag.length > 0 &&
          hero.equipBag.filter((inst) => {
            const def = EQUIPMENT[inst.defId]
            return def && (bagFilter === 'all' || def.slot === bagFilter)
          }).length === 0 && (
            <p className="ro-bag-empty">No {bagFilter === 'all' ? '' : bagFilter + ' '}items in the bag.</p>
          )}
      </div>

      <p className="ro-tip">
        Tip: refine gear at Brom's forge (+1..+10) — each level boosts the item's bonuses by 12%. Gems are
        socketed at the forge too.
      </p>
    </div>
  )
}

function SlotBox({
  label,
  inst,
  onRemove,
}: {
  label: string
  inst?: { instId: string; defId: string; plus: number; gems?: string[]; rune?: string }
  onRemove: () => void
}) {
  const def = inst && EQUIPMENT[inst.defId]
  if (!inst || !def) {
    return (
      <div className="ro-slot empty">
        <div className="ro-slot-name dim">{label}</div>
        <div className="ro-slot-icon dim">·</div>
      </div>
    )
  }
  const gems = socketedItems(inst)
  return (
    <div className="ro-slot filled">
      <div className="ro-slot-name" style={{ color: RO_NAME_COLORS[def.rarity] }}>
        <span className="ro-slot-type" title={def.slot}>
          {TYPE_ICONS[def.slot]}
        </span>
        {def.name}
        {inst.plus > 0 ? ` +${inst.plus}` : ''}
        {gems.length > 0 && (
          <span
            className="ro-slot-gems"
            title={gems.map((id) => `${ITEMS[id]?.name ?? id} — ${bonusText(ITEMS[id]?.bonus ?? {})}`).join('\n')}
          >
            {' '}
            {gems.map((id) => ITEMS[id]?.icon ?? '🔹').join('')}
          </span>
        )}
        <span className={`ro-slot-rarity ro-rar-${def.rarity}`}>{def.rarity}</span>
      </div>
      {def.skill && (
        <small className="ro-slot-sub" title={GEAR_SKILLS[def.skill]?.desc}>
          ⚜ Grants: {GEAR_SKILLS[def.skill]?.name ?? def.skill}
        </small>
      )}
      <div className="ro-slot-icon" style={{ color: RARITY_COLORS[def.rarity] }}>
        {def.icon}
      </div>
      <button className="ro-slot-x" title="Move to bag" onClick={onRemove}>
        ✕
      </button>
    </div>
  )
}

