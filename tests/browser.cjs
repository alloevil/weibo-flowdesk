const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = path.resolve(__dirname, '..', 'extension');
const url = 'https://api.weibo.com/chat/#/chat';

// The real MV3 extension sees a simulated tab, isolated from the network and user profile.
async function run() {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1440, height: 900 },
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
  });
  try {
    const page = context.pages()[0];
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await context.route('**/*', (route) => {
      const u = new URL(route.request().url());
      if (u.protocol === 'chrome-extension:') return route.continue();
      if (['https://weibo.com', 'https://www.weibo.com'].includes(u.origin) &&
          route.request().resourceType() === 'document') {
        return route.fulfill({ path: path.join(__dirname, 'post.html') });
      }
      if (u.origin === 'https://api.weibo.com') {
        if (u.pathname === '/chat/' || u.pathname === '/other/')
          return route.fulfill({ path: path.join(__dirname, 'fixture.html') });
        if (u.pathname === '/fixture.css')
          return route.fulfill({ path: path.join(__dirname, 'fixture.css') });
        if (u.pathname === '/favicon.ico') return route.fulfill({ status: 204, body: '' });
      }
      errors.push('Unexpected URL: ' + u.origin + u.pathname);
      return route.abort();
    });
    await page.goto(url);
    await page.waitForSelector('html[data-flowdesk] #flowdesk-ui', { timeout: 10000 });
    const planner =
      page.frames().find((f) => f.url().endsWith('/planner.html')) ||
      (await page.waitForEvent('framenavigated', {
        predicate: (f) => f.url().endsWith('/planner.html'),
        timeout: 10000,
      }));
    await planner.waitForSelector('#days [aria-current=date]');
    assert.equal(await page.title(), '(2) 项目协作 · 讨论记录');
    return { page, planner, context, errors };
  } catch (error) {
    await context.close();
    throw error;
  }
}

async function clickToolbar(page, pattern) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const button = nodes.find((n) => n.role.value === 'button' && pattern.test(n.name?.value || ''));
    assert(button?.backendDOMNodeId, 'Missing toolbar button ' + pattern);
    const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId: button.backendDOMNodeId });
    const [x, y, right, , , bottom] = model.border;
    await page.mouse.click((x + right) / 2, (y + bottom) / 2);
  } finally {
    await cdp.detach();
  }
}
module.exports = { run, clickToolbar };
