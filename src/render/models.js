import * as THREE from 'three';

export function mat(color, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}

export function box(w, h, d, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function cyl(rTop, rBottom, h, seg, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildRoom() {
  const g = new THREE.Group();

  const floorTex = canvasTexture(32, 32, (ctx, w, h) => {
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#2a1c14' : '#3a271b';
        ctx.fillRect(x * 8, y * 8, 8, 8);
      }
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  });
  floorTex.repeat.set(6, 6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshLambertMaterial({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const wallTex = canvasTexture(32, 64, (ctx, w, h) => {
    ctx.fillStyle = '#3b1f22';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = '#4a272b';
      ctx.fillRect(x, 0, 3, h);
      ctx.fillStyle = '#5a3a1e';
      for (let y = 4; y < h; y += 12) ctx.fillRect(x + 5, y, 2, 2);
    }
    ctx.fillStyle = '#21120f';
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(0, h - 15, w, 1);
  });
  wallTex.repeat.set(8, 1);
  const wallMat = new THREE.MeshLambertMaterial({ map: wallTex });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), wallMat);
  back.position.set(0, 2, -3.2);
  back.receiveShadow = true;
  g.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), wallMat);
  left.position.set(-3.2, 2, 0);
  left.rotation.y = Math.PI / 2;
  g.add(left);
  const right = left.clone();
  right.position.x = 3.2;
  right.rotation.y = -Math.PI / 2;
  g.add(right);
  const behind = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), wallMat);
  behind.position.set(0, 2, 3);
  behind.rotation.y = Math.PI;
  g.add(behind);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), mat(0x140c0a));
  ceil.position.y = 3.2;
  ceil.rotation.x = Math.PI / 2;
  g.add(ceil);

  const frameMat = mat(0x6b4a1e);
  const picture = new THREE.Group();
  picture.add(box(0.9, 0.65, 0.04, frameMat));
  const canvas = box(0.78, 0.53, 0.02, mat(0x23302a));
  canvas.position.z = 0.02;
  picture.add(canvas);
  const moon = cyl(0.08, 0.08, 0.01, 8, mat(0xd8cfa0, { emissive: 0x302810 }));
  moon.rotation.x = Math.PI / 2;
  moon.position.set(0.18, 0.12, 0.035);
  picture.add(moon);
  picture.position.set(-1.1, 1.85, -3.15);
  g.add(picture);

  const shelf = new THREE.Group();
  shelf.add(box(1.2, 0.06, 0.3, mat(0x3d2817)));
  for (let i = 0; i < 4; i++) {
    const b = cyl(0.04, 0.05, 0.28 + Math.random() * 0.1, 6, mat([0x2b5a2b, 0x5a2b2b, 0x6a5a2a, 0x2a3a5a][i]));
    b.position.set(-0.45 + i * 0.3, 0.17, 0);
    shelf.add(b);
  }
  shelf.position.set(1.3, 1.5, -3.05);
  g.add(shelf);

  const door = box(0.9, 2.0, 0.06, mat(0x2a1a10));
  door.position.set(2.3, 1.0, -3.17);
  g.add(door);
  const knob = box(0.05, 0.05, 0.05, mat(0xb08a30, { emissive: 0x201500 }));
  knob.position.set(1.98, 1.0, -3.12);
  g.add(knob);

  return g;
}

export function buildTable() {
  const g = new THREE.Group();
  const felt = canvasTexture(16, 16, (ctx, w, h) => {
    ctx.fillStyle = '#1f4a2c';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? '#1a4026' : '#245232';
      ctx.fillRect(Math.floor(Math.random() * w), Math.floor(Math.random() * h), 1, 1);
    }
  });
  felt.repeat.set(4, 3);
  const top = box(1.9, 0.06, 1.5, new THREE.MeshLambertMaterial({ map: felt }));
  top.position.y = 0.76;
  g.add(top);
  const wood = mat(0x4a2c16);
  const rimF = box(2.0, 0.09, 0.08, wood);
  rimF.position.set(0, 0.78, 0.77);
  g.add(rimF);
  const rimB = rimF.clone();
  rimB.position.z = -0.77;
  g.add(rimB);
  const rimL = box(0.08, 0.09, 1.62, wood);
  rimL.position.set(-0.98, 0.78, 0);
  g.add(rimL);
  const rimR = rimL.clone();
  rimR.position.x = 0.98;
  g.add(rimR);
  for (const [x, z] of [[-0.85, -0.65], [0.85, -0.65], [-0.85, 0.65], [0.85, 0.65]]) {
    const leg = box(0.08, 0.73, 0.08, wood);
    leg.position.set(x, 0.365, z);
    g.add(leg);
  }
  g.position.set(0, 0, -0.2);
  return g;
}

