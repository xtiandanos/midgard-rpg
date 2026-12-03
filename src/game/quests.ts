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
  { id: 'c-fenrir', title: 'Cull the Pack', kind: 'fenrir', count: 10, rewardSilver: 150 },
  { id: 'c-draugr', title: 'Rest for the Restless', kind: 'draugr', count: 10, rewardSilver: 300 },
  { id: 'c-rimefang', title: 'Winter Thinning', kind: 'rimefang', count: 10, rewardSilver: 400 },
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
