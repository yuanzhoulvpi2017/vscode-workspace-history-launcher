# 项目启动台

简体中文 · [English](#workspace-history-launchpad)

**从 VS Code 的历史记录里找回项目，按名称、主机或路径搜索，一键打开。**

本机和开发服务器上各有一个 `api` 目录？搜 `api`，对照主机名和路径就能分清。只记得服务器叫 `dev-01`？搜 `dev-01`，就能看到在那台机器上打开过的项目。

## 打开项目

1. 点击活动栏的 **项目启动台**。侧边栏和首页会列出打开过的本地文件夹、Remote-SSH 项目和多根工作区，无需手动添加。
2. 在启动台按 `/` 搜索，按 `Esc` 清空。也可以展开主机，或只看收藏、工作区、本地或远程项目。
3. 点击项目，默认在新窗口打开。要打开列表外的工作区，点击 **打开工作区**，选择已保存的 `.code-workspace` 文件。

习惯用键盘？在命令面板运行 **项目启动台: 快速查找项目…**，输入关键词，选中结果后按 `Enter`。

## 整理项目

- **收藏常用项目**　点击首页卡片上的爱心，或右键选择「加入收藏」。项目仍会出现在原来的主机或工作区分组中。
- **继续上次的工作**　在「已打开」中查看哪些项目还开着，在「最近打开」中找回最近用过但已关闭的项目，最多显示 12 个。
- **区分同名目录**　右键主机或分组，设置颜色和图标。右键项目可单独设置图标，支持表情和 4 MB 以内的 PNG、JPEG 或 WebP 图片。
- **隐藏旧项目**　右键选择「从列表隐藏」。文件和 VS Code 历史记录都会保留。要找回它们，在命令面板运行 **项目启动台: 恢复所有已隐藏项目**。

## 设置

在 VS Code 设置中搜索 `workspaceHistoryLauncher`。只想用侧边栏时，关闭 `openDashboardOnSidebarReveal`。

| 设置 | 默认值 | 用途 |
| --- | --- | --- |
| `openDashboardOnSidebarReveal` | `true` | 显示侧边栏时自动打开首页 |
| `openInNewWindow` | `true` | 在新窗口打开项目 |
| `sortBy` | `recent` | 已打开的项目优先，其余按最近使用排序。设为 `name` 可按名称排序 |
| `includeWorkspaces` | `true` | 显示已保存的工作区 |
| `includeLocal` | `true` | 显示本地项目 |
| `includeRemoteSsh` | `true` | 显示 Remote-SSH 项目 |
| `includeOtherRemotes` | `false` | 显示开发容器、WSL 等其他远程项目 |
| `storageFile` | 留空 | 自动查找历史文件，也可指定 `globalStorage/storage.json` 的路径 |
| `watchInterval` | `3000` | 检查历史记录变化的间隔，单位为毫秒 |

## 运行环境与隐私

需要 VS Code 桌面版 1.90 或更高版本。打开 SSH 项目前请先配置 Remote-SSH。界面跟随 VS Code 的显示语言，支持简体中文和英文，其他语言默认显示英文。

启动台读取本机 VS Code 用户目录下的 `globalStorage/storage.json` 和 `workspaceStorage/*/workspace.json`。最近使用时间根据窗口记录和文件修改时间估算，排序可能与 VS Code 的「打开最近的文件」略有不同。

收藏、隐藏记录和外观设置保存在本机。扩展不会上传项目列表或图标，也不会扫描远程服务器。打开远程项目时由 VS Code 建立连接。

---

# Workspace History Launchpad

[简体中文](#top) · English

**Search your VS Code history by project name, host, or path and reopen a project in one click.**

Have an `api` folder on both your laptop and a development server? Search for `api` and compare the host names and paths. Or type a host name like `dev-01` to see the projects you’ve opened on that machine.

## Open a project

1. Select **Workspace History Launchpad** in the Activity Bar. The sidebar and dashboard show local folders, Remote-SSH projects, and multi-root workspaces from your history.
2. Press `/` in the launchpad to search and `Esc` to clear the search. You can also expand a host or filter by favorites, workspaces, local projects, or remote projects.
3. Select a project. It opens in a new window by default. If a workspace is missing from the list, select **Open Workspace** and choose a saved `.code-workspace` file.

Prefer the keyboard? Run **Workspace History Launchpad: Find Project…** in the Command Palette, type a search term, select a result, and press `Enter`.

## Organize projects

- **Keep favorites handy.** Select the heart on a dashboard card or right-click a project and choose **Add to Favorites**. The project stays in its original groups.
- **Pick up where you left off.** Check **Open** for projects in active windows or **Recent** for up to 12 recently used projects you’ve closed.
- **Tell similar projects apart.** Right-click a host or group to change its color and icon. Right-click a project to give it a custom icon, an emoji, or a local PNG, JPEG, or WebP image up to 4 MB.
- **Hide old projects.** Right-click and choose **Hide from List**. Your files and VS Code history stay intact. Run **Workspace History Launchpad: Restore All Hidden Projects** in the Command Palette to bring them back.

## Settings

Search for `workspaceHistoryLauncher` in VS Code Settings. To use only the sidebar, turn off `openDashboardOnSidebarReveal`.

| Setting | Default | Behavior |
| --- | --- | --- |
| `openDashboardOnSidebarReveal` | `true` | Show the dashboard when the sidebar opens |
| `openInNewWindow` | `true` | Open projects in a new window |
| `sortBy` | `recent` | Show open projects first, then sort by recency. Use `name` for alphabetical order |
| `includeWorkspaces` | `true` | Show saved workspaces |
| `includeLocal` | `true` | Show local projects |
| `includeRemoteSsh` | `true` | Show Remote-SSH projects |
| `includeOtherRemotes` | `false` | Show other remote projects, including Dev Containers and WSL |
| `storageFile` | Empty | Detect the history file automatically or specify the path to `globalStorage/storage.json` |
| `watchInterval` | `3000` | Check for history changes at this interval in milliseconds |

## Requirements and privacy

Use VS Code Desktop 1.90 or later. Configure Remote-SSH before opening SSH projects. The interface follows the VS Code display language and supports Simplified Chinese and English, with English as the fallback.

The launchpad reads `globalStorage/storage.json` and `workspaceStorage/*/workspace.json` in your local VS Code user directory. It estimates recent activity from window records and file timestamps, so the order may differ from VS Code’s **Open Recent** list.

Favorites, hidden items, and appearance settings stay on your device. The extension builds the list without scanning remote servers or uploading project names, paths, or icons. VS Code handles the connection when you open a remote project.

[MIT 许可证 / MIT License](LICENSE)
