const { run, clickToolbar } = require('./browser.cjs');
const assert = require('node:assert/strict');
(async () => {
  const { page: p, context, planner, errors } = await run();
  try {
    p.setDefaultTimeout(10000);
    const title = '项目协作 · Flowdesk';
    const cdp = await context.newCDPSession(p);
    let steps = 0;
    const verify = async (value, note) => {
      const want = value ? '(' + value + ') ' + title : title;
      await p
        .waitForFunction((t) => document.title === t, want, { timeout: 7400 })
        .catch(async () => assert.equal(await p.title(), want));
      const summary = (await cdp.send('Accessibility.getFullAXTree')).nodes
        .filter((n) => n.role.value === 'button')
        .map((n) => n.name?.value)
        .join(',');
      assert(summary.includes('未读 ' + (value || 0) + ' 条'), summary);
      console.log('OK', ++steps, note, value || 0);
    };
    const cell = (i) => p.locator('.sessionlist').nth(i).locator('.content-bottom');
    const label = (i) => cell(i).getAttribute('data-fd-unread');
    const badge = (i, value) =>
      cell(i).evaluate((el, val) => {
        el.querySelectorAll(':scope > .num,:scope > .nosound').forEach((x) => x.remove());
        if (val) {
          const s = document.createElement('span');
          s.className = 'num fff font12';
          s.textContent = val;
          el.append(s);
        }
      }, value);
    await verify(2, 'native unread in compact mode');
    await badge(4, 10);
    await verify(12, 'sum messages not conversations');
    await p
      .locator('.sessionlist .num')
      .first()
      .evaluate((s) => (s.firstChild.data = '3'));
    await verify(13, 'new message with text-node update');
    await p.evaluate(() => {
      window.rowClicks = 0;
      document.querySelector('.chatlist').addEventListener('click', () => window.rowClicks++);
    });
    const clickBadge = () => clickToolbar(p, /^未读 /);
    await clickToolbar(p, /切换讨论列表/);
    await clickBadge();
    assert(!(await p.locator('html').getAttribute('data-flowdesk')).includes('fold'));
    await clickBadge();
    assert.equal(await p.evaluate(() => window.rowClicks), 0);
    await verify(13, 'jump to unread without marking read');
    await badge(2, null);
    await badge(4, null);
    await verify(0, 'remove last unread');
    await cell(1).evaluate((el) => {
      el.querySelector('.lastmsg').innerHTML = '<span>[24条]</span><span>示例</span>';
      el.insertAdjacentHTML('beforeend', '<div class="nosound flex"><i class="dot"></i></div>');
    });
    await verify(24, 'muted group count while its summary is hidden');
    assert.equal(await label(1), '24');
    await cell(1)
      .locator('.lastmsg span')
      .first()
      .evaluate((e) => (e.style.display = 'none'));
    await verify('1+', 'unknown dot only shows lower bound');
    await cell(1)
      .locator('.dot')
      .evaluate((e) => (e.style.display = 'none'));
    await verify(0, 'hidden dot does not count');
    await p.evaluate(() => {
      const list = document.querySelector('.chatlist');
      list.__vue__ = { showdata: Array.from({ length: 15 }, () => ({ unread_count: 0 })) };
      list.__vue__.showdata[1].unread_count = 38;
      list.querySelector('.nosound .dot').style.display = '';
    });
    await verify(38, 'site numeric counter for dot-only discussion');
    assert.equal(await label(1), '38');
    await p.evaluate(() => (document.querySelector('.chatlist').__vue__.showdata[1].unread_count = 39));
    await verify(39, 'unchanged muted dot refreshes');
    await p.evaluate(
      () => (document.querySelector('.chatlist').__vue__.showdata[3].unread_count = 1367),
    );
    await badge(3, '999+');
    await verify(1406, 'exact count above badge cap');
    await p.evaluate(
      () => (document.querySelector('.chatlist').__vue__.showdata[3].unread_count = undefined),
    );
    await badge(3, '999+');
    await verify('1038+', 'capped numeric fallback');
    await badge(3, null);
    await verify(39, 'numeric reset');
    await p.evaluate(() => {
      window.list = document.querySelector('.chatlist');
      list.remove();
    });
    await verify(39, 'search keeps last loaded total');
    await p.evaluate(() => document.querySelector('.msglist').append(window.list));
    await badge(3, 5);
    await verify(44, 'list restored after search');
    await p.evaluate(() => (document.title = '80条未读-微博聊天网页版'));
    await verify(80, 'native tab count does not double-count');
    await badge(3, 1);
    await verify(40, 'clear stale site count on new list update');
    await clickToolbar(p, /遮挡内容|显示内容/);
    await p.waitForFunction(() => document.documentElement.dataset.flowdesk.includes('cover'));
    await verify(40, 'blur mode keeps number');
    assert.equal(await cell(1).evaluate((e) => getComputedStyle(e, '::after').content), '"39"');
    await p.setViewportSize({ width: 390, height: 720 });
    await p.waitForTimeout(250);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
    await p.setViewportSize({ width: 1440, height: 800 });
    await p.waitForTimeout(250);
    const pop = await context.newPage();
    await pop.goto(planner.url().replace('planner.html', 'popup.html'));
    await pop.waitForSelector('#enabled:checked');
    await pop.click('#compact');
    await p.bringToFront();
    await p.waitForFunction(() => !document.documentElement.dataset.flowdesk.includes('compact'));
    await verify(40, 'expanded preview mode');
    await pop.click('#enabled');
    await p.waitForSelector('#flowdesk-ui', { state: 'detached' });
    assert.equal(await p.locator('[data-fd-unread]').count(), 0);
    assert.equal(await p.title(), '80条未读-微博聊天网页版');
    assert.deepEqual(errors, []);
    console.log('OK', ++steps, 'disabled cleanup');
  } finally {
    await context.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
