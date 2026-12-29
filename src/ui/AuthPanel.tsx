import { useState } from 'react'
import { supabase, supabaseEnabled } from '../lib/supabase'

// AuthPanel — Supabase email/password registration + login (Phase S1).
// Guest mode is unaffected: this panel is entirely optional.
export default function AuthPanel({
  onClose,
  onSignedIn,
}: {
  onClose: () => void
  onSignedIn?: (email: string) => void
}) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!supabase) {
      setMsg('Supabase is not configured in this build.')
      return
    }
    if (!email.includes('@') || password.length < 6) {
      setMsg('Enter a valid email and a password of at least 6 characters.')
      return
    }
    setBusy(true)
    setMsg('')
    try {
      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName || email.split('@')[0] } },
        })
        if (error) setMsg(error.message)
        else {
          setOk(true)
          setMsg('Registered — welcome to Midgard!')
          onSignedIn?.(email)
          setTimeout(onClose, 900)
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) setMsg(error.message)
        else {
          setOk(true)
          setMsg('Signed in.')
          onSignedIn?.(email)
          setTimeout(onClose, 700)
        }
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>👤 Account</h2>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>

      {!supabaseEnabled && (
        <p className="mc-inv-empty">Accounts are not configured in this build — playing as guest.</p>
      )}

      <div className="mc-tabs">
        <button className={`mc-tab${mode === 'signin' ? ' active' : ''}`} onClick={() => setMode('signin')}>
          Sign In
        </button>
        <button className={`mc-tab${mode === 'register' ? ' active' : ''}`} onClick={() => setMode('register')}>
          Register
        </button>
      </div>

      <div className="mc-auth-form">
        <label className="mc-slider">
          <span>📧 Email</span>
          <input
            type="email"
            value={email}
            placeholder="you@midgard.gg"
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        <label className="mc-slider">
          <span>🔑 Password</span>
          <input
            type="password"
            value={password}
            placeholder="At least 6 characters"
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          />
        </label>
        {mode === 'register' && (
          <label className="mc-slider">
            <span>🏷️ Hero name (optional)</span>
            <input
              type="text"
              value={displayName}
              placeholder="Shown on leaderboards later"
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={16}
            />
          </label>
        )}
        <button className="mc-btn mc-start" disabled={busy || !supabaseEnabled} onClick={submit}>
          {busy ? '…' : mode === 'register' ? 'Create Account' : 'Sign In'}
        </button>
        {msg && <p className={ok ? 'mc-trial-ok' : 'mc-inv-empty'}>{msg}</p>}
        {!msg && (
          <p className="mc-inv-empty">Playing without an account (guest mode) is fully supported —
          your saves stay on this device until you link an account.</p>
        )}
      </div>
    </div>
  )
}