export function buildProps() {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x9ab8a8, transparent: true, opacity: 0.55, flatShading: true });
  const bottle = new THREE.Group();
  const bBody = cyl(0.055, 0.06, 0.24, 7, new THREE.MeshLambertMaterial({ color: 0x1d4a26, transparent: true, opacity: 0.85, flatShading: true }));
  bBody.position.y = 0.12;
  bottle.add(bBody);
  const bNeck = cyl(0.02, 0.04, 0.1, 6, bBody.material);
  bNeck.position.y = 0.29;
  bottle.add(bNeck);
  const label = cyl(0.062, 0.062, 0.08, 7, mat(0xd8c890));
  label.position.y = 0.12;
  bottle.add(label);
  bottle.position.set(-0.7, 0.79, -0.6);
  g.add(bottle);

  const glass = cyl(0.04, 0.032, 0.09, 7, glassMat);
  glass.position.set(-0.55, 0.835, -0.45);
  g.add(glass);
  const glass2 = glass.clone();
  glass2.position.set(0.55, 0.835, 0.3);
  g.add(glass2);
  const drink = cyl(0.035, 0.03, 0.04, 7, mat(0x8a4a10, { emissive: 0x1a0800 }));
  drink.position.set(0.55, 0.81, 0.3);
  g.add(drink);

  const ashtray = cyl(0.09, 0.07, 0.03, 8, mat(0x505860));
  ashtray.position.set(0.62, 0.805, -0.55);
  g.add(ashtray);
  const cig = box(0.09, 0.015, 0.015, mat(0xe8e0d0));
  cig.position.set(0.6, 0.83, -0.55);
  cig.rotation.y = 0.5;
  g.add(cig);
  const ember = box(0.016, 0.016, 0.016, new THREE.MeshBasicMaterial({ color: 0xff6020 }));
  ember.position.set(0.56, 0.83, -0.53);
  g.add(ember);

  const deck = box(0.12, 0.04, 0.17, mat(0x6a1a1a));
  deck.position.set(-0.75, 0.81, -0.5);
  deck.rotation.y = 0.3;
  g.add(deck);

  return { group: g, smokeOrigin: new THREE.Vector3(0.56, 0.85, -0.53), ember };
}

export function buildLamp() {
  const pivot = new THREE.Group();
  pivot.position.set(0, 3.2, -0.2);
  const cord = box(0.015, 1.05, 0.015, mat(0x111111));
  cord.position.y = -0.52;
  pivot.add(cord);
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.22, 8, 1, true),
    new THREE.MeshLambertMaterial({ color: 0x2c4a2c, side: THREE.DoubleSide, flatShading: true }),
  );
  shade.position.y = -1.12;
  pivot.add(shade);
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }));
  bulb.position.y = -1.2;
  pivot.add(bulb);
  const light = new THREE.SpotLight(0xffd8a0, 28, 6, Math.PI / 2.6, 0.6, 1.6);
  light.position.y = -1.18;
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.bias = -0.002;
  pivot.add(light);
  const target = new THREE.Object3D();
  target.position.set(0, -3.2, 0);
  pivot.add(target);
  light.target = target;
  return { pivot, light, bulb };
}

export function buildGun() {
  const g = new THREE.Group();
  const metal = mat(0x7a808c, { emissive: 0x15171c });
  const dark = mat(0x34373e, { emissive: 0x0a0a0c });
  const wood = mat(0x8a5428, { emissive: 0x140a04 });
  const barrel = box(0.035, 0.035, 0.24, metal);
  barrel.position.set(0, 0.03, 0.17);
  g.add(barrel);
  const rib = box(0.012, 0.012, 0.22, dark);
  rib.position.set(0, 0.052, 0.17);
  g.add(rib);
  const sight = box(0.008, 0.02, 0.01, dark);
  sight.position.set(0, 0.06, 0.28);
  g.add(sight);
  const frame = box(0.04, 0.07, 0.14, metal);
  frame.position.set(0, 0.01, 0.0);
  g.add(frame);
  const grip = box(0.038, 0.13, 0.055, wood);
  grip.position.set(0, -0.07, -0.07);
  grip.rotation.x = -0.35;
  g.add(grip);
  const hammer = box(0.015, 0.035, 0.02, dark);
  hammer.position.set(0, 0.055, -0.075);
  hammer.rotation.x = -0.4;
  g.add(hammer);
  const guard = box(0.012, 0.012, 0.06, dark);
  guard.position.set(0, -0.045, 0.02);
  g.add(guard);
  const trigger = box(0.008, 0.03, 0.008, dark);
  trigger.position.set(0, -0.03, 0.01);
  g.add(trigger);
  const drum = new THREE.Group();
  drum.position.set(0, 0.012, 0.02);
  g.add(drum);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.03, 0.3);
  g.add(muzzle);
  g.userData = { drum, muzzle, hammer, metal, dark };
  setDrumChambers(g, 6);
  return g;
}

