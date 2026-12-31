'use strict';

const fs = require('fs');
const vscode = require('vscode');
const { createI18n } = require('./src/i18n');
const { dashboardHtml } = require('./src/dashboard');
const { GroupColors } = require('./src/colors');
const { imageType, setIcon, getIcons } = require('./src/icons');
const { findStorageFile, parseStorage, projectKey, readStorageFile } = require('./src/history');

const ID = 'workspaceHistoryLauncher';
const PINNED = ID + '.pinned';
const HIDDEN = ID + '.hidden';
const config = () => vscode.workspace.getConfiguration(ID);

function savedUris(state, key) {
  return new Map(state.get(key, []).map(uri => [projectKey(uri), uri]));
}

async function activate(context) {
  const state = context.globalState;
  const i18n = createI18n(vscode.env.language);
  const { t } = i18n;
  const colors = new GroupColors(state, i18n);
  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  const views = new Set();
  let projects = [];
  let dashboard;
  let storageFile;
  let watcher;

  function targets() {
    return new Set(['folders', ...colors.entries().map(group => group.id), ...projects.map(p => p.iconId)]);
  }

  function snapshot(appearanceOnly = false) {
    const icons = getIcons(state);
    const allowed = targets();
    const data = {
      type: appearanceOnly ? 'appearance' : 'projects',
      colors: colors.entries(),
      icons: Object.fromEntries(Object.entries(icons).filter(([id]) => allowed.has(id)))
    };
    if (!appearanceOnly) {
      const pinned = savedUris(state, PINNED);
      data.projects = projects.map(p => ({ ...p, pinned: pinned.has(projectKey(p.uri)) }));
      data.includeWorkspaces = config().get('includeWorkspaces', true);
      data.sort = config().get('sortBy', 'recent');
    }
    return data;
  }

  function update(appearanceOnly = false) {
    if (!views.size) return;
    const data = snapshot(appearanceOnly);
    for (const view of views) view.webview.postMessage(data);
  }

  function watchHistory(force) {
    const file = findStorageFile(context.globalStorageUri.fsPath, config().get('storageFile', ''));
    if (!force && file === storageFile) return;
    if (watcher) fs.unwatchFile(storageFile, watcher);
    storageFile = file;
    watcher = undefined;
    if (!storageFile) return;
    watcher = (current, previous) => {
      if (current.mtimeMs !== previous.mtimeMs || current.size !== previous.size) refresh();
    };
    fs.watchFile(storageFile, { interval: config().get('watchInterval', 3000) }, watcher);
  }

  function refresh(showErrors = false, forceWatch = false) {
    try {
      watchHistory(forceWatch);
      const settings = config();
      const current = vscode.workspace.workspaceFile?.toString();
      if (!storageFile && !current) throw new Error(t('error.storageMissing'));
      const history = storageFile ? readStorageFile(storageFile, current) : parseStorage({}, new Map(), current);
      const hidden = savedUris(state, HIDDEN);
      const include = {
        local: settings.get('includeLocal', true), ssh: settings.get('includeRemoteSsh', true),
        otherRemote: settings.get('includeOtherRemotes', false)
      };
      const workspaces = settings.get('includeWorkspaces', true);
      projects = history.filter(p => include[p.kind] && (workspaces || !p.isWorkspace) && !hidden.has(projectKey(p.uri)))
        .map(p => ({ ...p, iconId: 'project:' + projectKey(p.uri) }));
      colors.load(projects).catch(error => vscode.window.showWarningMessage(t('error.saveColors', { detail: error.message })));
      update();
    } catch (error) {
      if (showErrors) vscode.window.showErrorMessage(t('error.readHistory', { detail: error.message }));
      // Keep the last good snapshot if VS Code is rewriting storage.json.
      update();
    }
  }

  async function openProject(project) {
    if (!project?.uri) return;
    try {
      await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.parse(project.uri),
        { forceNewWindow: config().get('openInNewWindow', true) });
    } catch (error) {
      vscode.window.showErrorMessage(t('error.open', { detail: error.message }));
    }
  }

  async function openWorkspace() {
    const files = await vscode.window.showOpenDialog({
      title: t('dialog.workspace'), canSelectFiles: true, canSelectFolders: false, canSelectMany: false,
      filters: { [t('dialog.workspaceFilter')]: ['code-workspace'] }
    });
    if (files?.length) await openProject({ uri: files[0].toString() });
  }

  async function togglePin(project) {
    if (!project?.uri) return;
    const pinned = savedUris(state, PINNED);
    const key = projectKey(project.uri);
    if (pinned.has(key)) pinned.delete(key);
    else pinned.set(key, project.uri);
    await state.update(PINNED, [...pinned.values()]);
    update();
  }

  async function hide(project) {
    if (!project?.uri) return;
    const answer = await vscode.window.showWarningMessage(
      t('dialog.hideConfirm', { name: project.name }), { modal: true }, t('dialog.hide'));
    if (answer !== t('dialog.hide')) return;
    const hidden = savedUris(state, HIDDEN);
    hidden.set(projectKey(project.uri), project.uri);
    await state.update(HIDDEN, [...hidden.values()]);
    refresh();
  }

  async function search() {
    const items = projects.map(project => {
      const host = project.host || t(project.kind === 'local' ? 'group.local' : 'group.otherRemote');
      return {
        label: '$(' + (project.isWorkspace ? 'root-folder' : 'folder') + ') ' + project.name,
        description: project.isWorkspace ? t('dialog.workspaceHost', { host }) : host,
        detail: project.path, project
      };
    });
    const picked = await vscode.window.showQuickPick(items, {
      placeHolder: t('dialog.search'), matchOnDescription: true, matchOnDetail: true
    });
    if (picked) await openProject(picked.project);
  }

  async function selectImage(webview, id) {
    const files = await vscode.window.showOpenDialog({
      title: t('dialog.image'), canSelectFiles: true, canSelectFolders: false, canSelectMany: false,
      filters: { [t('dialog.imageFilter')]: ['png', 'jpg', 'jpeg', 'webp'] }
    });
    if (!files?.length) return;
    const limit = 4 * 1024 * 1024;
    if ((await vscode.workspace.fs.stat(files[0])).size > limit) throw new Error(t('error.imageSize'));
    const bytes = Buffer.from(await vscode.workspace.fs.readFile(files[0]));
    const type = imageType(bytes);
    if (!type || bytes.length > limit) throw new Error(t('error.imageFormat'));
    // Only the requesting view sees the original. It returns a 96px PNG thumbnail.
    await webview.postMessage({ type: 'image', id, url: 'data:image/' + type + ';base64,' + bytes.toString('base64') });
  }

  async function receive(webview, message) {
    const project = message.uri && projects.find(p => p.uri === message.uri);
    switch (message.type) {
      case 'ready': return webview.postMessage(snapshot());
      case 'refresh': return refresh(true);
      case 'openWorkspace': return openWorkspace();
      case 'dashboard': return showDashboard();
      case 'open': if (project) return openProject(project); break;
      case 'togglePin': if (project) return togglePin(project); break;
      case 'hide': if (project) return hide(project); break;
      case 'copy':
        if (project) {
          await vscode.env.clipboard.writeText(project.path);
          await webview.postMessage({ type: 'copied' });
        }
        break;
      case 'selectImage':
        if (targets().has(message.id)) return selectImage(webview, message.id);
        break;
      case 'setIcon':
        if (targets().has(message.id)) {
          await setIcon(state, message.id, message.icon, i18n);
          update(true);
        }
        break;
      case 'setColor':
        if (await colors.set(message.id, message.tone)) update(true);
        break;
    }
  }

  function attach(view, sidebar) {
    views.add(view);
    const webview = view.webview;
    webview.options = { enableScripts: true, localResourceRoots: [media] };
    const listener = webview.onDidReceiveMessage(message => {
      receive(webview, message).catch(error => vscode.window.showErrorMessage(t('error.operation', { detail: error.message })));
    });
    view.onDidDispose(() => {
      views.delete(view);
      listener.dispose();
      if (dashboard === view) dashboard = undefined;
    });
    webview.html = dashboardHtml(webview.cspSource,
      file => webview.asWebviewUri(vscode.Uri.joinPath(media, file)).toString(), sidebar, i18n);
  }

  function showDashboard() {
    if (dashboard) {
      dashboard.reveal(vscode.ViewColumn.One, false);
      dashboard.webview.postMessage(snapshot());
      return;
    }
    dashboard = vscode.window.createWebviewPanel(ID + '.dashboard', t('displayName'), vscode.ViewColumn.One,
      { retainContextWhenHidden: true });
    dashboard.iconPath = vscode.Uri.joinPath(media, 'workspaces.svg');
    attach(dashboard, false);
  }

  const command = (name, handler) => vscode.commands.registerCommand(ID + '.' + name, handler);
  const asProject = item => item?.project || item;
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(ID + '.projects', {
      resolveWebviewView(view) {
        attach(view, true);
        const reveal = () => {
          if (!view.visible) return;
          if (config().get('openDashboardOnSidebarReveal', true)) showDashboard();
        };
        const visible = view.onDidChangeVisibility(reveal);
        view.onDidDispose(() => visible.dispose());
        reveal();
      }
    }, { webviewOptions: { retainContextWhenHidden: true } }),
    command('showDashboard', showDashboard),
    command('refresh', () => refresh(true)),
    command('open', item => openProject(asProject(item))),
    command('openWorkspace', openWorkspace),
    command('search', search),
    command('pin', item => togglePin(asProject(item))),
    command('unpin', item => togglePin(asProject(item))),
    command('hide', item => hide(asProject(item))),
    command('copyPath', item => {
      const project = asProject(item);
      if (project?.path) return vscode.env.clipboard.writeText(project.path);
    }),
    command('resetHidden', async () => { await state.update(HIDDEN, []); refresh(); }),
    vscode.workspace.onDidChangeConfiguration(event => { if (event.affectsConfiguration(ID)) refresh(true, true); }),
    { dispose() { if (watcher) fs.unwatchFile(storageFile, watcher); dashboard?.dispose(); } }
  );
  refresh(true);
}

module.exports = { activate };
