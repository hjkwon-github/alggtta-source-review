interface LocalOptions {
  signal?: AbortSignal
  pickSentence?: boolean
  /** Model loading progress, from 0 to 1. Generation starts at 1. */
  progress?: (ratio: number) => void
}

export type ModelEvent =
  | { type: 'progress', ratio: number }
  | { type: 'ready' }
  | { type: 'result', text: string }
  | { type: 'error' }

/** Probe the same limits WebLLM requests, without fetching any model files. */
export async function supportsLocalModel(): Promise<boolean> {
  if (typeof Worker === 'undefined' || !globalThis.isSecureContext) return false
  try {
    const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
    if (!adapter?.features.has('shader-f16')) return false
    const limits = adapter.limits
    return limits.maxBufferSize >= 2 ** 28 && limits.maxStorageBufferBindingSize >= 2 ** 27 &&
      limits.maxComputeWorkgroupStorageSize >= 32768 && limits.maxStorageBuffersPerShaderStage >= 10
  } catch {
    return false
  }
}

/** Start a fresh, disposable worker only after the user opts in. */
export async function generateLocal(
  instruction: string, input: string, { signal, progress, pickSentence }: LocalOptions = {},
): Promise<string> {
  signal?.throwIfAborted()
  if (!instruction.trim()) throw Error('요청을 입력해 주세요.')
  if (instruction.length + input.length > 1800) throw Error('요청과 참고할 글을 합쳐 1,800자 이내로 줄여 주세요.')
  const supported = await supportsLocalModel()
  signal?.throwIfAborted()
  if (!supported) throw Error('이 기기에서는 로컬 AI에 필요한 WebGPU 기능을 사용할 수 없습니다.')

  const worker = new Worker(new URL('./localModel.worker.ts', import.meta.url), { type: 'module' })
  let abort: (() => void) | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise<string>((resolve, reject) => {
      abort = () => reject(signal?.reason ?? new DOMException('취소됨', 'AbortError'))
      signal?.addEventListener('abort', abort, { once: true })
      timer = setTimeout(() => reject(Error('로컬 AI 응답 시간이 초과되었습니다.')), 10 * 60_000)
      const fail = () => reject(Error('로컬 AI를 실행하지 못했습니다. 연결 상태와 기기 메모리를 확인해 주세요.'))
      let loaded = 0
      worker.onerror = fail
      worker.onmessageerror = fail
      worker.onmessage = ({ data }: MessageEvent<ModelEvent>) => {
        if (signal?.aborted) return
        switch (data.type) {
          case 'progress':
            // WebLLM resets its progress between loading and compilation.
            loaded = Math.max(loaded, Math.min(data.ratio, 0.99))
            progress?.(loaded)
            break
          case 'ready':
            worker.postMessage({ instruction, input, ...(pickSentence && { pickSentence }) })
            progress?.(1)
            break
          case 'result': {
            // Qwen3's non-thinking template emits an empty <think> prefix.
            const text = data.text.replace(/<think>[\s\S]*?<\/think>/gi, '')
              .replace(/<think>[\s\S]*$/i, '').trim()
            if (!text) reject(Error('생성된 문장이 없습니다. 요청을 바꿔 주세요.'))
            else resolve(text)
            break
          }
          default: fail()
        }
      }
    })
  } finally {
    clearTimeout(timer)
    if (abort) signal?.removeEventListener('abort', abort)
    worker.terminate()
  }
}
