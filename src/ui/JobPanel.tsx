import { useState } from 'react'
import { changeJob, checkJobChange, TIER1_JOB_LV, TIER2_JOB_LV, type Character } from '../game/character'
import { tier1Options, tier2Options, tier3Options, type JobDef } from '../game/jobs'
import { JOB_SKILLS } from '../game/skills'
import { MONSTER_TYPES } from '../game/monsters'
import { findMonsterHabitat } from '../game/monsters'
import { loadMap } from '../game/engine'
import { getMap } from '../game/maps'
import type { GameState } from '../game/engine'
import type { MutableRefObject } from 'react'

// JobPanel — the Runeseer's stone: Tier-1 / Tier-2 job changes with trials.
export default function JobPanel({
  hero,
  onUpdate,
  onClose,
  gameRef,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onClose: () => void
  gameRef: MutableRefObject<GameState | null>
}) {
  const locate = (kind: string) => {
    const g = gameRef.current
    const spot = findMonsterHabitat(kind)
    if (!g || !spot) return
    loadMap(g, spot.mapId, { x: spot.x, y: spot.y })
    g.toast = { text: `🧭 ${kind} — ${getMap(spot.mapId).name}`, t0: g.t }
    onClose()
  }
  const [msg, setMsg] = useState('')
  const options: JobDef[] =
    hero.jobTier === 0
      ? tier1Options(hero.classId)
      : hero.jobTier === 1
        ? tier2Options(hero.jobId)
        : hero.jobTier === 2
          ? tier3Options(hero.jobId)
          : []

  const rows = options.map((job) => {
    const check = checkJobChange(hero, job.id)
    return { job, check }
  })

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>ᚱ Job Stone</h2>
        <span className="mc-sheet-class">
          Job Lv {hero.jobLv} · Tier {hero.jobTier}
        </span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>

      {hero.jobTier >= 3 && (
        <p className="mc-inv-empty">You have reached your final form. Saga complete… for now.</p>
      )}
      {hero.jobTier === 2 && (
        <p className="mc-inv-empty">Ascension requires Base Lv 75 and an apex trial.</p>
      )}

      <div className="mc-shop-list">
        {rows.map(({ job, check }) => {
          const skill = (JOB_SKILLS[job.id] ?? [])[0]
          const bonusParts = Object.entries(job.statBonus).map(([k, v]) => `+${v} ${k.toUpperCase()}`)
          const multParts: string[] = []
          if (job.atkPct) multParts.push(`+${Math.round(job.atkPct * 100)}% ATK`)
          if (job.matkPct) multParts.push(`+${Math.round(job.matkPct * 100)}% MATK`)
          if (job.hpPct) multParts.push(`+${Math.round(job.hpPct * 100)}% HP`)
          if (job.defPct) multParts.push(`+${Math.round(job.defPct * 100)}% DEF`)
          return (
            <div className="mc-shop-row" key={job.id}>
              <span className="mc-shop-icon">{job.tier === 1 ? '⭐' : job.tier === 2 ? '👑' : '🌌'}</span>
              <div className="mc-shop-info">
                <strong>{job.name}</strong>
                <small>{job.desc}</small>
                <small>
                  {bonusParts.join(', ')}
                  {multParts.length ? ' · ' + multParts.join(', ') : ''}
                </small>
                {skill && (
                  <small className="mc-job-skill">
                    Skill: {skill.glyph} {skill.name} — {skill.desc}
                  </small>
                )}
                <small className={check.ok ? 'mc-trial-ok' : 'mc-trial-no'}>
                  Trial: slay {job.trial.count} {MONSTER_TYPES[job.trial.kind]?.name ?? job.trial.kind} —{' '}
                  {Math.min(check.trialKills, check.trialCount)}/{check.trialCount}
                  {!check.ok && check.msg.startsWith('Requires') && ` · ${check.msg}`}
                </small>
                <button
                  className="mc-btn"
                  title={`Travel to where ${MONSTER_TYPES[job.trial.kind]?.name ?? job.trial.kind} lives`}
                  onClick={() => locate(job.trial.kind)}
                >
                  🧭 Locate
                </button>
              </div>
              <button
                className="mc-btn"
                disabled={!check.ok}
                onClick={() => {
                  const r = changeJob(hero, job.id)
                  setMsg(r.msg)
                  if (r.ok) onUpdate({ ...hero })
                }}
              >
                Ascend
              </button>
            </div>
          )
        })}
      </div>
      {msg && <p className="mc-shop-msg">{msg}</p>}
      {hero.jobTier < 2 && (
        <p className="mc-inv-empty">
          Trials count monsters slain (tracked in your bestiary). Changes are permanent — choose your saga.
        </p>
      )}
    </div>
  )
}
