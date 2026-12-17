import assert from 'node:assert/strict';
import test, { afterEach, beforeEach } from 'node:test';

import { importTs } from './helpers.mjs';

const prefs = await importTs('src/prefs.ts');
const oldDefault = '"Cascadia Mono", Consolas, "DejaVu Sans Mono", "Liberation Mono", "Noto Sans Mono", '
  + '"Noto Sans Mono CJK JP", "Noto Sans CJK JP", "Microsoft YaHei", "MS Gothic", Meiryo, '
  + '"PingFang SC", "Hiragino Sans GB", "Noto Color Emoji", Menlo, Monaco, "Courier New", monospace';
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
let storage;
beforeEach(() => {
  storage = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  } });
});
afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

test('the default offers macOS monospace fonts before proportional CJK fallbacks', () => {
  const stack = prefs.DEFAULT_FONT_FAMILY;
  assert.ok(stack.indexOf('Menlo') < stack.indexOf('PingFang SC'));
  assert.ok(stack.indexOf('"Courier New"') < stack.indexOf('"Noto Sans CJK SC"'));
  assert.match(stack, /"Noto Sans Mono CJK SC"/);
  assert.equal(prefs.loadPrefs().fontFamily, stack);
});

test('a persisted version 1.1.0 factory default is upgraded without losing other preferences', () => {
  storage.set('web-terminal-prefs', JSON.stringify({ fontFamily: oldDefault, fontSize: 19, theme: 'Dracula', webgl: false }));
  const loaded = prefs.loadPrefs();
  assert.equal(loaded.fontFamily, prefs.DEFAULT_FONT_FAMILY);
  assert.equal(loaded.fontSize, 19);
  assert.equal(loaded.theme, 'Dracula');
  assert.equal(loaded.webgl, false);
  prefs.savePrefs(loaded);
  assert.equal(JSON.parse(storage.get('web-terminal-prefs')).fontFamily, prefs.DEFAULT_FONT_FAMILY);
});

test('customized font choices survive loading and saving unchanged', () => {
  const custom = '"JetBrains Mono", Menlo, monospace';
  storage.set('web-terminal-prefs', JSON.stringify({ fontFamily: custom }));
  const loaded = prefs.loadPrefs();
  assert.equal(loaded.fontFamily, custom);
  prefs.savePrefs(loaded);
  assert.equal(prefs.loadPrefs().fontFamily, custom);
});

test('the current default remains stable across preference round trips', () => {
  prefs.savePrefs(prefs.DEFAULT_PREFS);
  assert.deepEqual(prefs.loadPrefs(), prefs.DEFAULT_PREFS);
});

test('an empty font or corrupt preferences fall back to the new default', () => {
  storage.set('web-terminal-prefs', JSON.stringify({ fontFamily: '' }));
  assert.equal(prefs.loadPrefs().fontFamily, prefs.DEFAULT_FONT_FAMILY);
  storage.set('web-terminal-prefs', '{');
  assert.equal(prefs.loadPrefs().fontFamily, prefs.DEFAULT_FONT_FAMILY);
});
