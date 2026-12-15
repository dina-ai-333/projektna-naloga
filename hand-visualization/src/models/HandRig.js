import * as THREE from 'three';

// Dlan modela je obrnjena v smer -normala, zato -1
const SMER_KRIVLJENJA = -1;

// Glajenje gibanja (0 = brez premika, 1 = takoj)
const GLAJENJE = 0.4;

// Glajenje obračanja roke
const GLAJENJE_ROKE = 0.1;

// Največji kot razpiranja prsta (radiani)
const MAX_RAZPIRANJE = 0.6;

// Kot na sklep, ki se ignorira (šum kamere in naravna ukrivljenost iztegnjene roke)
const MRTVA_CONA = 0.25;

// Poze za način brez točk: kot krivljenja [prvi členek, drugi členek]
const ODPRT = [0, 0];
const SKRCEN = [1.5, 1.7];
const PALEC_SKRCEN = [0.6, 0.8];

const POZE = {
  'No hand': [ODPRT, ODPRT, ODPRT, ODPRT, ODPRT],
  surfer: [ODPRT, SKRCEN, SKRCEN, SKRCEN, ODPRT],
  peace: [PALEC_SKRCEN, ODPRT, ODPRT, SKRCEN, SKRCEN],
  ok: [[0.5, 0.5], [0.9, 1.2], ODPRT, ODPRT, ODPRT],
  alien: [ODPRT, ODPRT, ODPRT, ODPRT, ODPRT],
  korean_heart: [[0.3, 0.3], [0.8, 0.9], SKRCEN, SKRCEN, SKRCEN]
};

// Razpiranje pri pozah (kazalec, prstanec, mezinec)
const RAZPIRANJE_POZ = {
  alien: { 1: 0.08, 3: 0.3, 4: 0.3 }
};

// Za vsak prst: kosti, ki se krivijo, in MediaPipe točke za izračun kota.
// Kot posamezne kosti je vsota kotov v navedenih trojicah točk.
// smer: točki prvega členka za razpiranje glede na sredinec
const PRSTI = [
  {
    kosti: ['Bone.003', 'Bone.004'],
    koti: [[[1, 2, 3]], [[2, 3, 4]]]
  },
  {
    kosti: ['Bone.023', 'Bone.024'],
    koti: [[[0, 5, 6]], [[5, 6, 7], [6, 7, 8]]],
    smer: [5, 6]
  },
  {
    kosti: ['Bone.018', 'Bone.019'],
    koti: [[[0, 9, 10]], [[9, 10, 11], [10, 11, 12]]]
  },
  {
    kosti: ['Bone.013', 'Bone.015'],
    koti: [[[0, 13, 14]], [[13, 14, 15], [14, 15, 16]]],
    smer: [13, 14]
  },
  {
    kosti: ['Bone.007', 'Bone.008'],
    koti: [[[0, 17, 18]], [[17, 18, 19], [18, 19, 20]]],
    smer: [17, 18]
  }
];

// Prvi členek sredinca je referenca za razpiranje
const SREDINEC = [9, 10];

// Položaj 21 MediaPipe točk na modelu: [kost, delež dolžine kosti]
const TOCKE = [
  ['kazalec', 0],
  ['palec', 0.35], ['Bone.003', 0], ['Bone.004', 0], ['Bone.004', 1],
  ['Bone.023', 0], ['Bone.024', 0], ['Bone.024', 0.5], ['Bone.024', 1],
  ['Bone.018', 0], ['Bone.019', 0], ['Bone.019', 0.5], ['Bone.019', 1],
  ['Bone.013', 0], ['Bone.015', 0], ['Bone.015', 0.5], ['Bone.015', 1],
  ['Bone.007', 0], ['Bone.008', 0], ['Bone.008', 0.5], ['Bone.008', 1]
];

// Povezave med točkami (enako kot MediaPipe HAND_CONNECTIONS)
const POVEZAVE = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]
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

// Predznačen kot od a do b okoli normale n (v ravnini dlani)
function kotVRavnini(a, b, n) {
  const pa = a.clone().projectOnPlane(n);
  const pb = b.clone().projectOnPlane(n);

  // Prst je preveč skrčen, da bi bil kot zanesljiv
  if (pa.length() < 0.3 * a.length() || pb.length() < 0.3 * b.length()) {
    return null;
  }

  const krizni = new THREE.Vector3().crossVectors(pa, pb);

  return Math.atan2(krizni.dot(n), pa.dot(pb));
}

// MediaPipe (x desno, y dol, z stran od kamere) -> Three.js
function tockaKamere(tocke, i) {
  const [x, y, z] = tocke[i];
  return new THREE.Vector3(x, -y, -z);
}

function vektor(tocke, [a, b]) {
  return new THREE.Vector3(...tocke[b]).sub(new THREE.Vector3(...tocke[a]));
}

