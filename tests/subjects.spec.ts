import { expect, test, type Page } from '@playwright/test'
import { categoryUrl, validateComparison } from '../src/data'
import { CATEGORIES, SLUGS, type Question } from '../src/questions'
import { sample } from '../src/sample'

const laptops = CATEGORIES.find(category => category.key === 'products-electronics-computers')!
const original = { domain: 'laptops.example.com', title: '노트북 비교 자료', url: 'https://laptops.example.com/review' }
const questions: Question[] = [
  { topic: 'studentLaptop' as const, question: '대학생 노트북 추천해 줘', links: 2 },
  { topic: 'gamingLaptop' as const, question: '게이밍 노트북 추천해 줘', links: 5 },
].map(({ topic, question, links }) => ({
  topic, question, week: sample.currentWeek, warnings: [], mentions: [{ name: '측정된 노트북', count: 4, trials: 6 }],
  services: [{ name: 'ChatGPT', links }, { name: 'Gemini', links: 1 }],
  sources: [{ ...original, models: ['ChatGPT'] }],
}))
const [student, gaming] = questions
const snapshot = validateComparison({
  ...sample, category: laptops.name, sourceUrl: categoryUrl(laptops), mode: 'api', questions, warnings: [],
  sources: [{ ...original, week: sample.currentWeek, previous: 2, current: 3, kind: 'increased' }],
}, laptops)

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const body = (page: Page) => page.getByLabel('문서 본문', { exact: true })
const title = (page: Page) => page.getByLabel('문서 제목', { exact: true })
const chart = (page: Page) => page.getByLabel('문단에 맞는 차트').filter({ visible: true })

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  // Intercept popup navigation as well. Draft text must never be part of a topic request.
  await context.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.href === original.url) return route.fulfill({ contentType: 'text/html', body: '<title>Original</title>' })
    if (url.origin !== origin) return route.abort()
    if (url.pathname !== '/comparison.json' && !url.pathname.startsWith('/topics/')) return route.continue()
    expect(request.method()).toBe('GET')
    expect(request.postData()).toBeNull()
    expect(url.search).toBe('')
    if (url.pathname === '/comparison.json') return route.fulfill({ json: sample })
    if (url.pathname === '/topics/products-electronics-computers.json') return route.fulfill({ json: snapshot })
    expect(url.pathname).toBe('/topics/products-electronics-audio.json')
    return route.fulfill({ status: 503, json: { error: '무선 이어폰 측정 자료가 없습니다.' } })
  })
})

async function blank(page: Page) {
  await page.goto('./?new=1')
  await expectBlank(page)
}

async function expectBlank(page: Page) {
  await expect(page).toHaveURL('./?new=1')
  await expect(title(page)).toHaveValue('')
  await expect(body(page)).toBeVisible()
  await expect(body(page)).toHaveText('')
  await expect(chart(page)).toHaveCount(0)
}

async function expectLinks(page: Page, question: Question) {
  const heading = page.getByTestId('context-head')
  await expect(heading.getByRole('heading')).toHaveText(question.question)
  await expect(heading.getByRole('link')).toHaveAttribute('href', 'https://www.genrank.com/ko-kr/q/' + SLUGS[question.topic])
  await expect(chart(page)).toHaveAttribute('data-chart', 'links')
  await expect(chart(page).getByRole('button', { name: /ChatGPT/ })).toContainText(String(question.services[0].links))
}

test('starting a new subject in the same tab preserves edits to the coffee example', async ({ page }) => {
  await page.goto('./')
  const coffee = page.getByLabel('샘플 문서 본문', { exact: true })
  await expect(coffee).toContainText('커피머신')
  const note = '전자동 커피머신의 세척 방법을 더 살펴봅니다.'
  await coffee.locator('p').last().click()
  await page.keyboard.insertText(note)
  await expect(coffee).toContainText(note)
  const edited = await coffee.textContent()

  await button(page, '주제 새로 만들기').click()
  await expectBlank(page)
  await button(page, '노트북').click()
  const draft = '게이밍 노트북 인용 수'
  await body(page).locator('p').first().click()
  await page.keyboard.insertText(draft)
  await expect(body(page)).toHaveText(draft)
  await expectLinks(page, gaming)

  await button(page, '커피머신 예시로 돌아가기').click()
  await expect(page).not.toHaveURL('./?new=1')
  await expect(coffee).toBeVisible()
  await expect(coffee).toHaveText(edited!)
  await expect(body(page)).toBeHidden()
  await button(page, '주제 새로 만들기').click()
  await button(page, '이어서 쓰기').click()
  await expect(body(page)).toHaveText(draft)
  await page.goBack()
  await expect(coffee).toHaveText(edited!)
  await page.goForward()
  await expect(body(page)).toHaveText(draft)
})

test('selecting a new subject resets approvals without replacing the draft', async ({ page }) => {
  await blank(page)
  await page.getByLabel('주제 검색', { exact: true }).fill('노트북')
  await button(page, '노트북').click()
  const draft = '게이밍 노트북 인용 수'
  await body(page).locator('p').first().click()
  await page.keyboard.insertText(draft)
  await expectLinks(page, gaming)

  const checkbox = page.getByRole('checkbox', { name: original.domain + ' 원문 확인 및 선택' })
  await expect(checkbox).toBeDisabled()
  const [popup] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('link', { name: original.domain + ' 원문 열기' }).click(),
  ])
  await expect(popup).toHaveURL(original.url)
  await popup.close()
  await page.bringToFront()
  await checkbox.check()
  await expect(page.getByTestId('preview')).toBeEnabled()

  await button(page, '주제 변경').click()
  await button(page, '커피머신').click()
  await button(page, '주간 출처 변화').click()
  await expect(page.getByRole('link', { name: sample.sources[0].domain + ' 원문 열기' })).toBeVisible()
  await expect(page.getByTestId('preview')).toBeDisabled()
  await expect(button(page, original.title + ' 선택 해제')).toHaveCount(0)
  await expect(body(page)).toHaveText(draft)
  await expect(body(page).locator('a')).toHaveCount(0)
})

