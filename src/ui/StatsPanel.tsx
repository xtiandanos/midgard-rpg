import { derived, allocateStat, deallocateStat, gearStatBonuses, expToNext, jobExpToNext, totalStatPointsEarned, STAT_LABELS, type Character, type StatKey } from '../game/character'
import { ITEMS } from '../game/items'
import { CLASSES } from '../game/classes'

// StatsPanel — the character sheet: dual EXP bars, stat allocation with
// remaining points, derived combat stats, and the death/respawn control.
export default function StatsPanel({
  hero,
  onUpdate,
  onClose,
  onUse,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
  onUse?: (itemId: string) => void
}) {
  const d = derived(hero)
  const gear = gearStatBonuses(hero)
  const cls = CLASSES.find((c) => c.id === hero.classId) ?? CLASSES[0]
  // mutate-and-report: the panel edits the character object in place, then
  // hands it up so App can re-render + autosave
  const apply = (fn: (c: Character) => boolean | void) => {
    if (fn(hero) !== false) onUpdate({ ...hero })
  }

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>
          {cls.glyph} {hero.name}
        </h2>
        <span className="mc-sheet-class" style={{ color: cls.color }}>
          {cls.name}
        </span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="mc-levels">
        <div className="mc-level-row">
          <span>Base Lv {hero.baseLv}</span>
          <div className="mc-expbar">
            <div className="mc-expbar-fill" style={{ width: `${Math.min(100, (hero.exp / expToNext(hero.baseLv)) * 100)}%` }} />
          </div>
          <em>
            {hero.exp}/{expToNext(hero.baseLv)}
          </em>
        </div>
        <div className="mc-level-row job">
          <span>Job Lv {hero.jobLv}</span>
          <div className="mc-expbar job">
            <div className="mc-expbar-fill" style={{ width: `${Math.min(100, (hero.jobExp / jobExpToNext(hero.jobLv)) * 100)}%` }} />
          </div>
          <em>
            {hero.jobExp}/{jobExpToNext(hero.jobLv)}
          </em>
        </div>
      </div>

      <div className="mc-sheet-cols">
        <div className="mc-stat-list">
          <div className="mc-stat-points">
            Stat points: <strong>{hero.statPoints}</strong>
            <em className="mc-earned">
              {' '}(earned {totalStatPointsEarned(hero.baseLv)} at Lv {hero.baseLv})
            </em>
          </div>
          {(Object.keys(STAT_LABELS) as StatKey[]).map((k) => {
            const gearBonus = gear[k]
            return (
              <div className="mc-stat-row" key={k}>
                <span className="mc-stat-key" title={STAT_LABELS[k].effect}>
                  {STAT_LABELS[k].label}
                </span>
                <button
                  className="mc-stat-plus"
                  disabled={hero.stats[k] <= 1}
                  onClick={() => apply((c) => deallocateStat(c, k))}
                  title={`Decrease ${STAT_LABELS[k].label} (refunds 1 point, min 1)`}
                >
                  −
                </button>
                <strong>
                  {hero.stats[k]}
                  {gearBonus > 0 && <span className="mc-gear-bonus">+{gearBonus}</span>}
                </strong>
                <button
                  className="mc-stat-plus"
                  disabled={hero.statPoints <= 0 || hero.stats[k] >= 99}
                  onClick={() => apply((c) => allocateStat(c, k))}
                  title={STAT_LABELS[k].effect}
                >
                  +
                </button>
              </div>
            )
          })}
        </div>

        <div className="mc-derived">
          <h3>Combat</h3>
          <div>
            <span>ATK</span> {d.atk}
          </div>
          <div>
            <span>MATK</span> {d.matk}
          </div>
          <div>
            <span>DEF</span> {d.def}
          </div>
          <div>
            <span>ASPD</span> {d.aspd.toFixed(2)}/s
          </div>
          <div>
            <span>CRIT</span> {d.crit}%
          </div>
          <div>
            <span>FLEE</span> {d.flee}
          </div>
          <div>
            <span>HIT</span> {d.hit}
          </div>
          <div>
            <span>Silver</span> 🪙 {hero.silver}
          </div>
        </div>
      </div>

      <div className="mc-inv">
        <h3>Loot bag</h3>
        {Object.keys(hero.inventory).length === 0 && <p className="mc-inv-empty">Nothing yet — go hunting.</p>}
        {Object.entries(hero.inventory).map(([id, n]) => {
          const item = ITEMS[id]
          if (!item) return null
          // potions are drunk from the hotbar (belt-then-bag) — only
          // buff items like bread need a Use button here
          const usable = !!item.buff
          return (
            <span key={id} className="mc-inv-item">
              {item.icon} {item.name} ×{n}
              {usable && (
                <button
                  className="mc-use-btn"
                  title={`Use ${item.name} — ${item.desc}`}
                  onClick={() => onUse?.(id)}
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
