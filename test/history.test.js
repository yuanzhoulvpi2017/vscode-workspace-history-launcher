'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { decodeSshHost, parseStorage, projectFromUri, readStorageFile, readWorkspaceActivity } = require('../src/history');

test('parses a local folder URI', () => {
  assert.deepEqual(projectFromUri('file:///Users/test/New%20project'), {
    uri: 'file:///Users/test/New%20project',
    name: 'New project',
    isWorkspace: false,
    path: '/Users/test/New project',
    kind: 'local',
    host: '本地',
    source: 'history'
  });
});

test('parses an encoded Remote-SSH URI', () => {
  assert.deepEqual(
    projectFromUri('vscode-remote://ssh-remote%2Bdemo.invalid/sample/%E9%A1%B9%E7%9B%AE'),
    {
      uri: 'vscode-remote://ssh-remote%2Bdemo.invalid/sample/%E9%A1%B9%E7%9B%AE',
      name: '项目',
      isWorkspace: false,
      path: '/sample/项目',
      kind: 'ssh',
      host: 'demo.invalid',
      authority: 'ssh-remote+demo.invalid',
      source: 'history'
    }
  );
});

test('decodes Cursor hex-encoded SSH connection details', () => {
  const encoded = Buffer.from(JSON.stringify({ hostName: 'demo.invalid' })).toString('hex');
  assert.equal(decodeSshHost(encoded), 'demo.invalid');
  assert.equal(
    projectFromUri(`vscode-remote://ssh-remote%2B${encoded}/sample/project`).host,
    'demo.invalid'
  );
});

test('keeps open windows first and removes duplicates', () => {
  const storage = {
    windowsState: {
      lastActiveWindow: { folder: 'vscode-remote://ssh-remote%2Bserver/root/active' },
      openedWindows: [{ folder: 'file:///Users/test/local' }]
    },
    profileAssociations: {
      workspaces: {
        'file:///Users/test/local': '__default__profile__',
        'vscode-remote://ssh-remote%2Bserver/root/other': '__default__profile__'
      }
    }
  };
  const projects = parseStorage(storage);
  assert.deepEqual(projects.map(project => project.name), ['active', 'local', 'other']);
  assert.equal(projects[0].source, 'openWindow');
  assert.equal(projects[1].source, 'openWindow');
  assert.equal(projects[0].open, true);
  assert.equal(projects[1].open, true);
  assert.equal(projects[2].open, false);
});

test('adds workspace activity timestamps', () => {
  const uri = 'file:///Users/test/recent';
  const projects = parseStorage(
    { profileAssociations: { workspaces: { [uri]: '__default__profile__' } } },
    new Map([[uri, 123456]])
  );
  assert.equal(projects[0].lastOpenedAt, 123456);
});

test('reads last activity from VS Code workspace storage', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-launcher-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const globalStorage = path.join(root, 'User', 'globalStorage');
  const workspaceDirectory = path.join(root, 'User', 'workspaceStorage', 'abc');
  fs.mkdirSync(globalStorage, { recursive: true });
  fs.mkdirSync(workspaceDirectory, { recursive: true });
  const uri = 'vscode-remote://ssh-remote%2Bdev/root/project';
  fs.writeFileSync(path.join(workspaceDirectory, 'workspace.json'), JSON.stringify({ folder: uri }));
  fs.writeFileSync(path.join(workspaceDirectory, 'state.vscdb'), 'state');

  const activity = readWorkspaceActivity(path.join(globalStorage, 'storage.json'));
  assert.ok(activity.get(uri) > 0);
});

test('classifies attached containers as other remotes while retaining SSH host', () => {
  const project = projectFromUri(
    'vscode-remote://attached-container%2Babc@ssh-remote%2Bserver/workspace'
  );
  assert.equal(project.kind, 'otherRemote');
  assert.equal(project.host, 'server');
});

