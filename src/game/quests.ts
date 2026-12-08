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
}

export function emptyQuests(): QuestState {
  return { chapter: 1, progress: {}, active: null }
}
