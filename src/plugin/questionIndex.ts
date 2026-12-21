import { CATEGORIES, type Question, type Topic } from '../questions.ts'
import { compact } from './subjects.ts'

export type QuestionIndex = Partial<Record<Topic, { title: string, names: string[] }>>

// Generate from the exact questions already included with this release.
// No answer bodies, drafts, URLs or keys are needed for local matching.
export function indexQuestions(questions: Question[]): QuestionIndex {
  return Object.fromEntries(questions.map(q => [q.topic, {
    title: q.question,
    names: [...new Set([...q.mentions.map(m => m.name), ...q.services.flatMap(s => s.products ?? [])])],
  }]))
}

export function readIndex(value: unknown): QuestionIndex {
  const parsed: QuestionIndex = {}
  if (typeof value !== 'object' || !value) return parsed
  for (const topic of CATEGORIES.flatMap(c => c.topics)) {
    const entry = (value as QuestionIndex)[topic]
    if (entry && typeof entry.title === 'string' && entry.title.length <= 300 &&
      Array.isArray(entry.names) && entry.names.length <= 100 &&
      entry.names.every(s => typeof s === 'string' && s.length <= 180)) parsed[topic] = entry
  }
  return parsed
}

export function nameMatches(input: string, index: QuestionIndex) {
  const words = compact(input)
  const names = new Map<Topic, string>()
  for (const category of CATEGORIES) {
    for (const topic of category.topics) {
      for (const name of index[topic]?.names ?? []) {
        const key = compact(name)
        if (key.length < 3 || /^\d+$/.test(key) || !words.includes(key)) continue
        if (/^[a-z0-9]+$/.test(key)) {
          const raw = input.normalize('NFKC').toLowerCase()
          if (!new RegExp('(?:^|[^a-z0-9])' + key + '(?![a-z0-9])').test(raw)) continue
        }
        if (name.length > (names.get(topic)?.length ?? 0)) names.set(topic, name)
      }
    }
  }
  return names
}
