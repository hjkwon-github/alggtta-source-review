import { useCallback, useEffect, useRef, useState } from 'react'
import type { OnAIRequestV2 } from '@alggtta/editor/ai'
import { editorText } from '../plugin/editorText'
import { reviewQuestion, selectClaim } from '../plugin/reviewQuestion'
import type { Question } from '../questions'

type Generation = {
  instruction: string
  input: string
  question?: Question
  controller: AbortController
  resolve: (value: string | null) => void
  detach?: () => void
}

type Status = 'checking' | 'confirm' | 'unsupported' | 'running' | 'failed' | 'unmatched' | 'result'

// The inference worker receives text only after a user confirms. Nothing from
// this object is interpolated into a model URL, persisted, or sent to GenRank.
export function useDeviceAI() {
  const current = useRef<Generation | null>(null)
  const [status, setStatus] = useState<Status>()
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ReturnType<typeof reviewQuestion>>(null)

  const finish = useCallback((value: string | null = null) => {
    const job = current.current
    if (!job) return
    current.current = null
    job.detach?.()
    job.controller.abort()
    job.resolve(value)
    setStatus(undefined)
    setResult(null)
  }, [])
  useEffect(() => () => finish(), [finish])

  const prepare = useCallback((instruction: string, input: string, question?: Question, signal?: AbortSignal) => {
    if (signal?.aborted || current.current) return Promise.resolve(null)
    return new Promise<string | null>(resolve => {
      const job: Generation = { instruction, input, question, controller: new AbortController(), resolve }
      current.current = job
      if (signal) {
        const cancel = () => { if (current.current === job) finish() }
        signal.addEventListener('abort', cancel, { once: true })
        job.detach = () => signal.removeEventListener('abort', cancel)
      }
      setStatus('checking')
      setProgress(0)
      void import('../plugin/localModel').then(mod => mod.supportsLocalModel()).then(available => {
        if (current.current === job) setStatus(available ? 'confirm' : 'unsupported')
      }).catch(() => { if (current.current === job) setStatus('failed') })
    })
  }, [finish])

  const onAIRequestV2 = useCallback<OnAIRequestV2>(async request => {
    const { instruction, input } = editorText(request.prompt, request.selection.text, request.selection.parentContext.text)
    if (instruction.length > 500 || input.length > 1000) {
      return { type: 'error', message: '선택한 글을 1,000자 이내, 요청을 500자 이내로 줄여 주세요.', retryable: false }
    }
    const text = await prepare(instruction, input, undefined, request.signal)
    if (!text) return { type: 'error', message: '기기 AI 요청을 중단했습니다.', retryable: false }
    return { type: 'result', contentType: 'text', content: text, model: 'Qwen3 0.6B · 기기 내 생성' }
  }, [prepare])

  function review(question: Question, paragraph: string) {
    void prepare(selectClaim, paragraph.slice(0, 600), question)
  }

  async function start() {
    const job = current.current
    if (!job || status !== 'confirm') return
    setStatus('running')
    try {
      const { generateLocal } = await import('../plugin/localModel')
      if (current.current !== job) return
      const text = await generateLocal(job.instruction, job.input, {
        signal: job.controller.signal, pickSentence: !!job.question,
        progress: n => { if (current.current === job) setProgress(Math.max(0, Math.min(1, n))) },
      })
      if (current.current !== job) return
      if (!text.trim()) throw Error('empty result')
      if (!job.question) return finish(text)
      const check = reviewQuestion(job.input, text, job.question)
      setResult(check)
      setStatus(check ? 'result' : 'unmatched')
    } catch {
      if (current.current === job) setStatus('failed')
    }
  }

  return { status, progress, result, start, close: () => finish(), review, onAIRequestV2,
    isEditor: !current.current?.question }
}
