// Only the topics listed here can be fetched, never arbitrary text from a draft.
const measurements = [
  {
    key: 'products-home-coffee-machines', name: '커피머신', title: '커피머신',
    terms: ['드립', '전자동', '에스프레소', '커피메이커', 'espresso', 'coffee machine', 'coffee maker', 'drip coffee', 'filter coffee', '핸드드립'],
    questions: [
      { id: 'automatic', slug: 'home-coffee-machines-best-fully-automatic', label: '전자동', terms: ['전자동', '자동 세척'] },
      { id: 'drip', slug: 'home-coffee-machines-best-drip-filter', label: '드립', terms: ['드립', '종이 필터'] },
      { id: 'espresso', slug: 'espresso-machines-home-baristas-ko', label: '에스프레소', terms: ['에스프레소', '반자동'] },
    ],
  },
  {
    key: 'products-electronics-computers', name: '컴퓨터 및 노트북', title: '노트북',
    terms: ['노트북', '랩탑', '맥북', '갤럭시북', 'LG 그램', 'laptop', 'macbook', '컴퓨터'],
    questions: [
      { id: 'studentLaptop', slug: 'electronics-computers-best-general', label: '대학생용',
        terms: ['대학생', '대학용', '새내기', '과제용', '강의용', '강의실', '학업용', '대학 생활', '리포트 작성', '학생용', '캠퍼스'] },
      { id: 'gamingLaptop', slug: 'electronics-computers-best-general-2', label: '게이밍',
        terms: ['게이밍', '게임용', '게임 노트북', '고사양 게임', '그래픽 카드', '그래픽 성능', '게임 성능', '게임 프레임', 'gaming'] },
    ],
  },
  {
    key: 'products-electronics-audio', name: '오디오 및 헤드폰', title: '무선 이어폰',
    terms: ['무선 이어폰', '블루투스 이어폰', '이어버드', '이어폰', '에어팟', '갤럭시 버즈', 'earbuds', 'airpods', '헤드폰', '헤드셋', '노이즈 캔슬링'],
    questions: [
      { id: 'wireless', slug: 'electronics-audio-best-general', label: '무선 이어폰',
        terms: ['무선', '블루투스', '이어버드', 'wireless', 'bluetooth'] },
      { id: 'anc', slug: 'electronics-audio-best-general-3', label: '노이즈 캔슬링',
        terms: ['노이즈 캔슬링', '노캔', '소음 차단', '소음 제거', 'ANC', 'noise cancelling'] },
    ],
  },
  {
    key: 'products-home-vacuums', name: '청소기 및 로봇청소기', title: '청소기',
    terms: ['청소기', '로봇청소기', '무선청소기', '로보락', 'robot vacuum', 'vacuum cleaner'],
    questions: [
      { id: 'robot', slug: 'home-vacuums-best-robot-vacuum', label: '로봇청소기',
        terms: ['로봇', '물걸레', '올인원', '로보락', 'robot vacuum'] },
      { id: 'cordless', slug: 'home-vacuums-best-cordless-stick', label: '무선청소기',
        terms: ['무선', '흡입력', '스틱형', '스틱 청소기', 'cordless'] },
    ],
  },
  {
    key: 'products-electronics-phones', name: '스마트폰 및 태블릿', title: '스마트폰',
    terms: ['스마트폰', '휴대폰', '핸드폰', '아이폰', '갤럭시 S', '갤럭시 A', 'smartphone', 'iphone'],
    questions: [
      { id: 'budget', slug: 'electronics-phones-best-general-2', label: '가성비',
        terms: ['가성비', '보급형', '중저가', '실속형', '저렴', '저가폰', 'budget'] },
      { id: 'camera', slug: 'electronics-phones-best-general-3', label: '카메라',
        terms: ['카메라', '사진', '촬영', '야간 모드', '줌 성능', '카메라폰', 'camera'] },
    ],
  },
  {
    key: 'products-sports-running', name: '러닝화 및 러닝 장비', title: '러닝화',
    terms: ['러닝화', '런닝화', '마라톤화', '조깅화', '카본화', '달리기 신발', 'running shoes'],
    questions: [
      { id: 'running', slug: 'running-shoes-beginners-ko', label: '입문자용',
        terms: ['입문', '초보', '러닝 시작', '처음', '첫 러닝화', '초심자', 'beginner'] },
      { id: 'marathon', slug: 'sports-running-best-general-2', label: '마라톤용',
        terms: ['마라톤', '카본', '대회용', '레이싱', '기록용', '레이스용', 'marathon', 'carbon'] },
    ],
  },
  {
    key: 'services-travel-booking', name: '여행사 및 예약 플랫폼', title: '여행 예약',
    terms: ['여행 예약', '여행 플랫폼', '숙소 예약', '숙박 예약', '호텔 예약', '숙박 앱', '호텔 앱', '항공권', '비행기표', '여행 앱', '호텔 비교', 'flight booking', 'hotel booking', '숙소', '호텔', '숙박'],
    questions: [
      { id: 'lodging', slug: 'travel-booking-best-general', label: '숙소 예약',
        terms: ['숙박', '숙소', '호텔', '펜션', '호텔 앱', '숙박 앱', 'hotel'] },
      { id: 'flight', slug: 'travel-booking-transactional-general', label: '항공권',
        terms: ['항공권', '비행기표', '비행기 티켓', '항공 티켓', '최저가 항공', '항공료', 'flight'] },
    ],
  },
  {
    key: 'software-ai-assistants', name: 'AI 어시스턴트 및 챗봇', title: 'AI 챗봇',
    terms: ['AI 챗봇', '챗봇', 'AI 어시스턴트', '생성형 AI', 'AI 비서', 'AI 도구', '대화형 AI', 'chatbot', 'chatgpt', '챗GPT', '챗지피티', '클로드', '제미나이', 'claude', 'gemini'],
    questions: [
      { id: 'freeChat', slug: 'ai-assistants-best-general-2', label: '무료 챗봇',
        terms: ['무료', '공짜', '무과금', '프리 티어', '구독 없이', '비용 없이', 'free'] },
      { id: 'research', slug: 'ai-chatbots-research-writing-ko', label: '리서치와 글쓰기',
        terms: ['리서치', '조사', '자료 검색', '글쓰기', '초안 작성', '보고서 작성', '작문', 'research', 'writing'] },
    ],
  },
  {
    key: 'software-education-languages', name: '언어 학습 앱', title: '외국어 학습',
    terms: ['언어 학습 앱', '외국어 앱', '영어 학습 앱', '영어 공부 앱', '영어 앱', '영어 회화 앱', '영어회화', '회화 앱', '토익 앱', '토익 공부', '듀오링고', 'language learning', '외국어 학습', '어학 앱', '영어 공부', '토익', 'toeic'],
    questions: [
      { id: 'speaking', slug: 'language-learning-apps-conversation-practice-ko', label: '회화 연습',
        terms: ['회화', '말하기', '스피킹', '발음 교정', '대화 연습', '회화 연습', 'speaking', 'conversation'] },
      { id: 'toeic', slug: 'education-languages-best-general', label: '토익 공부',
        terms: ['토익', 'TOEIC', '토익 점수', '토익 준비', '토익 시험'] },
    ],
  },
  {
    key: 'products-food-coffee', name: '커피', title: '커피 음료',
    terms: ['커피', 'coffee', '원두', '홈카페', '디카페인', '드립백', '커피믹스', '컵커피', '캡슐커피', '스틱커피', '네스프레소', '바리스타룰스'],
    questions: [
      { id: 'capsuleCoffee', slug: 'food-coffee-best-capsule-coffee', label: '캡슐 커피',
        terms: ['캡슐 커피', '커피 캡슐', '캡슐 추천', '호환 캡슐', '네스프레소 캡슐', '캡슐 종류', 'coffee pods', 'coffee capsules'] },
      { id: 'coffeeBrands', slug: 'coffee-brands-ko', label: '커피 브랜드',
        terms: ['커피 브랜드', '카페 브랜드', '커피 전문점', '커피 프랜차이즈', '커피 체인', 'coffee brand'] },
      { id: 'lowAcidBeans', slug: 'food-coffee-best-bean-coffee', label: '산미 적고 고소한 원두',
        terms: ['산미 적', '산미가 적', '산미 낮', '산미가 낮', '저산미', '산미 없는', '산미가 없는', '신맛이 적', '신맛 없는', '고소한 원두', '고소한 커피', 'low acid'] },
      { id: 'decafCoffee', slug: 'food-coffee-best-decaf-coffee', label: '디카페인 커피',
        terms: ['디카페인', '디카페', '카페인 제거', '카페인 없는 커피', '무카페인 커피', 'decaf'] },
      { id: 'dripBag', slug: 'food-coffee-best-drip-bag', label: '드립백 커피',
        terms: ['드립백', '드립팩', '드립백 브랜드', '드립백 추천', '핸드드립백', 'drip bag'] },
      { id: 'homeCoffee', slug: 'coffees-home-brewing-ko', label: '홈카페용 커피',
        terms: ['홈카페', '집에서 마실 커피', '집에서 내릴 커피', '집에서 내려 마시는 커피', '가정용 원두', '홈브루잉', 'home brewing'] },
      { id: 'stickCoffee', slug: 'food-coffee-best-instant-coffee', label: '스틱 커피',
        terms: ['스틱 커피', '커피 스틱', '인스턴트 커피', '커피믹스', '믹스커피', '스틱 아메리카노', '분말 커피', 'instant coffee'] },
      { id: 'rtdCoffee', slug: 'food-coffee-best-rtd-coffee', label: '편의점 컵커피',
        terms: ['컵커피', '편의점 커피', '편의점 라떼', '편의점 카페라떼', '컵라떼', '바리스타룰스', 'RTD 커피', 'RTD coffee'] },
    ],
  },
] as const

