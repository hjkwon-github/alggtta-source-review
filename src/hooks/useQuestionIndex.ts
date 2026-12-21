import { useEffect, useState } from 'react'
import { readIndex, type QuestionIndex } from '../plugin/questionIndex'

let loading: Promise<QuestionIndex> | undefined

// One fixed, optional directory shared by the example and draft. The
// individual category snapshot is still the only source for measured values.
export function useQuestionIndex() {
  const [index, setIndex] = useState<QuestionIndex>({})
  useEffect(() => {
    loading ??= fetch('./question-index.json', {
      credentials: 'omit', cache: 'no-cache', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10_000),
    }).then(async result => result.ok ? readIndex(await result.json()) : {}).catch(() => ({}))
    void loading.then(setIndex)
  }, [])
  return index
}
