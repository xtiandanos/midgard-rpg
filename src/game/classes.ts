// classes.ts — the six starter classes (see docs/FEATURES.md §1).

export interface ClassDef {
  id: string
  name: string
  glyph: string
  role: string
  color: string
  desc: string
}

export const CLASSES: ClassDef[] = [
  {
    id: 'vanguard',
    name: 'Vanguard',
    glyph: '⚔️',
    role: 'Melee tank/DPS',
    color: '#ff8b6b',
    desc: 'Sword and board. Cleave, Provoke, Bash.',
  },
  {
    id: 'warden',
    name: 'Warden',
    glyph: '🏹',
    role: 'Ranged DPS',
    color: '#8fdc6a',
    desc: 'Bow and traps. Double Shot, Eagle Eye.',
  },
  {
    id: 'seidr',
    name: 'Seidr',
    glyph: '🔮',
    role: 'Magic AoE',
    color: '#b08cff',
    desc: 'Elements bend for them. Firebolt, Frost Nova.',
  },
  {
    id: 'volva',
    name: 'Völva',
    glyph: '✨',
    role: 'Healer/Support',
    color: '#ffe08a',
    desc: 'Mend Ward, Blessing, Smite the unworthy.',
  },
  {
    id: 'smith',
    name: 'Smith',
    glyph: '🔨',
    role: 'Economy/Combat',
    color: '#e8a94a',
    desc: 'Coin is a weapon. Discounts, coin throw, repair.',
  },
  {
    id: 'shadewalker',
    name: 'Shadewalker',
    glyph: '🗡️',
    role: 'Crit/Evade',
    color: '#8ab8ff',
    desc: 'Strike from behind. Steal, Backstab, Flee.',
  },
]
