import { tasteMatch } from './coffeeTaste.ts'
import { CATEGORIES, COFFEE, TOPIC_LABELS, TOPIC_TERMS, type Category } from '../questions.ts'

const compact = (value: string) => value.normalize('NFKC').toLowerCase().replace(/\s/g, '')
const catalog = CATEGORIES.map(category => {
  const names = [category.title, category.name, ...category.terms].map(compact)
  const queries = category.topics.flatMap(topic => [TOPIC_LABELS[topic], ...TOPIC_TERMS[topic]]).map(compact)
  return { category, names, queries }
})

/** Paragraph matching is intentionally stricter than a deliberate search. */
export function detectCategory(value: string): Category | undefined {
  const text = compact(value.replace(/\[[^\[\]\n]+·\s*\d{4}-\d{2}-\d{2}\]/g, ''))
  if (!text) return
  const matches = catalog.filter(({ category, names }) => names.some(name => {
    if (category === COFFEE && ['전자동', '드립'].includes(name)) return text === name
    return text.includes(name)
  }))
  if (matches.length === 1) return matches[0].category
  if (!matches.length && tasteMatch(text)) return COFFEE
}

export function searchCategories(value: string): Category[] {
  const query = compact(value)
  if (!query) return [...CATEGORIES.slice(1), COFFEE]
  return catalog.filter(({ names, queries }) =>
    names.some(name => name.includes(query) || query.includes(name)) || queries.some(term => term.includes(query))
  ).map(entry => entry.category)
}
