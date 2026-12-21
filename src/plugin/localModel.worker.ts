import { CreateMLCEngine, type ModelRecord } from '@mlc-ai/web-llm'
import { sentencesIn } from './reviewQuestion'
import type { ModelEvent } from './localModel'

// WebLLM 0.2.89's official Qwen3 build, with immutable artifact revisions.
const id = 'Qwen3-0.6B-q4f16_1-MLC'
const base = `https://huggingface.co/mlc-ai/${id}/resolve/8c14ce481d4c692769976ad52afea453a102df19/`
const wasm = 'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/b8abdcc3cf23f1ad9ad72c865377d246961ffdc4/web-llm-models/v0_2_87/base/Qwen3-0.6B-q4f16_1_cs1k-webgpu.wasm'
const model: ModelRecord = {
  model_id: id, model: base, model_lib: wasm,
  overrides: { context_window_size: 4096 },
  required_features: ['shader-f16'],
  integrity: {
    config: 'sha256-GQpRxWuaB6jYchJm+ORZvNGxaJvN/ylHlc0r/6ID/y0=',
    model_lib: 'sha256-snd5f/8SQLqrpngre6Zxg0+GECK5KDyT/LS7fAbQNz0=',
    tokenizer: { 'tokenizer.json': 'sha256-rrEzB6cazY/oGGHZStVKtonfdzMYgJ7tPL55S0SS2uQ=' },
  },
}

function send(event: ModelEvent) {
  self.postMessage(event)
}

// This worker has no input while downloading. Only fixed public artifact URLs
// are permitted. IndexedDB stores the assets and survives worker termination.
async function load() {
  const assets = new Set([
    wasm, base + 'mlc-chat-config.json', base + 'tokenizer.json', base + 'tensor-cache.json',
    ...Array.from({ length: 9 }, (_, i) => base + `params_shard_${i}.bin`),
  ])
  const download = self.fetch.bind(self)
  self.fetch = (resource, options) => {
    const url = resource instanceof Request ? resource.url : String(resource)
    if (!assets.has(url)) return Promise.reject(Error('허용되지 않은 모델 파일입니다.'))
    return download(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: options?.signal })
  }

  const engine = await CreateMLCEngine(id, {
    appConfig: { model_list: [model], cacheBackend: 'indexeddb' },
    logLevel: 'SILENT',
    initProgressCallback({ progress, text }) {
      const ratio = text.startsWith('Loading model from cache') ? 0.8 + 0.19 * progress : 0.8 * progress
      send({ type: 'progress', ratio })
    },
  })
  assets.clear()
  self.onmessage = async ({ data }: MessageEvent<{ instruction: string, input: string, pickSentence?: boolean }>) => {
    self.onmessage = null
    try {
      const choices = data.pickSentence ? sentencesIn(data.input) : []
      const numbered = choices.map((s, i) => String(i + 1) + '. ' + s).join('\n')
      const grammar = 'root ::= ' + choices.map((_, i) => JSON.stringify(String(i + 1))).join(' | ')
      const reference = data.input.trim() ? `원문:\n${numbered || data.input}\n\n` : ''
      const result = await engine.chat.completions.create({
        messages: [
          { role: 'system', content: '한국어 편집자입니다. 원문의 핵심 단어, 제품명과 숫자를 정확히 유지하세요. 원문에 없는 사실을 만들지 마세요. 요청한 결과만 간결하게 쓰세요. 번역할 언어를 지정하면 그 언어로, 그 외에는 한국어로 답하세요.' },
          { role: 'user', content: `${reference}요청: ${data.instruction} /no_think` },
        ],
        extra_body: { enable_thinking: false, resumable: { enabled: false } },
        ...(choices.length ? {
          response_format: { type: 'grammar' as const, grammar }, temperature: 0, max_tokens: 6,
        } : { temperature: 0.3, max_tokens: 512 }),
      })
      send({ type: 'result', text: result.choices[0]?.message.content ?? '' })
    } catch {
      send({ type: 'error' })
    }
  }
  send({ type: 'ready' })
}

void load().catch(() => send({ type: 'error' }))
