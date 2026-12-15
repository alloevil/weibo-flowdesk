(() => {
  'use strict';
  const title = '项目协作 · Flowdesk';
  const favicon = 'data:image/svg+xml,' + encodeURIComponent(FD_LOGO);
  const narrow = matchMedia('(max-width: 1099px)');
  const small = matchMedia('(max-width: 700px)');
  const root = document.documentElement;
  let settings, shell, box, accountBar, icon, controls, panel, backdrop;
  let previousTitle = '', drawer = false, collapsed = false;
  let appliedTitle = '', listTotal = null, siteTotal = null, mutedTimer = null;
  let lastJump = null;

  const icons = {
    pane: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M10 4v16M6 9h1m-1 3h1"/>',
    right: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M14 4v16M17 9h1m-1 3h1"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    cover: '<path d="M3 3l18 18M10.6 5.1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.6 3.5M6.1 6.9C3.5 8.9 2 12 2 12s3.5 7 10 7c2 0 3.6-.6 5-1.4M10 10a3 3 0 0 0 4 4"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>'
  };
  const svg = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';

  function parseCount(text) {
    const match = /^(\d{1,10})(\+?)$/.exec(text.trim());
    return match ? {n:Number(match[1]), plus:!!match[2]} : null;
  }

  function getCounters(list) {
    let counts = [];
    const receive = event => {
      try {
        const data = JSON.parse(event.detail);
        if (Array.isArray(data)) counts = data;
      } catch { /* The DOM badges remain available. */ }
    };
    list.addEventListener('flowdesk:counts', receive, {once:true});
    list.dispatchEvent(new CustomEvent('flowdesk:request-counts', {bubbles:true}));
    list.removeEventListener('flowdesk:counts', receive);
    return counts;
  }

  function rowCount(cell, index, counts) {
    const badge = cell.querySelector(':scope > .num');
    const shown = badge && !badge.hidden && badge.style.display !== 'none' && parseCount(badge.textContent);
    if (shown && !shown.plus) return shown;
    const n = index != null && /^\d+$/.test(index) ? counts[Number(index)] : null;
    if (Number.isSafeInteger(n) && n > 0 && (!shown || n > shown.n)) return {n, plus:false};
    if (shown) return shown;
    const dot = cell.querySelector(':scope > .nosound > .dot');
    if (!dot || dot.hidden || dot.style.display === 'none') return null;
    // Muted groups can put their count in a separate leading "[N条]" span.
    const prefix = cell.querySelector(':scope > .lastmsg > span:first-of-type');
    if (prefix?.nextElementSibling && prefix.style.display !== 'none' && !prefix.className) {
      const m = /^\[(\d{1,10}\+?)条\]$/.exec(prefix.textContent.trim());
      if (m) return parseCount(m[1]);
    }
    return {n:1, plus:true};
  }

  function refreshCounts() {
    if (!shell) return;
    const list = box.querySelector(':scope > .chatlist');
    // Search results temporarily replace the actual list. Keep its last count.
    if (!list) return;
    const needsNumbers = !!list.querySelector('.content-bottom > .nosound') ||
      [...list.querySelectorAll('.content-bottom > .num')].some(el => el.textContent.includes('+'));
    const counts = needsNumbers ? getCounters(list) : [];
    let n = 0, plus = false;
    for (const row of list.querySelectorAll('.contactslist > .sessionlist')) {
      const cell = row.querySelector('.list-right > .content-bottom');
      if (!cell) continue;
      const count = rowCount(cell, row.getAttribute('data-datas'), counts);
      if (count?.n) {
        n += count.n;
        plus ||= count.plus;
        const label = String(count.n) + (count.plus ? '+' : '');
        if (cell.dataset.fdUnread !== label) cell.dataset.fdUnread = label;
      } else cell.removeAttribute('data-fd-unread');
    }
    if (listTotal && (n !== listTotal.n || plus !== listTotal.plus)) siteTotal = null;
    listTotal = {n, plus};
    // For a second muted message the site's dot may remain completely unchanged.
    if (needsNumbers && !mutedTimer) mutedTimer = setInterval(refreshCounts, 5000);
    if (!needsNumbers && mutedTimer) { clearInterval(mutedTimer); mutedTimer = null; }
    keepTab();
  }
  const listObserver = new MutationObserver(records => {
    if (records.some(r => r.type !== 'attributes' ||
        r.target.matches('.num, .dot, .sessionlist, .nosound, .lastmsg > span:first-of-type'))) refreshCounts();
  });

  function locateUnread() {
    const rows = [...box.querySelectorAll('.chatlist .sessionlist:has([data-fd-unread])')];
    const target = rows[(rows.indexOf(lastJump) + 1) % rows.length];
    if (!target) return;
    lastJump = target;
    collapsed = drawer = false;
    draw();
    target.scrollIntoView({block:'center', inline:'nearest'});
    target.animate([{boxShadow:'inset 0 0 0 2px #4262db'}, {boxShadow:'inset 0 0 0 2px transparent'}], 1300);
  }

  // Never add the tab's native total to the list total. They overlap.
  const tabObserver = new MutationObserver(keepTab);
  function keepTab() {
    if (!shell) return;
    if (document.title !== appliedTitle) {
      previousTitle = document.title;
      const raw = /^(\d+\+?)\s*条未读/.exec(previousTitle);
      if (raw) siteTotal = parseCount(raw[1]);
      else if (!document.hidden) siteTotal = null;
    }
    const loaded = listTotal || {n:0, plus:false};
    const count = siteTotal && siteTotal.n > loaded.n ? siteTotal : loaded;
    const label = String(count.n) + (count.plus ? '+' : '');
    const button = controls.unread;
    if (button.lastElementChild.textContent !== label) button.lastElementChild.textContent = label;
    button.classList.toggle('pending', count.n > 0);
    const canJump = loaded.n > 0 && !!box.querySelector('.chatlist [data-fd-unread]');
    button.disabled = !canJump;
    button.title = (count === loaded ? '已加载的讨论，含免打扰' : '微博标签页提示') +
      (count.plus ? '，加号表示未读数下限' : '') + (canJump ? '。点击定位下一条未读讨论，不会标为已读' : '');
    button.setAttribute('aria-label', '未读 ' + label + ' 条' + (canJump ? '，定位下一条未读讨论' : ''));
    appliedTitle = count.n ? '(' + label + ') ' + title : title;
    if (document.title !== appliedTitle) document.title = appliedTitle;
    const links = document.head.querySelectorAll('link[rel~="icon"]');
    if (links[links.length - 1] !== icon) document.head.append(icon);
  }

  function mount() {
    collapsed = false;
    drawer = false;
    shell = document.createElement('div');
    shell.id = 'flowdesk-ui';
    const ui = shell.attachShadow({mode: 'closed'});
    // Constant markup only. Message, account and contact text never enters this UI.
    ui.innerHTML = `
      <style>
        :host{all:initial;position:fixed;inset:0;z-index:22201;pointer-events:none;display:block;
          font:13px/1.5 "Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;color:#222c40}
        *,*::before,*::after{box-sizing:border-box}
        header{position:absolute;inset:0 0 auto;height:var(--fd-bar);padding:0 20px;display:flex;
          align-items:center;gap:14px;background:#fff;border-bottom:1px solid #e3e7ef;pointer-events:auto}
        .brand,.crumb,.actions,button{display:flex;align-items:center}
        .brand{gap:9px;letter-spacing:-.65px;font-size:19px;font-weight:700;color:#18233a}
        svg{width:17px;height:17px;flex:none}
        .brand svg{height:27px;width:27px}
        .rule{width:1px;height:20px;background:#e0e4eb;margin:0 3px}
        .crumb{gap:9px;font-size:13px;color:#68748a}
        .crumb b{font-weight:600;color:#2d3950}
        .crumb svg{color:#a5afbf;width:14px}
        .actions{margin-left:auto;gap:6px}
        button{cursor:pointer;justify-content:center;gap:7px;border:0;color:#526077;border-radius:6px;
          height:32px;min-width:32px;padding:0 10px;background:transparent;font:inherit}
        button:hover{color:#243450;background:#f2f5f9}
        button:focus-visible{outline:2px solid #4368e8;outline-offset:2px}
        button[aria-pressed="true"]{color:#3450cd;background:#edf1ff}
        #sessions{padding:0}
        #unread{height:28px;padding:0 9px;font-size:12px;gap:6px;white-space:nowrap;color:#65718a;background:#f3f5f9}
        #unread b{font:600 13px/1.2 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
        #unread:disabled{cursor:default}
        #unread.pending{background:#e9efff;color:#304dc8}
        #unread.pending b{background:#3556d6;color:#fff;padding:2px 6px;min-width:20px;border-radius:10px}
        #unread.pending:not(:disabled):hover{background:#dce5ff}
        iframe{border:none;border-left:1px solid #e3e7ef;position:absolute;top:var(--fd-bar);right:0;
          width:min(100vw, var(--fd-plan));height:calc(100% - var(--fd-bar));background:white;pointer-events:auto}
        #backdrop{position:absolute;inset:var(--fd-bar) 0 0;background:#16284c33;pointer-events:auto}
        [hidden]{display:none!important}
        @media(max-width:1099px){iframe{box-shadow:-12px 10px 32px #24396714}}
        @media(max-width:700px){.crumb,.rule{display:none}header{gap:6px;padding:0 10px}.actions{gap:3px}}
        @media(max-width:820px){.crumb{display:none}}
        @media(max-width:540px){.actions span{display:none}.actions button{padding:0 7px}}
        @media(max-width:390px){.brand{font-size:0;gap:0}#unread{padding:0 6px}}
      </style>
      <header aria-label="Flowdesk 工作台">
        <div class="brand">${FD_LOGO}Flowdesk</div><span class="rule"></span>
        <button id="sessions" aria-label="切换讨论列表" title="切换讨论列表">${svg('pane')}</button>
        <div class="crumb">项目空间 ${svg('chevron')} <b>协作记录</b></div>
        <button id="unread" aria-live="polite" aria-atomic="true" disabled>未读 <b>0</b></button>
        <div class="actions">
          <button id="cover" title="模糊姓名和内容，移入单条可查看">${svg('cover')}<span>遮挡内容</span></button>
          <button id="planner" aria-label="工作日程" title="显示或收起日历与本地待办">${svg('right')}<span>工作日程</span></button>
        </div>
      </header>
      <div id="backdrop" hidden></div>
      <iframe title="工作日程与本地待办" hidden></iframe>`;
    controls = {
      sessions: ui.getElementById('sessions'),
      unread: ui.getElementById('unread'),
      cover: ui.getElementById('cover'),
      planner: ui.getElementById('planner')
    };
    panel = ui.querySelector('iframe');
    backdrop = ui.getElementById('backdrop');
    controls.sessions.onclick = () => { collapsed = !collapsed; draw(); };
    controls.unread.onclick = locateUnread;
    controls.cover.onclick = () => save('cover', !settings.cover);
    controls.planner.onclick = () => {
      if (narrow.matches) { drawer = !drawer; draw(); }
      else save('planner', !settings.planner);
    };
    backdrop.onclick = () => { drawer = false; draw(); };
    document.body.append(shell);
    icon = document.createElement('link');
    icon.rel = 'icon';
    icon.type = 'image/svg+xml';
    icon.sizes = 'any';
    icon.href = favicon;
    previousTitle = document.title;
    draw();
    listObserver.observe(box, {childList:true, subtree:true, characterData:true, attributes:true,
      attributeFilter:['style','class','hidden','data-datas']});
    refreshCounts();
    keepTab();
    tabObserver.observe(document.head, {childList:true, subtree:true, characterData:true});
  }

  function save(key, value) {
    if (chrome.runtime?.id) chrome.storage.local.set({[key]: value}).catch(() => unmount());
    else unmount();
  }

  function draw() {
    if (!shell) return;
    const open = narrow.matches ? drawer : settings.planner;
    const flags = ['compact', 'soften', 'cover', 'portraits'].filter(k => settings[k]);
    if (collapsed) flags.push('fold');
    if (open && !narrow.matches) flags.push('plan');
    root.setAttribute('data-flowdesk', flags.join(' '));
    controls.sessions.setAttribute('aria-expanded', String(!collapsed));
    controls.cover.setAttribute('aria-pressed', String(settings.cover));
    controls.cover.setAttribute('aria-label', settings.cover ? '显示内容' : '遮挡内容');
    if (controls.cover.dataset.cover !== String(settings.cover)) {
      controls.cover.dataset.cover = String(settings.cover);
      controls.cover.innerHTML = settings.cover ? svg('eye') + '<span>显示内容</span>' : svg('cover') + '<span>遮挡内容</span>';
    }
    controls.planner.setAttribute('aria-pressed', String(open));
    backdrop.hidden = !open || !narrow.matches;
    panel.hidden = !open;
    if (open && !panel.hasAttribute('src')) panel.src = chrome.runtime.getURL('planner.html');
  }

  function unmount() {
    if (!shell) return;
    tabObserver.disconnect();
    listObserver.disconnect();
    clearInterval(mutedTimer);
    mutedTimer = lastJump = siteTotal = listTotal = null;
    box.querySelectorAll('[data-fd-unread]').forEach(cell => cell.removeAttribute('data-fd-unread'));
    root.removeAttribute('data-flowdesk');
    shell.remove();
    icon.remove();
    if (document.title === appliedTitle) document.title = previousTitle;
    appliedTitle = '';
    shell = box = accountBar = icon = panel = controls = backdrop = null;
  }

  function sync() {
    if (!settings?.enabled || !/^#\/chat(?:[/?]|$)/.test(location.hash) || !document.body ||
        !document.head || !chrome.runtime?.id) return unmount();
    const target = document.querySelector('.chat > .chatbox > .msglist');
    // The app briefly renders an empty chat shell before redirecting to sign-in.
    const ready = target?.querySelector('.user');
    if (!ready || document.querySelector('.login .qrcode')) return unmount();
    if (box !== target || !shell?.isConnected) {
      unmount();
      box = target;
      mount();
    } else draw();
    accountBar = ready;
  }
  const pageObserver = new MutationObserver(() => {
    if (!settings?.enabled) return;
    if (box?.isConnected && accountBar?.isConnected && shell?.isConnected && chrome.runtime?.id) return;
    sync();
  });

  // A compact screen can switch between the list and the selected discussion.
  function onSelection(event) {
    if (!shell || !small.matches || !event.target.closest?.('.sessionlist') || !box.contains(event.target)) return;
    requestAnimationFrame(() => {
      if (!shell || !small.matches || !document.querySelector('.chatbox :is(.right-container, .group-message)')) return;
      collapsed = true;
      draw();
    });
  }
  function start() {
    pageObserver.observe(document.documentElement, {childList:true, subtree:true});
    window.addEventListener('hashchange', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('pagehide', unmount);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { siteTotal = null; refreshCounts(); }
    });
    document.addEventListener('click', onSelection, true);
    narrow.addEventListener('change', () => { drawer = false; draw(); });
    small.addEventListener('change', () => { collapsed = false; draw(); });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !settings) return;
      let update = false;
      for (const key of Object.keys(FD_DEFAULTS)) {
        if (!changes[key]) continue;
        settings[key] = changes[key].newValue ?? FD_DEFAULTS[key];
        update = true;
      }
      if (update) sync();
    });
    chrome.storage.local.get(FD_DEFAULTS).then(values => { settings = values; sync(); }).catch(unmount);
  }
  start();
})();
