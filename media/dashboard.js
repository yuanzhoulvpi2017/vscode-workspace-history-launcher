'use strict';

const vscode = acquireVsCodeApi();
const byId = id => document.getElementById(id);
const locale = document.documentElement.lang;
const t = createTranslator(JSON.parse(byId('messages').textContent));
const { relativeTime, compare, summary, formatCount } = createFormats(locale, t);
const search = byId('search');
const filter = byId('filter');
const sort = byId('sort');
const content = byId('content');
const picker = byId('picker');
const target = byId('target');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const compact = window.matchMedia('(max-width: 840px)');
const sidebar = document.body.dataset.surface === 'sidebar';
let choices = {};
let includeWorkspaces = true;
let sortSetting;
let projects = [];
let colors = new Map();
let navigation = [];
let noticeTimer;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const icons = {
  folder: 'M3 6a1.5 1.5 0 0 1 1.5-1.5H10l2.5 3H20A1.5 1.5 0 0 1 21.5 9v9A1.5 1.5 0 0 1 20 19.5H4.5A1.5 1.5 0 0 1 3 18ZM3 10.5h18',
  star: 'M12 2.5 15 9l7 .8-5.1 5 1.3 6.8L12 18l-6.2 3.6 1.3-6.8L2 9.8 9 9Z',
  code: 'm7 6-5 6 5 6m10-12 5 6-5 6m-3-15-4 18',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7Z',
  cloud: 'M6 18a4 4 0 0 1-.5-8A6.5 6.5 0 0 1 18 9.5a4.3 4.3 0 0 1 0 8.5Z',
  database: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0Zm0 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  box: 'm12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5m-9 5v10',
  globe: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Zm0 0h18m-9-9c5 5 5 13 0 18-5-5-5-13 0-18Z',
  flag: 'M5 21V4c6-4 8 4 15 0v10c-7 4-9-4-15 0',
  more: 'M5 12h.5M12 12h.5M19 12h.5',
  chevron: 'm9 6 6 6-6 6',
  pinned: 'M12 20.2 4.2 12.8A5.2 5.2 0 0 1 11.6 5l.4.5.4-.5a5.2 5.2 0 0 1 7.4 7.8L12 20.2Z',
  open: 'M3 5.5h18v13H3zM3 9.5h18M6.5 7.5h.1M9 7.5h.1',
  recent: 'M4.5 8V4.5M4.5 8H8M4.5 8a8.4 8.4 0 1 1-.5 7M12 7.5V12l3 2',
  workspace: 'm12 3 10 5-10 5L2 8l10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5',
  local: 'M3 4.5h18v12H3zM8.5 20h7M12 16.5V20',
  remote: 'm5 5.5 6 6.5-6 6.5M13 18h6',
  copy: 'M9 8h11v12H9zM5 16H4V4h11v1',
  close: 'M6 6l12 12M18 6 6 18',
  palette: 'M12 3a9 9 0 1 0 0 18c1.6 0 2.6-1.2 2-2.6l-.6-1.4c-.6-1.4.3-2.7 1.9-2.7h2.1c2.5 0 3.6-1.7 3.6-4C21 6.1 16.3 3 12 3ZM7 12h.1m1.8-3.7H9m4-1h.1m3.6 2.5h.1',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2.2 5.3L21 21',
  refresh: 'M20 5v6h-6m6 0A8 8 0 1 0 19 16',
  check: 'm5 12 4.5 4.5L19 7'
};

function icon(name, filled = false) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', icons[name]);
  path.setAttribute('fill', filled ? 'currentColor' : 'none');
  svg.append(path);
  return svg;
}

const projectLocation = p => p.kind === 'local' ? 'local' : 'host:' + p.host;
const hostName = p => colors.get(projectLocation(p)).name;

function groupIcon(id, project) {
  const fallback = project ? (project.isWorkspace ? 'workspaces' : 'folders') : id;
  const custom = choices[id] || choices[fallback];
  if (custom?.type === 'emoji') return el('span', 'emoji', custom.value);
  if (custom?.type === 'image') {
    const image = el('img', 'custom-image');
    image.alt = '';
    image.src = custom.value;
    return image;
  }
  const name = custom?.value || (fallback.startsWith('host:') ? 'remote' :
    fallback === 'workspaces' ? 'workspace' : fallback === 'folders' ? 'folder' : fallback);
  return icon(name, name === 'pinned');
}

