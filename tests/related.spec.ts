import { expect, test, type Page } from '@playwright/test'
import { SLUGS } from '../src/questions'
import { sample } from '../src/sample'

const headline = '드립커피와 머신커피 산미 차이'
const sentence = '드립커피와 에스프레소의 맛 차이는'
const market = '편의점 커피 시장과 에스프레소 커피'
const title = (page: Page) => page.getByLabel('문서 제목', { exact: true })
const body = (page: Page) => page.getByLabel('문서 본문', { exact: true })
const review = (page: Page) => page.locator('#review:visible')
const questions = (page: Page) => review(page).locator('[aria-label="관련 GenRank 질문"] .related-question')

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  await context.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname !== '/comparison.json' && !url.pathname.startsWith('/topics/')) return route.continue()
    expect(request.method()).toBe('GET')
    expect(request.postData()).toBeNull()
    expect(url.search).toBe('')
    if (url.pathname === '/comparison.json') return route.fulfill({ json: sample })
    return route.fulfill({ status: 503, json: { error: '자료를 확인할 수 없습니다.' } })
  })
})

async function expectBlank(page: Page) {
  await expect(title(page)).toHaveValue('')
  await expect(body(page)).toBeVisible()
  await expect(body(page)).toHaveText('')
  await expect(questions(page)).toHaveCount(0)
  await expect(review(page).locator('.taste')).toHaveCount(0)
}

test('the author can inspect and leave each measured question suggested for a taste comparison', async ({ page }) => {
  await page.goto('./?new=1')
  await expectBlank(page)
  await title(page).fill(headline)
  await body(page).locator('p').first().click()
  await page.keyboard.insertText(sentence)
  const panel = review(page)
  const drip = questions(page).filter({ hasText: '드립' }).first()
  const espresso = questions(page).filter({ hasText: '에스프레소' }).first()
  await expect(drip).toBeVisible()
  await expect(espresso).toBeVisible()
  await expect(body(page)).toBeFocused()
  await expect(panel.locator('.taste')).toHaveCount(0)

  for (const [topic, button] of [['drip', drip], ['espresso', espresso]] as const) {
    const question = sample.questions!.find(q => q.topic === topic)!
    await button.click()
    const heading = panel.getByTestId('context-head')
    await expect(heading.getByRole('heading')).toHaveText(question.question)
    await expect(heading.getByRole('link')).toHaveAttribute('href', 'https://www.genrank.com/ko-kr/q/' + SLUGS[topic])
    await expect(panel.getByLabel('문단에 맞는 차트')).toBeVisible()
    await panel.getByRole('button', { name: '관련 질문 다시 보기', exact: true }).click()
    await expect(drip).toBeVisible()
    await expect(espresso).toBeVisible()
  }
  await expect(title(page)).toHaveValue(headline)
  await expect(body(page)).toHaveText(sentence)
  await expect(body(page).locator('a')).toHaveCount(0)
})

test('mobile recommendations prioritize convenience-store coffee and follow edits to the draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./?new=1')
  await expectBlank(page)
  await body(page).locator('p').first().click()
  await page.keyboard.insertText(market)
  await expect(questions(page).first()).toContainText('편의점 컵커피')
  await expect(body(page)).toBeFocused()
  await expect(review(page).locator('.taste')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)

  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Backspace')
  await expectBlank(page)
  await title(page).fill(market)
  await expect(questions(page).first()).toContainText('편의점 컵커피')
  await expect(title(page)).toBeFocused()
  await expect(body(page)).toHaveText('')
})

test('the retired taste example URL opens an empty draft', async ({ page }) => {
  await page.goto('./?new=1&example=taste')
  await expectBlank(page)
})

test('a failed snapshot still offers a GenRank link and a way back to other questions', async ({ page }) => {
  await page.goto('./?new=1')
  await title(page).fill(market)
  const panel = review(page)
  await expect(panel.locator('.suggestions')).toContainText('점유율')
  await expect(panel.locator('.suggestions a').first()).toHaveAttribute('href', 'https://www.genrank.com/ko-kr/q/' + SLUGS.rtdCoffee)
  await questions(page).first().click()
  await expect(panel.getByRole('alert')).toContainText('자료를 확인할 수 없습니다.')
  await expect(panel.locator('.source-row,.research-charts')).toHaveCount(0)
  await expect(panel.getByRole('link', { name: 'GenRank에서 질문 열기' })).toHaveAttribute('href', 'https://www.genrank.com/ko-kr/q/' + SLUGS.rtdCoffee)
  await panel.getByRole('button', { name: '관련 질문 다시 보기' }).click()
  await questions(page).filter({ hasText: '에스프레소 머신' }).click()
  await expect(panel.getByTestId('context-head')).toContainText('에스프레소')
  await expect(panel.getByTestId('context-head')).toContainText('점유율')
  await expect(panel.locator('.research-charts')).toHaveCount(1)
  await title(page).fill('드립 커피머신 추천')
  await expect(panel.getByTestId('context-head')).toContainText('드립')
  await expect(body(page)).toHaveText('')
})

test('measured product names lead to matching questions even without a category keyword', async ({ page }) => {
  await page.route('**/question-index.json', route => route.fulfill({ json: {
    studentLaptop: { title: '강의용 노트북 추천', names: ['가나다 모델'] },
    gamingLaptop: { title: '게임용 노트북 추천', names: ['가나다 모델'] },
  } }))
  await page.goto('./?new=1')
  await title(page).fill('가나다 모델 시장 전망')
  await expect(questions(page)).toHaveCount(2)
  await expect(questions(page).first()).toContainText('가나다 모델')
  await expect(review(page).locator('.suggestions')).toContainText('게임용 노트북 추천')
  await title(page).fill('오늘의 짧은 일기')
  await expect(questions(page)).toHaveCount(0)
  await expect(review(page).locator('.source-row,.research-charts')).toHaveCount(0)
})

test('searching an ambiguous phrase from the picker opens candidates without editing the draft', async ({ page }) => {
  await page.goto('./?new=1')
  const input = page.getByLabel('주제 검색', { exact: true })
  await input.fill(market)
  await input.press('Enter')
  await expect(questions(page).first()).toContainText('편의점 컵커피')
  await expect(title(page)).toHaveValue('')
  await expect(body(page)).toHaveText('')
})
