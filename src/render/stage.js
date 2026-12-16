import * as THREE from 'three';
import { PixelPass } from './pixelPass.js';
import {
  buildRoom, buildTable, buildProps, buildLamp, buildGun, buildEnemy,
  buildPlayerArm, buildCoinStack, setDrumChambers, box,
} from './models.js';

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const CAMERA_BASE = new THREE.Vector3(0, 1.32, 1.05);
const CAMERA_LOOK = new THREE.Vector3(0, 1.08, -1.0);
const GRIP_LOCAL = new THREE.Vector3(0, -0.07, -0.07);
const PORTRAIT_HFOV = 68;
const MAX_FOV = 100;

function fovForAspect(aspect) {
  if (aspect >= 1.3) return 62;
  if (aspect >= 1) return 75;
  const halfH = THREE.MathUtils.degToRad(PORTRAIT_HFOV / 2);
  const vfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfH) / aspect));
  return Math.min(MAX_FOV, Math.max(75, vfov));
}

export class Stage {
  constructor(parent) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    parent.appendChild(this.renderer.domElement);
    this.renderer.domElement.className = 'stage-canvas';
    this.pixel = new PixelPass(this.renderer);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07040a);
    this.scene.fog = new THREE.Fog(0x07040a, 5, 12);
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.05, 30);
    this.camera.position.copy(CAMERA_BASE);
    this.camera.lookAt(CAMERA_LOOK);
    this.camRoll = 0;
    this.camPitch = 0;
    this.camDrop = 0;
    this.camYaw = 0;
    this.camShift = 0;
    this.fovBoost = 0;
    this.baseFov = 62;
    this.tremble = 0;
    this.jitter = new THREE.Vector3();
    this.glitchBase = 0;
    this.glitchSpike = 0;
    this.shakeAmt = 0;

    this.scene.add(new THREE.HemisphereLight(0x6a5a7a, 0x201410, 1.3));
    const fill = new THREE.PointLight(0x5060a0, 4, 8, 1.2);
    fill.position.set(-2, 2, 2);
    this.scene.add(fill);
    this.handLight = new THREE.PointLight(0xffd8b0, 1.0, 1.2, 1.3);
    this.scene.add(this.handLight);
    const faceLight = new THREE.PointLight(0xffc890, 3.2, 2.2, 1.4);
    faceLight.position.set(0, 1.7, -0.7);
    this.scene.add(faceLight);

    this.scene.add(buildRoom());
    this.scene.add(buildTable());
    const props = buildProps();
    this.scene.add(props.group);
    this.smokeOrigin = props.smokeOrigin;
    this.ember = props.ember;

    this.lamp = buildLamp();
    this.scene.add(this.lamp.pivot);
    this.lampBase = this.lamp.light.intensity;
    this.flicker = 0;

    this.gun = buildGun();
    this.scene.add(this.gun);
    this.chamberCount = 6;
    this.drumAngle = 0;
    this.drumTarget = 0;

    this.playerArm = buildPlayerArm();
    this.playerArm.position.set(0.46, 0.92, 1.12);
    this.scene.add(this.playerArm);
    this.holder = 'table';

    this.coins = null;
    this.potValue = -1;

    this.enemy = null;
    this.enemyState = { dead: false, recoil: 0, slump: 0 };

    this.particles = [];
    this.tweens = [];
    this.flash = new THREE.PointLight(0xffc060, 0, 4, 2);
    this.scene.add(this.flash);

    this.buildDust();
    this.applyPose(this.poseTable());

    this.baseRed = 0;
    this.redPulse = 0;
    this.white = 0;
    this.dark = 1;
    this.tension = 0;
    this.time = 0;
    this.smokeTimer = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.pixel.setSize(w, h);
    this.camera.aspect = w / h;
    this.baseFov = fovForAspect(w / h);
    this.camera.fov = this.baseFov + this.fovBoost;
    this.camera.updateProjectionMatrix();
  }

  buildDust() {
    const n = 70;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 1.4;
      pos[i * 3 + 1] = 0.8 + Math.random() * 1.6;
      pos[i * 3 + 2] = -1.4 + Math.random() * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffe0a0, size: 1, sizeAttenuation: false, transparent: true, opacity: 0.22 }));
    this.scene.add(this.dust);
  }

  tween(ms, fn, ease = easeInOut) {
    return new Promise((resolve) => {
      this.tweens.push({ t: 0, ms, fn, ease, resolve });
    });
  }

  frame() {
    const realDt = Math.min(0.5, this.clock.getDelta());
    const dt = Math.min(0.05, realDt);
    this.time += dt;
    this.gun.position.sub(this.jitter);
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += realDt * 1000;
      const k = Math.min(1, tw.t / tw.ms);
      tw.fn(tw.ease(k));
      if (k >= 1) {
        this.tweens.splice(i, 1);
        tw.resolve();
      }
    }
    this.jitter.set(
      (Math.random() - 0.5) * this.tremble,
      (Math.random() - 0.5) * this.tremble,
      (Math.random() - 0.5) * this.tremble,
    );
    this.gun.position.add(this.jitter);
    this.updateLamp(dt);
    this.updateCamera(dt);
    this.updateEnemy(dt);
    this.updateGunDrum(dt);
    this.updateArms();
    this.updateParticles(dt);
    this.updateDust(dt);
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.35;
      this.spawnSmoke(this.smokeOrigin, 1, 0.012, 0x8a8a90, 0.18);
    }
    this.ember.material.color.setHSL(0.05, 1, 0.45 + Math.sin(this.time * 3) * 0.1);
    this.flash.intensity *= 0.82;

    this.redPulse *= Math.pow(0.25, dt);
    this.white *= Math.pow(0.02, dt);
    const u = this.pixel.uniforms;
    u.uRed.value = Math.min(1, this.baseRed + this.redPulse + (this.tension > 0.99 ? 0.06 + Math.sin(this.time * 6) * 0.04 : 0));
    u.uWhite.value = this.white;
    u.uDark.value = this.dark;
    u.uTime.value = this.time;
    this.glitchSpike *= Math.pow(0.01, dt);
    u.uGlitch.value = Math.min(1, this.glitchBase + this.glitchSpike);
    this.pixel.render(this.scene, this.camera);
  }

  updateLamp(dt) {
    const sway = Math.sin(this.time * 0.7) * 0.04 + Math.sin(this.time * 1.3) * 0.015;
    this.lamp.pivot.rotation.z = sway;
    this.lamp.pivot.rotation.x = Math.cos(this.time * 0.55) * 0.025;
    let intensity = this.lampBase;
    const flickerChance = 0.004 + this.tension * 0.03;
    if (Math.random() < flickerChance) this.flicker = 0.08 + Math.random() * 0.15;
    if (this.flicker > 0) {
      this.flicker -= dt;
      intensity *= 0.25 + Math.random() * 0.5;
    }
    this.lamp.light.intensity = intensity;
    this.lamp.bulb.material.color.setScalar(intensity / this.lampBase);
  }

  updateCamera(dt) {
    const breathe = Math.sin(this.time * 1.1) * 0.006;
    const sway = Math.sin(this.time * 0.37) * 0.01;
    this.shakeAmt *= Math.pow(0.03, dt);
    const sx = (Math.random() - 0.5) * this.shakeAmt;
    const sy = (Math.random() - 0.5) * this.shakeAmt;
    const lean = this.tension * 0.06;
    this.camera.position.set(CAMERA_BASE.x + sway + sx + this.camShift, CAMERA_BASE.y + breathe + sy - this.camDrop, CAMERA_BASE.z - lean);
    const look = CAMERA_LOOK.clone();
    look.y += this.camPitch;
    look.x += this.camYaw;
    const fov = this.baseFov + this.fovBoost;
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(look);
    this.camera.rotateZ(this.camRoll);
    this.handLight.position.copy(this.camera.position).add(new THREE.Vector3(0.02, 0.15, -0.2));
  }

  setTension(p) {
    this.tension = p;
  }

  setBaseRed(v) {
    this.baseRed = v;
  }

  async fadeIn(ms = 700) {
    const from = this.dark;
    await this.tween(ms, (k) => { this.dark = from * (1 - k); });
  }

  async fadeOut(ms = 700) {
    const from = this.dark;
    await this.tween(ms, (k) => { this.dark = from + (1 - from) * k; });
  }

  focus(name, ms = 450) {
    const presets = {
      neutral: { pitch: 0, yaw: 0, roll: 0, shift: 0, drop: 0, fov: 0 },
      self: { pitch: 0.2, yaw: 0.85, roll: -0.1, shift: -0.03, drop: 0.01, fov: 16 },
      enemy: { pitch: 0.32, yaw: -0.08, roll: 0, shift: 0, drop: 0, fov: -6 },
      enemyAimsAtYou: { pitch: 0.14, yaw: -0.04, roll: 0, shift: 0, drop: 0.02, fov: -4 },
    };
    const to = presets[name];
    const from = { pitch: this.camPitch, yaw: this.camYaw, roll: this.camRoll, shift: this.camShift, drop: this.camDrop, fov: this.fovBoost };
    return this.tween(ms, (k) => {
      this.fovBoost = from.fov + (to.fov - from.fov) * k;
      this.camPitch = from.pitch + (to.pitch - from.pitch) * k;
      this.camYaw = from.yaw + (to.yaw - from.yaw) * k;
      this.camRoll = from.roll + (to.roll - from.roll) * k;
      this.camShift = from.shift + (to.shift - from.shift) * k;
      this.camDrop = from.drop + (to.drop - from.drop) * k;
    });
  }

  setTremble(amount) {
    this.tremble = amount;
  }

  resetCamera() {
    this.camYaw = 0;
    this.camShift = 0;
    this.fovBoost = 0;
    this.tremble = 0;
    this.camRoll = 0;
    this.camPitch = 0;
    this.camDrop = 0;
    this.baseRed = 0;
    this.redPulse = 0;
  }

  setPlayerLook(look) {
    const { position, visible } = this.playerArm;
    this.scene.remove(this.playerArm);
    this.playerArm = buildPlayerArm(look);
    this.playerArm.position.copy(position);
    this.playerArm.visible = visible;
    this.scene.add(this.playerArm);
  }

  setEnemy(look) {
    this.clearEnemy();
    this.enemy = buildEnemy(look);
    this.enemyLook = look;
    this.enemyState = { dead: false, recoil: 0, slump: 0 };
    this.scene.add(this.enemy);
  }

  clearEnemy() {
    if (this.enemy) this.scene.remove(this.enemy);
    this.enemy = null;
    this.holder = 'table';
    this.applyPose(this.poseTable());
  }

  updateEnemy() {
    if (!this.enemy) return;
    const { body, neck, eyes, eyeMat } = this.enemy.userData;
    const st = this.enemyState;
    const breath = Math.sin(this.time * 1.6) * 0.012;
    body.position.y = breath;
    st.recoil *= 0.9;
    const lookAtGun = this.holder === 'table' ? 0.12 : 0;
    neck.rotation.x = -st.recoil + lookAtGun + st.slump * 0.5;
    neck.rotation.y = Math.sin(this.time * 0.45) * 0.12 * (st.dead ? 0 : 1);
    const fear = this.holder === 'enemy' && !st.dead ? (this.enemyFear || 0) : 0;
    neck.rotation.z = st.slump * 0.4 + (Math.random() - 0.5) * fear * 0.05;
    neck.rotation.x += (Math.random() - 0.5) * fear * 0.03;
    body.rotation.x = st.slump * 0.75;
    const blink = !st.dead && Math.sin(this.time * 2.3) > 0.985;
    for (const e of eyes) e.visible = !st.dead && !blink;
    if (this.enemyLook?.ghost) {
      this.enemy.traverse((o) => {
        if (o.material && o.material.transparent && o.material !== eyeMat) o.material.opacity = 0.4 + Math.sin(this.time * 2) * 0.15;
      });
    }
  }

  enemyHeadWorld() {
    if (!this.enemy) return new THREE.Vector3(0, 1.45, -1.3);
    const v = new THREE.Vector3();
    this.enemy.userData.head.getWorldPosition(v);
    return v;
  }

  poseTable() {
    return { pos: new THREE.Vector3(0.02, 0.81, -0.12), aim: new THREE.Vector3(1, 0.81, 0.1), roll: Math.PI / 2 };
  }

  posePlayerReady() {
    return { pos: new THREE.Vector3(0.24, 1.0, 0.56), aim: new THREE.Vector3(0.18, 1.02, -1), roll: 0 };
  }

  posePlayerSelf() {
    const temple = CAMERA_BASE.clone().add(new THREE.Vector3(0.09, 0.0, -0.1));
    return { pos: temple.clone().add(new THREE.Vector3(0.31, -0.04, -0.06)), aim: temple, roll: 0 };
  }

  posePlayerEnemy() {
    return { pos: new THREE.Vector3(0.1, 1.12, 0.48), aim: this.enemyHeadWorld(), roll: 0 };
  }

  poseEnemySelf() {
    const head = this.enemyHeadWorld();
    return { pos: head.clone().add(new THREE.Vector3(-0.32, 0.0, 0.05)), aim: head.clone().add(new THREE.Vector3(0, 0.02, 0)), roll: 0.2 };
  }

  poseEnemyPlayer() {
    const head = this.enemyHeadWorld();
    return { pos: new THREE.Vector3(-0.1, head.y - 0.18, -0.72), aim: CAMERA_BASE.clone(), roll: 0 };
  }

  poseQuat(pose) {
    const o = new THREE.Object3D();
    o.position.copy(pose.pos);
    o.lookAt(pose.aim);
    o.rotateZ(pose.roll || 0);
    return o.quaternion.clone();
  }

  applyPose(pose) {
    this.gun.position.copy(pose.pos);
    this.gun.quaternion.copy(this.poseQuat(pose));
  }

  async moveGun(pose, ms = 600, liftHeight = 0.12) {
    const p0 = this.gun.position.clone();
    const q0 = this.gun.quaternion.clone();
    const q1 = this.poseQuat(pose);
    const lift = new THREE.Vector3(0, liftHeight, 0);
    await this.tween(ms, (k) => {
      this.gun.position.lerpVectors(p0, pose.pos, k).addScaledVector(lift, Math.sin(k * Math.PI));
      this.gun.quaternion.slerpQuaternions(q0, q1, k);
    });
  }

  updateArms() {
    const grip = this.gun.localToWorld(GRIP_LOCAL.clone());
    this.playerArm.visible = this.holder === 'player';
    if (this.playerArm.visible) {
      this.playerArm.lookAt(grip);
      this.playerArm.scale.z = this.playerArm.position.distanceTo(grip);
    }
    if (this.enemy) {
      const arm = this.enemy.userData.armR;
      if (this.holder === 'enemy') {
        const shoulder = new THREE.Vector3();
        arm.getWorldPosition(shoulder);
        arm.lookAt(grip);
        const parentScale = this.enemy.userData.body.scale.z;
        arm.scale.z = shoulder.distanceTo(grip) / parentScale;
      } else {
        arm.rotation.set(0.55 + this.enemyState.slump * 0.5, 0, 0);
        arm.scale.z = 0.48;
      }
    }
  }

  setChamberCount(n) {
    if (n === this.chamberCount) return;
    this.chamberCount = n;
    setDrumChambers(this.gun, n);
  }

  updateGunDrum(dt) {
    const diff = this.drumTarget - this.drumAngle;
    this.drumAngle += diff * Math.min(1, dt * 10);
    this.gun.userData.drum.rotation.z = this.drumAngle;
  }

  spinDrum() {
    this.drumTarget += Math.PI * 2 * (3 + Math.random() * 2);
    return wait(900);
  }

  stepDrum() {
    this.drumTarget += (Math.PI * 2) / this.chamberCount;
  }

  async takeGun(holder) {
    if (holder === 'player') {
      this.holder = 'player';
      await this.moveGun({ pos: new THREE.Vector3(0.22, 1.0, 0.62), aim: new THREE.Vector3(0.1, 1.05, -1), roll: 0 }, 450);
    } else {
      this.holder = 'enemy';
      const head = this.enemyHeadWorld();
      await this.moveGun({ pos: new THREE.Vector3(-0.22, head.y - 0.3, -0.85), aim: new THREE.Vector3(-0.1, 1.0, 1), roll: 0 }, 450);
    }
  }

  async returnGun() {
    this.tremble = 0;
    this.enemyFear = 0;
    if (this.holder === 'table') {
      await this.focus('neutral', 400);
      return;
    }
    await Promise.all([this.moveGun(this.poseTable(), 550), this.focus('neutral', 550)]);
    this.holder = 'table';
  }

  fearTremble(risk, max) {
    if (risk <= 0) return 0;
    return max * (0.3 + 0.7 * Math.min(1, risk));
  }

  async aimFor(shooter, target, risk = 0.5) {
    const fromTable = this.holder === 'table';
    const selfAim = shooter === target;
    if (shooter === 'player') {
      this.holder = 'player';
      if (selfAim) {
        const fear = this.fearTremble(risk, 0.007);
        if (fromTable) await this.moveGun(this.posePlayerReady(), 380);
        this.tremble = fear * 0.5;
        await Promise.all([this.moveGun(this.posePlayerSelf(), 650, 0.02), this.focus('self', 650)]);
        this.tremble = fear;
      } else {
        this.tremble = 0;
        await this.moveGun(this.posePlayerEnemy(), 600, fromTable ? 0.12 : 0.02);
      }
    } else {
      this.holder = 'enemy';
      if (selfAim) {
        const fear = this.fearTremble(risk, 0.018);
        this.tremble = fear * 0.5;
        this.enemyFear = risk > 0 ? Math.min(1, risk) : 0;
        await Promise.all([this.moveGun(this.poseEnemySelf(), 700, fromTable ? 0.12 : 0.02), this.focus('enemy', 600)]);
        this.tremble = fear;
      } else {
        this.tremble = 0;
        await Promise.all([this.moveGun(this.poseEnemyPlayer(), 650, fromTable ? 0.12 : 0.02), this.focus('enemyAimsAtYou', 600)]);
      }
    }
  }

  muzzleWorld() {
    const v = new THREE.Vector3();
    this.gun.userData.muzzle.getWorldPosition(v);
    return v;
  }

  hammerClick() {
    const h = this.gun.userData.hammer;
    return this.tween(120, (k) => { h.rotation.x = -0.4 - Math.sin(k * Math.PI) * 0.6; });
  }

  recoil() {
    const q0 = this.gun.quaternion.clone();
    const p0 = this.gun.position.clone();
    const back = new THREE.Vector3(0, 0, -0.06).applyQuaternion(q0);
    return this.tween(260, (k) => {
      const s = Math.sin(k * Math.PI) * (1 - k * 0.5);
      this.gun.position.copy(p0).addScaledVector(back, s);
      this.gun.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -s * 0.5));
    }, easeOut);
  }

  muzzleFlash() {
    const m = this.muzzleWorld();
    this.flash.position.copy(m);
    this.flash.intensity = 30;
    const flashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }));
    flashMesh.position.copy(m);
    this.scene.add(flashMesh);
    setTimeout(() => this.scene.remove(flashMesh), 70);
    this.spawnSmoke(m, 8, 0.03, 0xb0b0b8, 0.5);
  }

  spawnSmoke(origin, n, size, color, speed) {
    for (let i = 0; i < n; i++) {
      const mesh = box(size, size, size, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 }));
      mesh.castShadow = false;
      mesh.position.copy(origin);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * speed * 0.6, speed * (0.4 + Math.random() * 0.6), (Math.random() - 0.5) * speed * 0.6),
        life: 1.2 + Math.random() * 1.5,
        max: 2.7,
        gravity: -0.02,
        grow: 1.6,
        fade: true,
      });
    }
  }

  spawnBlood(origin, dir, n = 26) {
    for (let i = 0; i < n; i++) {
      const s = 0.012 + Math.random() * 0.025;
      const mesh = box(s, s, s, new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0x8a0a0a : 0xc01818 }));
      mesh.castShadow = false;
      mesh.position.copy(origin);
      this.scene.add(mesh);
      const v = dir.clone().multiplyScalar(0.6 + Math.random() * 1.6);
      v.x += (Math.random() - 0.5) * 1.2;
      v.y += Math.random() * 1.2;
      v.z += (Math.random() - 0.5) * 1.2;
      this.particles.push({ mesh, vel: v, life: 1.5 + Math.random(), max: 2.5, gravity: 4.5, grow: 0, fade: false, floor: 0.795 });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.floor !== undefined && p.mesh.position.y < p.floor && Math.abs(p.mesh.position.x) < 0.95 && p.mesh.position.z > -0.95 && p.mesh.position.z < 0.55) {
        p.mesh.position.y = p.floor;
        p.vel.set(0, 0, 0);
        p.gravity = 0;
      }
      if (p.grow) p.mesh.scale.multiplyScalar(1 + p.grow * dt * 0.5);
      if (p.fade) p.mesh.material.opacity = Math.max(0, 0.5 * (p.life / p.max));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  updateDust(dt) {
    const a = this.dust.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i) - dt * 0.02;
      if (y < 0.8) y = 2.4;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(this.time * 0.3 + i) * dt * 0.01);
    }
    a.needsUpdate = true;
  }

  async playerHit(dead, selfInflicted) {
    this.white = 1;
    this.redPulse = 0.9;
    this.shakeAmt = 0.08;
    this.tremble = 0;
    const from = { roll: this.camRoll, yaw: this.camYaw, pitch: this.camPitch, shift: this.camShift, drop: this.camDrop };
    const impact = selfInflicted
      ? { roll: 0.55, yaw: -0.55, pitch: -0.05, shift: -0.16, drop: 0.05 }
      : { roll: 0.12, yaw: 0, pitch: 0.55, shift: 0, drop: -0.03 };
    const gunFrom = this.gun.position.clone();
    const gunDrop = selfInflicted ? new THREE.Vector3(0.12, -0.25, -0.05) : new THREE.Vector3(0, -0.1, 0);
    await this.tween(140, (k) => {
      this.camRoll = from.roll + (impact.roll - from.roll) * k;
      this.camYaw = from.yaw + (impact.yaw - from.yaw) * k;
      this.camPitch = from.pitch + (impact.pitch - from.pitch) * k;
      this.camShift = from.shift + (impact.shift - from.shift) * k;
      this.camDrop = from.drop + (impact.drop - from.drop) * k;
      if (this.holder === 'player') this.gun.position.copy(gunFrom).addScaledVector(gunDrop, k);
    }, easeOut);
    if (dead) {
      const start = { roll: this.camRoll, yaw: this.camYaw, pitch: this.camPitch, shift: this.camShift };
      await this.tween(1500, (k) => {
        this.camRoll = start.roll + (1.35 - start.roll) * k;
        this.camYaw = start.yaw + (-0.2 - start.yaw) * k;
        this.camPitch = start.pitch + (-0.55 - start.pitch) * k;
        this.camShift = start.shift + (-0.25 - start.shift) * k;
        this.camDrop = k * 0.42;
        this.dark = k * 0.85;
      }, (t) => t * t);
      return;
    }
    await this.tween(700, (k) => {
      this.camRoll = impact.roll * (1 - k * 0.7);
      this.camYaw = impact.yaw * (1 - k * 0.7);
      this.camPitch = impact.pitch * (1 - k * 0.7);
      this.camShift = impact.shift * (1 - k * 0.7);
    }, easeOut);
  }

  async enemyHit(dead) {
    const head = this.enemyHeadWorld();
    this.spawnBlood(head, new THREE.Vector3(-0.3, 0.3, -1), 30);
    this.enemyState.recoil = 0.8;
    this.shakeAmt = 0.06;
    if (dead) {
      this.enemyState.dead = true;
      await wait(250);
      await this.tween(900, (k) => { this.enemyState.slump = k; }, easeOut);
    } else {
      await wait(400);
    }
  }

  enemyFlinch() {
    this.enemyState.recoil = 0.15;
  }

  setPot(value) {
    const count = Math.max(1, Math.min(36, Math.round(value / 5)));
    if (count === this.potValue) return;
    this.potValue = count;
    if (this.coins) this.scene.remove(this.coins);
    this.coins = buildCoinStack(count);
    this.coins.position.set(0.32, 0.795, -0.2);
    this.scene.add(this.coins);
  }

  hidePot() {
    if (this.coins) this.scene.remove(this.coins);
    this.coins = null;
    this.potValue = -1;
  }

  async enemyIntro() {
    if (!this.enemy) return;
    const root = this.enemy;
    root.position.y = -0.4;
    await this.tween(700, (k) => { root.position.y = -0.4 * (1 - k); }, easeOut);
  }
}
