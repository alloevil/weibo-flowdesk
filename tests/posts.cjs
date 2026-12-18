const assert = require('node:assert/strict');
const { run, clickToolbar } = require('./browser.cjs');

(async () => {
  const { context, page: chat, planner, errors } = await run();
  let count = 0;
  const ok = label => console.log('POST', ++count, label);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  const url = 'https://weibo.com/1234567890/AbCdEfG12?source=fixture#test';
  const active = () => page.waitForSelector('html[data-wdo] [data-wdo-article]');
  const off = () => page.waitForFunction(() => !document.querySelector('[data-wdo],[data-wdo-path],[data-wdo-asset],[data-wdo-sheet]'));
  const css = (sel, key) => page.locator(sel).first().evaluate((el, key) => getComputedStyle(el)[key], key);
  const push = path => page.evaluate(p => history.pushState({}, '', p), path);
  try {
    const popup = await context.newPage();
    await popup.goto(planner.url().replace('planner.html', 'popup.html'));
    await popup.waitForSelector('#posts:checked');
    assert(await popup.evaluate(() => document.body.scrollHeight <= 600), 'popup fits Chrome');
    const manifest = await popup.evaluate(() => chrome.runtime.getManifest());
    assert.deepEqual(manifest.permissions, ['storage']);
    const post = manifest.content_scripts.find(s => s.js.includes('post.js'));
    assert.deepEqual(post.matches.sort(), ['https://weibo.com/*', 'https://www.weibo.com/*']);
    assert.equal(manifest.web_accessible_resources.some(r => r.matches.includes('https://weibo.com/*')), false);
    ok('Separate switch, scoped sites and no extra API permissions');
    await page.bringToFront();
    await page.goto(url);
    await active();
    assert.equal(page.url(), url);
    assert.equal(await page.title(), '项目资料 · 知识库');
    assert.equal(await page.locator('link[rel=icon]').count(), 2);
    for (const sel of ['#navigation','#trends','#recommend','#heading','#badge','header','footer','video','#comments']) {
      assert.equal(await page.isVisible(sel), false, sel);
    }
    assert.equal(await page.isVisible('._wbtext_mock a'), true);
    assert.equal(await page.isVisible('._wbtext_mock img'), true);
    ok('Document shell, original URL and links, no surrounding feed or video');

    if (process.env.WDO_PREVIEW === '1') {
      await page.setViewportSize({width:1320,height:760});
      await page.screenshot({path:'docs/post.png'});
      await page.setViewportSize({width:1440,height:900});
    }
    await page.evaluate(() => {
      window.before = document.querySelector('textarea');
      document.querySelector('._wbtext_mock').insertAdjacentHTML('beforeend',
        '<br><a id="topic" href="https://s.weibo.com/weibo?q=example">#测试话题#</a><br>');
      document.querySelector('.wbpro-feed-content').insertAdjacentHTML('beforeend',
        '<div class="_row_test"><div class="woo-picture-main"><img width="50" height="50" alt="mock"></div></div>');
    });
    await page.waitForSelector('#topic[data-wdo-asset]', {state:'attached'});
    assert.equal(await page.isVisible('.woo-picture-main img'), false);
    assert.equal(await page.isVisible('#topic'), false);
    await page.click('#wdo-attachments');
    for (const sel of ['.woo-picture-main img','video','#topic']) assert(await page.isVisible(sel));
    await page.click('#wdo-attachments');
    assert(!await page.isVisible('video'));
    ok('Late photo, video and standalone topics expand and collapse together');

    await page.click('#wdo-discuss');
    await page.fill('textarea','保留草稿');
    await clickToolbar(page, /遮挡内容/);
    await page.waitForFunction(() => document.documentElement.dataset.wdo.includes('cover'));
    assert.equal(await css('.wbpro-feed-content','filter'), 'blur(7px)');
    await page.locator('.item1').first().hover();
    assert.equal(await css('.item1','filter'), 'none');
    assert.equal(await css('.item1:last-child','filter'), 'blur(7px)');
    await page.locator('.wbpro-feed-content').hover();
    assert.equal(await css('.wbpro-feed-content','filter'), 'none');
    assert.equal(await css('.item1','filter'), 'blur(7px)');
    await chat.waitForFunction(() => document.documentElement.dataset.flowdesk.includes('cover'));
    await clickToolbar(page, /显示内容/);
    ok('Shared content masking and row-level hover reveal');

    await page.evaluate(() => { document.title = '页面更新 - 微博'; });
    await page.waitForFunction(() => document.title === '项目资料 · 知识库');
    await clickToolbar(page, /查看原页/);
    await off();
    assert.equal(await page.title(), '页面更新 - 微博');
    assert.equal(await page.locator('link[rel=icon]').count(), 1);
    assert(await page.isVisible('#trends'));
    assert.equal(await page.inputValue('textarea'), '保留草稿');
    await clickToolbar(page, /返回文档/);
    await active();
    assert(await page.evaluate(() => window.before === document.querySelector('textarea')));
    assert.equal(await page.inputValue('textarea'), '保留草稿');
    assert(!await page.isVisible('#comments'));
    await clickToolbar(page, /讨论记录/);
    assert(await page.isVisible('#comments'));
    ok('Temporary native view, tab restoration, comment navigation and draft preservation');

    await popup.click('#posts');
    await off();
    assert.equal(await page.locator('#wdo-toolbar,#wdo-attachments,#wdo-discuss').count(), 0);
    assert.equal(await chat.title(), '(2) 项目协作 · 讨论记录');
    await popup.click('#posts');
    await active();
    await popup.click('#enabled');
    await off();
    await popup.click('#enabled');
    await active();
    assert.equal(await page.locator('#wdo-toolbar').count(), 1);
    ok('Independent and global toggles clean up without duplicating UI');

    for (const width of [1440,1230,960,768,395,320]) {
      await page.setViewportSize({width,height:740});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at ' + width);
    }
    await page.setViewportSize({width:1440,height:900});
    ok('No horizontal overflow in six viewport sizes');

    await page.click('#wdo-attachments');
    await push('/9876543210/Z9x8c7v6b/');
    await active();
    assert(!await page.isVisible('video'));
    await clickToolbar(page, /查看原页/);
    await push('/home');
    await off();
    assert.equal(await page.locator('#wdo-toolbar').count(), 0);
    for (const path of ['/u/1234567890','/login','/hot','/tv/show/123456','/123456/posts/archive']) {
      await push(path);
      await off();
      assert(!await page.locator('[data-wdo-loading]').count());
      assert(await page.isVisible('#navigation'));
    }
    await page.evaluate(() => history.replaceState({}, '', '/1234567890/AbCdEfG12'));
    await active();
    await page.goBack();
    await off();
    ok('SPA entry, post-to-post reset, original view exit, replaceState and Back');

    await page.goto('https://www.weibo.com/home');
    await page.evaluate(() => {
      window.saved = document.querySelector('article');
      window.saved.remove();
      history.pushState({}, '', '/1234567890/XxAaBbCc1');
    });
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-wdo-loading'));
    assert(await page.isVisible('#navigation'));
    assert.equal(await page.title(), '测试正文 - 微博');
    await page.evaluate(() => document.querySelector('._detail_mock').prepend(window.saved));
    await active();
    await page.evaluate(() => {
      const fresh = document.createElement('article');
      fresh.innerHTML = '<div class="wbpro-feed-content"><div class="wbpro-feed-ogText">新正文</div></div>';
      window.saved.replaceWith(fresh);
    });
    await page.waitForFunction(() => document.querySelector('[data-wdo-article]')?.textContent.includes('新正文'));
    assert.equal(await page.locator('#wdo-attachments').count(), 0);
    assert.equal(await page.locator('#wdo-toolbar').count(), 1);
    ok('www, unknown layout fallback, late article and reactive replacement');
    await page.evaluate(() => {
      const plain = document.createElement('article');
      plain.className = 'woo-panel-main';
      plain.innerHTML = '<div class="wbpro-feed-content"><video></video></div>';
      document.querySelector('#app').replaceWith(plain);
    });
    await page.waitForSelector('body > article[data-wdo-sheet] #wdo-attachments');
    await page.click('#wdo-attachments');
    await page.waitForFunction(() => document.querySelector('video').offsetWidth > 0);
    assert.equal(await page.locator('#wdo-discuss').count(), 0);
    await page.evaluate(() => document.querySelector('.wbpro-feed-content').append('updated'));
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await page.getAttribute('#wdo-attachments','aria-expanded'), 'true');
    ok('Bare article fallback stays mounted when content changes');
    const state = await popup.evaluate(() => chrome.storage.local.get(null));
    assert(!JSON.stringify(state).includes('保留草稿'));
    assert.deepEqual(errors, []);
    ok('No draft storage, unexpected network or page errors');
    console.log('TOTAL POST', count);
  } finally { await context.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
