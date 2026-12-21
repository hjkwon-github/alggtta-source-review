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
    studentLaptop: '강의와 과제에 필요한 프로그램의 권장 사양과 실제 배터리 사용 시간을 확인했나요?',
    gamingLaptop: '해상도와 그래픽 설정, 전력 조건이 같은 환경에서 측정한 게임 성능인가요?',
    wireless: '이어폰 단독 재생 시간과 충전 케이스를 포함한 사용 시간을 구분했나요?',
    anc: '소음 차단 성능은 어떤 주파수와 착용 조건에서 측정했나요?',
    robot: '물걸레 세척과 건조에 필요한 스테이션이 기본 구성에 포함되나요?',
    cordless: '흡입력과 사용 시간이 같은 모드와 헤드에서 측정된 값인가요?',
    budget: '표시 가격에 통신사 약정이나 기기 반납 할인이 포함돼 있나요?',
    camera: '같은 렌즈와 조명 조건에서 촬영한 원본 사진을 확인할 수 있나요?',
    running: '추천 근거에 주행 거리, 발볼과 착용 조건이 명시돼 있나요?',
    marathon: '대회 규정과 제조사가 밝힌 밑창 높이, 플레이트 사양이 일치하나요?',
    lodging: '같은 날짜와 객실, 취소 조건으로 세금과 수수료까지 비교했나요?',
    flight: '동일 노선과 일정에서 수하물, 결제 수수료를 포함한 가격인가요?',
    freeChat: '무료 요금제의 사용량 제한과 제공 모델을 공식 요금표에서 확인했나요?',
    research: '제시한 참고 문헌의 원문이 실제로 작성된 내용을 뒷받침하나요?',
    speaking: '실제 음성 대화와 발음 피드백이 어느 요금제에 포함되나요?',
    toeic: '문제 수와 해설 범위가 무료와 유료 과정에서 어떻게 다른가요?',
  }
  const source = [...question.sources].sort((a, b) => b.models.length - a.models.length)[0]
  const service = question.services.find(s => s.products?.length && source?.models.includes(s.name))
  return {
    quote: sentences[Number(extraction) - 1], check: details[question.topic], week: question.week,
    source, service: service?.name, product: service?.products?.[0],
  }
}
