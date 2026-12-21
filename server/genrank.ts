import { categoryUrl, safeUrl, type Comparison, type Source } from '../src/data.ts'
import { CATEGORIES, COFFEE, SLUGS, TOPIC_LABELS, type Category, type Topic, type Question } from '../src/questions.ts'
import { readHistory, readQuestion, withHistory } from './questions.ts'

const API = 'https://www.genrank.com/api/v2'
const HOUR = 3_600_000

export class GenRankError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function invalid(): never {
  throw new GenRankError(502, 'GenRank 응답을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.')
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isSunday(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return date.getUTCDay() === 0 && date.toISOString().startsWith(value)
}

function nationalIndex(value: unknown): value is Record<string, unknown> {
  return record(value) && record(value.meta) && value.meta.language === 'ko' &&
    value.meta.scope === 'national'
}

function completedWeeks(payload: unknown) {
  if (!nationalIndex(payload) || !Array.isArray(payload.runs)) invalid()
  const weeks = new Set<string>()
  for (const run of payload.runs) {
    if (!record(run)) invalid()
    if (run.status !== 'completed' || run.scope !== 'national' ||
        (run.language !== 'ko' && run.language !== null)) continue
    if (!isSunday(run.week_start)) invalid()
    weeks.add(run.week_start)
  }
  const [current, previous] = [...weeks].sort().reverse()
  if (!previous || !current) {
    throw new GenRankError(422, '완료된 한국어 전국 측정 주가 두 개 미만이라 비교할 수 없습니다.')
  }
  return { previous, current, completed: weeks }
}

interface Domain {
  responses: number
  page: { url: string, title: string } | null
}

interface Week {
  start: string
  version: string | null
  domains: Map<string, Domain>
  models: Set<string>
  warnings: string[]
}

function representativePage(urls: unknown, domain: string): Domain['page'] {
  if (!Array.isArray(urls)) return null
  for (const item of urls) {
    if (!record(item) || typeof item.url !== 'string') continue
    const url = safeUrl(item.url, domain)
    if (!url) continue
    const label = typeof item.title === 'string'
      ? item.title.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim() : ''
    return { url, title: label || domain }
  }
  return null
}

function readWeek(payload: unknown, start: string, category: Category): Week {
  if (!nationalIndex(payload) || !record(payload.meta) ||
      !record(payload.category) || payload.category.key !== category.key ||
      !Array.isArray(payload.weeks) || !Array.isArray(payload.domains)) invalid()
  if (payload.week_start !== start || !payload.weeks.includes(start) || !payload.domains.length) {
    throw new GenRankError(422, `${start} 측정 주의 ${category.name} 인용 자료가 없어 비교를 멈췄습니다.`)
  }

  const models = new Set<string>()
  const warnings: string[] = []
  const incomplete: string[] = []
  if (Array.isArray(payload.answers)) {
    for (const row of payload.answers) {
      if (!record(row) || typeof row.model_id !== 'string' || !count(row.asked) ||
          !count(row.answers) || !count(row.cited_answers) ||
          row.answers > row.asked || row.cited_answers > row.answers) invalid()
      models.add(row.model_id)
      if (!row.cited_answers || row.answers < row.asked) incomplete.push(row.model_id)
    }
  }
  if (!models.size) warnings.push(`${start} 모델별 응답 정보가 없습니다.`)
  if (incomplete.length) {
    warnings.push(`${start} 일부 질문에 답변이 없거나 출처를 인용하지 않은 모델이 있습니다 (${incomplete.join(', ')}).`)
  }

  const domains = new Map<string, Domain>()
  for (const row of payload.domains) {
    if (!record(row) || typeof row.domain !== 'string' || !row.domain.trim() ||
        !count(row.responses) || !row.responses) invalid()
    const domain = row.domain.trim().toLowerCase()
    if (domains.has(domain)) invalid()
    domains.set(domain, { responses: row.responses, page: representativePage(row.urls, domain) })
  }
  const version = payload.meta.methodology_version
  return { start, version: typeof version === 'string' ? version : null, domains, models, warnings }
}

const order = { new: 0, decreased: 1, missing: 2, increased: 3, unchanged: 4 }

function compare(category: Category, previous: Week, current: Week, fetchedAt: string): Comparison {
  const warnings = [...previous.warnings, ...current.warnings]
  if (previous.version && current.version &&
      previous.version.split('.')[0] !== current.version.split('.')[0]) {
    throw new GenRankError(422, '두 주의 GenRank 측정 방법이 달라 비교를 멈췄습니다.')
  }
  if (Date.parse(current.start) - Date.parse(previous.start) !== 7 * 24 * HOUR) {
    warnings.push('두 측정 주 사이에 완료된 자료가 없는 주가 있습니다.')
  }
  if (previous.models.size !== current.models.size ||
      [...previous.models].some(model => !current.models.has(model))) {
    warnings.push('두 주의 측정 모델 구성이 달라 인용 답변 수가 달라질 수 있습니다.')
  }
  const sources: Source[] = []
  const domains = new Set([...current.domains.keys(), ...previous.domains.keys()])
  for (const domain of domains) {
    const before = previous.domains.get(domain)
    const after = current.domains.get(domain)
    // Keep counts even when no usable page exists. Otherwise a filtered URL
    // could falsely turn a returning domain into a first appearance.
    const page = (after ?? before)?.page
    if (!page) continue
    const kind = !before ? 'new' : !after ? 'missing' :
      before.responses > after.responses ? 'decreased' :
      before.responses < after.responses ? 'increased' : 'unchanged'
    sources.push({
      ...page, kind, domain, week: after ? current.start : previous.start,
      previous: before?.responses ?? null, current: after?.responses ?? null,
    })
  }
  if (!sources.length) {
    throw new GenRankError(422, '두 주에서 검수할 수 있는 원문 링크를 찾지 못했습니다.')
  }
  if (domains.size > sources.length) {
    warnings.push(`확인 가능한 HTTPS 원문이 없는 출처 ${domains.size - sources.length}곳을 제외했습니다.`)
  }
  warnings.push('주별 상위 50개 도메인 기준입니다. 목록 밖의 인용 횟수는 알 수 없습니다.')
  sources.sort((a, b) => order[a.kind] - order[b.kind])
  return {
    mode: 'api', category: category.name, sourceUrl: categoryUrl(category), fetchedAt,
    previousWeek: previous.start, currentWeek: current.start, sources, warnings,
  }
}

export type Report = Comparison & { unavailable?: string[] }

interface Options {
  wait?: (ms: number) => Promise<void>
  published?: (category: Category) => Promise<Report | undefined>
}

function remaining(response: Response, header: string) {
  const value = response.headers.get(header)
  return value && /^\d+$/.test(value) ? Number(value) : Infinity
}

function limited() {
  return new GenRankError(429, 'GenRank 요청 한도에 도달했습니다. 나중에 다시 시도해 주세요.')
}

// A single server process shares pending reads and a short-lived run index.
// Cache completed weeks independently so one new week needs one fresh read.
export function createGenRankClient(apiKey: string, request = fetch, now = Date.now, options: Options = {}) {
  const cache = new Map<string, { expires: number, promise: Promise<unknown> }>()
  let retryAt = 0
  let resetAt = 0
  let minute = Infinity
  let quota = Infinity
  const calls: number[] = []

  async function read(path: string): Promise<unknown> {
    // Reserve before awaiting fetch. Simultaneous question reads share the
    // budget and recheck it after waking, even if a whole batch was waiting.
    while (true) {
      const time = now()
      while (calls.length && calls[0] <= time - 60_000) calls.shift()
      if (time >= resetAt) minute = Infinity
      const until = Math.max(retryAt, minute <= 0 ? resetAt : 0, calls.length >= 10 ? calls[0] + 60_000 : 0)
      if (quota <= 0) throw limited()
      if (until <= time) {
        calls.push(time)
        minute--
        quota--
        break
      }
      // A build can wait for a minute window. Never block an interactive
      // request or sleep through the daily/monthly quota reset in CI.
      if (!options.wait || until - time > 61_000) throw limited()
      await options.wait(until - time + 1000)
    }
    try {
      const response = await request(API + path, {
        headers: { Authorization: `Bearer ${apiKey}` }, redirect: 'error',
        signal: AbortSignal.timeout(8_000),
      })
      if (options.wait) {
        quota = Math.min(quota, remaining(response, 'X-Quota-Remaining'), remaining(response, 'X-Quota-Month-Remaining'))
        minute = Math.min(minute, remaining(response, 'X-RateLimit-Remaining'))
        const reset = remaining(response, 'X-RateLimit-Reset') * 1000
        resetAt = reset > now() && reset <= now() + 61_000 ? reset : now() + 60_000
      }
      if (response.status === 429 || response.status === 503) {
        const seconds = Number(response.headers.get('Retry-After')) || (response.status === 429 ? 60 : 0)
        retryAt = Math.max(retryAt, now() + 1000 * seconds)
        if (response.status === 429) throw limited()
      }
      if (response.status === 401 || response.status === 403) {
        throw new GenRankError(503, '서버의 GenRank API 인증 설정을 확인해 주세요.')
      }
      if (response.status === 404) {
        throw new GenRankError(422, '요청한 측정 주 또는 카테고리 자료가 없습니다.')
      }
      if (response.headers.has('X-GenRank-Stale')) {
        throw new GenRankError(503, 'GenRank가 이전 저장본을 반환해 최신 측정을 확인할 수 없습니다.')
      }
      if (!response.ok) invalid()
      return await response.json()
    } catch (error) {
      if (error instanceof GenRankError) throw error
      throw new GenRankError(502, 'GenRank 측정 자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')
    }
  }

  function cached<T>(path: string, ttl: number, parse: (payload: unknown) => T, key = path): Promise<T> {
    const time = now()
    for (const [id, entry] of cache) if (entry.expires <= time) cache.delete(id)
    const existing = cache.get(key)
    if (existing) return existing.promise as Promise<T>
    const promise = read(path).then(parse).catch(error => {
      cache.delete(key)
      throw error
    })
    cache.set(key, { expires: time + ttl, promise })
    return promise
  }

  function week(category: Category, start: string) {
    const path = `/categories/${category.key}/citations?language=ko&week=${start}&limit=50&urls=3`
    return cached(path, 24 * HOUR, payload => readWeek(payload, start, category))
  }

  async function question(category: Category, topic: Topic, start: string, completed: Set<string>) {
    const route = `/questions/${SLUGS[topic]}`
    const results = `${route}/results?language=ko&week=${start}`
    const history = `${route}/history?language=ko&weeks=5`
    const [result, trend] = await Promise.allSettled([
      cached(results, 24 * HOUR, data => readQuestion(data, topic, start, category), `${category.key}:${results}`),
      // History has no week parameter. Never reuse it across completed editions.
      cached(history, 24 * HOUR, data => readHistory(data, topic, start, category), `${category.key}:${start}:${history}`),
    ])
    if (result.status === 'rejected') {
      return result.reason instanceof GenRankError && result.reason.status === 422 ? undefined : null
    }
    if (!result.value) return result.value
    return withHistory(result.value, trend.status === 'fulfilled' ? trend.value : null, completed)
  }

  return async (input: Category = COFFEE): Promise<Report> => {
    if (!apiKey.trim()) throw new GenRankError(503, '서버에 GenRank API 키가 설정되지 않았습니다.')
    const category = CATEGORIES.find(item => item.key === input.key)
    if (!category) throw new GenRankError(422, '지원하지 않는 카테고리입니다.')
    const { previous: older, current: newer, completed, fetchedAt } = await cached(
      '/runs?language=ko&scope=national&weeks=26', 2 * HOUR,
      payload => ({ ...completedWeeks(payload), fetchedAt: new Date(now()).toISOString() }),
    )
    const published = await options.published?.(category)
    if (published?.mode === 'api' && published.previousWeek === older && published.currentWeek === newer) {
      return { ...published, fetchedAt }
    }
    const [previous, current] = await Promise.all([week(category, older), week(category, newer)])
    const comparison = compare(category, previous, current, fetchedAt)
    const { topics } = category
    const results = await Promise.all(topics.map(topic => question(category, topic, newer, completed)))
    const questions: Question[] = []
    const unavailable: string[] = []
    results.forEach((result, index) => {
      if (result) questions.push(result)
      else {
        const topic = topics[index]
        comparison.warnings.push(`${TOPIC_LABELS[topic]} 질문의 답변과 원문을 확인할 수 없습니다.`)
        // A confirmed absence can be reused for this edition. Network failures
        // and malformed results remain retryable in the next build.
        if (result === undefined) unavailable.push(SLUGS[topic])
      }
    })
    return { ...comparison, ...(questions.length && { questions }), ...(unavailable.length && { unavailable }) }
  }
}

let client: ReturnType<typeof createGenRankClient> | undefined
let configuredKey: string | undefined

export function getComparison(apiKey: string, category = COFFEE): Promise<Comparison> {
  if (!client || configuredKey !== apiKey) {
    client = createGenRankClient(apiKey)
    configuredKey = apiKey
  }
  return client(category)
}
