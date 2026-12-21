import { expect, test, type Page } from '@playwright/test'
import { questionSamples } from '../src/questionSamples'
import { SLUGS, type Question, type Reference } from '../src/questions'
import { sample } from '../src/sample'

const [automatic, drip, espresso] = questionSamples
const paragraphs = (page: Page) => page.locator('.ProseMirror p')
const chart = (page: Page) => page.getByLabel('문단에 맞는 차트')
const rows = (page: Page) => page.locator('.context-sources .source-row')
const choices = (page: Page) => page.getByRole('group', { name: '차트 선택' })

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const urls = questionSamples.flatMap(question => question.sources.map(s => s.url))
  await context.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === origin) {
      if (url.pathname !== '/comparison.json') return route.continue()
      expect(request.method()).toBe('GET')
      expect(request.postData()).toBeNull()
      expect(url.search).toBe('')
      return route.fulfill({ json: sample })
    }
    if (urls.includes(url.href)) return route.fulfill({ contentType: 'text/html', body: '<title>Original</title>' })
    return route.abort()
  })
})

async function expectContext(page: Page, question: Question, kind: string) {
  const heading = page.getByTestId('context-head')
  await expect(heading.getByRole('heading')).toHaveText(question.question)
  await expect(heading.getByRole('link')).toHaveAttribute('href', 'https://www.genrank.com/ko-kr/q/' + SLUGS[question.topic])
  await expect(chart(page)).toHaveAttribute('data-chart', kind)
  await expect(chart(page).locator('figure')).toBeVisible()
}

async function start(page: Page) {
  await page.goto('./')
  await expect(page.locator('.related b')).toHaveText(['전자동', '드립', '에스프레소'])
}

test('the four sample paragraphs automatically switch both question and chart', async ({ page }) => {
  await start(page)
  const article = paragraphs(page)
  await article.nth(1).click()
  await expectContext(page, automatic, 'matrix')
  await article.nth(2).click()
  await expectContext(page, drip, 'mentions')
  await expect(chart(page)).toContainText(drip.mentions[0].name)
  await article.nth(3).click()
  await expectContext(page, espresso, 'history')
  await article.first().click()
  await expect(page.locator('.related button')).toHaveCount(3)
  await expect(chart(page)).toHaveCount(0)
})

test('paragraph shortcuts follow edited text, change chart findings, and never insert links', async ({ page }) => {
  await start(page)
  const tabs = page.getByRole('group', { name: '문단 이동' })
  const before = await page.locator('.ProseMirror').innerText()
  await tabs.getByRole('button', { name: '2문단 전자동' }).click()
  await expectContext(page, automatic, 'matrix')
  await expect(chart(page).getByRole('status')).toContainText('같은 사이트를 인용한 AI')
  await tabs.getByRole('button', { name: '3문단 드립' }).click()
  await expectContext(page, drip, 'mentions')
  await expect(chart(page).getByRole('status')).toContainText('최고 언급 비율')
  await tabs.getByRole('button', { name: '4문단 반자동' }).click()
  await expectContext(page, espresso, 'history')
  await expect(chart(page).getByRole('status')).toContainText('주간 순위 최대 변화')
  await expect(page.locator('.review-target')).toContainText('분쇄도')
  expect(await page.locator('.ProseMirror').innerText()).toEqual(before)
  await page.getByRole('button', { name: '주간 출처 변화', exact: true }).click()
  await paragraphs(page).nth(1).click()
  await expectContext(page, automatic, 'matrix')
  await paragraphs(page).last().click()
  await page.keyboard.insertText('드립 커피머신 추세')
  await expect(tabs.getByRole('button', { name: '5문단 드립' })).toHaveAttribute('aria-pressed', 'true')
  await expectContext(page, drip, 'history')
  await expect(page.locator('.ProseMirror a')).toHaveCount(0)
})