export function setDrumChambers(gun, n) {
  const { drum, metal, dark } = gun.userData;
  while (drum.children.length) drum.remove(drum.children[0]);
  const body = cyl(0.045, 0.045, 0.07, Math.max(6, n), metal);
  body.rotation.x = Math.PI / 2;
  drum.add(body);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const hole = cyl(0.009, 0.009, 0.072, 4, dark);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0);
    drum.add(hole);
  }
}

function buildHat(look) {
  const hm = mat(look.hatColor);
  const g = new THREE.Group();
  switch (look.hat) {
    case 'cap': {
      const top = cyl(0.16, 0.17, 0.07, 8, hm);
      top.position.y = 0.17;
      g.add(top);
      const visor = box(0.2, 0.015, 0.1, hm);
      visor.position.set(0, 0.14, 0.17);
      g.add(visor);
      break;
    }
    case 'tophat': {
      const brim = cyl(0.24, 0.24, 0.015, 10, hm);
      brim.position.y = 0.15;
      g.add(brim);
      const crown = cyl(0.14, 0.15, 0.26, 8, hm);
      crown.position.y = 0.28;
      g.add(crown);
      const band = cyl(0.152, 0.152, 0.04, 8, mat(0x6a1010));
      band.position.y = 0.18;
      g.add(band);
      break;
    }
    case 'bowler': {
      const brim = cyl(0.21, 0.21, 0.015, 10, hm);
      brim.position.y = 0.15;
      g.add(brim);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), hm);
      dome.position.y = 0.15;
      dome.castShadow = true;
      g.add(dome);
      break;
    }
    case 'officer': {
      const top = cyl(0.2, 0.15, 0.09, 10, hm);
      top.position.y = 0.19;
      g.add(top);
      const band = cyl(0.152, 0.152, 0.04, 10, mat(0x7a1a1a));
      band.position.y = 0.15;
      g.add(band);
      const visor = box(0.2, 0.012, 0.09, mat(0x111111));
      visor.position.set(0, 0.13, 0.17);
      visor.rotation.x = 0.2;
      g.add(visor);
      const badge = box(0.04, 0.04, 0.01, mat(0xd8b040, { emissive: 0x302000 }));
      badge.position.set(0, 0.2, 0.2);
      g.add(badge);
      break;
    }
    case 'hood': {
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 6, 1, true), new THREE.MeshLambertMaterial({ color: look.hatColor, flatShading: true, side: THREE.DoubleSide }));
      hood.position.set(0, 0.08, -0.02);
      hood.castShadow = true;
      g.add(hood);
      break;
    }
    case 'veil': {
      const hat = cyl(0.12, 0.13, 0.05, 8, hm);
      hat.position.set(0.04, 0.16, 0);
      hat.rotation.z = -0.2;
      g.add(hat);
      const veil = box(0.3, 0.18, 0.01, new THREE.MeshLambertMaterial({ color: 0x050505, transparent: true, opacity: 0.6 }));
      veil.position.set(0, 0.06, 0.16);
      g.add(veil);
      break;
    }
    case 'ears': {
      for (const side of [-1, 1]) {
        const ear = box(0.08, 0.08, 0.05, hm);
        ear.position.set(side * 0.11, 0.33, 0);
        g.add(ear);
      }
      break;
    }
    default:
      break;
  }
  return g;
}

