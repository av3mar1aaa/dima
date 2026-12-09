import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Lightweight DOM substitute for testing both page entry points without a browser dependency.
class Element {
  constructor() {
    this.children = [];
    this.dataset = {};
    this.scrollLeft = 0;
    this.clientWidth = 300;
    this.offsetWidth = 1000;
    this.attributes = {};
    this.listeners = {};
    this.style = { setProperty() {} };
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
    this.textContent = '';
  }
  get firstElementChild() { return this.children[0]; }
  append(...nodes) { this.children.push(...nodes); }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(type, handler) { this.listeners[type] = handler; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  cloneNode() {
    const copy = new Element();
    copy.children = this.children.map((child) => child.cloneNode());
    return copy;
  }
  querySelectorAll() { return this.children.flatMap((figure) => figure.children.slice(0, 1)); }
}
const source = await readFile(new URL('../script.js', import.meta.url), 'utf8');
function page(kind, photos, reduce = false) {
  const ids = ['lightbox', 'lightbox-image', 'lightbox-caption', 'lightbox-counter', 'close-lightbox', 'previous-photo', 'next-photo'];
  ids.push(...(kind === 'home' ? ['intro', 'letter-title', 'signature', 'greeting', 'film-track', 'film-window', 'toggle-motion', 'photo-count'] : ['all-photos', 'album-count']));
  const elements = Object.fromEntries(ids.map((id) => [id, new Element()]));
  vm.runInNewContext(source, {
    window: {
      requestAnimationFrame() {},
      birthdayContent: { name: 'Дима', intro: 'Привет', greeting: ['С днём рождения'], signature: 'Друг', photos },
      matchMedia: () => ({ matches: reduce, addEventListener() {} }),
    },
    document: { body: new Element(), getElementById: (id) => elements[id] || null, createElement: () => new Element() },
  });
  return elements;
}
const photos = Array.from({ length: 3 }, (_, index) => ({ src: `photos/${index}.jpg`, caption: `Фото ${index}` }));

test('Home builds a seamless pair of photo groups and opens the selected photo', () => {
  const elements = page('home', photos);
  const groups = elements['film-track'].children;
  assert.equal(groups.length, 2);
  assert.equal(groups[0].children.length, 3);
  assert.equal(groups[1].attributes['aria-hidden'], 'true');
  groups[0].children[2].children[0].listeners.click();
  assert.equal(elements['lightbox-image'].src, 'photos/2.jpg');
  elements['next-photo'].listeners.click();
  assert.equal(elements['lightbox-image'].src, 'photos/0.jpg');
  elements['previous-photo'].listeners.click();
  assert.equal(elements['lightbox-image'].src, 'photos/2.jpg');
  elements['close-lightbox'].listeners.click();
  assert.equal(elements.lightbox.open, false);
});

test('Album renders each photo exactly once and preserves captions', () => {
  const elements = page('album', photos);
  const cards = elements['all-photos'].children;
  assert.equal(cards.length, 3);
  assert.equal(cards[1].children[1].textContent, 'Фото 1');
});

test('Empty and single-photo galleries do not expose a motion control', () => {
  const empty = page('home', []);
  assert.equal(empty['toggle-motion'].hidden, true);
  assert.equal(empty['film-track'].children.length, 1);
  const single = page('home', photos.slice(0, 1));
  assert.equal(single['film-track'].children.length, 1);
  assert.equal(single['toggle-motion'].hidden, true);
});

test('Reduced motion hides automatic playback control', () => {
  assert.equal(page('home', photos, true)['toggle-motion'].hidden, true);
});

test('Wheel moves the film immediately without a click or focus, in either direction', () => {
  const elements = page('home', photos);
  const viewport = elements['film-window'];
  let prevented = 0;
  const wheel = (deltaY, extra = {}) => viewport.listeners.wheel({
    deltaY, deltaX: 0, deltaMode: 0, ctrlKey: false,
    preventDefault() { prevented++; }, ...extra,
  });
  wheel(120);
  assert.equal(viewport.scrollLeft, 120);
  wheel(-200);
  assert.equal(viewport.scrollLeft, 920);
  wheel(0, { deltaX: 40 });
  assert.equal(viewport.scrollLeft, 960);
  assert.equal(prevented, 3);
  wheel(100, { ctrlKey: true });
  assert.equal(viewport.scrollLeft, 960);
  assert.equal(prevented, 3);
});
