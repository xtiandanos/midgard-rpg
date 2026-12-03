import { useState } from 'react'
import { CLASSES } from '../game/classes'

// CharacterSelect — name + class pick (Phase 3 adds appearance tints and
// persistent characters; this drives the HUD for now).
export default function CharacterSelect({ onEnter }: { onEnter: (name: string, classId: string) => void }) {
  const [classId, setClassId] = useState<string>(CLASSES[0].id)
  const [name, setName] = useState('')

  return (
    <div className="mc-select">
      <h2>Choose your path</h2>
      <input
        className="mc-name"
        placeholder="Name your hero…"
        maxLength={16}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="mc-class-grid">
        {CLASSES.map((c) => (
          <button
            key={c.id}
            className={`mc-class${classId === c.id ? ' active' : ''}`}
            style={{ ['--class-color' as string]: c.color }}
            onClick={() => setClassId(c.id)}
          >
            <span className="mc-class-glyph">{c.glyph}</span>
            <strong>{c.name}</strong>
            <em>{c.role}</em>
            <small>{c.desc}</small>
          </button>
        ))}
      </div>
      <button
        className="mc-btn mc-start"
        disabled={!name.trim()}
        onClick={() => onEnter(name.trim(), classId)}
      >
        Enter World
      </button>
      {!name.trim() && <p className="mc-hint">Type a hero name above to begin ⬆</p>}
    </div>
  )
}
