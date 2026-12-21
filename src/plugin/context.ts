import { COFFEE, TOPIC_TERMS, type Question, type Topic } from '../questions.ts'

export interface ContextMatch {
  topic: Topic
  terms: string[]
  chart: 'links' | 'matrix' | 'mentions' | 'history'
}

// Show a product distribution for general recommendations, a cross-citation
// table for features to verify, and a trend where the question calls for one.
const defaults: Record<Topic, ContextMatch['chart']> = {
  automatic: 'matrix', drip: 'mentions', espresso: 'history',
  studentLaptop: 'mentions', gamingLaptop: 'matrix',
  wireless: 'mentions', anc: 'matrix',
  robot: 'matrix', cordless: 'mentions',
  budget: 'mentions', camera: 'matrix',
  running: 'mentions', marathon: 'matrix',
  lodging: 'mentions', flight: 'links',
  freeChat: 'history', research: 'matrix',
  speaking: 'mentions', toeic: 'links',
  capsuleCoffee: 'mentions', coffeeBrands: 'history', lowAcidBeans: 'matrix', decafCoffee: 'matrix',
  dripBag: 'mentions', homeCoffee: 'links', stickCoffee: 'mentions', rtdCoffee: 'mentions',
}

// Use the last intent as the user adds words. For an equal end position,
// prefer a phrase such as "교차 인용" to the shorter "인용".
const intents: [ContextMatch['chart'], RegExp][] = [
  ['history', /추이|추세|순위|주차별|(?:주간|전주|한\s*달|최근)\s*(?:변화|대비|동향)|증가했|감소했|늘었|줄었|\b(?:trends?|history|over time|rankings?|rank changes?)\b/g],
  ['matrix', /출처|원문|근거|공통으로|교차\s*인용|(?:모델|서비스|ai)\s*(?:별|간|비교)|\b(?:sources?|matrix|by model|compare models)\b/g],
  ['links', /(?:인용|링크)(?:\s*(?:수|건수|개수))?|\b(?:citations?|links?)(?: counts?)?\b/g],
  ['mentions', /(?:제품|앱)\s*비교|브랜드|언급|\b(?:brands?|mentions?|compare products|product comparison)\b/g],
]

export function chartIntent(text: string): ContextMatch['chart'] | undefined {
  let end = 0
  let intent: ContextMatch['chart'] | undefined
  for (const [chart, pattern] of intents) {
    for (const hit of text.matchAll(pattern)) {
      if (hit.index + hit[0].length > end) {
        end = hit.index + hit[0].length
        intent = chart
      }
    }
  }
  return intent
}