function projectIcon(project) {
  const mark = tint(el('span', 'project-icon'), project.isWorkspace ? 'workspaces' : projectLocation(project));
  mark.append(groupIcon(project.iconId, project));
  return mark;
}

function itemMenu(project, event) {
  event.preventDefault();
  const anchor = event.currentTarget;
  const rect = anchor.getBoundingClientRect();
  const menu = byId('item-menu');
  menu.replaceChildren();
  function add(label, symbol, action) {
    const entry = button(label, () => { menu.hidden = true; anchor.focus(); action(); });
    entry.append(icon(symbol), document.createTextNode(label));
    menu.append(entry);
  }
  add(project.pinned ? t('command.unpin') : t('command.pin'), 'pinned', () => post('togglePin', project.uri));
  add(t('ui.projectIcon'), 'palette', () => showColors(project.iconId));
  add(t('command.copyPath'), 'copy', () => post('copy', project.uri));
  add(t('command.hide'), 'close', () => post('hide', project.uri));
  menu.hidden = false;
  const x = event.clientX || rect.left;
  const y = event.clientY || rect.bottom;
  menu.style.left = Math.max(5, Math.min(x, innerWidth - menu.offsetWidth - 6)) + 'px';
  menu.style.top = Math.max(5, Math.min(y, innerHeight - menu.offsetHeight - 6)) + 'px';
  menu.firstChild.focus({ preventScroll: true });
  menu.onkeydown = key => {
    if (key.key === 'Escape') { menu.hidden = true; anchor.focus(); }
    if (key.key === 'ArrowDown' || key.key === 'ArrowUp') {
      key.preventDefault();
      const next = key.key === 'ArrowDown' ? key.target.nextElementSibling || menu.firstChild :
        key.target.previousElementSibling || menu.lastChild;
      next.focus();
    }
  };
}

function projectActions(row, project) {
  row.addEventListener('contextmenu', event => itemMenu(project, event));
  const more = button(t('ui.more'), event => itemMenu(project, event), 'more');
  more.append(icon('more'));
  return more;
}

function tint(node, id) {
  node.dataset.group = id;
  node.dataset.tone = colors.get(id)?.tone || 'slate';
  return node;
}

function disc(id) {
  const holder = el('span', 'disc');
  holder.append(groupIcon(id));
  return holder;
}

function button(title, action, className) {
  const node = el('button', className);
  node.type = 'button';
  node.title = title;
  node.setAttribute('aria-label', title);
  node.addEventListener('click', action);
  return node;
}

function post(type, uri) {
  vscode.postMessage({ type, uri });
}

function notify(text) {
  clearTimeout(noticeTimer);
  byId('notice').textContent = text;
  noticeTimer = setTimeout(() => { byId('notice').textContent = ''; }, 1600);
}

function showColors(id) {
  target.replaceChildren();
  const modules = el('optgroup');
  modules.label = t('ui.defaults');
  const hosts = el('optgroup');
  hosts.label = t('ui.hosts');
  for (const group of colors.values()) {
    const option = new Option(group.name, group.id);
    (group.id.startsWith('host:') ? hosts : modules).append(option);
  }
  modules.append(new Option(t('ui.folderIcon'), 'folders'));
  target.append(modules);
  if (hosts.childElementCount) target.append(hosts);
  const project = projects.find(p => p.iconId === id);
  if (project) target.prepend(new Option(project.name + ' · ' + hostName(project), id));
  target.value = id || 'pinned';
  byId('emoji').value = '';
  updatePicker();
  picker.showModal();
  target.focus();
}

function updatePicker() {
  const id = target.value;
  const group = colors.get(id);
  const project = projects.find(p => p.iconId === id);
  if (!group && !project && id !== 'folders') { picker.close(); return; }
  tint(byId('sample'), group ? id : project ? projectLocation(project) : 'local').replaceChildren(groupIcon(id, project));
  byId('color-section').hidden = !group;
  for (const swatch of byId('swatches').children) {
    swatch.setAttribute('aria-pressed', String(swatch.dataset.tone === group?.tone));
  }
  byId('reset-color').disabled = group?.tone === group?.defaultTone;
  byId('reset-icon').disabled = !choices[id];
  byId('hint').textContent = t('ui.imageHint');
  for (const glyph of byId('symbols').children) {
    glyph.setAttribute('aria-pressed', String(choices[id]?.type === 'symbol' && choices[id].value === glyph.dataset.icon));
  }
  for (const preset of byId('emoji-presets').children) {
    preset.setAttribute('aria-pressed', String(choices[id]?.type === 'emoji' && choices[id].value === preset.textContent));
  }
}

