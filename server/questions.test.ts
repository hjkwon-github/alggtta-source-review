import assert from 'node:assert/strict'
import test from 'node:test'
import { CATEGORY_KEY, validateComparison } from '../src/data'
import { SLUGS } from '../src/questions'
import { createGenRankClient } from './genrank'
import { readHistory, readQuestion, withHistory } from './questions'

const weeks = ['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20']
const week = weeks[3]
const meta = { language: 'ko', scope: 'national', methodology_version: '7.2' }
const models = [{ model_id: 'a', name: 'Alpha' }, { model_id: 'b', name: 'Beta' }]
const entities = [{ id: 'e', name: '커피머신' }]
const page = { domain: 'beans.kr', title: '원문', url: 'https://beans.kr/review' }
const question = (slug: string) => ({ slug, text: '질문', region_id: null })
const payload = (slug: string = SLUGS.drip) => ({
  meta, question: question(slug), week_start: week, models, entities,
  responses: models.map(({ model_id }, i) => ({
    model_id, week_start: week, status: 'ok', response_text: 'private answer',
    citations: i ? [page] : [
      { ...page, url: 'https://beans.kr/other' }, page, { ...page, url: 'http://beans.kr/about' },
      { ...page, url: 'https://unrelated.kr/' },
    ],
  })),
  cells_4w: {
    from_week: weeks[0], to_week: week,
    cells: models.map(({ model_id }, i) => ({ model_id, trials: 4, mentions: i + 1, entity_id: 'e' })),
  },
})

const history = (slug: string = SLUGS.drip) => ({
  meta, question: question(slug), entities,
  points: weeks.flatMap((week_start, i) => models.map(({ model_id }, m) => ({
    week_start, model_id, entity_id: 'e', mentioned: i > m, rank: 14,
  }))),
})

test('question links preserve answer totals and match a single safe page to a domain', () => {
  const source = payload()
  const result = readQuestion(source, 'drip', week)!
  assert.deepEqual(result.question.services, [{ name: 'Alpha', links: 4 }, { name: 'Beta', links: 1 }])
  assert.deepEqual(result.question.sources, [{ ...page, models: ['Alpha', 'Beta'] }])
  assert.deepEqual(result.question.mentions, [{ name: '커피머신', count: 3, trials: 8 }])
  assert.match(result.question.warnings.join(), /제외/)
  assert.doesNotMatch(JSON.stringify(result), /private answer|unrelated.kr|http:/)
  assert.equal(readQuestion(source, 'espresso', week), null)
  assert.equal(readQuestion(source, 'drip', weeks[0]), null)
  assert.equal(readQuestion({ ...source, meta: { ...meta, scope: 'regional' } }, 'drip', week), null)
  source.responses[1].week_start = weeks[1]
  assert.equal(readQuestion(source, 'drip', week), null)
})

test('successful answers expose at most three distinct products in rank order and no raw answer data', () => {
  const data = payload()
  const item = (name: string, rank: number, role = 'answer') => ({
    id: 'private-id', slug: 'private-slug', role, rank, name,
  })
  const entities = [
    item('제외', 1, 'context'), item('잘못된 순위', 1.5), item('  ', 1),
    item('D', 5), item(' B ', 3), item('A', 1), item('A', 2), item('C', 4),
  ]
  const responses = [{ ...data.responses[0], entities }, { ...data.responses[1], citations: [], entities: [] }]
  const result = readQuestion({ ...data, responses }, 'drip', week)!
  assert.deepEqual(result.question.services, [
    { name: 'Alpha', links: 4, products: ['A', 'B', 'C'] },
    { name: 'Beta', links: 0, products: [] },
  ])
  assert.doesNotMatch(JSON.stringify(result), /private answer|private-id|private-slug/)
})

test('failed, missing and malformed product data remain unknown', () => {
  const data = payload()
  const valid = [{ name: 'A', rank: 1, role: 'answer' }]
  for (const change of [
    { status: 'failed', entities: valid }, { status: 'empty', entities: [] }, {},
    { entities: null }, { entities: 'A' }, { entities: [{ ...valid[0], rank: '1' }] },
  ]) {
    const responses = [data.responses[0], { ...data.responses[1], ...change }]
    const result = readQuestion({ ...data, responses }, 'drip', week)!
    assert.ok(!Object.hasOwn(result.question.services[1], 'products'))
  }
})

test('eight sites cover late services and break ties by breadth, title and input order', () => {
  const item = (domain: string, title = '머신 가이드') => ({ domain, title, url: `https://${domain}/article` })
  const common = item('common.kr')
  const hiddenTitle = item('shared.kr', '')
  const singles = Array.from({ length: 8 }, (_, i) => item(`first${i}.kr`))
  const data = payload()
  data.models = [...models, { model_id: 'naver', name: '네이버' }]
  data.responses[0].citations = [
    item('untitled.kr', ''), hiddenTitle, common, ...singles,
    { ...item('first0.kr'), url: 'https://first0.kr/another' },
  ]
  data.responses[1].citations = [item('shared.kr', '공동 인용'), common]
  data.responses.push({
    ...data.responses[0], model_id: 'naver',
    citations: [item('bare.kr', ''), item('late.kr', '네이버 원문'), item('last.kr')],
  })
  const { sources, warnings } = readQuestion(data, 'drip', week)!.question
  assert.deepEqual(sources.map(row => row.domain), [
    'shared.kr', 'common.kr', 'first0.kr', 'first1.kr', 'first2.kr', 'first3.kr', 'first4.kr', 'late.kr',
  ])
  assert.equal(sources[0].title, '공동 인용')
  assert.deepEqual(sources.at(-1)?.models, ['네이버'])
  assert.ok(warnings.includes('원문을 열 수 있는 14개 사이트 중 8곳을 표시합니다.'))
})

