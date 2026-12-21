export const SLUGS = {
  automatic: 'home-coffee-machines-best-fully-automatic',
  drip: 'home-coffee-machines-best-drip-filter',
  espresso: 'espresso-machines-home-baristas-ko',
} as const

export type Topic = keyof typeof SLUGS
export type Reference = { domain: string, title: string, url: string, models: string[] }

export interface Question {
  topic: Topic
  question: string
  week: string
  /** products is absent for unknown data and empty for an answer with no entities. */
  services: { name: string, links: number | null, products?: string[] }[]
  sources: Reference[]
  mentions: { name: string, count: number, trials: number }[]
  history?: {
    metric: 'rank' | 'models'
    weeks: string[]
    series: { name: string, values: (number | null)[] }[]
  }
  warnings: string[]
}
