<div align="center">
  <img src="extension/icons/128.png" alt="微博私信工作台图标" width="68" />
  <h1>微博私信工作台</h1>
  <p><strong>把微博私信网页变成办公界面，保留未读提醒，一键遮挡聊天内容。</strong></p>
  <p>
    <a href="extension/manifest.json"><img alt="Chrome Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-3654D6?style=flat-square" /></a>
    <a href="tests"><img alt="浏览器测试" src="https://img.shields.io/badge/Tests-Chromium-147C70?style=flat-square" /></a>
    <a href="LICENSE"><img alt="MIT 许可证" src="https://img.shields.io/badge/License-MIT-414E69?style=flat-square" /></a>
  </p>
  <p><a href="https://github.com/alloevil/weibo-flowdesk/archive/refs/heads/main.zip"><strong>下载 ZIP</strong></a>　·　<a href="#安装与升级">安装与升级</a>　·　<a href="#常见问题">常见问题</a>　·　<a href="README.en.md">English</a></p>
</div>

**微博私信工作台（Weibo Chat Office Mode）** 是一款开源 Chrome 扩展。打开[微博网页版私信](https://api.weibo.com/chat/#/chat)后，左侧是讨论列表，中间按项目记录排列消息，右侧是日历和待办。你可以在浏览器标签页看未读数，点击顶部的「未读」逐条定位会话。

![微博私信工作台 Chrome 扩展示意图，左侧两条会话有 2 和 5 条未读，顶部和标签页显示 7 条，右侧是日历和待办](docs/workspace.svg)

<p align="center"><sub>界面示意图使用虚构数据。微博仍负责登录、搜索和收发消息。</sub></p>

## 安装与升级

1. [下载仓库 ZIP](https://github.com/alloevil/weibo-flowdesk/archive/refs/heads/main.zip)，完整解压到准备长期保留的目录。
2. 在 Chrome 地址栏打开 `chrome://extensions/`，打开右上角的**开发者模式**。
3. 点击**加载已解压的扩展程序**，选择解压目录里的 **`extension/`**。选中的文件夹里应直接看见 [manifest.json](extension/manifest.json)。
4. 刷新[微博聊天页](https://api.weibo.com/chat/#/chat)。如果需要登录，按微博原页面提示操作。账号栏加载完成后，工作台会自动出现。

无需 Node.js、编译或 API Key。在 Chrome 扩展菜单中找到**微博私信工作台**，关闭**启用工作台**即可切回原界面。

> **从旧版本升级**　将新版 `extension/` 里的文件覆盖到原先加载的文件夹，保持 `manifest.json` 路径不变。在扩展管理页点击重新加载，再刷新聊天页。先卸载扩展可能会丢失本地待办。

## 三个实用场景

| 想做什么 | 如何操作 | 结果 |
| --- | --- | --- |
| 找到还没读的私信 | 点击顶部**未读**，再点一次跳到下一条 | 会话列表滚动并高亮目标，不自动打开会话或标记已读 |
| 在共享屏幕时减少内容露出 | 点击**遮挡内容**，将鼠标移入一条记录 | 仅当前悬停记录恢复清晰，未读数字保持可见 |
| 记下需要跟进的事 | 打开**工作日程**，选择日期，输入事项并按回车 | 待办只保存在当前 Chrome 配置中，有未完成事项的日期会显示圆点 |

默认收起消息摘要、用图标替代头像并模糊图片缩略图。以上选项可以在扩展菜单里分别调整。窗口较窄时，点击顶部的侧栏按钮可在讨论列表和当前会话之间切换。

## 常见问题

### 怎么把微博网页版私信切换成办公模式？

安装并启用扩展后，刷新聊天页即可。扩展菜单和设置面板显示「微博私信工作台」，网页顶部显示「协作工作台」，标签页使用「项目协作 · 讨论记录」。原始网址不变。

### 微博私信的未读数是消息条数还是会话个数？

统计的是**消息条数**。例如两条讨论分别有 2 条和 5 条未读，顶部显示 7，标签页显示 `(7) 项目协作 · 讨论记录`。蓝色数字表示普通未读，灰色数字用于免打扰等会话。全部读完后，顶部归零，标签页移除数字。

### 为什么有时显示 1+ 或 999+？

扩展优先使用已加载列表里的数字。微博有时只显示圆点或封顶值，此时扩展会尝试读取页面已提供的未读计数。如果仍拿不到准确条数，`1+` 表示至少一条。列表尚未加载完整时，总数可能偏低。微博标签页提供更高的总数时，扩展取较大值，避免重复相加。详见[计数逻辑](extension/content.js)和[数字读取脚本](extension/counts.js)。

### 扩展会上传聊天记录吗？

扩展不归档或上传私信，不主动调用微博接口。它在微博聊天页运行，读取界面状态和计数，用 [Chrome 本地存储](extension/planner.js) 保存设置和手动输入的待办。同一浏览器配置下切换微博账号，待办仍然可见。

**遮挡只影响页面显示。** 鼠标悬停、输入框获得焦点、原站弹窗或媒体查看器都可能露出内容。浏览器地址、历史记录和系统通知仍由原应用控制。参见[权限与数据说明](docs/privacy.md)。

### 为什么打开微博后没有变化？

确认打开的是 `https://api.weibo.com/chat/#/chat`，并检查扩展是否已启用、能否访问该网站。登录页保留原样。升级后请同时重新加载扩展和网页。若微博改版导致异常，可先关闭工作台，再[提交问题](https://github.com/alloevil/weibo-flowdesk/issues/new)。请附 Chrome 版本、扩展版本和复现步骤，隐去私信、账号及凭据。

## 开发与验证

[扩展源码](extension)直接加载即可运行。[浏览器测试](tests)会在独立的 Chromium 配置中加载真实扩展，用本地虚构会话替代网络访问。测试覆盖未读数字变化、免打扰、搜索切换、草稿保留、内容遮挡、响应式布局和待办。真实账号收发与原站媒体预览需要另行验证。

```sh
npm ci --ignore-scripts
npx playwright install --no-shell chromium
npm test
```

微博私信工作台是独立的社区项目，与微博官方无隶属关系。代码按 [MIT 许可证](LICENSE) 发布。
