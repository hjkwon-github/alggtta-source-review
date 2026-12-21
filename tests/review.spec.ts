import { expect, test, type Locator, type Page } from '@playwright/test'
import { sample } from '../src/sample'

const editor = (page: Page) => page.locator('.ProseMirror')
const target = (page: Page) => editor(page).locator('.review-target')
const rows = (page: Page) => page.locator('.source-row')

test.beforeEach(async ({ context, page, baseURL }) => {
  const local = new URL(baseURL!).origin
  // Include popup requests. No network calls to GenRank or source publishers.
  await context.route('**/*', route => {
    const url = route.request().url()
    if (new URL(url).origin === local) return route.continue()
    if (sample.sources.some(source => source.url === url)) {
      return route.fulfill({ contentType: 'text/html', body: '<title>Original</title>' })
    }
    return route.abort()
  })
  await page.route('**/comparison.json', route => {
    expect(route.request().method()).toBe('GET')
    expect(route.request().postData()).toBeNull()
    return route.fulfill({ json: sample })
  })
})

async function start(page: Page) {
  await page.goto('./?sample=coffee')
  await expect(editor(page)).toBeVisible()
  await page.getByRole('button', {name:'주간 출처 변화',exact:true}).click()
  await expect(page.getByTestId('review-panel')).toBeVisible()
  await expect(rows(page).first()).toBeVisible()
  await expect(target(page)).toHaveCount(1)
}

async function openOriginal(page: Page, row: Locator) {
  const checkbox = row.locator('input[type=checkbox]')
  await expect(checkbox).toBeDisabled()
  const link = row.locator('a[target="_blank"]').first()
  const url = await link.getAttribute('href')
  const source = sample.sources.find(item => item.url === url)
  if (!source) throw new Error('Unexpected source URL')
  const [popup] = await Promise.all([page.context().waitForEvent('page'), link.click()])
  await expect(popup).toHaveURL(source.url)
  await popup.close()
  await page.bringToFront()
  await expect(checkbox).toBeEnabled()
  return { checkbox, source }
}

test('canceling preview and closing review leave the draft intact', async ({ page }) => {
  await start(page)
  const before = await editor(page).textContent()
  const { checkbox } = await openOriginal(page, rows(page).first())
  await checkbox.check()
  await page.getByTestId('preview').click()
  await expect(page.getByTestId('apply')).toBeVisible()
  await expect(editor(page)).toHaveText(before!)
  await page.getByTestId('cancel').click()
  await expect(page.getByTestId('apply')).toBeHidden()
  await page.getByLabel('검수 닫기', { exact: true }).click()
  await expect(page.getByTestId('review-panel')).toBeHidden()
  await expect(editor(page)).toHaveText(before!)
  await expect(editor(page).locator('a')).toHaveCount(0)
  await page.getByTestId('open-review').click()
  await expect(page.getByTestId('review-panel')).toBeVisible()
})

test('only the approved URL and its week appear, and undo removes them', async ({ page }) => {
  await start(page)
  const before = await editor(page).textContent()
  const paragraph = await target(page).textContent()
  await openOriginal(page, rows(page).first())
  const { checkbox, source } = await openOriginal(page, rows(page).nth(1))
  await checkbox.check()
  await page.getByTestId('preview').click()
  await expect(editor(page).locator('a')).toHaveCount(0)
  await page.getByTestId('apply').click()
  const link = editor(page).locator('a')
  await expect(link).toHaveCount(1)
  await expect(link).toHaveAttribute('href', source.url)
  const updated = editor(page).locator('p').filter({ has: page.locator('a') })
  await expect(updated).toContainText(paragraph!)
  await expect(updated).toContainText(`[${source.domain} · ${source.week}]`)
  await page.getByLabel('실행 취소', { exact: true }).click()
  await expect(editor(page).locator('a')).toHaveCount(0)
  await expect(editor(page)).toHaveText(before!)
})

test('changing the captured paragraph requires a fresh selection', async ({ page }) => {
  await start(page)
  const { checkbox } = await openOriginal(page, rows(page).first())
  await checkbox.check()
  await target(page).click()
  await page.keyboard.insertText('수정됨')
  await expect(editor(page)).toContainText('수정됨')
  await expect(page.getByTestId('retarget')).toBeVisible()
  await expect(page.locator('[data-testid=preview]:enabled:visible')).toHaveCount(0)
  await expect(editor(page).locator('a')).toHaveCount(0)
  await page.getByTestId('retarget').click()
  await expect(target(page)).toContainText('수정됨')
})