test('same-length edits refresh the chart without sending the text or fetching new data', async ({ page }) => {
  await start(page)
  const marker = 'LocalDraft729'
  const requests: string[] = []
  page.on('request', request => {
    if (['fetch', 'xhr'].includes(request.resourceType()) ||
        [request.url(), request.postData(), JSON.stringify(request.headers())].some(s => s?.includes(marker))) {
      requests.push(request.url())
    }
  })
  await paragraphs(page).last().click()
  await page.keyboard.insertText(marker + ' 커피머신 전자동')
  await expectContext(page, automatic, 'matrix')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.insertText('반자동')
  await expect(paragraphs(page).last()).toHaveText(marker + ' 커피머신 반자동')
  await expectContext(page, espresso, 'history')
  await page.keyboard.insertText(' 제품 비교')
  await expectContext(page, espresso, 'mentions')
  expect(requests).toEqual([])
})

test('unrelated and ambiguous text remove stale sources and keep weekly access', async ({ page }) => {
  await start(page)
  await paragraphs(page).last().click()
  await page.keyboard.insertText('세탁기 청소 요령')
  await expect(page.getByRole('heading', { name: '연결된 질문이 없습니다' })).toBeVisible()
  await expect(page.locator('.typed-count')).toContainText('9자')
  await expect(chart(page)).toHaveCount(0)
  await expect(page.locator('.source-row')).toHaveCount(0)
  await page.getByRole('button', { name: '주간 출처 변화 보기' }).click()
  await expect(page.locator('.source-row').first()).toBeVisible()
  await paragraphs(page).last().click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.insertText('전자동과 반자동 커피머신 비교')
  await expect(page.getByRole('heading', { name: '관련 질문 2개' })).toBeVisible()
  await expect(page.locator('.related b')).toHaveText(['전자동', '에스프레소'])
  await expect(chart(page)).toHaveCount(0)
  await expect(page.locator('.source-row')).toHaveCount(0)
})

test('broad coffee input compares measured questions and a new edit restores automatic selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page)
  const last = paragraphs(page).last()
  await last.click()
  await page.keyboard.insertText('커피머신 추천')
  await expect(page.locator('.jump-to-chart')).toContainText('관련 질문 3개')
  await page.locator('.jump-to-chart').click()
  const cards = page.getByLabel('질문별 인용 링크 수')
  await expect(cards.locator('strong')).toHaveText(questionSamples.map(q =>
    q.services.reduce((sum, s) => sum + (s.links ?? 0), 0) + '개'))
  await expect(cards.locator('button')).toHaveCount(3)
  await expect(page.locator('.source-row')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await cards.getByRole('button', { name: /드립/ }).click()
  await expectContext(page, drip, 'links')
  await page.getByRole('button', { name: '관련 질문 다시 보기' }).click()
  await cards.getByRole('button', { name: /전자동/ }).click()
  await expectContext(page, automatic, 'links')
  await last.click()
  await page.keyboard.press('End')
  await page.keyboard.insertText(' 에스프레소')
  await expectContext(page, espresso, 'history')
  await expect(page.locator('.ProseMirror a')).toHaveCount(0)
})

test('typing leaves the weekly tab, clears manual filters and returns to the visible chart', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: '주간 출처 변화', exact: true }).click()
  await paragraphs(page).last().click()
  await page.keyboard.insertText('드립 커피머신 제품 비교')
  await expectContext(page, drip, 'mentions')
  await choices(page).getByRole('button', { name: '인용 수' }).click()
  await chart(page).getByRole('button', { name: /ChatGPT/ }).click()
  await page.getByRole('button', { name: /검수할 원문 .*개 보기/ }).click()
  await expect(rows(page).first()).toBeInViewport()
  await paragraphs(page).last().click()
  await page.keyboard.press('End')
  await page.keyboard.insertText(' 추천')
  await expectContext(page, drip, 'mentions')
  await expect(chart(page)).toBeInViewport()
  await expect(rows(page)).toHaveCount(drip.sources.length)
  await page.keyboard.insertText(' 순위')
  await expectContext(page, drip, 'history')
  await page.keyboard.insertText(' 인용 수')
  await expectContext(page, drip, 'links')
})

test('slash keeps the caret in the document for immediate keyboard input', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: '주간 출처 변화', exact: true }).click()
  await paragraphs(page).last().click()
  await page.keyboard.insertText('/출처검수')
  await page.keyboard.press('Enter')
  await expectContext(page, espresso, 'history')
  await expect(page.locator('.ProseMirror')).toBeFocused()
  await page.keyboard.type('drip coffee')
  await expect(paragraphs(page).last()).toHaveText('drip coffee')
  await expectContext(page, drip, 'mentions')
})

