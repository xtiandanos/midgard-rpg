// items.ts — item registry: materials, runes, consumables, equipment with
// rarity tiers; per-species drop tables; shop stock. Pure data.

import type { BuffStat } from './skills'
import type { StatKey } from './character'

export type Rarity = 'common' | 'fine' | 'rare' | 'epic' | 'legendary'

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#c9d8f4',
  fine: '#8fdc6a',
  rare: '#6ab8f0',
  epic: '#c07adf',
  legendary: '#ffd76b',
}

export interface EquipBonus {
  str?: number
  agi?: number
  vit?: number
  int?: number
  dex?: number
  luk?: number
  atk?: number
  matk?: number
  def?: number
  hp?: number
  sp?: number
  aspdPct?: number
  regenHp?: number // HP restored per second
  regenSp?: number // SP restored per second
}

export interface ItemDef {
  id: string
  name: string
  icon: string
  kind: 'mat' | 'rune' | 'consumable'
  value: number
  desc: string
  // socketable rune: flat bonuses when socketed into gear
  bonus?: EquipBonus
  // consumable: one-time buff when used
  buff?: { stat: BuffStat; pct: number; dur: number }
  heal?: number // fraction of maxHp restored
  healSp?: number // fraction of maxSp restored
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
  'rune-frag': { id: 'rune-frag', name: 'Rune Fragment', icon: 'ᚱ', kind: 'mat', value: 40, desc: 'A shard of the old script. Enchanters covet these.' },
  'elder-fang': { id: 'elder-fang', name: "Elder's Fang", icon: '🐾', kind: 'mat', value: 90, desc: 'Dropped by the pack father himself.' },
  'mossheart-seed': { id: 'mossheart-seed', name: 'Mossheart Seed', icon: '🌱', kind: 'mat', value: 120, desc: 'Plant it? Bury it? The sagas disagree.' },
  // socketable runes (consumed on socket)
  'rune-wrath': { id: 'rune-wrath', name: 'Rune of Wrath', icon: 'ᚦ', kind: 'rune', value: 60, desc: 'Socket: +6 ATK', bonus: { atk: 6 } },
  'rune-ward': { id: 'rune-ward', name: 'Rune of Ward', icon: 'ᛉ', kind: 'rune', value: 55, desc: 'Socket: +5 DEF, +15 HP', bonus: { def: 5, hp: 15 } },
  'rune-luck': { id: 'rune-luck', name: 'Rune of Luck', icon: 'ᛚ', kind: 'rune', value: 65, desc: 'Socket: +3 LUK', bonus: { luk: 3 } },
  // consumables
  potion: { id: 'potion', name: 'Healing Potion', icon: '🧪', kind: 'consumable', value: 30, desc: 'Restores 45% max HP.', heal: 0.45 },
  'sp-potion': { id: 'sp-potion', name: 'SP Potion', icon: '💧', kind: 'consumable', value: 30, desc: 'Restores 50% max SP.', healSp: 0.5 },
  bread: {
    id: 'bread', name: 'Vigrid Bread', icon: '🍖', kind: 'consumable', value: 15,
    desc: '+10% ASPD for 60s.', buff: { stat: 'aspd', pct: 10, dur: 60 },
  },
}

// ---------------------------------------------------------------- equipment

export type EquipSlot = 'weapon' | 'armor' | 'headgear' | 'accessory'

export interface EquipDef {
  id: string
  name: string
  icon: string
  slot: EquipSlot
  rarity: Rarity
  classId?: string // class-locked when set
  value: number
  desc: string
  bonus: EquipBonus
}

