import assert from 'node:assert/strict'
import test from 'node:test'
import { validateComparison } from '../src/data'
import { CATEGORIES, COFFEE, SLUGS, TOPIC_LABELS } from '../src/questions'
import { sample } from '../src/sample'
import { buildSnapshots } from './snapshots'

const today = Date.parse('2026-12-21T06:00:00Z')
const meta = { scope: 'national', language: 'ko' }
const page = { domain: 'news.kr', url: 'https://news.kr/review', title: '원문' }
const paths = CATEGORIES.map(c => c === COFFEE ? 'comparison.json' : `topics/${c.key}.json`)
const cold = 1 + CATEGORIES.reduce((sum, c) => sum + 2 + 2 * c.topics.length, 0)

function fixture({
  pages = new Map<string, unknown>(), ci = true, start = today,
  weeks = ['2026-12-13', '2026-12-20'], headers = {},
  fail = (_url: URL): number => 0,
} = {}) {
  let time = start
  const calls: { time: number, url: URL }[] = []
  const reads: string[] = []
  const request: typeof fetch = async (input, options) => {
    const url = new URL(String(input))
    const auth = new Headers(options?.headers).get('Authorization')
    assert.equal(options?.redirect, 'error')
    if (url.origin === 'https://hjkwon-github.github.io') {
      assert.equal(auth, null)
      assert.equal(options?.credentials, 'omit')
      assert.ok(calls[0].url.pathname.endsWith('/runs'))
      const path = url.pathname.replace(/^\/alggtta-source-review\//, '')
      reads.push(path)
      return pages.has(path) ? Response.json(pages.get(path)) : new Response(null, { status: 404 })
    }
    assert.equal(url.origin, 'https://www.genrank.com')
    assert.equal(auth, 'Bearer test-only')
    calls.push({ time, url })
    const status = fail(url)
    if (status) return new Response('private answer', { status })
    const [, , , route, key, endpoint] = url.pathname.split('/')
    const week_start = url.searchParams.get('week')
    if (route === 'runs') {
      const runs = weeks.map(week_start => ({ ...meta, week_start, status: 'completed' }))
      return Response.json({ meta, runs }, { headers })
    }
    if (route === 'categories') {
      return Response.json({ meta, category: { key }, weeks, week_start,
        domains: [{ domain: page.domain, responses: 2, urls: [page] }] })
    }
    const category = CATEGORIES.find(c => c.topics.some(t => SLUGS[t] === key))!
    const question = { slug: key, text: key, categories: [category.key] }
    if (endpoint === 'history') return Response.json({ meta, question, points: [] })
    return Response.json({ meta, question, week_start, models: [{ model_id: 'a', name: 'Alpha' }],
      responses: [{ model_id: 'a', week_start, status: 'ok', citations: [page], response_text: 'private answer' }] })
  }
  return {
    calls, reads,
    build: () => buildSnapshots({ key: 'test-only', request, ci, now: () => time, wait: async ms => { time += ms } }),
  }
}

test('cold snapshot shares runs, respects the rolling limit and isolates category and question routes', async () => {
  const { build, calls, reads } = fixture({ ci: false })
  const files = await build()
  assert.deepEqual([...files.keys()], paths)
  assert.deepEqual(reads, [])
  assert.equal(calls.length, cold)
  assert.equal(calls.filter(c => c.url.pathname.endsWith('/runs')).length, 1)
  calls.slice(10).forEach((call, i) => assert.ok(call.time - calls[i].time >= 60_000))
  for (const [i, category] of CATEGORIES.entries()) {
    const data = validateComparison(files.get(paths[i]), category)
    assert.deepEqual(data.questions?.map(q => q.topic), category.topics)
    assert.doesNotMatch(JSON.stringify(data), /private answer|test-only/)
    if (i) assert.throws(() => validateComparison(data))
  }
})

test('CI reuses coffee, then every published question for the same completed weeks, refreshing checked time', async () => {
  const original = await fixture().build()
  const first = fixture({ pages: new Map([[paths[0], original.get(paths[0])]]) })
  const published = await first.build()
  assert.equal(first.calls.length, cold - 8)
  assert.ok(cold <= 100, 'a full refresh must fit the standard daily quota')
  const previousRelease = new Map([...original].filter(([path]) => path !== 'topics/products-food-coffee.json'))
  const upgrade = fixture({ pages: previousRelease })
  await upgrade.build()
  assert.equal(upgrade.calls.length, 19)
  assert.deepEqual(first.reads, paths)
  const later = fixture({ pages: published, start: today + 86_400_000 })
  const reused = await later.build()
  assert.equal(later.calls.length, 1)
  assert.deepEqual(later.reads, paths)
  for (const path of paths) {
    assert.deepEqual(reused.get(path), { ...published.get(path), fetchedAt: '2026-12-22T06:00:00.000Z' })
  }
  const changed = fixture({ pages: published, weeks: ['2026-12-20', '2026-12-27'] })
  assert.equal(validateComparison((await changed.build()).get('comparison.json')).currentWeek, '2026-12-27')
  assert.equal(changed.calls.length, cold)
})

test('incomplete, sample, malformed and mismatched public files cannot supply current API data', async () => {
  const pages = await fixture().build()
  for (const bad of [sample, {}, { ...pages.get(paths[0]), questions: [] }, { ...pages.get(paths[0]), category: 'other' }]) {
    const build = fixture({ pages: new Map<string, unknown>(pages).set(paths[0], bad) })
    const result = validateComparison((await build.build()).get(paths[0]))
    assert.equal(result.mode, 'api')
    assert.equal(result.questions?.length, COFFEE.topics.length)
    assert.equal(build.calls.length, 9)
  }
})

test('confirmed unavailable questions retain a warning without repeat reads, transient failures are retried', async () => {
  for (const status of [404, 502]) {
    const topic = COFFEE.topics[0]
    const pages = await fixture({ fail: url => url.pathname.endsWith(`/${SLUGS[topic]}/results`) ? status : 0 }).build()
    const data = validateComparison(pages.get(paths[0]))
    assert.ok(data.warnings.some(w => w.includes(TOPIC_LABELS[topic])))
    assert.equal(data.questions?.length, COFFEE.topics.length - 1)
    const next = fixture({ pages })
    await next.build()
    assert.equal(next.calls.length, status === 404 ? 1 : 9)
  }
})

test('coffee is mandatory, independent category failures and missing keys never substitute coffee', async () => {
  const broken = (key: string) => fixture({ fail: url => url.pathname.endsWith(`/${key}/citations`) ? 503 : 0 })
  await assert.rejects(broken(COFFEE.key).build)
  const samples = await buildSnapshots({ request: async () => { throw Error('no requests allowed') } })
  assert.deepEqual(samples.get(paths[0]), sample)
  for (const path of paths.slice(1)) assert.ok('error' in samples.get(path)!)
  const other = CATEGORIES[1]
  const files = await broken(other.key).build()
  assert.equal(validateComparison(files.get(paths[0])).category, COFFEE.name)
  assert.ok('error' in files.get(paths[1])!)
  assert.doesNotMatch(JSON.stringify(files.get(paths[1])), /private answer|test-only/)
})

test('upstream minute reset and day or month exhaustion take priority over local pacing', async () => {
  const minute = fixture({ headers: {
    'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset': String(today / 1000 + 12),
  } })
  await minute.build()
  assert.ok(minute.calls[1].time >= today + 12_000)
  for (const header of ['X-Quota-Remaining', 'X-Quota-Month-Remaining']) {
    const limited = fixture({ headers: { [header]: '0' } })
    await assert.rejects(limited.build, /한도/)
    assert.equal(limited.calls.length, 1)
  }
})
