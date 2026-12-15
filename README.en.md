<div align="center">
  <img src="extension/icons/128.png" alt="Weibo Chat Office Mode icon" width="68" />
  <h1>Weibo Chat Office Mode</h1>
  <p><strong>Turn Weibo direct messages into a project workspace with unread counts and one-click privacy blur.</strong></p>
  <p><a href="https://github.com/alloevil/weibo-flowdesk/archive/refs/heads/main.zip"><strong>Download ZIP</strong></a> · <a href="#install-or-update">Install</a> · <a href="#faq">FAQ</a> · <a href="README.md">简体中文</a></p>
</div>

**Weibo Chat Office Mode (微博私信工作台)** is an open-source Chrome extension for [Weibo direct messages](https://api.weibo.com/chat/#/chat). It arranges conversations, message history and a local task planner in one workspace. It adds unread counts to the browser tab and conversation list, supports hover-to-reveal privacy blur and keeps the original Weibo composer. The interface is in Chinese. Look for **微博私信工作台** in the Chrome extensions menu. The chat tab uses the office-style title **项目协作 · 讨论记录**.

![Weibo Chat Office Mode interface illustration using fictional conversations. Counts of 2 and 5 add up to 7 unread messages. A calendar and task list appear on the right.](docs/workspace.svg)

## Install or update

1. [Download the source ZIP](https://github.com/alloevil/weibo-flowdesk/archive/refs/heads/main.zip) and extract it into a permanent folder.
2. Open `chrome://extensions/` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select **`extension/`** inside the extracted project. It contains [manifest.json](extension/manifest.json) directly.
4. Refresh [Weibo web chat](https://api.weibo.com/chat/#/chat). Sign in through Weibo if needed. The workspace appears when the account panel is ready.

No build step, Node.js installation or API key is required. To update, copy the contents of the new `extension/` folder into the existing extension directory. Keep the manifest at the same path, reload the extension and refresh the chat tab. Removing the extension can erase your tasks.

| Control | Action |
| --- | --- |
| 未读 · Unread | Cycle through unread rows without opening them or marking them as read. |
| 遮挡内容 · Blur | Blur names and messages. Hover over a record to reveal it. |
| 工作日程 · Planner | Select a date, type a task and press Enter. Check it off when done. |
| 启用工作台 · Enable | Switch off in the toolbar popup to restore the original page. |

## FAQ

### What does the number in the tab mean?

It counts messages across loaded conversations, including muted ones. Two conversations with 2 and 5 unread messages produce a tab count of 7. If Weibo reports a higher tab total, the extension uses the larger value to avoid double counting. Unloaded conversations may be missing. A plus sign indicates a lower bound when the site only supplies a dot or a capped count. See [count aggregation](extension/content.js) and [numeric fallback](extension/counts.js).

### Where does my data go?

The extension does not archive or upload chats. It uses the existing page and makes no separate requests to Weibo APIs. Settings and manually entered tasks stay in Chrome local storage. Accounts using the same Chrome profile share those tasks. Hover, input focus, popups, media viewers and system notifications can still reveal content. The URL and browsing history remain unchanged. See [permissions and data handling](docs/privacy.md).

### Why is the workspace missing?

Check that you opened the exact chat URL, granted access to that site and refreshed the tab after installing. The login page stays unchanged. If the site layout changes, disable the theme and [report the issue](https://github.com/alloevil/weibo-flowdesk/issues/new) with version numbers and reproduction steps. Remove private data from any examples.

## Browser tests

The [test suite](tests) loads the actual Manifest V3 extension into an isolated Chromium profile. A local fixture replaces network access. Tests cover unread updates, muted groups, search, drafts, privacy blur, layout and tasks. They do not verify authenticated delivery or Weibo's media viewer.

```sh
npm ci --ignore-scripts
npx playwright install --no-shell chromium
npm test
```

Independent community project, unaffiliated with Weibo. [MIT license](LICENSE).
