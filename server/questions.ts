import { safeUrl } from '../src/data.ts'
import { COFFEE, SLUGS, type Category, type Question, type Reference, type Topic } from '../src/questions.ts'

type Row = Record<string, unknown>
const record = (x: unknown): x is Row => x !== null && typeof x === 'object' && !Array.isArray(x)
const text = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
const count = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0

function weeksEnding(week: string) {
  return [3, 2, 1, 0].map(offset => new Date(Date.parse(week) - offset * 7 * 86_400_000).toISOString().slice(0, 10))
}

function matches(value: unknown, topic: Topic, expected: Category): value is Row & { question: Row } {
  if (!record(value) || !record(value.meta) || value.meta.language !== 'ko' ||
      value.meta.scope !== 'national' || !record(value.question)) return false
  const { slug, region_id, categories, category } = value.question
  return expected.topics.includes(topic) && slug === SLUGS[topic] && region_id == null &&
    // History only guarantees a slug. Results can belong to several categories.
    (categories === undefined || (Array.isArray(categories) && categories.every(text) &&
      categories.includes(expected.key))) &&
    (category === undefined || (record(category) ? category.key : category) === expected.key)
}

function entityNames(rows: unknown) {
  const names = new Map<string, string>()
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (record(row) && text(row.id) && text(row.name)) names.set(row.id, row.name.trim())
    }
  }
  return names
}

// Each (entity, model) cell has its own denominator. Never count a model's
// trials twice, or fill a missing cell with zero mentions.
function fourWeekMentions(data: Row, week: string, models: Map<string, string>): Question['mentions'] {
  const window = data.cells_4w
  if (!record(window) || window.to_week !== week || window.from_week !== weeksEnding(week)[0] ||
      !Array.isArray(window.cells)) return []
  const names = entityNames(data.entities)
  const trials = new Map<string, number>()
  const byEntity = new Map<string, Map<string, number>>()
  for (const cell of window.cells) {
    if (!record(cell) || !text(cell.entity_id) || !text(cell.model_id) ||
        !count(cell.mentions) || !count(cell.trials) || cell.mentions > cell.trials) return []
    const { entity_id: id, model_id: model } = cell
    const mentions = byEntity.get(id) ?? new Map<string, number>()
    if (mentions.has(model) || (trials.has(model) && trials.get(model) !== cell.trials)) return []
    trials.set(model, cell.trials)
    mentions.set(model, cell.mentions)
    byEntity.set(id, mentions)
  }
  if ([...models.keys()].some(id => !trials.has(id))) return []
  const total = [...trials.values()].reduce((a, b) => a + b, 0)
  if (!total || !count(total)) return []
  const rows: Question['mentions'] = []
  for (const [id, cells] of byEntity) {
    const name = names.get(id)
    if (!name || cells.size !== trials.size) continue
    const mentions = [...cells.values()].reduce((a, b) => a + b, 0)
    if (mentions > 0) rows.push({ name, count: mentions, trials: total })
  }
  return rows.sort((a, b) => b.count - a.count).slice(0, 5)
}

interface Site {
  services: Set<string>
  pages: Map<string, { title: string, models: Set<string> }>
}

function addCitation(sites: Map<string, Site>, citation: unknown, service: string) {
  if (!record(citation) || !text(citation.domain) || !text(citation.url)) return false
  const domain = citation.domain.trim().toLowerCase()
  const url = safeUrl(citation.url, domain)
  if (!url) return false
  const site: Site = sites.get(domain) ?? { services: new Set(), pages: new Map() }
  const title = text(citation.title) ? citation.title.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim() : ''
  const label = title && title.toLowerCase() !== domain && !/^https?:\/\//i.test(title) ? title : domain
  const page = site.pages.get(url) ?? { title: label, models: new Set<string>() }
  if (page.title === domain) page.title = label
  page.models.add(service)
  site.pages.set(url, page)
  site.services.add(service)
  sites.set(domain, site)
  return true
}

function representatives(sites: Map<string, Site>): Reference[] {
  const ordered = [...sites].map(([domain, site]) => {
    const [url, page] = [...site.pages].sort(([, a], [, b]) =>
      b.models.size - a.models.size || Number(a.title === domain) - Number(b.title === domain))[0]
    return { domain, url, title: page.title, models: [...site.services] }
  }).sort((a, b) => b.models.length - a.models.length ||
    Number(a.title === a.domain) - Number(b.title === b.domain))

  // Break ties by the stable display order. Once all services are covered,
  // fill remaining slots in that same order.
  const selected = new Set<Reference>()
  const covered = new Set<string>()
  while (selected.size < Math.min(8, ordered.length)) {
    let best: Reference | undefined
    let gain = -1
    for (const site of ordered) {
      if (selected.has(site)) continue
      const added = site.models.filter(name => !covered.has(name)).length
      if (added > gain) {
        best = site
        gain = added
      }
    }
    if (!best) break
    selected.add(best)
    for (const name of best.models) covered.add(name)
  }
  return ordered.filter(site => selected.has(site))
}

function rankedProducts(entities: unknown): string[] | undefined {
  if (!Array.isArray(entities)) return undefined
  if (!entities.length) return []
  const entries: { rank: number, name: string }[] = []
  for (const row of entities) {
    if (!record(row) || row.role !== 'answer' || !count(row.rank) || !text(row.name)) continue
    entries.push({ rank: row.rank, name: row.name.trim() })
  }
  if (!entries.length) return undefined
  const names = entries.sort((a, b) => a.rank - b.rank).map(row => row.name)
  return [...new Set(names)].slice(0, 3)
}

