import { useEffect, useState } from 'react'
import { validateComparison, type Comparison } from '../data'

export function useComparison(open: boolean) {
  const [data, setData] = useState<Comparison>()
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)

  useEffect(() => {
    if (!open || data) return
    const controller = new AbortController()
    setError('')
    async function load() {
      try {
        const result = await fetch('./comparison.json', {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
          credentials: 'omit', cache: 'no-cache',
        })
        const body = await result.json()
        if (!result.ok) throw Error(typeof body?.error === 'string' ? body.error : '측정 자료가 없습니다.')
        if (!controller.signal.aborted) setData(validateComparison(body))
      } catch (e) {
        if (controller.signal.aborted) return
        setError(e instanceof Error && e.constructor === Error ? e.message : '측정 자료를 불러올 수 없습니다.')
      }
    }
    void load()
    return () => controller.abort()
  }, [open, data, attempt])

  return { data, error, retry: () => retry(n => n + 1) }
}
