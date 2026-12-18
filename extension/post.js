(() => {
  'use strict';

  // Weibo routes between its feed and individual posts without a page reload.
  const detail = /^\/\d{1,20}\/[a-zA-Z0-9]{5,20}\/?$/;
  const title = '项目资料 · 知识库';
  const mediaSelector = [
    '.woo-picture-main', '.wbpro-list .media', 'video', '[class*="_videoBox_"]',
    '[class*="_picBox_"]', '[class*="_pictureWrap_"]', '[class*="FeedVideo_"]',
    '.wbpro-feed-content > img', '.wbpro-feed-content > [class*="_row_"] img'
  ].join(',');
  let prefs, route = '', original = false, expanded = false, discussing = false;
  let sheet, article, ui, host, attachment, threadButton, icon, savedTitle, pending, frame;
  const path = [];
  const assets = new Set();
  const html = () => document.documentElement;
  const observer = new MutationObserver(records => {
    // Ignore ticker, sidebar and title updates once the native article is mounted.
    if (!article?.isConnected || !host?.isConnected ||
        records.some(record => sheet.contains(record.target))) queue();
  });
  const tabObserver = new MutationObserver(keepTab);

  function keepTab() {
    if (!sheet || original) return;
    if (document.title !== title) {
      savedTitle = document.title;
      document.title = title;
    }
    if ([...document.head.querySelectorAll('link[rel~="icon"]')].at(-1) !== icon)
      document.head.append(icon);
  }

  function ready() {
    clearTimeout(pending);
    html()?.removeAttribute('data-wdo-loading');
  }

  function toolbar() {
    host = document.createElement('div');
    host.id = 'wdo-toolbar';
    ui = host.attachShadow({mode:'closed'});
    const svg = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
    // Only static extension markup goes in the toolbar. Content stays in Weibo's DOM.
    ui.innerHTML = `
      <style>
        :host{all:initial;font:14px/1.5 "Segoe UI","Microsoft YaHei UI","PingFang SC",sans-serif;color:#233351}
        *{box-sizing:border-box}
        [hidden]{display:none!important}
        header{position:fixed;inset:0 0 auto;z-index:1000;height:58px;background:white;border-bottom:1px solid #dfe4ed;display:flex;gap:10px;align-items:center;padding:0 24px}
        .brand{display:flex;align-items:center;gap:10px;font-size:17px;font-weight:650;margin-right:10px}
        .brand svg{width:28px;height:28px}
        .crumb{border-left:1px solid #dce1ea;padding-left:20px;color:#68758c;font-size:13px}
        .crumb b{color:#243553;font-weight:500}
        button{appearance:none;background:white;color:#445572;border:1px solid #dce2ec;border-radius:7px;font-weight:500;line-height:1.4;font-family:inherit;font-size:13px;cursor:pointer;display:flex;align-items:center;gap:7px;padding:0 12px;height:33px;white-space:nowrap}
        button:hover,button[aria-pressed=true],nav button[aria-current=true]{color:#2c4ac7;background:#edf2ff}
        button:focus-visible{outline:2px solid #3654de;outline-offset:2px}
        button svg{width:17px;height:17px}
        #cover{margin-left:auto}
        #return{position:fixed;right:16px;bottom:20px;z-index:1000;color:white;background:#3654de;box-shadow:0 3px 14px #23345930}
        nav{position:fixed;top:119px;left:max(20px,calc(50% - 630px));width:170px;color:#758199;font-size:12px}
        nav button{border:none;background:none;width:100%;padding:0 10px;gap:10px;height:36px;margin:3px 0}
        nav div{margin:0 10px 12px}
        #meter{position:absolute;bottom:-1px;left:0;background:#4663df;width:100%;height:2px;transform-origin:left;transform:scaleX(0)}
        @media(max-width:1220px){nav{display:none}}
        @media(max-width:670px){header{padding:0 12px;gap:6px}.crumb{display:none}.brand{margin:0;font-size:15px;gap:6px}button{padding:0 9px}}
        @media(max-width:400px){.brand{font-size:0;gap:0}}
      </style>
      <header>
        <div class="brand">${FD_LOGO}协作工作台</div>
        <div class="crumb">项目空间　/　<b>知识库</b></div>
        <button id="cover">${svg('M3 3l18 18M9 5C15 3 19 8 22 12l-3 4M6 7l-4 5q6 9 14 6M10 10a3 3 0 0 0 4 4')}<span></span></button>
        <button id="native" title="仅本页暂时切换为原始界面">查看原页</button>
        <i id="meter"></i>
      </header>
      <nav aria-label="文档导航">
        <div>文档目录</div>
        <button id="top">${svg('M6 3h8l5 5v13H6zM14 3v6h5M10 13h5m-5 4h4')}文档正文</button>
        <button id="files">${svg('M20 11l-9 9a6 6 0 0 1-8-8L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9')}相关附件</button>
        <button id="thread">${svg('M4 4h16v13H9l-5 4zM8 9h8m-8 4h5')}讨论记录</button>
      </nav>
      <button id="return" hidden>返回文档</button>`;
    ui.getElementById('cover').onclick = () => {
      if (chrome.runtime?.id) chrome.storage.local.set({cover: !prefs.cover}).catch(stop);
    };
    ui.getElementById('native').onclick = () => { original = true; detach(); sync(); };
    ui.getElementById('return').onclick = () => { original = false; sync(); };
    ui.getElementById('top').onclick = () => window.scrollTo(0, 0);
    ui.getElementById('files').onclick = () => attachment.scrollIntoView({block:'center'});
    ui.getElementById('thread').onclick = () => {
      discussing = true;
      draw();
      threadButton.scrollIntoView({block:'start'});
    };
    document.body.append(host);
  }

  function discussion() {
    if (!article || article === sheet) return null;
    return article.nextElementSibling?.matches('.woo-divider-main')
      ? article.nextElementSibling.nextElementSibling : article?.nextElementSibling;
  }

  function progress() {
    if (!sheet) return;
    const max = html().scrollHeight - innerHeight;
    const pos = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 1;
    ui.getElementById('meter').style.transform = 'scaleX(' + pos + ')';
    const section = discussion() && threadButton.getBoundingClientRect().top < innerHeight * .52 && scrollY > 0 ? 'thread'
      : attachment.isConnected && scrollY > 0 && attachment.getBoundingClientRect().top < innerHeight * .52 ? 'files' : 'top';
    for (const id of ['top','files','thread'])
      ui.getElementById(id).setAttribute('aria-current', String(section === id));
  }

  function mount(node, container) {
    sheet = container;
    article = node;
    sheet.setAttribute('data-wdo-sheet', '');
    article.setAttribute('data-wdo-article', '');
    // Mark the path to the article so only surrounding columns are hidden.
    for (let n = sheet.parentElement; n && n !== document.body; n = n.parentElement) {
      path.push(n);
      n.setAttribute('data-wdo-path','');
    }
    attachment = document.createElement('button');
    attachment.id = 'wdo-attachments';
    attachment.type = 'button';
    attachment.onclick = () => {
      expanded = !expanded;
      draw();
      if (expanded) {
        const target = [...assets].find(el => !el.matches('a,br')) || assets.values().next().value;
        target?.scrollIntoView({block:'center'});
      }
    };
    threadButton = document.createElement('button');
    threadButton.id = 'wdo-discuss';
    threadButton.type = 'button';
    threadButton.onclick = () => {
      discussing = !discussing;
      draw();
    };
    savedTitle = document.title;
    icon = document.createElement('link');
    icon.rel = 'icon';
    icon.sizes = 'any';
    icon.type = 'image/svg+xml';
    icon.href = 'data:image/svg+xml,' + encodeURIComponent(FD_LOGO);
    keepTab();
    tabObserver.observe(document.head, {childList:true, subtree:true, characterData:true});
    window.addEventListener('scroll', progress, {passive:true});
    window.addEventListener('resize', progress);
  }

  function draw() {
    const flags = [prefs.cover ? 'cover' : '', expanded ? 'expanded' : '', discussing ? 'discussion' : ''].filter(Boolean);
    html().setAttribute('data-wdo', flags.join(' '));
    const btn = ui.getElementById('cover');
    btn.setAttribute('aria-pressed', String(prefs.cover));
    btn.querySelector('span').textContent = prefs.cover ? '显示内容' : '遮挡内容';
    const showFiles = [...assets].some(el => article.contains(el) || discussing);
    ui.getElementById('files').hidden = !showFiles;
    ui.getElementById('thread').hidden = !discussion();
    if (discussion()) {
      const action = discussing ? '收起讨论' : '展开讨论';
      if (threadButton.textContent !== action) threadButton.textContent = action;
      threadButton.setAttribute('aria-expanded', String(discussing));
      if (threadButton.parentNode !== article) article.append(threadButton);
    } else threadButton.remove();
    if (showFiles) {
      const caption = expanded ? '收起附件' : '展开附件';
      if (attachment.textContent !== caption) attachment.textContent = caption;
      attachment.setAttribute('aria-expanded', String(expanded));
      if (attachment.parentNode !== article) article.insertBefore(attachment, threadButton.parentNode ? threadButton : null);
    } else attachment.remove();
    progress();
  }

  function updateAssets() {
    const found = new Set();
    for (const el of sheet.querySelectorAll(mediaSelector)) {
      if (el.closest('header,.woo-avatar-main,.wbpro-feed-ogText [class*="_wbtext_"]')) continue;
      const row = el.closest('[class*="_videoBox_"],.wbpro-list .media,[class*="_picBox_"],[class*="_row_"]');
      found.add(row && sheet.contains(row) && !row.querySelector('.wbpro-feed-ogText') ? row : el);
    }
    // Collapse standalone topic lines and links to the video, never normal inline links.
    for (const text of article.querySelectorAll('.wbpro-feed-ogText [class*="_wbtext_"]')) {
      let refs = [], hasText = false;
      for (const node of [...text.childNodes, null]) {
        if (!node || node.nodeName === 'BR') {
          if (refs.length && !hasText) {
            for (const ref of refs) found.add(ref);
            if (node) found.add(node);
          }
          refs = [];
          hasText = false;
        } else if (node.nodeName === 'A' &&
          (node.hostname === 'video.weibo.com' || (node.hostname === 's.weibo.com' && /^#.+#$/.test(node.textContent.trim())))) {
          refs.push(node);
        } else if (node.textContent.trim()) hasText = true;
      }
    }
    for (const el of assets) if (!found.has(el)) {
      el.removeAttribute('data-wdo-asset');
      assets.delete(el);
    }
    for (const el of found) if (!assets.has(el)) {
      el.setAttribute('data-wdo-asset','');
      assets.add(el);
    }
    if (!assets.size) expanded = false;
  }

  function detach() {
    if (!sheet) return;
    tabObserver.disconnect();
    window.removeEventListener('scroll', progress);
    window.removeEventListener('resize', progress);
    if (document.title === title) document.title = savedTitle;
    icon.remove();
    html().removeAttribute('data-wdo');
    sheet.removeAttribute('data-wdo-sheet');
    article.removeAttribute('data-wdo-article');
    for (const n of path.splice(0)) n.removeAttribute('data-wdo-path');
    for (const el of assets) el.removeAttribute('data-wdo-asset');
    assets.clear();
    attachment.remove();
    threadButton.remove();
    discussing = false;
    sheet = article = attachment = threadButton = icon = null;
    expanded = false;
  }

  function stop() {
    observer.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    ready();
    detach();
    host?.remove();
    host = ui = null;
    route = '';
    original = false;
  }

  function sync() {
    frame = 0;
    if (!chrome.runtime?.id || !prefs?.enabled || !prefs.posts || !detail.test(location.pathname)) return stop();
    if (route !== location.pathname) return navigate();
    if (!document.body || !document.head) return;
    const content = document.querySelector(
      'main article .wbpro-feed-content, article.woo-panel-main .wbpro-feed-content'
    );
    const node = content?.closest('article');
    if (article && (article !== node || !sheet.contains(node) || (path[0] ?? document.body) !== sheet.parentElement)) detach();
    if (!node && !original) {
      host?.remove();
      host = ui = null;
      return;
    }
    ready();
    if (!host?.isConnected) toolbar();
    ui.querySelector('header').hidden = ui.querySelector('nav').hidden = original;
    ui.getElementById('return').hidden = !original;
    if (original) return;
    if (!sheet) {
      const parent = node.parentElement;
      const container = parent.matches('.woo-panel-main,[class*="_detail_"],[class*="Detail_"]') ? parent : node;
      mount(node, container);
    }
    updateAssets();
    draw();
  }

  function queue() {
    if (!frame) frame = requestAnimationFrame(sync);
  }

  function navigate() {
    if (route && route === location.pathname && prefs?.enabled && prefs.posts) return sync();
    stop();
    if (!detail.test(location.pathname) || !prefs?.enabled || !prefs.posts) return;
    route = location.pathname;
    // Bound the startup veil so a login challenge or unknown layout remains usable.
    html()?.setAttribute('data-wdo-loading','');
    pending = setTimeout(ready, 2000);
    observer.observe(document, {subtree:true, childList:true});
    sync();
  }

  window.navigation?.addEventListener('currententrychange', navigate);
  window.addEventListener('popstate', navigate);
  window.addEventListener('pageshow', navigate);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !prefs || !(changes.posts || changes.enabled || changes.cover)) return;
    for (const key of ['enabled','posts','cover'])
      if (changes[key]) prefs[key] = changes[key].newValue ?? FD_DEFAULTS[key];
    navigate();
  });
  const {enabled, posts, cover} = FD_DEFAULTS;
  chrome.storage.local.get({enabled, posts, cover}).then(state => { prefs = state; navigate(); }).catch(stop);
})();
