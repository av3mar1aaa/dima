import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../soundtrack.js', import.meta.url), 'utf8');
const settle = () => new Promise((resolve) => setImmediate(resolve));
function setup({ blocked = false, off = false } = {}) {
  const audio = {
    paused: true, ended: false, currentTime: 0, listeners: {}, plays: 0,
    async play() {
      this.plays++;
      if (blocked && this.plays === 1) throw Object.assign(new Error('Blocked'), { name: 'NotAllowedError' });
      this.paused = false;
    },
    pause() { this.paused = true; },
    addEventListener(name, handler) { this.listeners[name] = handler; },
  };
  const button = {
    listeners: {}, attrs: {}, classList: { toggle() {} },
    setAttribute(key, value) { this.attrs[key] = value; },
    addEventListener(name, handler) { this.listeners[name] = handler; },
  };
  const label = {};
  const documentListeners = {};
  const storage = new Map(off ? [['birthday-sound', 'off']] : []);
  vm.runInNewContext(source, {
    document: {
      getElementById: (id) => ({ soundtrack: audio, 'sound-toggle': button, 'sound-label': label })[id],
      addEventListener: (name, handler) => { documentListeners[name] = handler; },
    },
    window: { addEventListener() {} },
    sessionStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  return { audio, button, label, storage, documentListeners };
}

test('Starts on load when permitted and the button pauses and resumes', async () => {
  const app = setup();
  await settle();
  assert.equal(app.audio.paused, false);
  assert.equal(app.label.textContent, 'Выключить звук');
  app.button.listeners.click();
  assert.equal(app.audio.paused, true);
  assert.equal(app.storage.get('birthday-sound'), 'off');
  app.button.listeners.click();
  await settle();
  assert.equal(app.audio.paused, false);
});

test('Blocked autoplay retries on the first gesture without an unhandled rejection', async () => {
  const app = setup({ blocked: true });
  await settle();
  assert.equal(app.label.textContent, 'Включить звук');
  app.documentListeners.pointerdown({ target: { closest: () => null } });
  await settle();
  assert.equal(app.audio.paused, false);
  assert.equal(app.audio.plays, 2);
});

test('A saved off preference prevents autoplay and incidental gestures from restarting music', async () => {
  const app = setup({ off: true });
  app.documentListeners.pointerdown({ target: { closest: () => null } });
  await settle();
  assert.equal(app.audio.plays, 0);
  app.button.listeners.click();
  await settle();
  assert.equal(app.audio.paused, false);
});
