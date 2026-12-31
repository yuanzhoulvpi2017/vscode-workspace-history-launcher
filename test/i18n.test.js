'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const manifest = require('../package.json');
const english = require('../package.nls.json');
const chinese = require('../package.nls.zh-cn.json');
const { createI18n } = require('../src/i18n');
const { createFormats } = require('../media/i18n');
const { GroupColors, palette } = require('../src/colors');
const { symbols, setIcon, getIcons } = require('../src/icons');
const { dashboardHtml } = require('../src/dashboard');

test('both catalogs contain the same messages and named placeholders', () => {
  assert.deepEqual(Object.keys(english).sort(), Object.keys(chinese).sort());
  const placeholders = value => (value.match(/\{\w+\}/g) || []).sort();
  for (const [key, value] of Object.entries(english)) {
    assert.ok(value.trim() && chinese[key].trim(), key);
    assert.deepEqual(placeholders(value), placeholders(chinese[key]), key);
    assert.doesNotMatch(value, /\p{Script=Han}/u, key);
  }
});

test('all native VS Code contributions use language resources', () => {
  const { commands, configuration, views, viewsContainers, colors } = manifest.contributes;
  const labels = [
    manifest.displayName, manifest.description, configuration.title,
    viewsContainers.activitybar[0].title, views.workspaceHistoryLauncher[0].name,
    ...commands.flatMap(c => [c.title, c.category]),
    ...Object.values(configuration.properties).flatMap(p => [p.description, ...(p.enumDescriptions || [])]),
    ...colors.map(c => c.description)
  ];
  for (const label of labels) {
    assert.match(label, /^%[\w.]+%$/);
    assert.ok(english[label.slice(1, -1)], label);
  }
});

test('uses Simplified Chinese when requested and English as the fallback', () => {
  for (const locale of ['zh-cn', 'ZH_CN', 'zh-Hans', 'zh-Hans-CN', 'zh-SG']) {
    assert.equal(createI18n(locale).t('command.pin'), '加入收藏');
  }
  for (const locale of [undefined, 'en', 'en-GB', 'de', 'fr-FR', 'ja', 'zh-TW', 'zh-Hant']) {
    assert.equal(createI18n(locale).t('command.pin'), 'Add to Favorites');
  }
});

test('interpolates arbitrary file names and error details just once', () => {
  const name = 'Demo $& {name} <test> 🚀';
  for (const locale of ['en', 'zh-cn']) {
    const { t } = createI18n(locale);
    assert.ok(t('dialog.hideConfirm', { name }).includes(name));
    assert.ok(t('error.open', { detail: name }).endsWith(name));
  }
});

test('sidebar and dashboard localize labels, icons and webview messages safely', () => {
  for (const language of ['en', 'zh-cn', 'ja']) {
    const i18n = createI18n(language);
    const { t, locale } = i18n;
    for (const sidebar of [false, true]) {
      const html = dashboardHtml('https://test.invalid', name => name, sidebar, i18n);
      assert.ok(html.includes('<html lang="' + locale + '">'));
      assert.ok(html.includes('<title>' + t('displayName') + '</title>'));
      for (const key of ['ui.search', 'ui.close', 'ui.chooseColor', 'ui.chooseIcon',
        ...palette.map(c => 'color.' + c.key), ...symbols.map(s => 'icon.' + s)]) {
        assert.ok(english[key] && html.includes('aria-label="' + t(key) + '"'), key);
      }
      const data = html.match(/id="messages" type="application\/json">(.+?)<\/script>/)[1];
      const messages = JSON.parse(data);
      assert.equal(messages['command.unpin'], t('command.unpin'));
      assert.equal(messages['ui.copied'], t('ui.copied'));
      if (locale === 'en') assert.doesNotMatch(html, /\p{Script=Han}/u);
    }
  }
  const i18n = createI18n('zh-cn');
  i18n.messages['ui.search'] = '</script><script>alert("example")</script>';
  const html = dashboardHtml('https://test.invalid', name => name, true, i18n);
  assert.doesNotMatch(html, /<script>alert/);
});

test('formats quantities, dates and relative time in the display language', () => {
  const formats = language => {
    const { locale, t } = createI18n(language);
    return createFormats(locale, t);
  };
  const en = formats('en');
  const zh = formats('zh-cn');
  const now = Date.UTC(2026, 4, 7, 12);
  const minute = 60000;
  assert.equal(en.summary(1, 1), '1 project · 1 remote host');
  assert.equal(en.summary(1000, 0), '1,000 projects · 0 remote hosts');
  assert.equal(zh.summary(2, 1), '2 个项目 · 1 台远程主机');
  assert.equal(en.relativeTime(0, now), '');
  assert.equal(zh.relativeTime(now, now), '刚刚');
  assert.equal(en.relativeTime(now - minute, now), '1 minute ago');
  assert.equal(en.relativeTime(now - 120 * minute, now), '2 hours ago');
  assert.match(zh.relativeTime(now - 1440 * minute, now), /1\s*天前/);
  assert.equal(zh.relativeTime(now, now + 43200 * minute), new Intl.DateTimeFormat('zh-CN').format(now));
  for (const f of [en, zh]) assert.ok(f.compare('demo-2', 'demo-10') < 0);
});

test('changing language keeps host identities, colors, and custom emoji', async () => {
  const data = new Map();
  const state = { get: (key, fallback) => data.get(key) ?? fallback, update: async (k, v) => data.set(k, v) };
  const hosts = ['收藏', 'local', 'build-10', 'build-2'].map(host => ({ kind: 'ssh', host }));
  const zh = new GroupColors(state, createI18n('zh-cn'));
  await zh.load(hosts);
  await zh.set('host:收藏', 'red');
  await zh.set('pinned', 'gold');
  const emoji = { type: 'emoji', value: '🚀' };
  await setIcon(state, 'host:收藏', emoji);
  const en = new GroupColors(state, createI18n('en'));
  await en.load(hosts);
  const entry = (groups, id) => groups.entries().find(group => group.id === id);
  assert.equal(entry(zh, 'pinned').name, '收藏');
  assert.equal(entry(en, 'pinned').name, 'Favorites');
  assert.equal(entry(en, 'local').name, 'Local');
  for (const { host } of hosts) assert.equal(entry(en, 'host:' + host).name, host);
  for (const { id, tone } of zh.entries()) assert.equal(entry(en, id).tone, tone);
  assert.deepEqual(getIcons(state)['host:收藏'], emoji);
  await assert.rejects(setIcon(state, 'folders', {}, createI18n('zh-cn')), { message: chinese['error.icon'] });
});
