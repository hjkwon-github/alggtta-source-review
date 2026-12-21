import assert from 'node:assert/strict'
import { test } from 'node:test'
import { article } from '../article.ts'
import { tasteMatch, tasteRows, study } from './coffeeTaste.ts'
import { detectCategory } from './subjects.ts'
import { COFFEE } from '../questions.ts'

const title = '드립커피와 머신커피 산미 차이'
const sentence = '드립커피와 에스프레소의 맛 차이는'

test('attribute title, explicit pair and profile are separate signals', () => {
  const onTitle = tasteMatch('', '# ' + title + '&#x20;')
  assert.deepEqual(onTitle, {
    basis: '제목', pair: ['filter', 'espresso'], assumed: true, focus: '산미', profile: false,
  })
  assert.deepEqual(tasteMatch(sentence, title), {
    ...onTitle, basis: '문단', profile: true, assumed: false,
  })
  assert.equal(tasteMatch('', '', title)?.basis, '주제')
  assert.equal(tasteMatch('드립 커피와 에스프레소의 쓴맛 차이', title)?.focus, '쓴맛')
  const namedMachine = tasteMatch('모카포트와 머신커피의 쓴맛 차이', title)
  assert.deepEqual(namedMachine?.pair, ['moka', 'espresso'])
  assert.equal(namedMachine?.assumed, true)
  assert.equal(tasteMatch('신맛은 어떤가요?', '드립과 에스프레소 비교')?.focus, '산미')
  assert.equal(tasteMatch('산미와 바디감 비교', title)?.profile, true)
  assert.equal(tasteMatch(title + '\n\n' + sentence)?.profile, true)
  assert.deepEqual(tasteMatch(sentence + ' [Vezzulli 외 · 2022]'), tasteMatch(sentence))
})

test('preserve the order of supported extractions and avoid unrelated or unsupported comparisons', () => {
  assert.deepEqual(tasteMatch('에스프레소와 핸드드립의 바디감 차이')?.pair, ['espresso', 'filter'])
  assert.deepEqual(tasteMatch('모카포트 vs 필터커피 향 차이')?.pair, ['moka', 'filter'])
  assert.deepEqual(tasteMatch('나폴리식 포트와 모카포트 쓴맛')?.pair, ['neapolitan', 'moka'])
  assert.equal(detectCategory('드립과 머신 산미 차이'), COFFEE)
  assert.equal(tasteMatch('드립과 에스프레소 맛이 어떻게 달라요?')?.profile, true)
  assert.equal(detectCategory('모카포트와 나폴리식 포트의 산미 비교'), COFFEE)
  for (const text of [title, sentence]) assert.equal(detectCategory(text), COFFEE)
  for (const text of ['드립 커피머신 추천', '에스프레소 머신 순위', '드립백과 에스프레소 산미', '드립과 에스프레소의 pH값과 산미',
    '에스프레소와 콜드브루 맛 비교', '드립·에스프레소·모카포트 맛 차이', '노트북 추천']) {
    assert.equal(tasteMatch(text, title), null, text)
  }
  for (const [, text] of article.matchAll(/<(?:p|h2)>(.*?)<\//g)) assert.equal(tasteMatch(text), null, text)
  assert.equal(tasteMatch('드립 커피머신의 맛 차이'), null)
  assert.equal(tasteMatch('드립 머신과 에스프레소 머신 비교'), null)
})

test('Table 2 medians and direction remain correct when the order and variety change', () => {
  const rows = tasteRows('arabica', ['filter', 'espresso'])
  assert.deepEqual(rows.map(r => [r.left, r.right]), [[1.8, 3.8], [1.2, 4], [2.3, 6], [4.8, 6.7], [1, 2]])
  assert.equal(rows[0].delta, 2)
  const reversed = tasteRows('robusta', ['espresso', 'filter'], '쓴맛')
  assert.deepEqual(reversed[0], { name: '쓴맛', left: 4.7, right: 3.5, delta: -1.2 })
  assert.equal(reversed.find(r => r.name === '산미')?.delta, -1.1)
  assert.equal(new URL(study.url).hash, '#page=13')
})
