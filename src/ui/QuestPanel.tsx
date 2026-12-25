import { STORY, CONTRACTS, dailyContractIds, todayKey, timeToRefresh, DAILY_REWARD_MULT } from '../game/quests'
import { useEffect, useState } from 'react'
import type { Character } from '../game/character'
import { ITEMS } from '../game/items'
import type { GameState } from '../game/engine'
import { MONSTER_TYPES, findMonsterHabitat } from '../game/monsters'
import { loadMap } from '../game/engine'
import { getMap } from '../game/maps'

// QuestPanel — the Quest Board: story chapters + repeatable contracts.
export default function QuestPanel({
  hero,
  onUpdate,
  onClose,
  gameRef,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
  gameRef: React.MutableRefObject<GameState | null>
}) {
  const ch = STORY[hero.quests.chapter - 1]
  const active = hero.quests.active

  // dailies: 3 rotating contracts, live countdown to the midnight refresh
  const [, setClock] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setClock((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const day = todayKey()
  const dailyDone = hero.quests.daily?.day === day ? hero.quests.daily.done : []
  const dailyIds = dailyContractIds(day)
  const countdown = timeToRefresh()

  const isDailyDone = (id: string): boolean => dailyDone.includes(id)
  const markDailyDone = (id: string) => {
    const d = hero.quests.daily?.day === day ? hero.quests.daily.done : []
    hero.quests.daily = { day, done: [...d, id] }
  }
  const acceptDaily = (id: string, kind: string, count: number) => {
    hero.quests.active = { id: `daily:${id}`, kind, count, progress: 0 }
  }
  const turnInDaily = () => {
    if (!active || !active.id.startsWith('daily:')) return
    const base = CONTRACTS.find((x) => x.id === active.id.slice(6))
    if (!base) return
    hero.silver += Math.round(base.rewardSilver * DAILY_REWARD_MULT)
    hero.potions += 1
    markDailyDone(base.id)
    if (gameRef.current) gameRef.current.sfx.push('coin')
    onUpdate({ ...hero })
  }

  const progressOf = (chapterId: string): number => hero.quests.progress[chapterId] ?? 0

  const completeStory = () => {
    if (!ch) return
    if (ch.type === 'collect') {
      if ((hero.inventory[ch.kind] ?? 0) < ch.count) return
      hero.inventory[ch.kind] -= ch.count
      if (hero.inventory[ch.kind] <= 0) delete hero.inventory[ch.kind]
    } else if (progressOf(ch.id) < ch.count) return
    hero.silver += ch.rewardSilver
    for (const itemId of ch.rewardItems ?? []) hero.inventory[itemId] = (hero.inventory[itemId] ?? 0) + 1
    if (ch.rewardPotions) hero.potions += ch.rewardPotions
    hero.quests.chapter++
    onUpdate({ ...hero })
  }

  const acceptContract = (id: string, kind: string, count: number) => {
    hero.quests.active = { id, kind, count, progress: 0 }
    onUpdate({ ...hero })
  }

  const turnInContract = () => {
    if (!active) return
    const c = CONTRACTS.find((x) => x.id === active.id)
    if (c && active.progress >= active.count) {
      hero.silver += c.rewardSilver
      hero.quests.active = null
      if (gameRef.current) gameRef.current.sfx.push('coin')
      onUpdate({ ...hero })
    }
  }

  const abandon = () => {
    hero.quests.active = null
    onUpdate({ ...hero })
  }

  // auto-locate: travel instantly to the territory where the target lives
  const locate = (kind: string) => {
    const g = gameRef.current
    const spot = findMonsterHabitat(kind)
    if (!g || !spot) return
    loadMap(g, spot.mapId, { x: spot.x, y: spot.y })
    g.toast = { text: `🧭 ${MONSTER_TYPES[kind]?.name ?? kind} — ${getMap(spot.mapId).name}`, t0: g.t }
    onClose()
  }

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>📜 Quest Board</h2>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>

      {ch ? (
        <div className="mc-quest">
          <div className="mc-quest-head">
            <strong>
              Chapter {ch.chapter}: {ch.title}
            </strong>
            <span className="mc-bestiary-kills">Story</span>
          </div>
          <p className="mc-quest-desc">{ch.desc}</p>
          <div className="mc-quest-row">
            <small>
              {ch.type === 'collect'
                ? `${ITEMS[ch.kind]?.name ?? ch.kind}: ${(hero.inventory[ch.kind] ?? 0)}/${ch.count}`
                : `${MONSTER_TYPES[ch.kind]?.name ?? ch.kind} slain: ${Math.min(progressOf(ch.id), ch.count)}/${ch.count}`}
            </small>
            <small className="mc-bestiary-kills">
              Reward: 🪙 {ch.rewardSilver}
              {ch.rewardItems?.length ? ` + ${ch.rewardItems.map((i) => ITEMS[i]?.name).join(', ')}` : ''}
              {ch.rewardPotions ? ` + ${ch.rewardPotions} potions` : ''}
            </small>
          </div>
          <div className="mc-quest-row">
            <button
              className="mc-btn mc-start"
              disabled={
                ch.type === 'collect'
                  ? (hero.inventory[ch.kind] ?? 0) < ch.count
                  : progressOf(ch.id) < ch.count
              }
              onClick={completeStory}
            >
              Complete Chapter
            </button>
            {ch.type !== 'collect' && (
              <button className="mc-btn" title={`Travel to where ${MONSTER_TYPES[ch.kind]?.name ?? ch.kind} lives`} onClick={() => locate(ch.kind)}>
                🧭 Locate
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="mc-inv-empty">Saga complete — more chapters come with new lands.</p>
      )}

      <h3 className="mc-contracts-title">
        ⭐ Daily Contracts — refresh in <span title="Local midnight">{countdown}</span>
      </h3>
      <div className="mc-shop-list">
        {dailyIds.map((id) => {
          const c = CONTRACTS.find((x) => x.id === id)!
          const doneToday = isDailyDone(id)
          const isActiveDaily = active?.id === `daily:${id}`
          return (
            <div className="mc-shop-row" key={`daily-${id}`}>
              <span className="mc-shop-icon">⭐</span>
              <div className="mc-shop-info">
                <strong>Daily: {c.title}</strong>
                <small>
                  Hunt {c.count} {MONSTER_TYPES[c.kind]?.name ?? c.kind} · reward 🪙 {Math.round(c.rewardSilver * DAILY_REWARD_MULT)} + 🧪 potion
                </small>
                {isActiveDaily && (
                  <small className="mc-trial-ok">Progress: {active!.progress}/{active!.count}</small>
                )}
              </div>
              {doneToday ? (
                <div className="mc-quest-row">
                  <span className="mc-trial-ok">✔ Done today</span>
                  <button className="mc-btn" title={`Travel to where ${MONSTER_TYPES[c.kind]?.name ?? c.kind} lives`} onClick={() => locate(c.kind)}>
                    🧭
                  </button>
                </div>
              ) : isActiveDaily ? (
                <div className="mc-quest-row">
                  <button className="mc-btn" disabled={active!.progress < active!.count} onClick={turnInDaily}>
                    Turn In
                  </button>
                  <button className="mc-btn" title={`Travel to where ${MONSTER_TYPES[c.kind]?.name ?? c.kind} lives`} onClick={() => locate(c.kind)}>
                    🧭
                  </button>
                </div>
              ) : (
                <div className="mc-quest-row">
                  <button className="mc-btn" onClick={() => acceptDaily(id, c.kind, c.count)}>
                    Accept
                  </button>
                  <button className="mc-btn" title={`Travel to where ${MONSTER_TYPES[c.kind]?.name ?? c.kind} lives`} onClick={() => locate(c.kind)}>
                    🧭
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <h3 className="mc-contracts-title">Hunting Contracts (repeatable)</h3>
      <div className="mc-shop-list">
        {CONTRACTS.map((c) => {
          // a DAILY active quest coexists with the repeatable list — only an
          // active REPEATABLE contract hides the other repeatables
          const activeIsDaily = !!active && active.id.startsWith('daily:')
          if (active && !activeIsDaily && active.id !== c.id) return null
          const isActive = !activeIsDaily && active?.id === c.id
          return (
            <div className="mc-shop-row" key={c.id}>
              <span className="mc-shop-icon">📜</span>
              <div className="mc-shop-info">
                <strong>{c.title}</strong>
                <small>
                  Hunt {c.count} {MONSTER_TYPES[c.kind]?.name ?? c.kind} · reward 🪙 {c.rewardSilver}
                </small>
                {isActive && (
                  <small className="mc-trial-ok">
                    {active!.kind === c.kind ? `Progress: ${active!.progress}/${active!.count}` : ''}
                  </small>
                )}
              </div>
              {!isActive ? (
                <div className="mc-quest-row">
                  <button
                    className="mc-btn"
                    title={activeIsDaily ? 'Accepting replaces your active daily quest' : undefined}
                    onClick={() => acceptContract(c.id, c.kind, c.count)}
                  >
                    Accept
                  </button>
                  <button className="mc-btn" title={`Travel to where ${MONSTER_TYPES[c.kind]?.name ?? c.kind} lives`} onClick={() => locate(c.kind)}>
                    🧭
                  </button>
                </div>
              ) : (
                <div className="mc-quest-row">
                  <button
                    className="mc-btn"
                    disabled={active!.progress < active!.count}
                    onClick={turnInContract}
                  >
                    Turn In
                  </button>
                  <button className="mc-btn" title={`Travel to where ${MONSTER_TYPES[c.kind]?.name ?? c.kind} lives`} onClick={() => locate(c.kind)}>
                    🧭 Locate
                  </button>
                  <button className="mc-btn mc-sell" onClick={abandon}>
                    Abandon
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
