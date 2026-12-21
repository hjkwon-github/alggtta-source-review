import type { Question } from '../questions.ts'

// Never interpolate generated product names or figures into a citation.
// The model chooses an index. The UI quotes exactly that input sentence.
export const selectClaim = '출처 확인이 가장 필요한 문장을 고르세요. 문장 번호 하나만 답하세요.'

export function sentencesIn(input: string) {
  return input.split(/(?<=[.!?。])\s+|\n/).map(s => s.trim()).filter(Boolean)
}

export function reviewQuestion(input: string, extraction: string, question: Question) {
  const sentences = sentencesIn(input)
  if (!/^[1-9]\d*$/.test(extraction) || Number(extraction) > sentences.length) return null
  const details = {
    automatic: '자동으로 세척되는 부분과 직접 씻어야 하는 부분을 제품 설명서에서 구분할 수 있나요?',
    drip: '제품 사양에서 한 번에 내릴 수 있는 용량과 호환 필터 규격을 확인할 수 있나요?',
    espresso: '분쇄도와 추출 시간을 조절하려면 별도 장비가 필요한지 설명서에 나와 있나요?',
  }
  const source = [...question.sources].sort((a, b) => b.models.length - a.models.length)[0]
  const service = question.services.find(s => s.products?.length && source?.models.includes(s.name))
  return {
    quote: sentences[Number(extraction) - 1], check: details[question.topic], week: question.week,
    source, service: service?.name, product: service?.products?.[0],
  }
}