/** Project explicit fields only. Raw answers never enter the snapshot or cache. */
export function readQuestion(data: unknown, topic: Topic, week: string, category = COFFEE) {
  if (!matches(data, topic, category) || data.week_start !== week || !text(data.question.text) ||
      !Array.isArray(data.models) || !Array.isArray(data.responses)) return null
  const models = new Map<string, string>()
  for (const model of data.models) {
    if (!record(model) || !text(model.model_id) || !text(model.name) || models.has(model.model_id)) return null
    models.set(model.model_id, model.name.trim())
  }
  if (new Set(models.values()).size !== models.size) return null

  const sites = new Map<string, Site>()
  const responses = new Map<string, Question['services'][number]>()
  let excluded = false
  for (const row of data.responses) {
    if (!record(row) || row.week_start !== week || !text(row.model_id) || responses.has(row.model_id)) return null
    const service = models.get(row.model_id)
    if (!service) return null
    if (row.status !== 'ok' || !Array.isArray(row.citations)) {
      responses.set(row.model_id, { name: service, links: null })
      continue
    }
    // Keep GenRank's reported citation count, even when a URL cannot be offered.
    const products = rankedProducts(row.entities)
    responses.set(row.model_id, {
      name: service, links: row.citations.length,
      ...(products !== undefined && { products }),
    })
    for (const citation of row.citations) {
      if (!addCitation(sites, citation, service)) excluded = true
    }
  }
  // A valid edition with no usable links is distinct from a malformed response.
  if (!sites.size) return undefined
  const services = [...models].map(([id, name]) => responses.get(id) ?? { name, links: null })
  const mentions = fourWeekMentions(data, week, models)
  const sources = representatives(sites)
  const warnings: string[] = []
  if (sites.size > sources.length) warnings.push(`원문을 열 수 있는 ${sites.size}개 사이트 중 ${sources.length}곳을 표시합니다.`)
  if (services.some(s => s.links === null)) warnings.push('일부 AI의 답변을 확인하지 못했습니다.')
  if (excluded) warnings.push('원문 목록에서 주소나 도메인을 확인할 수 없는 링크를 제외했습니다.')
  if (!mentions.length) warnings.push('4주간 언급 수와 측정 횟수를 확인할 수 없습니다.')
  const question: Question = {
    topic, question: data.question.text.trim(), week, services,
    sources, mentions, warnings,
  }
  return { question, modelIds: [...models.keys()] }
}

type ModelPoints = Map<string, boolean>

export function readHistory(data: unknown, topic: Topic, week: string, category = COFFEE) {
  if (!matches(data, topic, category) || !Array.isArray(data.points)) return null
  const weeks = weeksEnding(week)
  const names = entityNames(data.entities)
  const matrix = new Map<string, Map<string, ModelPoints>>()
  const panels = new Map<string, Set<string>>()
  for (const point of data.points) {
    if (!record(point) || !text(point.week_start)) return null
    const start = point.week_start
    // Ignore newer, unfinished editions and historical cross-model rank rows.
    if (!weeks.includes(start) || point.model_id === null) continue
    if (!text(point.model_id) || !text(point.entity_id) || typeof point.mentioned !== 'boolean') return null
    const panel = panels.get(start) ?? new Set<string>()
    panel.add(point.model_id)
    panels.set(start, panel)
    const series = matrix.get(point.entity_id) ?? new Map<string, ModelPoints>()
    const models = series.get(start) ?? new Map<string, boolean>()
    if (models.has(point.model_id) && models.get(point.model_id) !== point.mentioned) return null
    models.set(point.model_id, point.mentioned)
    series.set(start, models)
    matrix.set(point.entity_id, series)
  }
  return { weeks, names, matrix, panels }
}

export function withHistory(
  result: NonNullable<ReturnType<typeof readQuestion>>,
  history: ReturnType<typeof readHistory>,
  completed: Set<string>,
): Question {
  const { question, modelIds } = result
  const unavailable = {
    ...question, warnings: [...question.warnings, '비교 가능한 주별 AI 언급 추이를 확인할 수 없습니다.'],
  }
  // A failed answer in this edition cannot count as an observed non-mention.
  if (!history || question.services.some(service => service.links === null)) return unavailable
  const { weeks, names, matrix, panels } = history
  const series: { name: string, values: (number | null)[], total: number }[] = []
  for (const [id, rows] of matrix) {
    const name = names.get(id)
    if (!name) continue
    const values = weeks.map(start => {
      const models = rows.get(start)
      if (!completed.has(start) || panels.get(start)?.size !== modelIds.length ||
          !models || modelIds.some(model => !models.has(model))) return null
      return [...models.values()].filter(Boolean).length
    })
    const known = values.filter(v => v !== null)
    if (values.at(-1) === null || known.length < 2 || !known.some(Boolean)) continue
    series.push({ name, values, total: known.reduce((a, b) => a + b, 0) })
  }
  if (!series.length) return unavailable
  const best = series.sort((a, b) => b.total - a.total).slice(0, 3)
  const first = weeks.findIndex((_, i) => best.some(row => row.values[i] !== null))
  const warnings = [...question.warnings]
  if (first > 0 || best.some(row => row.values.includes(null))) {
    warnings.push('측정 모델이나 자료가 달라 비교하기 어려운 주는 추이에서 제외했습니다.')
  }
  return {
    ...question, warnings,
    history: {
      metric: 'models', weeks: weeks.slice(first),
      series: best.map(({ name, values }) => ({ name, values: values.slice(first) })),
    },
  }
}