function setIcon(icon, id = target.value) {
  vscode.postMessage({ type: 'setIcon', id, icon });
}

function applyEmoji() {
  const value = byId('emoji').value.trim();
  if (!/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(value) ||
      [...new Intl.Segmenter(locale, { granularity: 'grapheme' }).segment(value)].length !== 1) {
    byId('hint').textContent = t('ui.invalidEmoji');
    return;
  }
  setIcon({ type: 'emoji', value });
  byId('emoji').value = '';
}

async function thumbnail(data) {
  try {
    const img = new Image();
    img.src = data.url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const size = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (img.naturalWidth - size) / 2, (img.naturalHeight - size) / 2, size, size, 0, 0, 96, 96);
    setIcon({ type: 'image', value: canvas.toDataURL('image/png') }, data.id);
  } catch {
    byId('hint').textContent = t('ui.invalidImage');
  }
}

function setColor(tone) {
  vscode.postMessage({ type: 'setColor', id: target.value, tone });
}

function matches(project) {
  if (filter.value === 'pinned' && !project.pinned) return false;
  if (filter.value === 'workspace' && !project.isWorkspace) return false;
  if (filter.value === 'local' && project.kind !== 'local') return false;
  if (filter.value === 'remote' && project.kind === 'local') return false;
  const query = search.value.trim().toLocaleLowerCase(locale);
  return !query || [project.name, hostName(project), project.path].some(value => value.toLocaleLowerCase(locale).includes(query));
}

const compareNames = (a, b) => compare(a.name, b.name);
const compareRecent = (a, b) => Number(b.open) - Number(a.open) || b.lastOpenedAt - a.lastOpenedAt || compareNames(a, b);

function card(project) {
  const location = projectLocation(project);
  const node = el('article', 'card');
  const open = button(t(project.isWorkspace ? 'ui.openWorkspacePath' : 'ui.openFolderPath', { path: project.path }),
    () => post('open', project.uri), 'launch');
  const title = el('span', 'card-title');
  title.append(projectIcon(project));
  title.append(el('span', 'name', project.name));
  const meta = el('span', 'meta');
  const host = tint(el('span', 'host'), location);
  host.append(el('span', 'dot'), el('span', 'name', hostName(project)));
  meta.append(host);
  if (project.open) {
    const status = tint(el('span', 'live', t('group.open')), 'open');
    status.prepend(el('span', 'dot'));
    meta.append(status);
  } else {
    meta.append(el('span', 'time', relativeTime(project.lastOpenedAt)));
  }
  open.append(title, el('span', 'path', project.path), meta);
  node.append(open);

  const actions = el('div', 'actions');
  const favorite = tint(button(project.pinned ? t('command.unpin') : t('command.pin'),
    () => post('togglePin', project.uri), 'favorite'), 'pinned');
  favorite.setAttribute('aria-pressed', String(project.pinned));
  favorite.append(icon('pinned', project.pinned));
  const copy = button(t('command.copyPath'), () => post('copy', project.uri));
  copy.append(icon('copy'));
  actions.append(copy, projectActions(node, project), favorite);
  node.append(actions);
  return node;
}

function groupProjects(visible) {
  return LaunchpadLayout.groups(visible, {
    filter: filter.value, showAll: filter.value === 'all' && !search.value.trim(),
    includeWorkspaces, locations: colors.keys(), compareRecent
  });
}

const emptyText = {
  pinned: t('ui.emptyPinned'),
  workspaces: t('ui.emptyWorkspaces'),
  open: t('ui.emptyOpen'),
  recent: t('ui.emptyRecent')
};

function addGroup(id, items) {
  const { name } = colors.get(id);
  const section = tint(el('section', 'section'), id);
  const header = el('header', 'section-head');
  const color = button(t('ui.customizeGroup', { name }), () => showColors(id), 'disc');
  color.append(groupIcon(id));
  const label = el('h2', '', name);
  label.title = name;
  header.append(color, label, el('span', 'count', formatCount(items.length)));
  section.append(header);
  const grid = el('div', 'grid');
  if (!items.length) grid.append(el('div', 'placeholder', emptyText[id]));
  for (const project of items) grid.append(card(project));
  section.append(grid);
  content.append(section);

  const shortcut = ['pinned', 'open', 'recent', 'workspaces'].includes(id);
  const nav = tint(button(t('ui.jump', { name }), () => {
    section.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'start' });
    activate(nav);
  }, shortcut ? 'shortcut' : 'location'), id);
  nav.addEventListener('contextmenu', event => {
    event.preventDefault();
    showColors(id);
  });
  nav.append(disc(id), el('span', 'nav-label', name), el('span', 'nav-count', formatCount(items.length)));
  byId(shortcut ? 'modules' : 'locations').append(nav);
  navigation.push({ nav, section, id });
}

