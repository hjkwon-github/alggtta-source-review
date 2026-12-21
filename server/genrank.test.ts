import assert from 'node:assert/strict'
import test from 'node:test'
import { CATEGORY_KEY, safeUrl } from '../src/data'
import { sample } from '../src/sample'
import { COFFEE, SLUGS } from '../src/questions'
import { createGenRankClient, GenRankError } from './genrank'

const older = '2026-12-13'
const newer = '2026-12-20'
const next = '2026-12-27'
const meta = { language: 'ko', scope: 'national', methodology_version: '7.1' }
const run = (week_start: string) => ({ language: 'ko', scope: 'national', status: 'completed', week_start })
const runs = {
  meta,
  runs: [
    run(older), run(newer), run(newer), run('2026-12-06'),
    { ...run(next), status: 'running' },
    { ...run(next), status: 'failed' },
    { ...run(next), scope: 'regional' },
    { ...run(next), language: 'en' },
  ],
}

function domain(site: string, responses: number) {
  return {
    domain: site, responses,
    urls: [{ title: '원문', url: `https://www.${site}/${responses}`, responses: 1 }],
  }
}

function citations(week: string) {
  return {
    meta,
    category: { key: CATEGORY_KEY },
    week_start: week,
    weeks: [next, newer, older],
    answers: [{ model_id: 'alpha', asked: 10, answers: 10, cited_answers: 10 }],
    domains: week === older
      ? [domain('old.kr', 3), domain('down.kr', 8), domain('up.kr', 1), domain('same.kr', 5)]
      : [domain('new.kr', 1), domain('down.kr', 2), domain('up.kr', 2), domain('same.kr', 5)],
  }
}

function mockServer(handle: (week: string | null) => Response, now = Date.now) {
  const calls: URL[] = []
  const request: typeof fetch = async (input, options) => {
    const url = new URL(String(input))
    assert.equal(url.origin, 'https://www.genrank.com')
    assert.equal(url.searchParams.get('language'), 'ko')
    assert.equal(options?.redirect, 'error')
    assert.equal(options?.body, undefined)
    assert.equal(new Headers(options?.headers).get('Authorization'), 'Bearer test-only')
    calls.push(url)
    // Question detail tests use their own fixtures. Unavailable details must
    // never mask category comparisons or alter how weekly data is selected.
    if (url.pathname.includes('/questions/')) return Response.json({})
    return handle(url.searchParams.get('week'))
  }
  return { calls, load: createGenRankClient('test-only', request, now) }
}

const hasStatus = (status: number) => (error: unknown) =>
  error instanceof GenRankError && error.status === status && !error.message.includes('test-only')

test('two latest distinct completed weeks, domain counts and article dates, including exits', async () => {
  const { load, calls } = mockServer(week => Response.json(week ? citations(week) : runs))
  const data = await load()
  assert.deepEqual(calls.map(url => url.pathname + url.search), [
    '/api/v2/runs?language=ko&scope=national&weeks=26',
    ...[older, newer].map(w =>
      `/api/v2/categories/${CATEGORY_KEY}/citations?language=ko&week=${w}&limit=50&urls=3`),
    ...COFFEE.topics.flatMap(topic => [
      `/api/v2/questions/${SLUGS[topic]}/results?language=ko&week=${newer}`,
      `/api/v2/questions/${SLUGS[topic]}/history?language=ko&weeks=5`,
    ]),
  ])
  assert.equal(data.mode, 'api')
  assert.equal(data.previousWeek, older)
  assert.equal(data.currentWeek, newer)
  assert.deepEqual(data.sources.map(s => [s.domain, s.previous, s.current, s.kind, s.week]), [
    ['new.kr', null, 1, 'new', newer],
    ['down.kr', 8, 2, 'decreased', newer],
    ['old.kr', 3, null, 'missing', older],
    ['up.kr', 1, 2, 'increased', newer],
    ['same.kr', 5, 5, 'unchanged', newer],
  ])
  assert.equal(data.sources[1]?.url, 'https://www.down.kr/2')
  assert.match(data.warnings.join(), /50/)
  assert.ok(!JSON.stringify(data).includes('test-only'))
})

test('in-flight deduplication, run index refresh and per-week reuse', async () => {
  let time = 0
  const { load, calls } = mockServer(week => {
    if (week) return Response.json(citations(week))
    return Response.json(time ? { meta, runs: [run(newer), run(next)] } : runs)
  }, () => time)
  await Promise.all([load(), load(), load()])
  await load()
  assert.equal(calls.length, 9)
  time += 2 * 3_600_000
  assert.equal((await load()).currentWeek, next)
  assert.equal(calls.length, 17)
  assert.equal(calls[10]?.searchParams.get('week'), next)
  time += 24 * 3_600_000
  await load()
  assert.equal(calls.length, 26)
})