type Definition = typeof measurements[number]['questions'][number]
export type Topic = Definition['id']
export interface Category {
  key: string
  name: string
  title: string
  terms: readonly string[]
  topics: readonly Topic[]
}

const definitions: Definition[] = []
export const CATEGORIES: readonly Category[] = measurements.map(({ questions, ...category }) => {
  definitions.push(...questions)
  return { ...category, topics: questions.map(q => q.id) }
})
export const COFFEE = CATEGORIES[0]
export const DRINKS = CATEGORIES.find(c => c.key === 'products-food-coffee')!

export function snapshotPath(category: Category) {
  return category.key === COFFEE.key ? 'comparison.json' : 'topics/' + category.key + '.json'
}

function dictionary<T>(value: (q: Definition) => T) {
  return Object.fromEntries(definitions.map(q => [q.id, value(q)])) as Record<Topic, T>
}
export const SLUGS = dictionary(q => q.slug)
export const TOPIC_LABELS = dictionary(q => q.label)
export const TOPIC_TERMS = dictionary(q => q.terms)

export type Reference = { domain: string, title: string, url: string, models: string[] }

export interface Question {
  topic: Topic
  question: string
  week: string
  /** products is absent for unknown data and empty for an answer with no entities. */
  services: { name: string, links: number | null, products?: string[] }[]
  sources: Reference[]
  mentions: { name: string, count: number, trials: number }[]
  history?: {
    metric: 'rank' | 'models'
    weeks: string[]
    series: { name: string, values: (number | null)[] }[]
  }
  warnings: string[]
}