test('recognizes saved workspaces without confusing similarly named folders', () => {
  const uri = 'file:///Users/test/%E9%A1%B9%E7%9B%AE%20%2520.code-workspace';
  const project = projectFromUri(uri);
  assert.equal(project.isWorkspace, true);
  assert.equal(project.name, '项目 %20');
  assert.equal(project.path, '/Users/test/项目 %20.code-workspace');
  assert.equal(project.uri, uri);
  assert.equal(project.kind, 'local');
  assert.equal(projectFromUri('file:///repo/vscode-workspace-history-launcher').isWorkspace, false);
  assert.equal(projectFromUri('file:///repo/demo.code-workspace.bak').isWorkspace, false);
});

test('combines VS Code window identifiers, profile associations and backup records', () => {
  const local = 'file:///src/dev.code-workspace';
  const remote = 'vscode-remote://ssh-remote%2Bbuild/src/dev.code-workspace';
  const variant = remote.replace('%2B', '+');
  const extra = 'file:///src/closed.code-workspace';
  const projects = parseStorage({
    windowsState: {
      lastActiveWindow: { workspaceIdentifier: { id: 'abc', configURIPath: remote } },
      openedWindows: [{ workspaceIdentifier: { id: 'def', configURIPath: local } }]
    },
    profileAssociations: { workspaces: { [variant]: 'default', [local]: 'default' } },
    backupWorkspaces: { workspaces: [{ configURIPath: remote }, { configURIPath: extra }] }
  }, new Map([[remote, 300], [variant, 500]]), local);
  assert.deepEqual(projects.map(p => p.uri), [remote, local, extra]);
  assert.deepEqual(projects.map(p => p.open), [true, true, false]);
  assert.ok(projects.every(p => p.isWorkspace));
  assert.equal(projects[0].host, 'build');
  assert.equal(projects[0].kind, 'ssh');
  assert.equal(projects[0].source, 'openWindow');
  assert.equal(projects[0].lastOpenedAt, 500);
});

test('accepts older workspace records, serialized URI components and the current workspace', () => {
  const current = 'file:///src/current.code-workspace';
  const projects = parseStorage({
    windowsState: {
      openedWindows: [{ workspace: { configPath: 'file:///src/app.code-workspace' } }]
    },
    backupWorkspaces: {
      workspaces: [
        { workspace: { configPath: { scheme: 'vscode-remote', authority: 'ssh-remote+dev', path: '/src/A #1.code-workspace' } } },
        { workspace: 'file:///src/tools.code-workspace' },
        { configPath: 'untitled:12345' }, { configURIPath: 'file:///Workspaces/123/workspace.json' }, null
      ]
    }
  }, new Map(), current);
  assert.deepEqual(projects.map(p => p.name), ['app', 'current', 'A #1', 'tools']);
  assert.equal(projects[1].open, true);
  assert.equal(projects[2].uri, 'vscode-remote://ssh-remote%2Bdev/src/A%20%231.code-workspace');
  assert.deepEqual(parseStorage({}, new Map(), 'untitled:12345'), []);
});

test('recovers saved workspaces that only exist in workspaceStorage', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-launcher-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const storageFile = path.join(root, 'globalStorage', 'storage.json');
  fs.mkdirSync(path.dirname(storageFile));
  fs.writeFileSync(storageFile, '{}');
  const uri = 'file:///src/other.code-workspace';
  const entries = [
    { workspace: uri },
    { workspace: { configPath: uri } },
    { folder: 'file:///stale-folder' },
    { workspace: pathToFileURL(path.join(root, 'agent-sessions.code-workspace')).href },
    { workspace: 'file:///Workspaces/123/workspace.json' }
  ];
  entries.forEach((entry, index) => {
    const directory = path.join(root, 'workspaceStorage', String(index));
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, 'workspace.json'), JSON.stringify(entry));
  });
  const projects = readStorageFile(storageFile);
  assert.deepEqual(projects.map(p => p.uri), [uri]);
  assert.equal(projects[0].open, false);
  assert.ok(projects[0].lastOpenedAt > 0);
});