test('Korean composition updates the active paragraph without changing focus', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'IME composition uses the Chromium DevTools input protocol')
  await start(page)
  await paragraphs(page).last().click()
  const session = await page.context().newCDPSession(page)
  try {
    for (const text of ['ㄷ', '드', '드리', '드립']) {
      await session.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
    }
    await expectContext(page, drip, 'mentions')
    await page.keyboard.insertText('드립')
    await page.keyboard.insertText(' 커피머신 추이')
    await expect(paragraphs(page).last()).toHaveText('드립 커피머신 추이')
    await expectContext(page, drip, 'history')
    await expect(page.locator('.ProseMirror')).toBeFocused()
  } finally { await session.detach() }
})

test('closed panel keeps its live summary until explicitly reopened', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: '검수 닫기' }).click()
  await paragraphs(page).last().click()
  await page.keyboard.insertText('드립 커피머신 추이')
  await expect(page.locator('#review')).toBeHidden()
  await expect(page.locator('.jump-to-chart')).toContainText('드립 · 주간 추이')
  await page.locator('.jump-to-chart').click()
  await expectContext(page, drip, 'history')
  await expect(page.locator('#review')).toBeFocused()
})

test('manual chart selection, service filters and week controls reflect their measurements', async ({ page }) => {
  await start(page)
  await page.locator('.related button').first().click()
  await expectContext(page, automatic, 'links')
  const chatGPT = chart(page).getByRole('button', { name: /ChatGPT/ })
  await chatGPT.click()
  await expect(chatGPT).toHaveAttribute('aria-pressed', 'true')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toContainText(['philips.co.kr'])
  await page.getByRole('button', { name: '서비스 필터 해제' }).click()
  await expect(rows(page)).toHaveCount(automatic.sources.length)

  await choices(page).getByRole('button', { name: '교차 인용' }).click()
  await expectContext(page, automatic, 'matrix')
  const matrix = chart(page).getByRole('table')
  await matrix.getByRole('button', { name: 'Gemini' }).click()
  const cited = automatic.sources.filter(source => source.models.includes('Gemini'))
  await expect(rows(page)).toHaveCount(cited.length)
  await expect(rows(page)).toContainText(cited.map(s => s.domain))

  await choices(page).getByRole('button', { name: '주간 추이' }).click()
  await expectContext(page, automatic, 'history')
  await expect(rows(page)).toHaveCount(automatic.sources.length)
  const { weeks, series } = automatic.history!
  const control = page.getByRole('group', { name: '추이 측정 주' })
  for (const index of [0, weeks.length - 1]) {
    const button = control.getByRole('button', { name: weeks[index] })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(chart(page).locator('.history-legend strong')).toHaveText(series.map(s => s.values[index] + '위'))
  }
})

async function visit(page: Page, source: Reference) {
  const link = rows(page).getByRole('link', { name: source.domain + ' 원문 열기' })
  await expect(link).toHaveAttribute('href', source.url)
  const [popup] = await Promise.all([page.context().waitForEvent('page'), link.click()])
  await expect(popup).toHaveURL(source.url)
  await popup.close()
  await page.bringToFront()
}

test('a different URL on the same domain requires its own visit before approval', async ({ page }) => {
  await start(page)
  await page.locator('.related button').first().click()
  await expectContext(page, automatic, 'links')
  const domain = 'philips.co.kr'
  const first = automatic.sources.find(s => s.domain === domain)!
  const second = drip.sources.find(s => s.domain === domain)!
  expect(first.url).not.toBe(second.url)
  const checkbox = rows(page).getByRole('checkbox', { name: domain + ' 원문 확인 및 선택' })
  await visit(page, first)
  await expect(checkbox).toBeEnabled()
  await paragraphs(page).nth(2).click()
  await expectContext(page, drip, 'mentions')
  await expect(checkbox).toBeDisabled()
  await visit(page, second)
  await checkbox.check()
  await page.getByTestId('preview').click()
  await expect(page.getByRole('dialog').getByRole('link')).toHaveAttribute('href', second.url)
  await expect(page.locator('.ProseMirror a')).toHaveCount(0)
  await page.getByTestId('apply').click()
  await expect(page.locator('.ProseMirror a')).toHaveCount(1)
  await expect(paragraphs(page).nth(2).locator('a')).toHaveAttribute('href', second.url)
  await expect(paragraphs(page).nth(2)).toContainText(`[${domain} · ${drip.week}]`)
  await page.getByLabel('실행 취소', { exact: true }).click()
  await expect(page.locator('.ProseMirror a')).toHaveCount(0)
})

