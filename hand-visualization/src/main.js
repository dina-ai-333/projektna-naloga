import './style.css';

import {
  createScene,
  createRenderer
} from './scene/Scene.js';

import { addLighting } from './scene/Lighting.js';
import { createCamera } from './controls/Camera.js';
import { createControls } from './controls/Controls.js';
import { loadHandModel } from './models/HandModel.js';
import { createHandRig } from './models/HandRig.js';
import { connectGestureServer } from './gesture/GestureClient.js';

// Ustvarjanje scene
const { scene, grid, axes } = createScene();

// Ustvarjanje kamere
const camera = createCamera();

// Ustvarjanje rendererja
const renderer = createRenderer();

// Osvetlitev
addLighting(scene);

// Kontrole
const controls = createControls(
  camera,
  renderer,
  grid,
  axes
);

// Nalaganje modela
let handRig = null;

loadHandModel(scene, (hand) => {
  handRig = createHandRig(hand, scene);
});

// Način: 'poze' (roka gre v pozo prepoznane geste) ali 'sledenje' (po točkah kamere)
let nacin = 'poze';

const modeButton = document.getElementById('mode-button');

modeButton.addEventListener('click', () => {
  nacin = nacin === 'poze' ? 'sledenje' : 'poze';
  modeButton.textContent = nacin === 'poze' ? 'Način: Poze' : 'Način: Sledenje';
});

// Podatki iz kamere (Python strežnik)
connectGestureServer((data) => {
  if (!handRig) {
    return;
  }

  if (nacin === 'poze') {
    handRig.setGesture(data.gesture);
  } else {
    handRig.setLandmarks(data.landmarks);
  }
});

// Animacijska zanka
function animate() {
  requestAnimationFrame(animate);

  controls.update();

  if (handRig) {
    handRig.update();
  }

  renderer.render(scene, camera);
}

animate();

// Prilagajanje velikosti okna
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );
});