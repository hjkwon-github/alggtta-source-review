import assert from 'node:assert/strict'
import { test } from 'node:test'
import { article } from '../article.ts'
import { questionSamples } from '../questionSamples.ts'
import { matchContext, resolveContext, type ContextMatch } from './context.ts'

function relatedTopics(...args: Parameters<typeof resolveContext>) {
  return resolveContext(...args).related
}

function check(text: string, topic: ContextMatch['topic'], chart: ContextMatch['chart']) {
  const match = matchContext(text, questionSamples)
  assert.equal(match?.topic, topic, text)
  assert.equal(match.chart, chart, text)
  assert.ok(match.terms.length)
  for (const term of match.terms) assert.ok(text.toLowerCase().includes(term.toLowerCase()))
}

test('the current paragraph alone explains each recommendation in the demo article', () => {
  const paragraphs = [...article.matchAll(/<p>(.*?)<\/p>/g)].map(match => match[1])
  assert.deepEqual(relatedTopics(paragraphs[0], questionSamples), ['automatic', 'drip', 'espresso'])
  check(paragraphs[1], 'automatic', 'matrix')
  check(paragraphs[2], 'drip', 'mentions')
  check(paragraphs[3], 'espresso', 'history')
  assert.equal(matchContext(paragraphs[4], questionSamples), null)
})

test('an explicit intent takes priority over the default chart', () => {
  check('전자동 커피머신의 순위 변화', 'automatic', 'history')
  check('전자동 세척', 'automatic', 'matrix')
  check('드립 인용 수', 'drip', 'links')
  check('핸드드립 추이', 'drip', 'history')
  check('반자동 커피머신 제품 비교', 'espresso', 'mentions')
  check('드립 머신의 인용 출처', 'drip', 'matrix')
  check('에스프레소 머신의 인용 수', 'espresso', 'links')
  check('Compare products for a fully automatic coffee maker', 'automatic', 'mentions')
  check('Drip coffee ranking trends', 'drip', 'history')
  check('Espresso sources by model', 'espresso', 'matrix')
})

test('recognizes products, model numbers, and brand aliases in supplied measurements', () => {
  check('Breville 브랜드 비교', 'espresso', 'mentions')
  check('드롱기 마그니피카 S의 추이', 'automatic', 'history')
  check('모카마스터', 'drip', 'mentions')
  check('Philips HD7461/20', 'drip', 'mentions')
  check('BES878 순위 변화', 'espresso', 'history')
  assert.equal(matchContext('브레빌', questionSamples.slice(0, 2)), null)
  assert.equal(matchContext('브레빌', []), null)
})

test('insufficient and tied signals do not choose a topic by list order', () => {
  for (const text of [
    '', '원문과 인용 수 비교', '예산과 청소 시간', '커피 머신 추천', '커피 필터', '보온 주머니',
    '필립스', '반자동과 전자동 커피머신', '드립 머신과 에스프레소 머신 비교',
    '애드립 연습', '드립 농담', '전자동 세탁기 세척', '반자동 변속기', '보온 주전자', 'BES8780', 'the tap has a slow drip', 'a fully automatic transmission',
  ]) {
    assert.equal(matchContext(text, questionSamples), null, text)
    assert.equal(matchContext(text, [...questionSamples].reverse()), null, text)
  }
})

test('previously approved source labels and dates never influence the topic', () => {
  const citation = '[breville.com · 2026-12-20] [drip.example.com · 2026-12-13]'
  assert.equal(matchContext(citation, questionSamples), null)
  const text = '전자동 커피머신 추천'
  assert.deepEqual(matchContext(text + ' ' + citation, questionSamples), matchContext(text, questionSamples))
})

