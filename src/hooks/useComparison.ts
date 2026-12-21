import { useEffect, useState } from 'react'
import { validateComparison, type Comparison } from '../data'
import { snapshotPath, type Category } from '../questions'

interface Result {
  category: Category
  data?: Comparison
  error?: string
}

export function useComparison(open: boolean, category: Category | undefined) {
  const [results, setResults] = useState(() => new Map<Category, Result>())
  const current = category && results.get(category)
  const [attempt, retry] = useState(0)
  const data = current?.data

  useEffect(() => {
    if (!open || !category || data) return
    const controller = new AbortController()
    function setResult(value: Result) {
      if (!controller.signal.aborted) setResults(previous => new Map(previous).set(value.category, value))
    }
    async function load(subject: Category) {
      try {
        const result = await fetch('./' + snapshotPath(subject), {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
          credentials: 'omit', cache: 'no-cache', referrerPolicy: 'no-referrer',
        })
        const body = await result.json()
        if (typeof body?.error === 'string') throw Error(body.error)
        if (!result.ok) throw Error('측정 자료가 없습니다.')
        if (!controller.signal.aborted) setResult({ category: subject, data: validateComparison(body, subject) })
      } catch (e) {
        if (controller.signal.aborted) return
        const error = e instanceof Error && e.constructor === Error ? e.message : '측정 자료를 불러올 수 없습니다.'
        setResult({ category: subject, error })
      }
    }
    void load(category)
    return () => controller.abort()
  }, [open, category, data, attempt])

  return { data, error: current?.error, retry() {
    if (category) setResults(previous => {
      const next = new Map(previous)
      next.delete(category)
      return next
    })
    retry(n => n + 1)
  } }
}
