// items.ts — item registry: materials, runes, consumables, equipment with
// rarity tiers; per-species drop tables; shop stock. Pure data.

import type { BuffStat } from './skills'
import type { StatKey } from './character'

export type Rarity = 'common' | 'fine' | 'rare' | 'epic' | 'legendary' | 'mythic'

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#c9d8f4',
  fine: '#8fdc6a',
  rare: '#6ab8f0',
  epic: '#c07adf',
  legendary: '#ffd76b',
  mythic: '#7df0d8',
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

// human-readable "+10 ATK, +60 HP" style text for an EquipBonus
export function bonusText(b: EquipBonus): string {
  const labels: Record<string, string> = {
    str: 'STR', agi: 'AGI', vit: 'VIT', int: 'INT', dex: 'DEX', luk: 'LUK',
    atk: 'ATK', matk: 'MATK', def: 'DEF', hp: 'HP', sp: 'SP',
    aspdPct: 'ASPD%', regenHp: 'HP/s', regenSp: 'SP/s',
  }
  return (
    Object.entries(b)
      .filter(([, v]) => v)
      .map(([k, v]) => `+${v} ${labels[k] ?? k}`)
      .join(', ') || 'no bonuses'
  )
}

export interface ItemDef {
  id: string
  name: string
  icon: string
  kind: 'mat' | 'rune' | 'gem' | 'consumable'
  value: number
  desc: string
  // socketable rune/gem: flat bonuses when socketed into gear
  bonus?: EquipBonus
  // gem only: which equipment slots accept it — omitted fits anywhere
  fits?: EquipSlot[]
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
  'ember-core': { id: 'ember-core', name: 'Ember Core', icon: '🔥', kind: 'mat', value: 85, desc: 'Still burning after everything. Sometimes it sighs.' },
  'hel-shroud': { id: 'hel-shroud', name: 'Hel-Shroud', icon: '🕸️', kind: 'mat', value: 110, desc: 'Cloth from the queen’s half. Cold on one side only.' },
  'grave-dirt': { id: 'grave-dirt', name: 'Grave Dirt', icon: '🪦', kind: 'mat', value: 45, desc: 'Barrow soil with opinions. Enchanters pay for the angry kind.' },
  'bone-shaft': { id: 'bone-shaft', name: 'Bone Shaft', icon: '🦴', kind: 'mat', value: 55, desc: 'A perfectly straight bone. The fletchers of Vigrid swear by them.' },
  'elder-fang': { id: 'elder-fang', name: "Elder's Fang", icon: '🐾', kind: 'mat', value: 90, desc: 'Dropped by the pack father himself.' },
  'mossheart-seed': { id: 'mossheart-seed', name: 'Mossheart Seed', icon: '🌱', kind: 'mat', value: 120, desc: 'Plant it? Bury it? The sagas disagree.' },
  'storm-feather': { id: 'storm-feather', name: 'Storm Feather', icon: '🪶', kind: 'mat', value: 26, desc: 'Still crackling with borrowed thunder.' },
  'wight-shroud': { id: 'wight-shroud', name: 'Wight Shroud', icon: '🧣', kind: 'mat', value: 30, desc: 'Woven from barrow mist and patience.' },
  'thorn-sap': { id: 'thorn-sap', name: 'Thorn Sap', icon: '🩸', kind: 'mat', value: 24, desc: 'Stings going in and coming out.' },
  'dirge-scroll': { id: 'dirge-scroll', name: 'Dirge Scroll', icon: '📜', kind: 'mat', value: 36, desc: 'The mourning never stops.' },
  'relic-ice': { id: 'relic-ice', name: 'Relic Ice', icon: '🧊', kind: 'mat', value: 45, desc: 'Never melts. Slightly judgmental.' },
  'jarl-signet': { id: 'jarl-signet', name: 'Rime-Jarl Signet', icon: '💠', kind: 'mat', value: 110, desc: 'Authority, frozen solid.' },
  'kings-crown-shard': { id: 'kings-crown-shard', name: "King's Crown Shard", icon: '👑', kind: 'mat', value: 400, desc: "Thrym's crown, one shard at a time." },
  // socketable runes (consumed on socket)
  'rune-wrath': { id: 'rune-wrath', name: 'Rune of Wrath', icon: 'ᚦ', kind: 'rune', value: 60, desc: 'Socket: +6 ATK', bonus: { atk: 6 } },
  'rune-ward': { id: 'rune-ward', name: 'Rune of Ward', icon: 'ᛉ', kind: 'rune', value: 55, desc: 'Socket: +5 DEF, +15 HP', bonus: { def: 5, hp: 15 } },
  'rune-luck': { id: 'rune-luck', name: 'Rune of Luck', icon: 'ᛚ', kind: 'rune', value: 65, desc: 'Socket: +3 LUK', bonus: { luk: 3 } },
  // gems — each cut for one kind of equipment; removed freely at the forge
  'gem-ruby': { id: 'gem-ruby', name: 'Blood Ruby', icon: '♦️', kind: 'gem', value: 180, fits: ['weapon'], desc: 'Weapon gem: +10 ATK', bonus: { atk: 10 } },
  'gem-sapphire': { id: 'gem-sapphire', name: 'Seidr Sapphire', icon: '🔹', kind: 'gem', value: 190, fits: ['weapon'], desc: 'Weapon gem: +12 MATK', bonus: { matk: 12 } },
  'gem-emerald': { id: 'gem-emerald', name: 'Jötun Emerald', icon: '💚', kind: 'gem', value: 200, fits: ['armor'], desc: 'Armor gem: +8 DEF, +60 HP', bonus: { def: 8, hp: 60 } },
  'gem-topaz': { id: 'gem-topaz', name: 'Dawn Topaz', icon: '🔶', kind: 'gem', value: 210, fits: ['headgear'], desc: 'Headgear gem: +5 DEX, +4% ASPD', bonus: { dex: 5, aspdPct: 4 } },
  'gem-amethyst': { id: 'gem-amethyst', name: 'Night Amethyst', icon: '🟣', kind: 'gem', value: 220, fits: ['headgear'], desc: 'Headgear gem: +5 INT, +40 SP', bonus: { int: 5, sp: 40 } },
  'gem-garnet': { id: 'gem-garnet', name: 'Heart Garnet', icon: '❤️‍🔥', kind: 'gem', value: 350, fits: ['armor'], desc: 'Armor gem: +2.5 HP and +1.5 SP regen', bonus: { regenHp: 2.5, regenSp: 1.5 } },
  'gem-diamond': { id: 'gem-diamond', name: 'Norn Diamond', icon: '💎', kind: 'gem', value: 700, fits: ['accessory'], desc: 'Accessory gem: +3 to every stat', bonus: { str: 3, agi: 3, vit: 3, int: 3, dex: 3, luk: 3 } },
  'gem-starsilver': { id: 'gem-starsilver', name: 'Starsilver Opal', icon: '🌠', kind: 'gem', value: 900, fits: ['weapon'], desc: 'Weapon gem: +14 ATK, +14 MATK, +4 LUK', bonus: { atk: 14, matk: 14, luk: 4 } },
  // consumables
  potion: { id: 'potion', name: 'Healing Potion', icon: '🧪', kind: 'consumable', value: 30, desc: 'Restores 45% max HP.', heal: 0.45 },
  'sp-potion': { id: 'sp-potion', name: 'SP Potion', icon: '💧', kind: 'consumable', value: 30, desc: 'Restores 50% max SP.', healSp: 0.5 },
  bread: {
    id: 'bread', name: 'Vigrid Bread', icon: '🍖', kind: 'consumable', value: 15,
    desc: '+10% ASPD for 60s.', buff: { stat: 'aspd', pct: 10, dur: 60 },
  },
  'town-portal': {
    id: 'town-portal', name: 'Homebound Stone', icon: '🌀', kind: 'consumable', value: 120,
    desc: 'Crumbles to dust and carries you home to Jarnvik.',
  },
}

