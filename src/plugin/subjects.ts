import { CATEGORIES, COFFEE, DRINKS, TOPIC_LABELS, TOPIC_TERMS, type Category } from '../questions.ts'

export const compact = (value: string) => value.normalize('NFKC').toLowerCase()
  .replace(/\[[^\[\]\n]+·\s*\d{4}-\d{2}-\d{2}\]/g, ' ').replace(/\s/g, '')
const catalog = CATEGORIES.map(category => {
  const names = [category.title, category.name, ...category.terms].map(compact)
  const queries = category.topics.flatMap(topic => [TOPIC_LABELS[topic], ...TOPIC_TERMS[topic]]).map(compact)
  return { category, names, queries }
})

/** Match specific phrases before shared words like 커피 in 커피머신. */
export function categoryHits(value: string) {
  const text = compact(value)
  if (!text) return []
  const drinks = text.replace(/커피머신|커피메이커|coffeemachine|coffeemaker/g, '')
  const machines = text.replace(/(?:핸드)?드립백|드립농담|애드립|전자동세탁기|반자동변속기|바리스타룰스/g, '')
  return catalog.flatMap(({ category, names }) => {
    const input = category === COFFEE ? machines : category === DRINKS ? drinks : text
    const words = names.filter(name => {
      if (category === COFFEE && ['전자동', '드립'].includes(name)) {
        return input === name || (input.includes(name) && /커피|머신|원두|에스프레소|바리스타|추출|필터|산미|핸드드립/.test(input))
      }
      return input.includes(name)
    })
    if (category === DRINKS) {
      const drink = drinks.match(/편의점(?:카페)?라떼|캔커피|컵라떼|아메리카노|콜드브루|카페라떼/)?.[0]
      if (drink) words.push(drink)
    }
    if (category === COFFEE) {
      const feature = machines.match(/반자동(?:머신|커피)|바리스타|드리퍼|추출기|우유통/)?.[0]
      if (feature && /커피|머신|원두|드리퍼|바리스타/.test(machines)) words.push(feature)
    }
    return words.length ? [{ category, word: words.sort((a, b) => b.length - a.length)[0] }] : []
  })
}

/** Deliberate search can match partial phrases. Automatic selection needs one clear subject. */
export function detectCategory(value: string): Category | undefined {
  const hits = categoryHits(value)
  if (hits.length === 1) return hits[0].category
  if (hits.length === 2 && hits.every(h => h.category === COFFEE || h.category === DRINKS)) {
    if (/편의점|컵커피|캔커피|스틱커피|디카페인|드립백|커피믹스|바리스타룰스/.test(compact(value))) return DRINKS
    return COFFEE
  }
}

export function searchCategories(value: string): Category[] {
  const query = compact(value)
  if (!query) return [...CATEGORIES.slice(1), COFFEE]
  const exact = CATEGORIES.find(category => compact(category.title) === query)
  if (exact) return [exact]
  return catalog.filter(({ names, queries }) =>
    names.some(name => name.includes(query) || query.includes(name)) || queries.some(term => term.includes(query))
  ).map(entry => entry.category)
}
