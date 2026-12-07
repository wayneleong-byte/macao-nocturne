import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as T from 'three';
import { sceneDefinitions } from '../src/scene-definitions.js';

const { createSceneController } = await import('../src/scene-controller.js').catch(() => ({}));

test('scene switching builds lazily, reuses models and shows exactly one scene', () => {
  assert.equal(typeof createSceneController, 'function', 'scene controller is implemented');
  const builds = [];
  const factory = name => () => {
    builds.push(name);
    return { root: { visible: false }, update: time => ({ name, time }) };
  };
  const controller = createSceneController({ city: factory('city'), harbour: factory('harbour'), airport: factory('airport') });
  assert.deepEqual(builds, []);
  const city = controller.select('city');
  assert.equal(city.root.visible, true);
  const harbour = controller.select('harbour');
  assert.equal(city.root.visible, false);
  assert.equal(harbour.root.visible, true);
  assert.deepEqual(controller.update(17), { name: 'harbour', time: 17 });
  assert.equal(controller.select('city'), city);
  assert.equal(harbour.root.visible, false);
  assert.deepEqual(builds, ['city', 'harbour']);
  assert.equal(controller.name, 'city');
});

test('an invalid scene does not hide or replace the active scene', () => {
  assert.equal(typeof createSceneController, 'function');
  const controller = createSceneController({ city: () => ({ root: { visible: false }, update: t => t }) });
  const city = controller.select('city');
  assert.throws(() => controller.select('unknown'), /Unknown scene/);
  assert.equal(controller.current, city);
  assert.equal(city.root.visible, true);
});

test('hidden scenes do not continue updating', () => {
  assert.equal(typeof createSceneController, 'function');
  const visits = [];
  const factory = name => () => ({ root: { visible: false }, update: t => visits.push([name, t]) });
  const controller = createSceneController({ city: factory('city'), airport: factory('airport') });
  controller.select('city'); controller.update(5);
  controller.select('airport'); controller.update(23);
  assert.deepEqual(visits, [['city', 5], ['airport', 23]]);
});

function controlsHarness() {
  const elements = new Map(), keys = {}, mediaEvents = {}, views = [];
  const element = id => {
    if (!elements.has(id)) {
      const attributes = new Map(), classes = new Set(), events = {};
      elements.set(id, {
        attributes, events, hidden: false, textContent: '',
        setAttribute(name, value) { attributes.set(name, String(value)); },
        toggleAttribute(name, force) { if (force) attributes.set(name, ''); else attributes.delete(name); },
        addEventListener(type, handler) { events[type] = handler; },
        classList: { toggle(name, force = !classes.has(name)) { if (force) classes.add(name); else classes.delete(name); return force; }, contains: name => classes.has(name) },
      });
    }
    return elements.get(id);
  };
  element('play-icon').attributes.set('hidden', '');
  const state = { paused: false, orbit: true, speed: 1, time: 42, transition: { started: 10 } };
  const context = {
    $: element, state, reducedMotion: false, controls: { autoRotate: true },
    motionPreference: { addEventListener(type, handler) { mediaEvents[type] = handler; } },
    window: { addEventListener(type, handler) { keys[type] = handler; } },
    document: {}, performance: { now: () => 5000 },
    setView: name => views.push(name), setTimeout, clearTimeout,
  };
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  runInNewContext(source.slice(source.indexOf('function syncPlayback()'), source.indexOf('let compactViewport')), context);
  context.syncPlayback();
  return { element, state, context, views, mediaEvents,
    key(key, tagName = 'BUTTON', extra = {}) { keys.keydown({ key, code: key === ' ' ? 'Space' : key, target: { tagName }, preventDefault() {}, ...extra }); },
  };
}

test('pausing swaps the SVG icons through their rendered hidden attributes', () => {
  const h = controlsHarness();
  h.element('play-toggle').events.click();
  assert.equal(h.state.paused, true);
  assert.equal(h.element('play-icon').attributes.has('hidden'), false);
  assert.equal(h.element('pause-icon').attributes.has('hidden'), true);
  h.element('play-toggle').events.click();
  assert.equal(h.element('pause-icon').attributes.has('hidden'), false);
  assert.equal(h.element('play-icon').attributes.has('hidden'), true);
});

