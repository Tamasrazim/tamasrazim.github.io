import { createMustardFieldScene } from './scene/createMustardFieldScene.js';

const params = new URLSearchParams(location.search);
const container = document.getElementById('mustard-field');

const experience = createMustardFieldScene(container, {
  quality: params.get('quality') || 'high',
  plantCount: params.get('plants') ? Number(params.get('plants')) : undefined,
  windStrength: params.get('wind') ? Number(params.get('wind')) : 1,
  cameraMode: params.get('cam') === 'orbit' ? 'orbit' : 'cinematic',
  autoStart: !params.has('manual'),
  preserveDrawingBuffer: params.has('manual'),
  pixelRatio: params.get('pr') ? Number(params.get('pr')) : undefined,
});

// "O" toggles optional orbit inspection of the foreground plants; the default stays cinematic.
let orbiting = false;
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'o') { orbiting = !orbiting; experience.setCameraMode(orbiting ? 'orbit' : 'cinematic'); }
});

// Test hook, only exposed when explicitly requested (?debug).
if (params.has('debug')) window.__mustard = experience;
