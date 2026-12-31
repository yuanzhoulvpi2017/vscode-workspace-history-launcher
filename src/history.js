'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { pathToFileURL } = require('url');

const WORKSPACE_SUFFIX = /\.code-workspace$/i;

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function decodeSshHost(value) {
  if (typeof value !== 'string') return value;
  const host = safeDecode(value);
  if (!/^[0-9a-f]+$/i.test(host) || host.length % 2 !== 0) return host;

  try {
    const decoded = Buffer.from(host, 'hex').toString('utf8');
    const details = JSON.parse(decoded);
    if (details && typeof details.hostName === 'string' && details.hostName) return details.hostName;
    if (details && typeof details.hostname === 'string' && details.hostname) return details.hostname;
    if (details && typeof details.host === 'string' && details.host) return details.host;
  } catch {
    // Cursor sometimes stores SSH connection details as hex-encoded JSON.
  }
  return host;
}

// Keep the original URI for VS Code, but match equivalent encodings across
// windows, profile history, bookmarks and workspaceStorage (e.g. "+" vs "%2B").
function projectKey(uri) {
  return WORKSPACE_SUFFIX.test(uriParts(uri)?.path) ? safeDecode(uri) : uri;
}

function normalizeUri(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  return raw.trim();
}

function uriParts(raw) {
  const uri = normalizeUri(raw);
  if (!uri) return undefined;

  // Do not use WHATWG URL here. VS Code remote authorities may contain `@`
  // (for example attached-container+...@ssh-remote+host), which URL treats as
  // user info and therefore removes from `host`.
  const match = uri.match(/^([A-Za-z][A-Za-z0-9+.-]*):\/\/([^/]*)(\/[^?#]*)?(?:[?#].*)?$/);
  if (!match) return undefined;
  return {
    uri,
    scheme: match[1],
    authority: safeDecode(match[2]),
    path: safeDecode(match[3] || '/')
  };
}

function projectFromUri(raw, source = 'history') {
  const parts = uriParts(raw);
  if (!parts) return undefined;

  const cleanPath = parts.path.length > 1 ? parts.path.replace(/\/$/, '') : parts.path;
  const basename = path.posix.basename(cleanPath) || cleanPath || parts.authority;
  const isWorkspace = WORKSPACE_SUFFIX.test(basename);
  const project = {
    uri: parts.uri,
    name: isWorkspace ? basename.replace(WORKSPACE_SUFFIX, '') || basename : basename,
    path: cleanPath,
    isWorkspace,
    source
  };

  if (parts.scheme === 'file') {
    return { ...project, kind: 'local', host: '本地' };
  }

  if (parts.scheme === 'vscode-remote') {
    const sshMatch = parts.authority.match(/(?:^|@)ssh-remote\+(.+)$/);
    return {
      ...project,
      kind: sshMatch && parts.authority.startsWith('ssh-remote+') ? 'ssh' : 'otherRemote',
      host: sshMatch ? decodeSshHost(sshMatch[1]) : parts.authority || '其他远程',
      authority: parts.authority
    };
  }

  return undefined;
}

// VS Code stores saved workspaces as URI strings, identifiers, or URI components.
// An untitled workspace's internal workspace.json is not a launchable folder.
function workspaceUri(identifier) {
  const raw = identifier?.configURIPath ?? identifier?.configPath ?? identifier;
  let uri;
  if (typeof raw === 'string') {
    uri = path.isAbsolute(raw) ? pathToFileURL(raw).href : raw;
  } else if (typeof raw?.path === 'string' && raw.path.startsWith('/') && raw.scheme) {
    const encodedPath = raw.path.split('/').map(encodeURIComponent).join('/');
    uri = `${raw.scheme}://${encodeURIComponent(raw.authority || '')}${encodedPath}`;
  }
  return WORKSPACE_SUFFIX.test(uriParts(uri)?.path) ? uri : undefined;
}

function collectWindowUris(storage) {
  const result = [];
  const windowsState = storage && storage.windowsState;
  if (!windowsState || typeof windowsState !== 'object') return result;

  const windows = [windowsState.lastActiveWindow, ...asArray(windowsState.openedWindows)];
  for (const windowState of windows) {
    if (!windowState || typeof windowState !== 'object') continue;
    const raw = workspaceUri(windowState.workspaceIdentifier ?? windowState.workspace) || windowState.folder;
    if (typeof raw === 'string') result.push(raw);
  }
  return result;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function collectKnownUris(storage) {
  const result = [];
  const workspaces = storage && storage.profileAssociations && storage.profileAssociations.workspaces;
  if (workspaces && typeof workspaces === 'object') result.push(...Object.keys(workspaces));

  const backups = storage && storage.backupWorkspaces;
  if (backups && typeof backups === 'object') {
    for (const entry of asArray(backups.folders)) {
      if (entry && typeof entry.folderUri === 'string') result.push(entry.folderUri);
    }
    for (const entry of asArray(backups.workspaces)) {
      const raw = workspaceUri(entry?.workspaceIdentifier ?? entry?.workspace ?? entry);
      if (raw) result.push(raw);
    }
  }
  return result;
}

function parseStorage(storage, activity = new Map(), currentWorkspace) {
  const projects = new Map();
  function add(uri, open) {
    const key = projectKey(uri);
    if (projects.has(key)) return;
    const project = projectFromUri(uri, open ? 'openWindow' : 'history');
    if (project) projects.set(key, { ...project, open, lastOpenedAt: 0 });
  }

  for (const uri of collectWindowUris(storage)) add(uri, true);
  if (currentWorkspace) add(workspaceUri(currentWorkspace), true);
  for (const uri of collectKnownUris(storage)) add(uri, false);
  // Recover saved workspaces missing from storage.json, but don't bring back
  // unrelated folders from stale workspaceStorage entries.
  for (const [uri, timestamp] of activity) {
    const key = projectKey(uri);
    if (!projects.has(key) && workspaceUri(uri)) add(uri, false);
    const project = projects.get(key);
    if (project) project.lastOpenedAt = Math.max(project.lastOpenedAt, timestamp);
  }
  return [...projects.values()];
}

function readStorageFile(storageFile, currentWorkspace) {
  const text = fs.readFileSync(storageFile, 'utf8');
  return parseStorage(JSON.parse(text), readWorkspaceActivity(storageFile), currentWorkspace);
}

function readWorkspaceActivity(storageFile) {
  const activity = new Map();
  const userDirectory = path.dirname(path.dirname(storageFile));
  const agentSessions = pathToFileURL(path.join(userDirectory, 'agent-sessions.code-workspace')).href;
  const workspaceStorage = path.join(userDirectory, 'workspaceStorage');
  let entries;
  try {
    entries = fs.readdirSync(workspaceStorage, { withFileTypes: true });
  } catch {
    return activity;
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const directory = path.join(workspaceStorage, entry.name);
    const workspaceFile = path.join(directory, 'workspace.json');
    try {
      const workspace = JSON.parse(fs.readFileSync(workspaceFile, 'utf8'));
      const uri = workspace.folder || workspaceUri(workspace.workspaceIdentifier ?? workspace.workspace);
      if (typeof uri !== 'string' || uri === agentSessions) continue;

      const candidates = [workspaceFile, path.join(directory, 'state.vscdb')];
      let timestamp = 0;
      for (const candidate of candidates) {
        try {
          timestamp = Math.max(timestamp, fs.statSync(candidate).mtimeMs);
        } catch {
          // Some old workspace entries do not contain a state database.
        }
      }
      activity.set(uri, Math.max(activity.get(uri) || 0, timestamp));
    } catch {
      // Ignore incomplete or stale workspace storage entries.
    }
  }
  return activity;
}

function candidateStorageFiles(contextStoragePath, configuredPath = '') {
  const candidates = [];
  if (configuredPath) candidates.push(configuredPath.replace(/^~/, os.homedir()));
  if (contextStoragePath) candidates.push(path.join(path.dirname(contextStoragePath), 'storage.json'));

  if (process.platform === 'darwin') {
    const base = path.join(os.homedir(), 'Library', 'Application Support');
    candidates.push(
      path.join(base, 'Code', 'User', 'globalStorage', 'storage.json'),
      path.join(base, 'Code - Insiders', 'User', 'globalStorage', 'storage.json'),
      path.join(base, 'VSCodium', 'User', 'globalStorage', 'storage.json')
    );
  } else if (process.platform === 'win32') {
    const appData = process.env.APPDATA;
    if (appData) {
      candidates.push(
        path.join(appData, 'Code', 'User', 'globalStorage', 'storage.json'),
        path.join(appData, 'Code - Insiders', 'User', 'globalStorage', 'storage.json'),
        path.join(appData, 'VSCodium', 'User', 'globalStorage', 'storage.json')
      );
    }
  } else {
    const config = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
    candidates.push(
      path.join(config, 'Code', 'User', 'globalStorage', 'storage.json'),
      path.join(config, 'Code - Insiders', 'User', 'globalStorage', 'storage.json'),
      path.join(config, 'VSCodium', 'User', 'globalStorage', 'storage.json')
    );
  }

  return [...new Set(candidates.map(candidate => path.resolve(candidate)))];
}

function findStorageFile(contextStoragePath, configuredPath = '') {
  return candidateStorageFiles(contextStoragePath, configuredPath).find(candidate => {
    try {
      return fs.statSync(candidate).isFile();
    } catch {
      return false;
    }
  });
}

module.exports = {
  candidateStorageFiles,
  collectKnownUris,
  collectWindowUris,
  decodeSshHost,
  findStorageFile,
  parseStorage,
  projectFromUri,
  projectKey,
  readWorkspaceActivity,
  readStorageFile,
  safeDecode,
  uriParts
};