export const EQUIPMENT: Record<string, EquipDef> = {
  'iron-blade': { id: 'iron-blade', name: 'Iron Blade', icon: '⚔️', slot: 'weapon', rarity: 'fine', classId: 'vanguard', value: 90, desc: 'Honest steel.', bonus: { atk: 8 } },
  'jarl-cleaver': { id: 'jarl-cleaver', name: 'Jarl Cleaver', icon: '🪓', slot: 'weapon', rarity: 'rare', classId: 'vanguard', value: 320, desc: 'Cleaves like a Jarl taxes.', bonus: { atk: 16, str: 2 } },
  'yew-bow': { id: 'yew-bow', name: 'Yew Bow', icon: '🏹', slot: 'weapon', rarity: 'fine', classId: 'warden', value: 85, desc: 'Flexible and forgiving.', bonus: { atk: 7, dex: 2 } },
  'gale-bow': { id: 'gale-bow', name: 'Gale Bow', icon: '🌪', slot: 'weapon', rarity: 'rare', classId: 'warden', value: 310, desc: 'The wind nocks the arrow for you.', bonus: { atk: 14, dex: 4 } },
  'oak-staff': { id: 'oak-staff', name: 'Oak Staff', icon: '🪄', slot: 'weapon', rarity: 'fine', classId: 'seidr', value: 95, desc: 'Dense oak channels dense magic.', bonus: { matk: 9 } },
  'storm-scepter': { id: 'storm-scepter', name: 'Storm Scepter', icon: '⚡', slot: 'weapon', rarity: 'rare', classId: 'seidr', value: 340, desc: 'Hums before thunder.', bonus: { matk: 18, int: 2 } },
  'ward-staff': { id: 'ward-staff', name: 'Ward Staff', icon: '🌟', slot: 'weapon', rarity: 'fine', classId: 'volva', value: 90, desc: 'Warm to the pious.', bonus: { matk: 7, vit: 2 } },
  'seidr-staff': { id: 'seidr-staff', name: 'Völva Staff', icon: '🕯', slot: 'weapon', rarity: 'rare', classId: 'volva', value: 330, desc: 'Older than the town it stands in.', bonus: { matk: 15, int: 3 } },
  'forge-hammer': { id: 'forge-hammer', name: 'Forge Hammer', icon: '🔨', slot: 'weapon', rarity: 'fine', classId: 'smith', value: 88, desc: 'Doubles as a persuasive tool.', bonus: { atk: 8, str: 1 } },
  'master-maul': { id: 'master-maul', name: 'Master Maul', icon: '🛠', slot: 'weapon', rarity: 'rare', classId: 'smith', value: 315, desc: 'Smashes coin out of anything.', bonus: { atk: 15, str: 3 } },
  'twin-fang': { id: 'twin-fang', name: 'Twin Fang', icon: '🗡️', slot: 'weapon', rarity: 'fine', classId: 'shadewalker', value: 86, desc: 'Two edges, one intent.', bonus: { atk: 7, agi: 2 } },
  'night-fang': { id: 'night-fang', name: 'Night Fang', icon: '🌙', slot: 'weapon', rarity: 'rare', classId: 'shadewalker', value: 320, desc: 'You never see the second cut.', bonus: { atk: 14, agi: 4, luk: 2 } },
  'padded-jerkin': { id: 'padded-jerkin', name: 'Padded Jerkin', icon: '🧥', slot: 'armor', rarity: 'common', value: 45, desc: 'Better than nothing. Barely.', bonus: { def: 3, hp: 20 } },
  'hide-armor': { id: 'hide-armor', name: 'Hide Armor', icon: '🦺', slot: 'armor', rarity: 'fine', value: 110, desc: 'Troll-tanned. It objected.', bonus: { def: 6, hp: 40 } },
  'carapace-cuirass': { id: 'carapace-cuirass', name: 'Carapace Cuirass', icon: '🛡', slot: 'armor', rarity: 'rare', value: 360, desc: 'Beetle-engineered by nature herself.', bonus: { def: 12, hp: 80, vit: 2 } },
  'wool-cap': { id: 'wool-cap', name: 'Wool Cap', icon: '🧢', slot: 'headgear', rarity: 'common', value: 25, desc: 'Itchy, warm, fashionable in Vigrid.', bonus: { def: 1 } },
  'raven-hood': { id: 'raven-hood', name: 'Raven Hood', icon: '🐦‍⬛', slot: 'headgear', rarity: 'fine', value: 70, desc: 'Feathers of Ravenscars who lost the argument.', bonus: { def: 2, dex: 1 } },
  'silver-ring': { id: 'silver-ring', name: 'Silver Ring', icon: '💍', slot: 'accessory', rarity: 'fine', value: 80, desc: 'Lucky, according to the lucky.', bonus: { luk: 2 } },
  'bone-charm': { id: 'bone-charm', name: 'Bone Charm', icon: '🦴', slot: 'accessory', rarity: 'rare', value: 290, desc: 'Rattles ominously before crits.', bonus: { luk: 4, agi: 1 } },
  'hunters-hood': { id: 'hunters-hood', name: "Hunter's Hood", icon: '🎯', slot: 'headgear', rarity: 'fine', value: 75, desc: 'Scoped-in comfort.', bonus: { def: 2, dex: 2 } },
  'vitality-amulet': { id: 'vitality-amulet', name: 'Vitality Amulet', icon: '💞', slot: 'accessory', rarity: 'fine', value: 85, desc: 'Beats a little faster than yours.', bonus: { vit: 3, hp: 25 } },
  // epic tier — silver sinks for wealthy heroes
  'dragons-bane': { id: 'dragons-bane', name: "Dragon's Bane", icon: '🐲', slot: 'weapon', rarity: 'epic', classId: 'vanguard', value: 680, desc: 'Forged in a wyrm last breath.', bonus: { atk: 26, str: 4 } },
  'storm-longbow': { id: 'storm-longbow', name: 'Storm Longbow', icon: '🌩', slot: 'weapon', rarity: 'epic', classId: 'warden', value: 660, desc: 'Thunder strings every draw.', bonus: { atk: 24, dex: 6 } },
  'inferno-scepter': { id: 'inferno-scepter', name: 'Inferno Scepter', icon: '🌋', slot: 'weapon', rarity: 'epic', classId: 'seidr', value: 700, desc: 'Always slightly too hot.', bonus: { matk: 28, int: 4 } },
  'dawn-staff': { id: 'dawn-staff', name: 'Dawn Staff', icon: '☀️', slot: 'weapon', rarity: 'epic', classId: 'volva', value: 650, desc: 'Carries the first light of day.', bonus: { matk: 22, int: 3, vit: 3 } },
  'titan-maul': { id: 'titan-maul', name: 'Titan Maul', icon: '🪨', slot: 'weapon', rarity: 'epic', classId: 'smith', value: 670, desc: 'Weighs a titan opinion.', bonus: { atk: 24, str: 5 } },
  'void-edge': { id: 'void-edge', name: 'Void Edge', icon: '🌌', slot: 'weapon', rarity: 'epic', classId: 'shadewalker', value: 690, desc: 'Cuts what does not exist.', bonus: { atk: 22, agi: 6, luk: 3 } },
  'dragonscale-mail': { id: 'dragonscale-mail', name: 'Dragonscale Mail', icon: '🐉', slot: 'armor', rarity: 'epic', value: 720, desc: 'A wyrm tribute, worn proudly.', bonus: { def: 18, hp: 120, vit: 3 } },
  'storm-crown': { id: 'storm-crown', name: 'Storm Crown', icon: '👑', slot: 'headgear', rarity: 'epic', value: 550, desc: 'Sparks at the temples.', bonus: { def: 4, int: 5 } },
  'ring-of-might': { id: 'ring-of-might', name: 'Ring of Might', icon: '💪', slot: 'accessory', rarity: 'epic', value: 520, desc: 'Grip strength: legendary.', bonus: { str: 5, atk: 4 } },
  // regeneration line
  'ring-of-renewal': { id: 'ring-of-renewal', name: 'Ring of Renewal', icon: '💚', slot: 'accessory', rarity: 'rare', value: 160, desc: 'Regenerates 1.5 HP per second.', bonus: { regenHp: 1.5 } },
  'frost-band': { id: 'frost-band', name: 'Frost Band', icon: '❄️', slot: 'accessory', rarity: 'rare', value: 170, desc: 'Regenerates 1.2 SP per second.', bonus: { regenSp: 1.2, luk: 1 } },
  'amulet-of-springs': { id: 'amulet-of-springs', name: 'Amulet of the Springs', icon: '⛲', slot: 'accessory', rarity: 'epic', value: 480, desc: 'Regenerates 2.5 HP and 2 SP per second.', bonus: { regenHp: 2.5, regenSp: 2, vit: 2 } },
  'spiritsong-circlet': { id: 'spiritsong-circlet', name: 'Spiritsong Circlet', icon: '🎶', slot: 'headgear', rarity: 'epic', value: 540, desc: 'Regenerates 1.5 SP per second.', bonus: { regenSp: 1.5, int: 3, def: 2 } },
  'heartwood-circlet': { id: 'heartwood-circlet', name: 'Heartwood Circlet', icon: '🌳', slot: 'headgear', rarity: 'epic', value: 500, desc: 'Regenerates 2 HP per second.', bonus: { regenHp: 2, vit: 3, def: 2 } },
  // more usable gear
  'wolf-fur-mantle': { id: 'wolf-fur-mantle', name: 'Wolf Fur Mantle', icon: '🐺', slot: 'armor', rarity: 'fine', value: 130, desc: 'Still smells like the pack.', bonus: { def: 5, hp: 35, agi: 1 } },
  'moss-weave-robe': { id: 'moss-weave-robe', name: 'Moss-Weave Robe', icon: '🧙', slot: 'armor', rarity: 'fine', value: 125, desc: 'Living moss keeps it cool.', bonus: { def: 4, sp: 30, int: 2 } },
  'bone-ward-ring': { id: 'bone-ward-ring', name: 'Bone Ward Ring', icon: '🦴', slot: 'accessory', rarity: 'rare', value: 260, desc: 'The dead respect it.', bonus: { def: 3, vit: 3 } },
  'jotun-hide-coat': { id: 'jotun-hide-coat', name: 'Jotun-Hide Coat', icon: '🧥', slot: 'armor', rarity: 'epic', value: 640, desc: 'Cut from something enormous.', bonus: { def: 15, hp: 100, vit: 4, regenHp: 1 } },
  // LEGENDARY tier — the priciest gear in the nine realms
  'titans-verdict': { id: 'titans-verdict', name: "Titan's Verdict", icon: '⚔️', slot: 'weapon', rarity: 'legendary', classId: 'vanguard', value: 4200, desc: 'Verdicts are non-negotiable.', bonus: { atk: 40, str: 8, def: 5 } },
  'starfall-longbow': { id: 'starfall-longbow', name: 'Starfall Longbow', icon: '🌟', slot: 'weapon', rarity: 'legendary', classId: 'warden', value: 4200, desc: 'Every shot is a falling star.', bonus: { atk: 38, dex: 10, luk: 4 } },
  'ymir-core-scepter': { id: 'ymir-core-scepter', name: 'Ymir-Core Scepter', icon: '🧊', slot: 'weapon', rarity: 'legendary', classId: 'seidr', value: 4400, desc: 'The first giant heart, still beating.', bonus: { matk: 44, int: 8 } },
  'nornweave-staff': { id: 'nornweave-staff', name: 'Nornweave Staff', icon: '🧵', slot: 'weapon', rarity: 'legendary', classId: 'volva', value: 4300, desc: 'Woven from three fates.', bonus: { matk: 34, int: 6, vit: 5, regenSp: 2 } },
  'world-anvil-maul': { id: 'world-anvil-maul', name: 'World-Anvil Maul', icon: '⚒️', slot: 'weapon', rarity: 'legendary', classId: 'smith', value: 4250, desc: 'It forges worlds. Or ends them.', bonus: { atk: 38, str: 9, def: 5 } },
  duskrender: { id: 'duskrender', name: 'Duskrender', icon: '🌌', slot: 'weapon', rarity: 'legendary', classId: 'shadewalker', value: 4300, desc: 'Dusk never ends while it is drawn.', bonus: { atk: 34, agi: 9, luk: 6 } },
  'aegis-of-jormun': { id: 'aegis-of-jormun', name: 'Aegis of Jörmun', icon: '🐉', slot: 'armor', rarity: 'legendary', value: 5000, desc: 'The World-Serpent scales, scaled up.', bonus: { def: 26, hp: 250, vit: 6, regenHp: 1 } },
  'allseer-helm': { id: 'allseer-helm', name: 'Allseer Helm', icon: '👁', slot: 'headgear', rarity: 'legendary', value: 3000, desc: 'Sees all. Judges all.', bonus: { def: 8, int: 6, dex: 4, regenSp: 1.5 } },
  'nornstone-amulet': { id: 'nornstone-amulet', name: 'Nornstone Amulet', icon: '🔮', slot: 'accessory', rarity: 'legendary', value: 3500, desc: 'Three fates in one stone.', bonus: { luk: 8, dex: 4 } },
  'heart-of-the-grove': { id: 'heart-of-the-grove', name: 'Heart of the Grove', icon: '💚', slot: 'accessory', rarity: 'legendary', value: 3800, desc: 'It beats for you.', bonus: { regenHp: 4, regenSp: 2, vit: 4 } },
}

