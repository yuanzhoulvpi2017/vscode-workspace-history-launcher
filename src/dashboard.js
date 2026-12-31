'use strict';

const { randomBytes } = require('crypto');
const { palette } = require('./colors');
const { symbols } = require('./icons');

function dashboardHtml(cspSource, asset, sidebar = false) {
  const nonce = randomBytes(16).toString('base64');
  const rules = palette.map(({ key, id, light, dark }) => {
    const variable = '--vscode-' + id.replaceAll('.', '-');
    return `[data-tone="${key}"] { --tone: var(${variable}, ${dark}); }
      :is(.vscode-light, .vscode-high-contrast-light) [data-tone="${key}"] { --tone: var(${variable}, ${light}); }`;
  }).join('\n');
  const swatches = palette.map(({ key, label }) =>
    `<button type="button" data-tone="${key}" title="${label}" aria-label="${label}" aria-pressed="false"></button>`
  ).join('');

  const glyphs = Object.entries(symbols).map(([key, label]) =>
    `<button type="button" data-icon="${key}" title="${label}" aria-label="${label}" aria-pressed="false"></button>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: ${cspSource}; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
  <title>项目启动台</title>
  <style nonce="${nonce}">${rules}</style>
  <link rel="stylesheet" href="${asset('dashboard.css')}">
  <script nonce="${nonce}" src="${asset('layout.js')}" defer></script>
  <script nonce="${nonce}" src="${asset('dashboard.js')}" defer></script>
</head>
<body data-surface="${sidebar ? 'sidebar' : 'dashboard'}">
  <main class="page">
    <header class="hero">
      <div class="brand"><img src="${asset('icon.png')}" alt="" width="44" height="44">
        <div><h1>项目启动台</h1><div class="summary" id="summary"></div></div>
      </div>
      <div class="commands">
        <button id="colors" data-icon="palette" title="设置颜色、图标和表情">外观</button>
        <button id="open-workspace" data-icon="workspace" title="选择 .code-workspace 文件">打开工作区</button>
      </div>
    </header>
    <div class="layout">
      <aside class="directory" aria-label="分组目录">
        <nav id="modules" aria-label="快捷分组"></nav>
        <h2 id="locations-title">位置</h2>
        <nav id="locations" aria-labelledby="locations-title"></nav>
      </aside>
      <div class="main-content">
        <div class="toolbar">
          <label class="search-box" data-icon="search">
            <input id="search" type="search" placeholder="搜索名称、主机或路径" aria-label="搜索名称、主机或路径" ${sidebar ? '' : 'autofocus'}>
            <kbd>/</kbd>
          </label>
          <select id="sort" aria-label="排序方式">
            <option value="recent">最近打开优先</option>
            <option value="name">按名称排序</option>
          </select>
          <select id="filter" aria-label="路径类型">
            <option value="all">全部路径</option>
            <option value="pinned">仅收藏</option>
            <option value="workspace">仅工作区</option>
            <option value="local">仅本地</option>
            <option value="remote">仅远程</option>
          </select>
          <button id="refresh" data-icon="refresh" title="刷新项目启动台" aria-label="刷新项目启动台"></button>
        </div>
        <div id="content" aria-label="项目列表">正在读取项目记录…</div>
      </div>
    </div>
    <div id="notice" role="status"></div>
  </main>
  <div id="item-menu" role="group" aria-label="项目操作" hidden></div>
  <dialog id="picker" aria-labelledby="picker-title">
    <form method="dialog">
      <header>
        <h2 id="picker-title">自定义外观</h2>
        <button data-icon="close" title="关闭" aria-label="关闭"></button>
      </header>
      <label class="target">
        <span id="sample" class="disc"></span>
        <select id="target" aria-label="选择分组、主机或项目"></select>
      </label>
      <div id="color-section">
        <div class="choice-header">颜色<button type="button" id="reset-color">恢复默认色</button></div>
        <div id="swatches" role="group" aria-label="选择颜色">${swatches}</div>
      </div>
      <div class="choice-header">图标<button type="button" id="reset-icon">恢复默认图标</button></div>
      <div id="symbols" role="group" aria-label="选择图标">${glyphs}</div>
      <div id="emoji-presets" role="group" aria-label="常用表情"></div>
      <div class="emoji-row">
        <input type="text" id="emoji" placeholder="粘贴表情，如 🚀" aria-label="输入一个表情" maxlength="32">
        <button type="button" id="apply-emoji">使用</button>
        <button type="button" id="upload" title="从本机选择 PNG、JPEG 或 WebP，最大 4 MB">选图片</button>
      </div>
      <div class="picker-hint" role="status" id="hint">图片只在本机保存</div>
      <footer>
        <span>更改自动保存</span>
        <button class="primary">完成</button>
      </footer>
    </form>
  </dialog>
</body>
</html>`;
}

module.exports = { dashboardHtml };
