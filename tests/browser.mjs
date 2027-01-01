import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

// Run against the production build, with no live API, analytics, map or account.
const job = {
  id: 42,
  type: 'PRTS',
  status: 'PUBLIC',
  uploader_id: '1',
  uploader: 'Tester',
  upload_time: '2026-01-01T00:00:00',
  views: 1,
  available: true,
  comments_count: 0,
  rating_level: 0,
  rating_ratio: 0,
  rating_type: 0,
  like: 0,
  dislike: 0,
  comment_status: 'ENABLED',
  content: JSON.stringify({
    stage_name: 'main_00-01',
    minimum_required: 'v6.0.0',
    doc: { title: 'Smoke job', details: 'Details' },
    opers: [{ name: '芬', skill: 1 }],
    groups: [],
    actions: [
      { type: 'Deploy', name: '芬', direction: 'Right', location: [2, 3] },
      { type: 'Retreat', name: '芬' },
    ],
  }),
}
const list = { page: 1, total: 1, has_next: false, data: [job] }
const responses = {
  '/copilot/query': list,
  '/copilot/get/42': job,
  '/arknights/level': [
    {
      level_id: 'obt/main/level_main_00-01',
      stage_id: 'main_00-01',
      cat_one: 'Story',
      cat_two: 'Chapter',
      cat_three: '0-1',
      name: 'Test',
      width: 9,
      height: 6,
    },
  ],
  '/comments/rating': '成功',
}

async function check(page, theme, mobile, origin, label) {
  const errors = []
  const comment = {
    comment_id: 71,
    uploader_id: '8',
    uploader: 'Reader',
    message: 'Test comment',
    upload_time: job.upload_time,
    like: 1,
    rating_type: 1,
    sub_comments_infos: [],
  }
  const comments = [
    comment,
    ...[9, 10, 99, 100].map((like, i) => ({ ...comment, comment_id: 72 + i, like, rating_type: 0 })),
  ]
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.pathname === '/comments/rating' && route.request().method() === 'POST') {
      const rating = comment.rating_type ? 'None' : 'Like'
      assert.deepEqual(route.request().postDataJSON(), { comment_id: 71, rating })
      comment.rating_type = rating === 'Like' ? 1 : 0
      comment.like += comment.rating_type ? 1 : -1
    }
    const data =
      url.pathname === '/comments/query' ? { ...list, data: comments, total: comments.length } : responses[url.pathname]
    if (!data) return route.abort()
    return route.fulfill({ json: { status_code: 200, data }, headers: { 'access-control-allow-origin': origin } })
  })
  await page.addInitScript(
    ({ theme, mobile }) => {
      if (window !== top) return
      localStorage.setItem('zoot-plus-last-noticed', Date.now())
      localStorage.setItem('theme', JSON.stringify(theme))
      localStorage.setItem('zoot-plus-lang', JSON.stringify(mobile ? 'cn' : 'en'))
    },
    { theme, mobile },
  )
  await page.goto('/')
  const link = page.getByRole('link', { name: 'Smoke job', exact: true })
  await link.waitFor()
  console.timeLog(label, 'first result visible')
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme),
    theme === 'light' ? 'light' : 'dark',
  )
  await checkMultiSelect(page, mobile)
  if (theme === 'dark' && mobile) await installUnconfirmedClipboard(page)
  if (theme === 'dark' && mobile)
    await checkManualCopy(page, page.getByRole('button', { name: '复制神秘代码' }).first())
  if (mobile) await link.tap()
  else await link.press('Enter')
  const drawer = page.getByRole('dialog', { name: /.+/ })
  await drawer.getByText('Details', { exact: true }).first().waitFor()
  if (!mobile) {
    const actions = drawer.getByRole('button', { name: 'Action Sequence', exact: true })
    await actions.press('Enter')
    assert.equal(await actions.getAttribute('aria-expanded'), 'true')
    await actions.press('Space')
    assert.equal(await actions.getAttribute('aria-expanded'), 'false')
  }
  if (theme === 'dark' && mobile) {
    await checkManualCopy(page, drawer.getByRole('button', { name: '复制神秘代码' }))
    await drawer.getByText('Details', { exact: true }).first().waitFor()
  }
  await checkCommentLikes(drawer, mobile)
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'hidden' })
  if (!mobile) await page.waitForFunction((el) => el === document.activeElement, await link.elementHandle())
  if (theme === 'dark') {
    if (mobile) await touchHelp(page)
    else await sortActions(page)
  }
  assert.deepEqual(errors, [])
}

