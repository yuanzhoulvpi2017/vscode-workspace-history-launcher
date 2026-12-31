'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const layout = require('../media/layout');
const options = {
  includeWorkspaces: true, showAll: true, filter: 'all', locations: ['local', 'host:dev'],
  compareRecent: (a, b) => b.lastOpenedAt - a.lastOpenedAt
};

test('favoriting every workspace and folder keeps all type and location entries', () => {
  const rows = [
    { kind: 'local', isWorkspace: true, pinned: true, open: true },
    { kind: 'ssh', host: 'dev', isWorkspace: true, pinned: true, lastOpenedAt: 3 },
    { kind: 'local', pinned: true, lastOpenedAt: 5 },
    { kind: 'ssh', host: 'dev', pinned: true }
  ];
  const groups = layout.groups(rows, options);
  assert.deepEqual(groups.get('pinned'), rows);
  assert.deepEqual(groups.get('workspaces'), [rows[0], rows[1]]);
  assert.deepEqual(groups.get('local'), [rows[0], rows[2]]);
  assert.deepEqual(groups.get('host:dev'), [rows[1], rows[3]]);
  assert.deepEqual(groups.get('open'), [rows[0]]);
  assert.deepEqual(groups.get('recent'), [rows[2], rows[1]]);
  rows[0].pinned = false;
  assert.equal(layout.groups(rows, options).get('workspaces').length, 2);
});

test('filtered lists keep unique results and respect disabled workspace groups', () => {
  assert.deepEqual([...layout.groups([], { ...options, includeWorkspaces: false }).keys()], ['pinned','open','recent']);
  const rows = [{ kind: 'local', pinned: true }];
  assert.deepEqual([...layout.groups(rows, { ...options, filter: 'pinned' }).keys()], ['pinned']);
  assert.deepEqual([...layout.groups([], { ...options, showAll: false }).keys()], []);
});

test('card columns follow the content width and viewport height without squeezing labels', () => {
  assert.equal(layout.columns(320, 600), 1);
  assert.equal(layout.columns(520, 850), 2);
  assert.equal(layout.columns(800, 900), 3);
  assert.ok(layout.columns(920, 540) > layout.columns(920, 1250));
  for (let w = 216; w < 2500; w++) {
    const count = layout.columns(w, 640);
    assert.ok((w - (count - 1) * 12) / count >= 214);
  }
});
