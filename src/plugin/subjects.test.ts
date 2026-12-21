import assert from 'node:assert/strict'
import test from 'node:test'
import { CATEGORIES, COFFEE, SLUGS, snapshotPath, type Topic } from '../questions.ts'
import { matchContext } from './context.ts'
import { detectCategory, searchCategories } from './subjects.ts'
import { reviewQuestion } from './reviewQuestion.ts'
import { questionSamples } from '../questionSamples.ts'

test('a subject always resolves to a unique fixed snapshot and question set', () => {
  const topics = CATEGORIES.flatMap(category => category.topics)
  assert.equal(new Set(topics).size, topics.length)
  assert.equal(new Set(Object.values(SLUGS)).size, topics.length)
  assert.equal(new Set(CATEGORIES.map(snapshotPath)).size, CATEGORIES.length)
  for (const category of CATEGORIES) {
    assert.equal(detectCategory(category.title), category)
    assert.deepEqual(searchCategories(category.title), [category])
    assert.match(snapshotPath(category), /^(comparison|topics\/[a-z-]+)\.json$/)
    for (const topic of category.topics) {
      const check = reviewQuestion('문장입니다.', '1', { ...questionSamples[0], topic })?.check
      assert.ok(check && check.endsWith('?'))
    }
  }
})

test('free writing, ambiguous text, citations and unrelated expressions do not pick a topic', () => {
  for (const text of ['', '읽은 책을 소개합니다.', '스마트폰과 노트북', '전자동 세탁기', '드립 농담', '[macbook.com · 2026-12-20]']) {
    assert.equal(detectCategory(text), undefined)
  }
  assert.equal(detectCategory('가정용 커피머신'), COFFEE)
  assert.equal(detectCategory('mAcBook 비교')?.title, '노트북')
  assert.deepEqual(searchCategories('가족 나들이'), [])
  assert.equal(searchCategories('노캔')[0].title, '무선 이어폰')
})

test('specific Korean phrases link a question inside the chosen category, including chart intent', () => {
  const examples: [string, Topic][] = [
    ['대학생 노트북', 'studentLaptop'], ['게이밍 노트북', 'gamingLaptop'],
    ['무선 이어폰', 'wireless'], ['노이즈캔슬링 무선 이어폰', 'anc'],
    ['물걸레 로봇청소기', 'robot'], ['흡입력 좋은 무선 청소기', 'cordless'],
    ['가성비 스마트폰', 'budget'], ['카메라 좋은 스마트폰', 'camera'],
    ['처음 신는 러닝화', 'running'], ['마라톤 러닝화', 'marathon'],
    ['호텔 예약', 'lodging'], ['항공권 비교', 'flight'],
    ['무료 AI 도구', 'freeChat'], ['리서치용 AI 챗봇', 'research'],
    ['영어 회화 앱', 'speaking'], ['TOEIC 공부', 'toeic'],
  ]
  for (const [phrase, topic] of examples) {
    const category = detectCategory(phrase)
    assert.ok(category, phrase)
    const questions = category.topics.map(topic => ({ ...questionSamples[0], topic }))
    const match = matchContext(phrase + ' 인용 수 추이', questions)
    assert.equal(match?.topic, topic, phrase)
    assert.equal(match?.chart, 'history')
  }
})
