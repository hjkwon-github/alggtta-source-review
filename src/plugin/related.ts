import { CATEGORIES, COFFEE, DRINKS, TOPIC_LABELS, TOPIC_TERMS, type Category, type Topic } from '../questions.ts'
import { nameMatches, type QuestionIndex } from './questionIndex.ts'
import { categoryHits, compact } from './subjects.ts'

// These expressions are useful for discovery but are too broad to open a
// specific chart. They never become measurements or search requests.
const cues: Partial<Record<Topic, string[]>> = {
  rtdCoffee: ['편의점', '캔커피', 'RTD', '병커피', '컵커피', '편의점 원두커피'],
  lowAcidBeans: ['원두', '산미', '신맛', '로스팅', '고소한'],
  coffeeBrands: ['브랜드', '시장', '매출', '점유율', '카페 체인', '커피숍'],
  homeCoffee: ['드립', '에스프레소', '브루잉', '홈카페', '추출', '핸드드립'],
  capsuleCoffee: ['캡슐', '네스프레소'], stickCoffee: ['인스턴트', '믹스'],
  drip: ['핸드드립', '필터 커피'], espresso: ['포터필터', '홈바리스타'],
  studentLaptop: ['수업', '강의', '학교'], gamingLaptop: ['게임', '그래픽'],
  anc: ['소음'], camera: ['사진'], budget: ['저가'], lodging: ['숙박'],
}

export interface Suggestion {
  topic: Topic
  category: Category
  term: string
}

export interface Suggestions {
  note: string
  rows: Suggestion[]
}

function bestTerm(terms: readonly string[], text: string) {
  return terms.filter(term => text.includes(compact(term)))
    .sort((a, b) => compact(b).length - compact(a).length)[0]
}

/** Only search local GenRank question definitions. Keep a measurement gap
 * visible even when the paragraph contains a strongly matching keyword. */
export function relatedQuestions(input: string, fallback?: Category, index: QuestionIndex = {}): Suggestions | undefined {
  const text = compact(input)
  if (!text) return
  const hits = categoryHits(input)
  const products = nameMatches(input, index)
  const titles = new Map<Topic, string>()
  for (const category of CATEGORIES) {
    for (const topic of category.topics) {
      const tokens = index[topic]?.title.match(/[가-힣a-zA-Z0-9]{3,}/g) ?? []
      const match = bestTerm(tokens.filter(t => !/추천|뭐야|좋아|괜찮|맛있는|어디|어떤|가장|잘되는|알려|브랜드/.test(t)), text)
      if (match) titles.set(topic, match)
    }
  }
  const onlyIndex = !hits.length && !!(products.size || titles.size)
  for (const category of CATEGORIES) {
    if (!hits.some(hit => hit.category === category) &&
      category.topics.some(t => products.has(t) || (onlyIndex && titles.has(t)))) {
      hits.push({ category, word: category.title })
    }
  }
  const market = /시장|매출|점유율|판매량|거래액|시장규모|판매실적|판매순위|시장성장률|marketshare|marketsize/.test(text)
  const sensory = /산미|신맛|쓴맛|떫은맛|바디감|맛(?:의?차이|과향|비교|이다르|이달라)|향(?:의?차이|비교|강도)|풍미/.test(text)
  const weak = /성분|칼로리|카페인함량|원가|수명|내구성|사양차이|영양성분|가격차이|효능|부작용/.test(text)
  if (!hits.length && fallback && (market || sensory || weak)) hits.push({ category: fallback, word: fallback.title })
  if (!hits.length) return
  const coffee = hits.some(h => h.category === COFFEE || h.category === DRINKS)
  const device = /머신|커피메이커|기기|전자동|반자동|커피기계|coffeemaker|coffeemachine/.test(text)
  const beans = /(산미가?(적|낮|없)|저산미|고소한)(.*)(원두|커피)/.test(text) && !/차이|비교/.test(text)
  const other = hits.some(h => h.category !== COFFEE && h.category !== DRINKS)
  const mixed = hits.length > 1 && (!coffee || other)
  const vagueCoffee = coffee && !device && /에스프레소|핸드드립|드립커피|라떼|콜드브루|아메리카노|편의점|캔커피/.test(text)
    && !/컵커피|드립백|커피믹스|스틱커피|에스프레소머신/.test(text)
    && !/추이|인용|순위|추세|언급|원문/.test(text)
  const gap = market || weak || (sensory && !beans)
  const broadCoffee = hits.length === 1 && hits[0].category === DRINKS &&
    !DRINKS.topics.some(topic => bestTerm(TOPIC_TERMS[topic], text))
  const productOnly = products.size && (!fallback || products.size > 1 || !fallback.topics.some(t => products.has(t)))
  if (!gap && !mixed && !vagueCoffee && !broadCoffee && !productOnly && !onlyIndex) return

  if (coffee && !hits.some(h => h.category === DRINKS) && (sensory || vagueCoffee)) {
    hits.push({ category: DRINKS, word: DRINKS.title })
  }
  const scored = hits.flatMap(({ category, word }) => category.topics.map(topic => {
    const direct = bestTerm([TOPIC_LABELS[topic], ...TOPIC_TERMS[topic]], text)
    const nearby = titles.get(topic) ?? bestTerm(cues[topic] ?? [], text)
    const product = products.get(topic)
    const term = product || direct || nearby || word
    const general = topic === 'wireless' && direct === '무선 이어폰'
    const specificity = product ? 46 : general ? 21 : direct ? 30 : nearby ? 16 : 0
    // A sales channel narrows a beverage much more than its brewing method.
    const channel = topic === 'rtdCoffee' && /편의점|컵커피|캔커피|rtd/.test(text) ? 30 : 0
    const sameField = category === DRINKS && !device && market ? 18 : 0
    const score = specificity + channel + sameField + Math.min(10, compact(term).length)
    return { topic, category, term, score, specific: !!(product || direct || nearby) }
  }))
  const matches = scored.filter(item => item.specific)
  // Do not fill empty slots with unrelated subjects. A category-only hit
  // contributes its own questions when a more specific match is absent.
  const candidates = scored.filter(item => item.specific ||
    (mixed && !matches.some(m => m.category === item.category)) ||
    (!matches.length && (item.category !== DRINKS || ['coffeeBrands', 'homeCoffee', 'lowAcidBeans'].includes(item.topic))))
  const rows = candidates.sort((a, b) => b.score - a.score).slice(0, 5)
    .map(({ topic, category, term }) => ({ topic, category, term }))
  if (!rows.length) return
  const note = market ? '시장 규모·점유율·판매량은 확인할 수 없습니다. AI가 추천한 제품과 인용 출처를 참고하세요.'
    : sensory && !beans ? '맛과 향의 차이를 직접 측정한 질문은 없습니다. 관련 추천과 인용 출처를 참고하세요.'
    : weak ? '이 특성을 직접 측정한 자료는 없습니다. 가까운 질문에서 인용 출처를 확인하세요.'
    : '글에 가까운 질문부터 정리했습니다. 관심 있는 질문을 선택해 AI 답변과 출처를 살펴보세요.'
  return { rows, note }
}
