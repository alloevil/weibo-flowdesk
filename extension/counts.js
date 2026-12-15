// The site shows dots for muted chats and caps some badges at 999+.
// Ask the rendered list for numbers only. Never change Vue state or call a chat API.
(() => {
  'use strict';
  document.addEventListener('flowdesk:request-counts', event => {
    const list = event.target;
    if (!document.documentElement.hasAttribute('data-flowdesk') ||
        !list.matches?.('.chatbox > .msglist > .chatlist')) return;
    const rows = list.__vue__?.showdata;
    if (!Array.isArray(rows)) return;
    const values = rows.map(row => {
      const value = row?.unread_count;
      if (typeof value !== 'number' && typeof value !== 'string') return null;
      const number = Number(value);
      return Number.isSafeInteger(number) && number >= 0 ? number : null;
    });
    list.dispatchEvent(new CustomEvent('flowdesk:counts', {detail: JSON.stringify(values)}));
  });
})();