test('partial responses distinguish a failed model from zero citations, invalid cells omit mentions', () => {
  const data = payload()
  data.responses[1].status = 'failed'
  data.cells_4w.cells.pop()
  const result = readQuestion(data, 'drip', week)!.question
  assert.equal(result.services[1].links, null)
  assert.deepEqual(result.sources[0].models, ['Alpha'])
  assert.deepEqual(result.mentions, [])
  assert.match(result.warnings.join(), /4주간/)
  const trend = readHistory(history(), 'drip', week)
  assert.equal(withHistory(readQuestion(data, 'drip', week)!, trend, new Set(weeks)).history, undefined)
  data.responses[1].status = 'ok'
  data.responses[1].citations = []
  assert.equal(readQuestion(data, 'drip', week)!.question.services[1].links, 0)
  for (const cells of [
    [...payload().cells_4w.cells, payload().cells_4w.cells[0]],
    payload().cells_4w.cells.map(cell => ({ ...cell, trials: 0 })),
    payload().cells_4w.cells.map(cell => ({ ...cell, mentions: 5 })),
  ]) {
    data.cells_4w.cells = cells
    assert.deepEqual(readQuestion(data, 'drip', week)!.question.mentions, [])
  }
})

test('history counts distinct mentioning models, keeping unknown values and excluding unfinished weeks', () => {
  const result = readQuestion(payload(), 'drip', week)!
  const data = history()
  const point = data.points[2]
  const points = [...data.points, point, { ...point, model_id: null }, { ...point, week_start: '2026-12-27' }]
  const trend = readHistory({ ...data, points }, 'drip', week)
  const full = withHistory(result, trend, new Set(weeks))
  assert.deepEqual(full.history, {
    metric: 'models', weeks, series: [{ name: '커피머신', values: [0, 1, 2, 2] }],
  })
  const partlyCompleted = withHistory(result, trend, new Set([weeks[0], weeks[2], weeks[3]]))
  assert.deepEqual(partlyCompleted.history?.series[0].values, [0, null, 2, 2])
  const changedPanel = readHistory({ ...data, points: [...points, { ...point, model_id: 'retired' }] }, 'drip', week)
  assert.deepEqual(withHistory(result, changedPanel, new Set(weeks)).history?.series[0].values, [0, null, 2, 2])
  assert.equal(withHistory(result, trend, new Set([week])).history, undefined)
  assert.equal(withHistory(result, trend, new Set(weeks.slice(0, 3))).history, undefined)
  assert.equal(readHistory(data, 'espresso', week), null)
})

function fixture(loadDetail: (slug: string, endpoint: string) => Response) {
  const calls: string[] = []
  const load = createGenRankClient('test-only', async input => {
    const url = new URL(String(input))
    calls.push(url.href)
    const start = url.searchParams.get('week')
    if (url.pathname.endsWith('/runs')) {
      return Response.json({ meta, runs: weeks.map(week_start => ({ ...meta, week_start, status: 'completed' })) })
    }
    if (url.pathname.endsWith('/citations')) {
      return Response.json({
        meta, category: { key: CATEGORY_KEY }, week_start: start, weeks,
        domains: [{ domain: page.domain, responses: 1, urls: [page] }],
      })
    }
    const [, , , , slug, endpoint] = url.pathname.split('/')
    return loadDetail(slug, endpoint)
  }, () => Date.parse(week))
  return { calls, load }
}

test('question outages are isolated, history failure preserves source rows and snapshot validation', async () => {
  const { load, calls } = fixture((slug, endpoint) => {
    if (slug === SLUGS.automatic) return new Response('private answer', { status: 500 })
    if (endpoint === 'results') return Response.json(payload(slug))
    if (slug === SLUGS.espresso) return new Response('error', { status: 503 })
    return Response.json(history(slug))
  })
  const data = validateComparison(await load())
  assert.equal(calls.length, 9)
  assert.equal(data.sources.length, 1)
  assert.deepEqual(data.questions?.map(question => question.topic), ['drip', 'espresso'])
  assert.match(data.warnings.join(), /전자동/)
  assert.equal(data.questions?.[0].history?.metric, 'models')
  assert.equal(data.questions?.[1].history, undefined)
  assert.match(data.questions![1].warnings.join(), /추이/)
  assert.doesNotMatch(JSON.stringify(data), /private answer|test-only/)
  await load()
  await load()
  assert.equal(calls.length, 10)
})

test('question results and history reject mismatched category metadata', () => {
  for (const details of [
    { category: 'other' }, { category: { key: 'other' } }, { categories: ['other'] }, { categories: 'invalid' },
  ]) {
    const local = { ...question(SLUGS.drip), ...details }
    assert.equal(readQuestion({ ...payload(), question: local }, 'drip', week), null)
    assert.equal(readHistory({ ...history(), question: local }, 'drip', week), null)
  }
  const multiple = { ...question(SLUGS.drip), categories: ['other', CATEGORY_KEY] }
  assert.ok(readQuestion({ ...payload(), question: multiple }, 'drip', week))
})
