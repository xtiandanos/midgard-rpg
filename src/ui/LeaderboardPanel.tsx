import { useEffect, useState } from 'react'
import { supabase, supabaseEnabled } from '../lib/supabase'

type Board = 'levels' | 'bosses' | 'bestiary'

interface Entry {
  name: string
  display_name: string | null
  class_id?: string
  base_lv?: number
  job_lv?: number
  boss_kills?: number
  discovered?: number
}

// LeaderboardPanel — async shared world: top hunters across all accounts
// (Phase S4). Reads public SQL views over cloud saves.
export default function LeaderboardPanel({
  heroName,
  onClose,
}: {
  heroName: string
  onClose: () => void
}) {
  const [board, setBoard] = useState<Board>('levels')
  const [rows, setRows] = useState<Entry[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [errMsg, setErrMsg] = useState('')

  useEffect(() => {
    if (!supabaseEnabled) return
    setState('loading')
    const view = board === 'levels' ? 'leaderboard_levels' : board === 'bosses' ? 'leaderboard_bosses' : 'leaderboard_bestiary'
    void supabase!
      .from(view)
      .select('*')
      .then(({ data, error }) => {
        if (error) {
          setState('error')
          setErrMsg(error.message)
        } else {
          setRows((data ?? []) as Entry[])
          setState('ok')
        }
      })
  }, [board])

  const value = (e: Entry): string => {
    if (board === 'levels') return `Lv ${e.base_lv} · Job ${e.job_lv}`
    if (board === 'bosses') return `${e.boss_kills ?? 0} world bosses slain`
    return `${e.discovered ?? 0} species discovered`
  }

  const medal = (i: number): string => (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`)

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>🏆 Leaderboards</h2>
        <span className="mc-sheet-class">Async shared world</span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>

      {!supabaseEnabled && <p className="mc-inv-empty">Leaderboards need Supabase configuration in this build.</p>}

      <div className="mc-tabs">
        <button className={`mc-tab${board === 'levels' ? ' active' : ''}`} onClick={() => setBoard('levels')}>
          ⬆️ Levels
        </button>
        <button className={`mc-tab${board === 'bosses' ? ' active' : ''}`} onClick={() => setBoard('bosses')}>
          ☠️ Boss Hunts
        </button>
        <button className={`mc-tab${board === 'bestiary' ? ' active' : ''}`} onClick={() => setBoard('bestiary')}>
          📖 Bestiary
        </button>
      </div>

      <div className="mc-shop-list">
        {state === 'loading' && <p className="mc-inv-empty">Consulting the Norns…</p>}
        {state === 'error' && <p className="mc-inv-empty">Leaderboards unavailable — {errMsg}</p>}
        {state === 'ok' && rows.length === 0 && <p className="mc-inv-empty">No heroes on the board yet — be the first!</p>}
        {rows.map((e, i) => (
          <div className="mc-shop-row" key={i}>
            <span className="mc-shop-icon">{medal(i)}</span>
            <div className="mc-shop-info">
              <strong style={{ color: e.name === heroName ? '#8fdc6a' : undefined }}>
                {e.name}
                {e.display_name && e.display_name !== e.name ? ` (${e.display_name})` : ''}
              </strong>
              <small>{value(e)}</small>
            </div>
            {e.class_id && <span className="mc-bestiary-pers">{e.class_id}</span>}
          </div>
        ))}
      </div>
      <p className="mc-inv-empty">Cloud saves sync once per account — progress appears here after your next save.</p>
    </div>
  )
}
