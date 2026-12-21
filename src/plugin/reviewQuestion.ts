import type { Question } from '../questions.ts'

// A small model can change figures or invent names in free-form answers.
// Use its extraction only to locate the sentence. All visible quotes and
// measurements come from the original paragraph or the validated snapshot.
export const selectClaim = '이 문단에서 출처 확인이 가장 필요한 문장 하나를 정확히 복사하세요. 설명은 쓰지 마세요.'

export function reviewQuestion(input: string, extraction: string, question: Question) {
  const sentences = input.split(/(?<=[.!?。])\s+|\n/).map(s => s.trim()).filter(Boolean)
  const words = new Set(extraction.match(/[\p{L}\p{N}]+/gu))
  const matches = sentences.map(sentence => {
    const tokens = sentence.match(/[\p{L}\p{N}]+/gu) ?? []
    const hits = tokens.filter(t => words.has(t)).length
    const score = extraction.includes(sentence) ? 2 : hits / Math.max(1, tokens.length)
    return { score, sentence }
  })
  const best = matches.sort((a, b) => b.score - a.score)[0]
  if (!best || best.score < 0.5) return null
  const details = {
    automatic: '자동으로 세척되는 부분과 직접 씻어야 하는 부분을 제품 설명서에서 구분할 수 있나요?',
    drip: '제품 사양에서 한 번에 내릴 수 있는 용량과 호환 필터 규격을 확인할 수 있나요?',
    espresso: '분쇄도와 추출 시간을 조절하려면 별도 장비가 필요한지 설명서에 나와 있나요?',
  }
  const source = [...question.sources].sort((a, b) => b.models.length - a.models.length)[0]
  const service = question.services.find(s => s.products?.length && source?.models.includes(s.name))
  return {
    quote: best.sentence, check: details[question.topic], week: question.week,
    source, service: service?.name, product: service?.products?.[0],
  }
}
