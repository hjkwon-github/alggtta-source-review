import { useEffect, useMemo, useState } from 'react'
import { COFFEE, type Category, type Topic } from '../questions'
import { useQuestionIndex } from './useQuestionIndex'
import { relatedQuestions } from '../plugin/related'
import { detectCategory, searchCategories } from '../plugin/subjects'

interface Selection {
  category?: Category
  label: string
  hint: string
}

export function useSubject(sample: boolean, paragraph: string, firstParagraph: string, position?: number) {
  const [title, setTitle] = useState('')
  const [choice, setChoice] = useState<Selection>()
  const [changing, setChanging] = useState(false)
  const [query, setQuery] = useState('')
  const index = useQuestionIndex()
  const results = searchCategories(query)
  const searchSuggestions = useMemo(() => relatedQuestions(query, undefined, index), [query, index])
  const hint = choice?.hint ?? ''
  const [selection, setSelection] = useState<{ scope: string, topic: Topic }>()
  const scope = JSON.stringify([position, paragraph, title, hint, choice?.label])
  useEffect(() => { setSelection(undefined) }, [scope])
  const { base, suggestions } = useMemo(() => {
    const header = detectCategory(title) ?? detectCategory(firstParagraph)
    const base = choice ? choice.category : detectCategory(paragraph) ?? (sample ? COFFEE : header)
    const input = paragraph.trim() || title.trim() || hint
    const suggestions = choice && !choice.category ? undefined : relatedQuestions(input, sample ? undefined : base, index)
    return { base, suggestions }
  }, [sample, choice, paragraph, title, hint, firstParagraph, index])
  const reference = selection?.scope === scope ? suggestions?.rows.find(row => row.topic === selection.topic) : undefined
  const category = reference?.category ?? (choice?.category ?? suggestions?.rows[0]?.category ?? base)
  const label = category?.title ?? choice?.label
  const picking = changing || !label

  function choose(item?: Category) {
    const value = query.trim()
    if (!item && !value) return
    setChoice({ category: item, label: item?.title ?? value, hint: value })
    setChanging(false)
    setQuery('')
  }
  function cancel() {
    setChanging(false)
    setQuery('')
  }
  return {
    sample, title, setTitle, category, label, picking, changing,
    automatic: !sample && !choice && !!category,
    query, setQuery, results, searchSuggestions, choose, cancel, change: () => setChanging(!!label),
    autoDetect() { setChoice(undefined); cancel() },
    hint, index, suggestions, reference,
    selectReference(topic?: Topic) { setSelection(topic ? { scope, topic } : undefined) },
  }
}

export type Subject = ReturnType<typeof useSubject>
