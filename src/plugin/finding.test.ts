import assert from 'node:assert/strict'
import test from 'node:test'
import type { Question } from '../questions'
import { chartFinding } from './finding'

const site = (domain: string, ...models: string[]) => ({ domain, models, title: domain, url: 'https://' + domain })
const weeks = ['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20']
const question: Question = {
  topic: 'drip', question: '드립 커피머신 추천', week: weeks[3], warnings: [],
  services: [
    { name: 'A', links: 10 }, { name: 'B', links: null }, { name: 'C', links: 10 },
    { name: 'D', links: 3 }, { name: 'E', links: 0 },
  ],
  sources: [site('a.kr', 'A', 'C'), site('b.kr', 'D'), site('c.kr', 'C', 'A')],
  mentions: [
    { name: '모델 1', count: 9, trials: 20 },
    { name: '모델 2', count: 2, trials: 3 },
    { name: '모델 3', count: 4, trials: 6 },
  ],
}

test('links include exact ties and distinguish a measured zero from an unavailable answer', () => {
  assert.deepEqual(chartFinding(question, 'links'), {
    label: '가장 많은 인용 링크', value: '10개', detail: 'A, C',
  })
  assert.equal(chartFinding(question, 'links', undefined, 'D')?.value, '3개')
  assert.equal(chartFinding(question, 'links', undefined, 'E')?.value, '0개')
  assert.equal(chartFinding({ ...question, services: [{ name: 'B', links: null }] }, 'links'), null)
  for (const chart of ['matrix', 'links'] as const) {
    assert.equal(chartFinding(question, chart, undefined, 'B'), null)
    assert.equal(chartFinding(question, chart, undefined, 'unknown'), null)
  }
})

test('matrix counts services per displayed domain or displayed domains for the selected service', () => {
  const summary = chartFinding(question, 'matrix')!
  assert.equal(summary.value, '2곳')
  assert.match(summary.detail, /a.kr, c.kr/)
  const selected = chartFinding(question, 'matrix', undefined, 'D')!
  assert.equal(selected.value, '1곳')
  assert.match(selected.detail, /D.*3곳/)
  assert.equal(chartFinding(question, 'matrix', undefined, 'E')?.value, '0곳')
  assert.equal(chartFinding({ ...question, sources: [] }, 'matrix'), null)
})

test('mentions rank by the unrounded fraction and report the tied denominators', () => {
  assert.deepEqual(chartFinding(question, 'mentions'), {
    label: '최근 4주 최고 언급 비율', value: '66.7%', detail: '모델 2 (2/3), 모델 3 (4/6)',
  })
  const rounded = { ...question, mentions: [...question.mentions, { name: '모델 4', count: 667, trials: 1000 }] }
  assert.equal(chartFinding(rounded, 'mentions')?.detail, '모델 4 (667/1000)')
  assert.equal(chartFinding({ ...question, mentions: [] }, 'mentions'), null)
  assert.equal(chartFinding({ ...question, mentions: [{ name: 'A', count: 0, trials: 0 }] }, 'mentions'), null)
})

test('rank decreases numerically on a rise and a selected week uses only the previous pair', () => {
  const q: Question = { ...question, history: { metric: 'rank', weeks, series: [
    { name: 'A', values: [5, 1, 2, 4] }, { name: 'B', values: [1, 1, 1, 2] },
  ] } }
  assert.deepEqual(chartFinding(q, 'history'), {
    label: '주간 순위 최대 변화', value: '4계단 상승', detail: 'A · 11.29 5위 → 12.06 1위',
  })
  assert.equal(chartFinding(q, 'history', 3)?.value, '2계단 하락')
  assert.equal(chartFinding(q, 'history', 0), null)
  assert.equal(chartFinding(q, 'history', 4), null)
})

test('mentioning services can fall to zero, missing dates and cells never bridge a gap', () => {
  const q: Question = { ...question, history: { metric: 'models', weeks, series: [
    { name: 'A', values: [5, null, 1, 1] }, { name: 'B', values: [3, 0, 2, 2] },
  ] } }
  assert.deepEqual(chartFinding(q, 'history'), {
    label: '언급한 AI 수 최대 변화', value: '3곳 감소', detail: 'B · 11.29 3곳 → 12.06 0곳',
  })
  assert.equal(chartFinding(q, 'history', 2)?.value, '2곳 증가')
  assert.equal(chartFinding(q, 'history', 3)?.value, '변동 없음')
  const series = [{ name: 'A', values: [1, null, 2, null] }]
  assert.equal(chartFinding({ ...q, history: { metric: 'models', weeks, series } }, 'history'), null)
  assert.equal(chartFinding({ ...q, history: { ...q.history!, weeks: [weeks[0], weeks[2]] } }, 'history'), null)
  assert.equal(chartFinding(question, 'history'), null)
})
