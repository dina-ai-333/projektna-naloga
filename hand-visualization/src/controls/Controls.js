import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createControls(camera, renderer, grid, axes) {
  const controls = new OrbitControls(
    camera,
    renderer.domElement
  );

  controls.enableDamping = true;
  controls.dampingFactor = 0.05;

  controls.enableZoom = true;
  controls.enablePan = true;

  controls.minDistance = 2;
  controls.maxDistance = 12;

  controls.target.set(0, 1, 0);
  controls.update();

  // Mreža
  document.getElementById('grid-button')
    .addEventListener('click', () => {
      grid.visible = !grid.visible;
    });

  // Koordinatni sistem
  document.getElementById('axes-button')
    .addEventListener('click', () => {
      axes.visible = !axes.visible;
    });

  // Ponastavitev kamere
  function setCameraView(x, y, z) {
    camera.position.set(x, y, z);
    controls.target.set(0, 1, 0);
    controls.update();
  }

  document.getElementById('reset-button')
    .addEventListener('click', () => {
      setCameraView(0, 1.5, 5);
    });

  document.getElementById('front-button')
    .addEventListener('click', () => {
      setCameraView(0, 1.5, 5);
    });

  document.getElementById('side-button')
    .addEventListener('click', () => {
      setCameraView(5, 1.5, 0);
    });

  document.getElementById('top-button')
    .addEventListener('click', () => {
      setCameraView(0, 7, 0.01);
    });

  document.getElementById('bottom-button')
    .addEventListener('click', () => {
      setCameraView(0, -4, 0.01);
    });

  return controls;
}