// Only match aliases for products in this question's measurements.
const aliases = [
  /필립스|\bphilips\b/, /드롱기|\bde[ ’']?longhi\b/, /브레빌|\bbreville\b/,
  /라떼고|\blattego\b/, /마그니피카|\bmagnifica\b/, /밤비노|\bbambino\b/,
  /일렉트로룩스|\belectrolux\b/, /모카마스터|\bmoccamaster\b/,
  /펠로우\s*에이든|\bfellow aiden\b/, /발뮤다|\bbalmuda\b/, /가찌아|\bgaggia\b/,
]

function termsIn(text: string, ...patterns: RegExp[]) {
  return patterns.flatMap(pattern => text.match(pattern)?.[0] ?? [])
}

function productTerms(text: string, question: Question) {
  const names = [...new Set([
    ...question.mentions.map(row => row.name),
    ...(question.history?.series ?? []).map(row => row.name),
    ...question.services.flatMap(row => row.products ?? []),
  ].map(name => name.normalize('NFKC').trim().toLowerCase()))]
  const hits = termsIn(text, ...aliases.filter(alias => names.some(name => alias.test(name))))
  // Include the base of a slash-suffixed model such as EP2330/19. Keep
  // alphanumeric boundaries so BES878 cannot match BES8780.
  const codes = names.flatMap(name => name.match(/\b[a-z]{2,}\d+[a-z]*(?:\.[a-z0-9]+)*\b/g) ?? [])
  const model = [...codes, ...names].find(name => {
    if (name.length < 3 || hits.includes(name)) return false
    const index = text.indexOf(name)
    return index >= 0 && !/[a-z0-9]/.test(text.charAt(index - 1) + text.charAt(index + name.length))
  })
  return { model, hits, exact: names.includes(text), code: !!model && codes.includes(model) }
}

// Limit short, unfinished input to coffee-related query forms. In particular,
// don't infer coffee from "전자동 세탁기", "반자동 변속기" or a stray "드립".
function shortQuery(text: string) {
  if (!/^(?:전자동|반자동|드립|fully[- ]automatic|semi[- ]automatic|drip)/.test(text)) return false
  const rest = text
    .replace(/전자동|반자동|드립|fully[- ]automatic|semi[- ]automatic|drip|trends?|sources?|vs/g, '')
    .replace(/추천|비교|제품|가격|순위|변화|추이|추세|교차|인용|링크|건수|개수|출처|원문|주간|언급|브랜드|세척|청소|관리|방법|모델|서비스|별/g, '')
    .replace(/쉬운|좋아요|알려|해주세요|해|주세요|줘|으로|[의은는이가을를와과로도수\s.?!]/g, '')
  return /^(?:커|머|세|청|추|인|출|순|비|제|관)?$/.test(rest)
}

interface Resolution {
  match: ContextMatch | null
  related: Topic[]
}

/** Deterministic and local. No document content is needed by the data provider. */
export function resolveContext(input: string, questions: readonly Question[]): Resolution {
  const text = input.normalize('NFKC').toLowerCase()
    .replace(/\[[^\[\]\n]+·\s*\d{4}-\d{2}-\d{2}\]/g, ' ').trim()
  const none = { match: null, related: [] }
  if (!text || !questions.length) return none
  const isCoffee = COFFEE.topics.includes(questions[0].topic)
  if (isCoffee && /캡슐|드립\s*백|세탁기|면도기|변속기|드립\s*농담|\b(?:capsules?|coffee pods?|drip bags?)\b/.test(text)) return none

  const intent = chartIntent(text)
  const candidates: (ContextMatch & { priority: number })[] = []
  function add(topic: Topic, priority: number, terms: string[], chart: ContextMatch['chart'] = defaults[topic]) {
    if (terms.length) candidates.push({ topic, terms, priority, chart: intent ?? chart })
  }

  const coffee = termsIn(text, /커피\s*머신|커피\s*메이커|\bcoffee (?:machine|maker)\b/)
  const cleaning = termsIn(text, /청소|세척|\bclean(?:ing)?\b/)
  if (isCoffee && coffee.length && cleaning.length) add('automatic', 1, [...coffee, ...cleaning], 'links')

  let product = false
  for (const question of questions) {
    const { model, hits, exact, code } = productTerms(text, question)
    if (model || hits.length) product = true
    add(question.topic, hits.length > 1 ? 3 : 2, hits, 'mentions')
    // An exact name can contain more than one machine type. A part code
    // disambiguates a series name shared by multiple questions.
    if (exact) add(question.topic, 7, [text], 'mentions')
    else if (model) add(question.topic, code ? 5 : 4, [model], 'mentions')
  }

  if (!isCoffee) {
    const compact = text.replace(/\s/g, '')
    for (const { topic } of questions) {
      const hits = TOPIC_TERMS[topic].filter(term => compact.includes(term.toLowerCase().replace(/\s/g, '')))
      if (!hits.length) continue
      // A specific qualifier like '노이즈 캔슬링' overrides the broad '무선' keyword.
      add(topic, topic === 'wireless' || topic === 'coffeeBrands' ? 1 : 6, hits)
    }
  }

  if (isCoffee) {
    // Generic words like "filter", "cleaning", and "grinder" need a second clue.
    const automatic = termsIn(text, /자동\s*세척|\bself[- ]cleaning\b/, /추출기|\bbrew group\b/, /우유통|\bmilk (?:tank|carafe)\b/)
    const drip = termsIn(text, /종이\s*필터|\bpaper filters?\b/, /주전자|\bcarafe\b/, /보온|\bkeep warm\b/)
    const espresso = termsIn(text, /분쇄도|\bgrind size\b/, /추출\s*시간|\bextraction time\b/, /그라인더|\bgrinder\b/)
    if (automatic.length > 1 || coffee.length) add('automatic', 3, automatic)
    if ((drip.length > 1 || coffee.length) && /종이\s*필터|\bpaper filters?\b/.test(text)) add('drip', 3, drip)
    if (espresso.length > 1) add('espresso', 3, espresso)

    const machine = /커피|머신|원두|바리스타|에스프레소|추출|우유통|필터|핸드\s*드립|드리퍼|포터필터|\b(?:coffee|espresso|barista|portafilter|bean[- ]to[- ]cup|pour[- ]over)\b/
    if (machine.test(text) || product || shortQuery(text)) {
      add('automatic', 6, termsIn(text, /전자동|완전\s*자동|(?<![가-힣])자동\s*커피|(?<!semi[- ])\bautomatic coffee|\b(?:fully[- ]automatic|bean[- ]to[- ]cup)\b/))
      add('drip', 6, termsIn(text, /(?<![가-힣])(?:핸드\s*)?드립|드리퍼|필터\s*커피|\b(?:drip|filter coffee|pour[- ]over)\b/))
      add('espresso', 6, termsIn(text, /반자동|에스프레소|포터필터|홈\s*바리스타|\b(?:semi[- ]?automatic|espresso|portafilter|home barista)\b/))
    }
    if (/^에스프(?:레)?$/.test(text)) add('espresso', 6, [text])
    if (/^핸드\s*드$/.test(text)) add('drip', 6, [text])
  }

  const available = questions.map(q => q.topic)
  const [best] = candidates.sort((a, b) => b.priority - a.priority)
  if (!best) {
    if (!isCoffee) return none
    const broad = coffee.length || /^(?:가정용\s*)?(?:커피|홈카페|coffee)(?:\s*(?:추천|제품|비교|머|순위|출처|추이|인용|머신))*[.?!]?$/.test(text)
    return broad ? { match: null, related: available } : none
  }
  const tied = new Set(candidates.filter(c => c.priority === best.priority).map(c => c.topic))
  if (tied.size > 1) return { match: null, related: available.filter(topic => tied.has(topic)) }
  if (!available.includes(best.topic)) return none
  const { topic, terms, chart } = best
  return { match: { topic, terms, chart }, related: [] }
}

export function matchContext(input: string, questions: readonly Question[]): ContextMatch | null {
  return resolveContext(input, questions).match
}