// A legacy mobile browser may report success without actually copying.
async function installUnconfirmedClipboard(page) {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
    document.execCommand = (command) => {
      const field = document.activeElement
      window.lastCopyAttempt = {
        command,
        value: field.value,
        selectionStart: field.selectionStart,
        selectionEnd: field.selectionEnd,
        readOnly: field.readOnly,
      }
      return true
    }
  })
}

async function checkManualCopy(page, copyButton) {
  await copyButton.tap()
  const manual = page.getByRole('dialog', { name: '手动复制', exact: true })
  await manual.waitFor()
  const field = manual.getByRole('textbox', { name: '待复制内容' })
  await manual.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)))
  const bounds = await manual.boundingBox()
  const fieldBounds = await field.boundingBox()
  const closeBounds = await manual.getByRole('button', { name: '关闭' }).boundingBox()
  const width = await page.evaluate(() => innerWidth)
  assert.equal(width, 390)
  for (const box of [bounds, fieldBounds, closeBounds]) {
    assert.ok(box && box.x >= 0 && box.x + box.width <= width, 'Manual copy controls must fit the mobile viewport')
  }
  const code = await field.inputValue()
  assert.match(code, /^(prts|maa):\/\/42$/)
  assert.deepEqual(await page.evaluate(() => window.lastCopyAttempt), {
    command: 'copy',
    value: code,
    selectionStart: 0,
    selectionEnd: code.length,
    readOnly: true,
  })
  await field.tap()
  assert.equal(await field.evaluate((el) => el === document.activeElement), true)
  assert.equal(await page.getByRole('button', { name: '复制成功' }).count(), 0)
  await manual.getByRole('button', { name: '关闭' }).tap()
  await manual.waitFor({ state: 'hidden' })
}

async function checkMultiSelect(page, mobile) {
  const toggle = page.getByRole('button', { name: /Enable Multi-select|启动多选/ })
  const box = page.getByRole('button', { name: /^(Select Job: |选择作业：)Smoke job$/ })
  const activate = (button) => (mobile ? button.tap() : button.click())
  await activate(toggle)
  await box.waitFor()
  const visible = await box.evaluate((el) => {
    const style = getComputedStyle(el)
    return parseFloat(style.borderTopWidth) > 0 && style.borderTopColor !== 'rgba(0, 0, 0, 0)'
  })
  assert.ok(visible, 'Unchecked job must have a visible border')
  await activate(box)
  assert.equal(await box.getAttribute('aria-pressed'), 'true')
  await activate(box)
  assert.equal(await box.getAttribute('aria-pressed'), 'false')
  await activate(toggle)
  await box.waitFor({ state: 'hidden' })
}

async function checkCommentLikes(drawer, mobile) {
  const name = /^(Like comment|赞同评论)/
  const likes = drawer.getByRole('button', { name })
  const like = likes.first()
  const toggle = () => (mobile ? like.tap() : like.press('Space'))
  // Layout offsets exclude the drawer's animated transform.
  const position = (button) =>
    button.evaluate((el) => ({
      width: el.offsetWidth,
      icon: el.querySelector('[data-icon]').offsetLeft,
      dislike: el.nextElementSibling.offsetLeft,
      reply: el.nextElementSibling.nextElementSibling.offsetLeft,
    }))
  const selected = await like.evaluate((el) => getComputedStyle(el).color)
  const before = await position(like)
  await toggle()
  await drawer.getByRole('button', { name: /^(Like comment \(0\)|赞同评论，当前 0 赞)/, pressed: false }).waitFor()
  assert.equal(await like.innerText(), '')
  assert.deepEqual(await position(like), before)
  await like.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)))
  assert.notEqual(await like.evaluate((el) => getComputedStyle(el).color), selected)
  await toggle()
  await drawer.getByRole('button', { name, pressed: true }).waitFor()
  assert.equal(await like.innerText(), '1')
  for (const i of [0, 1, 2, 3]) assert.deepEqual(await position(likes.nth(i)), before)
  assert.equal(await likes.nth(4).innerText(), '100')
  assert.ok((await position(likes.nth(4))).width > before.width)
}