export type EquipInst = {
  instId: string
  defId: string
  plus: number // refinement +0..+10
  rune?: string // socketed rune item id
}

export type EquipSlots = Partial<Record<EquipSlot, EquipInst>>

// ---------------------------------------------------------------- drops

export const DROP_TABLES: Record<string, [string, number][]> = {
  mossling: [['moss-clump', 0.55], ['rune-frag', 0.02]],
  gloomcap: [['gloom-spore', 0.55], ['rune-frag', 0.02]],
  glimmermoth: [['moth-dust', 0.55], ['rune-frag', 0.02]],
  ravenscar: [['moth-dust', 0.35], ['rune-frag', 0.03]],
  fenrir: [['wolf-fang', 0.55], ['rune-frag', 0.03]],
  icewisp: [['wisp-core', 0.55], ['rune-frag', 0.03]],
  gravebloom: [['grave-petal', 0.55], ['rune-frag', 0.03]],
  draugr: [['draugr-relic', 0.45], ['rune-frag', 0.04]],
  rimefang: [['wolf-fang', 0.45], ['wisp-core', 0.3], ['rune-wrath', 0.04]],
  acolyte: [['draugr-relic', 0.5], ['rune-ward', 0.04]],
  bogtroll: [['troll-hide', 0.6], ['rune-luck', 0.04]],
  'fenrir-elder': [['elder-fang', 1], ['wolf-fang', 1], ['rune-frag', 0.5], ['gale-bow', 0.15], ['night-fang', 0.15]],
  mossheart: [['mossheart-seed', 1], ['troll-hide', 1], ['rune-frag', 0.5], ['carapace-cuirass', 0.15], ['bone-charm', 0.2]],
}