test('the latest explicit request selects the chart, preserving compound citation phrases', () => {
  check('드립 커피머신 제품 비교 추이 인용 수', 'drip', 'links')
  check('드립 커피머신 주간 추이 인용 출처', 'drip', 'matrix')
  check('전자동 머신 인용 수 교차 인용', 'automatic', 'matrix')
  check('반자동 머신 인용 출처 순위', 'espresso', 'history')
  check('드립 가격 순위와 제품 비교', 'drip', 'mentions')
  check('Espresso trends, compare products, citation count', 'espresso', 'links')
})

test('short Korean input supports particles, requests and unfinished coffee terms', () => {
  for (const input of ['전자동 커', '전자동 세', '전자동이 좋아요', '전자동 세척이 쉬운 제품', '필립스 전자동']) {
    check(input, 'automatic', 'matrix')
  }
  for (const input of ['드립을', '드립커', '핸드 드', '드립 추천해줘']) check(input, 'drip', 'mentions')
  for (const input of ['반자동으로', '반자동 커', '에스프레']) check(input, 'espresso', 'history')
  check('반자동의 원문', 'espresso', 'matrix')
})

test('service products add names and exact identifiers without guessing shared series or brands', () => {
  const products = [
    ['필립스 1200 시리즈 EP1200/03', '필립스 1200 시리즈', '필립스 라떼고 2300 EP2330/19'],
    ['드롱기 ICM12011 미니', 'Breville Precision Brewer', '스메그 DCF02'],
    ['필립스 1200 시리즈', '브레빌 듀얼보일러 (BES920)'],
  ]
  const questions = questionSamples.map((q, i) => ({
    ...q, mentions: [], history: undefined,
    services: [{ name: 'AI', links: 1, products: products[i] }],
  }))
  for (const [i, q] of questions.entries()) {
    for (const name of products[i].filter(name => name !== '필립스 1200 시리즈')) {
      assert.equal(matchContext(name, questions)?.topic, q.topic, name)
    }
  }
  assert.equal(matchContext('필립스 1200 시리즈 EP1200/03 추천', questions)?.topic, 'automatic')
  assert.equal(matchContext('EP2330', questions)?.topic, 'automatic')
  assert.equal(matchContext('라떼고', questions)?.topic, 'automatic')
  assert.equal(matchContext('DCF02', questions)?.topic, 'drip')
  assert.equal(matchContext('BES920 순위', questions)?.chart, 'history')
  assert.equal(matchContext('BES9200', questions), null)
  assert.equal(matchContext('필립스 1200 시리즈', questions), null)
  assert.deepEqual(relatedTopics('필립스 1200 시리즈', questions), ['automatic', 'espresso'])
  assert.deepEqual(relatedTopics('브레빌', questions), ['drip', 'espresso'])
})

test('show topic choices for generic coffee or tied evidence only', () => {
  for (const input of ['커피', '커피머신', '가정용 커피 머신 추천', '커피메이커', 'coffee machine']) {
    assert.equal(matchContext(input, questionSamples), null)
    assert.deepEqual(relatedTopics(input, questionSamples), ['automatic', 'drip', 'espresso'])
  }
  assert.deepEqual(relatedTopics('필립스', questionSamples), ['automatic', 'drip'])
  assert.deepEqual(relatedTopics('반자동과 전자동 커피머신', questionSamples), ['automatic', 'espresso'])
  assert.deepEqual(relatedTopics('드립 머신과 에스프레소 머신 비교', questionSamples), ['drip', 'espresso'])
  assert.deepEqual(relatedTopics('커피머신', questionSamples.slice(1)), ['drip', 'espresso'])
  assert.deepEqual(relatedTopics('드립 커피머신', questionSamples), [])
  for (const input of [
    '캡슐커피머신 청소', '드립백 커피', '필립스 면도기', '전자동 세탁기', '커피 맛집', '드립 농담',
    '애드립 연습', '반자동 변속기', '출처', '전', '전자', '드', 'The tap has a slow drip',
  ]) {
    assert.equal(matchContext(input, questionSamples), null, input)
    assert.deepEqual(relatedTopics(input, questionSamples), [], input)
  }
})