async function touchHelp(page) {
  await page.goto('/create/42')
  const help = page.getByRole('button', { name: '帮助说明' }).first()
  await help.tap()
  const explanation = page.getByRole('dialog', { name: '帮助说明' })
  await explanation.waitFor()
  assert.ok((await explanation.textContent()).trim())
  await page.keyboard.press('Escape')
  await explanation.waitFor({ state: 'hidden' })
  await page.emulateMedia({ forcedColors: 'active' })
  const field = page.locator('input[type=checkbox]').first()
  await page.locator('input[type=checkbox] + [data-indicator]').first().tap()
  assert.equal(await field.isChecked(), false)
  assert.equal(await field.evaluate((input) => getComputedStyle(input.nextElementSibling).borderTopStyle), 'solid')
}

async function startDrag(page, handle) {
  await handle.press('Space')
  // dnd-kit mounts the keyboard listener on the next task, after marking the item pressed.
  await page.locator('[aria-pressed=true][aria-roledescription="sortable"]').waitFor({ state: 'attached' })
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0))))
}

async function sortActions(page) {
  await page.goto('/editor/42')
  const skill = page.locator('button[role=combobox]').filter({ hasText: 'Manual Activation' })
  await skill.press('Enter')
  await page.getByRole('listbox').waitFor()
  await page.keyboard.press('a')
  await page.waitForFunction(() =>
    document
      .getElementById(document.activeElement.getAttribute('aria-activedescendant'))
      ?.textContent.startsWith('Auto Activation'),
  )
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.getByRole('listbox').waitFor({ state: 'hidden' })
  assert.match(await page.evaluate(() => document.activeElement.innerText), /Auto Activation/)

  const operator = page.locator('div[aria-roledescription="sortable"]').first()
  await startDrag(page, operator)
  assert.equal(await page.getByRole('dialog').count(), 0)
  await page.keyboard.press('Escape')
  await operator.waitFor()
  await operator.press('Enter')
  await page.getByRole('dialog').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })

  const handles = page.locator('h4[aria-roledescription="sortable"]')
  await handles.nth(1).waitFor()
  const before = await handles.allTextContents()
  assert.notEqual(before[0], before[1])
  await startDrag(page, handles.first())
  await page.keyboard.press('ArrowDown')
  await page.waitForFunction(() => {
    const [a, b] = document.querySelectorAll('h4[aria-roledescription="sortable"]')
    return a.getBoundingClientRect().top > b.getBoundingClientRect().top
  })
  await page.keyboard.press('Space')
  await page.waitForFunction(
    (name) => document.querySelector('h4[aria-roledescription="sortable"]').textContent === name,
    before[1],
  )
  assert.deepEqual(await handles.allTextContents(), before.reverse())
}

const executablePath =
  process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome')
console.log('Launching', executablePath)
console.time('Chromium launch')
const browser = await chromium.launch({ executablePath })
console.timeEnd('Chromium launch')

// Each newPage gets its own browser context, including storage and mocked API state.
async function runCase(origin, theme, mobile) {
  const label = theme + (mobile ? ' touch' : ' desktop')
  console.time(label)
  const page = await browser.newPage({
    baseURL: origin,
    hasTouch: mobile,
    isMobile: mobile,
    viewport: { width: mobile ? 390 : 1440, height: 900 },
  })
  console.timeLog(label, 'page created')
  try {
    page.setDefaultTimeout(6000)
    await check(page, theme, mobile, origin, label)
    console.log('Passed:', label)
  } catch (cause) {
    throw new Error('Browser smoke failed: ' + label, { cause })
  } finally {
    console.timeEnd(label)
    await page.close()
  }
}

let server
try {
  console.time('Vite preview')
  server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  const origin = new URL(server.resolvedUrls.local[0]).origin
  console.timeEnd('Vite preview')
  for (const theme of ['light', 'dark', 'high-contrast']) {
    const results = await Promise.allSettled([runCase(origin, theme, false), runCase(origin, theme, true)])
    const failures = results.filter((result) => result.status === 'rejected').map((result) => result.reason)
    if (failures.length) throw new AggregateError(failures, 'Browser smoke failed: ' + theme)
  }
} finally {
  await Promise.all([browser.close(), server?.close()])
}
