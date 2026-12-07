const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const key = 'check-hanjang-listening-v1';
const base = process.env.TEST_BASE_URL || pathToFileURL(resolve(__dirname, '../../docs') + '/').href;
const example = '정류장에 턱이 있는 사례를 들어 이동이 어려운 이유를 쉽게 설명했어요.';

(async () => {
  const out = process.env.QA_OUTPUT || mkdtempSync(join(tmpdir(), 'check-listening-'));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const openNote = async number => {
      await page.fill('#presenter', number);
      await page.click('#open-note button');
    };
    const save = () => page.click('#note-form button[type=submit]');

    await page.goto(base + 'index.html');
    assert(await page.locator('#home').isVisible());
    await page.screenshot({ path: join(out, 'home.png'), fullPage: true });
    await page.click('a[href="#human"]');
    await page.locator('#workspace').waitFor({ state: 'visible' });
    await page.screenshot({ path: join(out, 'activity.png'), fullPage: true });
    for (let stage = 0; stage < 3; stage++) await page.click('[data-next]');
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      page.getByRole('link', { name: /친구 발표에 한 줄 피드백 남기기/ }).click()
    ]);
    await popup.waitForURL(base + 'listening.html?task=human');
    await popup.close();

    await page.goto(base + 'index.html#home');
    await page.getByRole('link', { name: /인권 탐구 발표 피드백 남기기/ }).click();
    await page.waitForURL(base + 'listening.html?task=human');
    const previous = {
      number: '검수-01', topic: '이동권 발표', problem: '기존 이동권 사례', evidence: '기존 자료',
      explanation: '기존 설명', solution: '기존 해결 방안', learning: '기존에 배운 점', question: '기존 질문'
    };
    await page.evaluate(([key, previous]) => {
      localStorage.setItem('preservation-test', 'unchanged');
      localStorage.setItem(key, JSON.stringify({ version: 1, listener: '', records: [previous], draft: null }));
    }, [key, previous]);
    await page.reload();
    await page.fill('#listener', '검수-작성자');
    await openNote(previous.number);
    await page.getByText('이전에 쓴 발표 정리', { exact: true }).click();
    for (const field of ['topic', 'problem', 'evidence', 'explanation', 'solution', 'learning', 'question']) {
      assert.equal(await page.inputValue('#' + field), previous[field]);
    }
    await save();
    assert.equal(await page.locator('#record-count').textContent(), '1');

    await openNote('검수-02');
    assert(await page.locator('#legacy-note-fields').isHidden());
    assert.equal(await page.locator('#note-fields textarea:visible').count(), 2);
    const cue = page.locator('#feedback-hint q');
    assert(await cue.isVisible());
    const suggestedFeedback = await cue.textContent();
    assert.match(suggestedFeedback, /휠체어/);
    assert.equal(await page.inputValue('#feedback'), '');
    await page.getByLabel('더 궁금한 점이 있나요? (선택)').fill('보행로를 바꾸는 데 누가 참여하나요?');
    await save();
    assert.match(await page.locator('#feedback-status').textContent(), /초안/);
    await page.fill('#question', '');
    await page.getByLabel('어떤 부분이 인상 깊었나요?').fill(example);
    await page.reload();
    assert.equal(await page.inputValue('#feedback'), example);
    await save();
    assert.match(await page.locator('#feedback-status').textContent(), /발표 피드백을 저장했어요/);
    assert.equal(await page.locator('#record-count').textContent(), '2');
    await openNote('검수-02');
    assert.equal(await page.inputValue('#feedback'), example);
    assert.equal(await page.inputValue('#topic'), '');
    assert.equal(await page.inputValue('#question'), '');

    await page.screenshot({ path: join(out, 'listening.png'), fullPage: true });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    const printed = page.locator('.printed-note');
    assert.equal(await printed.count(), 2);
    assert.equal(await printed.last().locator('section').count(), 1);
    const printedText = await page.locator('#notes-print').textContent();
    for (const field of ['problem', 'evidence', 'explanation', 'solution', 'learning', 'question']) {
      assert(printedText.includes(previous[field]), field);
    }
    assert(printedText.includes(example));
    assert(!printedText.includes(suggestedFeedback));
    assert(!printedText.includes('· 초안'));
    await page.pdf({ path: join(out, 'notes.pdf'), format: 'A4', printBackground: true });
    await page.emulateMedia({ media: 'print' });
    assert(await page.locator('#notes-print').isVisible());
    assert(!await page.locator('main').isVisible());
    await page.screenshot({ path: join(out, 'print.png'), fullPage: true });
    await page.emulateMedia({ media: 'screen' });

    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: join(out, 'mobile.png'), fullPage: true });
    page.on('dialog', dialog => dialog.accept());
    await page.click('#clear-notes');
    assert.equal(await page.locator('#record-count').textContent(), '0');
    assert.equal(await page.evaluate(() => localStorage.getItem('preservation-test')), 'unchanged');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), null);

    await page.evaluate(key => localStorage.setItem(key, 'not valid json'), key);
    await page.reload();
    await openNote('검수-03');
    assert(!await page.locator('#note-form').isVisible());
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), 'not valid json');
    await page.click('#clear-notes');

    await openNote('검수-03');
    await page.fill('#topic', '<img src=x onerror=alert(1)>');
    await page.fill('#feedback', '긴 내용 검수 '.repeat(500));
    await save();
    assert.equal(await page.locator('#record-list img').count(), 0);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.equal(await page.locator('#notes-print img').count(), 0);
    assert((await page.locator('#notes-print').textContent()).includes('긴 내용 검수'));
    await page.pdf({ path: join(out, 'long-notes.pdf'), format: 'A4' });
    assert.deepEqual(errors, []);
    console.log('PASS entry routes, two prompts, one-line completion, draft reload, legacy PDF, mobile and isolated reset');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
