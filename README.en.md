# Workspace History Launchpad

[简体中文](README.md) · English

Search local folders, Remote-SSH projects, and multi-root workspaces from a single VS Code sidebar.

Workspace History Launchpad builds a project list from your VS Code history. Enter part of a name, host, or path to see where each project lives and whether it’s already open. Host labels and colors help you distinguish folders that share a name across machines. Projects open in a new window by default, so you can keep your current work in view.

## Quick start

1. Select the Workspace History Launchpad icon in the VS Code Activity Bar to see your projects.
2. Press `/` to focus the search box, or expand a host to browse its projects. Press `Esc` to clear the search.
3. Select a project to open it. If a workspace is missing from your history, use **Open Workspace** to select a saved `.code-workspace` file. VS Code loads its folders and settings together.

Workspace History Launchpad follows the VS Code display language. It supports English and Simplified Chinese and uses English for other languages. To switch, run **Configure Display Language** in the Command Palette, select a language, and restart VS Code when prompted. Your favorites, host names, and custom icons stay the same.

## Organize your projects

- **Favorites** — Select the heart on a card or right-click a project to add it to Favorites. The project stays under its original host, and saved workspaces also stay in the Workspaces group.
- **Open and Recent** — See which projects are open and return to a previous session. The dashboard adjusts the number of cards per row as you resize the editor.
- **Host and project icons** — Right-click a host or group to customize its color and icon. To give one project a distinct icon, right-click it and choose **Customize Project Icon**.
- **Hidden projects** — Choose **Hide from List** in the project menu. The files and VS Code history stay intact. Use **Restore All Hidden Projects** in the Command Palette to bring them back.

The appearance editor includes 15 colors and 15 built-in icons. You can also use an emoji or a local PNG, JPEG, or WebP image up to 4 MB. The extension crops the center of the image and saves a 96 × 96 thumbnail locally.

## Requirements and settings

Use VS Code Desktop 1.90 or later. Configure Remote-SSH before opening SSH projects.

Search for `workspaceHistoryLauncher` in Settings. For a sidebar-only workflow, turn off `openDashboardOnSidebarReveal`.

| Setting | Default | Behavior |
| --- | --- | --- |
| `openDashboardOnSidebarReveal` | `true` | Show the dashboard when the sidebar opens |
| `openInNewWindow` | `true` | Open projects in a new window |
| `sortBy` | `recent` | Sort by recency or use `name` for alphabetical order |
| `includeWorkspaces` | `true` | Show saved workspaces |
| `includeLocal` | `true` | Show local projects |
| `includeRemoteSsh` | `true` | Show Remote-SSH projects |
| `includeOtherRemotes` | `false` | Show other remote projects, including containers and WSL |
| `storageFile` | Empty | Auto-detect the history file or specify the path to `globalStorage/storage.json` |
| `watchInterval` | `3000` | Check for history changes at this interval in milliseconds |

## Data and privacy

Workspace History Launchpad reads `globalStorage/storage.json` and `workspaceStorage/*/workspace.json` in your local VS Code user directory. It estimates recent activity from window records and file timestamps, so the order may differ from VS Code’s **Open Recent** list.

Favorites, hidden items, and appearance settings stay on your device. The extension builds its list locally without scanning remote servers or uploading project lists or icons. VS Code handles the connection when you open a remote project.

[MIT License](LICENSE)
