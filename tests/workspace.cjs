const { run, clickToolbar } = require('./browser.cjs'),
  assert = require('node:assert/strict');
(async () => {
  const { page: p, planner, context, errors } = await run();
  const counts = [];
  const ok = (name) => {
    counts.push(name);
    console.log('PASS', name);
  };
  try {
    p.setDefaultTimeout(10000);
    const por = p.locator('.message-item .avator-box > div').first();
    const editor = p.locator('#webchat-textarea');
    const session = p.locator('.sessionlist');
    const body = p.locator('html');
    const attr = () => body.getAttribute('data-flowdesk');
    const waitFlag = async (k, v = true) =>
      p.waitForFunction(
        ([k, v]) => document.documentElement.dataset.flowdesk?.split(' ').includes(k) === v,
        [k, v],
      );
    const filter = async (loc) => loc.evaluate((x) => getComputedStyle(x).filter);
    const prop = async (sel, key) =>
      p
        .locator(sel)
        .first()
        .evaluate((x, k) => getComputedStyle(x)[k], key);
    const getFrame = async (page) => {
      for (let i = 0; i < 50; i++) {
        const f = page.frames().find((f) => f.url().endsWith('/planner.html'));
        if (f) return f;
        await page.waitForTimeout(30);
      }
      throw Error('planner missing');
    };
    assert(planner);
    assert.equal(await p.title(), '(2) 项目协作 · 讨论记录');
    assert.equal(await attr(), 'compact soften plan');
    assert.equal(await prop('.sessionlist .lastmsg', 'display'), 'none');
    assert.equal(await prop('.message-item.me', 'flexDirection'), 'row');
    assert.equal(await prop('.card1', 'paddingLeft'), '0px');
    assert.equal(await prop('.sessionlist .avator-box > div', 'opacity'), '0');
    ok('Manifest V3, title, icons, compact mode and record layout');
    const popup = await context.newPage();
    await popup.goto(planner.url().replace('planner.html', 'popup.html'));
    popup.setDefaultTimeout(10000);
    await popup.waitForSelector('#enabled:checked');
    const manifest = await popup.evaluate(() => chrome.runtime.getManifest());
    assert.equal(manifest.short_name, '微博私信工作台');
    assert.equal(manifest.name, '微博私信工作台 · 办公模式与未读提醒');
    assert.equal(manifest.version, require('../package.json').version);
    assert.equal(await popup.title(), manifest.action.default_title);
    assert((await popup.locator('header').textContent()).includes(manifest.short_name));
    assert((await popup.locator('a').textContent()).includes('打开微博私信'));
    assert.equal(await popup.evaluate(() => document.body.scrollWidth <= document.body.clientWidth), true);
    assert.equal(await p.title(), '(2) 项目协作 · 讨论记录');
    ok('Extension settings identify Weibo while the page keeps a work title');
    await p.bringToFront();
    const toggle = async (k) => {
      await popup.click('#' + k);
      await p.waitForTimeout(100);
    };
    await toggle('portraits');
    await waitFlag('portraits');
    assert.equal(await por.evaluate((x) => getComputedStyle(x).opacity), '1');
    await toggle('compact');
    assert.notEqual(await prop('.sessionlist .lastmsg', 'display'), 'none');
    await toggle('compact');
    await toggle('portraits');
    ok('Popup toggles compact and original avatar display');
    await p.evaluate(() => {
      window.orig = document.querySelector('#webchat-textarea');
      window.action = 0;
      document.getElementById('btn_send_image').addEventListener('click', () => window.action++);
      document
        .querySelector('.sessionlist:nth-child(2)')
        .addEventListener('click', () => window.action++);
    });
    await session.nth(1).click();
    await p.click('#btn_send_image');
    assert.equal(await p.evaluate(() => window.action), 2);
    await editor.fill('草稿保留 123');
    await p.locator('.searchInput').fill('查找');
    assert.equal(await p.locator('.searchInput').inputValue(), '查找');
    ok('Native click targets, search and typing');
    await clickToolbar(p, /遮挡内容|显示内容/);
    await waitFlag('cover');
    const first = p.locator('.message-item .message-box').first();
    assert.equal(await filter(first), 'blur(6px)');
    await first.hover();
    assert.equal(await filter(first), 'none');
    assert.equal(await filter(p.locator('.message-item .message-box').nth(2)), 'blur(6px)');
    await clickToolbar(p, /遮挡内容|显示内容/);
    await waitFlag('cover', false);
    ok('Content masking and reveal of only hovered record');
    await p.evaluate(() => {
      const card = document.querySelector('.bubble_cont');
      card.insertAdjacentHTML(
        'beforeend',
        '<div class="card5"><img class="img-mod" height="40" width="60" alt="test"></div>',
      );
      document.querySelector('.img-mod').onclick = () => window.action++;
    });
    const image = p.locator('.img-mod');
    assert.equal(await filter(image), 'blur(9px)');
    await image.hover();
    assert.equal(await filter(image), 'none');
    await image.click();
    assert.equal(await p.evaluate(() => window.action), 3);
    await toggle('soften');
    await p.mouse.move(800, 39);
    assert.equal(await filter(image), 'none');
    await toggle('soften');
    ok('Image mask, reveal and click');
    await p.evaluate(() => {
      document.title = '4条未读-微博聊天网页版';
    });
    await p.waitForFunction(() => document.title === '(4) 项目协作 · 讨论记录');
    await clickToolbar(p, /切换讨论列表/);
    await waitFlag('fold');
    assert.equal((await p.locator('.right-container').boundingBox()).x, 0);
    await clickToolbar(p, /切换讨论列表/);
    await waitFlag('fold', false);
    ok('Title reassertion and folding sidebar');
    await planner.fill('#task', '<b>不可执行</b>');
    await planner.press('#task', 'Enter');
    await planner.waitForSelector('li');
    assert.equal(await planner.locator('li b').count(), 0);
    const selected = await planner.getAttribute('#days button[aria-pressed=true]', 'aria-label');
    await planner.click('#next');
    assert.equal(await planner.locator('li').count(), 0);
    await planner.click('#today');
    assert.equal(await planner.getAttribute('#days button[aria-pressed=true]', 'aria-label'), selected);
    await planner.check('li input');
    await planner.waitForSelector('li input:checked');
    assert.equal(await planner.textContent('output'), '1 / 1');
    ok('Planner date selection, literal text rendering and completion');
    await clickToolbar(p, /工作日程/);
    await waitFlag('plan', false);
    assert.equal((await p.locator('.chatbox').boundingBox()).width, 1440);
    await clickToolbar(p, /工作日程/);
    await waitFlag('plan');
    assert(await planner.isChecked('li input'));
    ok('Schedule show and hide');
    await toggle('enabled');
    assert.equal(await attr(), null);
    assert.equal(await p.locator('#flowdesk-ui').count(), 0);
    assert.equal(await p.title(), '4条未读-微博聊天网页版');
    assert.equal(await p.locator('head link[rel=icon]').count(), 1);
    assert.equal(await p.locator('head link[rel=icon]').getAttribute('href'), '/favicon.ico');
    assert.equal(await editor.inputValue(), '草稿保留 123');
    assert(await p.evaluate(() => window.orig === document.querySelector('#webchat-textarea')));
    await toggle('enabled');
    await waitFlag('plan');
    assert.equal(await editor.inputValue(), '草稿保留 123');
    ok('Original title/favicon and existing draft survive theme switching');
    const plannerAgain = await getFrame(p);
    await plannerAgain.waitForSelector('li input:checked');
    await p.bringToFront();
    await p.waitForTimeout(400);
    await plannerAgain.click('li button');
    await plannerAgain.waitForSelector('li', { state: 'detached' });
    assert.equal(await plannerAgain.locator('li').count(), 0);
    const storage = await popup.evaluate(() => chrome.storage.local.get(null));
    assert(Object.values(storage).every((x) => typeof x === 'boolean'));
    ok('Task retained across remount, deletable, no chat data stored');
    await p.evaluate(() => (location.hash = '#/'));
    await p.waitForSelector('#flowdesk-ui', { state: 'detached' });
    assert.equal(await attr(), null);
    await p.evaluate(() => (location.hash = '#/chat?test=1'));
    await waitFlag('plan');
    await p.evaluate(() => {
      window.saved = document.querySelector('.msglist .user');
      window.saved.remove();
    });
    await p.waitForSelector('#flowdesk-ui', { state: 'detached' });
    await p.evaluate(() => document.querySelector('.msglist').prepend(window.saved));
    await waitFlag('plan');
    ok('Login redirect, delayed initialization and SPA re-entry');
    for (const width of [1920, 1440, 1280, 1100, 1099, 1024, 900, 768, 701, 700, 420]) {
      await p.setViewportSize({ width, height: 720 });
      await p.waitForTimeout(80);
      const dims = await p.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        return [
          document.documentElement.scrollWidth,
          r('.chatbox').width,
          r('.msglist').width,
          r('.right-container').width,
          r('.textbox>.text').bottom,
          r('.msglist .search-wrapper').width,
        ];
      });
      assert.equal(dims[0], width);
      assert(dims[5] > 145);
      if (width > 700) {
        assert(Math.abs(dims[1] - dims[2] - dims[3]) < 1);
        assert(dims[3] > 449);
        assert.equal(dims[4], 720);
      } else assert.equal(dims[2], width);
    }
    ok('No horizontal overflow across eleven viewport sizes');
    await session.first().click();
    await waitFlag('fold');
    assert.equal((await p.locator('.right-container').boundingBox()).width, 420);
    await editor.fill('小窗口');
    assert.equal(await editor.inputValue(), '小窗口');
    await clickToolbar(p, /工作日程/);
    const drawer = await getFrame(p);
    await drawer.waitForSelector('#today');
    await p.mouse.click(32, 222);
    assert.equal(await drawer.locator('body').isVisible(), false);
    ok('Small window discussion and schedule drawer');
    await p.setViewportSize({ width: 1280, height: 800 });
    await waitFlag('plan');
    await p.evaluate(() => {
      document.querySelector('.puretext').textContent =
        'Test line '.repeat(150) + 'https://example.net/' + 'A'.repeat(400);
    });
    const widths = await p.evaluate(() =>
      ['.puretext', '.scroller', '.chat-content'].map((q) => [
        document.querySelector(q).clientWidth,
        document.querySelector(q).scrollWidth,
      ]),
    );
    for (const [win, content] of widths) assert(content <= win + 1, JSON.stringify(widths));
    ok('Long message and unbroken links wrap');
    await p.goto('https://api.weibo.com/other/#/chat');
    await p.waitForTimeout(250);
    assert.equal(await attr(), null);
    assert.equal(await p.locator('#flowdesk-ui').count(), 0);
    assert.equal(errors.length, 0);
    ok('Unrelated paths excluded, zero fixture page errors');
    console.log('TOTAL', counts.length);
  } finally {
    await context.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
