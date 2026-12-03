// items.ts — item registry + monster drop tables. Full equipment/shops
// arrive in Phase 6; these materials are collectible loot now.

export interface ItemDef {
  id: string
  name: string
  icon: string
  kind: 'mat' | 'rune'
  value: number // silver sell value
  desc: string
}

export const ITEMS: Record<string, ItemDef> = {
  'moss-clump': { id: 'moss-clump', name: 'Moss Clump', icon: '🌿', kind: 'mat', value: 4, desc: 'Wet, soft, mildly comforting.' },
  'moth-dust': { id: 'moth-dust', name: 'Moth Dust', icon: '✨', kind: 'mat', value: 6, desc: 'Glitters faintly. Do not snort.' },
  'wolf-fang': { id: 'wolf-fang', name: 'Wolf Fang', icon: '🦷', kind: 'mat', value: 8, desc: 'Proof you won an argument with a wolf.' },
  'gloom-spore': { id: 'gloom-spore', name: 'Gloom Spore', icon: '🍄', kind: 'mat', value: 7, desc: 'Sighs when opened.' },
  'wisp-core': { id: 'wisp-core', name: 'Wisp Core', icon: '❄️', kind: 'mat', value: 12, desc: 'Cold to the touch, always.' },
  'grave-petal': { id: 'grave-petal', name: 'Grave Petal', icon: '🥀', kind: 'mat', value: 11, desc: 'Smells of old promises.' },
  'draugr-relic': { id: 'draugr-relic', name: 'Draugr Relic', icon: '⚱️', kind: 'mat', value: 15, desc: 'A trinket from a life long ended.' },
  'troll-hide': { id: 'troll-hide', name: 'Troll Hide', icon: '🧗', kind: 'mat', value: 18, desc: 'Thick. Damp. Surprisingly supple.' },
  'rune-frag': { id: 'rune-frag', name: 'Rune Fragment', icon: 'ᚱ', kind: 'rune', value: 40, desc: 'A shard of the old script. Enchanters covet these.' },
  'elder-fang': { id: 'elder-fang', name: "Elder's Fang", icon: '🐾', kind: 'rune', value: 90, desc: 'Dropped by the pack father himself.' },
  'mossheart-seed': { id: 'mossheart-seed', name: 'Mossheart Seed', icon: '🌱', kind: 'rune', value: 120, desc: 'Plant it? Bury it? The sagas disagree.' },
}

// per-species drop tables: [itemId, chance] — rolled independently
export const DROP_TABLES: Record<string, [string, number][]> = {
  mossling: [['moss-clump', 0.55], ['rune-frag', 0.02]],
  gloomcap: [['gloom-spore', 0.55], ['rune-frag', 0.02]],
  glimmermoth: [['moth-dust', 0.55], ['rune-frag', 0.02]],
  ravenscar: [['moth-dust', 0.35], ['rune-frag', 0.03]],
  fenrir: [['wolf-fang', 0.55], ['rune-frag', 0.03]],
  icewisp: [['wisp-core', 0.55], ['rune-frag', 0.03]],
  gravebloom: [['grave-petal', 0.55], ['rune-frag', 0.03]],
  draugr: [['draugr-relic', 0.45], ['rune-frag', 0.04]],
  rimefang: [['wolf-fang', 0.45], ['wisp-core', 0.3], ['rune-frag', 0.04]],
  acolyte: [['draugr-relic', 0.5], ['rune-frag', 0.05]],
  bogtroll: [['troll-hide', 0.6], ['rune-frag', 0.04]],
  'fenrir-elder': [['elder-fang', 1], ['wolf-fang', 1], ['rune-frag', 0.5]],
  mossheart: [['mossheart-seed', 1], ['troll-hide', 1], ['rune-frag', 0.5]],
}

export function rollDrops(kind: string): string[] {
  const table = DROP_TABLES[kind] ?? []
  const out: string[] = []
  for (const [id, chance] of table) {
    if (Math.random() < chance) out.push(id)
  }
  return out
}