test('no substitution for missing weeks, missing citations or an older response', async () => {
  const { load, calls } = mockServer(() => Response.json({ meta, runs: [run(newer), run(newer)] }))
  await assert.rejects(load, hasStatus(422))
  assert.equal(calls.length, 1)
  for (const bad of [{ week_start: null }, { week_start: older }, { weeks: [] }, { domains: [] }]) {
    const server = mockServer(week =>
      Response.json(!week ? runs : week === older ? citations(older) : { ...citations(newer), ...bad }))
    await assert.rejects(server.load, hasStatus(422))
  }
})

test('do not silently compare mismatched categories, methods or broken counts', async () => {
  for (const [change, status] of [
    [{ category: { key: 'other' } }, 502],
    [{ meta: { ...meta, methodology_version: '8.0' } }, 422],
    [{ domains: [domain('bad.kr', -2)] }, 502],
  ] as const) {
    const { load } = mockServer(week =>
      Response.json(!week ? runs : week === older ? citations(older) : { ...citations(newer), ...change }))
    await assert.rejects(load, hasStatus(status))
  }
})

test('warn about model coverage and unusable links without changing counts', async () => {
  const { load } = mockServer(week => {
    if (!week) return Response.json(runs)
    const data = citations(week)
    if (week === older) {
      data.answers = []
      data.domains.find(d => d.domain === 'down.kr')!.urls = []
    } else {
      data.answers = [{ model_id: 'beta', asked: 20, answers: 10, cited_answers: 8 }]
      data.domains.push({ ...domain('bad.kr', 1), urls: [] })
      data.domains[0]!.urls.unshift({ url: 'javascript:alert(1)', title: 'invalid', responses: 2 })
    }
    return Response.json(data)
  })
  const result = await load()
  assert.match(result.warnings.join(), /모델별 응답/)
  assert.match(result.warnings.join(), /beta/)
  assert.match(result.warnings.join(), /구성/)
  assert.match(result.warnings.join(), /제외/)
  assert.equal(result.sources.find(item => item.domain === 'down.kr')?.kind, 'decreased')
  assert.equal(result.sources.find(item => item.domain === 'new.kr')?.url, 'https://www.new.kr/1')
})

test('no unsafe URL or mismatched domain, no success without source pages', async () => {
  for (const url of [
    'javascript:alert(1)', 'http://example.com', 'https://otherexample.com',
    'https://example.com@other.com', 'https://test@example.com', 'https://example.com:8443',
    'https://example.com/\ntest', 'https://example.com.malicious.com/',
  ]) assert.equal(safeUrl(url, 'example.com'), null)
  assert.equal(safeUrl('https://127.0.0.1', '127.0.0.1'), null)
  assert.equal(safeUrl('https://a.localhost', 'a.localhost'), null)
  assert.equal(safeUrl('https://m.example.com', 'example.com'), 'https://m.example.com/')
  const { load } = mockServer(week => Response.json(
    !week ? runs : { ...citations(week), domains: [{ ...domain('bad.kr', 1), urls: [] }] },
  ))
  await assert.rejects(load, hasStatus(422))
})

test('upstream error details stay private, stale responses are refused and failures retry', async () => {
  let first = true
  const { load } = mockServer(week => {
    if (first) {
      first = false
      throw new Error('Authorization: Bearer test-only')
    }
    return Response.json(week ? citations(week) : runs)
  })
  await assert.rejects(load, hasStatus(502))
  assert.equal((await load()).currentWeek, newer)
  await assert.rejects(createGenRankClient(''), hasStatus(503))
  const stale = mockServer(() => Response.json(runs, { headers: { 'X-GenRank-Stale': older } }))
  await assert.rejects(stale.load, hasStatus(503))
  for (const [status, mapped] of [[401, 503], [403, 503], [404, 422], [500, 502]] as const) {
    const server = mockServer(() => new Response('test-only', { status }))
    await assert.rejects(server.load, hasStatus(mapped))
  }
})

test('429 honors Retry-After across visitors', async () => {
  let time = 0
  const { load, calls } = mockServer(() =>
    new Response('', { status: 429, headers: { 'Retry-After': '300' } }), () => time)
  await assert.rejects(load, hasStatus(429))
  time += 299_000
  await assert.rejects(load, hasStatus(429))
  assert.equal(calls.length, 1)
  time += 1000
  await assert.rejects(load, hasStatus(429))
  assert.equal(calls.length, 2)
})

test('sample ranks and source links remain distinct from API counts', () => {
  assert.equal(sample.mode, 'sample')
  for (const item of sample.sources) {
    assert.equal(safeUrl(item.url, item.domain), item.url)
    assert.equal(item.week, sample.currentWeek)
    assert.ok(item.current)
    assert.equal(item.kind, !item.previous ? 'new' : item.previous < item.current ? 'decreased' : 'increased')
  }
})