// ---------------------------------------------------------------- equipment

export type EquipSlot = 'weapon' | 'armor' | 'headgear' | 'accessory' | 'boots'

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
  sockets?: number // gem sockets; defaults by rarity via socketCount()
  skill?: string // GEAR_SKILLS id granted while equipped (elemental relics)
}

// gem sockets per item: one gem per equipment — rare and above have a
// socket, common/fine do not. `sockets` overrides for special items.
export function socketCount(def: EquipDef): number {
  if (def.sockets !== undefined) return def.sockets
  return def.rarity === 'mythic' || def.rarity === 'legendary' || def.rarity === 'epic' || def.rarity === 'rare' ? 1 : 0
}

// does this gem item fit the given equipment slot? gems without `fits` fit anywhere
export function gemFits(gem: ItemDef, slot: EquipSlot): boolean {
  return !gem.fits || gem.fits.includes(slot)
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
  // boots — speed of foot, guard of shin
  'leather-boots': { id: 'leather-boots', name: 'Leather Boots', icon: '🥾', slot: 'boots', rarity: 'fine', value: 95, desc: 'Broken in by someone else. Comfortable anyway.', bonus: { def: 2, agi: 1 } },
  'wolves-paw-boots': { id: 'wolves-paw-boots', name: "Wolf's-Paw Boots", icon: '🐾', slot: 'boots', rarity: 'rare', value: 330, desc: 'Sized for a wolf. Mysteriously fits.', bonus: { def: 4, agi: 3 } },
  'stormstride-boots': { id: 'stormstride-boots', name: 'Stormstride Boots', icon: '⚡', slot: 'boots', rarity: 'epic', value: 700, desc: 'Thunder follows about half a step behind you.', bonus: { def: 7, agi: 5, aspdPct: 3 } },
  'hermod-boots': { id: 'hermod-boots', name: "Hermod's Riding Boots", icon: '🌫', slot: 'boots', rarity: 'mythic', value: 12000, desc: 'Rode to Hel and back. The boots still know the way.', bonus: { def: 12, agi: 10, aspdPct: 12, luk: 4 } },
  // MYTHIC tier — god-forged relics, each a small fortune in silver
  'gungnir-shard': { id: 'gungnir-shard', name: 'Gungnir Shard', icon: '🔱', slot: 'weapon', rarity: 'mythic', classId: 'vanguard', value: 14000, desc: "A splinter of the spear that never misses. It doesn't.", bonus: { atk: 55, str: 10, dex: 5, aspdPct: 8 } },
  'skidbladnir-bow': { id: 'skidbladnir-bow', name: 'Skíðblaðnir Bow', icon: '🌈', slot: 'weapon', rarity: 'mythic', classId: 'warden', value: 14000, desc: 'Folds flat, shoots across all nine realms.', bonus: { atk: 50, dex: 13, luk: 6, aspdPct: 10 } },
  'galdra-staff': { id: 'galdra-staff', name: 'Gáldra Staff', icon: '🌩', slot: 'weapon', rarity: 'mythic', classId: 'seidr', value: 14500, desc: 'Every word carved on it is still shouting.', bonus: { matk: 62, int: 12, sp: 80, regenSp: 2 } },
  'freyja-tear': { id: 'freyja-tear', name: "Freyja's Tear", icon: '💧', slot: 'weapon', rarity: 'mythic', classId: 'volva', value: 14300, desc: 'She cried gold; this crystallized.', bonus: { matk: 50, int: 10, vit: 8, regenHp: 2.5, regenSp: 3 } },
  'svart-anvil': { id: 'svart-anvil', name: 'Svartálfr Anvil', icon: '⚒️', slot: 'weapon', rarity: 'mythic', classId: 'smith', value: 14000, desc: 'The dwarf-forgers swear it has no equal. Or edge.', bonus: { atk: 52, str: 13, luk: 5, def: 8 } },
  'skugg-blade': { id: 'skugg-blade', name: 'Skuggja Blade', icon: '🌑', slot: 'weapon', rarity: 'mythic', classId: 'shadewalker', value: 14200, desc: "The shadow moves before you do. So does the blade.", bonus: { atk: 48, agi: 13, luk: 10, aspdPct: 12 } },
  'himinbjorg-plate': { id: 'himinbjorg-plate', name: 'Himinbjörg Plate', icon: '🏰', slot: 'armor', rarity: 'mythic', value: 18000, desc: "Heimdall's watch-post, reforged into a wardrobe.", bonus: { def: 36, hp: 450, vit: 9, regenHp: 2.5 } },
  'vigrid-crown': { id: 'vigrid-crown', name: 'Vígríðr Crown', icon: '👑', slot: 'headgear', rarity: 'mythic', value: 13000, desc: 'Worn on the last day. Try not to need it.', bonus: { def: 12, luk: 6, int: 5, dex: 5, regenSp: 2.5 } },
  'draupnir-ring': { id: 'draupnir-ring', name: 'Draupnir Ring', icon: '💫', slot: 'accessory', rarity: 'mythic', value: 15500, desc: 'Drops eight copies of itself every ninth night. This one stays.', bonus: { luk: 12, str: 5, dex: 5, atk: 8, regenHp: 1.5 } },
  // ELEMENTAL RELICS — mythic weapons that grant a signature skill while equipped
  'ember-fang-crossbow': { id: 'ember-fang-crossbow', name: 'Emberfang Crossbow', icon: '🔆', slot: 'weapon', rarity: 'mythic', classId: 'warden', value: 14800, desc: 'Bolts of the Fire Realm. Grants: Ember Barrage.', bonus: { atk: 46, dex: 10, luk: 5 }, skill: 'ember-barrage' },
  'rime-lock-crossbow': { id: 'rime-lock-crossbow', name: 'Rimelock Crossbow', icon: '🧊', slot: 'weapon', rarity: 'mythic', classId: 'warden', value: 14800, desc: "Its string is Hræsvelgr's breath. Grants: Glacier Bolt.", bonus: { atk: 46, dex: 10, vit: 5 }, skill: 'glacier-bolt' },
  'stormfang-blade': { id: 'stormfang-blade', name: 'Stormfang Blade', icon: '⚡', slot: 'weapon', rarity: 'mythic', classId: 'vanguard', value: 15200, desc: 'A lightning storm, folded into a sword. Grants: Thunderbrand.', bonus: { atk: 52, str: 9, dex: 6, aspdPct: 6 }, skill: 'thunderbrand' },
  'galeweaver-blade': { id: 'galeweaver-blade', name: 'Galeweaver Blade', icon: '🌀', slot: 'weapon', rarity: 'mythic', classId: 'vanguard', value: 15100, desc: 'Each swing brews a small hurricane. Grants: Cyclone Edge.', bonus: { atk: 50, str: 8, agi: 7, luk: 5 }, skill: 'cyclone-edge' },
  'nightpiercer-scepter': { id: 'nightpiercer-scepter', name: 'Nightpiercer Scepter', icon: '🌑', slot: 'weapon', rarity: 'mythic', classId: 'seidr', value: 15000, desc: 'It points at what the dark hides, then unmakes it. Grants: Void Lance.', bonus: { matk: 58, int: 11, luk: 5, sp: 60 }, skill: 'void-lance' },
  'dawnbrand-staff': { id: 'dawnbrand-staff', name: 'Dawnbrand Staff', icon: '🕊', slot: 'weapon', rarity: 'mythic', classId: 'volva', value: 14900, desc: 'The first sunrise, kept on a stick for emergencies. Grants: Radiant Judgment.', bonus: { matk: 52, int: 9, vit: 8, regenSp: 2.5 }, skill: 'radiant-judgment' },
  'emberheart-maul': { id: 'emberheart-maul', name: 'Emberheart Maul', icon: '🔥', slot: 'weapon', rarity: 'mythic', classId: 'smith', value: 14700, desc: 'Its core never cooled from the first forging. Grants: Meteor Hammer.', bonus: { atk: 50, str: 12, vit: 6, def: 6 }, skill: 'meteor-hammer' },
  'hoarfrost-fang': { id: 'hoarfrost-fang', name: 'Hoarfrost Fang', icon: '❄️', slot: 'weapon', rarity: 'mythic', classId: 'shadewalker', value: 14900, desc: "A wolf's tooth from the Fimbulwinter. Grants: Frost Harvest.", bonus: { atk: 48, agi: 12, luk: 8 }, skill: 'frost-harvest' },
  // four-elements completion — fire/ice/wind/shadow relic for every class
  'muspel-edge': { id: 'muspel-edge', name: 'Muspell Edge', icon: '🔥', slot: 'weapon', rarity: 'mythic', classId: 'vanguard', value: 15100, desc: "Forged where Surtr's fire never dies. Grants: Muspell Slash.", bonus: { atk: 52, str: 10, vit: 6 }, skill: 'muspel-slash' },
  'hrimthorn-blade': { id: 'hrimthorn-blade', name: 'Hrímthorn Blade', icon: '🧊', slot: 'weapon', rarity: 'mythic', classId: 'vanguard', value: 15000, desc: 'Cold enough to burn. Grants: Rime Cleave.', bonus: { atk: 50, str: 9, def: 6 }, skill: 'rime-cleave' },
  'myrkr-edge': { id: 'myrkr-edge', name: 'Myrkr Edge', icon: '🌑', slot: 'weapon', rarity: 'mythic', classId: 'vanguard', value: 15000, desc: 'Steel from the dark between stars. Grants: Shadow Sunder.', bonus: { atk: 52, str: 9, luk: 6 }, skill: 'shadow-sunder' },
  'njord-galebow': { id: 'njord-galebow', name: 'Njörðr Galebow', icon: '🌪', slot: 'weapon', rarity: 'mythic', classId: 'warden', value: 14800, desc: 'The sea-wind draws it for you. Grants: Gale Volley.', bonus: { atk: 46, dex: 11, luk: 5 }, skill: 'gale-volley' },
  'helshade-crossbow': { id: 'helshade-crossbow', name: 'Helshade Crossbow', icon: '🌑', slot: 'weapon', rarity: 'mythic', classId: 'warden', value: 14900, desc: "Bolts from Hel's half-light. Grants: Dusk Volley.", bonus: { atk: 46, dex: 10, luk: 6 }, skill: 'dusk-volley' },
  'surtr-scepter': { id: 'surtr-scepter', name: 'Surtr Scepter', icon: '🌋', slot: 'weapon', rarity: 'mythic', classId: 'seidr', value: 15000, desc: 'Tipped with the flame that ends worlds. Grants: Surtr Wrath.', bonus: { matk: 58, int: 11, sp: 60 }, skill: 'surtr-wrath' },
  'nifl-scepter': { id: 'nifl-scepter', name: 'Nifl Scepter', icon: '❄️', slot: 'weapon', rarity: 'mythic', classId: 'seidr', value: 14900, desc: 'Mist of Niflheim coils around it. Grants: Nifl Burst.', bonus: { matk: 56, int: 11, luk: 5 }, skill: 'nifl-burst' },
  'tempest-word-scepter': { id: 'tempest-word-scepter', name: 'Tempest-Word Scepter', icon: '⛈️', slot: 'weapon', rarity: 'mythic', classId: 'seidr', value: 14900, desc: 'Each word spoken through it is weather. Grants: Tempest Word.', bonus: { matk: 56, int: 10, dex: 6 }, skill: 'tempest-word' },
  'eldhrim-staff': { id: 'eldhrim-staff', name: 'Eldhrímnir Staff', icon: '🔥', slot: 'weapon', rarity: 'mythic', classId: 'volva', value: 14800, desc: 'The ritual cauldron-fire, walking. Grants: Sacrificial Flame.', bonus: { matk: 52, int: 9, vit: 7, regenSp: 2 }, skill: 'sacrificial-flame' },
  'skadi-staff': { id: 'skadi-staff', name: 'Skaði Staff', icon: '❄️', slot: 'weapon', rarity: 'mythic', classId: 'volva', value: 14800, desc: 'The snow goddess judges through it. Grants: Winter Verdict.', bonus: { matk: 52, int: 10, vit: 7 }, skill: 'winter-verdict' },
  'storm-hymn-staff': { id: 'storm-hymn-staff', name: 'Storm-Hymn Staff', icon: '🌩️', slot: 'weapon', rarity: 'mythic', classId: 'volva', value: 14900, desc: 'Sings the oldest thunder-song. Grants: Storm Hymn.', bonus: { matk: 50, int: 9, vit: 8, sp: 50 }, skill: 'storm-hymn' },
  'grave-whisper-staff': { id: 'grave-whisper-staff', name: 'Grave-Whisper Staff', icon: '🌑', slot: 'weapon', rarity: 'mythic', classId: 'volva', value: 14800, desc: 'Ask it softly; the dead answer. Grants: Grave Whisper.', bonus: { matk: 52, int: 9, luk: 6 }, skill: 'grave-whisper' },
  'hrim-anvil': { id: 'hrim-anvil', name: 'Hrím Anvil', icon: '❄️', slot: 'weapon', rarity: 'mythic', classId: 'smith', value: 14700, desc: 'Quenched in the Fimbulwinter itself. Grants: Frost Forge.', bonus: { atk: 50, str: 12, def: 6 }, skill: 'frost-forge' },
  'gale-bellow-maul': { id: 'gale-bellow-maul', name: 'Gale-Bellow Maul', icon: '🌪', slot: 'weapon', rarity: 'mythic', classId: 'smith', value: 14700, desc: 'Its swing inhales the whole sky. Grants: Cyclone Slam.', bonus: { atk: 50, str: 11, agi: 5 }, skill: 'cyclone-slam' },
  'dusk-anvil': { id: 'dusk-anvil', name: 'Dusk Anvil', icon: '🌑', slot: 'weapon', rarity: 'mythic', classId: 'smith', value: 14700, desc: 'Struck only when the light dies. Grants: Dusk Strike.', bonus: { atk: 50, str: 12, luk: 6 }, skill: 'dusk-strike' },
  'ember-flurry-fang': { id: 'ember-flurry-fang', name: 'Emberflurry Fang', icon: '🔥', slot: 'weapon', rarity: 'mythic', classId: 'shadewalker', value: 14800, desc: 'Cinders follow every cut. Grants: Ember Flurry.', bonus: { atk: 48, agi: 12, luk: 7 }, skill: 'ember-flurry' },
  'tempest-strike-fang': { id: 'tempest-strike-fang', name: 'Tempest-Strike Fang', icon: '🌪', slot: 'weapon', rarity: 'mythic', classId: 'shadewalker', value: 14800, desc: 'A storm taught this blade to dance. Grants: Tempest Strike.', bonus: { atk: 48, agi: 11, dex: 6 }, skill: 'tempest-strike' },
  'myrk-fang': { id: 'myrk-fang', name: 'Myrkr Fang', icon: '🌑', slot: 'weapon', rarity: 'mythic', classId: 'shadewalker', value: 14900, desc: 'Stolen from the dark itself. Grants: Umbral Execute.', bonus: { atk: 48, agi: 12, luk: 8 }, skill: 'umbral-execute' },
  // SHADOW RELIC ARMORS — mythic armor that grants a shadow skill while worn
  'natt-plate': { id: 'natt-plate', name: 'Nótt Plate', icon: '🌑', slot: 'armor', rarity: 'mythic', classId: 'vanguard', value: 16500, desc: "Armor of the night goddess's own guard. Grants: Night Bulwark.", bonus: { def: 30, hp: 380, str: 6 }, skill: 'night-bulwark' },
  'umbral-quilt': { id: 'umbral-quilt', name: 'Umbral Quilt', icon: '🌑', slot: 'armor', rarity: 'mythic', classId: 'warden', value: 16000, desc: 'Sewn from the shade under every tree at once. Grants: Shadow Cloak.', bonus: { def: 24, hp: 280, dex: 8 }, skill: 'shadow-cloak' },
  'umbra-weave-robe': { id: 'umbra-weave-robe', name: 'Umbra-Weave Robe', icon: '🌑', slot: 'armor', rarity: 'mythic', classId: 'seidr', value: 16000, desc: 'Woven where no sun has ever reached. Grants: Umbra Nova.', bonus: { def: 20, sp: 120, int: 9 }, skill: 'umbra-nova' },
  'graveweb-vestment': { id: 'graveweb-vestment', name: 'Graveweb Vestment', icon: '🕸️', slot: 'armor', rarity: 'mythic', classId: 'volva', value: 16000, desc: 'Spun by the silence of the grave. Grants: Grave Litany.', bonus: { def: 20, hp: 260, vit: 7, regenSp: 2 }, skill: 'grave-litany' },
  'nightforge-mail': { id: 'nightforge-mail', name: 'Nightforge Mail', icon: '🌑', slot: 'armor', rarity: 'mythic', classId: 'smith', value: 16200, desc: 'Hammered under a moonless sky. Grants: Forge Dusk.', bonus: { def: 28, hp: 340, str: 8 }, skill: 'forge-dusk' },
  'eclipse-weave': { id: 'eclipse-weave', name: 'Eclipse Weave', icon: '🌑', slot: 'armor', rarity: 'mythic', classId: 'shadewalker', value: 16000, desc: "You wear the moment the light goes out. Grants: Eclipse Dance.", bonus: { def: 22, hp: 240, agi: 9, luk: 6 }, skill: 'eclipse-dance' },
}

