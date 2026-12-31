'use strict';

const { createI18n } = require('./i18n');
const { contributes } = require('../package.json');

const palette = contributes.colors.map(({ id, defaults }) => ({
  id, key: id.split('.').pop(), ...defaults
}));
const tones = new Map(palette.map(color => [color.key, color.id]));
const modules = { pinned: 'red', open: 'green', recent: 'blue', workspaces: 'orange', local: 'teal' };

// Use distinct hues on adjacent rows and reserve the five module colors until last.
const hostTones = [
  'purple', 'cyan', 'pink', 'lime', 'indigo', 'coral', 'magenta', 'gold', 'slate', 'brown',
  ...Object.values(modules)
];

function locationKey(project) {
  return project.kind === 'local' ? 'local' : 'host:' + project.host;
}

function assignHosts(projects, previous, i18n) {
  const ids = new Set(projects.filter(p => p.kind !== 'local').map(locationKey));
  const keys = [...ids].sort(new Intl.Collator(i18n.locale, { numeric: true }).compare);
  const assigned = new Map();
  const counts = new Map(hostTones.map(key => [key, 0]));
  // Two hosts first seen in separate sessions can share a saved default.
  const capacity = Math.ceil(keys.length / hostTones.length);
  for (const key of keys) {
    const saved = previous[key];
    if (!tones.has(saved) || counts.get(saved) >= capacity) continue;
    assigned.set(key, saved);
    counts.set(saved, counts.get(saved) + 1);
  }
  for (const key of keys) {
    if (assigned.has(key)) continue;
    const tone = hostTones.reduce((a, b) => counts.get(a) <= counts.get(b) ? a : b);
    assigned.set(key, tone);
    counts.set(tone, counts.get(tone) + 1);
  }
  return keys.map(id => [id, id.slice(5) || i18n.t('group.otherRemote'), assigned.get(id)]);
}

const AUTO_KEY = 'workspaceHistoryLauncher.hostColors';
const CUSTOM_KEY = 'workspaceHistoryLauncher.customColors';

class GroupColors {
  constructor(state, i18n = createI18n()) {
    this.state = state;
    this.i18n = i18n;
    this.modules = Object.entries(modules).map(([id, tone]) => [id, i18n.t('group.' + id), tone]);
    this.groups = this.modules;
  }

  async load(projects) {
    const previous = this.state.get(AUTO_KEY, {});
    const hosts = assignHosts(projects, previous, this.i18n);
    this.groups = [...this.modules, ...hosts];
    if (!hosts.some(([id, , tone]) => previous[id] !== tone)) return;
    const additions = Object.fromEntries(hosts.map(([id, , tone]) => [id, tone]));
    return this.state.update(AUTO_KEY, { ...previous, ...additions });
  }

  entries() {
    const custom = this.state.get(CUSTOM_KEY, {});
    return this.groups.map(([id, name, defaultTone]) => ({
      id, name, defaultTone, tone: tones.has(custom[id]) ? custom[id] : defaultTone
    }));
  }

  themeColor(id) {
    const override = this.state.get(CUSTOM_KEY, {})[id];
    const fallback = this.groups.find(group => group[0] === id)?.[2];
    return tones.get(override) || tones.get(fallback) || tones.get('slate');
  }

  async set(id, tone) {
    const group = this.groups.find(entry => entry[0] === id);
    if (!group || (tone !== null && !tones.has(tone))) return false;
    const custom = { ...this.state.get(CUSTOM_KEY, {}) };
    if (tone === null || tone === group[2]) delete custom[id];
    else custom[id] = tone;
    await this.state.update(CUSTOM_KEY, custom);
    return true;
  }
}

module.exports = { GroupColors, palette, locationKey };