test('switching to read-only blocks pending writes', async ({ page }) => {
  await start(page)
  const before = await editor(page).textContent()
  const { checkbox } = await openOriginal(page, rows(page).first())
  await checkbox.check()
  await page.getByTestId('readonly').click()
  await expect(editor(page)).toHaveAttribute('contenteditable', 'false')
  await expect(page.locator('[data-testid=preview]:enabled:visible')).toHaveCount(0)
  await expect(editor(page)).toHaveText(before!)
  await expect(editor(page).locator('a')).toHaveCount(0)
})

test('slash on the blank final line reviews the preceding paragraph', async ({ page }) => {
  await start(page)
  await page.getByLabel('검수 닫기', { exact: true }).click()
  const paragraphs = editor(page).locator('p')
  const preceding = await paragraphs.nth(-2).textContent()
  const before = await editor(page).textContent()
  await paragraphs.last().click()
  await page.keyboard.insertText('/출처검수')
  await expect(editor(page)).toContainText('/출처검수')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('review-panel')).toBeVisible()
  await expect(target(page)).toHaveText(preceding!)
  await expect(editor(page)).toHaveText(before!)
})

test('mobile preview and review panel fit the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page)
  const checkWidth = async () => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }
  await checkWidth()
  const { checkbox } = await openOriginal(page, rows(page).first())
  await checkbox.check()
  await page.getByTestId('preview').click()
  await expect(page.getByTestId('apply')).toBeVisible()
  await checkWidth()
  await page.getByTestId('apply').click()
  await expect(editor(page).locator('a')).toHaveCount(1)
})

for (const failure of [
  { name: 'API error', status: 502, json: { error: '측정 자료를 불러올 수 없습니다.' } },
  { name: 'empty data', status: 200, json: { ...sample, sources: [] } },
]) {
  test(failure.name + ' never falls back to selectable results', async ({ page }) => {
    await page.route('**/comparison.json', route => route.fulfill({
      status: failure.status, json: failure.json,
    }))
    await page.goto('./?sample=coffee')
    await expect(page.getByTestId('review-panel').getByRole('alert')).toBeVisible()
    await expect(rows(page)).toHaveCount(0)
    await expect(page.locator('[data-testid=preview]:enabled:visible')).toHaveCount(0)
    await expect(editor(page).locator('a')).toHaveCount(0)
  })
}

test('one shared article URL still requires separate per-domain approval', async ({ page }) => {
  const original = sample.sources[0]
  await page.route('**/comparison.json', route => route.fulfill({ json: {
    ...sample, sources: [original, { ...original, domain: 'alacartemall.com' }],
  } }))
  await start(page)
  const { checkbox } = await openOriginal(page, rows(page).first())
  await checkbox.check()
  await expect(rows(page).last().locator('input')).toBeDisabled()
  await expect(rows(page).last().locator('input')).not.toBeChecked()
  await page.getByTestId('preview').click()
  await page.getByTestId('apply').click()
  await expect(editor(page).locator('a')).toHaveCount(1)
})

test('API counts use the previous week for an exit and undo both links together', async ({ page }) => {
  const drop = { ...sample.sources[0], current: 4, previous: 6, kind: 'decreased' }
  const exit = { ...sample.sources[1], current: null, previous: 3, kind: 'missing', week: sample.previousWeek }
  await page.route('**/comparison.json', route => route.fulfill({ json: {
    ...sample, questions: undefined, mode: 'api', fetchedAt: new Date().toISOString(), warnings: [], sources: [drop, exit],
  } }))
  await start(page)
  await expect(rows(page).first()).toContainText('감소')
  await expect(rows(page).first()).toContainText('6건')
  await expect(rows(page).last()).toContainText('목록 밖')
  for (const i of [0, 1]) {
    const { checkbox } = await openOriginal(page, rows(page).nth(i))
    await checkbox.check()
  }
  await page.getByTestId('preview').click()
  await page.getByTestId('apply').click()
  await expect(editor(page).locator('a')).toHaveCount(2)
  for (const source of [drop, exit]) {
    await expect(editor(page)).toContainText(`[${source.domain} · ${source.week}]`)
  }
  await page.getByLabel('실행 취소', { exact: true }).click()
  await expect(editor(page).locator('a')).toHaveCount(0)
})

test('a heading cannot receive a citation or leave the former target active', async ({ page }) => {
  await start(page)
  await editor(page).locator('h2').first().click()
  await expect(target(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: '문단 분석', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('retarget')).toBeVisible()
  await page.getByRole('button', { name: '주간 출처 변화', exact: true }).click()
  await expect(page.getByTestId('preview')).toBeDisabled()
  await editor(page).locator('p').nth(1).click()
  await expect(target(page)).toHaveCount(1)
})
