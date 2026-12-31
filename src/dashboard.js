'use strict';

const { randomBytes } = require('crypto');
const { createI18n } = require('./i18n');
const { palette } = require('./colors');
const { symbols } = require('./icons');

function dashboardHtml(cspSource, asset, sidebar = false, i18n = createI18n()) {
  const { locale, t, messages } = i18n;
  const tr = key => t(key).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  const strings = Object.fromEntries(Object.entries(messages).filter(([key]) =>
    key.startsWith('ui.') || key.startsWith('command.') || key === 'group.open'
  ));
  const nonce = randomBytes(16).toString('base64');
  const rules = palette.map(({ key, id, light, dark }) => {
    const variable = '--vscode-' + id.replaceAll('.', '-');
    return `[data-tone="${key}"] { --tone: var(${variable}, ${dark}); }
      :is(.vscode-light, .vscode-high-contrast-light) [data-tone="${key}"] { --tone: var(${variable}, ${light}); }`;
  }).join('\n');
  function choice(attribute, key, label) {
    return `<button type="button" data-${attribute}="${key}" title="${label}" aria-label="${label}" aria-pressed="false"></button>`;
  }

  const swatches = palette.map(({ key }) => choice('tone', key, tr('color.' + key))).join('');
  const glyphs = symbols.map(key => choice('icon', key, tr('icon.' + key))).join('');

  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: ${cspSource}; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
  <title>${tr('displayName')}</title>
  <style nonce="${nonce}">${rules}</style>
  <link rel="stylesheet" href="${asset('dashboard.css')}">
  <script nonce="${nonce}" id="messages" type="application/json">${JSON.stringify(strings).replaceAll('<', '\\u003c')}</script>
  <script nonce="${nonce}" src="${asset('i18n.js')}" defer></script>
  <script nonce="${nonce}" src="${asset('layout.js')}" defer></script>
  <script nonce="${nonce}" src="${asset('dashboard.js')}" defer></script>
</head>
<body data-surface="${sidebar ? 'sidebar' : 'dashboard'}">
  <main class="page">
    <header class="hero">
      <div class="brand"><img src="${asset('icon.png')}" alt="" width="44" height="44">
        <div><h1>${tr('displayName')}</h1><div class="summary" id="summary"></div></div>
      </div>
      <div class="commands">
        <button id="colors" data-icon="palette" title="${tr('ui.appearanceHint')}" aria-label="${tr('ui.appearance')}"><span>${tr('ui.appearance')}</span></button>
        <button id="open-workspace" data-icon="workspace" title="${tr('ui.workspaceHint')}">${tr('ui.openWorkspace')}</button>
      </div>
    </header>
    <div class="layout">
      <aside class="directory" aria-label="${tr('ui.directory')}">
        <nav id="modules" aria-label="${tr('ui.shortcuts')}"></nav>
        <h2 id="locations-title">${tr('ui.locations')}</h2>
        <nav id="locations" aria-labelledby="locations-title"></nav>
      </aside>
      <div class="main-content">
        <div class="toolbar">
          <label class="search-box" data-icon="search">
            <input id="search" type="search" placeholder="${tr(sidebar ? 'ui.searchCompact' : 'ui.search')}"
              title="${tr('ui.search')}" aria-label="${tr('ui.search')}" ${sidebar ? '' : 'autofocus'}>
            <kbd>/</kbd>
          </label>
          <select id="sort" aria-label="${tr('ui.sort')}">
            <option value="recent">${tr('ui.sortRecent')}</option>
            <option value="name">${tr('ui.sortName')}</option>
          </select>
          <select id="filter" aria-label="${tr('ui.filter')}">
            <option value="all">${tr('ui.all')}</option>
            <option value="pinned">${tr('ui.pinned')}</option>
            <option value="workspace">${tr('ui.workspace')}</option>
            <option value="local">${tr('ui.local')}</option>
            <option value="remote">${tr('ui.remote')}</option>
          </select>
          <button id="refresh" data-icon="refresh" title="${tr('ui.refresh')}" aria-label="${tr('ui.refresh')}"></button>
        </div>
        <div id="content" aria-label="${tr('ui.list')}">${tr('ui.loading')}</div>
      </div>
    </div>
    <div id="notice" role="status"></div>
  </main>
  <div id="item-menu" role="group" aria-label="${tr('ui.actions')}" hidden></div>
  <dialog id="picker" aria-labelledby="picker-title">
    <form method="dialog">
      <header>
        <h2 id="picker-title">${tr('ui.customize')}</h2>
        <button data-icon="close" title="${tr('ui.close')}" aria-label="${tr('ui.close')}"></button>
      </header>
      <label class="target">
        <span id="sample" class="disc"></span>
        <select id="target" aria-label="${tr('ui.chooseTarget')}"></select>
      </label>
      <div id="color-section">
        <div class="choice-header">${tr('ui.color')}<button type="button" id="reset-color">${tr('ui.resetColor')}</button></div>
        <div id="swatches" role="group" aria-label="${tr('ui.chooseColor')}">${swatches}</div>
      </div>
      <div class="choice-header">${tr('ui.icon')}<button type="button" id="reset-icon">${tr('ui.resetIcon')}</button></div>
      <div id="symbols" role="group" aria-label="${tr('ui.chooseIcon')}">${glyphs}</div>
      <div id="emoji-presets" role="group" aria-label="${tr('ui.presets')}"></div>
      <div class="emoji-row">
        <input type="text" id="emoji" placeholder="${tr('ui.pasteEmoji')}" aria-label="${tr('ui.enterEmoji')}" maxlength="32">
        <button type="button" id="apply-emoji">${tr('ui.apply')}</button>
        <button type="button" id="upload" title="${tr('ui.uploadHint')}">${tr('ui.upload')}</button>
      </div>
      <div class="picker-hint" role="status" id="hint">${tr('ui.imagePrivacy')}</div>
      <footer>
        <span>${tr('ui.autoSave')}</span>
        <button class="primary">${tr('ui.done')}</button>
      </footer>
    </form>
  </dialog>
</body>
</html>`;
}

module.exports = { dashboardHtml };