export type EquipInst = {
  instId: string
  defId: string
  plus: number // refinement +0..+10
  gems?: string[] // socketed gem/rune item ids, up to socketCount(def)
  rune?: string // legacy single socket from older saves; read as gems[0]
}

// all socketed items on an instance: legacy rune first, then gems
export function socketedItems(inst: { gems?: string[]; rune?: string }): string[] {
  const out: string[] = []
  if (inst.rune) out.push(inst.rune)
  if (inst.gems) out.push(...inst.gems)
  return out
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
  'fenrir-elder': [['elder-fang', 1], ['wolf-fang', 1], ['rune-frag', 0.5], ['gale-bow', 0.15], ['night-fang', 0.15], ['gem-ruby', 0.15], ['wolves-paw-boots', 0.5]],
  mossheart: [['mossheart-seed', 1], ['troll-hide', 1], ['rune-frag', 0.5], ['carapace-cuirass', 0.15], ['bone-charm', 0.2], ['gem-emerald', 0.15], ['stormstride-boots', 0.25]],
  'storm-hawk': [['storm-feather', 0.5], ['moth-dust', 0.3], ['gem-topaz', 0.06]],
  venomthorn: [['thorn-sap', 0.5], ['moss-clump', 0.3], ['gem-amethyst', 0.06]],
  'barrow-wight': [['wight-shroud', 0.45], ['draugr-relic', 0.35], ['gem-sapphire', 0.06]],
  chorister: [['dirge-scroll', 0.45], ['draugr-relic', 0.4], ['gem-garnet', 0.05]],
  'catacomb-guardian': [['troll-hide', 0.5], ['draugr-relic', 0.4], ['gem-diamond', 0.03]],
  'frost-revenant': [['relic-ice', 0.5], ['wisp-core', 0.3], ['gem-sapphire', 0.08]],
  'rime-jarl': [['jarl-signet', 0.7], ['relic-ice', 0.6], ['gem-diamond', 0.06]],
  // Muspelheim Wastes
  'ember-wisp': [['ember-core', 0.5], ['rune-wrath', 0.04], ['gem-topaz', 0.06]],
  'cinder-hound': [['ember-core', 0.45], ['rune-wrath', 0.05], ['gem-ruby', 0.06]],
  'lava-slug': [['ember-core', 0.4], ['rune-ward', 0.05], ['gem-emerald', 0.06]],
  'ash-giant': [['ember-core', 0.5], ['troll-hide', 0.4], ['gem-diamond', 0.05]],
  // Helheim Depths
  'mist-shade': [['hel-shroud', 0.45], ['rune-luck', 0.04], ['gem-amethyst', 0.06]],
  'bone-hound': [['hel-shroud', 0.4], ['wolf-fang', 0.5], ['gem-sapphire', 0.06]],
  'hel-raven': [['hel-shroud', 0.5], ['rune-luck', 0.05], ['gem-starsilver', 0.05]],
  'shade-knight': [['hel-shroud', 0.5], ['draugr-relic', 0.5], ['gem-diamond', 0.08]],
  // WORLD BOSSES — big risk, big rewards
  garmr: [
    ['elder-fang', 1], ['wolf-fang', 1], ['gem-ruby', 0.9], ['rune-wrath', 0.7],
    ['night-fang', 0.35], ['dragons-bane', 0.18], ['titans-verdict', 0.08],
    ['wolves-paw-boots', 0.5], ['hoarfrost-fang', 0.06],
    ['hrimthorn-blade', 0.06], ['nifl-scepter', 0.06],
  ],
  vidofnir: [
    ['moth-dust', 1], ['storm-feather', 0.8], ['gem-topaz', 0.9], ['rune-luck', 0.5],
    ['storm-longbow', 0.12], ['skidbladnir-bow', 0.06], ['vigrid-crown', 0.1],
    ['wolves-paw-boots', 0.5], ['ember-fang-crossbow', 0.06],
    ['muspel-edge', 0.06], ['eldhrim-staff', 0.06],
  ],
  mokkurkalfi: [
    ['troll-hide', 1], ['rune-frag', 0.6], ['gem-emerald', 0.9], ['rune-ward', 0.6],
    ['carapace-cuirass', 0.3], ['jotun-hide-coat', 0.15], ['titan-maul', 0.1],
    ['wolves-paw-boots', 0.5], ['emberheart-maul', 0.06], ['nightforge-mail', 0.06],
  ],
  grendr: [
    ['troll-hide', 1], ['mossheart-seed', 0.5], ['gem-emerald', 0.9], ['gem-garnet', 0.5],
    ['carapace-cuirass', 0.4], ['dragonscale-mail', 0.18], ['aegis-of-jormun', 0.08],
    ['stormstride-boots', 0.25], ['myrkr-edge', 0.06], ['dusk-anvil', 0.06],
    ['graveweb-vestment', 0.06],
  ],
  skogsra: [
    ['grave-petal', 1], ['wight-shroud', 0.8], ['gem-garnet', 0.7], ['rune-luck', 0.4],
    ['moss-weave-robe', 0.35], ['heart-of-the-grove', 0.1], ['nornweave-staff', 0.08],
    ['stormstride-boots', 0.25], ['galeweaver-blade', 0.06],
    ['njord-galebow', 0.06], ['storm-hymn-staff', 0.06],
  ],
  hildisvini: [
    ['wolf-fang', 1], ['elder-fang', 0.5], ['gem-ruby', 0.9], ['gem-emerald', 0.5],
    ['gale-bow', 0.35], ['starfall-longbow', 0.1], ['freyja-tear', 0.06],
    ['stormstride-boots', 0.25], ['dawnbrand-staff', 0.06], ['ember-flurry-fang', 0.06],
  ],
  'draugr-jarl': [
    ['draugr-relic', 1], ['dirge-scroll', 0.7], ['gem-amethyst', 0.9], ['gem-diamond', 0.4],
    ['spiritsong-circlet', 0.3], ['allseer-helm', 0.15], ['vigrid-crown', 0.08],
    ['stormstride-boots', 0.25], ['helshade-crossbow', 0.06], ['grave-whisper-staff', 0.06],
    ['umbra-weave-robe', 0.06],
  ],
  nidthogg: [
    ['thorn-sap', 1], ['gloom-spore', 1], ['gem-amethyst', 0.9], ['rune-ward', 0.5],
    ['spiritsong-circlet', 0.2], ['void-edge', 0.12], ['duskrender', 0.08],
    ['stormstride-boots', 0.25], ['nightpiercer-scepter', 0.06], ['surtr-scepter', 0.06],
    ['umbral-quilt', 0.06],
  ],
  hrym: [
    ['relic-ice', 1], ['jarl-signet', 1], ['gem-starsilver', 0.6], ['gem-diamond', 0.5],
    ['draupnir-ring', 0.12], ['ymir-core-scepter', 0.1], ['himinbjorg-plate', 0.08],
    ['hermod-boots', 0.1], ['rime-lock-crossbow', 0.06],
    ['skadi-staff', 0.06], ['hrim-anvil', 0.06],
  ],
  hrungnir: [
    ['troll-hide', 1], ['relic-ice', 0.8], ['gem-diamond', 0.5], ['gem-starsilver', 0.4],
    ['titan-maul', 0.2], ['svart-anvil', 0.08], ['world-anvil-maul', 0.06],
    ['hermod-boots', 0.1], ['tempest-word-scepter', 0.06], ['gale-bellow-maul', 0.06],
  ],
  geri: [
    ['wolf-fang', 1], ['relic-ice', 0.7], ['gem-starsilver', 0.5], ['gem-sapphire', 0.8],
    ['night-fang', 0.2], ['duskrender', 0.08], ['skugg-blade', 0.06],
    ['hermod-boots', 0.1], ['myrk-fang', 0.06], ['eclipse-weave', 0.06],
  ],
  'jotun-king': [
    ['kings-crown-shard', 1], ['jarl-signet', 1], ['relic-ice', 1], ['rune-frag', 1],
    ['gem-starsilver', 0.3], ['gem-diamond', 0.3],
    ['gungnir-shard', 0.06], ['skidbladnir-bow', 0.06], ['galdra-staff', 0.06], ['freyja-tear', 0.06],
    ['svart-anvil', 0.06], ['skugg-blade', 0.06],
    ['himinbjorg-plate', 0.05], ['vigrid-crown', 0.08], ['draupnir-ring', 0.06],
    ['stormfang-blade', 0.06], ['tempest-strike-fang', 0.06], ['natt-plate', 0.06],
    ['hermod-boots', 0.1],
  ],
  // Muspelheim Wastes + Helheim Depths world bosses
  surtr: [
    ['ember-core', 1], ['troll-hide', 1], ['gem-ruby', 0.9], ['rune-wrath', 0.7],
    ['titans-verdict', 0.15], ['world-anvil-maul', 0.1], ['draupnir-ring', 0.1],
    ['hermod-boots', 0.1],
  ],
  logi: [
    ['ember-core', 1], ['gem-topaz', 0.9], ['rune-wrath', 0.5], ['gungnir-shard', 0.08],
    ['vigrid-crown', 0.1], ['hermod-boots', 0.1],
  ],
  hel: [
    ['hel-shroud', 1], ['dirge-scroll', 0.8], ['gem-diamond', 0.9], ['gem-starsilver', 0.6],
    ['skugg-blade', 0.12], ['galdra-staff', 0.1], ['freyja-tear', 0.1],
    ['himinbjorg-plate', 0.1], ['vigrid-crown', 0.12], ['hermod-boots', 0.1],
  ],
  naglfar: [
    ['hel-shroud', 1], ['gem-amethyst', 0.9], ['rune-ward', 0.5], ['svart-anvil', 0.08],
    ['skugg-blade', 0.1], ['allseer-helm', 0.12], ['hermod-boots', 0.1],
  ],
  'grave-shambler': [['grave-dirt', 0.55], ['rune-frag', 0.04]],
  'bone-archer': [['bone-shaft', 0.5], ['draugr-relic', 0.3], ['rune-ward', 0.04]],
  'wight-hound': [['bone-shaft', 0.45], ['wolf-fang', 0.4], ['rune-luck', 0.04]],
  'crypt-wisp': [['grave-dirt', 0.5], ['gloom-spore', 0.3], ['gem-amethyst', 0.05]],
  'barrow-king': [
    ['draugr-relic', 1], ['dirge-scroll', 0.7], ['gem-amethyst', 0.8],
    ['spiritsong-circlet', 0.25], ['allseer-helm', 0.12],
    ['stormstride-boots', 0.25],
  ],
  aptrgangr: [
    ['draugr-relic', 1], ['dirge-scroll', 0.7], ['gem-amethyst', 0.8], ['gem-diamond', 0.4],
    ['allseer-helm', 0.15], ['aegis-of-jormun', 0.06],
    ['stormstride-boots', 0.25],
  ],
  nabrokur: [
    ['hel-shroud', 0.8], ['dirge-scroll', 0.7], ['gem-starsilver', 0.5],
    ['void-edge', 0.08], ['spiritsong-circlet', 0.2],
    ['stormstride-boots', 0.25],
  ],
  // arachnid, wyrm and steed world bosses
  'pegasus-of-vigrid': [
    ['moth-dust', 1], ['storm-feather', 0.6], ['gem-topaz', 0.7], ['rune-luck', 0.5],
    ['gale-bow', 0.2], ['storm-longbow', 0.08], ['freyja-tear', 0.05],
    ['wolves-paw-boots', 0.5],
  ],
  'tomb-tarantula': [
    ['draugr-relic', 1], ['dirge-scroll', 0.7], ['gem-amethyst', 0.9], ['gem-diamond', 0.4],
    ['spiritsong-circlet', 0.25], ['allseer-helm', 0.12], ['duskrender', 0.06],
    ['stormstride-boots', 0.25],
  ],
  'flame-scorpion': [
    ['ember-core', 1], ['gem-ruby', 0.9], ['rune-wrath', 0.7],
    ['svart-anvil', 0.08], ['gungnir-shard', 0.06],
    ['hermod-boots', 0.1],
  ],
  emberwyrm: [
    ['ember-core', 1], ['troll-hide', 0.8], ['gem-ruby', 0.8], ['rune-wrath', 0.6],
    ['dragons-bane', 0.15], ['dragonscale-mail', 0.12], ['aegis-of-jormun', 0.06],
    ['hermod-boots', 0.1],
  ],
  'frost-wyrm': [
    ['relic-ice', 1], ['jarl-signet', 0.8], ['gem-starsilver', 0.6], ['gem-diamond', 0.5],
    ['ymir-core-scepter', 0.1], ['himinbjorg-plate', 0.1], ['draupnir-ring', 0.1],
    ['hermod-boots', 0.1],
  ],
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
  kind: 'item' | 'equip' | 'pet'
  price: number
}

