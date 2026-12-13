import './style.css';

import {
  createScene,
  createRenderer
} from './scene/Scene.js';

import { addLighting } from './scene/Lighting.js';
import { createCamera } from './controls/Camera.js';
import { createControls } from './controls/Controls.js';
import { loadHandModel } from './models/HandModel.js';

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
loadHandModel(scene);

// Animacijska zanka
function animate() {
  requestAnimationFrame(animate);

  controls.update();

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