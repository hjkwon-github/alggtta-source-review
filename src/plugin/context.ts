import type { Question, Topic } from '../questions.ts'

export interface ContextMatch {
  topic: Topic
  terms: string[]
  chart: 'links' | 'matrix' | 'mentions' | 'history'
}

const defaults = { automatic: 'matrix', drip: 'mentions', espresso: 'history' } as const

function chartIntent(text: string): ContextMatch['chart'] | undefined {
  if (/추이|추세|순위\s*(?:변화|변동)|주차별|주간\s*변화|\b(?:trends?|history|over time|rank changes?)\b/i.test(text)) return 'history'
  if (/(?:인용|링크)\s*(?:수|건수|개수)|\b(?:link|citation) counts?\b/.test(text)) return 'links'
  if (/출처|원문|교차\s*인용|(?:모델|서비스|ai)\s*(?:별|간|비교)|\b(?:sources?|matrix|by model|compare models)\b/.test(text)) return 'matrix'
  if (/인용|링크|\b(?:citations?|links?)\b/.test(text)) return 'links'
  if (/제품\s*비교|브랜드|언급|\b(?:brands?|mentions?|compare products|product comparison)\b/i.test(text)) return 'mentions'
}

// Only match aliases of products actually listed for a question. If two
// questions share a brand, its name alone cannot distinguish them.
const aliases = [
  /필립스|\bphilips\b/i, /드롱기|\bde[ ’']?longhi\b/i, /브레빌|\bbreville\b/i,
  /라떼고|\blattego\b/i, /마그니피카|\bmagnifica\b/i, /밤비노|\bbambino\b/i,
  /일렉트로룩스|\belectrolux\b/i, /모카마스터|\bmoccamaster\b/i,
  /펠로우\s*에이든|\bfellow aiden\b/i,
]

function productTerms(text: string, question: Question) {
  const names = [...question.mentions, ...(question.history?.series ?? [])]
    .map(({ name }) => name.normalize('NFKC').toLowerCase())
  const aliasesFound = aliases.filter(alias => names.some(name => alias.test(name)))
  const hits = aliasesFound.flatMap(alias => text.match(alias)?.[0] ?? [])
  // Distinguish exact product names and part numbers from brand-only matches.
  const models = names.flatMap(name => [name, ...(name.match(/\b[a-z]{2,}\d{3,}\b/g) ?? [])])
  const model = models.find(name => {
    if (name.length < 3 || hits.includes(name)) return false
    const index = text.indexOf(name)
    return index >= 0 && !/[a-z0-9]/.test(text.charAt(index - 1) + text.charAt(index + name.length))
  })
  return { model, hits }
}

function termsIn(text: string, ...patterns: RegExp[]) {
  return patterns.flatMap(pattern => text.match(pattern)?.[0] ?? [])
}

/** Deterministic and local. No document content is needed by the data provider. */
export function matchContext(input: string, questions: readonly Question[]): ContextMatch | null {
  const text = input.normalize('NFKC').toLowerCase()
    .replace(/\[[^\[\]\n]+·\s*\d{4}-\d{2}-\d{2}\]/g, ' ').trim()
  if (!text || !questions.length) return null

  const intent = chartIntent(text)
  const candidates: (ContextMatch & { priority: number })[] = []
  function add(topic: Topic, priority: number, terms: string[], chart: ContextMatch['chart'] = defaults[topic]) {
    if (terms.length) candidates.push({ topic, terms, priority, chart: intent ?? chart })
  }

  const coffee = termsIn(text, /커피\s*머신|커피\s*메이커|\bcoffee (?:machine|maker)\b/)
  const cleaning = termsIn(text, /청소|세척|\bclean(?:ing)?\b/)
  if (coffee.length && cleaning.length) add('automatic', 1, [...coffee, ...cleaning], 'links')

  for (const question of questions) {
    const { model, hits } = productTerms(text, question)
    add(question.topic, 2, hits, 'mentions')
    if (model) add(question.topic, 4, [model], 'mentions')
  }

  // Generic words like "filter", "cleaning", and "grinder" need a second clue.
  const automatic = termsIn(text, /자동\s*세척|\bself[- ]cleaning\b/, /추출기|\bbrew group\b/, /우유통|\bmilk (?:tank|carafe)\b/)
  const drip = termsIn(text, /종이\s*필터|\bpaper filters?\b/, /주전자|\bcarafe\b/, /보온|\bkeep warm\b/)
  const espresso = termsIn(text, /분쇄도|\bgrind size\b/, /추출\s*시간|\bextraction time\b/, /그라인더|\bgrinder\b/)
  if (automatic.length > 1 || coffee.length) add('automatic', 3, automatic)
  if ((drip.length > 1 || coffee.length) && /종이\s*필터|\bpaper filters?\b/.test(text)) add('drip', 3, drip)
  if (espresso.length > 1) add('espresso', 3, espresso)

  // 'drip' and 'automatic' also occur in other industries. Accept them
  // as standalone search terms, or when the surrounding text is about coffee.
  const machine = /커피|머신|원두|바리스타|에스프레소|추출|우유통|필터|핸드\s*드립|드리퍼|포터필터|\b(?:coffee|espresso|barista|portafilter|bean[- ]to[- ]cup|pour[- ]over)\b/
  const shortQuery = /^(?:전자동|반자동|드립|fully[- ]automatic|semi[- ]automatic|drip)(?:의|은)?(?:\s*(?:추천|비교|제품|순위|변화|추이|인용(?:\s*수)?|출처|주간|언급|브랜드|세척|청소|관리|trends?|sources?)){0,4}[.?!]?$/
  if (machine.test(text) || shortQuery.test(text)) {
    add('automatic', 5, termsIn(text, /전자동|완전\s*자동|(?<![가-힣])자동\s*커피|(?<!semi[- ])\bautomatic coffee|\b(?:fully[- ]automatic|bean[- ]to[- ]cup)\b/))
    add('drip', 5, termsIn(text, /(?<![가-힣])(?:핸드\s*)?드립|드리퍼|필터\s*커피|\b(?:drip|filter coffee|pour[- ]over)\b/))
    add('espresso', 5, termsIn(text, /반자동|에스프레소|포터필터|홈\s*바리스타|\b(?:semi[- ]?automatic|espresso|portafilter|home barista)\b/))
  }

  const [best] = candidates.sort((a, b) => b.priority - a.priority)
  if (!best || !questions.some(q => q.topic === best.topic)) return null
  if (candidates.some(c => c.priority === best.priority && c.topic !== best.topic)) return null
  const { topic, terms, chart } = best
  return { topic, terms, chart }
}
