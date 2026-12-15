(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  const key = d => [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join('-');
  let selected = new Date(), today = key(selected);
  const records = new Map();
  const prefix = 'todo/';
  const drafts = new Map();

  function select(d) {
    drafts.set(key(selected), $('task').value);
    selected = d;
    $('task').value = drafts.get(key(selected)) || '';
    render();
  }

  function render() {
    const y = selected.getFullYear(), m = selected.getMonth(), date = key(selected);
    $('date').textContent = y + ' 年 ' + (m+1) + ' 月';
    const start = (new Date(y,m,1).getDay()+6)%7;
    const size = Math.ceil((start+new Date(y,m+1,0).getDate())/7)*7;
    const marked = new Set();
    const tasks = [];
    for (const [id,task] of records) {
      if (!task.done) marked.add(task.day);
      if (task.day === date) tasks.push({id,...task});
    }
    $('days').replaceChildren();
    for (let i=0; i<size; i++) {
      const d = new Date(y,m,1-start+i,12);
      const button = document.createElement('button');
      const iso = key(d);
      button.setAttribute('aria-label', iso);
      button.setAttribute('aria-pressed', String(iso === date));
      if (iso === today) button.setAttribute('aria-current','date');
      button.classList.toggle('out',d.getMonth()!==m);
      button.classList.toggle('dot',marked.has(iso));
      button.textContent = d.getDate();
      button.onclick = () => select(d);
      $('days').append(button);
    }
    $('heading').textContent = (today === date ? '今日' : (m+1)+' 月 '+selected.getDate()+' 日') + '待办';
    $('count').textContent = tasks.length ? tasks.filter(x => x.done).length + ' / ' + tasks.length : '';
    $('blank').hidden = !!tasks.length;
    $('list').replaceChildren();
    tasks.sort((a,b) => a.created - b.created);
    for (const task of tasks) {
      const item = document.createElement('li');
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = task.done;
      check.onchange = () => write(task.id, {...records.get(task.id),done:check.checked});
      const name = document.createElement('span');
      name.textContent = task.text;
      label.append(check,name);
      const remove = document.createElement('button');
      remove.textContent = '×';
      remove.title = '删除待办';
      remove.setAttribute('aria-label','删除待办 ' + task.text);
      remove.onclick = () => write(task.id, null);
      item.append(label,remove);
      $('list').append(item);
    }
  }

  async function write(id, value) {
    $('error').textContent = '';
    try {
      if (value) await chrome.storage.local.set({[id]:value});
      else await chrome.storage.local.remove(id);
      return true;
    } catch {
      $('error').textContent = '本机保存失败，请刷新后重试。';
      render();
      return false;
    }
  }

  function step(delta) {
    const y = selected.getFullYear(), m = selected.getMonth()+delta;
    select(new Date(y,m,Math.min(selected.getDate(),new Date(y,m+1,0).getDate()),12));
  }
  $('prev').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  $('today').onclick = () => select(new Date());
  $('add').onsubmit = async event => {
    event.preventDefault();
    const raw = $('task').value, text = raw.trim(), day = key(selected);
    if (!text) return;
    if (await write(prefix+crypto.randomUUID(), {day,text,done:false,created:Date.now()})) {
      drafts.delete(day);
      if (day === key(selected) && $('task').value === raw) $('task').value = '';
      $('task').focus();
    }
  };
  chrome.storage.onChanged.addListener((changes,area) => {
    if (area !== 'local') return;
    let dirty = false;
    for (const [id, change] of Object.entries(changes)) {
      if (!id.startsWith(prefix)) continue;
      if (change.newValue) records.set(id, change.newValue);
      else records.delete(id);
      dirty = true;
    }
    if (dirty) render();
  });
  chrome.storage.local.get(null).then(data => {
    for (const [id, value] of Object.entries(data)) if (id.startsWith(prefix)) records.set(id, value);
    render();
  });
  setInterval(() => {
    const next = key(new Date());
    if (today === next) return;
    const follow = key(selected) === today && !$('task').value;
    today = next;
    if (follow) select(new Date());
    else render();
  }, 30000);
})();
