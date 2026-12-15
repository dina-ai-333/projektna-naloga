import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function loadHandModel(scene, onLoaded) {
  const loader = new GLTFLoader();

  loader.load(
    '/models/hand.glb',

    (gltf) => {
      const hand = gltf.scene;

      // Postavitev roke pokonci: roka kaže navzgor, dlan proti kameri
      const postavitev = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(-1, 0, 0)
      );

      hand.quaternion.setFromRotationMatrix(postavitev);
      hand.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(hand);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      const maxDimension = Math.max(
        size.x,
        size.y,
        size.z
      );

      if (maxDimension === 0) {
        console.error('Model roke nima veljavnih dimenzij.');
        return;
      }

      const scale = 2 / maxDimension;

      hand.scale.setScalar(scale);

      hand.position.set(
        -center.x * scale,
        -center.y * scale + 1,
        -center.z * scale
      );

      hand.traverse((object) => {
        if (object.isMesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });

      scene.add(hand);

      console.log('Model roke je uspešno naložen!');

      if (onLoaded) {
        onLoaded(hand);
      }

      const status = document.getElementById('model-status');

      if (status) {
        status.textContent = 'MODEL NALOŽEN';
      }
    },

    undefined,

    (error) => {
      console.error('Napaka pri nalaganju modela:', error);

      const status = document.getElementById('model-status');

      if (status) {
        status.textContent = 'NAPAKA MODELA';
      }
    }
  );
}