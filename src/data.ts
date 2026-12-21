import { COFFEE, SLUGS, type Category, type Question } from './questions.ts'

export function categoryUrl(category: Category) {
  return `https://www.genrank.com/ko-kr/c/${category.key}`
}

export const CATEGORY_KEY = COFFEE.key
export const CATEGORY_URL = categoryUrl(COFFEE)

export interface Source {
  domain: string
  title: string
  url: string
  /** Week in which the selected article was cited. */
  week: string
  /** API: distinct answers citing the domain. Sample: public top-10 rank. */
  previous: number | null
  current: number | null
  kind: 'new' | 'decreased' | 'increased' | 'missing' | 'unchanged'
}

export interface Comparison {
  category: string
  sourceUrl: string
  previousWeek: string
  currentWeek: string
  warnings: string[]
  sources: Source[]
  questions?: Question[]
  mode: 'api' | 'sample'
  fetchedAt: string
}

/** Only offer public HTTPS links whose host matches the attributed domain. */
export function safeUrl(url: string, domain: string): string | null {
  if (typeof url !== 'string' || typeof domain !== 'string' || url.length > 4096 ||
      !/^https:\/\//i.test(url) || /[\s\\\p{Cc}\p{Cf}]/u.test(url)) return null

  try {
    const parsed = new URL(url)
    const host = parsed.hostname
    const site = domain.toLowerCase()
    const publicName = /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z][a-z\d-]{1,62}$/
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port ||
        !publicName.test(site) || !publicName.test(host) ||
        /\.(localhost|internal|local|lan|home|onion)$/.test(host) ||
        (host !== site && !host.endsWith('.' + site))) return null
    return parsed.href
  } catch {
    return null
  }
}

function isWeek(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return date.getUTCDay() === 0 && date.toISOString().startsWith(value)
}

function validSource(value: unknown, mode: Comparison['mode'], previousWeek: string, currentWeek: string): value is Source {
  if (!value || typeof value !== 'object') return false
  const { domain, url, title, previous, current, week, kind } = value as Partial<Source>
  if (typeof title !== 'string' || !title.trim() ||
      typeof domain !== 'string' || typeof url !== 'string' || !safeUrl(url, domain)) return false

  const metric = (n: unknown): n is number | null => n === null ||
    (typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && (mode === 'api' || n <= 10))
  if (!metric(previous) || !metric(current)) return false
  if (week !== (current === null ? previousWeek : currentWeek)) return false
  if (previous === null) return current !== null && kind === 'new'
  if (current === null) return kind === 'missing'
  if (previous === current) return kind === 'unchanged'
  // A lower rank number means a rise, while a lower answer count means a drop.
  const increased = mode === 'sample' ? current < previous : current > previous
  return kind === (increased ? 'increased' : 'decreased')
}

const label = (s: unknown): s is string => typeof s === 'string' && !!s.trim()
const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0

function validQuestion(q: Question, week: string, mode: Comparison['mode']): boolean {
  if (!q || !label(q.topic) || !Object.hasOwn(SLUGS, q.topic) || q.week !== week || !label(q.question) ||
      !Array.isArray(q.services) || !q.services.length || !Array.isArray(q.warnings) || !q.warnings.every(label) ||
      !Array.isArray(q.sources) || !q.sources.length || !Array.isArray(q.mentions)) return false

  const services = new Map<string, number | null>()
  for (const row of q.services) {
    if (!row || !label(row.name) || services.has(row.name) || !(row.links === null || count(row.links))) return false
    const { products } = row
    if (products !== undefined && (row.links === null || !Array.isArray(products) || products.length > 3 ||
        !products.every(name => label(name) && name === name.trim()) ||
        new Set(products).size !== products.length)) return false
    services.set(row.name, row.links)
  }
  const domains = new Set<string>()
  for (const source of q.sources) {
    if (!source || !label(source.title) || !safeUrl(source.url, source.domain) ||
        domains.has(source.domain.toLowerCase()) || !Array.isArray(source.models) || !source.models.length ||
        source.models.some(name => !services.get(name)) || new Set(source.models).size !== source.models.length) return false
    domains.add(source.domain.toLowerCase())
  }
  for (const row of q.mentions) {
    if (!row || !label(row.name) || !count(row.count) || !count(row.trials) ||
        row.trials === 0 || row.count > row.trials) return false
  }
  if (q.history === undefined) return true
  if (!q.history) return false
  const { weeks, series, metric } = q.history
  return metric === (mode === 'sample' ? 'rank' : 'models') &&
    Array.isArray(weeks) && weeks.length >= 2 && weeks.length <= 4 && weeks.at(-1) === week &&
    weeks.every((date, i) => isWeek(date) && (!i || Date.parse(date) - Date.parse(weeks[i - 1]) === 604_800_000)) &&
    Array.isArray(series) && series.length > 0 && series.every(row => row && label(row.name) &&
      Array.isArray(row.values) && row.values.length === weeks.length &&
      row.values.every(v => v === null || (count(v) && (metric === 'rank' ? v > 0 : v <= services.size))))
}

/** Validate the entire snapshot before React renders any source or enables selection. */
export function validateComparison(input: unknown, expected: Category = COFFEE): Comparison {
  const value = input as Partial<Comparison> | null
  if (!value || !Array.isArray(value.sources) || !value.sources.length) {
    throw Error('검수할 수 있는 원문이 없습니다.')
  }
  const { mode, sourceUrl, category, previousWeek, currentWeek, fetchedAt, warnings, sources } = value
  const domains = new Set<string>()
  if (sourceUrl !== categoryUrl(expected) || category !== expected.name ||
      (mode === 'sample' && expected.key !== COFFEE.key) || (mode !== 'sample' && mode !== 'api') ||
      !isWeek(previousWeek) || !isWeek(currentWeek) || currentWeek <= previousWeek ||
      typeof fetchedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}(T.*Z)?$/.test(fetchedAt) ||
      !Number.isFinite(Date.parse(fetchedAt)) || !new Date(fetchedAt).toISOString().startsWith(fetchedAt.slice(0, 10)) ||
      !Array.isArray(warnings) || warnings.some(warning => typeof warning !== 'string')) {
    throw Error('출처 또는 측정 주를 확인할 수 없습니다.')
  }
  for (const source of sources) {
    if (!validSource(source, mode, previousWeek, currentWeek) || domains.has(source.domain.toLowerCase())) {
      throw Error('원문 또는 인용 변화를 확인할 수 없습니다.')
    }
    domains.add(source.domain.toLowerCase())
  }
  const { questions } = value
  if (questions !== undefined && (!Array.isArray(questions) ||
      questions.some(q => !validQuestion(q, currentWeek, mode) || !expected.topics.includes(q.topic)) ||
      new Set(questions.map(q => q.topic)).size !== questions.length)) {
    throw Error('질문별 인용 자료와 측정 주를 확인할 수 없습니다.')
  }
  return { mode, category, sourceUrl, previousWeek, currentWeek, fetchedAt, warnings, sources,
    ...(questions && { questions }) }
}
