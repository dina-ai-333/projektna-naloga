import * as THREE from 'three';

// Dlan modela je obrnjena v smer -normala, zato -1
const SMER_KRIVLJENJA = -1;

// Glajenje gibanja (0 = brez premika, 1 = takoj)
const GLAJENJE = 0.4;

// Za vsak prst: kosti, ki se krivijo, in MediaPipe točke za izračun kota.
// Kot posamezne kosti je vsota kotov v navedenih trojicah točk.
const PRSTI = [
  {
    kosti: ['Bone.003', 'Bone.004'],
    koti: [[[1, 2, 3]], [[2, 3, 4]]]
  },
  {
    kosti: ['Bone.023', 'Bone.024'],
    koti: [[[0, 5, 6]], [[5, 6, 7], [6, 7, 8]]],
  },
  {
    kosti: ['Bone.018', 'Bone.019'],
    koti: [[[0, 9, 10]], [[9, 10, 11], [10, 11, 12]]]
  },
  {
    kosti: ['Bone.013', 'Bone.015'],
    koti: [[[0, 13, 14]], [[13, 14, 15], [14, 15, 16]]],
  },
  {
    kosti: ['Bone.007', 'Bone.008'],
    koti: [[[0, 17, 18]], [[17, 18, 19], [18, 19, 20]]],
  }
];
// GLTFLoader iz imen odstrani pike (Bone.023 -> Bone023)
function poisciKost(hand, ime) {
  return hand.getObjectByName(
    THREE.PropertyBinding.sanitizeNodeName(ime)
  );
}

// Kot v točki b med odsekoma a->b in b->c
function kot(tocke, [a, b, c]) {
  const pa = new THREE.Vector3(...tocke[a]);
  const pb = new THREE.Vector3(...tocke[b]);
  const pc = new THREE.Vector3(...tocke[c]);

  const v1 = pb.clone().sub(pa);
  const v2 = pc.clone().sub(pb);

  return v1.angleTo(v2);
}

export function createHandRig(hand, scene) {
  hand.updateMatrixWorld(true);

  // Normala dlani iz položaja zapestja in členkov kazalca ter mezinca
  const zapestje = poisciKost(hand, 'kazalec').getWorldPosition(new THREE.Vector3());
  const kazalec = poisciKost(hand, 'Bone.023').getWorldPosition(new THREE.Vector3());
  const mezinec = poisciKost(hand, 'Bone.007').getWorldPosition(new THREE.Vector3());

  const normalaModela = new THREE.Vector3()
    .crossVectors(
      kazalec.sub(zapestje),
      mezinec.sub(zapestje)
    )
    .normalize();

  const normalaDlani = normalaModela.clone().multiplyScalar(SMER_KRIVLJENJA);

  // Za vsako kost shranimo začetno rotacijo in os krivljenja
  const sklepi = [];

  PRSTI.forEach((prst) => {
    prst.kosti.forEach((ime, i) => {
      const kost = poisciKost(hand, ime);

      if (!kost) {
        console.warn('Kost ni najdena:', ime);
        return;
      }

      const svetovnaRotacija = kost.getWorldQuaternion(new THREE.Quaternion());

      // Smer kosti je njena lokalna os Y
      const smerKosti = new THREE.Vector3(0, 1, 0)
        .applyQuaternion(svetovnaRotacija);

      // Os krivljenja je pravokotna na kost in na normalo dlani
      const os = new THREE.Vector3()
        .crossVectors(smerKosti, normalaDlani)
        .normalize()
        .applyQuaternion(svetovnaRotacija.clone().invert());

      sklepi.push({
        kost,
        os,
        zacetnaRotacija: kost.quaternion.clone(),
        trojice: prst.koti[i],
        trenutniKot: 0,
        ciljniKot: 0
      });
    });
  });

  const rotacija = new THREE.Quaternion();

  return {
    // Prejme 21 točk MediaPipe [x, y, z]; brez roke se dlan odpre
    setLandmarks(tocke) {
      for (const sklep of sklepi) {
        if (!tocke) {
          sklep.ciljniKot = 0;
          continue;
        }

        let vsota = 0;

        for (const trojica of sklep.trojice) {
          vsota += kot(tocke, trojica);
        }

        sklep.ciljniKot = THREE.MathUtils.clamp(vsota, 0, 1.8);
      }
    },

    // Kliči v animacijski zanki
    update() {
      for (const sklep of sklepi) {
        sklep.trenutniKot +=
          (sklep.ciljniKot - sklep.trenutniKot) * GLAJENJE;

        rotacija.setFromAxisAngle(sklep.os, sklep.trenutniKot);

        sklep.kost.quaternion.copy(sklep.zacetnaRotacija);

        sklep.kost.quaternion.multiply(rotacija);
      }
    }
  };
}