function activate(nav) {
  for (const item of navigation) {
    if (item.nav === nav) item.nav.setAttribute('aria-current', 'location');
    else item.nav.removeAttribute('aria-current');
  }
}

function updateNavigation() {
  if (!navigation.length) return;
  const top = document.querySelector('.toolbar').getBoundingClientRect().bottom + 24;
  let current = navigation[0];
  for (const item of navigation) {
    if (item.section.getBoundingClientRect().top > top) break;
    current = item;
  }
  const root = document.documentElement;
  if (window.scrollY > 0 && root.scrollHeight - root.clientHeight - window.scrollY < 2) {
    current = navigation[navigation.length - 1];
  }
  if (current.nav.hasAttribute('aria-current')) return;
  activate(current.nav);
  if (compact.matches) return;
  const list = document.querySelector('.directory');
  const bounds = list.getBoundingClientRect();
  const active = current.nav.getBoundingClientRect();
  if (active.bottom > bounds.bottom) list.scrollTop += active.bottom - bounds.bottom + 6;
  if (active.top < bounds.top) list.scrollTop -= bounds.top - active.top + 6;
}

function miniItem(project) {
  const row = el('div', 'mini-item');
  const open = button(hostName(project) + ' · ' + project.path, () => post('open', project.uri), 'mini-open');
  const title = el('span', 'mini-label');
  title.append(el('span', 'name', project.name), el('span', 'mini-path', hostName(project) + ' · ' + project.path));
  open.append(projectIcon(project), title);
  if (project.open) open.append(tint(el('span', 'dot'), 'open'));
  if (project.pinned) {
    const heart = tint(el('span', 'mini-heart'), 'pinned');
    heart.append(icon('pinned', true));
    open.append(heart);
  }
  row.append(open, projectActions(row, project));
  return row;
}

function miniList(items, empty) {
  const list = el('div', 'mini-list');
  if (!items.length) list.append(el('span', 'mini-empty', empty));
  for (const project of items) list.append(miniItem(project));
  return list;
}

function renderSidebar(visible, groups) {
  const modules = byId('modules');
  const locations = byId('locations');
  if (search.value.trim()) {
    content.append(miniList(visible.sort(sort.value === 'name' ? compareNames : compareRecent), t('ui.noMatches')));
    byId('locations-title').hidden = true;
    return;
  }
  for (const [id, items] of groups) {
    if (id !== 'recent') items.sort(sort.value === 'name' ? compareNames : compareRecent);
    const { name } = colors.get(id);
    const shortcut = id !== 'local' && !id.startsWith('host:');
    const isOpen = shortcut ? selection === id : expanded.has(id);
    const nav = tint(button(t('ui.groupHint', { name, count: formatCount(items.length) }), () => {
      if (shortcut) selection = isOpen ? '' : id;
      else if (isOpen) expanded.delete(id);
      else expanded.add(id);
      vscode.setState({ selection, expanded: [...expanded] });
      render();
      const buttons = document.querySelectorAll('nav button[data-group]');
      const current = [...buttons].find(node => node.dataset.group === id);
      current?.focus({ preventScroll: true });
      current?.scrollIntoView({ block: 'nearest' });
    }, shortcut ? 'shortcut' : 'location'), id);
    nav.setAttribute('aria-expanded', String(isOpen));
    nav.append(disc(id), el('span', 'nav-label', name), el('span', 'nav-count', formatCount(items.length)));
    nav.addEventListener('contextmenu', e => { e.preventDefault(); showColors(id); });
    if (shortcut) {
      modules.append(nav);
      if (isOpen) {
        const heading = tint(el('div', 'mini-heading'), id);
        const edit = button(t('ui.customize'), () => showColors(id));
        edit.append(icon('palette'));
        heading.append(el('strong', '', name), edit);
        content.append(heading, miniList(items, emptyText[id]));
      }
    } else {
      nav.append(icon('chevron'));
      locations.append(nav);
      if (isOpen) locations.append(miniList(items));
    }
  }
  byId('locations-title').hidden = !locations.childElementCount;
  if (!projects.length) content.append(el('div', 'mini-empty', t('ui.emptySidebar')));
}

