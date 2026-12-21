import assert from 'node:assert/strict'
import test from 'node:test'
import { COFFEE, DRINKS, type Topic } from '../questions.ts'
import { article } from '../article.ts'
import { questionSamples } from '../questionSamples.ts'
import { categoryHits, detectCategory } from './subjects.ts'
import { relatedQuestions } from './related.ts'
import { indexQuestions, readIndex, nameMatches } from './questionIndex.ts'

const topics = (text: string) => relatedQuestions(text)?.rows.map(q => q.topic) ?? []

test('market wording ranks the channel above devices and announces missing sales data', () => {
  for (const phrase of ['편의점 커피 시장과 에스프레소 커피', '에스프레소와 편의점 컵커피 매출 추이', '편의점커피시장 점유율']) {
    const related = relatedQuestions(phrase)!
    assert.equal(related.rows[0].topic, 'rtdCoffee')
    assert.equal(related.rows[0].category, DRINKS)
    assert.match(related.note, /시장 규모.*확인할 수 없/)
    assert.equal(new Set(related.rows.map(x => x.topic)).size, related.rows.length)
    assert.ok(related.rows.length <= 5)
  }
  assert.ok(topics('편의점 커피 시장과 에스프레소 커피').includes('espresso'))
  assert.equal(detectCategory('커피머신'), COFFEE)
  assert.equal(detectCategory('편의점 커피 시장과 에스프레소 커피'), DRINKS)
  assert.equal(detectCategory('드립백 커피'), DRINKS)
  assert.equal(detectCategory('바리스타룰스'), DRINKS)
})

test('unmeasured traits, mixtures and topics outside coffee offer real related questions only', () => {
  const taste = relatedQuestions('드립커피와 에스프레소의 맛 차이는')!
  assert.match(taste.note, /직접 측정한 질문은 없/)
  for (const topic of ['drip', 'espresso'] as Topic[]) assert.ok(taste.rows.some(row => row.topic === topic))
  assert.ok(topics('드립커피와 머신커피 산미 차이').includes('lowAcidBeans'))
  assert.equal(topics('게이밍 노트북 판매량')[0], 'gamingLaptop')
  assert.equal(topics('노이즈캔슬링 무선 이어폰 시장')[0], 'anc')
  assert.equal(topics('스마트폰과 노트북 비교').length, 4)
  assert.deepEqual(topics('맥북 배터리 수명'), ['studentLaptop', 'gamingLaptop'])
  assert.equal(relatedQuestions('카메라가 좋은 스마트폰'), undefined)
  assert.equal(relatedQuestions('산미가 적은 커피 원두 추천'), undefined)
  for (const [, paragraph] of article.matchAll(/<p>(.*?)<\/p>/g)) assert.equal(relatedQuestions(paragraph, COFFEE), undefined)
})

test('the index only contains titles and measured names, and ignores unknown topics', () => {
  const indexed = indexQuestions(questionSamples)
  const raw = { ...indexed, bogus: { title: '무관', names: ['외부'] }, studentLaptop: { title: 'bad', names: [false] } }
  assert.deepEqual(readIndex(raw), indexed)
  assert.doesNotMatch(JSON.stringify(indexed), /https:|sources|services|warnings/)
  const index = readIndex({ gamingLaptop: { title: '게임용 노트북', names: ['라이트북 프로', 'A820'] } })
  assert.equal(relatedQuestions('라이트북 프로 수명', undefined, index)?.rows[0].topic, 'gamingLaptop')
  assert.equal(relatedQuestions('게임용 추천', undefined, index)?.rows[0].topic, 'gamingLaptop')
  assert.equal(relatedQuestions('추천해 주세요', undefined, indexed), undefined)
  assert.equal(nameMatches('A8200', index).size, 0)
  assert.equal(nameMatches('A820 비교', index).size, 1)
  for (const text of ['개인 독서 일기', '내 동네 도서관', '세탁기 청소 요령', '[coffee.example.com · 2026-12-20]']) {
    assert.deepEqual(categoryHits(text), [])
    assert.equal(relatedQuestions(text, undefined, index), undefined)
  }
})