test('all chart modes and their controls fit a 390px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page)
  await page.locator('.related button').first().click()
  await expectContext(page, automatic, 'links')
  const controls = choices(page).getByRole('button')
  await expect(controls).toHaveCount(4)
  for (const button of await controls.all()) {
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(chart(page).locator('figure')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await expect(button).toBeInViewport()
  }
})

test('missing metrics show limits and disable only unavailable charts', async ({ page }) => {
  const incomplete = {
    ...espresso, history: undefined, mentions: [],
    services: espresso.services.map(row => row.name === '네이버 AI탭' ? { ...row, links: null } : row),
    warnings: ['일부 AI의 답변을 확인하지 못했습니다.'],
  }
  await page.route('**/comparison.json', route =>
    route.fulfill({ json: { ...sample, questions: [automatic, drip, incomplete] } }))
  await start(page)
  await paragraphs(page).nth(3).click()
  await expectContext(page, incomplete, 'links')
  await expect(chart(page)).toContainText('주간 추이에 필요한 측정 자료가 부족합니다.')
  await expect(choices(page).getByRole('button', { name: '주간 추이' })).toBeDisabled()
  await expect(choices(page).getByRole('button', { name: '제품 비교' })).toBeDisabled()
  await expect(chart(page).getByRole('button', { name: /네이버 AI탭/ })).toBeDisabled()
  await expect(chart(page).getByRole('button', { name: /네이버 AI탭/ })).toContainText('—')
  await expect(rows(page)).toHaveCount(espresso.sources.length)
})

test('API trends identify service counts, separate a measured zero from a missing week and date the sources', async ({ page }) => {
  const question = {
    ...espresso, warnings: [], history: { ...espresso.history, metric: 'models',
      series: [{ name: '제품 A', values: [1, null, 0, 4] }] },
  }
  const snapshot = { ...sample, mode: 'api', questions: [question],
    sources: [{ ...sample.sources[0], previous: 5, current: 4, kind: 'decreased' }] }
  await page.route('**/comparison.json', route => route.fulfill({ json: snapshot }))
  await page.goto('./?sample=coffee')
  await paragraphs(page).nth(3).click()
  await expectContext(page, espresso, 'history')
  await expect(chart(page)).toContainText('제품을 언급한 AI 서비스 수')
  const legend = chart(page).locator('.history-legend strong')
  await expect(legend).toHaveText('4곳')
  const weeks = chart(page).locator('.week-control button')
  await weeks.nth(1).click()
  await expect(legend).toHaveText('자료 없음')
  await weeks.nth(2).click()
  await expect(legend).toHaveText('0곳')
  await expect(page.locator('.source-heading')).toContainText('12.20 측정 주 기준')
})

test('jump from the mobile document to the current chart and restore automatic selection after leaving', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page)
  const jump = page.locator('.jump-to-chart')
  await paragraphs(page).nth(2).click()
  await expect(jump).toContainText('드립 · 제품 비교')
  await jump.click()
  await expect(choices(page)).toBeInViewport()
  await page.getByRole('button', { name: '검수할 원문 4개 보기' }).click()
  await expect(rows(page).first()).toBeInViewport()
  await choices(page).getByRole('button', { name: '주간 추이' }).click()
  await expectContext(page, drip, 'history')
  await paragraphs(page).nth(1).click()
  await expectContext(page, automatic, 'matrix')
  await paragraphs(page).nth(2).click()
  await expectContext(page, drip, 'mentions')
})

test('section headings inform charts without becoming an insertion target', async ({ page }) => {
  await start(page)
  await page.locator('.ProseMirror h2').nth(1).click()
  await expectContext(page, drip, 'mentions')
  await expect(page.locator('.review-target')).toHaveCount(0)
  await expect(page.getByTestId('retarget')).toBeVisible()
  await visit(page, drip.sources[0])
  await rows(page).first().locator('input').check()
  await expect(page.getByTestId('preview')).toBeDisabled()
})
