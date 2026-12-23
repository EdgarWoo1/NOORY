// Start Vite on port 5173, install Playwright and WebKit separately, then run this file.
import assert from 'node:assert/strict'
import { webkit } from 'playwright'

const browser = await webkit.launch({ headless: true })
const page = await browser.newPage()
let fail = true
await page.route('**/rest/v1/**', (route) => {
  const url = route.request().url()
  if (url.includes('_TdaPost') || url.includes('_TdaComment')) {
    return route.fulfill({ status: fail ? 503 : 200, contentType: 'application/json', body: fail ? '{"message":"offline"}' : '[]' })
  }
  return route.continue()
})
try {
  await page.goto('http://127.0.0.1:5173/')
  await page.getByText('새 글을 불러오지 못했어요.', { exact: false }).waitFor()
  assert.ok(await page.locator('.blog-item').count())
  assert.equal(await page.locator('.comment-badge').count(), 0)
  fail = false
  await page.getByRole('button', { name: '다시 시도' }).first().click()
  await page.getByText('새 글을 불러오지 못했어요.', { exact: false }).waitFor({ state: 'hidden' })
  assert.ok(await page.locator('.comment-badge').count())
  fail = true
  await page.goto('http://127.0.0.1:5173/search')
  await page.getByText('기존 글만 검색하고 있어요.', { exact: false }).waitFor()
  await page.getByPlaceholder('제목, 내용, 태그로 검색하세요…').fill('사랑')
  assert.ok(await page.locator('.blog-item').count())
  await page.locator('.blog-item a').first().click()
  await page.getByText('댓글을 불러오지 못했어요.').waitFor()
  assert.equal(await page.getByText('아직 댓글이 없어요.', { exact: false }).count(), 0)
  fail = false
  await page.locator('.comments-section').getByRole('button', { name: '다시 시도' }).click()
  await page.getByText('아직 댓글이 없어요.', { exact: false }).waitFor()
  fail = true
  await page.goto('http://127.0.0.1:5173/post/nonexistent-test-slug')
  await page.getByText('글을 불러오지 못했어요.', { exact: false }).waitFor()
  assert.equal(await page.getByText('글을 찾을 수 없어요').count(), 0)
  fail = false
  await page.getByRole('button', { name: '다시 시도' }).click()
  await page.getByText('글을 찾을 수 없어요').waitFor()
  console.log('load failure and retry checks passed')
} finally {
  await browser.close()
}
