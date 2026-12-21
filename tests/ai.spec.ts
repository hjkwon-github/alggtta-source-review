import { expect, test, type Page } from '@playwright/test'
import { questionSamples } from '../src/questionSamples'
import { sample } from '../src/sample'

const automatic = questionSamples[0]
const names = [['제품 A', '제품 B'], ['제품 B'], [], ['제품 A', '제품 B'], ['제품 B'], undefined]
const enriched = {
  ...automatic,
  services: automatic.services.map((s, i) => ({ ...s, products: names[i] })),
}
const tab = (page: Page) => page.getByRole('button', { name: 'AI 답변', exact: true })
const generate = (page: Page) => page.getByRole('button', { name: '기기 AI로 검수 문장 찾기' })

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname !== '/comparison.json') return route.continue()
    return route.fulfill({ json: { ...sample, questions: [enriched, ...questionSamples.slice(1)] } })
  })
})

test('count shared products only for reporting services and jump to unapproved sources', async ({ page }) => {
  await page.goto('./?sample=coffee')
  await page.locator('.ProseMirror p').nth(1).click()
  await tab(page).click()
  const comparison = page.getByLabel('AI 답변 비교')
  await expect(comparison.locator('.answer-score')).toContainText(['제품 B4/5곳', '제품 A2/5곳'])
  await expect(comparison.locator('.answer-marks i[data-hit=true]')).toHaveCount(6)
  await expect(comparison.locator('.answer-row')).toHaveCount(6)
  await expect(comparison).toContainText('언급 제품 없음')
  await expect(comparison).toContainText('제품 정보 없음')
  await comparison.getByRole('button', { name: /ChatGPT/ }).click()
  const sources = page.locator('.context-sources')
  await expect(sources).toBeFocused()
  await expect(sources.getByRole('checkbox')).toHaveCount(1)
  await expect(sources.getByRole('checkbox')).toBeDisabled()
  await expect(sources).toContainText('philips.co.kr')
  await expect(page.locator('.ProseMirror a')).toHaveCount(0)
})

test('AI data follows the paragraph and does not claim missing products or device capabilities', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await page.goto('./?sample=coffee')
  await page.locator('.ProseMirror p').nth(1).click()
  await tab(page).click()
  await expect(page.locator('.answer-score')).toHaveCount(2)
  await page.locator('.ProseMirror p').nth(2).click()
  await expect(page.locator('.answer-summary')).toContainText('답변이 부족합니다')
  await expect(page.locator('.answer-score')).toHaveCount(0)
  await generate(page).click()
  await expect(page.getByRole('dialog')).toContainText('WebGPU')
  await expect(page.getByRole('button', { name: '모델 불러와 생성' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('device review asks before download, is cancellable and never auto-inserts generated text', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', { value: {
      requestAdapter: async () => ({
        features: new Set(['shader-f16']),
        limits: { maxBufferSize: 2 ** 28, maxStorageBufferBindingSize: 2 ** 27,
          maxComputeWorkgroupStorageSize: 32768, maxStorageBuffersPerShaderStage: 10 },
      }),
    } })
    let workers = 0
    Object.defineProperty(window, 'Worker', { value: class {
      onmessage?: (event: MessageEvent) => void
      constructor(url: string | URL) {
        if (!String(url).includes('localModel.worker')) throw Error('Unexpected worker')
        document.body.dataset.workers = String(++workers)
        if (workers > 1) setTimeout(() => this.onmessage?.(new MessageEvent('message', { data: { type: 'ready' } })), 10)
      }
      postMessage({ input, pickSentence }: { input: string, pickSentence: boolean }) {
        const text = pickSentence && input.includes('Draft217') && !input.includes('제품 A') ? '1' : ''
        this.onmessage?.(new MessageEvent('message', { data: { type: 'result', text } }))
      }
      terminate() { document.body.dataset.terminated = String(workers) }
    } })
  })
  await page.goto('./?sample=coffee')
  await page.locator('.ProseMirror p').nth(1).click()
  const unexpected: string[] = []
  page.on('request', request => {
    if (request.method() !== 'GET' || request.url().includes('Draft217') ||
        /huggingface\.co|raw\.githubusercontent\.com|localModel\.worker/.test(request.url())) unexpected.push(request.url())
  })
  await page.keyboard.press('End')
  await page.keyboard.insertText(' Draft217 전자동 커피머신')
  await tab(page).click()
  const before = await page.locator('.ProseMirror').innerText()
  const dialog = page.getByRole('dialog', { name: 'AI 검수 질문' })
  const start = dialog.getByRole('button', { name: '모델 불러와 생성' })
  await generate(page).click()
  await expect(dialog).toContainText('350MB')
  await dialog.getByRole('button', { name: '취소' }).click()
  await expect(page.locator('body')).not.toHaveAttribute('data-workers')
  await generate(page).click()
  await start.click()
  await expect(page.locator('body')).toHaveAttribute('data-workers', '1')
  await dialog.getByRole('button', { name: '중단' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-terminated', '1')
  await generate(page).click()
  await start.click()
  await expect(dialog).toContainText('AI가 고른 문장')
  await expect(dialog).toContainText('제품 A')
  await expect(dialog.getByRole('link', { name: '대표 원문 열기' })).toHaveAttribute('href', automatic.sources[2].url)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  expect(await page.locator('.ProseMirror').innerText()).toBe(before)
  expect(unexpected).toEqual([])
})

test('AI tabs, answer labels and model button fit narrow screens', async ({ page }) => {
  await page.goto('./?sample=coffee')
  await page.locator('.ProseMirror p').nth(1).click()
  await tab(page).click()
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(generate(page)).toBeVisible()
    const fits = await page.locator('.panel-heading, .answer-comparison, .answer-summary').evaluateAll(elements =>
      elements.every(e => e.scrollWidth <= e.clientWidth + 1))
    expect(fits).toBeTruthy()
  }
})
