import assert from 'node:assert/strict'
import { test } from 'node:test'
import { article } from '../article.ts'
import { questionSamples } from '../questionSamples.ts'
import { matchContext, type ContextMatch } from './context.ts'

function check(text: string, topic: ContextMatch['topic'], chart: ContextMatch['chart']) {
  const match = matchContext(text, questionSamples)
  assert.equal(match?.topic, topic, text)
  assert.equal(match.chart, chart, text)
  assert.ok(match.terms.length)
  for (const term of match.terms) assert.ok(text.toLowerCase().includes(term.toLowerCase()))
}

test('the current paragraph alone explains each recommendation in the demo article', () => {
  const paragraphs = [...article.matchAll(/<p>(.*?)<\/p>/g)].map(match => match[1])
  check(paragraphs[0], 'automatic', 'links')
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
