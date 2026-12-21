import assert from 'node:assert/strict'
import test from 'node:test'
import { validateComparison } from '../src/data'
import { sample } from '../src/sample'

const first = sample.sources[0]

test('allows separate domains to reference one page, rejects duplicate domains', () => {
  assert.deepEqual(validateComparison(sample), sample)
  const sources = [first, { ...first, domain: 'alacartemall.com' }]
  assert.deepEqual(validateComparison({ ...sample, sources }).sources, sources)
  for (const domain of [first.domain, first.domain.toUpperCase()]) {
    assert.throws(() => validateComparison({ ...sample, sources: [first, { ...first, domain }] }))
  }
})

test('rejects malformed metadata before rendering any rows', () => {
  for (const change of [
    { mode: 'other' }, { sources: [] }, { sources: [null] }, { category: {} },
    { sourceUrl: 'https://example.org' }, { warnings: [{}] }, { fetchedAt: [sample.fetchedAt] },
    { fetchedAt: '2026-12-32' }, { currentWeek: sample.previousWeek }, { previousWeek: '2026-12-07' },
  ]) assert.throws(() => validateComparison({ ...sample, ...change }))
})

test('one broken title, unsafe link or inconsistent comparison rejects the whole snapshot', () => {
  for (const change of [
    { title: {} }, { title: '' }, { url: 'javascript:alert(1)' }, { url: 'https://another.org' },
    { previous: -1 }, { current: null }, { current: '3' }, { current: 11 }, { current: 1.1 },
    { kind: 'unknown' }, { kind: 'decreased' }, { week: sample.previousWeek },
  ]) assert.throws(() => validateComparison({ ...sample, sources: [...sample.sources.slice(1), { ...first, ...change }] }))
})

test('distinguishes drops in API counts from rank changes and dates a missing source to its last week', () => {
  const api = { ...sample, questions: undefined, mode: 'api', fetchedAt: '2026-12-21T07:00:00.000Z' }
  const drop = { ...first, previous: 20, current: 10, kind: 'decreased' }
  const exited = { ...drop, current: null, week: sample.previousWeek, kind: 'missing' }
  for (const row of [drop, exited]) {
    assert.deepEqual(validateComparison({ ...api, sources: [row] }).sources, [row])
  }
  assert.throws(() => validateComparison({ ...api, sources: [{ ...drop, kind: 'increased' }] }))
  assert.throws(() => validateComparison({ ...api, sources: [{ ...exited, week: sample.currentWeek }] }))
})

test('validates question measurements, service references, HTTPS and aligned time series', () => {
  const q = sample.questions![0]
  const site = q.sources[0]
  const history = q.history!
  for (const change of [
    { topic: 'toString' }, { week: sample.previousWeek }, { services: [q.services[0], q.services[0]] },
    { services: q.services.map(s => ({ ...s, links: null })) },
    { sources: [{ ...site, url: 'https://unrelated.example/article' }] },
    { sources: [{ ...site, models: ['unknown'] }] },
    { sources: [{ ...site, models: [site.models[0], site.models[0]] }] },
    { mentions: [{ name: 'A', count: 0, trials: 0 }] }, { mentions: [{ name: 'A', count: 3, trials: 2 }] },
    { history: { ...history, metric: 'models' } },
    { history: { ...history, weeks: [...history.weeks].reverse() } },
    { history: { ...history, series: [{ name: 'A', values: [1, 2] }] } },
    { history: { ...history, series: [{ name: 'A', values: [1, 2, null, 0] }] } },
  ]) {
    assert.throws(() => validateComparison({ ...sample, questions: [{ ...q, ...change }] }), /질문별/)
  }
  assert.throws(() => validateComparison({ ...sample, questions: [q, q] }), /질문별/)
})

test('validates distinct ranked product labels and separates an empty list from an unavailable answer', () => {
  const q = sample.questions![0]
  const check = (products: unknown, links: number | null = 0) => validateComparison({
    ...sample, questions: [{ ...q, services: [...q.services, { name: 'Extra', links, products }] }],
  })
  assert.doesNotThrow(() => check(['A', 'B', 'C']))
  assert.doesNotThrow(() => check([]))
  assert.doesNotThrow(() => check(undefined, null))
  assert.throws(() => check([], null))
  for (const value of [null, 'A', ['A', 'A'], [''], [' '], [{}], ['A', 'B', 'C', 'D']]) {
    assert.throws(() => check(value), /질문별/)
  }
})
