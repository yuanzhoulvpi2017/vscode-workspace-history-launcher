'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setIcon, getIcons, validateIcon, imageType } = require('../src/icons');

test('accepts a single emoji, including ZWJ, skin tones and flags', () => {
  for (const value of ['👩🏽‍💻', '❤️', '🚀', '🇨🇳', '2️⃣']) {
    const emoji = { type: 'emoji', value };
    assert.deepEqual(validateIcon(emoji), emoji);
  }
  for (const value of ['', 'a', 'hello 🚀', '🚀🚀', '<img>']) {
    assert.equal(validateIcon({ type: 'emoji', value }), undefined);
  }
});

test('icon choices persist independently for groups, hosts, the default folder and individual projects', async () => {
  const data = new Map();
  const state = { get: (key, fallback) => data.get(key) ?? fallback, update: async (key, value) => data.set(key, value) };
  const symbol = { type: 'symbol', value: 'star' };
  const emoji = { type: 'emoji', value: '🌿' };
  const ids = ['pinned', 'recent', 'host:dev', 'folders', 'project:file:///src/app'];
  for (const id of ids) await setIcon(state, id, symbol);
  await setIcon(state, 'project:file:///src/app', emoji);
  await setIcon(state, 'recent', null);
  assert.equal(getIcons(state).recent, undefined);
  assert.deepEqual(getIcons(state).folders, symbol);
  assert.deepEqual(getIcons(state)['host:dev'], symbol);
  assert.deepEqual(getIcons(state)['project:file:///src/app'], emoji);
  await assert.rejects(setIcon(state, 'folders', { type: 'symbol', value: '__proto__' }));
  assert.deepEqual(getIcons(state).folders, symbol);
});

test('image imports allow raster formats only and reject non-thumbnail payloads', () => {
  assert.equal(imageType(Buffer.from('ffd8ffe1', 'hex')), 'jpeg');
  assert.equal(imageType(Buffer.from('RIFF1234WEBP')), 'webp');
  assert.equal(imageType(Buffer.from('89504e470d0a1a0a', 'hex')), 'png');
  assert.equal(imageType(Buffer.from('<svg/>')), undefined);
  for (const value of ['data:image/svg+xml;base64,AAAA', 'https://example.com/icon.png',
    'data:image/png;base64,AAAA', 'data:image/png;base64,' + 'A'.repeat(65536)]) {
    assert.equal(validateIcon({ type: 'image', value }), undefined);
  }
});
