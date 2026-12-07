import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCity } from './city.js';
import { buildTransit } from './transit.js';
import { buildPeople } from './people.js';
import { buildHarbour } from './harbour.js';
import { buildAirport } from './airport.js';
import { createSceneController } from './scene-controller.js';
import { sceneDefinitions } from './scene-definitions.js';
import { glow } from './geometry.js';
import { LOOP, mod, smooth, shouldAutoOrbit } from './timeline.js';
import './style.css';

const $ = id => document.getElementById(id);
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionPreference.matches;
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch {
  $('loading-text').textContent = '無法啟用 3D。請開啟瀏覽器硬體加速後重新整理。';
  throw new Error('WebGL is required to render this procedural scene');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor('#111b22');
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.localClippingEnabled = true;
$('scene').appendChild(renderer.domElement);
renderer.domElement.setAttribute('aria-hidden', 'true');
const scene = new T.Scene(); scene.background = new T.Color('#111b22'); scene.fog = new T.FogExp2('#111b22', .0035);
const camera = new T.PerspectiveCamera(36, Math.max(innerWidth, 1) / Math.max(innerHeight, 1), .2, 600);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .065; controls.enablePan = false;
controls.minDistance = 14; controls.maxDistance = 400; controls.minPolarAngle = .22; controls.maxPolarAngle = Math.PI * .51;
controls.rotateSpeed = .55; controls.zoomSpeed = .72; controls.autoRotateSpeed = .17;
controls.touches.ONE = T.TOUCH.ROTATE; controls.touches.TWO = T.TOUCH.DOLLY_ROTATE;
const environment = new RoomEnvironment(); const pmrem = new T.PMREMGenerator(renderer); const envTarget = pmrem.fromScene(environment, .045);
scene.environment = envTarget.texture; scene.environmentIntensity = .38; environment.dispose(); pmrem.dispose();
scene.add(new T.HemisphereLight('#a6c6db', '#3e3429', 1.2));
const moon = new T.DirectionalLight('#a6cadf', 2.1); moon.position.set(-18, 30, 8); scene.add(moon);
moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -28, right: 28, top: 30, bottom: -25, near: 1, far: 90 });
moon.shadow.normalBias = .04; moon.shadow.bias = -.00008; moon.shadow.radius = 3;
const rim = new T.DirectionalLight('#e0ae79', 2.7); rim.position.set(-8, 14, -15); scene.add(rim);
const fill = new T.DirectionalLight('#9bafb2', .5); fill.position.set(25, 4, 25); scene.add(fill);
function light(parent, color, intensity, x, y, z, distance, decay = 1.2) {
  const l = new T.PointLight(color, intensity, distance, decay); l.position.set(x, y, z); parent.add(l); return l;
}
const world = new T.Group(); scene.add(world);
const phaseLabels = { approaching: '輕軌進站中', arrived: '即將開門 / 關門候發', boarding: '乘客上落車', departing: '輕軌離站中', tunnel: '輕軌行駛中' };
function rootFor(name) { const root = new T.Group(); root.name = name; world.add(root); return root; }
const scenes = createSceneController({
  city() {
    const root = rootFor('city');
    light(root, '#ffc487', 30, -10, 8.7, 1, 15); light(root, '#ffd392', 32, 10, 8.7, 1, 16);
    light(root, '#a6ddeb', 22, -8, .9, 7.6, 16); light(root, '#abdde6', 23, 9, .9, 7.8, 16);
    light(root, '#bce6e0', 15, 1, 4.8, 3, 17); light(root, '#83c3d9', 21, 6.8, -6.3, 8.7, 13);
    const city = buildCity(root), transit = buildTransit(root), people = buildPeople(root, city);
    return { root, city, transit, people, update(time) {
      const status = transit.update(time); people.update(time, status.train);
      return { primary: phaseLabels[status.train.phase], secondary: status.lowerClock > 6 && status.lowerClock < 19 ? '輕軌通過概念隧道' : '隧道運行中', progress: status.train.progress, traffic: status.traffic, activity: status.traffic.pedestrians ? '行人通行' : status.traffic.vehicles === 'red' ? '等候通行' : '車輛通行' };
    } };
  },
  harbour() { const root = rootFor('harbour'); return { root, ...buildHarbour(root) }; },
  airport() { const root = rootFor('airport'); return { root, ...buildAirport(root) }; },
});
const ground = new T.Mesh(new T.PlaneGeometry(240, 240), new T.ShadowMaterial({ color: '#05090c', opacity: .28 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -12.6; ground.receiveShadow = true; scene.add(ground);
glow(scene, '#2e4d5a', 0, -12.58, 0, 75, 55, .22);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), .32, .48, 1.1); composer.addPass(bloom); composer.addPass(new OutputPass());

const state = { time: 7.6, paused: reducedMotion, speed: 1, orbit: !reducedMotion, lastInteraction: performance.now(), interacting: false, view: 'overview', transition: null };
function viewPosition(name) {
  const v = sceneDefinitions[scenes.name].views[name], target = new T.Vector3(...v.target), eye = new T.Vector3(...v.eye);
  const aspect = Math.max(innerWidth, 1) / Math.max(innerHeight, 1);
  const distanceScale = name === 'overview' ? Math.max(1.25, 1.5 / aspect) : innerWidth < 700 ? 1.7 : 1;
  eye.sub(target).multiplyScalar(distanceScale).add(target);
  return { target, eye };
}
function setView(name, immediate = false) {
  state.view = name; state.lastInteraction = performance.now();
  const to = viewPosition(name);
  if (immediate || reducedMotion) { state.transition = null; camera.position.copy(to.eye); controls.target.copy(to.target); controls.update(); }
  else state.transition = { started: performance.now(), fromEye: camera.position.clone(), fromTarget: controls.target.clone(), ...to };
  document.querySelectorAll('[data-view]').forEach(button => { const active = button.dataset.view === name; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });
  $('view-caption').textContent = sceneDefinitions[scenes.name].views[name].caption;
}
function setScene(id) {
  if (scenes.name === id) return;
  scenes.select(id);
  const definition = sceneDefinitions[id];
  $('scene-title').textContent = definition.title; $('scene-subtitle').textContent = definition.subtitle;
  $('scene-eyebrow').textContent = definition.eyebrow; $('scene-intro').textContent = definition.intro;
  $('scene-note').textContent = definition.note; $('info-scene').textContent = definition.note;
  $('scene').setAttribute('aria-label', `${definition.description} 拖曳旋轉、滾輪或雙指縮放。`);
  document.title = `NOCTURNE — ${definition.title}`;
  document.documentElement.style.setProperty('--amber', definition.accent);
  $('primary-name').textContent = definition.services[0]; $('secondary-name').textContent = definition.services[1];
  $('primary-badge').textContent = definition.badges[0]; $('secondary-badge').textContent = definition.badges[1];
  $('activity-label').textContent = definition.activityLabel;
  $('view-list').replaceChildren(...Object.entries(definition.views).map(([name, view]) => {
    const button = document.createElement('button'); button.className = 'level-button'; button.dataset.view = name;
    const icon = document.createElement('span'); icon.className = `level-icon${name === 'overview' ? ' overview-icon' : ''}`; icon.textContent = view.icon;
    const label = document.createElement('span'); label.textContent = view.label;
    const english = document.createElement('small'); english.textContent = view.en; label.append(english);
    button.append(icon, label); return button;
  }));
  document.querySelectorAll('[data-scene]').forEach(button => {
    const active = button.dataset.scene === id; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active));
  });
  setView('overview', true);
  syncStatus(scenes.update(state.time));
}
function syncStatus(status) {
  $('train-status').textContent = status.primary; $('train-track').style.left = `${status.progress * 100}%`;
  $('deep-status').textContent = status.secondary;
  $('traffic-dots').hidden = !status.traffic;
  for (const color of ['red', 'amber', 'green']) $(`${color}-light`).classList.toggle('on', color === status.traffic?.vehicles);
  $('crosswalk-status').textContent = status.activity;
}
setScene('city');
controls.addEventListener('start', () => { state.interacting = true; state.transition = null; state.lastInteraction = performance.now(); });
controls.addEventListener('end', () => { state.interacting = false; state.lastInteraction = performance.now(); });
renderer.domElement.addEventListener('wheel', () => { state.lastInteraction = performance.now(); }, { passive: true });
$('view-list').addEventListener('click', event => { const button = event.target.closest('[data-view]'); if (button) setView(button.dataset.view); });
document.querySelectorAll('[data-scene]').forEach(button => button.addEventListener('click', () => setScene(button.dataset.scene)));
function syncPlayback() {
  $('pause-icon').toggleAttribute('hidden', state.paused); $('play-icon').toggleAttribute('hidden', !state.paused);
  $('play-toggle').setAttribute('aria-label', state.paused ? '播放動畫' : '暫停動畫'); $('play-toggle').setAttribute('aria-pressed', String(state.paused));
  $('playback-label').textContent = state.paused ? '時間已暫停' : '即時漫遊';
  $('orbit-toggle').classList.toggle('active', state.orbit); $('orbit-toggle').setAttribute('aria-pressed', String(state.orbit));
}
motionPreference.addEventListener('change', event => {
  reducedMotion = event.matches;
  if (!reducedMotion) return;
  state.paused = true; state.orbit = false; state.transition = null;
  controls.autoRotate = false; syncPlayback();
});
$('play-toggle').addEventListener('click', () => { state.paused = !state.paused; syncPlayback(); });
$('speed-toggle').addEventListener('click', () => { const speeds = [1, 1.5, 2, .5]; state.speed = speeds[(speeds.indexOf(state.speed) + 1) % speeds.length]; $('speed-toggle').textContent = `${state.speed}×`; $('speed-toggle').setAttribute('aria-label', `播放速度 ${state.speed} 倍`); });
$('orbit-toggle').addEventListener('click', () => { state.orbit = !state.orbit; state.lastInteraction = performance.now() - 4500; syncPlayback(); });
$('reset-view').addEventListener('click', () => setView('overview'));
$('scrubber').addEventListener('input', e => { state.time = Number(e.target.value); });
$('info-toggle').addEventListener('click', () => { const hidden = !$('info-panel').hidden; $('info-panel').hidden = hidden; $('info-toggle').setAttribute('aria-expanded', String(!hidden)); });
let toastTimeout;
function toast(message) { $('toast').textContent = message; $('toast').classList.add('visible'); clearTimeout(toastTimeout); toastTimeout = setTimeout(() => $('toast').classList.remove('visible'), 2500); }
$('fullscreen').addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { toast('目前瀏覽器不支援全螢幕；可隱藏介面欣賞場景（H）。'); }
});
function toggleUI() { const hidden = $('app').classList.toggle('ui-hidden'); $('restore-ui').hidden = !hidden; }
$('restore-ui').addEventListener('click', toggleUI);
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('info-panel').hidden = true; $('info-toggle').setAttribute('aria-expanded', 'false'); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); state.paused = !state.paused; syncPlayback(); }
  if (e.key.toLowerCase() === 'r') setView('overview');
  if (e.key.toLowerCase() === 'h') toggleUI();
});
let compactViewport = innerWidth < 700, viewportAspect = innerWidth / Math.max(innerHeight, 1);
function resize() {
  if (innerWidth < 1 || innerHeight < 1) return;
  const aspect = innerWidth / innerHeight;
  if (compactViewport !== (innerWidth < 700) || (state.view === 'overview' && viewportAspect !== aspect)) setView(state.view, true);
  compactViewport = innerWidth < 700; viewportAspect = aspect;
  camera.aspect = aspect;
  if (innerWidth >= 700) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * .045, 0, innerWidth, innerHeight); else camera.clearViewOffset();
  camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize(); syncPlayback();
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); state.paused = true; toast('3D 顯示暫時中斷，請重新整理頁面。'); syncPlayback(); });
let last = performance.now(), lastUI = 0, frames = 0, fpsStart = last, fps = 0;
function animate(now) {
  const dt = Math.min((now - last) / 1000, .06); last = now;
  if (!state.paused && !document.hidden) state.time = mod(state.time + dt * state.speed, LOOP);
  if (state.transition) {
    const p = smooth((now - state.transition.started) / 1350);
    camera.position.lerpVectors(state.transition.fromEye, state.transition.eye, p); controls.target.lerpVectors(state.transition.fromTarget, state.transition.target, p);
    if (p >= 1) state.transition = null;
  }
  controls.autoRotate = !state.paused && !state.transition && shouldAutoOrbit(now, state.lastInteraction, state.orbit, state.interacting);
  controls.update(dt);
  const status = scenes.update(state.time);
  if (now - lastUI > 100) {
    const seconds = Math.floor(state.time);
    $('elapsed').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    $('scrubber').value = state.time; $('scrubber').style.setProperty('--progress', `${state.time / LOOP * 100}%`);
    $('city-clock').textContent = `23:${48 + Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    syncStatus(status);
    lastUI = now;
  }
  composer.render(); frames++;
  if (now - fpsStart >= 1500) { fps = Math.round(frames * 1000 / (now - fpsStart)); frames = 0; fpsStart = now; }
}
if (import.meta.env.DEV) window.__NOCTURNE__ = { scene, renderer, camera, controls, scenes, state, get fps() { return fps; } };
renderer.compile(scene, camera);
renderer.setAnimationLoop(animate);
requestAnimationFrame(() => { $('loading').classList.add('ready'); setTimeout(() => $('loading').hidden = true, 900); });
