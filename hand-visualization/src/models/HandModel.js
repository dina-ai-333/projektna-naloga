import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Barve prstov (dlan ostane bela)
const BARVE_PRSTOV = [
  { barva: 0xff4d4d, kosti: ['palec', 'Bone.003', 'Bone.004'] },
  { barva: 0xffa31a, kosti: ['Bone.023', 'Bone.024'] },
  { barva: 0xffe14d, kosti: ['Bone.018', 'Bone.019'] },
  { barva: 0x4dff88, kosti: ['Bone.013', 'Bone.015'] },
  { barva: 0x4da6ff, kosti: ['Bone.007', 'Bone.008'] }
];

function obarvajPrste(hand) {
  hand.traverse((object) => {
    if (!object.isSkinnedMesh) {
      return;
    }

    // Barva za vsako kost (null = kost dlani ali roke)
    const barveKosti = object.skeleton.bones.map((kost) => {
      const prst = BARVE_PRSTOV.find((p) =>
        p.kosti.some((ime) =>
          THREE.PropertyBinding.sanitizeNodeName(ime) === kost.name
        )
      );

      return prst ? new THREE.Color(prst.barva) : null;
    });

    const geometry = object.geometry;
    const indeksi = geometry.attributes.skinIndex;
    const utezi = geometry.attributes.skinWeight;
    const barve = new Float32Array(indeksi.count * 3);

    for (let i = 0; i < indeksi.count; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let skupaj = 0;

      for (let c = 0; c < 4; c++) {
        const barva = barveKosti[indeksi.getComponent(i, c)];
        const utez = utezi.getComponent(i, c);

        if (barva) {
          r += barva.r * utez;
          g += barva.g * utez;
          b += barva.b * utez;
          skupaj += utez;
        }
      }

      // Mešanje z belo glede na vpliv kosti prsta
      barve[i * 3] = r + (1 - skupaj);
      barve[i * 3 + 1] = g + (1 - skupaj);
      barve[i * 3 + 2] = b + (1 - skupaj);
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(barve, 3));

    const materiali = Array.isArray(object.material)
      ? object.material
      : [object.material];

    for (const material of materiali) {
      material.vertexColors = true;
      material.needsUpdate = true;
    }
  });
}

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

      obarvajPrste(hand);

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