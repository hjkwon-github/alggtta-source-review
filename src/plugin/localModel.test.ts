import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { test, type TestContext } from 'node:test'
import { generateLocal, supportsLocalModel, type ModelEvent } from './localModel.ts'

// Never download weights in CI. Simulate only the dedicated worker boundary.
function browser(t: TestContext, supported = true) {
  const messages: unknown[] = []
  const workers: StubWorker[] = []
  class StubWorker {
    terminated = false
    onmessage?: (event: { data: ModelEvent }) => void
    constructor() { workers.push(this) }
    send(data: ModelEvent) { this.onmessage?.({ data }) }
    postMessage(message: unknown) { messages.push(message) }
    terminate() { this.terminated = true }
  }
  const gpu = {
    async requestAdapter() {
      return {
        features: new Set(supported ? ['shader-f16'] : []),
        limits: {
          maxBufferSize: 2 ** 28, maxStorageBufferBindingSize: 2 ** 27,
          maxComputeWorkgroupStorageSize: 32768, maxStorageBuffersPerShaderStage: 10,
        },
      }
    },
  }
  for (const [key, value] of Object.entries({ Worker: StubWorker, navigator: { gpu }, isSecureContext: true })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  return { workers, messages }
}

test('capability checks and preflight failures never start a model download', async t => {
  const { workers } = browser(t, false)
  assert.equal(await supportsLocalModel(), false)
  await assert.rejects(generateLocal('요약', '본문'), /WebGPU/)
  await assert.rejects(generateLocal(' ', '본문'), /요청/)
  await assert.rejects(generateLocal('요약', '가'.repeat(1800)), /1,800/)
  await assert.rejects(generateLocal('요약', '본문', { signal: AbortSignal.abort() }), { name: 'AbortError' })
  assert.equal(workers.length, 0)
})

test('prompt and paragraph stay outside the worker until downloads finish', async t => {
  const { messages, workers } = browser(t)
  const progress: number[] = []
  assert.equal(await supportsLocalModel(), true)
  assert.equal(workers.length, 0)
  const result = generateLocal('요약', '비공개 문단', { progress: ratio => progress.push(ratio) })
  await setImmediate()
  const [worker] = workers
  worker.send({ type: 'progress', ratio: 0.9 })
  worker.send({ type: 'progress', ratio: 0.8 })
  assert.deepEqual(messages, [])
  worker.send({ type: 'ready' })
  assert.deepEqual(messages, [{ instruction: '요약', input: '비공개 문단' }])
  assert.deepEqual(progress, [0.9, 0.9, 1])
  worker.send({ type: 'result', text: '<think>\n\n</think>\n\n요약입니다. ' })
  assert.equal(await result, '요약입니다.')
  assert.ok(worker.terminated)
})

test('aborting either downloads or inference disposes of the worker', async t => {
  const { messages, workers } = browser(t)
  for (const ready of [false, true]) {
    const controller = new AbortController()
    const result = generateLocal('작성', '', { signal: controller.signal })
    await setImmediate()
    const worker = workers.at(-1)!
    if (ready) worker.send({ type: 'ready' })
    controller.abort()
    await assert.rejects(result, { name: 'AbortError' })
    assert.ok(worker.terminated)
    assert.equal(messages.length, Number(ready))
  }
})

test('empty results and worker failures are not successful suggestions', async t => {
  const { workers } = browser(t)
  for (const data of [{ type: 'error' }, { type: 'result', text: '<think>\n</think>' }] as const) {
    const result = generateLocal('요약', '예시')
    await setImmediate()
    const worker = workers.at(-1)!
    worker.send(data)
    await assert.rejects(result)
    assert.ok(worker.terminated)
  }
})