const savedView = vscode.getState?.() || {};
let selection = savedView.selection || '';
const expanded = new Set(savedView.expanded || []);

function resizeCards() {
  if (sidebar) return;
  const columns = LaunchpadLayout.columns(content.clientWidth, innerHeight);
  content.style.setProperty('--columns', columns);
}

function render() {
  byId('item-menu').hidden = true;
  const visible = projects.filter(matches);
  const hosts = [...colors.keys()].filter(id => id.startsWith('host:')).length;
  byId('summary').textContent = summary(projects.length, hosts);
  navigation = [];
  content.replaceChildren();
  byId('modules').replaceChildren();
  byId('locations').replaceChildren();
  if (picker.open) updatePicker();
  if (sidebar) return renderSidebar(visible, groupProjects(visible));
  if (!visible.length) {
    content.append(el('div', 'placeholder', projects.length ? t('ui.noMatches') : t('ui.emptyHistory')));
  }
  for (const [id, items] of groupProjects(visible)) {
    if (id !== 'recent') items.sort(sort.value === 'name' ? compareNames : compareRecent);
    addGroup(id, items);
  }
  byId('locations-title').hidden = !byId('locations').childElementCount;
  resizeCards();
  updateNavigation();
}

for (const node of document.querySelectorAll('[data-icon]')) node.prepend(icon(node.dataset.icon));
for (const swatch of byId('swatches').children) {
  swatch.append(icon('check'));
  swatch.addEventListener('click', () => setColor(swatch.dataset.tone));
}
target.addEventListener('change', () => { byId('emoji').value = ''; updatePicker(); });
byId('reset-icon').addEventListener('click', () => setIcon(null));
byId('upload').addEventListener('click', () => vscode.postMessage({ type: 'selectImage', id: target.value }));
byId('apply-emoji').addEventListener('click', applyEmoji);
byId('emoji').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); applyEmoji(); }
});
for (const glyph of byId('symbols').children) {
  glyph.addEventListener('click', () => setIcon({ type: 'symbol', value: glyph.dataset.icon }));
}
for (const value of ['🚀', '💻', '🧪', '🛠️', '🎨', '🌱', '⭐']) {
  const preset = button(t('ui.useEmoji', { emoji: value }), () => setIcon({ type: 'emoji', value }));
  preset.textContent = value;
  byId('emoji-presets').append(preset);
}
document.addEventListener('pointerdown', event => {
  if (!byId('item-menu').contains(event.target)) byId('item-menu').hidden = true;
});
document.addEventListener('focusin', event => {
  if (!byId('item-menu').contains(event.target)) byId('item-menu').hidden = true;
});
if (!sidebar) new ResizeObserver(resizeCards).observe(content);
window.addEventListener('resize', resizeCards);
byId('reset-color').addEventListener('click', () => setColor(null));
byId('colors').addEventListener('click', () => showColors(sidebar ? selection : navigation.find(item => item.nav.hasAttribute('aria-current'))?.id));
byId('refresh').addEventListener('click', () => post('refresh'));
byId('open-workspace').addEventListener('click', () => post('openWorkspace'));
search.addEventListener('input', render);
filter.addEventListener('change', render);
sort.addEventListener('change', render);

let scrollFrame;
window.addEventListener('scroll', () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => { scrollFrame = null; updateNavigation(); });
}, { passive: true });
document.addEventListener('keydown', event => {
  if (picker.open || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === '/' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
    event.preventDefault();
    search.focus();
  }
  if (event.key === 'Escape' && document.activeElement === search && search.value) {
    search.value = '';
    render();
  }
});
window.addEventListener('message', event => {
  const data = event.data;
  if (data.type === 'image') return thumbnail(data);
  if (data.type === 'copied') return notify(t('ui.copied'));
  if (data.type !== 'projects' && data.type !== 'appearance') return;
  colors = new Map(data.colors.map(group => [group.id, group]));
  choices = data.icons || {};
  if (data.type === 'projects') {
    projects = data.projects;
    includeWorkspaces = data.includeWorkspaces !== false;
    if (data.sort !== sortSetting) {
      sortSetting = data.sort;
      sort.value = data.sort || 'recent';
    }
  }
  render();
});
post('ready');