test('Escape closes information while its button retains focus', () => {
  const h = controlsHarness();
  h.element('info-panel').hidden = true;
  h.element('info-toggle').events.click();
  assert.equal(h.element('info-panel').hidden, false);
  h.key('Escape');
  assert.equal(h.element('info-panel').hidden, true);
  assert.equal(h.element('info-toggle').attributes.get('aria-expanded'), 'false');
});

test('focused buttons retain R and H shortcuts without hijacking native Space activation', () => {
  const h = controlsHarness();
  h.key('r'); h.key('h');
  assert.deepEqual(h.views, ['overview']);
  assert.equal(h.element('app').classList.contains('ui-hidden'), true);
  h.key(' ');
  assert.equal(h.state.paused, false);
  h.key('r', 'INPUT'); h.key('h', 'TEXTAREA'); h.key('h', 'DIV', { target: { tagName: 'DIV', isContentEditable: true } });
  assert.deepEqual(h.views, ['overview']);
  assert.equal(h.element('app').classList.contains('ui-hidden'), true);
});

test('enabling reduced motion live stops playback, orbit and camera transitions', () => {
  const h = controlsHarness();
  h.mediaEvents.change?.({ matches: true });
  assert.equal(h.state.paused, true);
  assert.equal(h.state.orbit, false);
  assert.equal(h.state.transition, null);
  assert.equal(h.context.controls.autoRotate, false);
  assert.equal(h.context.reducedMotion, true);
  assert.equal(h.state.time, 42);
  h.mediaEvents.change({ matches: false });
  assert.equal(h.state.paused, true, 'changing preferences back must not restart playback');
});

test('resizing an overview reframes even without crossing the mobile breakpoint', () => {
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const views = [];
  const context = {
    innerWidth: 1440, innerHeight: 900, state: { view: 'overview' },
    camera: new T.PerspectiveCamera(), renderer: { setSize() {} }, composer: { setSize() {} },
    setView: (view, immediate) => views.push([view, immediate]),
  };
  runInNewContext(source.slice(source.indexOf('let compactViewport'), source.indexOf("addEventListener('resize'")), context);
  context.innerWidth = 907; context.innerHeight = 1043; context.resize();
  assert.deepEqual(views, [['overview', true]]);
  context.state.view = 'platform'; context.innerWidth = 1200; context.resize();
  assert.equal(views.length, 1, 'detail views retain the user camera on desktop resize');
  context.innerWidth = 0; context.resize();
  assert.equal(views.length, 1);
});

test('overview cameras keep every island edge and the tallest landmark inside portrait and landscape frames', () => {
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const code = source.slice(source.indexOf('function viewPosition('), source.indexOf('function setView('));
  for (const [width, height] of [[907, 1043], [390, 844], [1440, 900]]) {
    for (const [name, halfWidth, halfDepth, bottom, top] of [
      ['city', 17, 11, -11.8, 6.3], ['harbour', 23, 16, -4, 1.2], ['airport', 25, 17, -4, .6],
    ]) {
      const { eye, target } = runInNewContext(`${code}\nviewPosition('overview')`, { T, sceneDefinitions, scenes: { name }, innerWidth: width, innerHeight: height });
      const camera = new T.PerspectiveCamera(36, width / height, .2, 350);
      camera.position.copy(eye); camera.lookAt(target); camera.updateMatrixWorld(true);
      if (width >= 700) camera.setViewOffset(width, height, -width * .045, 0, width, height);
      const points = [];
      for (const x of [-halfWidth, halfWidth]) for (const y of [bottom, top]) for (const z of [-halfDepth, halfDepth]) points.push([x, y, z]);
      if (name === 'city') points.push([8.05, 25, -7]);
      for (const point of points) {
        const screen = new T.Vector3(...point).project(camera);
        assert.ok(Math.abs(screen.x) <= .94 && Math.abs(screen.y) <= .94, `${name} at ${width}×${height}: ${point} projects outside frame at ${screen.x}, ${screen.y}`);
      }
    }
  }
});
