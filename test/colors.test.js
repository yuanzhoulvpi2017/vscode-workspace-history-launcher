'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { GroupColors, palette } = require('../src/colors');
const { dashboardHtml } = require('../src/dashboard');

function memory() {
  const values = new Map();
  return {
    get: (key, fallback) => values.get(key) ?? fallback,
    update: async (key, value) => { values.set(key, value); }
  };
}

function remote(host) {
  return { kind: 'ssh', host };
}

const hosts = Array.from({ length: 10 }, (_, i) => remote('dev-' + (i + 1)));

test('the five modules and ten SSH hosts get distinct, theme-aware colors', async () => {
  const colors = new GroupColors(memory());
  await colors.load([...hosts, { kind: 'local', host: '本地' }, { ...hosts[0], isWorkspace: true }]);
  const entries = colors.entries();
  assert.equal(entries.length, 15);
  assert.equal(new Set(entries.map(entry => entry.tone)).size, 15);
  for (const { id, tone } of entries) {
    const color = palette.find(item => item.key === tone);
    assert.equal(colors.themeColor(id), color.id);
    for (const theme of ['light', 'dark', 'highContrast', 'highContrastLight']) {
      assert.match(color[theme], /^#[0-9a-f]{6}$/i);
    }
  }
});

test('a new launcher preserves host assignments, module overrides and individual resets', async () => {
  const state = memory();
  const initial = new GroupColors(state);
  await initial.load(hosts);
  const before = initial.entries();
  await initial.set('host:dev-2', 'red');
  await initial.set('pinned', 'blue');
  const reopened = new GroupColors(state);
  await reopened.load([remote('alpha'), ...hosts.slice().reverse()]);
  assert.equal(reopened.themeColor('host:dev-2'), 'workspaceHistoryLauncher.red');
  assert.equal(reopened.themeColor('pinned'), 'workspaceHistoryLauncher.blue');
  await reopened.set('host:dev-2', null);
  assert.equal(reopened.themeColor('pinned'), 'workspaceHistoryLauncher.blue');
  await reopened.set('pinned', null);
  assert.deepEqual(reopened.entries().filter(g => g.id !== 'host:alpha'), before);
});

test('host names are separate from module IDs and invalid messages do not save overrides', async () => {
  const colors = new GroupColors(memory());
  await colors.load(['local', 'open', '__proto__', '收藏'].map(remote));
  const before = colors.entries();
  assert.equal(await colors.set('__proto__', 'gold'), false);
  assert.equal(await colors.set('local', 'url(test)'), false);
  assert.equal(await colors.set('host:unknown', 'red'), false);
  assert.deepEqual(colors.entries(), before);
  await colors.set('host:local', 'blue');
  assert.notEqual(colors.themeColor('host:local'), colors.themeColor('local'));
});

test('avoids duplicate default colors when previously separate host lists merge', async () => {
  const colors = new GroupColors(memory());
  await colors.load([remote('a')]);
  await colors.load([remote('b')]);
  await colors.load([remote('a'), remote('b')]);
  assert.notEqual(colors.themeColor('host:a'), colors.themeColor('host:b'));
});

test('large host lists distribute colors across the entire palette', async () => {
  const colors = new GroupColors(memory());
  await colors.load(Array.from({ length: 37 }, (_, i) => remote('node' + i)));
  const entries = colors.entries().filter(g => g.id.startsWith('host:'));
  const counts = palette.map(({ key }) => entries.filter(g => g.tone === key).length);
  assert.equal(Math.min(...counts), 2);
  assert.equal(Math.max(...counts), 3);
});

test('the webview swatches and native VS Code theme IDs use the same palette', () => {
  const html = dashboardHtml('https://test.invalid', file => 'https://test.invalid/' + file);
  for (const { key, id } of palette) {
    assert.ok(html.includes('data-tone="' + key + '"'));
    assert.ok(html.includes('var(--vscode-' + id.replaceAll('.', '-')));
  }
  assert.match(html, /script-src 'nonce-[^']+'/);
  assert.doesNotMatch(html, /unsafe-inline/);
});
