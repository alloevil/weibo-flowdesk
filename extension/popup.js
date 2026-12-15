(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  function reflect(key, setting) {
    $(key).checked = setting;
    if (key === 'enabled') $('more').disabled = !setting;
  }
  chrome.storage.local.get(FD_DEFAULTS).then(state => {
    for (const [key, value] of Object.entries(state)) {
      reflect(key,value);
      $(key).onchange = async () => {
        $('status').textContent = '';
        const checked = $(key).checked;
        try { await chrome.storage.local.set({[key]: checked}); }
        catch { reflect(key,!checked); $('status').textContent = '设置无法保存，请重试。'; }
      };
    }
  });
  chrome.storage.onChanged.addListener((changes,area) => {
    if (area !== 'local') return;
    for (const key of Object.keys(FD_DEFAULTS)) if (changes[key]) reflect(key,changes[key].newValue ?? FD_DEFAULTS[key]);
  });
})();