export function buildEnemy(look) {
  const root = new THREE.Group();
  const s = look.scale || 1;
  const ghostProps = look.ghost ? { transparent: true, opacity: 0.55 } : {};
  const bodyMat = mat(look.body, ghostProps);
  const skinMat = mat(look.skin, ghostProps);
  const chairMat = mat(0x3a2414);

  const chair = new THREE.Group();
  const seat = box(0.6, 0.06, 0.55, chairMat);
  seat.position.y = 0.5;
  chair.add(seat);
  const backrest = box(0.6, 0.9, 0.06, chairMat);
  backrest.position.set(0, 0.95, -0.27);
  chair.add(backrest);
  root.add(chair);

  const body = new THREE.Group();
  body.scale.set(s, 1 + (s - 1) * 0.2, s);
  root.add(body);

  const torso = box(0.52, 0.6, 0.3, bodyMat);
  torso.position.y = 0.88;
  body.add(torso);
  const collar = box(0.3, 0.06, 0.26, mat(0xd8d0c0, ghostProps));
  collar.position.set(0, 1.17, 0.03);
  body.add(collar);

  const neck = new THREE.Group();
  neck.position.y = 1.2;
  body.add(neck);
  const head = box(0.27, 0.3, 0.27, skinMat);
  head.position.y = 0.16;
  neck.add(head);
  const eyeMat = new THREE.MeshBasicMaterial({ color: look.eyes, transparent: !!look.ghost, opacity: 1 });
  const eyeL = box(0.045, 0.03, 0.02, eyeMat);
  eyeL.castShadow = false;
  eyeL.position.set(-0.06, 0.18, 0.14);
  neck.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.06;
  neck.add(eyeR);
  const mouth = box(0.1, 0.015, 0.02, mat(0x301010));
  mouth.position.set(0, 0.07, 0.14);
  neck.add(mouth);
  if (look.bear) {
    const snout = box(0.14, 0.1, 0.1, mat(0x8a6040));
    snout.position.set(0, 0.1, 0.17);
    neck.add(snout);
    const nose = box(0.05, 0.035, 0.02, mat(0x101010));
    nose.position.set(0, 0.13, 0.225);
    neck.add(nose);
    const chain = box(0.36, 0.03, 0.3, mat(0x8a8a90, { emissive: 0x101014 }));
    chain.position.set(0, 1.12, 0.02);
    body.add(chain);
  }
  if (look.mask) {
    const mask = box(0.25, 0.2, 0.02, mat(0xf4f0e8));
    mask.position.set(0, 0.17, 0.15);
    neck.add(mask);
    const slitL = box(0.05, 0.015, 0.01, new THREE.MeshBasicMaterial({ color: look.eyes }));
    slitL.position.set(-0.06, 0.19, 0.165);
    neck.add(slitL);
    const slitR = slitL.clone();
    slitR.position.x = 0.06;
    neck.add(slitR);
  }
  neck.add(buildHat(look));

  const armL = new THREE.Group();
  armL.position.set(0.3, 1.1, 0);
  const upperL = box(0.12, 0.12, 0.45, bodyMat);
  upperL.position.z = 0.22;
  armL.add(upperL);
  const handL = box(0.1, 0.08, 0.1, skinMat);
  handL.position.z = 0.48;
  armL.add(handL);
  armL.rotation.x = 0.55;
  body.add(armL);

  const armR = new THREE.Group();
  armR.position.set(-0.3, 1.1, 0);
  const upperR = box(0.12, 0.12, 1, bodyMat);
  upperR.position.z = 0.5;
  armR.add(upperR);
  const handR = box(0.1, 0.08, 0.1, skinMat);
  handR.position.z = 1.0;
  armR.add(handR);
  armR.rotation.x = 0.55;
  armR.scale.z = 0.48;
  body.add(armR);

  root.position.set(0, 0, -1.3);
  root.userData = { body, neck, head, armR, eyes: [eyeL, eyeR], eyeMat, torso };
  return root;
}

const DEFAULT_ARM_LOOK = { sleeve: 0x2a2a30, cuff: 0xd8d0c0, skin: 0xd8a888 };

export function buildPlayerArm(look = DEFAULT_ARM_LOOK) {
  const arm = new THREE.Group();
  const sleeve = box(0.11, 0.11, 1, mat(look.sleeve));
  sleeve.position.z = 0.5;
  arm.add(sleeve);
  const cuff = box(0.115, 0.115, 0.05, mat(look.cuff));
  cuff.position.z = 0.93;
  arm.add(cuff);
  if (look.band) {
    const band = box(0.118, 0.118, 0.08, mat(look.band));
    band.position.z = 0.7;
    arm.add(band);
    const crossMat = mat(0xffffff);
    const crossV = box(0.02, 0.006, 0.06, crossMat);
    crossV.position.set(0, 0.06, 0.7);
    const crossH = box(0.06, 0.006, 0.02, crossMat);
    crossH.position.set(0, 0.06, 0.7);
    arm.add(crossV, crossH);
  }
  if (look.link) {
    const link = box(0.03, 0.03, 0.03, mat(look.link, { emissive: 0x201000 }));
    link.position.set(0.06, 0, 0.93);
    arm.add(link);
  }
  const hand = box(0.09, 0.08, 0.1, mat(look.skin));
  hand.position.z = 1.0;
  arm.add(hand);
  arm.visible = false;
  return arm;
}

export function buildCoinStack(count) {
  const g = new THREE.Group();
  const coinMat = mat(0xd0a030, { emissive: 0x2a1800 });
  const stacks = Math.min(6, Math.ceil(count / 6));
  let left = count;
  for (let s = 0; s < stacks; s++) {
    const n = Math.min(6, left);
    left -= n;
    for (let i = 0; i < n; i++) {
      const coin = cyl(0.03, 0.03, 0.012, 7, coinMat);
      coin.position.set((s % 3) * 0.07, i * 0.013, Math.floor(s / 3) * 0.07);
      g.add(coin);
    }
  }
  return g;
}