test('a mobile title alone finds the subject and lets the author switch related questions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await blank(page)
  await title(page).fill('노트북 추천')
  const cards = page.getByLabel('질문별 인용 링크 수')
  await expect(cards.getByRole('button')).toHaveCount(2)
  await expect(cards.locator('strong')).toHaveText(['3개', '6개'])
  await cards.getByRole('button', { name: /대학생/ }).click()
  await expectLinks(page, student)
  await button(page, '관련 질문 다시 보기').click()
  await cards.getByRole('button', { name: /게이밍/ }).click()
  await expectLinks(page, gaming)
  await expect(title(page)).toHaveValue('노트북 추천')
  await expect(body(page)).toHaveText('')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('missing data for a different subject never shows the previous chart or sources', async ({ page }) => {
  await blank(page)
  await title(page).fill('대학생 노트북 인용 수')
  await expectLinks(page, student)
  await button(page, '주제 변경').click()
  await button(page, '무선 이어폰').click()
  await expect(page.getByRole('alert').filter({ hasText: /측정|자료/ })).toBeVisible()
  await expect(button(page, '다시 시도')).toBeVisible()
  await expect(chart(page)).toHaveCount(0)
  await expect(page.locator('.source-row')).toHaveCount(0)
  await expect(title(page)).toHaveValue('대학생 노트북 인용 수')
})

test('a custom subject keeps writing private and never substitutes a coffee comparison', async ({ page }) => {
  const requests: string[] = []
  page.on('request', r => {
    if (r.url().includes('PrivateDraft') || /\/topics\/|comparison\.json/.test(r.url())) requests.push(r.url())
  })
  await blank(page)
  const query = page.getByLabel('주제 검색')
  await query.fill('PrivateDraft 동네 도서관')
  await query.press('Enter')
  await expect(page.getByText('자유 주제로 작성 중입니다')).toBeVisible()
  await expect(page.getByLabel('작성 주제 선택')).toContainText('동네 도서관')
  await title(page).fill('도서관 책 대여 기록')
  await title(page).press('Enter')
  await expect(body(page)).toBeFocused()
  await page.keyboard.insertText('PrivateDraft 도서관에서 빌린 책')
  await expect(body(page)).toHaveText('PrivateDraft 도서관에서 빌린 책')
  await expect(chart(page)).toHaveCount(0)
  expect(requests).toEqual([])
  await button(page, '새 문서').click()
  await button(page, '취소').click()
  await expect(body(page)).toContainText('PrivateDraft')
  await button(page, '새 문서').click()
  await button(page, '새 문서 시작').click()
  await expect(title(page)).toHaveValue('')
  await expect(body(page)).toHaveText('')
  await expect(button(page, '노트북')).toBeVisible()
})

test('recognizes a topic in body text, keeps focus, and only applies an approved link once', async ({ page }) => {
  await blank(page)
  const draft = '대학생 노트북 인용 수'
  await body(page).locator('p').click()
  await page.keyboard.insertText(draft)
  await expectLinks(page, student)
  await expect(body(page)).toBeFocused()
  const [popup] = await Promise.all([page.context().waitForEvent('page'),
    page.getByRole('link', { name: original.domain + ' 원문 열기' }).click()])
  await popup.close()
  await page.bringToFront()
  await page.getByRole('checkbox').check()
  await page.getByTestId('preview').click()
  await expect(body(page)).toHaveText(draft)
  await page.getByTestId('apply').click()
  await expect(body(page).locator('a')).toHaveAttribute('href', original.url)
  await expect(body(page)).toContainText(sample.currentWeek)
  await button(page, '주제 변경').click()
  await button(page, '커피머신').click()
  await expect(body(page).locator('a')).toHaveAttribute('href', original.url)
  await button(page, '실행 취소').click()
  await expect(body(page)).toHaveText(draft)
})

test('specific paragraphs override a broad title, and an explicit comparison overrides a narrow title', async ({ page }) => {
  await blank(page)
  await title(page).fill('대학생 노트북')
  await body(page).locator('p').click()
  await page.keyboard.insertText('강의실에서 쓸 노트북을 살펴보자.')
  await expect(chart(page)).toHaveAttribute('data-chart', 'mentions')
  await page.keyboard.press('Enter')
  await page.keyboard.insertText('게이밍 노트북은 그래픽 성능을 따져 봐야 한다.')
  await expect(chart(page)).toHaveAttribute('data-chart', 'matrix')
  await expect(page.getByTestId('context-head')).toContainText(gaming.question)
  await page.keyboard.press('Enter')
  await page.keyboard.insertText('대학생 노트북과 게이밍 노트북 비교')
  await expect(page.locator('.related button')).toHaveCount(2)
  await button(page, '1문단 대학생용').click()
  await expect(chart(page)).toHaveAttribute('data-chart', 'mentions')
  await button(page, '2문단 게이밍').click()
  await expect(chart(page)).toHaveAttribute('data-chart', 'matrix')
  await expect(body(page).locator('a')).toHaveCount(0)
})
