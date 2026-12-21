import { useState } from 'react'
import { COFFEE, type Category } from '../questions'
import { detectCategory, searchCategories } from '../plugin/subjects'

interface Selection {
  category?: Category
  label: string
  hint: string
}

export function useSubject(sample: boolean, paragraph: string, firstParagraph: string) {
  const [title, setTitle] = useState('')
  const [choice, setChoice] = useState<Selection>()
  const [changing, setChanging] = useState(false)
  const [query, setQuery] = useState('')
  const results = searchCategories(query)
  const category = sample ? COFFEE : choice ? choice.category
    : detectCategory(paragraph) ?? detectCategory(title) ?? detectCategory(firstParagraph)
  const label = choice?.label ?? category?.title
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
    query, setQuery, results, choose, cancel, change: () => setChanging(!!label),
    autoDetect() { setChoice(undefined); cancel() },
    hint: choice?.hint ?? '',
  }
}

export type Subject = ReturnType<typeof useSubject>
