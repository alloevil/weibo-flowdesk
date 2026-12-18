# 权限与数据说明 · Privacy and permissions

[中文首页](../README.md) · [English](../README.en.md) · [Manifest](../extension/manifest.json)

微博办公模式 1.1.0 在当前浏览器里处理网页界面和未读数。它没有自己的服务器，不请求 Cookie、浏览历史或所有站点的访问权限。

| 范围 | 用途 | 可核查的代码 |
| --- | --- | --- |
| `https://api.weibo.com/chat` 与其子路径 | 注入样式和内容脚本。仅在聊天路由和账号栏就绪后挂载工作台 | [manifest.json](../extension/manifest.json) · [content.js](../extension/content.js) |
| `https://weibo.com/*` 与 `https://www.weibo.com/*` | 监听站内跳转，匹配数字用户 ID 和微博短码的正文路径后识别页面节点，调整样式、标题与图标。保留原文、评论和原站操作 | [post.js](../extension/post.js) · [post.css](../extension/post.css) |
| 会话列表、标题和未读提示 | 统计数量并定位讨论。只显示圆点或封顶数字时，页面脚本尝试从已加载列表读取数字 | [counts.js](../extension/counts.js) |
| `storage` | 保存外观开关和按日期手动创建的待办。不会存储私信、会话名称、未读数、微博正文或评论 | [popup.js](../extension/popup.js) · [planner.js](../extension/planner.js) |
| `planner.html` | 允许微博 API 域名嵌入扩展的日历页面。日程界面在扩展自己的框架内运行 | [planner.html](../extension/planner.html) |

关闭工作台会还原原页面，保留设置与待办。可以逐条删除待办。同一 Chrome 配置中的不同微博账号共享待办。卸载前请自行保留重要内容。

扩展不会自动收发消息或调用已读接口。原站仍会正常联网，点击会话仍可能触发微博的已读逻辑。收起附件只改变显示，不能保证阻止媒体加载或静音。视觉模糊不提供加密，页面源码、地址栏、系统通知及媒体预览可能包含原始信息。

## English summary

Weibo Office Mode observes navigation on `weibo.com` and `www.weibo.com` to handle single-page routing. Document styling and tab changes require a desktop post URL and a recognized article. The extension does not save or upload posts or comments. Collapsing attachments does not prevent media loading or guarantee silence.

The chat workspace runs on the Weibo chat path. It reads the rendered interface and numeric unread indicators. For capped or muted badges, a page-context script can return counts from the loaded conversation list. The extension does not persist those counts or archive messages.

The `storage` permission saves preferences and manual tasks in the current Chrome profile, shared across Weibo accounts using that profile. Only the planner document is exposed for embedding on the Weibo API origin. You can delete individual tasks. Save important tasks before uninstalling.

Weibo handles authentication, network requests, message delivery and read receipts. Jumping to an unread row does not open the conversation. Visual blur does not encrypt text or hide notifications, URLs, popups or media viewers.
