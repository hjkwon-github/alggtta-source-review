import { reviewQuestion } from './reviewQuestion.ts'
import { questionSamples } from '../questionSamples.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { editorText } from './editorText.ts'

test('SDK targets are counted once and selection takes priority over parent context', () => {
  const input = '예시'.repeat(500)
  const instruction = 'Translate to English.'
  assert.deepEqual(editorText(instruction + '\n\nTarget content:\n' + input, input, '비공개'), { instruction, input })
  assert.deepEqual(editorText('새로 작성\n\nTarget content:\n(cursor only)', '', '문단'), {
    instruction: '새로 작성', input: '문단',
  })
})

test('never remove unmatched target-like text in custom prompts', () => {
  const prompt = '다음처럼 정리해 줘\n\nTarget content:\n다른 글'
  assert.equal(editorText(prompt, '문단', '상위').instruction, prompt)
})

test('quotes and measured names never come from a generated claim', () => {
  const q = questionSamples[0]
  const input = '커피머신을 비교합니다. 우유통은 하루에 1번 세척합니다.'
  assert.equal(reviewQuestion(input, '우유통은 하루에 10번 세척합니다. 제품 Z', q), null)
  assert.equal(reviewQuestion(input, '0', q), null)
  assert.equal(reviewQuestion(input, '3', q), null)
  const result = reviewQuestion(input, '2', q)
  assert.equal(result?.quote, '우유통은 하루에 1번 세척합니다.')
  assert.equal(result?.week, q.week)
  assert.ok(result && q.sources.includes(result.source))
  assert.equal(reviewQuestion(input, '관측되지 않은 내용입니다.', q), null)
})