export function rollDrops(kind: string): string[] {
  const out: string[] = []
  for (const [id, chance] of DROP_TABLES[kind] ?? []) {
    if (Math.random() < chance) out.push(id)
  }
  return out
}

// ---------------------------------------------------------------- shop stock

export interface ShopEntry {
  id: string
  kind: 'item' | 'equip'
  price: number
}

export const SHOP_STOCK: ShopEntry[] = [
  { id: 'potion', kind: 'item', price: 30 },
  { id: 'sp-potion', kind: 'item', price: 30 },
  { id: 'bread', kind: 'item', price: 15 },
  // starter / fine tier
  { id: 'wool-cap', kind: 'equip', price: 25 },
  { id: 'padded-jerkin', kind: 'equip', price: 45 },
  { id: 'hunters-hood', kind: 'equip', price: 75 },
  { id: 'vitality-amulet', kind: 'equip', price: 85 },
  { id: 'iron-blade', kind: 'equip', price: 90 },
  { id: 'yew-bow', kind: 'equip', price: 85 },
  { id: 'oak-staff', kind: 'equip', price: 95 },
  { id: 'ward-staff', kind: 'equip', price: 90 },
  { id: 'forge-hammer', kind: 'equip', price: 88 },
  { id: 'twin-fang', kind: 'equip', price: 86 },
  { id: 'hide-armor', kind: 'equip', price: 110 },
  { id: 'raven-hood', kind: 'equip', price: 70 },
  { id: 'silver-ring', kind: 'equip', price: 80 },
  // rare tier
  { id: 'jarl-cleaver', kind: 'equip', price: 320 },
  { id: 'gale-bow', kind: 'equip', price: 310 },
  { id: 'storm-scepter', kind: 'equip', price: 340 },
  { id: 'seidr-staff', kind: 'equip', price: 330 },
  { id: 'master-maul', kind: 'equip', price: 315 },
  { id: 'night-fang', kind: 'equip', price: 320 },
  { id: 'carapace-cuirass', kind: 'equip', price: 360 },
  { id: 'bone-charm', kind: 'equip', price: 290 },
  // epic tier
  { id: 'dragons-bane', kind: 'equip', price: 680 },
  { id: 'storm-longbow', kind: 'equip', price: 660 },
  { id: 'inferno-scepter', kind: 'equip', price: 700 },
  { id: 'dawn-staff', kind: 'equip', price: 650 },
  { id: 'titan-maul', kind: 'equip', price: 670 },
  { id: 'void-edge', kind: 'equip', price: 690 },
  { id: 'dragonscale-mail', kind: 'equip', price: 720 },
  { id: 'storm-crown', kind: 'equip', price: 550 },
  { id: 'ring-of-might', kind: 'equip', price: 520 },
  { id: 'wolf-fur-mantle', kind: 'equip', price: 130 },
  { id: 'moss-weave-robe', kind: 'equip', price: 125 },
  { id: 'bone-ward-ring', kind: 'equip', price: 260 },
  { id: 'ring-of-renewal', kind: 'equip', price: 160 },
  { id: 'frost-band', kind: 'equip', price: 170 },
  { id: 'amulet-of-springs', kind: 'equip', price: 480 },
  { id: 'spiritsong-circlet', kind: 'equip', price: 540 },
  { id: 'heartwood-circlet', kind: 'equip', price: 500 },
  { id: 'jotun-hide-coat', kind: 'equip', price: 640 },
  // LEGENDARY — the long grind
  { id: 'titans-verdict', kind: 'equip', price: 4200 },
  { id: 'starfall-longbow', kind: 'equip', price: 4200 },
  { id: 'ymir-core-scepter', kind: 'equip', price: 4400 },
  { id: 'nornweave-staff', kind: 'equip', price: 4300 },
  { id: 'world-anvil-maul', kind: 'equip', price: 4250 },
  { id: 'duskrender', kind: 'equip', price: 4300 },
  { id: 'aegis-of-jormun', kind: 'equip', price: 5000 },
  { id: 'allseer-helm', kind: 'equip', price: 3000 },
  { id: 'nornstone-amulet', kind: 'equip', price: 3500 },
  { id: 'heart-of-the-grove', kind: 'equip', price: 3800 },
]

export function statKeyOf(k: string): StatKey | null {
  return (['str', 'agi', 'vit', 'int', 'dex', 'luk'] as StatKey[]).includes(k as StatKey)
    ? (k as StatKey)
    : null
}
