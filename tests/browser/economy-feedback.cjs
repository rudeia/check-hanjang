const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:8769/';
const key = 'check-hanjang-economy-reading-v1';
(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    const p=await browser.newPage({viewport:{width:390,height:800}});
    const errors=[];p.on('pageerror',e=>errors.push(String(e)));
    await p.goto(base);
    await p.getByRole('link',{name:/경제 탐구 발표 피드백 남기기/}).click();
    await p.waitForURL(base+'listening.html?task=economy');
    const previous={number:'예시-1',topic:'예전 제목',problem:'가격 변화',evidence:'기존 수치',explanation:'기존 경제 개념',solution:'기존 제안',learning:'기존 배움',opinion:'기존 의견',collaboration:'기존 토의 기록',question:'기존 질문'};
    const old={version:1,activity:'economy',listener:'작성 예시',records:[previous],draft:null};
    await p.evaluate(([key,old])=>localStorage.setItem(key,JSON.stringify(old)),[key,old]);
    await p.reload();
    assert(await p.getByRole('heading',{name:'친구 발표에 한 줄 피드백 남기기'}).isVisible());
    await p.locator('#record-list button').first().click();
    await p.getByText('이전에 쓴 피드백',{exact:true}).click();
    for(const field of ['evidence','learning','opinion','collaboration','explanation','question'])
      assert.equal(await p.inputValue(`#${field}`),previous[field]);
    await p.fill('#presenter','예시-2');
    await p.locator('#open-note button').click();
    assert(await p.locator('#legacy-note-fields').isHidden());
    assert.equal(await p.locator('#note-fields textarea:visible').count(),2);
    assert(await p.getByLabel('어떤 부분이 인상 깊었나요?').isVisible());
    const cue=p.locator('#feedback-hint q');
    assert(await cue.isVisible());
    const suggestedFeedback=await cue.textContent();
    assert.match(suggestedFeedback,/관광객 수와 가게 매출/);
    assert.equal(await p.inputValue('#feedback'),'');
    await p.fill('#question','조사 기간은 얼마나 되나요?');
    await p.locator('#note-form button[type=submit]').click();
    assert.match(await p.locator('#feedback-status').textContent(),/초안/);
    await p.fill('#question','');
    const feedback='방문객 수와 가게 매출을 따로 보여 줘서 두 지표의 차이가 이해됐어요.';
    await p.fill('#feedback',feedback);
    await p.locator('#note-form button[type=submit]').click();
    assert.match(await p.locator('#feedback-status').textContent(),/발표 피드백을 저장했어요/);
    await p.reload();
    assert.equal(await p.locator('#record-count').textContent(),'2');
    await p.locator('#record-list button').last().click();
    assert.equal(await p.inputValue('#feedback'),feedback);
    assert.equal(await p.inputValue('#question'),'');
    assert.equal(await p.inputValue('#topic'),'');
    await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
    const printed=await p.locator('#notes-print').textContent();
    for(const t of ['친구 발표에 한 줄 피드백 남기기',feedback,'기존 의견','기존 토의 기록','기존 질문','기존 경제 개념'])
      assert(printed.includes(t),t);
    assert.equal(await p.locator('#notes-print .printed-note').last().locator('section').count(),1);
    assert(!printed.includes(suggestedFeedback));
    assert(!printed.includes('· 초안'));
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.QA_OUTPUT) await p.pdf({path:path.join(process.env.QA_OUTPUT,'경제_발표_피드백.pdf'),format:'A4',printBackground:true});
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
  console.log('PASS two prompts, one-line completion, prior record preservation, mobile width and A4 feedback');
})().catch(e=>{console.error(e);process.exitCode=1});