// Dolžina zadnjih kosti prstov iz oblike modela (najbolj oddaljena točka konice)
function dolzineKonic(hand, imenaKosti) {
  const kosti = imenaKosti.map((ime) => poisciKost(hand, ime));
  const dolzine = new Map(kosti.map((kost) => [kost, 0]));

  hand.traverse((object) => {
    if (!object.isSkinnedMesh) {
      return;
    }

    const indeksi = object.geometry.attributes.skinIndex;
    const utezi = object.geometry.attributes.skinWeight;
    const tocka = new THREE.Vector3();

    for (let i = 0; i < indeksi.count; i++) {
      for (let c = 0; c < 4; c++) {
        if (utezi.getComponent(i, c) < 0.5) {
          continue;
        }

        const kost = object.skeleton.bones[indeksi.getComponent(i, c)];

        if (!dolzine.has(kost)) {
          continue;
        }

        object.getVertexPosition(i, tocka);
        object.localToWorld(tocka);
        kost.worldToLocal(tocka);

        dolzine.set(kost, Math.max(dolzine.get(kost), tocka.y));
      }
    }
  });

  return dolzine;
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

  // Začetna postavitev modela in rotacija dlani modela
  const zacetnaRotacijaRoke = hand.quaternion.clone();
  const zacetniPolozajRoke = hand.position.clone();
  const sredisceVrtenja = zapestje.clone();

  // Normala dlani modela v vodoravni ravnini
  const normalaModelaXZ = normalaModela.clone().setY(0).normalize();
  const osY = new THREE.Vector3(0, 1, 0);

  const ciljnaRotacijaRoke = new THREE.Quaternion();
  const trenutnaRotacijaRoke = new THREE.Quaternion();
  const odmikRoke = new THREE.Vector3();

  // Smer prvega členka sredinca na modelu
  const smerSredinca = new THREE.Vector3(0, 1, 0).applyQuaternion(
    poisciKost(hand, 'Bone.018').getWorldQuaternion(new THREE.Quaternion())
  );

  // Za vsako kost shranimo začetno rotacijo in os krivljenja
  const sklepi = [];

  PRSTI.forEach((prst, indeksPrsta) => {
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

      // Razpiranje samo na prvem členku: vrtenje okoli normale dlani
      const razpiranje = i === 0 && prst.smer
        ? {
          tocki: prst.smer,
          os: normalaModela.clone().applyQuaternion(svetovnaRotacija.clone().invert()),
          zacetniKot: kotVRavnini(smerSredinca, smerKosti, normalaModela)
        }
        : null;

      sklepi.push({
        prst: indeksPrsta,
        clenek: i,
        kost,
        os,
        razpiranje,
        zacetnaRotacija: kost.quaternion.clone(),
        trojice: prst.koti[i],
        trenutniKot: 0,
        ciljniKot: 0,
        trenutnoRazpiranje: 0,
        ciljnoRazpiranje: 0
      });
    });
  });

  // Točke na modelu
  const konice = dolzineKonic(hand, ['Bone.004', 'Bone.024', 'Bone.019', 'Bone.015', 'Bone.008']);

  const tockeModela = TOCKE.map(([ime, delez]) => {
    const kost = poisciKost(hand, ime);

    // Dolžina kosti: odmik naslednje kosti ali konica iz oblike modela
    const dolzina = konice.has(kost)
      ? konice.get(kost)
      : kost.children.find((c) => c.isBone).position.length();

    return {
      kost,
      odmik: new THREE.Vector3(0, dolzina * delez, 0)
    };
  });

  // Točke in črte se izrišejo čez model, da se vidijo tudi za dlanjo
  const materialTocke = new THREE.MeshBasicMaterial({
    color: 0xff2a2a,
    depthTest: false
  });

  const geometrijaTocke = new THREE.SphereGeometry(0.015, 12, 12);

  const krogle = tockeModela.map(() => {
    const krogla = new THREE.Mesh(geometrijaTocke, materialTocke);
    krogla.renderOrder = 2;
    scene.add(krogla);
    return krogla;
  });

  const polozajiCrt = new Float32Array(POVEZAVE.length * 2 * 3);
  const geometrijaCrt = new THREE.BufferGeometry();
  geometrijaCrt.setAttribute('position', new THREE.BufferAttribute(polozajiCrt, 3));

  const crte = new THREE.LineSegments(
    geometrijaCrt,
    new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false })
  );

  crte.renderOrder = 1;
  crte.frustumCulled = false;
  scene.add(crte);

  const rotacija = new THREE.Quaternion();
  const rotacijaRazpiranja = new THREE.Quaternion();
  const polozaj = new THREE.Vector3();

  function posodobiTocke() {
    hand.updateMatrixWorld(true);

    tockeModela.forEach((tocka, i) => {
      krogle[i].position.copy(tocka.odmik);
      tocka.kost.localToWorld(krogle[i].position);
    });

    POVEZAVE.forEach(([a, b], i) => {
      polozaj.copy(krogle[a].position).toArray(polozajiCrt, i * 6);
      polozaj.copy(krogle[b].position).toArray(polozajiCrt, i * 6 + 3);
    });

    geometrijaCrt.attributes.position.needsUpdate = true;
  }

  return {
    // Prejme 21 točk MediaPipe [x, y, z]; brez roke se dlan odpre
    setLandmarks(tocke) {
      // Normala dlani in smer sredinca iz točk kamere
      let normala = null;
      let sredinec = null;

      if (tocke) {
        // Obračanje roke okoli navpične osi glede na smer dlani pred kamero
        const zapestjeKamera = tockaKamere(tocke, 0);

        const normalaKamera = new THREE.Vector3()
          .crossVectors(
            tockaKamere(tocke, 5).sub(zapestjeKamera),
            tockaKamere(tocke, 17).sub(zapestjeKamera)
          )
          .setY(0);

        if (normalaKamera.lengthSq() > 1e-8) {
          normalaKamera.normalize();

          const kotY = Math.atan2(
            new THREE.Vector3().crossVectors(normalaModelaXZ, normalaKamera).y,
            normalaModelaXZ.dot(normalaKamera)
          );

          ciljnaRotacijaRoke.setFromAxisAngle(osY, kotY);
        }

        normala = new THREE.Vector3()
          .crossVectors(vektor(tocke, [0, 5]), vektor(tocke, [0, 17]))
          .normalize();

        sredinec = vektor(tocke, SREDINEC);
      }

      if (!tocke) {
        ciljnaRotacijaRoke.identity();
      }

      for (const sklep of sklepi) {
        if (!tocke) {
          sklep.ciljniKot = 0;
          sklep.ciljnoRazpiranje = 0;
          continue;
        }

        if (sklep.razpiranje) {
          const kotKamera = kotVRavnini(
            sredinec,
            vektor(tocke, sklep.razpiranje.tocki),
            normala
          );

          if (kotKamera !== null && sklep.razpiranje.zacetniKot !== null) {
            sklep.ciljnoRazpiranje = THREE.MathUtils.clamp(
              kotKamera - sklep.razpiranje.zacetniKot,
              -MAX_RAZPIRANJE,
              MAX_RAZPIRANJE
            );
          }
        }

        let vsota = 0;

        for (const trojica of sklep.trojice) {
          vsota += Math.max(0, kot(tocke, trojica) - MRTVA_CONA);
        }

        sklep.ciljniKot = THREE.MathUtils.clamp(vsota, 0, 1.8);
      }
    },

    // Način brez točk: roka gre v pozo prepoznane geste
    setGesture(gesta) {
      const poza = POZE[gesta];

      // Neznana gesta: roka ostane v zadnji pozi
      if (!poza) {
        return;
      }

      ciljnaRotacijaRoke.identity();

      const razpiranje = RAZPIRANJE_POZ[gesta] || {};

      for (const sklep of sklepi) {
        sklep.ciljniKot = poza[sklep.prst][sklep.clenek];
        sklep.ciljnoRazpiranje = razpiranje[sklep.prst] || 0;
      }
    },

    // Kliči v animacijski zanki
    update() {
      // Vrtenje roke okoli zapestja
      trenutnaRotacijaRoke.slerp(ciljnaRotacijaRoke, GLAJENJE_ROKE);

      hand.quaternion
        .copy(trenutnaRotacijaRoke)
        .multiply(zacetnaRotacijaRoke);

      odmikRoke
        .copy(zacetniPolozajRoke)
        .sub(sredisceVrtenja)
        .applyQuaternion(trenutnaRotacijaRoke);

      hand.position.copy(sredisceVrtenja).add(odmikRoke);

      for (const sklep of sklepi) {
        sklep.trenutniKot +=
          (sklep.ciljniKot - sklep.trenutniKot) * GLAJENJE;

        rotacija.setFromAxisAngle(sklep.os, sklep.trenutniKot);

        sklep.kost.quaternion.copy(sklep.zacetnaRotacija);

        if (sklep.razpiranje) {
          sklep.trenutnoRazpiranje +=
            (sklep.ciljnoRazpiranje - sklep.trenutnoRazpiranje) * GLAJENJE;

          rotacijaRazpiranja.setFromAxisAngle(
            sklep.razpiranje.os,
            sklep.trenutnoRazpiranje
          );

          sklep.kost.quaternion.multiply(rotacijaRazpiranja);
        }

        sklep.kost.quaternion.multiply(rotacija);
      }

      posodobiTocke();
    }
  };
}
