// quests.ts — story chapters + repeatable hunting contracts.

export interface StoryChapter {
  id: string
  chapter: number
  title: string
  desc: string
  type: 'kill' | 'collect' | 'boss'
  kind: string // monster kind or item id
  count: number
  rewardSilver: number
  rewardItems?: string[]
  rewardPotions?: number
}

export const STORY: StoryChapter[] = [
  {
    id: 'ch1',
    chapter: 1,
    title: 'Wolves at the Gate',
    desc: 'Fenrir pups press the village walls each night. Thin their pack.',
    type: 'kill',
    kind: 'fenrir',
    count: 8,
    rewardSilver: 150,
    rewardPotions: 5,
  },
  {
    id: 'ch2',
    chapter: 2,
    title: 'Dust for the Seer',
    desc: 'Elder Sigrun needs 5 Moth Dust for a seeing ritual. Glimmermoths drift near the north paths.',
    type: 'collect',
    kind: 'moth-dust',
    count: 5,
    rewardSilver: 100,
    rewardItems: ['bone-charm'],
  },
  {
    id: 'ch3',
    chapter: 3,
    title: 'The Pack Father',
    desc: 'The Fenrir Elder stalks the southeast grove. End his reign and his legend is yours.',
    type: 'boss',
    kind: 'fenrir-elder',
    count: 1,
    rewardSilver: 500,
    rewardItems: ['carapace-cuirass'],
  },
  {
    id: 'ch4',
    chapter: 4,
    title: 'Silence the Preachers',
    desc: 'Draugr Acolytes preach in the Catacombs. Their sermons end with you.',
    type: 'kill',
    kind: 'acolyte',
    count: 10,
    rewardSilver: 700,
    rewardItems: ['rune-wrath'],
  },
  {
    id: 'ch5',
    chapter: 5,
    title: 'Winter Thinning',
    desc: 'Rimefangs prowl Jotunhold in growing numbers. Cull the frost before it culls you.',
    type: 'kill',
    kind: 'rimefang',
    count: 10,
    rewardSilver: 900,
    rewardItems: ['rune-ward'],
  },
  {
    id: 'ch6',
    chapter: 6,
    title: 'Heart of the Catacombs',
    desc: 'The Hauntking sits his bone throne in the deepest room. Bring the crown to Jarnvik.',
    type: 'boss',
    kind: 'hauntking',
    count: 1,
    rewardSilver: 1200,
    rewardItems: ['storm-crown'],
    rewardPotions: 10,
  },
  {
    id: 'ch7',
    chapter: 7,
    title: 'The Mountain Speaks',
    desc: 'Jotun Sentinels have awakened in the ice halls. Silence three of them.',
    type: 'kill',
    kind: 'jotun',
    count: 3,
    rewardSilver: 1800,
    rewardItems: ['ring-of-might'],
    rewardPotions: 10,
  },
  {
    id: 'ch8',
    chapter: 8,
    title: 'Fenrisbreaker',
    desc: 'The final saga: the wolf that hunts giants waits at the north hall. This is the climb.',
    type: 'boss',
    kind: 'fenrisbreaker',
    count: 1,
    rewardSilver: 2500,
    rewardItems: ['rune-frag', 'rune-frag', 'rune-frag'],
    rewardPotions: 15,
  },
  {
    id: 'ch9',
    chapter: 9,
    title: 'Graveholm Stirs',
    desc: 'The east catacomb wall cracked open — the Barrowfields beyond are crawling. Thin out the wights.',
    type: 'kill',
    kind: 'barrow-wight',
    count: 8,
    rewardSilver: 2200,
    rewardItems: ['allseer-helm'],
    rewardPotions: 15,
  },
  {
    id: 'ch10',
    chapter: 10,
    title: "The Barrow-King's Due",
    desc: "Every barrow has a king, and Graveholm's still collects taxes. End his reign.",
    type: 'boss',
    kind: 'barrow-king',
    count: 1,
    rewardSilver: 3200,
    rewardItems: ['freyja-tear'],
    rewardPotions: 20,
  },
]

export interface Contract {
  id: string
  title: string
  kind: string
  count: number
  rewardSilver: number
}

export const CONTRACTS: Contract[] = [
  { id: 'c-mossling', title: 'Pest Control', kind: 'mossling', count: 10, rewardSilver: 60 },
  { id: 'c-gloomcap', title: 'Spore Sweep', kind: 'gloomcap', count: 12, rewardSilver: 90 },
  { id: 'c-glimmermoth', title: 'Dust Harvest', kind: 'glimmermoth', count: 12, rewardSilver: 120 },
  { id: 'c-fenrir', title: 'Cull the Pack', kind: 'fenrir', count: 10, rewardSilver: 150 },
  { id: 'c-draugr', title: 'Rest for the Restless', kind: 'draugr', count: 10, rewardSilver: 300 },
  { id: 'c-rimefang', title: 'Winter Thinning', kind: 'rimefang', count: 10, rewardSilver: 400 },
  { id: 'c-acolyte', title: 'Extinguish the Choir', kind: 'acolyte', count: 8, rewardSilver: 500 },
  { id: 'c-bogtroll', title: 'Drain the Bog', kind: 'bogtroll', count: 6, rewardSilver: 450 },
  { id: 'c-barrow-wight', title: 'Graveyard Shift', kind: 'barrow-wight', count: 8, rewardSilver: 700 },
  { id: 'c-chorister', title: 'Funeral Interrupted', kind: 'chorister', count: 6, rewardSilver: 800 },
  { id: 'c-catacomb-guardian', title: 'Guardian of the Barrows', kind: 'catacomb-guardian', count: 3, rewardSilver: 900 },
  { id: 'c-bone-archer', title: 'Arrows of the Fallen', kind: 'bone-archer', count: 10, rewardSilver: 850 },
  { id: 'c-wight-hound', title: 'Put the Hounds Down', kind: 'wight-hound', count: 8, rewardSilver: 750 },
  { id: 'c-grave-shambler', title: 'Restless Dirt', kind: 'grave-shambler', count: 12, rewardSilver: 700 },
  { id: 'c-crypt-wisp', title: 'Mist Removal', kind: 'crypt-wisp', count: 10, rewardSilver: 820 },
]

export interface ActiveContract {
  id: string
  kind: string
  count: number
  progress: number
}

export interface QuestState {
  chapter: number // 1-based index into STORY; > STORY.length = all done
  progress: Record<string, number> // story kill counters
  active: ActiveContract | null
  daily?: { day: string; done: string[] } // dailies turned in today (resets on refresh)
}

export function emptyQuests(): QuestState {
  return { chapter: 1, progress: {}, active: null, daily: { day: todayKey(), done: [] } }
}


// ---------------------------------------------------------------- daily contracts

// deterministic per-day hash of a string
function dayHash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

export function todayKey(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// the 3 daily contracts for a given day — deterministic, rotates every day
export function dailyContractIds(dayKey = todayKey()): string[] {
  return [...CONTRACTS]
    .sort((a, b) => dayHash(dayKey + a.id) - dayHash(dayKey + b.id))
    .slice(0, 3)
    .map((c) => c.id)
}

// daily contracts pay 1.5x silver and +1 potion on top of the base reward
export const DAILY_REWARD_MULT = 1.5

// live countdown string to the next daily refresh (local midnight)
export function timeToRefresh(now = new Date()): string {
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  const s = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000))
  const hh = String(Math.floor(s / 3600)).padStart(2, '0')
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}