export const SHOP_STOCK: ShopEntry[] = [
  { id: 'potion', kind: 'item', price: 30 },
  { id: 'sp-potion', kind: 'item', price: 30 },
  { id: 'bread', kind: 'item', price: 15 },
  { id: 'town-portal', kind: 'item', price: 200 },
  // pets — loyal loot-fetchers, one at a time (buying swaps)
  { id: 'raven-munin', kind: 'pet', price: 600 },
  { id: 'pup-fenrir', kind: 'pet', price: 900 },
  { id: 'wisp-lantern', kind: 'pet', price: 1200 },
  { id: 'drake-hatchling', kind: 'pet', price: 2400 },
  { id: 'gryphon-fledgling', kind: 'pet', price: 3200 },
  // starter / fine tier
  { id: 'wool-cap', kind: 'equip', price: 25 },
  { id: 'leather-boots', kind: 'equip', price: 95 },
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
  { id: 'wolves-paw-boots', kind: 'equip', price: 330 },
  { id: 'stormstride-boots', kind: 'equip', price: 700 },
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
  // gems — pricey cut stones for high-tier sockets
  { id: 'gem-ruby', kind: 'item', price: 180 },
  { id: 'gem-sapphire', kind: 'item', price: 190 },
  { id: 'gem-emerald', kind: 'item', price: 200 },
  { id: 'gem-topaz', kind: 'item', price: 210 },
  { id: 'gem-amethyst', kind: 'item', price: 220 },
  { id: 'gem-garnet', kind: 'item', price: 350 },
  { id: 'gem-diamond', kind: 'item', price: 700 },
  { id: 'gem-starsilver', kind: 'item', price: 900 },
  // MYTHIC — god-forged relics for the truly wealthy
  { id: 'gungnir-shard', kind: 'equip', price: 14000 },
  { id: 'skidbladnir-bow', kind: 'equip', price: 14000 },
  { id: 'galdra-staff', kind: 'equip', price: 14500 },
  { id: 'freyja-tear', kind: 'equip', price: 14300 },
  { id: 'svart-anvil', kind: 'equip', price: 14000 },
  { id: 'skugg-blade', kind: 'equip', price: 14200 },
  { id: 'himinbjorg-plate', kind: 'equip', price: 18000 },
  { id: 'vigrid-crown', kind: 'equip', price: 13000 },
  { id: 'draupnir-ring', kind: 'equip', price: 15500 },
]

export function statKeyOf(k: string): StatKey | null {
  return (['str', 'agi', 'vit', 'int', 'dex', 'luk'] as StatKey[]).includes(k as StatKey)
    ? (k as StatKey)
    : null
}
