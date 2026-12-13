import * as THREE from 'three';

export function addLighting(scene) {
  const ambientLight = new THREE.AmbientLight(
    0xffffff,
    1.5
  );

  scene.add(ambientLight);

  const mainLight = new THREE.DirectionalLight(
    0xffffff,
    2.5
  );

  mainLight.position.set(4, 6, 5);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(2048, 2048);

  scene.add(mainLight);

  const blueLight = new THREE.PointLight(
    0x0088ff,
    30,
    12
  );

  blueLight.position.set(-3, 2, 2);
  scene.add(blueLight);

  const backLight = new THREE.PointLight(
    0x00ddff,
    20,
    10
  );

  backLight.position.set(2, 3, -3);
  scene.add(backLight);
}