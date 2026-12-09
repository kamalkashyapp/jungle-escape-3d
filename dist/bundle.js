// src/audio.ts
var AudioManager = class {
  ctx = null;
  bgm = null;
  unlocked = false;
  settings;
  birdTimer = 0;
  constructor(settings) {
    this.settings = settings;
  }
  applySettings(settings) {
    this.settings = settings;
    if (this.bgm) {
      this.bgm.volume = settings.muted ? 0 : Math.max(0, Math.min(1, settings.musicVolume * 0.65));
    }
  }
  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      if (this.bgm && this.bgm.paused && !this.settings.muted) {
        void this.bgm.play().catch(() => {
        });
      }
      return;
    }
    this.unlocked = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    } catch {
      this.ctx = null;
    }
    try {
      this.bgm = new Audio("assets/audio/jungle_theme.mp3");
      this.bgm.loop = true;
      this.bgm.volume = this.settings.muted ? 0 : Math.max(0, Math.min(1, this.settings.musicVolume * 0.65));
      void this.bgm.play().catch(() => {
      });
    } catch {
      this.bgm = null;
    }
  }
  updateAmbience(dt, inGame) {
    if (!this.unlocked || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = inGame ? 4.5 + Math.random() * 5 : 3.5 + Math.random() * 4.5;
      this.playBirdChirp();
    }
  }
  sfxGain() {
    if (this.settings.muted) return 0;
    return Math.max(0, Math.min(1, this.settings.sfxVolume));
  }
  playTone(freqStart, freqEnd, duration, type = "sine", vol = 0.2, delay = 0) {
    const gScale = this.sfxGain();
    if (!this.ctx || gScale <= 1e-3) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.linearRampToValueAtTime(vol * gScale, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
  playNoise(duration, filterFreq, vol = 0.16, delay = 0) {
    const gScale = this.sfxGain();
    if (!this.ctx || gScale <= 1e-3) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();
    const now = this.ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.1, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol * gScale, now);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }
  playClick() {
    this.playTone(620, 880, 0.06, "triangle", 0.14);
  }
  playFootstep() {
    const freq = 220 + Math.random() * 90;
    this.playNoise(0.045, freq, 0.08);
  }
  playLaneSwitch() {
    this.playTone(280, 420, 0.07, "sine", 0.11);
  }
  playJump(superJump = false) {
    this.playTone(superJump ? 260 : 210, superJump ? 760 : 540, 0.18, "triangle", 0.2);
    this.playNoise(0.1, 900, 0.07);
  }
  playSlide() {
    this.playNoise(0.24, 520, 0.16);
    this.playTone(240, 120, 0.18, "sine", 0.1);
  }
  playCoin(combo = 0) {
    const pitch = Math.min(1.5, 1 + combo % 12 * 0.04);
    this.playTone(920 * pitch, 1380 * pitch, 0.09, "sine", 0.18);
    this.playTone(1380 * pitch, 1840 * pitch, 0.1, "triangle", 0.11, 0.045);
  }
  playDiamond() {
    this.playTone(1046, 1568, 0.12, "sine", 0.22);
    this.playTone(1318, 2093, 0.16, "triangle", 0.18, 0.06);
    this.playTone(1568, 2637, 0.2, "sine", 0.15, 0.12);
  }
  playChest() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.16, "triangle", 0.2, idx * 0.065);
    });
  }
  playPowerUp() {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.05, 0.18, "sawtooth", 0.11, idx * 0.055);
    });
  }
  playNearMiss() {
    this.playNoise(0.14, 1400, 0.14);
    this.playTone(90, 55, 0.12, "sine", 0.25);
    this.playTone(95, 52, 0.12, "sine", 0.22, 0.14);
  }
  playStumble() {
    this.playNoise(0.22, 260, 0.26);
    this.playTone(150, 58, 0.24, "sawtooth", 0.2);
  }
  playShieldBreak() {
    this.playTone(800, 260, 0.22, "triangle", 0.22);
    this.playNoise(0.18, 2200, 0.18);
  }
  playGuardianStomp() {
    this.playTone(88, 34, 0.3, "sine", 0.34);
    this.playNoise(0.22, 160, 0.22);
  }
  playGameOver() {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.28, "triangle", 0.22, idx * 0.14);
    });
  }
  playBirdChirp() {
    const base = 1800 + Math.random() * 900;
    this.playTone(base, base * 1.32, 0.065, "sine", 0.04);
    this.playTone(base * 1.2, base * 0.95, 0.07, "sine", 0.035, 0.08);
  }
};

// src/game/GameEngine.ts
import * as THREE5 from "three";

// src/entities/CharacterRig.ts
import * as THREE from "three";

// src/types.ts
var LANE_POSITIONS = [-2.4, 0, 2.4];
var BIOME_ORDER = [
  "tropical_jungle",
  "ancient_temple",
  "waterfall_valley",
  "dark_cave",
  "forgotten_ruins",
  "night_jungle"
];
var CHARACTERS = [
  {
    id: "alex",
    costCoins: 0,
    costDiamonds: 0,
    jacketColor: 8014634,
    pantsColor: 2962476,
    skinColor: 15119498,
    hairColor: 3875862,
    accentColor: 14262587,
    bootColor: 4006676,
    swatchGradient: "linear-gradient(135deg, #8b5a2b, #3a4f39)",
    icon: "\u{1F9ED}"
  },
  {
    id: "maya",
    costCoins: 600,
    costDiamonds: 0,
    jacketColor: 2194014,
    pantsColor: 2764086,
    skinColor: 14261875,
    hairColor: 1840146,
    accentColor: 16762949,
    bootColor: 4531992,
    swatchGradient: "linear-gradient(135deg, #217a5e, #e8b84b)",
    icon: "\u{1F33F}"
  },
  {
    id: "arjun",
    costCoins: 1200,
    costDiamonds: 0,
    jacketColor: 12077607,
    pantsColor: 3681829,
    skinColor: 12747605,
    hairColor: 1511952,
    accentColor: 16240980,
    bootColor: 3349520,
    swatchGradient: "linear-gradient(135deg, #b84a27, #f7d154)",
    icon: "\u{1F3FA}"
  },
  {
    id: "shadow",
    costCoins: 2e3,
    costDiamonds: 5,
    jacketColor: 1909552,
    pantsColor: 1119517,
    skinColor: 13212794,
    hairColor: 724242,
    accentColor: 5232383,
    bootColor: 1119260,
    emissiveAccent: 2865407,
    swatchGradient: "linear-gradient(135deg, #1d2330, #4fd6ff)",
    icon: "\u{1F319}"
  },
  {
    id: "golden_guardian",
    costCoins: 0,
    costDiamonds: 18,
    jacketColor: 14393379,
    pantsColor: 7030540,
    skinColor: 16769154,
    hairColor: 16774064,
    accentColor: 4063152,
    bootColor: 8738827,
    emissiveAccent: 16762936,
    swatchGradient: "linear-gradient(135deg, #ffd24c, #9b610a)",
    icon: "\u{1F5FF}"
  },
  {
    id: "jungle_king",
    costCoins: 4e3,
    costDiamonds: 15,
    jacketColor: 1596984,
    pantsColor: 2238751,
    skinColor: 13933162,
    hairColor: 2496270,
    accentColor: 16767322,
    bootColor: 4335124,
    emissiveAccent: 4388251,
    swatchGradient: "linear-gradient(135deg, #1b7a46, #ffd95a)",
    icon: "\u{1F451}"
  }
];
var UPGRADES = [
  { id: "magnet_duration", maxLevel: 5, baseCost: 200, stepCost: 200, icon: "\u{1F9F2}" },
  { id: "shield_strength", maxLevel: 5, baseCost: 300, stepCost: 250, icon: "\u{1F6E1}\uFE0F" },
  { id: "multiplier_duration", maxLevel: 5, baseCost: 250, stepCost: 220, icon: "\u2728" },
  { id: "start_boost", maxLevel: 5, baseCost: 350, stepCost: 300, icon: "\u26A1" },
  { id: "double_coin_duration", maxLevel: 5, baseCost: 250, stepCost: 220, icon: "\u{1FA99}" }
];
var DAILY_REWARDS_TABLE = [
  { day: 1, coins: 100, diamonds: 0, labelKey: "day_1_reward" },
  { day: 2, coins: 250, diamonds: 0, labelKey: "day_2_reward" },
  { day: 3, coins: 0, diamonds: 5, labelKey: "day_3_reward" },
  { day: 4, coins: 500, diamonds: 0, labelKey: "day_4_reward" },
  { day: 5, coins: 400, diamonds: 4, labelKey: "day_5_reward" },
  { day: 6, coins: 1e3, diamonds: 0, labelKey: "day_6_reward" },
  { day: 7, coins: 1500, diamonds: 10, labelKey: "day_7_reward" }
];

// src/entities/CharacterRig.ts
var CharacterRig = class {
  root = new THREE.Group();
  hips = new THREE.Group();
  torso = new THREE.Group();
  head = new THREE.Group();
  leftArmPivot = new THREE.Group();
  rightArmPivot = new THREE.Group();
  leftForearmPivot = new THREE.Group();
  rightForearmPivot = new THREE.Group();
  leftLegPivot = new THREE.Group();
  rightLegPivot = new THREE.Group();
  leftKneePivot = new THREE.Group();
  rightKneePivot = new THREE.Group();
  shieldBubble;
  auraRing;
  jacketMat;
  shirtMat;
  pantsMat;
  skinMat;
  hairMat;
  accentMat;
  bootMat;
  crownGroup;
  ponytailMesh;
  visorMesh;
  animTime = 0;
  leanAngle = 0;
  turnYaw = 0;
  powerupPulse = 0;
  constructor(initialChar = "alex") {
    const cfg = this.getConfig(initialChar);
    this.jacketMat = new THREE.MeshStandardMaterial({
      color: cfg.jacketColor,
      roughness: 0.68,
      metalness: 0.08
    });
    this.shirtMat = new THREE.MeshStandardMaterial({
      color: 15261384,
      roughness: 0.82,
      metalness: 0.02
    });
    this.pantsMat = new THREE.MeshStandardMaterial({
      color: cfg.pantsColor,
      roughness: 0.84,
      metalness: 0.04
    });
    this.skinMat = new THREE.MeshStandardMaterial({
      color: cfg.skinColor,
      roughness: 0.58,
      metalness: 0.02
    });
    this.hairMat = new THREE.MeshStandardMaterial({
      color: cfg.hairColor,
      roughness: 0.72,
      metalness: 0.05
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: cfg.accentColor,
      roughness: 0.3,
      metalness: 0.65,
      emissive: cfg.emissiveAccent ?? 0,
      emissiveIntensity: cfg.emissiveAccent ? 0.6 : 0
    });
    this.bootMat = new THREE.MeshStandardMaterial({
      color: cfg.bootColor,
      roughness: 0.78,
      metalness: 0.08
    });
    const leatherDarkMat = new THREE.MeshStandardMaterial({
      color: 2759957,
      roughness: 0.72,
      metalness: 0.1
    });
    const packMat = new THREE.MeshStandardMaterial({
      color: 6045220,
      roughness: 0.82,
      metalness: 0.05
    });
    const bedrollMat = new THREE.MeshStandardMaterial({
      color: 3892028,
      roughness: 0.88
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 1578002,
      roughness: 0.92
    });
    this.hips.position.set(0, 0.94, 0);
    this.root.add(this.hips);
    const pelvis = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.19, 0.16, 6, 12),
      this.pantsMat
    );
    pelvis.rotation.z = Math.PI / 2;
    pelvis.scale.set(1, 1, 0.78);
    pelvis.position.y = 0.02;
    pelvis.castShadow = true;
    this.hips.add(pelvis);
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.245, 0.085, 14),
      leatherDarkMat
    );
    belt.scale.set(1.08, 1, 0.78);
    belt.position.y = 0.08;
    this.hips.add(belt);
    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.08, 0.04),
      this.accentMat
    );
    buckle.position.set(0, 0.08, -0.19);
    this.hips.add(buckle);
    for (const sx of [-0.24, 0.24]) {
      const pouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.12, 0.11),
        packMat
      );
      pouch.position.set(sx, 0.05, 0.02);
      pouch.castShadow = true;
      this.hips.add(pouch);
    }
    this.torso.position.set(0, 0.11, 0);
    this.hips.add(this.torso);
    const innerTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.19, 0.56, 14),
      this.shirtMat
    );
    innerTorso.scale.set(1.12, 1, 0.72);
    innerTorso.position.y = 0.3;
    innerTorso.castShadow = true;
    this.torso.add(innerTorso);
    const jacketBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.255, 0.215, 0.58, 14, 1, false, -Math.PI * 0.72, Math.PI * 1.44),
      this.jacketMat
    );
    jacketBack.scale.set(1.14, 1, 0.76);
    jacketBack.position.y = 0.3;
    jacketBack.castShadow = true;
    jacketBack.receiveShadow = true;
    this.torso.add(jacketBack);
    const shoulderBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.115, 0.44, 6, 12),
      this.jacketMat
    );
    shoulderBar.rotation.z = Math.PI / 2;
    shoulderBar.position.set(0, 0.54, 0);
    shoulderBar.castShadow = true;
    this.torso.add(shoulderBar);
    for (const sx of [-0.13, 0.13]) {
      const lapel = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.52, 0.07),
        this.jacketMat
      );
      lapel.position.set(sx, 0.3, -0.145);
      lapel.rotation.y = sx > 0 ? -0.22 : 0.22;
      lapel.castShadow = true;
      this.torso.add(lapel);
    }
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.055, 8, 16),
      this.accentMat
    );
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.position.set(0, 0.61, -0.01);
    collar.castShadow = true;
    this.torso.add(collar);
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.09, 0.13, 10),
      this.skinMat
    );
    neck.position.y = 0.66;
    this.torso.add(neck);
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.33, 0.22);
    this.torso.add(packGroup);
    const packBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.17, 0.22, 6, 10),
      packMat
    );
    packBody.scale.set(1.18, 1, 0.65);
    packBody.castShadow = true;
    packGroup.add(packBody);
    const packFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.11, 0.2),
      leatherDarkMat
    );
    packFlap.position.set(0, 0.16, 0.02);
    packGroup.add(packFlap);
    for (const sx of [-0.1, 0.1]) {
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.03), this.accentMat);
      clasp.position.set(sx, 0.1, 0.12);
      packGroup.add(clasp);
    }
    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.42, 10),
      bedrollMat
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, -0.2, 0.04);
    bedroll.castShadow = true;
    packGroup.add(bedroll);
    this.head.position.set(0, 0.72, 0);
    this.torso.add(this.head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 14), this.skinMat);
    skull.scale.set(0.95, 1.08, 0.98);
    skull.position.y = 0.18;
    skull.castShadow = true;
    this.head.add(skull);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), this.skinMat);
    jaw.scale.set(0.92, 0.82, 0.95);
    jaw.position.set(0, 0.08, -0.045);
    this.head.add(jaw);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.065, 6), this.skinMat);
    nose.rotation.x = -Math.PI * 0.42;
    nose.position.set(0, 0.165, -0.195);
    this.head.add(nose);
    for (const sx of [-0.18, 0.18]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), this.skinMat);
      ear.scale.set(0.55, 1.15, 0.8);
      ear.position.set(sx, 0.18, 0);
      this.head.add(ear);
    }
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 16514043 });
    const irisMat = new THREE.MeshBasicMaterial({ color: 3876376 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 986122 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 16777215 });
    for (const sx of [-0.068, 0.068]) {
      const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), eyeWhiteMat);
      eyeW.scale.set(1.05, 0.88, 0.65);
      eyeW.position.set(sx, 0.205, -0.175);
      this.head.add(eyeW);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), irisMat);
      iris.position.set(sx, 0.205, -0.193);
      this.head.add(iris);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), pupilMat);
      pupil.position.set(sx, 0.205, -0.204);
      this.head.add(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(55e-4, 6, 6), glintMat);
      glint.position.set(sx + 9e-3, 0.215, -0.21);
      this.head.add(glint);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.016, 0.02), this.hairMat);
      brow.position.set(sx, 0.248, -0.182);
      brow.rotation.z = sx > 0 ? -0.1 : 0.1;
      this.head.add(brow);
    }
    const hairMain = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.hairMat
    );
    hairMain.scale.set(0.98, 1.06, 1.04);
    hairMain.position.set(0, 0.205, 0.018);
    hairMain.castShadow = true;
    this.head.add(hairMain);
    for (let i = 0; i < 4; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.12, 6), this.hairMat);
      const tx = -0.09 + i * 0.06;
      tuft.position.set(tx, 0.34, -0.11);
      tuft.rotation.set(0.65, 0, (i - 1.5) * -0.22);
      this.head.add(tuft);
    }
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), this.hairMat);
    hairBack.scale.set(1.05, 1.15, 0.72);
    hairBack.position.set(0, 0.16, 0.13);
    this.head.add(hairBack);
    this.ponytailMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.34, 8),
      this.hairMat
    );
    this.ponytailMesh.position.set(0, 0.14, 0.25);
    this.ponytailMesh.rotation.x = 0.65;
    this.ponytailMesh.visible = initialChar === "maya";
    this.head.add(this.ponytailMesh);
    this.visorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.065, 0.1),
      this.accentMat
    );
    this.visorMesh.position.set(0, 0.205, -0.175);
    this.visorMesh.visible = initialChar === "shadow";
    this.head.add(this.visorMesh);
    this.crownGroup = new THREE.Group();
    const crownBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.195, 0.08, 12),
      this.accentMat
    );
    this.crownGroup.add(crownBand);
    for (let i = 0; i < 5; i++) {
      const angle = i / 5 * Math.PI * 2 - Math.PI / 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 5), this.accentMat);
      spike.position.set(Math.cos(angle) * 0.18, 0.09, Math.sin(angle) * 0.18);
      this.crownGroup.add(spike);
    }
    this.crownGroup.position.set(0, 0.37, 0);
    this.crownGroup.visible = initialChar === "jungle_king" || initialChar === "golden_guardian";
    this.head.add(this.crownGroup);
    this.leftArmPivot.position.set(-0.32, 0.54, 0);
    this.rightArmPivot.position.set(0.32, 0.54, 0);
    this.torso.add(this.leftArmPivot, this.rightArmPivot);
    const armPairs = [
      [this.leftArmPivot, this.leftForearmPivot],
      [this.rightArmPivot, this.rightForearmPivot]
    ];
    for (const [shoulder, elbow] of armPairs) {
      const upperArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.068, 0.2, 6, 10),
        this.jacketMat
      );
      upperArm.position.y = -0.14;
      upperArm.castShadow = true;
      shoulder.add(upperArm);
      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.068, 0.05, 10),
        this.jacketMat
      );
      cuff.position.y = -0.26;
      shoulder.add(cuff);
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);
      const forearm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.054, 0.18, 6, 10),
        this.skinMat
      );
      forearm.position.y = -0.13;
      forearm.castShadow = true;
      elbow.add(forearm);
      const wrist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.056, 0.045, 10),
        leatherDarkMat
      );
      wrist.position.y = -0.23;
      elbow.add(wrist);
      const hand = new THREE.Mesh(
        new THREE.SphereGeometry(0.058, 10, 8),
        leatherDarkMat
      );
      hand.scale.set(0.92, 1.05, 1.1);
      hand.position.y = -0.285;
      hand.castShadow = true;
      elbow.add(hand);
    }
    this.leftLegPivot.position.set(-0.135, -0.05, 0);
    this.rightLegPivot.position.set(0.135, -0.05, 0);
    this.hips.add(this.leftLegPivot, this.rightLegPivot);
    const legPairs = [
      [this.leftLegPivot, this.leftKneePivot],
      [this.rightLegPivot, this.rightKneePivot]
    ];
    for (const [hip, knee] of legPairs) {
      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.092, 0.27, 6, 10),
        this.pantsMat
      );
      thigh.position.y = -0.2;
      thigh.castShadow = true;
      hip.add(thigh);
      knee.position.set(0, -0.42, 0);
      hip.add(knee);
      const shin = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.072, 0.24, 6, 10),
        this.pantsMat
      );
      shin.position.y = -0.17;
      shin.castShadow = true;
      knee.add(shin);
      const bootUpper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.078, 0.082, 0.16, 10),
        this.bootMat
      );
      bootUpper.position.set(0, -0.34, 0);
      bootUpper.castShadow = true;
      knee.add(bootUpper);
      const bootFoot = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.075, 0.13, 6, 10),
        this.bootMat
      );
      bootFoot.rotation.x = Math.PI / 2;
      bootFoot.position.set(0, -0.41, -0.055);
      bootFoot.castShadow = true;
      knee.add(bootFoot);
      const bootSole = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.036, 0.26),
        soleMat
      );
      bootSole.position.set(0, -0.46, -0.05);
      knee.add(bootSole);
    }
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 22, 18),
      new THREE.MeshStandardMaterial({
        color: 3725823,
        emissive: 1747199,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.26,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false
      })
    );
    this.shieldBubble.position.y = 1.02;
    this.shieldBubble.visible = false;
    this.root.add(this.shieldBubble);
    this.auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.92, 28),
      new THREE.MeshBasicMaterial({
        color: 16767322,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.07;
    this.auraRing.visible = false;
    this.root.add(this.auraRing);
  }
  getConfig(id) {
    return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
  }
  applyCharacter(id) {
    const cfg = this.getConfig(id);
    this.jacketMat.color.setHex(cfg.jacketColor);
    this.pantsMat.color.setHex(cfg.pantsColor);
    this.skinMat.color.setHex(cfg.skinColor);
    this.hairMat.color.setHex(cfg.hairColor);
    this.accentMat.color.setHex(cfg.accentColor);
    this.accentMat.emissive.setHex(cfg.emissiveAccent ?? 0);
    this.accentMat.emissiveIntensity = cfg.emissiveAccent ? 0.6 : 0;
    this.bootMat.color.setHex(cfg.bootColor);
    this.crownGroup.visible = id === "jungle_king" || id === "golden_guardian";
    this.ponytailMesh.visible = id === "maya";
    this.visorMesh.visible = id === "shadow";
  }
  triggerPowerUpPulse(colorHex = 16767322) {
    this.powerupPulse = 0.65;
    this.auraRing.material.color.setHex(colorHex);
  }
  setEffects(hasShield, hasAnyPowerUp, powerColor = 16767322) {
    this.shieldBubble.visible = hasShield;
    this.auraRing.visible = hasAnyPowerUp || this.powerupPulse > 0;
    if (hasAnyPowerUp) {
      this.auraRing.material.color.setHex(powerColor);
    }
  }
  update(dt, state, speedRatio = 1, lateralVelocity = 0) {
    this.animTime += dt * (state === "sprint" ? 14.5 : state === "run" ? 11 * speedRatio : 3.6);
    if (this.powerupPulse > 0) {
      this.powerupPulse = Math.max(0, this.powerupPulse - dt);
    }
    const targetLean = Math.max(-0.36, Math.min(0.36, -lateralVelocity * 0.048));
    this.leanAngle += (targetLean - this.leanAngle) * Math.min(1, dt * 15);
    this.root.rotation.z = this.leanAngle;
    const targetYaw = Math.max(-0.22, Math.min(0.22, -lateralVelocity * 0.032));
    this.turnYaw += (targetYaw - this.turnYaw) * Math.min(1, dt * 14);
    let hipsY = 0.94;
    let torsoRotX = 0;
    let torsoRotY = this.turnYaw;
    let headRotX = 0;
    let rootRotX = 0;
    let lLegX = 0;
    let rLegX = 0;
    let lKneeX = 0;
    let rKneeX = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lElbowX = -0.2;
    let rElbowX = -0.2;
    if (state === "idle" || state === "victory") {
      const breath = Math.sin(this.animTime * 0.85);
      hipsY = 0.94 + breath * 0.02;
      torsoRotX = breath * 0.025;
      torsoRotY = Math.sin(this.animTime * 0.45) * 0.06;
      lArmX = 0.06 + Math.sin(this.animTime * 0.7) * 0.06;
      rArmX = 0.06 - Math.sin(this.animTime * 0.7) * 0.06;
      lElbowX = -0.25;
      rElbowX = -0.25;
      if (state === "victory") {
        lArmX = -2.45 + Math.sin(this.animTime * 2.2) * 0.16;
        rArmX = -2.45 - Math.sin(this.animTime * 2.2) * 0.16;
        lElbowX = -0.45;
        rElbowX = -0.45;
      }
    } else if (state === "run" || state === "sprint" || state === "powerup") {
      const s = Math.sin(this.animTime);
      const c = Math.cos(this.animTime);
      const amp = state === "sprint" ? 1.05 : 0.88;
      hipsY = 0.91 + Math.abs(c) * 0.12;
      torsoRotX = state === "sprint" ? 0.28 : 0.18;
      torsoRotY = this.turnYaw + s * 0.16;
      headRotX = -torsoRotX * 0.65;
      lLegX = s * amp;
      rLegX = -s * amp;
      lKneeX = Math.max(0.12, (s < 0 ? -s : s * 0.35) * 1.25);
      rKneeX = Math.max(0.12, (s > 0 ? s : -s * 0.35) * 1.25);
      lArmX = -s * amp * 0.92;
      rArmX = s * amp * 0.92;
      lElbowX = -1.05 - Math.max(0, -s) * 0.45;
      rElbowX = -1.05 - Math.max(0, s) * 0.45;
      if (this.powerupPulse > 0) {
        hipsY += 0.07 * Math.sin(this.powerupPulse * 12);
      }
    } else if (state === "jump") {
      hipsY = 1.02;
      torsoRotX = 0.16;
      headRotX = -0.1;
      lLegX = -0.82;
      lKneeX = 1.15;
      rLegX = 0.42;
      rKneeX = 0.65;
      lArmX = -1.45;
      rArmX = -1.1;
      lElbowX = -0.65;
      rElbowX = -0.85;
    } else if (state === "slide") {
      hipsY = 0.35;
      rootRotX = -1.12;
      torsoRotX = 0.25;
      headRotX = 0.72;
      lLegX = -0.25;
      lKneeX = 0.15;
      rLegX = 0.45;
      rKneeX = 1.35;
      lArmX = -0.65;
      rArmX = 0.55;
      lElbowX = -0.7;
      rElbowX = -0.7;
    } else if (state === "stumble") {
      hipsY = 0.84;
      torsoRotX = 0.44 + Math.sin(this.animTime * 5) * 0.12;
      lArmX = -1.15;
      rArmX = -0.95;
      lElbowX = -0.5;
      rElbowX = -0.5;
      lLegX = Math.sin(this.animTime * 4) * 0.4;
      rLegX = -Math.sin(this.animTime * 4) * 0.4;
      lKneeX = 0.45;
      rKneeX = 0.45;
    } else if (state === "fall") {
      hipsY = 0.34;
      rootRotX = 1.32;
      lArmX = -1.45;
      rArmX = -1.2;
      lKneeX = 0.4;
      rKneeX = 0.5;
    }
    const lerpRate = Math.min(1, dt * 18);
    this.hips.position.y += (hipsY - this.hips.position.y) * lerpRate;
    this.torso.rotation.x += (torsoRotX - this.torso.rotation.x) * lerpRate;
    this.torso.rotation.y += (torsoRotY - this.torso.rotation.y) * lerpRate;
    this.head.rotation.x += (headRotX - this.head.rotation.x) * lerpRate;
    this.root.rotation.x += (rootRotX - this.root.rotation.x) * lerpRate;
    this.leftLegPivot.rotation.x += (lLegX - this.leftLegPivot.rotation.x) * lerpRate;
    this.rightLegPivot.rotation.x += (rLegX - this.rightLegPivot.rotation.x) * lerpRate;
    this.leftKneePivot.rotation.x += (lKneeX - this.leftKneePivot.rotation.x) * lerpRate;
    this.rightKneePivot.rotation.x += (rKneeX - this.rightKneePivot.rotation.x) * lerpRate;
    this.leftArmPivot.rotation.x += (lArmX - this.leftArmPivot.rotation.x) * lerpRate;
    this.rightArmPivot.rotation.x += (rArmX - this.rightArmPivot.rotation.x) * lerpRate;
    this.leftForearmPivot.rotation.x += (lElbowX - this.leftForearmPivot.rotation.x) * lerpRate;
    this.rightForearmPivot.rotation.x += (rElbowX - this.rightForearmPivot.rotation.x) * lerpRate;
    if (this.ponytailMesh.visible) {
      this.ponytailMesh.rotation.x = 0.65 + Math.sin(this.animTime * 2) * 0.14;
    }
    if (this.shieldBubble.visible) {
      const pulse = 1 + Math.sin(this.animTime * 1.4) * 0.04;
      this.shieldBubble.scale.setScalar(pulse);
    }
    if (this.auraRing.visible) {
      this.auraRing.rotation.z += dt * 3.4;
      const scale = 1 + Math.sin(this.animTime * 2.2) * 0.1 + this.powerupPulse * 0.42;
      this.auraRing.scale.setScalar(scale);
    }
  }
};

// src/entities/GuardianRig.ts
import * as THREE2 from "three";
var GuardianRig = class {
  root = new THREE2.Group();
  torso = new THREE2.Group();
  headGroup = new THREE2.Group();
  leftArm = new THREE2.Group();
  rightArm = new THREE2.Group();
  leftForearm = new THREE2.Group();
  rightForearm = new THREE2.Group();
  leftLeg = new THREE2.Group();
  rightLeg = new THREE2.Group();
  eyeLight;
  coreMesh;
  runeMat;
  materials;
  currentOpacity = 1;
  animTime = 0;
  constructor(stoneTexture, stoneNormal) {
    const stoneMat = new THREE2.MeshStandardMaterial({
      map: stoneTexture ?? null,
      normalMap: stoneNormal ?? null,
      normalScale: new THREE2.Vector2(1.1, 1.1),
      color: 7039582,
      roughness: 0.86,
      metalness: 0.12
    });
    const darkStoneMat = new THREE2.MeshStandardMaterial({
      map: stoneTexture ?? null,
      color: 3882296,
      roughness: 0.9,
      metalness: 0.16
    });
    const armorTrimMat = new THREE2.MeshStandardMaterial({
      color: 10255160,
      roughness: 0.42,
      metalness: 0.68
    });
    const mossMat = new THREE2.MeshStandardMaterial({
      color: 2711346,
      roughness: 0.92
    });
    this.runeMat = new THREE2.MeshStandardMaterial({
      color: 16765514,
      emissive: 16751872,
      emissiveIntensity: 2.6,
      roughness: 0.2,
      metalness: 0.2
    });
    this.materials = [stoneMat, darkStoneMat, armorTrimMat, mossMat, this.runeMat];
    this.leftLeg.position.set(-0.76, 1.55, 0);
    this.rightLeg.position.set(0.76, 1.55, 0);
    this.root.add(this.leftLeg, this.rightLeg);
    for (const leg of [this.leftLeg, this.rightLeg]) {
      const thigh = new THREE2.Mesh(new THREE2.CylinderGeometry(0.42, 0.34, 0.85, 8), darkStoneMat);
      thigh.position.y = -0.38;
      thigh.castShadow = true;
      leg.add(thigh);
      const kneeGuard = new THREE2.Mesh(new THREE2.DodecahedronGeometry(0.36, 0), stoneMat);
      kneeGuard.scale.set(1.05, 0.95, 1.1);
      kneeGuard.position.set(0, -0.78, -0.1);
      kneeGuard.castShadow = true;
      leg.add(kneeGuard);
      const shin = new THREE2.Mesh(new THREE2.CylinderGeometry(0.36, 0.46, 0.78, 8), stoneMat);
      shin.position.y = -1.16;
      shin.castShadow = true;
      leg.add(shin);
      const foot = new THREE2.Mesh(new THREE2.BoxGeometry(0.76, 0.26, 0.96), darkStoneMat);
      foot.position.set(0, -1.44, -0.1);
      foot.castShadow = true;
      leg.add(foot);
    }
    this.torso.position.set(0, 1.55, 0);
    this.root.add(this.torso);
    const waist = new THREE2.Mesh(new THREE2.CylinderGeometry(0.88, 0.74, 0.65, 10), darkStoneMat);
    waist.position.y = 0.25;
    waist.castShadow = true;
    this.torso.add(waist);
    const waistBelt = new THREE2.Mesh(new THREE2.CylinderGeometry(0.95, 0.92, 0.22, 10), armorTrimMat);
    waistBelt.position.y = 0.2;
    this.torso.add(waistBelt);
    const chest = new THREE2.Mesh(new THREE2.CylinderGeometry(1.38, 0.96, 1.55, 8), stoneMat);
    chest.scale.set(1.1, 1, 0.78);
    chest.position.y = 1.25;
    chest.castShadow = true;
    chest.receiveShadow = true;
    this.torso.add(chest);
    for (const sx of [-0.54, 0.54]) {
      const plate = new THREE2.Mesh(new THREE2.BoxGeometry(0.82, 0.92, 0.34), stoneMat);
      plate.position.set(sx, 1.38, -0.82);
      plate.rotation.y = sx > 0 ? -0.25 : 0.25;
      plate.castShadow = true;
      this.torso.add(plate);
      const trim = new THREE2.Mesh(new THREE2.BoxGeometry(0.86, 0.1, 0.38), armorTrimMat);
      trim.position.set(sx, 1.82, -0.82);
      trim.rotation.y = sx > 0 ? -0.25 : 0.25;
      this.torso.add(trim);
    }
    for (const [mx, my, mz, r] of [
      [-0.95, 2.02, 0.1, 0.55],
      [0.95, 2.04, 0.05, 0.52],
      [0, 2.05, 0.55, 0.62],
      [-0.45, 1.75, 0.78, 0.45]
    ]) {
      const moss = new THREE2.Mesh(new THREE2.DodecahedronGeometry(r, 1), mossMat);
      moss.scale.set(1.3, 0.45, 1);
      moss.position.set(mx, my, mz);
      this.torso.add(moss);
    }
    const coreRing = new THREE2.Mesh(new THREE2.TorusGeometry(0.42, 0.08, 8, 12), armorTrimMat);
    coreRing.position.set(0, 1.26, -0.96);
    this.torso.add(coreRing);
    this.coreMesh = new THREE2.Mesh(new THREE2.OctahedronGeometry(0.34, 0), this.runeMat);
    this.coreMesh.position.set(0, 1.26, -0.96);
    this.torso.add(this.coreMesh);
    for (const ang of [-0.6, 0.6]) {
      const vein = new THREE2.Mesh(new THREE2.BoxGeometry(0.07, 0.72, 0.08), this.runeMat);
      vein.position.set(ang * 0.9, 1.28, -0.95);
      vein.rotation.z = ang;
      this.torso.add(vein);
    }
    for (const ry of [0.95, 1.45, 1.92]) {
      const backRune = new THREE2.Mesh(new THREE2.OctahedronGeometry(0.16, 0), this.runeMat);
      backRune.position.set(0, ry, 0.92);
      this.torso.add(backRune);
    }
    this.headGroup.position.set(0, 2.38, -0.15);
    this.torso.add(this.headGroup);
    const cranium = new THREE2.Mesh(new THREE2.CylinderGeometry(0.58, 0.68, 1.05, 8), stoneMat);
    cranium.position.y = 0.42;
    cranium.castShadow = true;
    this.headGroup.add(cranium);
    const brow = new THREE2.Mesh(new THREE2.BoxGeometry(1.16, 0.24, 0.44), darkStoneMat);
    brow.position.set(0, 0.62, -0.46);
    this.headGroup.add(brow);
    const jaw = new THREE2.Mesh(new THREE2.BoxGeometry(0.92, 0.28, 0.42), darkStoneMat);
    jaw.position.set(0, 0.06, -0.42);
    this.headGroup.add(jaw);
    for (const sx of [-0.26, 0.26]) {
      const eye = new THREE2.Mesh(new THREE2.BoxGeometry(0.28, 0.14, 0.14), this.runeMat);
      eye.position.set(sx, 0.46, -0.58);
      eye.rotation.z = sx > 0 ? 0.16 : -0.16;
      this.headGroup.add(eye);
      const templeGlow = new THREE2.Mesh(new THREE2.BoxGeometry(0.12, 0.11, 0.36), this.runeMat);
      templeGlow.position.set(sx > 0 ? 0.54 : -0.54, 0.46, -0.34);
      this.headGroup.add(templeGlow);
    }
    const crownBand = new THREE2.Mesh(new THREE2.CylinderGeometry(0.64, 0.62, 0.18, 8), armorTrimMat);
    crownBand.position.y = 0.88;
    this.headGroup.add(crownBand);
    for (const sx of [-0.46, 0.46]) {
      const horn = new THREE2.Mesh(new THREE2.ConeGeometry(0.18, 0.78, 6), stoneMat);
      horn.position.set(sx, 1.26, -0.02);
      horn.rotation.z = sx > 0 ? -0.28 : 0.28;
      horn.castShadow = true;
      this.headGroup.add(horn);
    }
    const centerCrest = new THREE2.Mesh(new THREE2.OctahedronGeometry(0.22, 0), this.runeMat);
    centerCrest.position.set(0, 1.05, -0.52);
    this.headGroup.add(centerCrest);
    this.eyeLight = new THREE2.PointLight(16758832, 8, 14);
    this.eyeLight.position.set(0, 0.5, -1.05);
    this.headGroup.add(this.eyeLight);
    this.leftArm.position.set(-1.62, 1.85, 0);
    this.rightArm.position.set(1.62, 1.85, 0);
    this.torso.add(this.leftArm, this.rightArm);
    const armPairs = [
      [this.leftArm, this.leftForearm, -1],
      [this.rightArm, this.rightForearm, 1]
    ];
    for (const [shoulder, forearmPivot, side] of armPairs) {
      const pauldron = new THREE2.Mesh(new THREE2.DodecahedronGeometry(0.58, 1), stoneMat);
      pauldron.scale.set(1.15, 0.9, 1.1);
      pauldron.castShadow = true;
      shoulder.add(pauldron);
      const pauldronTrim = new THREE2.Mesh(new THREE2.TorusGeometry(0.5, 0.07, 6, 12), armorTrimMat);
      pauldronTrim.rotation.x = Math.PI / 2;
      pauldronTrim.position.y = -0.12;
      shoulder.add(pauldronTrim);
      const upperArm = new THREE2.Mesh(new THREE2.CylinderGeometry(0.34, 0.28, 0.95, 8), darkStoneMat);
      upperArm.position.y = -0.58;
      upperArm.castShadow = true;
      shoulder.add(upperArm);
      forearmPivot.position.set(0, -1.05, 0);
      shoulder.add(forearmPivot);
      const bracer = new THREE2.Mesh(new THREE2.CylinderGeometry(0.38, 0.46, 1.02, 8), stoneMat);
      bracer.position.y = -0.48;
      bracer.castShadow = true;
      forearmPivot.add(bracer);
      const fist = new THREE2.Mesh(new THREE2.DodecahedronGeometry(0.48, 0), darkStoneMat);
      fist.scale.set(1.05, 0.95, 1.15);
      fist.position.set(side * 0.04, -1.08, -0.06);
      fist.castShadow = true;
      forearmPivot.add(fist);
      const fistRune = new THREE2.Mesh(new THREE2.BoxGeometry(0.46, 0.16, 0.56), this.runeMat);
      fistRune.position.set(side * 0.04, -1.02, -0.14);
      forearmPivot.add(fistRune);
    }
  }
  update(dt, mode, onStomp, headTurnY = 0) {
    const prevSin = Math.sin(this.animTime);
    const rate = mode === "chase" ? 7.2 : mode === "lunge" ? 9.5 : 2.5;
    this.animTime += dt * rate;
    const s = Math.sin(this.animTime);
    const c = Math.cos(this.animTime);
    if (mode === "chase" && onStomp) {
      if (prevSin < 0 && s >= 0) {
        onStomp(-1);
      } else if (prevSin > 0 && s <= 0) {
        onStomp(1);
      }
    }
    if (mode === "chase") {
      this.torso.position.y = 1.55 + Math.abs(c) * 0.28;
      this.torso.rotation.x = 0.26 + Math.abs(c) * 0.05;
      this.torso.rotation.z = s * 0.08;
      this.torso.rotation.y = s * 0.14;
      this.headGroup.rotation.x = -0.18;
      this.headGroup.rotation.y = headTurnY;
      this.leftLeg.rotation.x = s * 0.78;
      this.rightLeg.rotation.x = -s * 0.78;
      this.leftArm.rotation.x = -s * 0.92 - 0.38;
      this.rightArm.rotation.x = s * 0.92 - 0.38;
      this.leftForearm.rotation.x = -0.58 + Math.max(0, -s) * 0.24;
      this.rightForearm.rotation.x = -0.58 + Math.max(0, s) * 0.24;
    } else if (mode === "awaken") {
      this.torso.position.y = 1.55 + Math.sin(this.animTime * 2) * 0.12;
      this.torso.rotation.x = -0.12;
      this.torso.rotation.z = 0;
      this.torso.rotation.y = 0;
      this.headGroup.rotation.x = -0.15;
      this.headGroup.rotation.y = 0;
      this.leftArm.rotation.x = -1.75 + Math.sin(this.animTime) * 0.22;
      this.rightArm.rotation.x = -1.75 - Math.sin(this.animTime) * 0.22;
      this.leftForearm.rotation.x = -0.45;
      this.rightForearm.rotation.x = -0.45;
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
    } else if (mode === "lunge") {
      this.torso.position.y = 1.48 + Math.sin(this.animTime * 1.4) * 0.08;
      this.torso.rotation.x = 0.44;
      this.torso.rotation.z = 0;
      this.torso.rotation.y = 0;
      this.headGroup.rotation.x = -0.25;
      this.headGroup.rotation.y = 0;
      this.leftArm.rotation.x = -1.45 + Math.sin(this.animTime) * 0.18;
      this.rightArm.rotation.x = -1.45 - Math.sin(this.animTime) * 0.18;
      this.leftForearm.rotation.x = -0.25;
      this.rightForearm.rotation.x = -0.25;
      this.leftLeg.rotation.x = 0.25;
      this.rightLeg.rotation.x = -0.25;
    } else {
      this.torso.position.y = 1.55 + Math.sin(this.animTime) * 0.07;
      this.torso.rotation.set(0, 0, 0);
      this.headGroup.rotation.set(0, 0, 0);
      this.leftArm.rotation.x = 0.08;
      this.rightArm.rotation.x = 0.08;
      this.leftForearm.rotation.x = -0.25;
      this.rightForearm.rotation.x = -0.25;
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
    }
    const pulse = 2.4 + Math.sin(this.animTime * 3.2) * 0.75;
    this.runeMat.emissiveIntensity = pulse;
    this.coreMesh.rotation.y += dt * 1.6;
    this.eyeLight.intensity = 7.5 + Math.sin(this.animTime * 3.2) * 2.2;
  }
  setOpacity(alpha) {
    const clamped = Math.max(0.05, Math.min(1, alpha));
    if (Math.abs(clamped - this.currentOpacity) < 5e-3) {
      this.root.visible = true;
      this.eyeLight.visible = clamped > 0.15;
      return;
    }
    this.currentOpacity = clamped;
    const isTransparent = clamped < 0.99;
    for (const mat of this.materials) {
      if (mat.transparent !== isTransparent) {
        mat.transparent = isTransparent;
        mat.depthWrite = !isTransparent;
        mat.needsUpdate = true;
      }
      mat.opacity = clamped;
    }
    this.eyeLight.visible = clamped > 0.15;
    this.root.visible = true;
  }
  getOpacity() {
    return this.currentOpacity;
  }
  getWorldBounds(target) {
    const pos = this.root.position;
    target.min.set(pos.x - 2.1, pos.y, pos.z - 1.35);
    target.max.set(pos.x + 2.1, pos.y + 5.3, pos.z + 1.35);
    return target;
  }
  getCoreBounds(target) {
    const pos = this.root.position;
    target.min.set(pos.x - 1.25, pos.y + 0.4, pos.z - 0.95);
    target.max.set(pos.x + 1.25, pos.y + 4.8, pos.z + 0.95);
    return target;
  }
};

// src/i18n.ts
var EN = {
  title: "JUNGLE ESCAPE 3D",
  subtitle: "Outrun the Awakened Stone Guardian",
  play: "PLAY",
  shop: "Shop",
  daily: "Daily",
  missions: "Missions",
  leaderboard: "Ranks",
  settings: "Settings",
  howto: "How to Play",
  skip: "SKIP",
  skip_tutorial: "Skip Tutorial",
  pause: "Paused",
  resume: "Resume",
  restart: "Restart",
  main_menu: "Main Menu",
  play_again: "Play Again",
  revive: "Revive (5 \u{1F48E})",
  revive_used: "Revive Used",
  share_score: "Share Score",
  copied_share: "Score copied to clipboard!",
  game_over: "CAUGHT BY THE GUARDIAN!",
  new_record: "NEW RECORD!",
  score: "Score",
  best: "Best",
  distance: "Distance",
  coins: "Coins",
  diamonds: "Diamonds",
  close: "Close",
  characters: "Characters",
  upgrades: "Upgrades",
  equip: "Equip",
  equipped: "Equipped",
  buy: "Buy",
  maxed: "MAX",
  level: "Lv.",
  claim: "Claim",
  claimed: "Claimed",
  day: "Day",
  completed: "Completed",
  no_runs: "No runs recorded yet. Hit PLAY to set your first record!",
  local_top_10: "Local Top 10 Runs",
  // Settings
  music_vol: "Music Volume",
  sfx_vol: "SFX Volume",
  mute_all: "Mute Audio",
  graphics: "Graphics Quality",
  low: "Low",
  medium: "Medium",
  high: "High",
  camera_shake: "Camera Shake",
  fullscreen: "Fullscreen",
  sensitivity: "Swipe Sensitivity",
  language: "Language",
  reset_progress: "Reset Progress",
  reset_confirm: "Tap again to confirm reset",
  on: "ON",
  off: "OFF",
  // Characters
  char_alex: "Alex",
  char_alex_desc: "Default Explorer",
  char_maya: "Maya",
  char_maya_desc: "Jungle Adventurer",
  char_arjun: "Arjun",
  char_arjun_desc: "Temple Explorer",
  char_shadow: "Shadow",
  char_shadow_desc: "Mystery Runner",
  char_golden_guardian: "Golden Guardian",
  char_golden_guardian_desc: "Legendary Explorer",
  char_jungle_king: "Jungle King",
  char_jungle_king_desc: "Ultimate Explorer",
  // Upgrades
  upg_magnet_duration: "Coin Magnet Duration",
  upg_shield_strength: "Shield Strength",
  upg_multiplier_duration: "Multiplier Duration",
  upg_start_boost: "Starting Speed Boost",
  upg_double_coin_duration: "Double Coin Duration",
  // Biomes
  biome_tropical_jungle: "Tropical Jungle",
  biome_ancient_temple: "Ancient Temple",
  biome_waterfall_valley: "Waterfall Valley",
  biome_dark_cave: "Dark Mystery Cave",
  biome_forgotten_ruins: "Forgotten Ruins",
  biome_night_jungle: "Night Jungle",
  // Power-ups
  pu_magnet: "Coin Magnet",
  pu_shield: "Shield",
  pu_speed: "Speed Boost",
  pu_double_coins: "2x Coins",
  pu_multiplier: "2x Score",
  pu_super_jump: "Super Jump",
  // Missions
  m_coins_100: "Collect 100 Coins",
  m_dist_500: "Run 500 Meters",
  m_jump_20: "Jump over 20 Obstacles",
  m_slide_10: "Slide under 10 Obstacles",
  m_diamonds_5: "Collect 5 Diamonds",
  m_survive_180: "Survive for 3 Minutes",
  m_score_10000: "Reach a Score of 10,000",
  m_powerups_3: "Activate 3 Power-Ups",
  m_unlock_char: "Unlock a New Character",
  // Daily Rewards
  day_1_reward: "100 Coins",
  day_2_reward: "250 Coins",
  day_3_reward: "5 Diamonds",
  day_4_reward: "500 Coins",
  day_5_reward: "Mystery Reward",
  day_6_reward: "1,000 Coins",
  day_7_reward: "Royal Treasure",
  // Cinematic Captions
  cin_1: "Deep within the uncharted emerald jungle...",
  cin_2: "Explorer Alex approaches the forgotten Sun Temple.",
  cin_3: "Inside lies the legendary Golden Sun Artifact!",
  cin_4: "Alex claims the relic\u2014triggering an ancient seal!",
  cin_5: "The Ancient Stone Guardian awakens!",
  cin_6: "RUN! Escape the temple before it catches you!",
  // Tutorial
  tut_left: "Move LEFT: Press A / Left Arrow or Swipe Left",
  tut_right: "Move RIGHT: Press D / Right Arrow or Swipe Right",
  tut_jump: "JUMP over obstacles: Press W / Up / Space or Swipe Up",
  tut_slide: "SLIDE under branches: Press S / Down or Swipe Down",
  tut_coins: "Collect Gold Coins, Blue Diamonds & Glowing Power-Ups!",
  tut_done: "Great! Watch out for the Stone Guardian!",
  // Toasts
  near_miss: "CLOSE CALL! +",
  mission_done: "MISSION COMPLETE!",
  shield_saved: "SHIELD SAVED YOU!",
  stumble_warn: "GUARDIAN CLOSING IN!",
  // How to Play
  howto_desktop: "Desktop: A/D or Left/Right to switch lanes \u2022 W/Up/Space to Jump \u2022 S/Down to Slide \u2022 Esc to Pause",
  howto_mobile: "Mobile: Swipe Left/Right to change lanes \u2022 Swipe Up to Jump \u2022 Swipe Down to Slide",
  howto_tips: "Dodging obstacles closely grants Near-Miss bonus points and builds your Combo! Grab Power-Ups like Coin Magnet, Shield, and Speed Boost to survive longer."
};
var HI = {
  title: "\u091C\u0902\u0917\u0932 \u090F\u0938\u094D\u0915\u0947\u092A 3D",
  subtitle: "\u091C\u093E\u0917\u0943\u0924 \u092A\u0924\u094D\u0925\u0930 \u0915\u0947 \u0930\u0915\u094D\u0937\u0915 \u0938\u0947 \u092D\u093E\u0917\u094B",
  play: "\u0916\u0947\u0932\u0947\u0902",
  shop: "\u0926\u0941\u0915\u093E\u0928",
  daily: "\u0926\u0948\u0928\u093F\u0915",
  missions: "\u092E\u093F\u0936\u0928",
  leaderboard: "\u0932\u0940\u0921\u0930\u092C\u094B\u0930\u094D\u0921",
  settings: "\u0938\u0947\u091F\u093F\u0902\u0917\u094D\u0938",
  howto: "\u0915\u0948\u0938\u0947 \u0916\u0947\u0932\u0947\u0902",
  skip: "\u091B\u094B\u0921\u093C\u0947\u0902",
  skip_tutorial: "\u091F\u094D\u092F\u0942\u091F\u094B\u0930\u093F\u092F\u0932 \u091B\u094B\u0921\u093C\u0947\u0902",
  pause: "\u0930\u0941\u0915\u093E \u0939\u0941\u0906",
  resume: "\u091C\u093E\u0930\u0940 \u0930\u0916\u0947\u0902",
  restart: "\u092B\u093F\u0930 \u0938\u0947 \u0936\u0941\u0930\u0942",
  main_menu: "\u092E\u0941\u0916\u094D\u092F \u092E\u0947\u0928\u0942",
  play_again: "\u092B\u093F\u0930 \u0938\u0947 \u0916\u0947\u0932\u0947\u0902",
  revive: "\u092A\u0941\u0928\u0930\u094D\u091C\u0940\u0935\u093F\u0924 (5 \u{1F48E})",
  revive_used: "\u0909\u092A\u092F\u094B\u0917 \u0939\u094B \u091A\u0941\u0915\u093E",
  share_score: "\u0938\u094D\u0915\u094B\u0930 \u0938\u093E\u091D\u093E \u0915\u0930\u0947\u0902",
  copied_share: "\u0938\u094D\u0915\u094B\u0930 \u0915\u0949\u092A\u0940 \u0939\u094B \u0917\u092F\u093E!",
  game_over: "\u0930\u0915\u094D\u0937\u0915 \u0928\u0947 \u092A\u0915\u0921\u093C \u0932\u093F\u092F\u093E!",
  new_record: "\u0928\u092F\u093E \u0930\u093F\u0915\u0949\u0930\u094D\u0921!",
  score: "\u0938\u094D\u0915\u094B\u0930",
  best: "\u0938\u0930\u094D\u0935\u0936\u094D\u0930\u0947\u0937\u094D\u0920",
  distance: "\u0926\u0942\u0930\u0940",
  coins: "\u0938\u093F\u0915\u094D\u0915\u0947",
  diamonds: "\u0939\u0940\u0930\u0947",
  close: "\u092C\u0902\u0926 \u0915\u0930\u0947\u0902",
  characters: "\u092A\u093E\u0924\u094D\u0930",
  upgrades: "\u0905\u092A\u0917\u094D\u0930\u0947\u0921",
  equip: "\u091A\u0941\u0928\u0947\u0902",
  equipped: "\u091A\u0941\u0928\u093E \u0939\u0941\u0906",
  buy: "\u0916\u0930\u0940\u0926\u0947\u0902",
  maxed: "\u092A\u0942\u0930\u094D\u0923",
  level: "\u0938\u094D\u0924\u0930",
  claim: "\u092A\u094D\u0930\u093E\u092A\u094D\u0924 \u0915\u0930\u0947\u0902",
  claimed: "\u092A\u094D\u0930\u093E\u092A\u094D\u0924",
  day: "\u0926\u093F\u0928",
  completed: "\u092A\u0942\u0930\u094D\u0923",
  no_runs: "\u0905\u092D\u0940 \u0915\u094B\u0908 \u0930\u093F\u0915\u0949\u0930\u094D\u0921 \u0928\u0939\u0940\u0902 \u0939\u0948\u0964 \u092A\u0939\u0932\u093E \u0930\u093F\u0915\u0949\u0930\u094D\u0921 \u092C\u0928\u093E\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0916\u0947\u0932\u0947\u0902!",
  local_top_10: "\u0936\u0940\u0930\u094D\u0937 10 \u0938\u094D\u0925\u093E\u0928\u0940\u092F \u0938\u094D\u0915\u094B\u0930",
  music_vol: "\u0938\u0902\u0917\u0940\u0924 \u0906\u0935\u093E\u091C\u093C",
  sfx_vol: "\u0927\u094D\u0935\u0928\u093F \u092A\u094D\u0930\u092D\u093E\u0935",
  mute_all: "\u092E\u094D\u092F\u0942\u091F \u0915\u0930\u0947\u0902",
  graphics: "\u0917\u094D\u0930\u093E\u092B\u093F\u0915\u094D\u0938 \u0917\u0941\u0923\u0935\u0924\u094D\u0924\u093E",
  low: "\u0915\u092E",
  medium: "\u092E\u0927\u094D\u092F\u092E",
  high: "\u0909\u091A\u094D\u091A",
  camera_shake: "\u0915\u0948\u092E\u0930\u093E \u0936\u0947\u0915",
  fullscreen: "\u092B\u0941\u0932\u0938\u094D\u0915\u094D\u0930\u0940\u0928",
  sensitivity: "\u0938\u094D\u0935\u093E\u0907\u092A \u0938\u0902\u0935\u0947\u0926\u0928\u0936\u0940\u0932\u0924\u093E",
  language: "\u092D\u093E\u0937\u093E",
  reset_progress: "\u092A\u094D\u0930\u0917\u0924\u093F \u0930\u0940\u0938\u0947\u091F \u0915\u0930\u0947\u0902",
  reset_confirm: "\u092A\u0941\u0937\u094D\u091F\u093F \u0915\u0947 \u0932\u093F\u090F \u092B\u093F\u0930 \u0926\u092C\u093E\u090F\u0901",
  on: "\u091A\u093E\u0932\u0942",
  off: "\u092C\u0902\u0926",
  char_alex: "\u090F\u0932\u0947\u0915\u094D\u0938",
  char_alex_desc: "\u092E\u0941\u0916\u094D\u092F \u0916\u094B\u091C\u0915\u0930\u094D\u0924\u093E",
  char_maya: "\u092E\u093E\u092F\u093E",
  char_maya_desc: "\u091C\u0902\u0917\u0932 \u0938\u093E\u0939\u0938\u0940",
  char_arjun: "\u0905\u0930\u094D\u091C\u0941\u0928",
  char_arjun_desc: "\u092E\u0902\u0926\u093F\u0930 \u0916\u094B\u091C\u0915\u0930\u094D\u0924\u093E",
  char_shadow: "\u0936\u0948\u0921\u094B",
  char_shadow_desc: "\u0930\u0939\u0938\u094D\u092F\u092E\u092F \u0927\u093E\u0935\u0915",
  char_golden_guardian: "\u0938\u094D\u0935\u0930\u094D\u0923 \u0930\u0915\u094D\u0937\u0915",
  char_golden_guardian_desc: "\u092E\u0939\u093E\u0928 \u092A\u093E\u0924\u094D\u0930",
  char_jungle_king: "\u091C\u0902\u0917\u0932 \u0915\u093F\u0902\u0917",
  char_jungle_king_desc: "\u0938\u0930\u094D\u0935\u094B\u091A\u094D\u091A \u092A\u093E\u0924\u094D\u0930",
  upg_magnet_duration: "\u0915\u0949\u0907\u0928 \u092E\u0948\u0917\u094D\u0928\u0947\u091F \u0938\u092E\u092F",
  upg_shield_strength: "\u0936\u0940\u0932\u094D\u0921 \u0936\u0915\u094D\u0924\u093F",
  upg_multiplier_duration: "\u0938\u094D\u0915\u094B\u0930 \u0917\u0941\u0923\u0915 \u0938\u092E\u092F",
  upg_start_boost: "\u092A\u094D\u0930\u093E\u0930\u0902\u092D\u093F\u0915 \u0938\u094D\u092A\u0940\u0921 \u092C\u0942\u0938\u094D\u091F",
  upg_double_coin_duration: "\u0921\u092C\u0932 \u0915\u0949\u0907\u0928 \u0938\u092E\u092F",
  biome_tropical_jungle: "\u0909\u0937\u094D\u0923\u0915\u091F\u093F\u092C\u0902\u0927\u0940\u092F \u091C\u0902\u0917\u0932",
  biome_ancient_temple: "\u092A\u094D\u0930\u093E\u091A\u0940\u0928 \u092E\u0902\u0926\u093F\u0930",
  biome_waterfall_valley: "\u091D\u0930\u0928\u093E \u0918\u093E\u091F\u0940",
  biome_dark_cave: "\u0930\u0939\u0938\u094D\u092F\u092E\u092F \u0917\u0941\u092B\u093E",
  biome_forgotten_ruins: "\u092D\u0942\u0932\u0947 \u0939\u0941\u090F \u0916\u0902\u0921\u0939\u0930",
  biome_night_jungle: "\u0930\u093E\u0924\u094D\u0930\u093F \u091C\u0902\u0917\u0932",
  pu_magnet: "\u0915\u0949\u0907\u0928 \u092E\u0948\u0917\u094D\u0928\u0947\u091F",
  pu_shield: "\u0930\u0915\u094D\u0937\u093E \u0915\u0935\u091A",
  pu_speed: "\u0938\u094D\u092A\u0940\u0921 \u092C\u0942\u0938\u094D\u091F",
  pu_double_coins: "2x \u0938\u093F\u0915\u094D\u0915\u0947",
  pu_multiplier: "2x \u0938\u094D\u0915\u094B\u0930",
  pu_super_jump: "\u0938\u0941\u092A\u0930 \u091C\u0902\u092A",
  m_coins_100: "100 \u0938\u093F\u0915\u094D\u0915\u0947 \u0907\u0915\u091F\u094D\u0920\u093E \u0915\u0930\u0947\u0902",
  m_dist_500: "500 \u092E\u0940\u091F\u0930 \u0926\u094C\u0921\u093C\u0947\u0902",
  m_jump_20: "20 \u092C\u093E\u0927\u093E\u0913\u0902 \u092A\u0930 \u0915\u0942\u0926\u0947\u0902",
  m_slide_10: "10 \u092C\u093E\u0927\u093E\u0913\u0902 \u0915\u0947 \u0928\u0940\u091A\u0947 \u0938\u094D\u0932\u093E\u0907\u0921 \u0915\u0930\u0947\u0902",
  m_diamonds_5: "5 \u0939\u0940\u0930\u0947 \u0907\u0915\u091F\u094D\u0920\u093E \u0915\u0930\u0947\u0902",
  m_survive_180: "3 \u092E\u093F\u0928\u091F \u091C\u0940\u0935\u093F\u0924 \u0930\u0939\u0947\u0902",
  m_score_10000: "10,000 \u0938\u094D\u0915\u094B\u0930 \u0924\u0915 \u092A\u0939\u0941\u0901\u091A\u0947\u0902",
  m_powerups_3: "3 \u092A\u093E\u0935\u0930-\u0905\u092A \u0909\u092A\u092F\u094B\u0917 \u0915\u0930\u0947\u0902",
  m_unlock_char: "\u0928\u092F\u093E \u092A\u093E\u0924\u094D\u0930 \u0905\u0928\u0932\u0949\u0915 \u0915\u0930\u0947\u0902",
  day_1_reward: "100 \u0938\u093F\u0915\u094D\u0915\u0947",
  day_2_reward: "250 \u0938\u093F\u0915\u094D\u0915\u0947",
  day_3_reward: "5 \u0939\u0940\u0930\u0947",
  day_4_reward: "500 \u0938\u093F\u0915\u094D\u0915\u0947",
  day_5_reward: "\u0930\u0939\u0938\u094D\u092F \u0907\u0928\u093E\u092E",
  day_6_reward: "1,000 \u0938\u093F\u0915\u094D\u0915\u0947",
  day_7_reward: "\u0936\u093E\u0939\u0940 \u0916\u091C\u093E\u0928\u093E",
  cin_1: "\u0918\u0928\u0947 \u0930\u0939\u0938\u094D\u092F\u092E\u092F \u0939\u0930\u0947 \u091C\u0902\u0917\u0932 \u0915\u0947 \u092D\u0940\u0924\u0930...",
  cin_2: "\u090F\u0932\u0947\u0915\u094D\u0938 \u092A\u094D\u0930\u093E\u091A\u0940\u0928 \u0938\u0942\u0930\u094D\u092F \u092E\u0902\u0926\u093F\u0930 \u0915\u0940 \u0913\u0930 \u092C\u0922\u093C\u0924\u093E \u0939\u0948\u0964",
  cin_3: "\u0905\u0902\u0926\u0930 \u091A\u092E\u0915\u0924\u093E \u0939\u0941\u0906 \u0938\u094D\u0935\u0930\u094D\u0923 \u0938\u0942\u0930\u094D\u092F \u0905\u0935\u0936\u0947\u0937 \u0939\u0948!",
  cin_4: "\u090F\u0932\u0947\u0915\u094D\u0938 \u0905\u0935\u0936\u0947\u0937 \u0909\u0920\u093E\u0924\u093E \u0939\u0948\u2014\u092A\u094D\u0930\u093E\u091A\u0940\u0928 \u091C\u093E\u0932 \u091C\u093E\u0917 \u0909\u0920\u0924\u093E \u0939\u0948!",
  cin_5: "\u0935\u093F\u0936\u093E\u0932 \u092A\u0924\u094D\u0925\u0930 \u0915\u093E \u0930\u0915\u094D\u0937\u0915 \u091C\u093E\u0917 \u0909\u0920\u093E \u0939\u0948!",
  cin_6: "\u092D\u093E\u0917\u094B! \u0930\u0915\u094D\u0937\u0915 \u0938\u0947 \u092A\u0939\u0932\u0947 \u091C\u0902\u0917\u0932 \u0938\u0947 \u092C\u093E\u0939\u0930 \u0928\u093F\u0915\u0932\u094B!",
  tut_left: "\u092C\u093E\u090F\u0901 \u091C\u093E\u090F\u0901: A / \u092C\u093E\u092F\u093E\u0901 \u0924\u0940\u0930 \u0926\u092C\u093E\u090F\u0901 \u092F\u093E \u092C\u093E\u090F\u0901 \u0938\u094D\u0935\u093E\u0907\u092A \u0915\u0930\u0947\u0902",
  tut_right: "\u0926\u093E\u090F\u0901 \u091C\u093E\u090F\u0901: D / \u0926\u093E\u092F\u093E\u0901 \u0924\u0940\u0930 \u0926\u092C\u093E\u090F\u0901 \u092F\u093E \u0926\u093E\u090F\u0901 \u0938\u094D\u0935\u093E\u0907\u092A \u0915\u0930\u0947\u0902",
  tut_jump: "\u0915\u0942\u0926\u0947\u0902: W / \u090A\u092A\u0930 / Space \u0926\u092C\u093E\u090F\u0901 \u092F\u093E \u090A\u092A\u0930 \u0938\u094D\u0935\u093E\u0907\u092A \u0915\u0930\u0947\u0902",
  tut_slide: "\u0938\u094D\u0932\u093E\u0907\u0921 \u0915\u0930\u0947\u0902: S / \u0928\u0940\u091A\u0947 \u0926\u092C\u093E\u090F\u0901 \u092F\u093E \u0928\u0940\u091A\u0947 \u0938\u094D\u0935\u093E\u0907\u092A \u0915\u0930\u0947\u0902",
  tut_coins: "\u0938\u094B\u0928\u0947 \u0915\u0947 \u0938\u093F\u0915\u094D\u0915\u0947, \u0939\u0940\u0930\u0947 \u0914\u0930 \u092A\u093E\u0935\u0930-\u0905\u092A \u0907\u0915\u091F\u094D\u0920\u093E \u0915\u0930\u0947\u0902!",
  tut_done: "\u092C\u0922\u093C\u093F\u092F\u093E! \u0905\u092C \u092A\u0924\u094D\u0925\u0930 \u0915\u0947 \u0930\u0915\u094D\u0937\u0915 \u0938\u0947 \u092C\u091A\u0915\u0930 \u092D\u093E\u0917\u094B!",
  near_miss: "\u092C\u093E\u0932-\u092C\u093E\u0932 \u092C\u091A\u0947! +",
  mission_done: "\u092E\u093F\u0936\u0928 \u092A\u0942\u0930\u094D\u0923!",
  shield_saved: "\u0915\u0935\u091A \u0928\u0947 \u092C\u091A\u093E\u092F\u093E!",
  stumble_warn: "\u0930\u0915\u094D\u0937\u0915 \u0915\u0930\u0940\u092C \u0906 \u0930\u0939\u093E \u0939\u0948!",
  howto_desktop: "\u0921\u0947\u0938\u094D\u0915\u091F\u0949\u092A: A/D \u092F\u093E \u0924\u0940\u0930 \u0938\u0947 \u0932\u0947\u0928 \u092C\u0926\u0932\u0947\u0902 \u2022 W/Up/Space \u0938\u0947 \u0915\u0942\u0926\u0947\u0902 \u2022 S/Down \u0938\u0947 \u0938\u094D\u0932\u093E\u0907\u0921 \u0915\u0930\u0947\u0902 \u2022 Esc \u0938\u0947 \u0930\u094B\u0915\u0947\u0902",
  howto_mobile: "\u092E\u094B\u092C\u093E\u0907\u0932: \u092C\u093E\u090F\u0901/\u0926\u093E\u090F\u0901 \u0938\u094D\u0935\u093E\u0907\u092A \u0938\u0947 \u0932\u0947\u0928 \u092C\u0926\u0932\u0947\u0902 \u2022 \u090A\u092A\u0930 \u0938\u094D\u0935\u093E\u0907\u092A \u0938\u0947 \u0915\u0942\u0926\u0947\u0902 \u2022 \u0928\u0940\u091A\u0947 \u0938\u094D\u0935\u093E\u0907\u092A \u0938\u0947 \u0938\u094D\u0932\u093E\u0907\u0921 \u0915\u0930\u0947\u0902",
  howto_tips: "\u092C\u093E\u0927\u093E\u0913\u0902 \u0915\u0947 \u0915\u0930\u0940\u092C \u0938\u0947 \u0928\u093F\u0915\u0932\u0928\u0947 \u092A\u0930 \u092C\u094B\u0928\u0938 \u0905\u0902\u0915 \u092E\u093F\u0932\u0924\u0947 \u0939\u0948\u0902! \u092E\u0948\u0917\u094D\u0928\u0947\u091F, \u0936\u0940\u0932\u094D\u0921 \u0914\u0930 \u0938\u094D\u092A\u0940\u0921 \u092C\u0942\u0938\u094D\u091F \u0915\u093E \u0909\u092A\u092F\u094B\u0917 \u0915\u0930\u0947\u0902\u0964"
};
var currentLang = "en";
function setLanguage(lang) {
  currentLang = lang;
}
function t(key) {
  const dict = currentLang === "hi" ? HI : EN;
  return dict[key] ?? EN[key] ?? key;
}

// src/world/WorldManager.ts
import * as THREE4 from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// src/world/SceneryFactory.ts
import * as THREE3 from "three";
var SceneryFactory = class {
  mats;
  // Shared geometries for zero-allocation instancing across track segments
  leafClusterGeo = new THREE3.IcosahedronGeometry(1, 1);
  bushGeo = new THREE3.DodecahedronGeometry(0.85, 1);
  fernBladeGeo;
  palmFrondGeo;
  flowerGeo = new THREE3.OctahedronGeometry(0.18, 0);
  rockGeo = new THREE3.DodecahedronGeometry(0.9, 1);
  vineGeo = new THREE3.CylinderGeometry(0.035, 0.025, 1, 5);
  rootGeo = new THREE3.CylinderGeometry(0.14, 0.24, 1.8, 6);
  constructor(barkTex, cliffTex, stoneMat, goldMat, woodMat) {
    this.mats = {
      bark: new THREE3.MeshStandardMaterial({
        map: barkTex,
        color: 10914155,
        roughness: 0.9,
        metalness: 0.02
      }),
      foliageDark: new THREE3.MeshStandardMaterial({
        color: 1462822,
        roughness: 0.82
      }),
      foliageMid: new THREE3.MeshStandardMaterial({
        color: 2456116,
        roughness: 0.78
      }),
      foliageBright: new THREE3.MeshStandardMaterial({
        color: 4563772,
        roughness: 0.72
      }),
      foliageNight: new THREE3.MeshStandardMaterial({
        color: 1595205,
        emissive: 1222782,
        emissiveIntensity: 0.45,
        roughness: 0.68
      }),
      fernMat: new THREE3.MeshStandardMaterial({
        color: 3050552,
        roughness: 0.76,
        side: THREE3.DoubleSide
      }),
      vineMat: new THREE3.MeshStandardMaterial({
        color: 2977324,
        roughness: 0.85
      }),
      flowerMats: [
        new THREE3.MeshStandardMaterial({ color: 16731998, emissive: 6032404, emissiveIntensity: 0.35, roughness: 0.5 }),
        new THREE3.MeshStandardMaterial({ color: 16762939, emissive: 7029504, emissiveIntensity: 0.3, roughness: 0.5 }),
        new THREE3.MeshStandardMaterial({ color: 15100927, emissive: 5378662, emissiveIntensity: 0.35, roughness: 0.5 })
      ],
      mossRock: new THREE3.MeshStandardMaterial({
        map: cliffTex,
        color: 8161912,
        roughness: 0.9
      }),
      cliffMat: new THREE3.MeshStandardMaterial({
        map: cliffTex,
        color: 9344648,
        roughness: 0.92
      }),
      stoneMat,
      goldMat,
      woodMat,
      fireMat: new THREE3.MeshBasicMaterial({
        color: 16758579
      }),
      waterfallMat: new THREE3.MeshBasicMaterial({
        color: 12384255,
        transparent: true,
        opacity: 0.78,
        side: THREE3.DoubleSide
      }),
      mistMat: new THREE3.MeshBasicMaterial({
        color: 15268863,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      })
    };
    this.fernBladeGeo = this.createCurvedFrondGeometry(0.42, 1.45, 0.38, 5);
    this.palmFrondGeo = this.createCurvedFrondGeometry(0.75, 3.1, 0.95, 7);
  }
  createCurvedFrondGeometry(width, length, droop, segments) {
    const geo = new THREE3.PlaneGeometry(width, length, 2, segments);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const t2 = Math.max(0, Math.min(1, (y + length / 2) / length));
      const widthScale = Math.sin(Math.pow(t2, 0.65) * Math.PI) * 1.12;
      const nx = x * Math.max(0.05, widthScale);
      const archZ = Math.sin(t2 * Math.PI * 0.85) * droop * 0.48 - t2 * t2 * droop;
      const crease = Math.abs(nx) * 0.16;
      pos.setXYZ(i, nx, t2 * length, archZ - crease);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  /**
   * Creates a soft radial glow texture for fireflies, dust motes, and sunbeams
   */
  static createSoftParticleTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.35, "rgba(255, 252, 225, 0.85)");
    grad.addColorStop(0.7, "rgba(255, 235, 170, 0.25)");
    grad.addColorStop(1, "rgba(255, 220, 140, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE3.CanvasTexture(c);
    tex.colorSpace = THREE3.SRGBColorSpace;
    return tex;
  }
  /**
   * Builds a rich atmospheric sky dome with warm golden-hour horizon gradient and glowing sun
   */
  createSkyDome() {
    const uniforms = {
      uTopColor: { value: new THREE3.Color(2985940) },
      uMidColor: { value: new THREE3.Color(8180200) },
      uHorizonColor: { value: new THREE3.Color(16768934) },
      uSunDir: { value: new THREE3.Vector3(0.32, 0.3, -0.9).normalize() },
      uSunColor: { value: new THREE3.Color(16773572) },
      uSunIntensity: { value: 1 }
    };
    const mat = new THREE3.ShaderMaterial({
      uniforms,
      side: THREE3.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunIntensity;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.24, 0.78, h));
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float sunGlow = pow(sunDot, 22.0) * 0.28 + pow(sunDot, 240.0) * 0.85;
          col += uSunColor * sunGlow * uSunIntensity;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const mesh = new THREE3.Mesh(new THREE3.SphereGeometry(185, 24, 16), mat);
    return { mesh, uniforms };
  }
  /**
   * Builds natural multi-ridged, layered mountain ranges (replacing geometric cones)
   */
  createMountainBackdrop() {
    const group = new THREE3.Group();
    const makeRidge = (width, depth, maxHeight, zPos, xOffset, seed, baseColor, peakColor, mistTint) => {
      const segX = 48;
      const segZ = 14;
      const geo = new THREE3.PlaneGeometry(width, depth, segX, segZ);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const cBase = new THREE3.Color(baseColor);
      const cPeak = new THREE3.Color(peakColor);
      const cMist = new THREE3.Color(mistTint);
      const tmp = new THREE3.Color();
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const nx = Math.max(0, Math.min(1, (vx + width * 0.5) / width));
        const nz = Math.max(0, Math.min(1, (vz + depth * 0.5) / depth));
        const edgeX = Math.max(0, Math.sin(nx * Math.PI));
        const edgeZ = Math.max(0, Math.sin(nz * Math.PI));
        const env = Math.pow(edgeX, 0.55) * Math.pow(edgeZ, 0.8);
        const n1 = Math.sin(vx * 0.042 + seed) * 0.5 + 0.5;
        const n2 = Math.sin(vx * 0.095 + vz * 0.06 + seed * 2.1) * 0.5 + 0.5;
        const n3 = Math.abs(Math.sin(vx * 0.19 - vz * 0.11 + seed * 3.7));
        const valleyDip = 1 - 0.38 * Math.exp(-Math.pow((vx + xOffset) / 22, 2));
        const ridge = (n1 * 0.52 + n2 * 0.32 + (1 - n3) * 0.16) * valleyDip;
        const h = Math.max(0, ridge * env * maxHeight);
        pos.setY(i, h - 2.5);
        const hNorm = Math.max(0, Math.min(1, h / Math.max(1, maxHeight * 0.72)));
        tmp.copy(cBase).lerp(cPeak, Math.pow(hNorm, 1.35));
        tmp.lerp(cMist, (1 - hNorm) * 0.22);
        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }
      geo.setAttribute("color", new THREE3.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const mat = new THREE3.MeshStandardMaterial({
        vertexColors: true,
        map: this.mats.cliffMat.map,
        roughness: 0.94,
        metalness: 0.02
      });
      const mesh = new THREE3.Mesh(geo, mat);
      mesh.position.set(xOffset, 0, zPos);
      return mesh;
    };
    group.add(makeRidge(260, 44, 52, -130, 0, 1.3, 2513989, 6453875, 9819330));
    group.add(makeRidge(220, 34, 34, -104, -10, 4.1, 1988403, 5138006, 8110760));
    const leftRidge = makeRidge(130, 28, 28, -56, -78, 7.2, 1789739, 4808271, 6993302);
    leftRidge.rotation.y = Math.PI * 0.38;
    group.add(leftRidge);
    const rightRidge = makeRidge(130, 28, 28, -56, 78, 9.5, 1789739, 4808271, 6993302);
    rightRidge.rotation.y = -Math.PI * 0.38;
    group.add(rightRidge);
    return group;
  }
  /**
   * Builds volumetric-style translucent diagonal sunlight rays (god rays)
   */
  createSunRays() {
    const group = new THREE3.Group();
    const rayTex = this.createSunRayTexture();
    const mat = new THREE3.MeshBasicMaterial({
      map: rayTex,
      color: 16771494,
      transparent: true,
      opacity: 0.16,
      blending: THREE3.AdditiveBlending,
      depthWrite: false,
      side: THREE3.DoubleSide
    });
    const configs = [
      { x: -4.5, y: 9.5, z: -20, w: 6.5, h: 24, rz: -0.36 },
      { x: 2.2, y: 10.5, z: -36, w: 8, h: 26, rz: -0.34 },
      { x: -2, y: 10, z: -56, w: 9.5, h: 28, rz: -0.35 },
      { x: 5.5, y: 9.2, z: -74, w: 8, h: 25, rz: -0.33 }
    ];
    for (const c of configs) {
      const plane = new THREE3.Mesh(new THREE3.PlaneGeometry(c.w, c.h), mat);
      plane.position.set(c.x, c.y, c.z);
      plane.rotation.z = c.rz;
      plane.rotation.y = 0.25;
      group.add(plane);
    }
    return group;
  }
  createSunRayTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext("2d");
    const gradX = ctx.createLinearGradient(0, 0, 64, 0);
    gradX.addColorStop(0, "rgba(255,255,255,0)");
    gradX.addColorStop(0.5, "rgba(255,255,255,1)");
    gradX.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradX;
    ctx.fillRect(0, 0, 64, 128);
    ctx.globalCompositeOperation = "destination-in";
    const gradY = ctx.createLinearGradient(0, 0, 0, 128);
    gradY.addColorStop(0, "rgba(255,255,255,0.95)");
    gradY.addColorStop(0.65, "rgba(255,255,255,0.4)");
    gradY.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradY;
    ctx.fillRect(0, 0, 64, 128);
    const tex = new THREE3.CanvasTexture(c);
    tex.colorSpace = THREE3.SRGBColorSpace;
    return tex;
  }
  /**
   * Detailed multi-layered rainforest tree with flared buttress roots, curved trunk, branches, canopy clusters & hanging vines
   */
  makeRainforestTree(glowing, scale = 1) {
    const g = new THREE3.Group();
    const lean = (Math.random() - 0.5) * 0.16;
    for (let i = 0; i < 4; i++) {
      const ang = i / 4 * Math.PI * 2 + Math.random() * 0.4;
      const root = new THREE3.Mesh(this.rootGeo, this.mats.bark);
      root.position.set(Math.cos(ang) * 0.45, 0.55, Math.sin(ang) * 0.45);
      root.rotation.z = -Math.cos(ang) * 0.48;
      root.rotation.x = Math.sin(ang) * 0.48;
      g.add(root);
    }
    const trunkLow = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.42, 0.62, 3.8, 9),
      this.mats.bark
    );
    trunkLow.position.set(0, 1.9, 0);
    trunkLow.rotation.z = lean * 0.5;
    trunkLow.castShadow = true;
    trunkLow.receiveShadow = true;
    g.add(trunkLow);
    const trunkTop = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.26, 0.42, 3.6, 8),
      this.mats.bark
    );
    trunkTop.position.set(-lean * 1.4, 5.2, 0);
    trunkTop.rotation.z = lean;
    trunkTop.castShadow = true;
    g.add(trunkTop);
    for (const dir of [-1, 1]) {
      const branch = new THREE3.Mesh(
        new THREE3.CylinderGeometry(0.11, 0.2, 2.3, 6),
        this.mats.bark
      );
      branch.position.set(-lean * 1.6 + dir * 0.95, 6.2, dir * 0.35);
      branch.rotation.z = -dir * 0.72;
      branch.rotation.x = dir * 0.2;
      g.add(branch);
    }
    const matA = glowing ? this.mats.foliageNight : this.mats.foliageDark;
    const matB = glowing ? this.mats.foliageNight : this.mats.foliageMid;
    const matC = glowing ? this.mats.foliageNight : this.mats.foliageBright;
    const clusters = [
      [-lean * 1.8, 7.4, 0, 2.5, 0.68, matB],
      [-lean * 1.8 - 1.5, 6.7, 0.6, 1.85, 0.65, matA],
      [-lean * 1.8 + 1.6, 6.8, -0.5, 1.9, 0.65, matA],
      [-lean * 1.8 + 0.4, 8.2, 0.4, 1.65, 0.62, matC],
      [-lean * 1.8 - 0.7, 7.9, -0.8, 1.45, 0.64, matC]
    ];
    for (const [cx, cy, cz, r, sy, m] of clusters) {
      const puff = new THREE3.Mesh(this.leafClusterGeo, m);
      puff.position.set(cx, cy, cz);
      puff.scale.set(r, r * sy, r * 0.92);
      puff.castShadow = true;
      g.add(puff);
    }
    for (let i = 0; i < 3; i++) {
      const vx = -lean * 1.8 + (Math.random() - 0.5) * 3;
      const vz = (Math.random() - 0.5) * 2.2;
      const len = 2.4 + Math.random() * 2.2;
      const vine = new THREE3.Mesh(this.vineGeo, this.mats.vineMat);
      vine.scale.set(1, len, 1);
      vine.position.set(vx, 6.3 - len * 0.5, vz);
      g.add(vine);
    }
    g.scale.setScalar(scale);
    return g;
  }
  /**
   * Graceful arched tropical palm tree with fanning curved fronds & coconuts
   */
  makePalmTree(glowing, scale = 1) {
    const g = new THREE3.Group();
    const curveDir = Math.random() < 0.5 ? 1 : -1;
    let curX = 0;
    let curY = 0;
    for (let i = 0; i < 4; i++) {
      const rTop = 0.28 - i * 0.04;
      const rBot = 0.34 - i * 0.04;
      const segH = 1.65;
      const tilt = curveDir * (0.08 + i * 0.07);
      const seg = new THREE3.Mesh(
        new THREE3.CylinderGeometry(rTop, rBot, segH, 7),
        this.mats.bark
      );
      seg.position.set(curX + Math.sin(tilt) * segH * 0.5, curY + Math.cos(tilt) * segH * 0.5, 0);
      seg.rotation.z = -tilt;
      seg.castShadow = true;
      g.add(seg);
      curX += Math.sin(tilt) * segH * 0.94;
      curY += Math.cos(tilt) * segH * 0.94;
    }
    const cocoMat = this.mats.bark;
    for (let i = 0; i < 3; i++) {
      const ang = i / 3 * Math.PI * 2;
      const coco = new THREE3.Mesh(this.flowerGeo, cocoMat);
      coco.scale.setScalar(1.2);
      coco.position.set(curX + Math.cos(ang) * 0.22, curY - 0.12, Math.sin(ang) * 0.22);
      g.add(coco);
    }
    const frondMat = glowing ? this.mats.foliageNight : this.mats.fernMat;
    const frondCount = 8;
    for (let i = 0; i < frondCount; i++) {
      const yaw = i / frondCount * Math.PI * 2 + Math.random() * 0.25;
      const frondWrap = new THREE3.Group();
      frondWrap.position.set(curX, curY + 0.05, 0);
      frondWrap.rotation.y = yaw;
      frondWrap.rotation.x = 0.62 + i % 2 * 0.24;
      const frond = new THREE3.Mesh(this.palmFrondGeo, frondMat);
      frond.castShadow = true;
      frondWrap.add(frond);
      g.add(frondWrap);
    }
    g.scale.setScalar(scale);
    return g;
  }
  /**
   * Lush radial tropical fern rosette
   */
  makeFernCluster(scale = 1) {
    const g = new THREE3.Group();
    const blades = 6;
    for (let i = 0; i < blades; i++) {
      const wrap = new THREE3.Group();
      wrap.rotation.y = i / blades * Math.PI * 2 + Math.random() * 0.3;
      wrap.rotation.x = 0.72 + Math.random() * 0.28;
      const blade = new THREE3.Mesh(this.fernBladeGeo, this.mats.fernMat);
      wrap.add(blade);
      g.add(wrap);
    }
    g.scale.setScalar(scale);
    return g;
  }
  /**
   * Multi-clustered bush with colorful tropical hibiscus/marigold flowers
   */
  makeFloweringBush(glowing, withFlowers = true) {
    const g = new THREE3.Group();
    const matA = glowing ? this.mats.foliageNight : this.mats.foliageDark;
    const matB = glowing ? this.mats.foliageNight : this.mats.foliageMid;
    const main = new THREE3.Mesh(this.bushGeo, matA);
    main.scale.set(1.25, 0.85, 1.15);
    main.position.y = 0.55;
    main.castShadow = true;
    g.add(main);
    const sub = new THREE3.Mesh(this.bushGeo, matB);
    sub.scale.set(0.82, 0.72, 0.85);
    sub.position.set(0.65, 0.42, 0.35);
    g.add(sub);
    if (withFlowers) {
      const fMat = this.mats.flowerMats[Math.floor(Math.random() * this.mats.flowerMats.length)];
      for (let i = 0; i < 4; i++) {
        const fl = new THREE3.Mesh(this.flowerGeo, fMat);
        fl.position.set(
          (Math.random() - 0.5) * 1.3,
          0.65 + Math.random() * 0.45,
          (Math.random() - 0.5) * 1.1
        );
        g.add(fl);
      }
    }
    return g;
  }
  /**
   * Mossy jungle boulder
   */
  makeMossyBoulder(scale = 1) {
    const g = new THREE3.Group();
    const rock = new THREE3.Mesh(this.rockGeo, this.mats.mossRock);
    rock.scale.set(1.15, 0.78, 0.95);
    rock.position.y = 0.45;
    rock.rotation.set(Math.random() * 0.4, Math.random() * 3, Math.random() * 0.4);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
    const mossCap = new THREE3.Mesh(this.bushGeo, this.mats.foliageDark);
    mossCap.scale.set(0.85, 0.28, 0.75);
    mossCap.position.set(0, 0.92, 0);
    g.add(mossCap);
    g.scale.setScalar(scale);
    return g;
  }
  /**
   * Carved ancient temple pillar with stepped plinth, fluted shaft, mossy capital, and optional brazier
   */
  makeTemplePillar(height, ruined, withBrazier) {
    const g = new THREE3.Group();
    const base1 = new THREE3.Mesh(new THREE3.BoxGeometry(1.85, 0.42, 1.85), this.mats.stoneMat);
    base1.position.y = 0.21;
    base1.receiveShadow = true;
    g.add(base1);
    const base2 = new THREE3.Mesh(new THREE3.BoxGeometry(1.5, 0.36, 1.5), this.mats.stoneMat);
    base2.position.y = 0.6;
    g.add(base2);
    const shaftH = Math.max(1.8, height - 1.1);
    const shaft = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.56, 0.64, shaftH, 8),
      this.mats.stoneMat
    );
    shaft.position.y = 0.78 + shaftH * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);
    const band = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.62, 0.62, 0.24, 8),
      this.mats.goldMat
    );
    band.position.y = 0.78 + shaftH * 0.72;
    g.add(band);
    const moss = new THREE3.Mesh(this.bushGeo, this.mats.foliageDark);
    moss.scale.set(0.75, 0.38, 0.75);
    moss.position.set(0.28, 0.85 + shaftH * 0.35, -0.3);
    g.add(moss);
    if (!ruined) {
      const cap = new THREE3.Mesh(new THREE3.BoxGeometry(1.62, 0.45, 1.62), this.mats.stoneMat);
      cap.position.y = 0.78 + shaftH + 0.22;
      cap.castShadow = true;
      g.add(cap);
    }
    if (withBrazier) {
      const bowl = new THREE3.Mesh(new THREE3.CylinderGeometry(0.55, 0.32, 0.45, 8), this.mats.stoneMat);
      bowl.position.y = 0.78 + shaftH + (ruined ? 0.2 : 0.62);
      g.add(bowl);
      const flame = new THREE3.Mesh(new THREE3.OctahedronGeometry(0.35, 0), this.mats.fireMat);
      flame.scale.set(0.85, 1.45, 0.85);
      flame.position.y = bowl.position.y + 0.38;
      g.add(flame);
    }
    return g;
  }
  /**
   * Wooden bridge railing section for waterfall_valley
   */
  makeBridgeRailing(length) {
    const g = new THREE3.Group();
    const postCount = 4;
    for (let i = 0; i < postCount; i++) {
      const pz = -length * 0.45 + i / (postCount - 1) * (length * 0.9);
      const post = new THREE3.Mesh(new THREE3.CylinderGeometry(0.11, 0.13, 1.25, 6), this.mats.woodMat);
      post.position.set(0, 0.62, pz);
      post.castShadow = true;
      g.add(post);
    }
    const topRail = new THREE3.Mesh(new THREE3.BoxGeometry(0.14, 0.12, length), this.mats.woodMat);
    topRail.position.set(0, 1.12, 0);
    g.add(topRail);
    const midRail = new THREE3.Mesh(new THREE3.BoxGeometry(0.1, 0.09, length), this.mats.woodMat);
    midRail.position.set(0, 0.62, 0);
    g.add(midRail);
    return g;
  }
};

// src/world/WorldManager.ts
var BIOME_PALETTES = {
  tropical_jungle: {
    skyTop: 2525135,
    skyMid: 7785958,
    skyHorizon: 16768930,
    sunIntensity: 1.05,
    fog: 10213054,
    fogNear: 30,
    fogFar: 132,
    dirColor: 16771251,
    dirIntensity: 3.1,
    hemiSky: 10283263,
    hemiGround: 2973230,
    hemiIntensity: 1.5,
    pathKind: "jungle",
    showSunRays: true,
    showButterflies: true
  },
  ancient_temple: {
    skyTop: 7232632,
    skyMid: 14261074,
    skyHorizon: 16766340,
    sunIntensity: 1.25,
    fog: 13738854,
    fogNear: 28,
    fogFar: 122,
    dirColor: 16764797,
    dirIntensity: 3.3,
    hemiSky: 16770227,
    hemiGround: 5061154,
    hemiIntensity: 1.4,
    pathKind: "temple",
    showSunRays: true,
    showButterflies: true
  },
  waterfall_valley: {
    skyTop: 1998532,
    skyMid: 6472936,
    skyHorizon: 13628912,
    sunIntensity: 0.95,
    fog: 9822182,
    fogNear: 32,
    fogFar: 136,
    dirColor: 16775398,
    dirIntensity: 3.1,
    hemiSky: 11727615,
    hemiGround: 1989726,
    hemiIntensity: 1.55,
    pathKind: "wood",
    showSunRays: true,
    showButterflies: true
  },
  dark_cave: {
    skyTop: 989734,
    skyMid: 1583160,
    skyHorizon: 1978949,
    sunIntensity: 0,
    fog: 1715261,
    fogNear: 22,
    fogFar: 100,
    dirColor: 9233151,
    dirIntensity: 2,
    hemiSky: 5943510,
    hemiGround: 2108216,
    hemiIntensity: 1.35,
    pathKind: "cave",
    showSunRays: false,
    showButterflies: false
  },
  forgotten_ruins: {
    skyTop: 4877930,
    skyMid: 9285794,
    skyHorizon: 15127720,
    sunIntensity: 0.8,
    fog: 9217686,
    fogNear: 26,
    fogFar: 118,
    dirColor: 16770749,
    dirIntensity: 2.7,
    hemiSky: 12769739,
    hemiGround: 3491638,
    hemiIntensity: 1.4,
    pathKind: "temple",
    showSunRays: true,
    showButterflies: true
  },
  night_jungle: {
    skyTop: 594724,
    skyMid: 1321285,
    skyHorizon: 2049372,
    sunIntensity: 0.25,
    fog: 1652301,
    fogNear: 26,
    fogFar: 110,
    dirColor: 10274815,
    dirIntensity: 2.15,
    hemiSky: 6460635,
    hemiGround: 1522480,
    hemiIntensity: 1.25,
    pathKind: "jungle",
    showSunRays: false,
    showButterflies: false
  }
};
var SEGMENT_LENGTH = 20;
var SEGMENT_COUNT = 10;
var WorldManager = class {
  scene;
  worldGroup = new THREE4.Group();
  templePlaza = new THREE4.Group();
  artifactGroup = new THREE4.Group();
  templeStoneTex;
  templeStoneNormal;
  dirLight;
  hemiLight;
  fogColor = new THREE4.Color(BIOME_PALETTES.tropical_jungle.fog);
  skyDome;
  skyUniforms;
  sunRays;
  scenery;
  floorMats;
  bankMats;
  waterTex;
  waterMat;
  stoneMat;
  trunkMat;
  foliageMat;
  goldMat;
  diamondMat;
  woodObsMat;
  idolTemplate = null;
  segments = [];
  obstacles = [];
  collectibles = [];
  powerUps = [];
  ambientPoints;
  ambientPositions;
  butterflies = [];
  butterflyGroup = new THREE4.Group();
  fallingLeaves = [];
  leafGroup = new THREE4.Group();
  mountainBackdrop;
  burstParticles = [];
  burstGeo = new THREE4.SphereGeometry(0.12, 6, 6);
  nextObstacleId = 1;
  nextSpawnZ = -26;
  currentBiome = "tropical_jungle";
  forcedBiome = null;
  quality = "high";
  time = 0;
  constructor(scene, dirLight, hemiLight) {
    this.scene = scene;
    this.dirLight = dirLight;
    this.hemiLight = hemiLight;
    this.scene.add(this.worldGroup);
    const texLoader = new THREE4.TextureLoader();
    const loadTileTex = (path, rx, ry, isLinear = false) => {
      const tex = texLoader.load(path);
      if (!isLinear) tex.colorSpace = THREE4.SRGBColorSpace;
      tex.wrapS = THREE4.RepeatWrapping;
      tex.wrapT = THREE4.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.anisotropy = 4;
      return tex;
    };
    this.templeStoneTex = loadTileTex("assets/textures/temple_stone.png", 1, 2);
    this.templeStoneNormal = loadTileTex("assets/textures/temple_stone_normal.png", 1, 2, true);
    const templeStoneRough = loadTileTex("assets/textures/temple_stone_roughness.png", 1, 2, true);
    const junglePathNormal = loadTileTex("assets/textures/jungle_path_normal.png", 2, 4, true);
    const junglePathRough = loadTileTex("assets/textures/jungle_path_roughness.png", 2, 4, true);
    const jungleFloorTex = loadTileTex("assets/textures/jungle_floor.png", 3, 4);
    const treeBarkTex = loadTileTex("assets/textures/tree_bark.png", 1, 3);
    const cliffRockTex = loadTileTex("assets/textures/rock_cliff.png", 3, 2);
    this.waterTex = loadTileTex("assets/textures/water_surface.png", 8, 4);
    this.floorMats = {
      jungle: new THREE4.MeshStandardMaterial({
        map: loadTileTex("assets/textures/jungle_path.png", 2, 4),
        normalMap: junglePathNormal,
        normalScale: new THREE4.Vector2(0.85, 0.85),
        roughnessMap: junglePathRough,
        roughness: 0.9
      }),
      temple: new THREE4.MeshStandardMaterial({
        map: loadTileTex("assets/textures/temple_stone.png", 2, 4),
        normalMap: loadTileTex("assets/textures/temple_stone_normal.png", 2, 4, true),
        normalScale: new THREE4.Vector2(0.95, 0.95),
        roughnessMap: loadTileTex("assets/textures/temple_stone_roughness.png", 2, 4, true),
        roughness: 0.82
      }),
      wood: new THREE4.MeshStandardMaterial({
        map: loadTileTex("assets/textures/wood_planks.png", 2, 5),
        roughness: 0.8
      }),
      cave: new THREE4.MeshStandardMaterial({
        map: loadTileTex("assets/textures/cave_rock.png", 2, 4),
        roughness: 0.84
      })
    };
    this.bankMats = {
      tropical_jungle: new THREE4.MeshStandardMaterial({ map: jungleFloorTex, color: 12378292, roughness: 0.92 }),
      ancient_temple: new THREE4.MeshStandardMaterial({ map: jungleFloorTex, color: 12759178, roughness: 0.9 }),
      waterfall_valley: new THREE4.MeshStandardMaterial({ map: jungleFloorTex, color: 10079408, roughness: 0.9 }),
      dark_cave: new THREE4.MeshStandardMaterial({ map: cliffRockTex, color: 3885657, roughness: 0.92 }),
      forgotten_ruins: new THREE4.MeshStandardMaterial({ map: jungleFloorTex, color: 10072220, roughness: 0.92 }),
      night_jungle: new THREE4.MeshStandardMaterial({ map: jungleFloorTex, color: 5014131, roughness: 0.9 })
    };
    this.waterMat = new THREE4.MeshStandardMaterial({
      map: this.waterTex,
      color: 3986664,
      emissive: 744307,
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.22,
      transparent: true,
      opacity: 0.9
    });
    this.stoneMat = new THREE4.MeshStandardMaterial({
      map: this.templeStoneTex,
      normalMap: this.templeStoneNormal,
      normalScale: new THREE4.Vector2(1, 1),
      roughnessMap: templeStoneRough,
      color: 13156264,
      roughness: 0.84
    });
    this.trunkMat = new THREE4.MeshStandardMaterial({
      map: treeBarkTex,
      color: 10386783,
      roughness: 0.9
    });
    this.foliageMat = new THREE4.MeshStandardMaterial({ color: 2523702, roughness: 0.78 });
    this.goldMat = new THREE4.MeshStandardMaterial({
      color: 16765509,
      emissive: 9854976,
      emissiveIntensity: 0.48,
      metalness: 0.85,
      roughness: 0.2
    });
    this.diamondMat = new THREE4.MeshStandardMaterial({
      color: 5235711,
      emissive: 1808086,
      emissiveIntensity: 0.8,
      metalness: 0.35,
      roughness: 0.1
    });
    this.woodObsMat = new THREE4.MeshStandardMaterial({
      map: loadTileTex("assets/textures/wood_planks.png", 1, 1),
      color: 10251846,
      roughness: 0.84
    });
    this.scenery = new SceneryFactory(
      treeBarkTex,
      cliffRockTex,
      this.stoneMat,
      this.goldMat,
      this.woodObsMat
    );
    const sky = this.scenery.createSkyDome();
    this.skyDome = sky.mesh;
    this.skyUniforms = sky.uniforms;
    this.scene.add(this.skyDome);
    this.mountainBackdrop = this.scenery.createMountainBackdrop();
    this.scene.add(this.mountainBackdrop);
    this.sunRays = this.scenery.createSunRays();
    this.scene.add(this.sunRays);
    const pCount = 220;
    this.ambientPositions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 30;
      this.ambientPositions[i * 3 + 1] = 0.6 + Math.random() * 8.5;
      this.ambientPositions[i * 3 + 2] = -Math.random() * 115;
    }
    const pGeo = new THREE4.BufferGeometry();
    pGeo.setAttribute("position", new THREE4.BufferAttribute(this.ambientPositions, 3));
    const softTex = SceneryFactory.createSoftParticleTexture();
    const pMat = new THREE4.PointsMaterial({
      map: softTex,
      color: 16771220,
      size: 0.45,
      transparent: true,
      opacity: 0.85,
      blending: THREE4.AdditiveBlending,
      depthWrite: false
    });
    this.ambientPoints = new THREE4.Points(pGeo, pMat);
    this.scene.add(this.ambientPoints);
    this.initButterfliesAndLeaves();
    this.buildTemplePlaza();
    this.initSegments();
    this.loadGLBModels();
  }
  initButterfliesAndLeaves() {
    const wingGeo = new THREE4.PlaneGeometry(0.22, 0.16);
    wingGeo.translate(0.11, 0, 0);
    const wingColors = [3725823, 16755243, 16735864, 16771164];
    for (let i = 0; i < 12; i++) {
      const mat = new THREE4.MeshBasicMaterial({
        color: wingColors[i % wingColors.length],
        side: THREE4.DoubleSide
      });
      const g = new THREE4.Group();
      const leftWing = new THREE4.Mesh(wingGeo, mat);
      const rightWing = new THREE4.Mesh(wingGeo, mat);
      rightWing.scale.x = -1;
      g.add(leftWing, rightWing);
      const side = i % 2 === 0 ? -1 : 1;
      const bx = side * (3.6 + Math.random() * 4.2);
      const by = 1.4 + Math.random() * 2.8;
      g.position.set(bx, by, -Math.random() * 70);
      this.butterflyGroup.add(g);
      this.butterflies.push({
        group: g,
        leftWing,
        rightWing,
        baseX: bx,
        baseY: by,
        phase: Math.random() * Math.PI * 2,
        speed: 1.6 + Math.random() * 1.4
      });
    }
    this.scene.add(this.butterflyGroup);
    const leafGeo = new THREE4.PlaneGeometry(0.24, 0.14);
    const leafColors = [5945414, 9097541, 13935671, 3902518];
    for (let i = 0; i < 28; i++) {
      const mat = new THREE4.MeshStandardMaterial({
        color: leafColors[i % leafColors.length],
        roughness: 0.75,
        side: THREE4.DoubleSide
      });
      const mesh = new THREE4.Mesh(leafGeo, mat);
      mesh.position.set((Math.random() - 0.5) * 18, 1.5 + Math.random() * 9, -Math.random() * 90);
      this.leafGroup.add(mesh);
      this.fallingLeaves.push({
        mesh,
        vy: 0.8 + Math.random() * 0.9,
        swayAmp: 0.8 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2
      });
    }
    this.scene.add(this.leafGroup);
  }
  setQuality(q) {
    this.quality = q;
    this.sunRays.visible = q !== "low" && BIOME_PALETTES[this.currentBiome].showSunRays;
    this.butterflyGroup.visible = q !== "low" && BIOME_PALETTES[this.currentBiome].showButterflies;
    this.leafGroup.visible = q !== "low";
  }
  loadGLBModels() {
    const loader = new GLTFLoader();
    loader.loadAsync("assets/models/golden_artifact.glb").then((gltf) => {
      const model = gltf.scene;
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
        }
      });
      model.scale.setScalar(1.1);
      this.artifactGroup.clear();
      this.artifactGroup.add(model);
    }).catch(() => {
    });
    loader.loadAsync("assets/models/temple_idol.glb").then((gltf) => {
      const model = gltf.scene;
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      this.idolTemplate = model;
      for (const sx of [-5.5, 5.5]) {
        const plinth = new THREE4.Mesh(new THREE4.BoxGeometry(1.7, 0.5, 1.7), this.stoneMat);
        plinth.position.set(sx, 0.25, -5.6);
        plinth.receiveShadow = true;
        this.templePlaza.add(plinth);
        const clone = model.clone(true);
        clone.position.set(sx, 0.5, -5.6);
        clone.rotation.y = sx < 0 ? 0.45 : -0.45;
        clone.scale.setScalar(1.1);
        this.templePlaza.add(clone);
      }
    }).catch(() => {
    });
  }
  buildTemplePlaza() {
    for (const sx of [-4.9, 4.9]) {
      const pillar = this.scenery.makeTemplePillar(7.4, false, false);
      pillar.position.set(sx, 0, -8.2);
      this.templePlaza.add(pillar);
      const brazier = this.scenery.makeTemplePillar(2.4, true, true);
      brazier.scale.setScalar(0.72);
      brazier.position.set(sx * 0.92, 0, -2.5);
      this.templePlaza.add(brazier);
    }
    const lintelMain = new THREE4.Mesh(new THREE4.BoxGeometry(11.8, 1.35, 1.9), this.stoneMat);
    lintelMain.position.set(0, 7.6, -8.2);
    lintelMain.castShadow = true;
    lintelMain.receiveShadow = true;
    this.templePlaza.add(lintelMain);
    const lintelCap = new THREE4.Mesh(new THREE4.BoxGeometry(12.6, 0.55, 2.3), this.stoneMat);
    lintelCap.position.set(0, 8.45, -8.2);
    lintelCap.castShadow = true;
    this.templePlaza.add(lintelCap);
    const crestFrame = new THREE4.Mesh(new THREE4.BoxGeometry(4.4, 0.95, 2.05), this.stoneMat);
    crestFrame.position.set(0, 9.05, -8.2);
    this.templePlaza.add(crestFrame);
    const crestGold = new THREE4.Mesh(new THREE4.OctahedronGeometry(0.75, 0), this.goldMat);
    crestGold.scale.set(1.5, 0.85, 0.6);
    crestGold.position.set(0, 9.1, -7.2);
    this.templePlaza.add(crestGold);
    for (const vx of [-3.2, -1.6, 1.4, 3]) {
      const moss = this.scenery.makeFloweringBush(false, false);
      moss.scale.set(0.9, 0.5, 0.8);
      moss.position.set(vx, 8.5, -7.8);
      this.templePlaza.add(moss);
      const vine = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.04, 0.025, 2.2, 5),
        this.scenery.mats.vineMat
      );
      vine.position.set(vx, 6.2, -7.4);
      this.templePlaza.add(vine);
    }
    const leftPalm = this.scenery.makePalmTree(false, 1.05);
    leftPalm.position.set(-7.6, 0, -4.5);
    this.templePlaza.add(leftPalm);
    const rightPalm = this.scenery.makePalmTree(false, 1.08);
    rightPalm.position.set(7.8, 0, -3.8);
    rightPalm.rotation.y = Math.PI;
    this.templePlaza.add(rightPalm);
    const backLeftTree = this.scenery.makeRainforestTree(false, 1.15);
    backLeftTree.position.set(-10.5, 0, -11.5);
    this.templePlaza.add(backLeftTree);
    const backRightTree = this.scenery.makeRainforestTree(false, 1.15);
    backRightTree.position.set(10.5, 0, -11.5);
    this.templePlaza.add(backRightTree);
    for (const [fx, fz, sc] of [
      [-5.6, -1, 1.2],
      [5.6, -1, 1.2],
      [-6.8, -7, 1.4],
      [6.8, -7, 1.4],
      [-5.8, 2.2, 1.1],
      [5.8, 2.2, 1.1]
    ]) {
      const fern = this.scenery.makeFernCluster(sc);
      fern.position.set(fx, 0.05, fz);
      this.templePlaza.add(fern);
    }
    const pedestal = new THREE4.Mesh(new THREE4.CylinderGeometry(0.62, 0.88, 1.05, 8), this.stoneMat);
    pedestal.position.set(0, 0.52, -3.2);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    this.templePlaza.add(pedestal);
    const fallbackOrb = new THREE4.Mesh(new THREE4.OctahedronGeometry(0.42, 0), this.goldMat);
    fallbackOrb.position.y = 0.45;
    this.artifactGroup.add(fallbackOrb);
    this.artifactGroup.position.set(0, 1.15, -3.2);
    this.templePlaza.add(this.artifactGroup);
    const artifactLight = new THREE4.PointLight(16765516, 8, 14);
    artifactLight.position.set(0, 1.8, -3.2);
    this.templePlaza.add(artifactLight);
    const heroFill = new THREE4.PointLight(16771514, 7, 12);
    heroFill.position.set(1.2, 2.4, 2.4);
    this.templePlaza.add(heroFill);
    this.worldGroup.add(this.templePlaza);
  }
  initSegments() {
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const z = 10 - i * SEGMENT_LENGTH;
      const seg = this.createSegment(z, "tropical_jungle");
      this.segments.push(seg);
      this.worldGroup.add(seg.group);
    }
  }
  createSegment(z, biome) {
    const group = new THREE4.Group();
    group.position.set(0, 0, z);
    const floorMesh = new THREE4.Mesh(
      new THREE4.PlaneGeometry(8.8, SEGMENT_LENGTH),
      this.floorMats[BIOME_PALETTES[biome].pathKind]
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    group.add(floorMesh);
    const curbGeo = new THREE4.BoxGeometry(0.5, 0.34, SEGMENT_LENGTH);
    for (const sx of [-4.6, 4.6]) {
      const curb = new THREE4.Mesh(curbGeo, this.stoneMat);
      curb.position.set(sx, 0.16, 0);
      curb.receiveShadow = true;
      curb.castShadow = true;
      group.add(curb);
    }
    const waterMesh = new THREE4.Mesh(new THREE4.PlaneGeometry(60, SEGMENT_LENGTH), this.waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -1.45;
    group.add(waterMesh);
    const decoGroup = new THREE4.Group();
    group.add(decoGroup);
    const seg = { group, z, biome, floorMesh, waterMesh, decoGroup };
    this.populateSegmentDeco(seg, biome);
    return seg;
  }
  populateSegmentDeco(seg, biome) {
    seg.decoGroup.clear();
    seg.biome = biome;
    seg.floorMesh.material = this.floorMats[BIOME_PALETTES[biome].pathKind];
    seg.waterMesh.visible = biome === "waterfall_valley";
    const bankMat = this.bankMats[biome];
    if (biome !== "waterfall_valley") {
      for (const sx of [-32, 32]) {
        const bank = new THREE4.Mesh(new THREE4.BoxGeometry(55, 1.4, SEGMENT_LENGTH), bankMat);
        bank.position.set(sx, -0.7, 0);
        bank.receiveShadow = true;
        seg.decoGroup.add(bank);
      }
    } else {
      for (const side of [-1, 1]) {
        const rail = this.scenery.makeBridgeRailing(SEGMENT_LENGTH);
        rail.position.set(side * 4.65, 0.25, 0);
        seg.decoGroup.add(rail);
      }
    }
    const isNight = biome === "night_jungle";
    const isDense = this.quality !== "low";
    for (const side of [-1, 1]) {
      const zA = -SEGMENT_LENGTH * 0.28 + (Math.random() - 0.5) * 3.5;
      const zB = SEGMENT_LENGTH * 0.26 + (Math.random() - 0.5) * 3.5;
      if (biome === "tropical_jungle" || biome === "night_jungle") {
        const nearTree = Math.random() < 0.62 ? this.scenery.makeRainforestTree(isNight, 0.92 + Math.random() * 0.35) : this.scenery.makePalmTree(isNight, 0.95 + Math.random() * 0.3);
        nearTree.position.set(side * (7.2 + Math.random() * 2.2), 0, zA);
        nearTree.rotation.y = Math.random() * Math.PI * 2;
        seg.decoGroup.add(nearTree);
        if (isDense) {
          const midTree = Math.random() < 0.55 ? this.scenery.makeRainforestTree(isNight, 1.15 + Math.random() * 0.4) : this.scenery.makePalmTree(isNight, 1.1 + Math.random() * 0.3);
          midTree.position.set(side * (13 + Math.random() * 4.5), 0, zB);
          midTree.rotation.y = Math.random() * Math.PI * 2;
          seg.decoGroup.add(midTree);
          const farTree = this.scenery.makeRainforestTree(isNight, 1.35 + Math.random() * 0.35);
          farTree.position.set(side * (21 + Math.random() * 6), 0, -zB * 0.6);
          seg.decoGroup.add(farTree);
        }
        const bush = this.scenery.makeFloweringBush(isNight, !isNight);
        bush.position.set(side * (5.65 + Math.random() * 0.8), 0, zB);
        seg.decoGroup.add(bush);
        const fern1 = this.scenery.makeFernCluster(1.05 + Math.random() * 0.45);
        fern1.position.set(side * (5.2 + Math.random() * 0.7), 0.05, zA * 0.5);
        seg.decoGroup.add(fern1);
        if (isDense) {
          const fern2 = this.scenery.makeFernCluster(1.2 + Math.random() * 0.4);
          fern2.position.set(side * (8.5 + Math.random() * 2.2), 0.05, -zA * 0.7);
          seg.decoGroup.add(fern2);
          if (Math.random() < 0.65) {
            const rock = this.scenery.makeMossyBoulder(0.8 + Math.random() * 0.55);
            rock.position.set(side * (6.2 + Math.random() * 1.4), 0, (zA + zB) * 0.5);
            seg.decoGroup.add(rock);
          }
        }
      } else if (biome === "ancient_temple" || biome === "forgotten_ruins") {
        const ruined = biome === "forgotten_ruins";
        const h = ruined ? 3.8 + Math.random() * 2.6 : 6.4;
        const pillar = this.scenery.makeTemplePillar(h, ruined, !ruined && Math.random() < 0.5);
        pillar.position.set(side * 5.9, 0, zA);
        if (ruined) pillar.rotation.z = side * (0.08 + Math.random() * 0.1);
        seg.decoGroup.add(pillar);
        const bgTree = this.scenery.makeRainforestTree(false, 1.15);
        bgTree.position.set(side * (12.2 + Math.random() * 4), 0, zB);
        seg.decoGroup.add(bgTree);
        const fern = this.scenery.makeFernCluster(1.1);
        fern.position.set(side * 5.4, 0.05, zB);
        seg.decoGroup.add(fern);
        if (!ruined && this.idolTemplate && Math.random() < 0.45) {
          const idol = this.idolTemplate.clone(true);
          idol.position.set(side * 7.8, 0, zB * 0.7);
          idol.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          idol.scale.setScalar(1);
          seg.decoGroup.add(idol);
        }
      } else if (biome === "waterfall_valley") {
        const cliffH = 15 + Math.random() * 4.5;
        const cliff = new THREE4.Mesh(
          new THREE4.BoxGeometry(10, cliffH, SEGMENT_LENGTH * 0.96),
          this.scenery.mats.cliffMat
        );
        cliff.position.set(side * 17.5, cliffH * 0.5 - 2, 0);
        cliff.receiveShadow = true;
        seg.decoGroup.add(cliff);
        const cliffTree = this.scenery.makePalmTree(false, 1.15);
        cliffTree.position.set(side * 13.8, cliffH - 2.1, zA * 0.5);
        seg.decoGroup.add(cliffTree);
        this.scenery.mats.waterfallMat.map = this.waterTex;
        const fall = new THREE4.Mesh(
          new THREE4.PlaneGeometry(3.8, cliffH),
          this.scenery.mats.waterfallMat
        );
        fall.position.set(side * 12.35, cliffH * 0.5 - 2, zA * 0.35);
        fall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        seg.decoGroup.add(fall);
        const mist = new THREE4.Mesh(
          new THREE4.SphereGeometry(2.4, 10, 8),
          this.scenery.mats.mistMat
        );
        mist.scale.set(0.8, 0.55, 1.4);
        mist.position.set(side * 11.8, -0.8, zA * 0.35);
        seg.decoGroup.add(mist);
      } else if (biome === "dark_cave") {
        const crystalColor = Math.random() < 0.5 ? 4125439 : 13921279;
        const crystalMat = new THREE4.MeshStandardMaterial({
          color: crystalColor,
          emissive: crystalColor,
          emissiveIntensity: 1.6,
          roughness: 0.18,
          metalness: 0.25
        });
        for (let k = 0; k < 2; k++) {
          const crystal = new THREE4.Mesh(new THREE4.ConeGeometry(0.45 - k * 0.14, 2.6 - k * 0.8, 5), crystalMat);
          crystal.position.set(side * (5.6 + k * 0.6), 1.1 - k * 0.25, zA + k * 0.7);
          crystal.rotation.z = side * (-0.25 - k * 0.15);
          seg.decoGroup.add(crystal);
        }
        if (side === -1) {
          const arch = new THREE4.Mesh(
            new THREE4.TorusGeometry(6.6, 0.95, 7, 14, Math.PI),
            this.scenery.mats.cliffMat
          );
          arch.position.set(0, 0.6, 0);
          seg.decoGroup.add(arch);
        }
      }
    }
  }
  setForcedBiome(biome) {
    this.forcedBiome = biome;
    if (biome) {
      this.currentBiome = biome;
      for (const seg of this.segments) {
        this.populateSegmentDeco(seg, biome);
      }
    }
  }
  resetForNewRun() {
    for (const o of this.obstacles) this.worldGroup.remove(o.mesh);
    for (const c of this.collectibles) this.worldGroup.remove(c.mesh);
    for (const p of this.powerUps) this.worldGroup.remove(p.mesh);
    this.obstacles = [];
    this.collectibles = [];
    this.powerUps = [];
    this.currentBiome = this.forcedBiome ?? "tropical_jungle";
    this.nextSpawnZ = -28;
    this.templePlaza.visible = true;
    this.artifactGroup.visible = true;
    for (let i = 0; i < this.segments.length; i++) {
      const z = 10 - i * SEGMENT_LENGTH;
      this.segments[i].z = z;
      this.segments[i].group.position.z = z;
      this.populateSegmentDeco(this.segments[i], this.currentBiome);
    }
  }
  clearObstaclesNear(playerZ, radius = 26) {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (Math.abs(this.obstacles[i].z - playerZ) < radius) {
        this.worldGroup.remove(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
  }
  spawnBurst(pos, colorHex, count = 10) {
    const mat = new THREE4.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE4.Mesh(this.burstGeo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.burstParticles.push({
        mesh: m,
        vel: new THREE4.Vector3(
          (Math.random() - 0.5) * 5.8,
          1.4 + Math.random() * 4.2,
          (Math.random() - 0.5) * 5.8
        ),
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.67
      });
    }
  }
  spawnFootDust(pos) {
    if (this.quality === "low") return;
    const mat = new THREE4.MeshBasicMaterial({
      color: 14272419,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    const m = new THREE4.Mesh(this.burstGeo, mat);
    m.scale.setScalar(1.3);
    m.position.set(pos.x + (Math.random() - 0.5) * 0.25, 0.14, pos.z + 0.2);
    this.scene.add(m);
    this.burstParticles.push({
      mesh: m,
      vel: new THREE4.Vector3((Math.random() - 0.5) * 1.1, 0.8 + Math.random() * 0.7, 1.4),
      life: 0.32,
      maxLife: 0.32
    });
  }
  update(dt, playerZ, distanceMeters, speed, spawnEnabled) {
    this.time += dt;
    const targetBiome = this.forcedBiome ?? BIOME_ORDER[Math.floor(distanceMeters / 220) % BIOME_ORDER.length];
    this.currentBiome = targetBiome;
    const pal = BIOME_PALETTES[targetBiome];
    const tLerp = Math.min(1, dt * 1.8);
    this.skyUniforms.uTopColor.value.lerp(new THREE4.Color(pal.skyTop), tLerp);
    this.skyUniforms.uMidColor.value.lerp(new THREE4.Color(pal.skyMid), tLerp);
    this.skyUniforms.uHorizonColor.value.lerp(new THREE4.Color(pal.skyHorizon), tLerp);
    this.skyUniforms.uSunIntensity.value += (pal.sunIntensity - this.skyUniforms.uSunIntensity.value) * tLerp;
    this.fogColor.lerp(new THREE4.Color(pal.fog), tLerp);
    if (this.scene.fog instanceof THREE4.Fog) {
      this.scene.fog.color.copy(this.fogColor);
      this.scene.fog.near += (pal.fogNear - this.scene.fog.near) * tLerp;
      this.scene.fog.far += (pal.fogFar - this.scene.fog.far) * tLerp;
    }
    this.dirLight.color.lerp(new THREE4.Color(pal.dirColor), tLerp);
    this.dirLight.intensity += (pal.dirIntensity - this.dirLight.intensity) * tLerp;
    this.hemiLight.color.lerp(new THREE4.Color(pal.hemiSky), tLerp);
    this.hemiLight.groundColor.lerp(new THREE4.Color(pal.hemiGround), tLerp);
    this.hemiLight.intensity += (pal.hemiIntensity - this.hemiLight.intensity) * tLerp;
    this.waterTex.offset.y -= dt * 0.65;
    this.waterTex.offset.x += dt * 0.08;
    this.skyDome.position.set(0, 0, playerZ);
    this.mountainBackdrop.position.z = playerZ;
    this.mountainBackdrop.visible = targetBiome !== "dark_cave";
    this.sunRays.position.set(0, 0, playerZ);
    this.sunRays.visible = this.quality !== "low" && pal.showSunRays;
    if (this.artifactGroup.visible) {
      this.artifactGroup.rotation.y += dt * 1.8;
      this.artifactGroup.position.y = 1.2 + Math.sin(this.time * 2.8) * 0.12;
    }
    this.templePlaza.visible = playerZ > -46;
    let farthestZ = Infinity;
    for (const seg of this.segments) {
      if (seg.z < farthestZ) farthestZ = seg.z;
    }
    for (const seg of this.segments) {
      if (seg.z - playerZ > SEGMENT_LENGTH * 1.35) {
        farthestZ -= SEGMENT_LENGTH;
        seg.z = farthestZ;
        seg.group.position.z = seg.z;
        if (seg.biome !== targetBiome) {
          this.populateSegmentDeco(seg, targetBiome);
        }
      }
    }
    if (spawnEnabled) {
      const difficulty = Math.min(1, distanceMeters / 1200);
      while (this.nextSpawnZ > playerZ - 115) {
        this.spawnPatternAt(this.nextSpawnZ, difficulty);
        const gap = Math.max(12.5, 20.5 - difficulty * 6.5) + Math.random() * 4.5;
        this.nextSpawnZ -= gap;
      }
    }
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.type === "rolling_boulder") {
        o.z += dt * (4.5 + speed * 0.16);
        o.mesh.position.z = o.z;
        o.mesh.children[0].rotation.x += dt * 4.2;
      } else if (o.type === "swinging_log") {
        const swing = Math.sin(this.time * 2.6 + o.phase) * 2.2;
        o.x = swing;
        o.mesh.position.x = o.x;
        o.mesh.rotation.z = Math.cos(this.time * 2.6 + o.phase) * 0.25;
      } else if (o.type === "spinning_stone") {
        o.mesh.rotation.y += dt * 3.8;
      } else if (o.type === "moving_platform") {
        o.x = Math.sin(this.time * 2 + o.phase) * 2.3;
        o.mesh.position.x = o.x;
      } else if (o.type === "collapsing_pillar" && o.z > playerZ - 26) {
        o.mesh.rotation.z = Math.min(0.45, o.mesh.rotation.z + dt * 0.55);
      }
      if (o.z > playerZ + 16) {
        this.worldGroup.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      if (!c.collected) {
        c.mesh.rotation.y += dt * 3.2;
        c.mesh.position.y = c.baseY + Math.sin(this.time * 4 + c.z) * 0.12;
      }
      if (c.collected || c.z > playerZ + 12) {
        this.worldGroup.remove(c.mesh);
        this.collectibles.splice(i, 1);
      }
    }
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      if (!p.collected) {
        p.mesh.rotation.y += dt * 2.8;
        p.mesh.position.y = p.y + Math.sin(this.time * 4.5) * 0.18;
      }
      if (p.collected || p.z > playerZ + 12) {
        this.worldGroup.remove(p.mesh);
        this.powerUps.splice(i, 1);
      }
    }
    const pMat = this.ambientPoints.material;
    pMat.color.setHex(
      targetBiome === "night_jungle" ? 14221158 : targetBiome === "dark_cave" ? 7271167 : 16771220
    );
    pMat.size = targetBiome === "night_jungle" || targetBiome === "dark_cave" ? 0.58 : 0.4;
    const posAttr = this.ambientPoints.geometry.getAttribute("position");
    for (let i = 0; i < this.ambientPositions.length; i += 3) {
      this.ambientPositions[i + 1] += Math.sin(this.time * 1.8 + i) * dt * 0.35;
      if (this.ambientPositions[i + 2] > playerZ + 12) {
        this.ambientPositions[i + 2] = playerZ - 95 - Math.random() * 20;
        this.ambientPositions[i] = (Math.random() - 0.5) * 28;
        this.ambientPositions[i + 1] = 0.6 + Math.random() * 8;
      }
    }
    posAttr.needsUpdate = true;
    this.butterflyGroup.visible = this.quality !== "low" && pal.showButterflies;
    if (this.butterflyGroup.visible) {
      for (const b of this.butterflies) {
        const flap = Math.sin(this.time * 16 + b.phase) * 0.95;
        b.leftWing.rotation.y = flap;
        b.rightWing.rotation.y = -flap;
        b.group.position.x = b.baseX + Math.sin(this.time * b.speed + b.phase) * 1.4;
        b.group.position.y = b.baseY + Math.cos(this.time * b.speed * 1.3 + b.phase) * 0.55;
        if (b.group.position.z > playerZ + 8) {
          b.group.position.z = playerZ - 55 - Math.random() * 25;
        }
      }
    }
    this.leafGroup.visible = this.quality !== "low" && targetBiome !== "dark_cave";
    if (this.leafGroup.visible) {
      for (const lf of this.fallingLeaves) {
        lf.mesh.position.y -= lf.vy * dt;
        lf.mesh.position.x += Math.sin(this.time * 2.2 + lf.phase) * lf.swayAmp * dt;
        lf.mesh.rotation.x += dt * 1.8;
        lf.mesh.rotation.z += dt * 1.3;
        if (lf.mesh.position.y < 0.2 || lf.mesh.position.z > playerZ + 10) {
          lf.mesh.position.set(
            (Math.random() - 0.5) * 18,
            7.5 + Math.random() * 4,
            playerZ - 15 - Math.random() * 75
          );
        }
      }
    }
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const bp = this.burstParticles[i];
      bp.life -= dt;
      bp.vel.y -= 10 * dt;
      bp.mesh.position.addScaledVector(bp.vel, dt);
      bp.mesh.scale.setScalar(Math.max(0.01, bp.life / bp.maxLife));
      if (bp.life <= 0) {
        this.scene.remove(bp.mesh);
        this.burstParticles.splice(i, 1);
      }
    }
    return targetBiome;
  }
  spawnPatternAt(z, difficulty) {
    const lanes = [-1, 0, 1];
    const safeLane = lanes[Math.floor(Math.random() * 3)];
    const poolBasic = [
      "fallen_tree",
      "rock",
      "wooden_barrier",
      "low_branch",
      "pit",
      "broken_bridge"
    ];
    const poolAdvanced = [
      "rolling_boulder",
      "swinging_log",
      "stone_trap",
      "collapsing_pillar",
      "moving_platform",
      "spinning_stone"
    ];
    const available = difficulty > 0.25 ? [...poolBasic, ...poolAdvanced] : [...poolBasic, "stone_trap", "rolling_boulder"];
    const blockCount = Math.random() < 0.42 + difficulty * 0.3 ? 2 : 1;
    const blockedLanes = lanes.filter((l) => l !== safeLane);
    if (blockCount === 1) {
      blockedLanes.splice(Math.floor(Math.random() * blockedLanes.length), 1);
    }
    for (const lane of blockedLanes) {
      const type = available[Math.floor(Math.random() * available.length)];
      this.spawnObstacle(type, lane, z);
    }
    if (Math.random() < 0.35) {
      const passableType = Math.random() < 0.5 ? "fallen_tree" : "low_branch";
      this.spawnObstacle(passableType, safeLane, z);
      if (passableType === "fallen_tree") {
        this.spawnCoinArc(safeLane, z);
      } else {
        this.spawnCoinLine(safeLane, z + 3, 5, 0.55);
      }
    } else {
      const patternRoll = Math.random();
      if (patternRoll < 0.4) {
        this.spawnCoinLine(safeLane, z + 4, 5, 1);
      } else if (patternRoll < 0.65) {
        this.spawnCoinZigzag(z + 4);
      } else if (patternRoll < 0.85) {
        this.spawnCoinArc(safeLane, z);
      } else {
        for (const l of lanes) {
          if (!blockedLanes.includes(l)) {
            this.spawnCoinLine(l, z + 2, 3, 1);
          }
        }
      }
    }
    const rareRoll = Math.random();
    if (rareRoll < 0.14) {
      this.spawnCollectible("diamond", safeLane, z - 5, 1.35);
    } else if (rareRoll < 0.19) {
      this.spawnCollectible("chest", safeLane, z - 6, 0.65);
    } else if (rareRoll < 0.22) {
      this.spawnCollectible("mystery_box", safeLane, z - 6, 0.9);
    } else if (rareRoll < 0.24) {
      this.spawnCollectible("artifact", safeLane, z - 6, 1.25);
    }
    if (Math.random() < 0.16) {
      const types = ["magnet", "shield", "speed", "double_coins", "multiplier", "super_jump"];
      const pType = types[Math.floor(Math.random() * types.length)];
      this.spawnPowerUp(pType, safeLane, z - 8);
    }
  }
  spawnObstacle(type, lane, z) {
    const x = LANE_POSITIONS[lane + 1];
    const g = new THREE4.Group();
    g.position.set(x, 0, z);
    let halfWidth = 0.85;
    let halfDepth = 0.7;
    let minY = 0;
    let maxY = 1.8;
    let actionRequired = "dodge";
    let fatal = false;
    if (type === "fallen_tree") {
      const log = new THREE4.Mesh(new THREE4.CylinderGeometry(0.42, 0.48, 2.25, 10), this.trunkMat);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.45;
      log.castShadow = true;
      g.add(log);
      const stub = new THREE4.Mesh(new THREE4.CylinderGeometry(0.11, 0.16, 0.55, 6), this.trunkMat);
      stub.position.set(0.55, 0.78, 0.1);
      stub.rotation.z = -0.5;
      g.add(stub);
      const moss = new THREE4.Mesh(new THREE4.DodecahedronGeometry(0.32, 0), this.foliageMat);
      moss.scale.set(1.8, 0.5, 0.9);
      moss.position.set(-0.35, 0.86, 0);
      g.add(moss);
      maxY = 0.92;
      actionRequired = "jump";
    } else if (type === "low_branch") {
      for (const sx of [-1.02, 1.02]) {
        const post = new THREE4.Mesh(new THREE4.CylinderGeometry(0.14, 0.18, 2.65, 8), this.trunkMat);
        post.position.set(sx, 1.32, 0);
        post.castShadow = true;
        g.add(post);
      }
      const branch = new THREE4.Mesh(new THREE4.CylinderGeometry(0.3, 0.36, 2.38, 10), this.trunkMat);
      branch.rotation.z = Math.PI / 2;
      branch.position.y = 1.62;
      branch.castShadow = true;
      g.add(branch);
      for (const lx of [-0.75, 0, 0.75]) {
        const puff = new THREE4.Mesh(new THREE4.IcosahedronGeometry(0.55, 1), this.foliageMat);
        puff.scale.set(1.2, 0.65, 0.95);
        puff.position.set(lx, 2.08, 0);
        g.add(puff);
      }
      minY = 1.15;
      maxY = 2.55;
      actionRequired = "slide";
    } else if (type === "wooden_barrier") {
      const board = new THREE4.Mesh(new THREE4.BoxGeometry(2.02, 1.05, 0.42), this.woodObsMat);
      board.position.y = 0.55;
      board.castShadow = true;
      g.add(board);
      const stripe = new THREE4.Mesh(new THREE4.BoxGeometry(2.06, 0.16, 0.46), this.goldMat);
      stripe.position.y = 0.92;
      g.add(stripe);
      maxY = 1.08;
      actionRequired = "jump";
    } else if (type === "rock" || type === "stone_trap") {
      const rock = new THREE4.Mesh(new THREE4.DodecahedronGeometry(0.95, 1), this.stoneMat);
      rock.position.y = 0.9;
      rock.castShadow = true;
      g.add(rock);
      if (type === "stone_trap") {
        const spike = new THREE4.Mesh(new THREE4.ConeGeometry(0.32, 0.9, 6), this.goldMat);
        spike.position.y = 1.9;
        g.add(spike);
      } else {
        const moss = new THREE4.Mesh(new THREE4.DodecahedronGeometry(0.5, 0), this.foliageMat);
        moss.scale.set(1.2, 0.4, 1);
        moss.position.set(0, 1.68, 0);
        g.add(moss);
      }
      maxY = 2.1;
      actionRequired = "dodge";
    } else if (type === "pit" || type === "broken_bridge") {
      const pit = new THREE4.Mesh(
        new THREE4.BoxGeometry(2.15, 0.16, 2.8),
        new THREE4.MeshBasicMaterial({ color: 330510 })
      );
      pit.position.y = 0.02;
      g.add(pit);
      const rim = new THREE4.Mesh(
        new THREE4.BoxGeometry(2.25, 0.18, 0.3),
        type === "broken_bridge" ? this.woodObsMat : this.stoneMat
      );
      rim.position.set(0, 0.09, 1.4);
      g.add(rim);
      halfDepth = 1.25;
      maxY = 0.35;
      actionRequired = "jump";
      fatal = true;
    } else if (type === "rolling_boulder") {
      const ball = new THREE4.Mesh(new THREE4.IcosahedronGeometry(0.94, 1), this.stoneMat);
      ball.position.y = 0.94;
      ball.castShadow = true;
      g.add(ball);
      maxY = 1.85;
      actionRequired = "dodge";
    } else if (type === "swinging_log") {
      const log = new THREE4.Mesh(new THREE4.CylinderGeometry(0.35, 0.38, 1.8, 10), this.trunkMat);
      log.position.y = 1.15;
      log.castShadow = true;
      g.add(log);
      maxY = 2;
      actionRequired = "dodge";
    } else if (type === "collapsing_pillar") {
      const col = new THREE4.Mesh(new THREE4.CylinderGeometry(0.48, 0.55, 3.2, 8), this.stoneMat);
      col.position.y = 1.6;
      col.castShadow = true;
      g.add(col);
      maxY = 3.2;
      actionRequired = "dodge";
    } else if (type === "moving_platform") {
      const plat = new THREE4.Mesh(new THREE4.BoxGeometry(1.9, 0.95, 1.1), this.stoneMat);
      plat.position.y = 0.5;
      plat.castShadow = true;
      g.add(plat);
      maxY = 1;
      actionRequired = "jump";
    } else if (type === "spinning_stone") {
      const bar = new THREE4.Mesh(new THREE4.BoxGeometry(2.1, 0.55, 0.55), this.stoneMat);
      bar.position.y = 0.85;
      bar.castShadow = true;
      g.add(bar);
      const hub = new THREE4.Mesh(new THREE4.CylinderGeometry(0.35, 0.35, 1.4, 8), this.goldMat);
      hub.position.y = 0.7;
      g.add(hub);
      maxY = 1.3;
      actionRequired = "jump";
    }
    this.worldGroup.add(g);
    this.obstacles.push({
      id: this.nextObstacleId++,
      type,
      lane,
      x,
      z,
      halfWidth,
      halfDepth,
      minY,
      maxY,
      actionRequired,
      fatal,
      mesh: g,
      passed: false,
      nearMissAwarded: false,
      phase: Math.random() * Math.PI * 2
    });
  }
  spawnCoinLine(lane, startZ, count, y) {
    for (let i = 0; i < count; i++) {
      this.spawnCollectible("coin", lane, startZ - i * 1.85, y);
    }
  }
  spawnCoinArc(lane, centerZ) {
    for (let i = -2; i <= 2; i++) {
      const arcY = 1 + (4 - i * i) * 0.36;
      this.spawnCollectible("coin", lane, centerZ - i * 1.45, arcY);
    }
  }
  spawnCoinZigzag(startZ) {
    const seq = [-1, 0, 1, 0, -1];
    seq.forEach((l, idx) => {
      this.spawnCollectible("coin", l, startZ - idx * 2.1, 1);
    });
  }
  spawnCollectible(type, lane, z, y) {
    const x = LANE_POSITIONS[lane + 1];
    let mesh;
    if (type === "coin") {
      const coin = new THREE4.Mesh(new THREE4.CylinderGeometry(0.38, 0.38, 0.1, 14), this.goldMat);
      coin.rotation.x = Math.PI / 2;
      mesh = coin;
    } else if (type === "diamond") {
      mesh = new THREE4.Mesh(new THREE4.OctahedronGeometry(0.45, 0), this.diamondMat);
    } else if (type === "chest") {
      const g = new THREE4.Group();
      const box = new THREE4.Mesh(new THREE4.BoxGeometry(0.85, 0.58, 0.6), this.woodObsMat);
      const trim = new THREE4.Mesh(new THREE4.BoxGeometry(0.9, 0.16, 0.64), this.goldMat);
      trim.position.y = 0.16;
      g.add(box, trim);
      mesh = g;
    } else if (type === "mystery_box") {
      const box = new THREE4.Mesh(
        new THREE4.BoxGeometry(0.72, 0.72, 0.72),
        new THREE4.MeshStandardMaterial({
          color: 12144639,
          emissive: 7019960,
          emissiveIntensity: 0.65,
          roughness: 0.25
        })
      );
      mesh = box;
    } else {
      mesh = new THREE4.Mesh(new THREE4.TorusKnotGeometry(0.28, 0.09, 28, 6), this.goldMat);
    }
    mesh.position.set(x, y, z);
    this.worldGroup.add(mesh);
    this.collectibles.push({ type, lane, x, y, z, mesh, collected: false, baseY: y });
  }
  spawnPowerUp(type, lane, z) {
    const x = LANE_POSITIONS[lane + 1];
    const colorMap = {
      magnet: 16731501,
      shield: 3725823,
      speed: 16752412,
      double_coins: 16767322,
      multiplier: 11885823,
      super_jump: 3732104
    };
    const color = colorMap[type];
    const g = new THREE4.Group();
    const core = new THREE4.Mesh(
      new THREE4.OctahedronGeometry(0.48, 0),
      new THREE4.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.1,
        roughness: 0.2
      })
    );
    const ring = new THREE4.Mesh(
      new THREE4.TorusGeometry(0.66, 0.07, 8, 18),
      new THREE4.MeshBasicMaterial({ color: 16777215 })
    );
    g.add(core, ring);
    g.position.set(x, 1.3, z);
    this.worldGroup.add(g);
    this.powerUps.push({ type, lane, x, y: 1.3, z, mesh: g, collected: false });
  }
};

// src/game/GameEngine.ts
var GameEngine = class _GameEngine {
  canvas;
  renderer;
  scene;
  camera;
  dirLight;
  hemiLight;
  timer = new THREE5.Timer();
  world;
  playerRig;
  guardianRig;
  storage;
  audio;
  callbacks;
  screen = "title";
  stats = this.freshStats();
  activePowerUps = /* @__PURE__ */ new Map();
  // Camera & Guardian chase framing constants
  static CAM_FOLLOW_Z = 7.6;
  static CAM_BASE_Y = 4.35;
  static CAM_LOOK_Y = 1.55;
  static CAM_LOOK_Z = -11;
  static CAM_CHASE_FOLLOW_Z = 11.4;
  static CAM_CHASE_BASE_Y = 5.85;
  static CAM_CHASE_LOOK_Y = 1.85;
  static CAM_CHASE_LOOK_Z = -10;
  static CAM_MAX_ABS_X = 2.55;
  static GUARDIAN_NORMAL_DIST = 11.8;
  static GUARDIAN_CLOSE_DIST = 5.2;
  static GUARDIAN_WARN_THRESHOLD = 8.4;
  static STUMBLE_DANGER_DURATION = 7;
  static STUMBLE_ANIM_DURATION = 0.65;
  static STUMBLE_SLOW_DURATION = 1.15;
  // Player physics state
  lane = 0;
  // -1, 0, 1
  playerX = 0;
  playerY = 0;
  playerZ = 0;
  velY = 0;
  isJumping = false;
  isSliding = false;
  slideTimer = 0;
  speed = 17;
  invulnTimer = 0;
  stumbleTimer = 0;
  stumbleAnimTimer = 0;
  stumbleSlowTimer = 0;
  stumbleCount = 0;
  guardianDist = _GameEngine.GUARDIAN_NORMAL_DIST;
  guardianChaseBlend = 0;
  guardianChaseSide = -1;
  guardianCurrentX = 0;
  guardianBlockingCamera = false;
  footstepTimer = 0;
  slowMoTimer = 0;
  cameraShake = 0;
  tmpGuardianBox = new THREE5.Box3();
  tmpCamToPlayer = new THREE5.Line3();
  tmpClosestPt = new THREE5.Vector3();
  tmpBoxClosestPt = new THREE5.Vector3();
  tmpProjVec = new THREE5.Vector3();
  get isGuardianClosingIn() {
    return this.screen === "playing" && (this.stumbleCount > 0 || this.guardianDist < _GameEngine.GUARDIAN_WARN_THRESHOLD);
  }
  // Cinematic & Tutorial
  cinematicTime = 0;
  lastCinBeat = -1;
  tutorialActive = false;
  tutorialStep = 0;
  // 0:left, 1:right, 2:jump, 3:slide, 4:done
  // Touch & Gamepad
  touchStartX = 0;
  touchStartY = 0;
  touchActive = false;
  lastGamepadAxis = 0;
  lastGamepadJump = false;
  lastGamepadSlide = false;
  rafId = 0;
  lastBiome = "tropical_jungle";
  hudThrottle = 0;
  constructor(canvas, storage, audio, callbacks) {
    this.canvas = canvas;
    this.storage = storage;
    this.audio = audio;
    this.callbacks = callbacks;
    this.renderer = new THREE5.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE5.SRGBColorSpace;
    this.renderer.toneMapping = THREE5.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE5.PCFShadowMap;
    this.scene = new THREE5.Scene();
    this.scene.fog = new THREE5.Fog(10213054, 30, 132);
    this.camera = new THREE5.PerspectiveCamera(62, 1, 0.2, 240);
    this.hemiLight = new THREE5.HemisphereLight(10283263, 2973230, 1.5);
    this.scene.add(this.hemiLight);
    this.dirLight = new THREE5.DirectionalLight(16771251, 3.1);
    this.dirLight.position.set(18, 23, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 75;
    this.dirLight.shadow.camera.left = -20;
    this.dirLight.shadow.camera.right = 20;
    this.dirLight.shadow.camera.top = 20;
    this.dirLight.shadow.camera.bottom = -20;
    this.dirLight.shadow.bias = -5e-4;
    this.dirLight.shadow.normalBias = 0.025;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
    this.world = new WorldManager(this.scene, this.dirLight, this.hemiLight);
    this.playerRig = new CharacterRig(storage.data.equippedCharacter);
    this.scene.add(this.playerRig.root);
    this.guardianRig = new GuardianRig(this.world.templeStoneTex, this.world.templeStoneNormal);
    this.guardianRig.root.position.set(0, 0, 9.5);
    this.scene.add(this.guardianRig.root);
    this.applyGraphicsQuality(storage.data.settings.graphicsQuality);
    this.handleResize();
    this.bindInputs();
    this.setupDebugHandle();
    this.setupTitlePose();
    this.loop(0);
  }
  freshStats() {
    return {
      score: 0,
      distance: 0,
      coins: 0,
      diamonds: 0,
      obstaclesAvoided: 0,
      jumpsOver: 0,
      slidesUnder: 0,
      powerUpsUsed: 0,
      nearMisses: 0,
      combo: 1,
      survivalSeconds: 0,
      revivedUsed: false,
      isNewRecord: false,
      completedMissionsThisRun: []
    };
  }
  applyGraphicsQuality(q) {
    const dpr = window.devicePixelRatio || 1;
    if (q === "low") {
      this.renderer.setPixelRatio(Math.min(dpr, 1));
      this.renderer.shadowMap.enabled = false;
    } else if (q === "medium") {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.dirLight.shadow.mapSize.set(1024, 1024);
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.dirLight.shadow.mapSize.set(2048, 2048);
    }
    this.world.setQuality(q);
    this.handleResize();
  }
  syncCharacterModel() {
    this.playerRig.applyCharacter(this.storage.data.equippedCharacter);
  }
  setupTitlePose() {
    this.world.resetForNewRun();
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.set(0, Math.PI, 0);
    this.playerRig.root.visible = true;
    this.guardianRig.root.position.set(0, 0, -13);
    this.guardianRig.root.rotation.y = Math.PI;
    this.guardianRig.setOpacity(1);
    this.guardianRig.root.visible = true;
    this.guardianBlockingCamera = false;
  }
  startRun(skipIntro = false) {
    this.audio.unlock();
    this.syncCharacterModel();
    this.stats = this.freshStats();
    this.activePowerUps.clear();
    this.lane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.velY = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.speed = 17.5;
    this.invulnTimer = 0;
    this.stumbleTimer = 0;
    this.stumbleAnimTimer = 0;
    this.stumbleSlowTimer = 0;
    this.stumbleCount = 0;
    this.guardianDist = _GameEngine.GUARDIAN_NORMAL_DIST;
    this.guardianChaseBlend = 0;
    this.guardianChaseSide = -1;
    this.guardianCurrentX = 0;
    this.guardianBlockingCamera = false;
    this.slowMoTimer = 0;
    this.cameraShake = 0;
    this.lastBiome = "tropical_jungle";
    this.world.resetForNewRun();
    this.guardianRig.setOpacity(1);
    const playCinematic = !skipIntro && !this.storage.data.cinematicSeen;
    if (playCinematic) {
      this.screen = "cinematic";
      this.cinematicTime = 0;
      this.lastCinBeat = -1;
      this.playerRig.root.rotation.set(0, 0, 0);
      this.playerRig.root.position.set(0, 0, 1.5);
      this.playerRig.root.visible = true;
      this.guardianRig.root.position.set(0, 0, -11.5);
      this.guardianRig.root.rotation.y = Math.PI;
      this.syncDebugState();
      this.callbacks.onScreenChange("cinematic");
    } else {
      this.enterActiveGameplay();
    }
  }
  skipCinematic() {
    if (this.screen !== "cinematic") return;
    this.storage.data.cinematicSeen = true;
    this.storage.save();
    this.enterActiveGameplay();
  }
  snapGameplayCamera() {
    const camX = Math.max(
      -_GameEngine.CAM_MAX_ABS_X,
      Math.min(_GameEngine.CAM_MAX_ABS_X, this.playerX * 0.62)
    );
    const camY = _GameEngine.CAM_BASE_Y + this.playerY * 0.42;
    const camZ = this.playerZ + _GameEngine.CAM_FOLLOW_Z;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.playerX * 0.52, _GameEngine.CAM_LOOK_Y + this.playerY * 0.28, this.playerZ + _GameEngine.CAM_LOOK_Z);
  }
  enterActiveGameplay() {
    this.storage.data.cinematicSeen = true;
    this.world.artifactGroup.visible = false;
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.visible = true;
    this.guardianDist = _GameEngine.GUARDIAN_NORMAL_DIST;
    this.guardianChaseBlend = 0;
    this.guardianChaseSide = -1;
    this.guardianCurrentX = 0;
    this.guardianRig.root.rotation.y = 0;
    this.guardianRig.root.position.set(0, 0, this.playerZ + this.guardianDist);
    this.guardianRig.setOpacity(1);
    this.guardianBlockingCamera = false;
    this.snapGameplayCamera();
    const boostLvl = this.storage.data.upgrades.start_boost ?? 0;
    if (boostLvl > 0) {
      this.activatePowerUp("speed", 2.5 + boostLvl * 1.2);
    }
    this.tutorialActive = !this.storage.data.tutorialCompleted;
    this.tutorialStep = 0;
    if (this.tutorialActive) {
      this.callbacks.onTutorialStep(0);
    }
    this.screen = "playing";
    this.syncDebugState();
    this.callbacks.onScreenChange("playing");
    this.callbacks.onHudUpdate();
  }
  skipTutorial() {
    this.tutorialActive = false;
    this.storage.data.tutorialCompleted = true;
    this.storage.save();
    this.callbacks.onTutorialStep(-1);
  }
  pause() {
    if (this.screen !== "playing") return;
    this.screen = "paused";
    this.syncDebugState();
    this.callbacks.onScreenChange("paused");
  }
  resume() {
    if (this.screen !== "paused") return;
    this.screen = "playing";
    this.syncDebugState();
    this.callbacks.onScreenChange("playing");
  }
  returnToMenu() {
    this.screen = "title";
    this.tutorialActive = false;
    this.setupTitlePose();
    this.syncDebugState();
    this.callbacks.onScreenChange("title");
  }
  reviveWithDiamonds() {
    if (this.screen !== "gameover" || this.stats.revivedUsed) return false;
    if (this.storage.data.diamonds < 5) return false;
    this.storage.data.diamonds -= 5;
    this.storage.save();
    this.stats.revivedUsed = true;
    this.stumbleCount = 0;
    this.stumbleTimer = 0;
    this.stumbleAnimTimer = 0;
    this.stumbleSlowTimer = 0;
    this.guardianDist = _GameEngine.GUARDIAN_NORMAL_DIST;
    this.guardianChaseBlend = 0;
    this.guardianCurrentX = this.playerX * 0.6;
    this.guardianBlockingCamera = false;
    this.invulnTimer = 2.6;
    this.playerY = 0;
    this.velY = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerRig.root.visible = true;
    this.guardianRig.root.rotation.y = 0;
    this.guardianRig.root.position.set(this.guardianCurrentX, 0, this.playerZ + this.guardianDist);
    this.guardianRig.setOpacity(1);
    this.world.clearObstaclesNear(this.playerZ, 28);
    this.snapGameplayCamera();
    this.audio.playPowerUp();
    this.screen = "playing";
    this.syncDebugState();
    this.callbacks.onScreenChange("playing");
    this.callbacks.onHudUpdate();
    return true;
  }
  // Controls
  moveLeft() {
    if (this.screen !== "playing") return;
    if (this.lane > -1) {
      this.lane--;
      this.audio.playLaneSwitch();
      if (this.tutorialActive && this.tutorialStep === 0) this.advanceTutorial();
    }
  }
  moveRight() {
    if (this.screen !== "playing") return;
    if (this.lane < 1) {
      this.lane++;
      this.audio.playLaneSwitch();
      if (this.tutorialActive && this.tutorialStep === 1) this.advanceTutorial();
    }
  }
  jump() {
    if (this.screen !== "playing") return;
    if (!this.isJumping) {
      this.isJumping = true;
      this.isSliding = false;
      this.slideTimer = 0;
      const superJump = this.activePowerUps.has("super_jump");
      this.velY = superJump ? 15.8 : 12.2;
      this.audio.playJump(superJump);
      if (this.tutorialActive && this.tutorialStep === 2) this.advanceTutorial();
    }
  }
  slide() {
    if (this.screen !== "playing") return;
    if (this.isJumping) {
      this.velY = -22;
    }
    this.isSliding = true;
    this.slideTimer = 0.68;
    this.audio.playSlide();
    if (this.tutorialActive && this.tutorialStep === 3) this.advanceTutorial();
  }
  advanceTutorial() {
    this.tutorialStep++;
    if (this.tutorialStep >= 4) {
      this.callbacks.onTutorialStep(4);
      setTimeout(() => {
        if (this.tutorialActive) this.skipTutorial();
      }, 2400);
    } else {
      this.callbacks.onTutorialStep(this.tutorialStep);
    }
  }
  activatePowerUp(type, customDuration) {
    const upg = this.storage.data.upgrades;
    let duration = customDuration ?? 12;
    let hitsRemaining;
    if (type === "magnet") duration = customDuration ?? 15 + upg.magnet_duration * 2.5;
    else if (type === "shield") {
      duration = customDuration ?? 18 + upg.shield_strength * 3;
      hitsRemaining = 1 + Math.floor(upg.shield_strength / 2);
    } else if (type === "speed") duration = customDuration ?? 6.5;
    else if (type === "double_coins") duration = customDuration ?? 20 + upg.double_coin_duration * 3;
    else if (type === "multiplier") duration = customDuration ?? 15 + upg.multiplier_duration * 3;
    else if (type === "super_jump") duration = customDuration ?? 14;
    this.activePowerUps.set(type, { type, remaining: duration, duration, hitsRemaining });
    this.stats.powerUpsUsed++;
    this.checkMission("m_powerups_3", 1, true);
    this.playerRig.triggerPowerUpPulse();
    this.audio.playPowerUp();
    this.callbacks.onToast(`${t("pu_" + type)}!`);
    this.callbacks.onHudUpdate();
  }
  checkMission(id, val, additive) {
    const newlyCompleted = this.storage.updateMission(id, val, additive);
    if (newlyCompleted) {
      this.stats.completedMissionsThisRun.push(id);
      this.callbacks.onToast(`${t("mission_done")} ${t(id)}`);
      this.audio.playChest();
    }
  }
  stepFixed(dt) {
    this.audio.updateAmbience(dt, this.screen === "playing");
    if (this.screen === "title") {
      this.world.update(dt, 0, 0, 0, false);
      this.playerRig.update(dt, "idle");
      this.guardianRig.update(dt, "idle");
      const tNow = performance.now() * 4e-4;
      this.camera.position.set(Math.sin(tNow) * 1.4, 2.35, 5.2);
      this.camera.lookAt(0, 1.4, -3.5);
      return;
    }
    if (this.screen === "cinematic") {
      this.updateCinematic(dt);
      return;
    }
    if (this.screen === "paused") {
      return;
    }
    if (this.screen === "gameover") {
      this.playerRig.update(dt, "fall");
      this.guardianRig.setOpacity(1);
      this.guardianRig.root.visible = true;
      const catchTargetZ = this.playerZ + 2.3;
      const catchTargetX = this.playerX * 0.92;
      const catchLerp = 1 - Math.exp(-5.8 * dt);
      this.guardianRig.root.position.x += (catchTargetX - this.guardianRig.root.position.x) * catchLerp;
      this.guardianRig.root.position.z += (catchTargetZ - this.guardianRig.root.position.z) * catchLerp;
      this.guardianRig.root.rotation.y = Math.atan2(
        -(this.playerX - this.guardianRig.root.position.x),
        -(this.playerZ - this.guardianRig.root.position.z)
      );
      this.guardianDist = Math.max(0, this.guardianRig.root.position.z - this.playerZ);
      this.guardianBlockingCamera = false;
      this.guardianRig.update(dt, "lunge");
      const goCamSide = this.playerX > 0 ? -1 : 1;
      const goCamTargetX = Math.max(-4.2, Math.min(4.2, this.playerX + goCamSide * 3.6));
      const goCamLerp = 1 - Math.exp(-3.4 * dt);
      this.camera.position.x += (goCamTargetX - this.camera.position.x) * goCamLerp;
      this.camera.position.y += (3.05 - this.camera.position.y) * goCamLerp;
      this.camera.position.z += (this.playerZ - 3.6 - this.camera.position.z) * goCamLerp;
      this.camera.lookAt(this.playerX, 1.85, this.playerZ + 1.1);
      return;
    }
    this.pollGamepad();
    let simDt = dt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      simDt = dt * 0.45;
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.stumbleAnimTimer > 0) this.stumbleAnimTimer = Math.max(0, this.stumbleAnimTimer - dt);
    if (this.stumbleSlowTimer > 0) this.stumbleSlowTimer = Math.max(0, this.stumbleSlowTimer - dt);
    if (this.stumbleTimer > 0) {
      this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
      if (this.stumbleTimer === 0 && this.stumbleCount > 0) {
        this.stumbleCount = 0;
      }
    }
    const baseSpeed = Math.min(36, 17.5 + this.stats.distance * 0.011);
    const boostMult = this.activePowerUps.has("speed") ? 1.55 : 1;
    const stumbleSlowMult = this.stumbleSlowTimer > 0 ? 0.68 + 0.32 * (1 - this.stumbleSlowTimer / _GameEngine.STUMBLE_SLOW_DURATION) : 1;
    this.speed = baseSpeed * boostMult * stumbleSlowMult;
    const dz = this.speed * simDt;
    this.playerZ -= dz;
    this.stats.distance += dz * 0.72;
    this.stats.survivalSeconds += simDt;
    const scoreMult = (this.activePowerUps.has("multiplier") ? 2 : 1) * Math.min(5, this.stats.combo);
    this.stats.score += dz * 1.6 * scoreMult;
    this.checkMission("m_dist_500", Math.floor(this.stats.distance), false);
    this.checkMission("m_survive_180", Math.floor(this.stats.survivalSeconds), false);
    this.checkMission("m_score_10000", Math.floor(this.stats.score), false);
    const targetX = LANE_POSITIONS[this.lane + 1];
    const prevX = this.playerX;
    this.playerX += (targetX - this.playerX) * Math.min(1, simDt * 16);
    const latVel = (this.playerX - prevX) / Math.max(1e-3, simDt);
    if (this.isJumping) {
      this.playerY += this.velY * simDt;
      this.velY -= 32 * simDt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velY = 0;
        this.isJumping = false;
      }
    }
    if (this.isSliding) {
      this.slideTimer -= simDt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }
    const recoveryProgress = this.stumbleCount > 0 ? 1 - Math.min(1, this.stumbleTimer / _GameEngine.STUMBLE_DANGER_DURATION) : 1;
    const targetGuardianDist = this.stumbleCount > 0 ? _GameEngine.GUARDIAN_CLOSE_DIST + (_GameEngine.GUARDIAN_NORMAL_DIST - _GameEngine.GUARDIAN_CLOSE_DIST) * (recoveryProgress * 0.35) : _GameEngine.GUARDIAN_NORMAL_DIST;
    const distRate = this.stumbleCount > 0 ? 4.4 : 2.1;
    this.guardianDist += (targetGuardianDist - this.guardianDist) * Math.min(1, dt * distRate);
    const rawChaseFactor = Math.max(
      0,
      Math.min(
        1,
        (_GameEngine.GUARDIAN_NORMAL_DIST - this.guardianDist) / (_GameEngine.GUARDIAN_NORMAL_DIST - _GameEngine.GUARDIAN_CLOSE_DIST)
      )
    );
    const targetChaseBlend = this.stumbleCount > 0 ? Math.max(0.85, rawChaseFactor) : rawChaseFactor;
    this.guardianChaseBlend += (targetChaseBlend - this.guardianChaseBlend) * Math.min(1, dt * 4.8);
    const smoothChase = this.guardianChaseBlend * this.guardianChaseBlend * (3 - 2 * this.guardianChaseBlend);
    const dynCamFollowZ = THREE5.MathUtils.lerp(
      _GameEngine.CAM_FOLLOW_Z,
      _GameEngine.CAM_CHASE_FOLLOW_Z,
      smoothChase
    );
    const dynCamBaseY = THREE5.MathUtils.lerp(
      _GameEngine.CAM_BASE_Y,
      _GameEngine.CAM_CHASE_BASE_Y,
      smoothChase
    );
    const dynCamLookY = THREE5.MathUtils.lerp(
      _GameEngine.CAM_LOOK_Y,
      _GameEngine.CAM_CHASE_LOOK_Y,
      smoothChase
    );
    const dynCamLookZ = THREE5.MathUtils.lerp(
      _GameEngine.CAM_LOOK_Z,
      _GameEngine.CAM_CHASE_LOOK_Z,
      smoothChase
    );
    const camTargetX = Math.max(
      -_GameEngine.CAM_MAX_ABS_X,
      Math.min(_GameEngine.CAM_MAX_ABS_X, this.playerX * 0.62)
    );
    const camTargetZ = this.playerZ + dynCamFollowZ;
    if (this.playerX > 0.5) {
      this.guardianChaseSide = -1;
    } else if (this.playerX < -0.5) {
      this.guardianChaseSide = 1;
    }
    const guardianZ = this.playerZ + this.guardianDist;
    const depthFromCam = Math.max(2.8, camTargetZ - guardianZ);
    const vFovRad = THREE5.MathUtils.degToRad(this.camera.fov);
    const frustumHalfW = depthFromCam * Math.tan(vFovRad * 0.5) * this.camera.aspect;
    const isPortrait = this.camera.aspect < 1;
    const edgeOffset = THREE5.MathUtils.clamp(
      frustumHalfW * (isPortrait ? 0.64 : 0.56),
      isPortrait ? 1.55 : 2.95,
      4.15
    );
    const chaseTargetX = camTargetX + this.guardianChaseSide * edgeOffset;
    const normalTargetX = this.playerX * 0.6;
    const targetGuardianX = THREE5.MathUtils.lerp(normalTargetX, chaseTargetX, smoothChase);
    this.guardianCurrentX += (targetGuardianX - this.guardianCurrentX) * Math.min(1, dt * 6.5);
    this.guardianRig.root.position.set(this.guardianCurrentX, 0, guardianZ);
    const aimAngle = Math.atan2(
      -(this.playerX - this.guardianCurrentX),
      -(this.playerZ - guardianZ)
    );
    const clampedBodyYaw = THREE5.MathUtils.clamp(aimAngle * 0.55, -0.32, 0.32) * smoothChase;
    const headTurnY = THREE5.MathUtils.clamp(aimAngle * 0.45, -0.38, 0.38) * smoothChase;
    this.guardianRig.root.rotation.y = clampedBodyYaw;
    this.guardianRig.update(
      simDt,
      "chase",
      (footSide) => {
        if (this.stumbleCount > 0 || this.guardianDist < 9.5) {
          this.audio.playGuardianStomp();
          this.addCameraShake(0.07 + smoothChase * 0.08);
          this.world.spawnBurst(
            new THREE5.Vector3(
              this.guardianCurrentX + footSide * 0.78,
              0.25,
              guardianZ - 0.15
            ),
            12101250,
            7
          );
        }
      },
      headTurnY
    );
    for (const [key, pu] of this.activePowerUps.entries()) {
      pu.remaining -= dt;
      if (pu.remaining <= 0) {
        this.activePowerUps.delete(key);
      }
    }
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    const animState = this.stumbleAnimTimer > 0 ? "stumble" : this.isJumping ? "jump" : this.isSliding ? "slide" : this.activePowerUps.has("speed") ? "sprint" : "run";
    this.playerRig.update(simDt, animState, Math.max(0.75, this.speed / 18), latVel);
    this.playerRig.setEffects(this.activePowerUps.has("shield"), this.activePowerUps.size > 0);
    if (!this.isJumping && !this.isSliding) {
      this.footstepTimer -= simDt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = Math.max(0.16, 0.34 - (this.speed - 17) * 8e-3);
        this.audio.playFootstep();
        this.world.spawnFootDust(this.playerRig.root.position);
      }
    } else if (this.isSliding && Math.random() < 0.35) {
      this.world.spawnFootDust(this.playerRig.root.position);
    }
    const biome = this.world.update(simDt, this.playerZ, this.stats.distance, this.speed, !this.tutorialActive || this.tutorialStep >= 2);
    if (biome !== this.lastBiome) {
      this.lastBiome = biome;
      this.callbacks.onToast(t("biome_" + biome));
    }
    this.checkCollisions(simDt);
    this.dirLight.position.set(this.playerX + 18, 23, this.playerZ + 12);
    this.dirLight.target.position.set(this.playerX, 0, this.playerZ - 10);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
    const shakeAmp = this.storage.data.settings.cameraShake ? this.cameraShake : 0;
    const sx = (Math.random() - 0.5) * shakeAmp;
    const sy = (Math.random() - 0.5) * shakeAmp;
    const baseFov = window.innerWidth < window.innerHeight ? 74 : 62;
    const speedFovBoost = Math.min(6, Math.max(0, (baseSpeed - 17.5) * 0.32)) + (this.activePowerUps.has("speed") ? 4.5 : 0);
    const desiredFov = baseFov + speedFovBoost;
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov += (desiredFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }
    const runBob = !this.isJumping && !this.isSliding ? Math.sin(this.stats.survivalSeconds * 11) * 0.04 : 0;
    const camTargetY = Math.max(3.4, dynCamBaseY + this.playerY * 0.42 + runBob);
    const camTrackAlpha = 1 - Math.exp(-9.5 * dt);
    const nextCamX = Math.max(
      -_GameEngine.CAM_MAX_ABS_X,
      Math.min(_GameEngine.CAM_MAX_ABS_X, this.camera.position.x + (camTargetX - this.camera.position.x) * camTrackAlpha + sx)
    );
    const nextCamY = Math.max(
      3.3,
      this.camera.position.y + (camTargetY - this.camera.position.y) * camTrackAlpha + sy
    );
    this.camera.position.set(nextCamX, nextCamY, camTargetZ);
    this.camera.lookAt(this.playerX * 0.52, dynCamLookY + this.playerY * 0.28, this.playerZ + dynCamLookZ);
    this.camera.rotation.z += Math.max(-0.04, Math.min(0.04, -latVel * 35e-4));
    this.enforceCameraOcclusion(dt);
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.callbacks.onHudUpdate();
    }
  }
  enforceCameraOcclusion(dt) {
    const camPos = this.camera.position;
    this.tmpCamToPlayer.start.copy(camPos);
    this.tmpCamToPlayer.end.set(this.playerX, this.playerY + 1, this.playerZ);
    const gPos = this.guardianRig.root.position;
    this.guardianRig.getCoreBounds(this.tmpGuardianBox);
    const clippingCameraLens = Math.abs(gPos.z - camPos.z) < 1.55 && Math.abs(gPos.x - camPos.x) < 1.9;
    const betweenCamAndPlayerZ = gPos.z < camPos.z - 0.5 && gPos.z > this.playerZ + 0.4;
    this.tmpCamToPlayer.closestPointToPoint(gPos, true, this.tmpClosestPt);
    this.tmpGuardianBox.clampPoint(this.tmpClosestPt, this.tmpBoxClosestPt);
    const distToSightline = this.tmpClosestPt.distanceTo(this.tmpBoxClosestPt);
    const obstructingPlayerSightline = betweenCamAndPlayerZ && distToSightline < 0.45;
    const isObstructing = clippingCameraLens || obstructingPlayerSightline;
    this.guardianBlockingCamera = isObstructing;
    if (isObstructing) {
      const targetOpacity = 0.35;
      const nextOpacity = this.guardianRig.getOpacity() + (targetOpacity - this.guardianRig.getOpacity()) * Math.min(1, dt * 18);
      this.guardianRig.setOpacity(nextOpacity);
    } else {
      this.guardianRig.setOpacity(1);
    }
    for (const o of this.world.obstacles) {
      if (o.z <= this.playerZ + 0.55) {
        if (!o.mesh.visible) o.mesh.visible = true;
        continue;
      }
      const inCameraClipZone = o.z > camPos.z - 2.4 && o.z < camPos.z + 1.8 && Math.abs(o.x - camPos.x) < o.halfWidth + 1.85;
      const betweenCamAndPlayer = o.z > this.playerZ + 0.55 && o.z <= camPos.z + 0.5 && o.maxY > 1.35 && Math.abs(o.x - (this.playerX * 0.55 + camPos.x * 0.45)) < o.halfWidth + 1.25;
      o.mesh.visible = !(inCameraClipZone || betweenCamAndPlayer);
    }
  }
  updateCinematic(dt) {
    this.cinematicTime += dt;
    this.world.update(dt, 0, 0, 0, false);
    const ct = this.cinematicTime;
    const beat = ct < 0.9 ? 1 : ct < 1.8 ? 2 : ct < 2.7 ? 3 : ct < 3.6 ? 4 : ct < 4.7 ? 5 : 6;
    if (beat !== this.lastCinBeat) {
      this.lastCinBeat = beat;
      this.callbacks.onCinematicCaption(`cin_${beat}`);
      if (beat === 4) {
        this.world.artifactGroup.visible = false;
        this.audio.playDiamond();
      } else if (beat === 5) {
        this.audio.playGuardianStomp();
        this.addCameraShake(0.45);
      }
    }
    if (ct < 1.8) {
      const p = ct / 1.8;
      this.camera.position.set(Math.sin(p * 1.4) * 5, 9 - p * 5.8, 18 - p * 12);
      this.camera.lookAt(0, 1.6, -4);
      this.playerRig.update(dt, "idle");
      this.guardianRig.update(dt, "idle");
    } else if (ct < 3.6) {
      const p = (ct - 1.8) / 1.8;
      this.playerRig.root.position.set(0, 0, 1.5 - p * 3.8);
      this.playerRig.update(dt, p < 0.6 ? "run" : "victory");
      this.camera.position.set(2.8 - p * 1.2, 2.3, 1.8 - p * 2.2);
      this.camera.lookAt(0, 1.4, -3.2);
      this.guardianRig.update(dt, "idle");
    } else if (ct < 4.8) {
      const p = (ct - 3.6) / 1.2;
      this.guardianRig.root.position.set(0, 0, -11 + p * 3.5);
      this.guardianRig.update(dt, "awaken");
      this.playerRig.update(dt, "stumble");
      this.camera.position.set(0, 2.6, 1.5);
      this.camera.lookAt(0, 2.4, -9);
    } else if (ct < 5.7) {
      const p = (ct - 4.8) / 0.9;
      this.playerRig.root.position.set(0, 0, -2.3 * (1 - p));
      this.playerRig.update(dt, "sprint");
      this.guardianRig.root.position.set(0, 0, _GameEngine.GUARDIAN_NORMAL_DIST);
      this.guardianRig.root.rotation.y = 0;
      this.guardianRig.update(dt, "chase");
      this.camera.position.lerp(
        new THREE5.Vector3(0, _GameEngine.CAM_BASE_Y, _GameEngine.CAM_FOLLOW_Z),
        Math.min(1, dt * 8)
      );
      this.camera.lookAt(0, 1.55, -11);
    } else {
      this.enterActiveGameplay();
    }
  }
  checkCollisions(dt) {
    const playerHeight = this.isSliding ? 0.85 : 1.75;
    const playerMinY = this.playerY;
    const playerMaxY = this.playerY + playerHeight;
    const playerHalfW = 0.42;
    const hasMagnet = this.activePowerUps.has("magnet");
    const doubleCoins = this.activePowerUps.has("double_coins");
    for (const c of this.world.collectibles) {
      if (c.collected) continue;
      if (hasMagnet && c.type === "coin") {
        const dx = this.playerX - c.x;
        const dz = this.playerZ - c.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < 110) {
          c.x += dx * Math.min(1, dt * 11);
          c.z += dz * Math.min(1, dt * 11);
          c.baseY += (this.playerY + 1 - c.baseY) * Math.min(1, dt * 11);
          c.mesh.position.set(c.x, c.baseY, c.z);
        }
      }
      if (Math.abs(c.x - this.playerX) < 0.95 && Math.abs(c.z - this.playerZ) < 1.15 && Math.abs(c.baseY - (this.playerY + 0.9)) < 1.25) {
        c.collected = true;
        if (c.type === "coin") {
          const gain = doubleCoins ? 2 : 1;
          this.stats.coins += gain;
          this.stats.score += 15 * gain;
          this.audio.playCoin(this.stats.coins);
          this.world.spawnBurst(c.mesh.position, 16767322, 5);
          this.checkMission("m_coins_100", gain, true);
        } else if (c.type === "diamond") {
          this.stats.diamonds += 1;
          this.stats.score += 150;
          this.audio.playDiamond();
          this.world.spawnBurst(c.mesh.position, 5232383, 10);
          this.checkMission("m_diamonds_5", 1, true);
        } else if (c.type === "chest") {
          const bonus = doubleCoins ? 50 : 25;
          this.stats.coins += bonus;
          this.stats.score += 300;
          this.audio.playChest();
          this.world.spawnBurst(c.mesh.position, 16765509, 14);
          this.callbacks.onToast(`+${bonus} \u{1FA99}!`);
          this.checkMission("m_coins_100", bonus, true);
        } else if (c.type === "artifact") {
          this.stats.score += 500;
          this.stats.diamonds += 1;
          this.audio.playChest();
          this.world.spawnBurst(c.mesh.position, 16769126, 14);
          this.callbacks.onToast("+500 \u2728 +1 \u{1F48E}!");
        } else if (c.type === "mystery_box") {
          const types = ["magnet", "shield", "speed", "double_coins", "multiplier", "super_jump"];
          this.activatePowerUp(types[Math.floor(Math.random() * types.length)]);
          this.world.spawnBurst(c.mesh.position, 13069311, 12);
        }
      }
    }
    for (const p of this.world.powerUps) {
      if (p.collected) continue;
      if (Math.abs(p.x - this.playerX) < 1.1 && Math.abs(p.z - this.playerZ) < 1.3) {
        p.collected = true;
        this.activatePowerUp(p.type);
        this.world.spawnBurst(p.mesh.position, 4388251, 12);
      }
    }
    for (const o of this.world.obstacles) {
      const dz = Math.abs(o.z - this.playerZ);
      const dx = Math.abs(o.x - this.playerX);
      if (!o.passed && o.z > this.playerZ + 1.2) {
        o.passed = true;
        this.stats.obstaclesAvoided++;
        this.stats.score += 25;
        if (this.stumbleCount > 0) {
          this.stumbleTimer = Math.max(0, this.stumbleTimer - 1.6);
          if (this.stumbleTimer <= 0) {
            this.stumbleCount = 0;
          }
        }
        if (o.actionRequired === "jump" && this.isJumping) {
          this.stats.jumpsOver++;
          this.checkMission("m_jump_20", 1, true);
        } else if (o.actionRequired === "slide" && this.isSliding) {
          this.stats.slidesUnder++;
          this.checkMission("m_slide_10", 1, true);
        }
      }
      if (dz < o.halfDepth + 0.45) {
        const overlapX = dx < o.halfWidth + playerHalfW;
        const overlapY = playerMaxY > o.minY + 0.08 && playerMinY < o.maxY - 0.08;
        if (overlapX && overlapY) {
          this.handleObstacleHit(o);
          return;
        }
        if (!o.nearMissAwarded && dz < 0.7 && dx < o.halfWidth + playerHalfW + 0.95 && !overlapX) {
          o.nearMissAwarded = true;
          this.triggerNearMiss();
        }
      }
    }
  }
  triggerNearMiss() {
    this.stats.nearMisses++;
    this.stats.combo = Math.min(5, this.stats.combo + 1);
    const bonus = 100 * this.stats.combo;
    this.stats.score += bonus;
    this.slowMoTimer = 0.16;
    this.audio.playNearMiss();
    this.world.spawnBurst(new THREE5.Vector3(this.playerX, 0.4, this.playerZ), 16770204, 8);
    this.callbacks.onToast(`${t("near_miss")}${bonus} (${this.stats.combo}x)`);
  }
  handleObstacleHit(o) {
    if (this.invulnTimer > 0) return;
    if (this.activePowerUps.has("speed")) {
      this.world.spawnBurst(o.mesh.position, 16754744, 12);
      o.z = this.playerZ + 25;
      o.passed = true;
      this.addCameraShake(0.18);
      this.audio.playStumble();
      return;
    }
    const shield = this.activePowerUps.get("shield");
    if (shield) {
      shield.hitsRemaining = (shield.hitsRemaining ?? 1) - 1;
      if (shield.hitsRemaining <= 0) {
        this.activePowerUps.delete("shield");
      }
      o.passed = true;
      this.invulnTimer = 1.4;
      this.audio.playShieldBreak();
      this.world.spawnBurst(this.playerRig.root.position, 3725823, 14);
      this.addCameraShake(0.22);
      this.callbacks.onToast(t("shield_saved"));
      this.callbacks.onHudUpdate();
      return;
    }
    this.stats.combo = 1;
    o.passed = true;
    if (o.fatal || this.stumbleCount >= 1) {
      this.triggerGameOver();
    } else {
      this.applyStumble();
    }
  }
  triggerStumble() {
    if (this.screen !== "playing") return;
    if (this.stumbleCount >= 1) {
      this.triggerGameOver();
    } else {
      this.applyStumble();
    }
  }
  applyStumble() {
    this.stumbleCount = 1;
    this.stumbleTimer = _GameEngine.STUMBLE_DANGER_DURATION;
    this.stumbleAnimTimer = _GameEngine.STUMBLE_ANIM_DURATION;
    this.stumbleSlowTimer = _GameEngine.STUMBLE_SLOW_DURATION;
    this.invulnTimer = 1.15;
    this.guardianDist = Math.min(this.guardianDist, 8.2);
    this.world.spawnBurst(this.playerRig.root.position, 14271126, 8);
    this.audio.playStumble();
    this.audio.playGuardianStomp();
    this.addCameraShake(0.22);
    this.callbacks.onHudUpdate();
  }
  triggerGameOver() {
    if (this.screen === "gameover") return;
    this.screen = "gameover";
    this.tutorialActive = false;
    this.guardianRig.setOpacity(1);
    this.guardianRig.root.visible = true;
    this.audio.playStumble();
    this.audio.playGameOver();
    this.addCameraShake(0.35);
    this.storage.data.coins += this.stats.coins;
    this.storage.data.diamonds += this.stats.diamonds;
    const isNewRecord = this.storage.recordRun({
      score: Math.floor(this.stats.score),
      distance: Math.floor(this.stats.distance),
      coins: this.stats.coins,
      character: this.storage.data.equippedCharacter,
      date: this.storage.getTodayStr()
    });
    this.stats.isNewRecord = isNewRecord;
    this.syncDebugState();
    this.callbacks.onScreenChange("gameover");
    this.callbacks.onGameOver({ ...this.stats });
  }
  addCameraShake(amount) {
    this.cameraShake = Math.min(0.65, this.cameraShake + amount);
  }
  bindInputs() {
    window.addEventListener("resize", this.handleResize);
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    window.addEventListener("keydown", (e) => {
      this.audio.unlock();
      if (e.code === "Escape") {
        if (this.screen === "playing") this.pause();
        else if (this.screen === "paused") this.resume();
        return;
      }
      if (this.screen === "cinematic" && (e.code === "Space" || e.code === "Enter")) {
        this.skipCinematic();
        return;
      }
      if (this.screen !== "playing") return;
      if (e.code === "KeyA" || e.code === "ArrowLeft") {
        e.preventDefault();
        this.moveLeft();
      } else if (e.code === "KeyD" || e.code === "ArrowRight") {
        e.preventDefault();
        this.moveRight();
      } else if (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "Space") {
        e.preventDefault();
        this.jump();
      } else if (e.code === "KeyS" || e.code === "ArrowDown") {
        e.preventDefault();
        this.slide();
      }
    });
    this.canvas.addEventListener(
      "touchstart",
      (e) => {
        this.audio.unlock();
        if (e.touches.length === 0) return;
        this.touchActive = true;
        this.touchStartX = e.touches[0].clientX;
        this.touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );
    this.canvas.addEventListener(
      "touchmove",
      (e) => {
        if (this.screen === "playing") e.preventDefault();
      },
      { passive: false }
    );
    this.canvas.addEventListener(
      "touchend",
      (e) => {
        if (!this.touchActive || this.screen !== "playing") return;
        this.touchActive = false;
        const touch = e.changedTouches[0];
        if (!touch) return;
        const dx = touch.clientX - this.touchStartX;
        const dy = touch.clientY - this.touchStartY;
        const sens = this.storage.data.settings.controlSensitivity || 1;
        const threshold = 32 / sens;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) this.moveLeft();
          else this.moveRight();
        } else {
          if (dy < 0) this.jump();
          else this.slide();
        }
      },
      { passive: true }
    );
  }
  pollGamepad() {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const pad = pads[0];
    if (!pad) return;
    const axisX = pad.axes[0] ?? 0;
    const dpadLeft = pad.buttons[14]?.pressed;
    const dpadRight = pad.buttons[15]?.pressed;
    const dir = dpadLeft || axisX < -0.55 ? -1 : dpadRight || axisX > 0.55 ? 1 : 0;
    if (dir !== 0 && dir !== this.lastGamepadAxis) {
      if (dir < 0) this.moveLeft();
      else this.moveRight();
    }
    this.lastGamepadAxis = dir;
    const jumpBtn = Boolean(pad.buttons[0]?.pressed || pad.buttons[12]?.pressed);
    if (jumpBtn && !this.lastGamepadJump) this.jump();
    this.lastGamepadJump = jumpBtn;
    const slideBtn = Boolean(pad.buttons[1]?.pressed || pad.buttons[13]?.pressed);
    if (slideBtn && !this.lastGamepadSlide) this.slide();
    this.lastGamepadSlide = slideBtn;
  }
  handleResize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 74 : 62;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };
  loop = (timeMs) => {
    this.rafId = requestAnimationFrame(this.loop);
    this.timer.update(timeMs);
    const dt = Math.min(0.05, Math.max(1e-3, this.timer.getDelta()));
    this.stepFixed(dt);
    this.syncDebugState();
    this.renderer.render(this.scene, this.camera);
  };
  setupDebugHandle() {
    window.game = {
      state: {
        screen: this.screen,
        score: 0,
        highScore: this.storage.data.highScore,
        lives: 2,
        distance: 0,
        coins: 0,
        diamonds: 0,
        speed: this.speed,
        biome: this.world.currentBiome,
        combo: 1,
        player: {
          lane: 0,
          x: 0,
          y: 0,
          z: 0,
          isJumping: false,
          isSliding: false,
          stumbled: false
        },
        guardianDistance: this.guardianDist,
        guardianZ: this.guardianRig.root.position.z,
        guardianOpacity: this.guardianRig.getOpacity(),
        guardianBlockingCamera: this.guardianBlockingCamera,
        guardianClosingIn: this.isGuardianClosingIn,
        guardianPos: {
          x: Number(this.guardianRig.root.position.x.toFixed(2)),
          y: Number(this.guardianRig.root.position.y.toFixed(2)),
          z: Number(this.guardianRig.root.position.z.toFixed(2))
        },
        guardianScreenNdc: { x: 0, y: 0, inView: false },
        cameraPos: {
          x: Number(this.camera.position.x.toFixed(2)),
          y: Number(this.camera.position.y.toFixed(2)),
          z: Number(this.camera.position.z.toFixed(2))
        },
        activePowerUps: []
      },
      sim: (seconds) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < steps; i++) {
          this.stepFixed(1 / 60);
        }
        this.syncDebugState();
      },
      pause: () => this.pause(),
      resume: () => this.resume(),
      startRun: (skipIntro = true) => this.startRun(skipIntro),
      skipCinematic: () => this.skipCinematic(),
      skipTutorial: () => this.skipTutorial(),
      triggerGameOver: () => this.triggerGameOver(),
      triggerStumble: () => this.triggerStumble(),
      setBiome: (b) => this.world.setForcedBiome(b),
      givePowerUp: (type) => this.activatePowerUp(type)
    };
  }
  syncDebugState() {
    if (!window.game) return;
    this.camera.updateMatrixWorld();
    const gPos = this.guardianRig.root.position;
    this.tmpProjVec.set(gPos.x, gPos.y + 3.2, gPos.z).project(this.camera);
    const inFront = gPos.z < this.camera.position.z - 0.3 || this.screen === "gameover";
    const inView = inFront && this.tmpProjVec.z >= -1 && this.tmpProjVec.z <= 1 && Math.abs(this.tmpProjVec.x) <= 1.05 && Math.abs(this.tmpProjVec.y) <= 1.05;
    window.game.state = {
      screen: this.screen,
      score: Math.floor(this.stats.score),
      highScore: Math.max(this.storage.data.highScore, Math.floor(this.stats.score)),
      lives: this.stumbleCount > 0 ? 1 : 2,
      distance: Math.floor(this.stats.distance),
      coins: this.stats.coins,
      diamonds: this.stats.diamonds,
      speed: Number(this.speed.toFixed(1)),
      biome: this.world.currentBiome,
      combo: this.stats.combo,
      player: {
        lane: this.lane,
        x: Number(this.playerX.toFixed(2)),
        y: Number(this.playerY.toFixed(2)),
        z: Number(this.playerZ.toFixed(2)),
        isJumping: this.isJumping,
        isSliding: this.isSliding,
        stumbled: this.stumbleCount > 0
      },
      guardianDistance: Number(this.guardianDist.toFixed(2)),
      guardianZ: Number(gPos.z.toFixed(2)),
      guardianOpacity: Number(this.guardianRig.getOpacity().toFixed(2)),
      guardianBlockingCamera: this.guardianBlockingCamera,
      guardianClosingIn: this.isGuardianClosingIn,
      guardianPos: {
        x: Number(gPos.x.toFixed(2)),
        y: Number(gPos.y.toFixed(2)),
        z: Number(gPos.z.toFixed(2))
      },
      guardianScreenNdc: {
        x: Number(this.tmpProjVec.x.toFixed(2)),
        y: Number(this.tmpProjVec.y.toFixed(2)),
        inView
      },
      cameraPos: {
        x: Number(this.camera.position.x.toFixed(2)),
        y: Number(this.camera.position.y.toFixed(2)),
        z: Number(this.camera.position.z.toFixed(2))
      },
      activePowerUps: Array.from(this.activePowerUps.keys())
    };
  }
  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.handleResize);
    this.renderer.dispose();
  }
};

// src/platform.ts
var STORAGE_KEY = "jungle_escape_3d_save_v1";
var memoryFallback = /* @__PURE__ */ new Map();
function createDefaultMissions() {
  return {
    m_coins_100: { id: "m_coins_100", current: 0, target: 100, completed: false, claimed: false, rewardCoins: 200, rewardDiamonds: 1 },
    m_dist_500: { id: "m_dist_500", current: 0, target: 500, completed: false, claimed: false, rewardCoins: 250, rewardDiamonds: 1 },
    m_jump_20: { id: "m_jump_20", current: 0, target: 20, completed: false, claimed: false, rewardCoins: 200, rewardDiamonds: 1 },
    m_slide_10: { id: "m_slide_10", current: 0, target: 10, completed: false, claimed: false, rewardCoins: 200, rewardDiamonds: 1 },
    m_diamonds_5: { id: "m_diamonds_5", current: 0, target: 5, completed: false, claimed: false, rewardCoins: 300, rewardDiamonds: 2 },
    m_survive_180: { id: "m_survive_180", current: 0, target: 180, completed: false, claimed: false, rewardCoins: 400, rewardDiamonds: 3 },
    m_score_10000: { id: "m_score_10000", current: 0, target: 1e4, completed: false, claimed: false, rewardCoins: 500, rewardDiamonds: 3 },
    m_powerups_3: { id: "m_powerups_3", current: 0, target: 3, completed: false, claimed: false, rewardCoins: 250, rewardDiamonds: 1 },
    m_unlock_char: { id: "m_unlock_char", current: 0, target: 1, completed: false, claimed: false, rewardCoins: 400, rewardDiamonds: 3 }
  };
}
function createDefaultSave() {
  return {
    schemaVersion: 1,
    coins: 250,
    diamonds: 8,
    highScore: 0,
    unlockedCharacters: ["alex"],
    equippedCharacter: "alex",
    upgrades: {
      magnet_duration: 0,
      shield_strength: 0,
      multiplier_duration: 0,
      start_boost: 0,
      double_coin_duration: 0
    },
    missions: createDefaultMissions(),
    dailyRewards: {
      claimedDays: [],
      lastClaimDate: null
    },
    leaderboard: [],
    settings: {
      musicVolume: 0.55,
      sfxVolume: 0.75,
      muted: false,
      graphicsQuality: "medium",
      cameraShake: true,
      controlSensitivity: 1,
      language: "en"
    },
    tutorialCompleted: false,
    cinematicSeen: false
  };
}
function hydrateSave(raw) {
  const def = createDefaultSave();
  if (!raw || typeof raw !== "object") return def;
  const r = raw;
  const validChars = new Set(CHARACTERS.map((c) => c.id));
  const unlocked = Array.isArray(r.unlockedCharacters) ? r.unlockedCharacters.filter((c) => validChars.has(c)) : [...def.unlockedCharacters];
  if (!unlocked.includes("alex")) unlocked.unshift("alex");
  const equipped = r.equippedCharacter && unlocked.includes(r.equippedCharacter) ? r.equippedCharacter : "alex";
  const missions = createDefaultMissions();
  if (r.missions && typeof r.missions === "object") {
    for (const key of Object.keys(missions)) {
      const m = r.missions[key];
      if (m && typeof m === "object") {
        missions[key] = {
          ...missions[key],
          current: Number.isFinite(m.current) ? Math.max(0, m.current) : 0,
          completed: Boolean(m.completed),
          claimed: Boolean(m.claimed)
        };
      }
    }
  }
  const upgrades = { ...def.upgrades };
  if (r.upgrades && typeof r.upgrades === "object") {
    for (const u of UPGRADES) {
      const lvl = r.upgrades[u.id];
      if (Number.isFinite(lvl)) {
        upgrades[u.id] = Math.max(0, Math.min(u.maxLevel, Math.floor(lvl)));
      }
    }
  }
  const settings = {
    ...def.settings,
    ...r.settings && typeof r.settings === "object" ? r.settings : {}
  };
  settings.musicVolume = Number.isFinite(settings.musicVolume) ? Math.max(0, Math.min(1, settings.musicVolume)) : def.settings.musicVolume;
  settings.sfxVolume = Number.isFinite(settings.sfxVolume) ? Math.max(0, Math.min(1, settings.sfxVolume)) : def.settings.sfxVolume;
  settings.controlSensitivity = Number.isFinite(settings.controlSensitivity) ? Math.max(0.5, Math.min(1.5, settings.controlSensitivity)) : 1;
  return {
    schemaVersion: 1,
    coins: Number.isFinite(r.coins) ? Math.max(0, Math.floor(r.coins)) : def.coins,
    diamonds: Number.isFinite(r.diamonds) ? Math.max(0, Math.floor(r.diamonds)) : def.diamonds,
    highScore: Number.isFinite(r.highScore) ? Math.max(0, Math.floor(r.highScore)) : 0,
    unlockedCharacters: unlocked,
    equippedCharacter: equipped,
    upgrades,
    missions,
    dailyRewards: {
      claimedDays: Array.isArray(r.dailyRewards?.claimedDays) ? r.dailyRewards.claimedDays.filter((d) => Number.isFinite(d) && d >= 1 && d <= 7) : [],
      lastClaimDate: typeof r.dailyRewards?.lastClaimDate === "string" ? r.dailyRewards.lastClaimDate : null
    },
    leaderboard: Array.isArray(r.leaderboard) ? r.leaderboard.slice(0, 10) : [],
    settings,
    tutorialCompleted: Boolean(r.tutorialCompleted),
    cinematicSeen: Boolean(r.cinematicSeen)
  };
}
var PlatformStorage = class {
  data = createDefaultSave();
  listeners = /* @__PURE__ */ new Set();
  unsubAutoSave;
  async init() {
    let raw = null;
    try {
      if (window.pillowfort?.storage) {
        const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 1200));
        raw = await Promise.race([window.pillowfort.storage.get(STORAGE_KEY, null), timeout]);
      } else {
        const str = this.readLocal(STORAGE_KEY);
        if (str) raw = JSON.parse(str);
      }
    } catch {
      raw = null;
    }
    this.data = hydrateSave(raw);
    if (window.pillowfort?.storage?.onAutoSave) {
      this.unsubAutoSave = window.pillowfort.storage.onAutoSave(
        () => ({ [STORAGE_KEY]: this.data }),
        { intervalMs: 12e3 }
      );
    }
    this.notify();
    return this.data;
  }
  dispose() {
    this.unsubAutoSave?.();
  }
  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  notify() {
    for (const fn of this.listeners) fn();
  }
  save() {
    try {
      if (window.pillowfort?.storage) {
        void window.pillowfort.storage.set(STORAGE_KEY, this.data);
      } else {
        this.writeLocal(STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch {
      memoryFallback.set(STORAGE_KEY, JSON.stringify(this.data));
    }
    this.notify();
  }
  readLocal(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  }
  writeLocal(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch {
      memoryFallback.set(key, val);
    }
  }
  resetAll() {
    this.data = createDefaultSave();
    this.save();
  }
  getTodayStr() {
    const d = /* @__PURE__ */ new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  canClaimDailyToday() {
    const today = this.getTodayStr();
    if (this.data.dailyRewards.lastClaimDate === today) return false;
    return this.data.dailyRewards.claimedDays.length < 7;
  }
  getNextDailyDay() {
    const claimed = this.data.dailyRewards.claimedDays;
    for (let d = 1; d <= 7; d++) {
      if (!claimed.includes(d)) return d;
    }
    return 7;
  }
  claimDailyReward() {
    if (!this.canClaimDailyToday()) return null;
    const day = this.getNextDailyDay();
    const row = DAILY_REWARDS_TABLE.find((r) => r.day === day);
    if (!row) return null;
    this.data.coins += row.coins;
    this.data.diamonds += row.diamonds;
    this.data.dailyRewards.claimedDays.push(day);
    this.data.dailyRewards.lastClaimDate = this.getTodayStr();
    this.save();
    return { day, coins: row.coins, diamonds: row.diamonds };
  }
  buyOrEquipCharacter(id) {
    const cfg = CHARACTERS.find((c) => c.id === id);
    if (!cfg) return false;
    if (this.data.unlockedCharacters.includes(id)) {
      this.data.equippedCharacter = id;
      this.save();
      return true;
    }
    if (this.data.coins < cfg.costCoins || this.data.diamonds < cfg.costDiamonds) {
      return false;
    }
    this.data.coins -= cfg.costCoins;
    this.data.diamonds -= cfg.costDiamonds;
    this.data.unlockedCharacters.push(id);
    this.data.equippedCharacter = id;
    this.updateMission("m_unlock_char", 1, true);
    this.save();
    return true;
  }
  getUpgradeCost(id) {
    const cfg = UPGRADES.find((u) => u.id === id);
    const lvl = this.data.upgrades[id] ?? 0;
    return cfg.baseCost + lvl * cfg.stepCost;
  }
  buyUpgrade(id) {
    const cfg = UPGRADES.find((u) => u.id === id);
    if (!cfg) return false;
    const lvl = this.data.upgrades[id] ?? 0;
    if (lvl >= cfg.maxLevel) return false;
    const cost = this.getUpgradeCost(id);
    if (this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.data.upgrades[id] = lvl + 1;
    this.save();
    return true;
  }
  updateMission(id, value, additive = true) {
    const m = this.data.missions[id];
    if (!m || m.completed) return false;
    m.current = additive ? m.current + value : Math.max(m.current, value);
    if (m.current >= m.target) {
      m.current = m.target;
      m.completed = true;
      return true;
    }
    return false;
  }
  claimMission(id) {
    const m = this.data.missions[id];
    if (!m || !m.completed || m.claimed) return false;
    m.claimed = true;
    this.data.coins += m.rewardCoins;
    this.data.diamonds += m.rewardDiamonds;
    this.save();
    return true;
  }
  hasUnclaimedMissions() {
    return Object.values(this.data.missions).some((m) => m.completed && !m.claimed);
  }
  recordRun(entry) {
    let isNewRecord = false;
    if (entry.score > this.data.highScore) {
      this.data.highScore = entry.score;
      isNewRecord = true;
    }
    this.data.leaderboard.push(entry);
    this.data.leaderboard.sort((a, b) => b.score - a.score);
    this.data.leaderboard = this.data.leaderboard.slice(0, 10);
    this.save();
    return isNewRecord;
  }
};

// src/ui/UIManager.ts
var POWERUP_ICONS = {
  magnet: "\u{1F9F2}",
  shield: "\u{1F6E1}\uFE0F",
  speed: "\u26A1",
  double_coins: "\u{1FA99}",
  multiplier: "\u2728",
  super_jump: "\u{1F998}"
};
var UIManager = class {
  root;
  storage;
  audio;
  engine;
  activeModal = null;
  shopTab = "characters";
  lastGameOverStats = null;
  resetArmed = false;
  toastTimer = 0;
  // Persistent DOM refs for fast HUD updates
  menuEl;
  cinematicEl;
  cinematicCaptionEl;
  hudEl;
  toastEl;
  tutBannerEl;
  modalBackdropEl;
  hudScoreEl;
  hudBestEl;
  hudDistEl;
  hudMultEl;
  hudCoinsEl;
  hudDiamondsEl;
  hudPowerupsEl;
  hudMissionEl;
  hudBiomeEl;
  guardianWarningEl;
  constructor(root, storage, audio) {
    this.root = root;
    this.storage = storage;
    this.audio = audio;
    setLanguage(storage.data.settings.language);
    this.buildShell();
  }
  attachEngine(engine) {
    this.engine = engine;
    this.renderMenu();
    this.onScreenChange("title");
  }
  buildShell() {
    this.root.innerHTML = "";
    this.menuEl = document.createElement("div");
    this.menuEl.id = "screen-menu";
    this.cinematicEl = document.createElement("div");
    this.cinematicEl.id = "screen-cinematic";
    this.cinematicEl.classList.add("hidden");
    this.cinematicEl.innerHTML = `
      <div class="cinematic-top">
        <button id="btn-skip-cin" class="btn-gold interactive">${t("skip")} \u23ED</button>
      </div>
      <div id="cin-caption" class="plate cinematic-caption display-font"></div>
    `;
    this.cinematicCaptionEl = this.cinematicEl.querySelector("#cin-caption");
    this.cinematicEl.querySelector("#btn-skip-cin").addEventListener("click", () => {
      this.audio.unlock();
      this.audio.playClick();
      this.engine.skipCinematic();
    });
    this.hudEl = document.createElement("div");
    this.hudEl.id = "screen-hud";
    this.hudEl.classList.add("hidden");
    this.buildHudDom();
    this.toastEl = document.createElement("div");
    this.toastEl.id = "hud-toast";
    this.toastEl.className = "plate";
    this.guardianWarningEl = document.createElement("div");
    this.guardianWarningEl.id = "guardian-warning";
    this.guardianWarningEl.textContent = `\u26A0\uFE0F ${t("stumble_warn")}`;
    this.tutBannerEl = document.createElement("div");
    this.tutBannerEl.id = "tutorial-banner";
    this.tutBannerEl.className = "plate hidden interactive";
    this.modalBackdropEl = document.createElement("div");
    this.modalBackdropEl.className = "modal-backdrop hidden";
    this.root.append(
      this.menuEl,
      this.cinematicEl,
      this.hudEl,
      this.toastEl,
      this.guardianWarningEl,
      this.tutBannerEl,
      this.modalBackdropEl
    );
  }
  buildHudDom() {
    this.hudEl.innerHTML = `
      <div class="hud-top">
        <div class="hud-left-col">
          <div class="plate hud-score-box">
            <div>
              <span id="hud-score" class="hud-score-main">0</span>
              <span id="hud-mult" class="hud-mult-badge">1x</span>
            </div>
            <div class="hud-sub-row">
              <span id="hud-best">${t("best")}: 0</span>
              <span id="hud-dist">0 m</span>
            </div>
          </div>
        </div>
        <div class="hud-right-col">
          <div class="plate stat-pill"><span class="icon">\u{1FA99}</span><span id="hud-coins">0</span></div>
          <div class="plate stat-pill"><span class="icon">\u{1F48E}</span><span id="hud-diamonds">0</span></div>
          <button id="btn-hud-pause" class="btn-emerald hud-pause-btn interactive" aria-label="Pause">\u23F8</button>
        </div>
      </div>
      <div id="hud-powerups" class="hud-mid-left"></div>
      <div class="hud-bottom">
        <div id="hud-mission" class="plate hud-mission-pill"></div>
        <div id="hud-biome" class="plate hud-biome-pill display-font"></div>
      </div>
    `;
    this.hudScoreEl = this.hudEl.querySelector("#hud-score");
    this.hudBestEl = this.hudEl.querySelector("#hud-best");
    this.hudDistEl = this.hudEl.querySelector("#hud-dist");
    this.hudMultEl = this.hudEl.querySelector("#hud-mult");
    this.hudCoinsEl = this.hudEl.querySelector("#hud-coins");
    this.hudDiamondsEl = this.hudEl.querySelector("#hud-diamonds");
    this.hudPowerupsEl = this.hudEl.querySelector("#hud-powerups");
    this.hudMissionEl = this.hudEl.querySelector("#hud-mission");
    this.hudBiomeEl = this.hudEl.querySelector("#hud-biome");
    this.hudEl.querySelector("#btn-hud-pause").addEventListener("click", () => {
      this.audio.unlock();
      this.audio.playClick();
      this.engine.pause();
    });
  }
  renderMenu() {
    const d = this.storage.data;
    const dailyDot = this.storage.canClaimDailyToday() ? '<span class="badge-dot"></span>' : "";
    const missionDot = this.storage.hasUnclaimedMissions() ? '<span class="badge-dot"></span>' : "";
    this.menuEl.innerHTML = `
      <div class="menu-top-bar">
        <div class="currency-strip">
          <div class="plate stat-pill"><span class="icon">\u{1FA99}</span><span>${d.coins.toLocaleString()}</span></div>
          <div class="plate stat-pill"><span class="icon">\u{1F48E}</span><span>${d.diamonds.toLocaleString()}</span></div>
        </div>
        <div class="plate stat-pill">
          <span class="icon">\u{1F3C6}</span>
          <span>${t("best")}: ${d.highScore.toLocaleString()}</span>
        </div>
      </div>

      <div class="menu-hero">
        <div class="logo-emblem">
          <div class="logo-crest display-font">
            <span class="logo-crest-line"></span>
            <span>\u2726 EXPEDITION \u2726</span>
            <span class="logo-crest-line"></span>
          </div>
          <h1 class="game-logo display-font gold-text">${t("title")}</h1>
        </div>
        <div class="game-subtitle">${t("subtitle")}</div>
        <button id="btn-play" class="btn-gold play-cta interactive">${t("play")}</button>
      </div>

      <div class="menu-nav">
        <button data-modal="shop" class="btn-emerald interactive">\u{1F9ED} ${t("shop")}</button>
        <button data-modal="daily" class="btn-emerald interactive">\u{1F381} ${t("daily")}${dailyDot}</button>
        <button data-modal="missions" class="btn-emerald interactive">\u{1F4DC} ${t("missions")}${missionDot}</button>
        <button data-modal="leaderboard" class="btn-emerald interactive">\u{1F3C6} ${t("leaderboard")}</button>
        <button data-modal="settings" class="btn-emerald interactive">\u2699\uFE0F ${t("settings")}</button>
        <button data-modal="howto" class="btn-emerald interactive">\u2753 ${t("howto")}</button>
      </div>
    `;
    this.menuEl.querySelector("#btn-play").addEventListener("click", () => {
      this.audio.unlock();
      this.audio.playClick();
      this.closeModal();
      this.engine.startRun(false);
    });
    this.menuEl.querySelectorAll("[data-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playClick();
        const modal = btn.dataset.modal;
        this.openModal(modal);
      });
    });
    const skipBtn = this.cinematicEl.querySelector("#btn-skip-cin");
    if (skipBtn) skipBtn.textContent = `${t("skip")} \u23ED`;
    if (this.guardianWarningEl) this.guardianWarningEl.textContent = `\u26A0\uFE0F ${t("stumble_warn")}`;
  }
  onScreenChange(screen) {
    this.menuEl.classList.toggle("hidden", screen !== "title");
    this.cinematicEl.classList.toggle("hidden", screen !== "cinematic");
    this.hudEl.classList.toggle("hidden", screen !== "playing" && screen !== "paused");
    if (screen !== "playing") {
      this.guardianWarningEl.classList.remove("visible");
    }
    if (screen === "title") {
      this.tutBannerEl.classList.add("hidden");
      this.renderMenu();
      if (this.activeModal === "pause" || this.activeModal === "gameover") {
        this.closeModal();
      }
    } else if (screen === "playing") {
      this.closeModal();
      this.updateHud();
    } else if (screen === "paused") {
      this.openModal("pause");
    } else if (screen === "gameover") {
      this.tutBannerEl.classList.add("hidden");
      this.openModal("gameover");
    }
  }
  onCinematicCaption(key) {
    this.cinematicCaptionEl.textContent = t(key);
  }
  onTutorialStep(step) {
    if (step < 0) {
      this.tutBannerEl.classList.add("hidden");
      return;
    }
    const steps = [
      { icon: "\u2B05\uFE0F", key: "tut_left" },
      { icon: "\u27A1\uFE0F", key: "tut_right" },
      { icon: "\u2B06\uFE0F", key: "tut_jump" },
      { icon: "\u2B07\uFE0F", key: "tut_slide" },
      { icon: "\u{1FA99}", key: "tut_done" }
    ];
    const info = steps[Math.min(step, steps.length - 1)];
    this.tutBannerEl.classList.remove("hidden");
    this.tutBannerEl.innerHTML = `
      <span class="tut-arrow">${info.icon}</span>
      <span style="flex:1;font-size:14px;line-height:1.3">${t(info.key)}</span>
      <button id="btn-skip-tut" class="btn-emerald" style="padding:6px 12px;font-size:12px">${t("skip_tutorial")}</button>
    `;
    this.tutBannerEl.querySelector("#btn-skip-tut").addEventListener("click", () => {
      this.audio.playClick();
      this.engine.skipTutorial();
    });
  }
  showToast(msg) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add("visible");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove("visible");
    }, 1800);
  }
  onGameOver(stats) {
    this.lastGameOverStats = stats;
    this.openModal("gameover");
  }
  updateHud() {
    if (!this.engine) return;
    const s = this.engine.stats;
    const best = Math.max(this.storage.data.highScore, Math.floor(s.score));
    const mult = (this.engine.activePowerUps.has("multiplier") ? 2 : 1) * Math.min(5, s.combo);
    this.hudScoreEl.textContent = Math.floor(s.score).toLocaleString();
    this.hudBestEl.textContent = `${t("best")}: ${best.toLocaleString()}`;
    this.hudDistEl.textContent = `${Math.floor(s.distance)} m`;
    this.hudMultEl.textContent = `${mult}x`;
    this.hudCoinsEl.textContent = s.coins.toLocaleString();
    this.hudDiamondsEl.textContent = s.diamonds.toLocaleString();
    this.hudBiomeEl.textContent = t("biome_" + this.engine.world.currentBiome);
    this.guardianWarningEl.classList.toggle("visible", this.engine.isGuardianClosingIn);
    let puHtml = "";
    for (const pu of this.engine.activePowerUps.values()) {
      const pct = Math.max(0, Math.min(100, pu.remaining / pu.duration * 100));
      puHtml += `
        <div class="plate powerup-pill">
          <span>${POWERUP_ICONS[pu.type]}</span>
          <div style="flex:1">
            <div style="font-size:11px;display:flex;justify-content:space-between">
              <span>${t("pu_" + pu.type)}</span>
              <span>${Math.ceil(pu.remaining)}s</span>
            </div>
            <div class="powerup-bar-wrap"><div class="powerup-bar-fill" style="width:${pct}%"></div></div>
          </div>
        </div>
      `;
    }
    this.hudPowerupsEl.innerHTML = puHtml;
    const nextMission = Object.values(this.storage.data.missions).find((m) => !m.completed);
    if (nextMission) {
      this.hudMissionEl.style.display = "block";
      this.hudMissionEl.textContent = `\u{1F4DC} ${t(nextMission.id)} (${Math.floor(nextMission.current)}/${nextMission.target})`;
    } else {
      this.hudMissionEl.style.display = "none";
    }
  }
  openModal(id) {
    this.activeModal = id;
    this.resetArmed = false;
    if (!id) {
      this.closeModal();
      return;
    }
    this.modalBackdropEl.classList.remove("hidden");
    this.renderActiveModal();
  }
  closeModal() {
    this.activeModal = null;
    this.modalBackdropEl.classList.add("hidden");
    this.modalBackdropEl.innerHTML = "";
    if (this.engine?.screen === "title") {
      this.renderMenu();
    }
  }
  renderActiveModal() {
    if (!this.activeModal) return;
    if (this.activeModal === "shop") this.renderShopModal();
    else if (this.activeModal === "daily") this.renderDailyModal();
    else if (this.activeModal === "missions") this.renderMissionsModal();
    else if (this.activeModal === "leaderboard") this.renderLeaderboardModal();
    else if (this.activeModal === "settings") this.renderSettingsModal();
    else if (this.activeModal === "howto") this.renderHowToModal();
    else if (this.activeModal === "pause") this.renderPauseModal();
    else if (this.activeModal === "gameover") this.renderGameOverModal();
  }
  renderShopModal() {
    const d = this.storage.data;
    const charsHtml = CHARACTERS.map((c) => {
      const unlocked = d.unlockedCharacters.includes(c.id);
      const equipped = d.equippedCharacter === c.id;
      const costParts = [];
      if (c.costCoins > 0) costParts.push(`${c.costCoins} \u{1FA99}`);
      if (c.costDiamonds > 0) costParts.push(`${c.costDiamonds} \u{1F48E}`);
      const btnLabel = equipped ? t("equipped") : unlocked ? t("equip") : `${t("buy")} (${costParts.join(" + ")})`;
      const btnClass = equipped ? "btn-emerald" : unlocked ? "btn-gold" : "btn-emerald";
      return `
        <div class="item-card ${equipped ? "equipped" : ""}">
          <div class="char-swatch" style="background:${c.swatchGradient}">${c.icon}</div>
          <div>
            <div class="display-font" style="font-size:17px;color:var(--gold-bright)">${t("char_" + c.id)}</div>
            <div style="font-size:12px;color:var(--text-muted)">${t("char_" + c.id + "_desc")}</div>
          </div>
          <button data-char="${c.id}" class="${btnClass}" style="width:100%;font-size:13px;padding:7px 10px" ${equipped ? "disabled" : ""}>${btnLabel}</button>
        </div>
      `;
    }).join("");
    const upgHtml = UPGRADES.map((u) => {
      const lvl = d.upgrades[u.id] ?? 0;
      const maxed = lvl >= u.maxLevel;
      const cost = this.storage.getUpgradeCost(u.id);
      const pct = lvl / u.maxLevel * 100;
      return `
        <div class="list-row">
          <div style="flex:1;min-width:190px">
            <div class="display-font" style="font-size:16px">${u.icon} ${t("upg_" + u.id)} <span style="color:var(--gold-bright)">${t("level")} ${lvl}/${u.maxLevel}</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>
          <button data-upg="${u.id}" class="${maxed ? "btn-emerald" : "btn-gold"}" style="font-size:14px;padding:7px 14px" ${maxed ? "disabled" : ""}>
            ${maxed ? t("maxed") : `${cost} \u{1FA99}`}
          </button>
        </div>
      `;
    }).join("");
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">\u{1F9ED} ${t("shop")}</h2>
          <div style="display:flex;gap:10px;align-items:center">
            <span style="font-size:14px">\u{1FA99} ${d.coins} &nbsp; \u{1F48E} ${d.diamonds}</span>
            <button id="modal-close" class="btn-emerald" style="padding:6px 12px">\u2715</button>
          </div>
        </div>
        <div class="modal-body">
          <div class="tab-row">
            <button id="tab-chars" class="tab-btn ${this.shopTab === "characters" ? "active" : ""}">${t("characters")}</button>
            <button id="tab-upgs" class="tab-btn ${this.shopTab === "upgrades" ? "active" : ""}">${t("upgrades")}</button>
          </div>
          ${this.shopTab === "characters" ? `<div class="card-grid">${charsHtml}</div>` : upgHtml}
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector("#modal-close").addEventListener("click", () => {
      this.audio.playClick();
      this.closeModal();
    });
    this.modalBackdropEl.querySelector("#tab-chars").addEventListener("click", () => {
      this.audio.playClick();
      this.shopTab = "characters";
      this.renderShopModal();
    });
    this.modalBackdropEl.querySelector("#tab-upgs").addEventListener("click", () => {
      this.audio.playClick();
      this.shopTab = "upgrades";
      this.renderShopModal();
    });
    this.modalBackdropEl.querySelectorAll("[data-char]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.char;
        if (this.storage.buyOrEquipCharacter(id)) {
          this.audio.playChest();
          this.engine.syncCharacterModel();
          this.renderShopModal();
        } else {
          this.audio.playStumble();
        }
      });
    });
    this.modalBackdropEl.querySelectorAll("[data-upg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.upg;
        if (this.storage.buyUpgrade(id)) {
          this.audio.playPowerUp();
          this.renderShopModal();
        } else {
          this.audio.playStumble();
        }
      });
    });
  }
  renderDailyModal() {
    const claimed = this.storage.data.dailyRewards.claimedDays;
    const canClaim = this.storage.canClaimDailyToday();
    const nextDay = this.storage.getNextDailyDay();
    const cards = DAILY_REWARDS_TABLE.map((row) => {
      const isClaimed = claimed.includes(row.day);
      const isToday = canClaim && row.day === nextDay;
      return `
        <div class="item-card ${isToday ? "equipped" : ""}">
          <div class="display-font" style="color:var(--gold-bright);font-size:15px">${t("day")} ${row.day}</div>
          <div style="font-size:14px;font-weight:700">${t(row.labelKey)}</div>
          <div style="font-size:12px;color:var(--text-muted)">
            ${row.coins > 0 ? `+${row.coins} \u{1FA99}` : ""} ${row.diamonds > 0 ? `+${row.diamonds} \u{1F48E}` : ""}
          </div>
          ${isClaimed ? `<button class="btn-emerald" disabled style="font-size:12px;padding:6px">\u2713 ${t("claimed")}</button>` : isToday ? `<button id="btn-claim-daily" class="btn-gold" style="font-size:13px;padding:7px">${t("claim")}</button>` : `<button class="btn-emerald" disabled style="font-size:12px;padding:6px;opacity:0.55">\u{1F512}</button>`}
        </div>
      `;
    }).join("");
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">\u{1F381} ${t("daily")}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">\u2715</button>
        </div>
        <div class="modal-body">
          <div class="card-grid">${cards}</div>
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector("#modal-close").addEventListener("click", () => {
      this.audio.playClick();
      this.closeModal();
    });
    this.modalBackdropEl.querySelector("#btn-claim-daily")?.addEventListener("click", () => {
      const res = this.storage.claimDailyReward();
      if (res) {
        this.audio.playChest();
        this.renderDailyModal();
      }
    });
  }
  renderMissionsModal() {
    const rows = Object.values(this.storage.data.missions).map((m) => {
      const pct = Math.min(100, m.current / m.target * 100);
      const btn = m.claimed ? `<button class="btn-emerald" disabled style="font-size:12px;padding:6px 12px">\u2713 ${t("claimed")}</button>` : m.completed ? `<button data-claim-mission="${m.id}" class="btn-gold" style="font-size:13px;padding:7px 14px">${t("claim")}</button>` : `<span style="font-size:12px;color:var(--gold-bright)">+${m.rewardCoins}\u{1FA99} +${m.rewardDiamonds}\u{1F48E}</span>`;
      return `
          <div class="list-row">
            <div style="flex:1;min-width:200px">
              <div style="font-size:14px;font-weight:700">${t(m.id)} <span style="color:var(--text-muted)">(${Math.floor(m.current)}/${m.target})</span></div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
            ${btn}
          </div>
        `;
    }).join("");
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">\u{1F4DC} ${t("missions")}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">\u2715</button>
        </div>
        <div class="modal-body">${rows}</div>
      </div>
    `;
    this.modalBackdropEl.querySelector("#modal-close").addEventListener("click", () => {
      this.audio.playClick();
      this.closeModal();
    });
    this.modalBackdropEl.querySelectorAll("[data-claim-mission]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.storage.claimMission(btn.dataset.claimMission)) {
          this.audio.playChest();
          this.renderMissionsModal();
        }
      });
    });
  }
  renderLeaderboardModal() {
    const list = this.storage.data.leaderboard;
    const bodyHtml = list.length === 0 ? `<div style="text-align:center;padding:24px;color:var(--text-muted)">${t("no_runs")}</div>` : list.map(
      (entry, idx) => `
          <div class="list-row">
            <div class="display-font" style="font-size:18px;color:var(--gold-bright);min-width:34px">#${idx + 1}</div>
            <div style="flex:1">
              <div class="display-font" style="font-size:17px">${entry.score.toLocaleString()} pts</div>
              <div style="font-size:12px;color:var(--text-muted)">${t("char_" + entry.character)} \u2022 ${entry.distance}m \u2022 ${entry.coins} \u{1FA99}</div>
            </div>
            <div style="font-size:12px;color:var(--text-muted)">${entry.date}</div>
          </div>
        `
    ).join("");
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">\u{1F3C6} ${t("local_top_10")}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">\u2715</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;
    this.modalBackdropEl.querySelector("#modal-close").addEventListener("click", () => {
      this.audio.playClick();
      this.closeModal();
    });
  }
  renderSettingsModal() {
    const s = this.storage.data.settings;
    const qualities = ["low", "medium", "high"];
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">\u2699\uFE0F ${t("settings")}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">\u2715</button>
        </div>
        <div class="modal-body">
          <div class="setting-row">
            <span>${t("music_vol")}</span>
            <input id="set-music" type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" />
          </div>
          <div class="setting-row">
            <span>${t("sfx_vol")}</span>
            <input id="set-sfx" type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" />
          </div>
          <div class="setting-row">
            <span>${t("mute_all")}</span>
            <button id="set-mute" class="seg-btn ${s.muted ? "active" : ""}">${s.muted ? t("on") : t("off")}</button>
          </div>
          <div class="setting-row">
            <span>${t("graphics")}</span>
            <div class="seg-group">
              ${qualities.map((q) => `<button data-qual="${q}" class="seg-btn ${s.graphicsQuality === q ? "active" : ""}">${t(q)}</button>`).join("")}
            </div>
          </div>
          <div class="setting-row">
            <span>${t("camera_shake")}</span>
            <button id="set-shake" class="seg-btn ${s.cameraShake ? "active" : ""}">${s.cameraShake ? t("on") : t("off")}</button>
          </div>
          <div class="setting-row">
            <span>${t("sensitivity")}</span>
            <input id="set-sens" type="range" min="0.5" max="1.5" step="0.1" value="${s.controlSensitivity}" />
          </div>
          <div class="setting-row">
            <span>${t("language")}</span>
            <div class="seg-group">
              <button data-lang="en" class="seg-btn ${s.language === "en" ? "active" : ""}">English</button>
              <button data-lang="hi" class="seg-btn ${s.language === "hi" ? "active" : ""}">\u0939\u093F\u0928\u094D\u0926\u0940</button>
            </div>
          </div>
          <div class="setting-row">
            <span>${t("fullscreen")}</span>
            <button id="set-fs" class="btn-emerald" style="padding:6px 12px;font-size:13px">\u26F6 ${t("fullscreen")}</button>
          </div>
          <div class="setting-row" style="border:none">
            <span>${t("reset_progress")}</span>
            <button id="set-reset" class="btn-danger" style="padding:6px 12px;font-size:13px">${this.resetArmed ? t("reset_confirm") : t("reset_progress")}</button>
          </div>
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector("#modal-close").addEventListener("click", () => {
      this.audio.playClick();
      if (this.engine.screen === "paused") this.openModal("pause");
      else this.closeModal();
    });
    this.modalBackdropEl.querySelector("#set-music").addEventListener("input", (e) => {
      s.musicVolume = Number(e.target.value);
      this.audio.applySettings(s);
      this.storage.save();
    });
    this.modalBackdropEl.querySelector("#set-sfx").addEventListener("input", (e) => {
      s.sfxVolume = Number(e.target.value);
      this.audio.applySettings(s);
      this.storage.save();
    });
    this.modalBackdropEl.querySelector("#set-mute").addEventListener("click", () => {
      s.muted = !s.muted;
      this.audio.applySettings(s);
      this.storage.save();
      this.renderSettingsModal();
    });
    this.modalBackdropEl.querySelectorAll("[data-qual]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.graphicsQuality = btn.dataset.qual;
        this.engine.applyGraphicsQuality(s.graphicsQuality);
        this.storage.save();
        this.audio.playClick();
        this.renderSettingsModal();
      });
    });
    this.modalBackdropEl.querySelector("#set-shake").addEventListener("click", () => {
      s.cameraShake = !s.cameraShake;
      this.storage.save();
      this.audio.playClick();
      this.renderSettingsModal();
    });
    this.modalBackdropEl.querySelector("#set-sens").addEventListener("input", (e) => {
      s.controlSensitivity = Number(e.target.value);
      this.storage.save();
    });
    this.modalBackdropEl.querySelectorAll("[data-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.language = btn.dataset.lang;
        setLanguage(s.language);
        this.storage.save();
        this.audio.playClick();
        this.renderMenu();
        this.renderSettingsModal();
      });
    });
    this.modalBackdropEl.querySelector("#set-fs").addEventListener("click", () => {
      this.audio.playClick();
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {
        });
      } else {
        void document.exitFullscreen?.().catch(() => {
        });
      }
    });
    this.modalBackdropEl.querySelector("#set-reset").addEventListener("click", () => {
      if (!this.resetArmed) {
        this.resetArmed = true;
        this.renderSettingsModal();
      } else {
        this.storage.resetAll();
        setLanguage(this.storage.data.settings.language);
        this.audio.applySettings(this.storage.data.settings);
        this.engine.syncCharacterModel();
        this.resetArmed = false;
        this.renderMenu();
        this.renderSettingsModal();
      }
    });
  }
  renderHowToModal() {
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">\u2753 ${t("howto")}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">\u2715</button>
        </div>
        <div class="modal-body" style="line-height:1.5;font-size:14px">
          <div class="list-row">\u2328\uFE0F ${t("howto_desktop")}</div>
          <div class="list-row">\u{1F4F1} ${t("howto_mobile")}</div>
          <div class="list-row">\u2728 ${t("howto_tips")}</div>
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector("#modal-close").addEventListener("click", () => {
      this.audio.playClick();
      this.closeModal();
    });
  }
  renderPauseModal() {
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel" style="max-width:420px">
        <div class="modal-header">
          <h2 class="modal-title">\u23F8 ${t("pause")}</h2>
        </div>
        <div class="modal-body" style="gap:10px">
          <button id="btn-resume" class="btn-gold">${t("resume")}</button>
          <button id="btn-restart" class="btn-emerald">${t("restart")}</button>
          <button id="btn-pause-settings" class="btn-emerald">\u2699\uFE0F ${t("settings")}</button>
          <button id="btn-pause-menu" class="btn-emerald">${t("main_menu")}</button>
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector("#btn-resume").addEventListener("click", () => {
      this.audio.playClick();
      this.engine.resume();
    });
    this.modalBackdropEl.querySelector("#btn-restart").addEventListener("click", () => {
      this.audio.playClick();
      this.engine.startRun(true);
    });
    this.modalBackdropEl.querySelector("#btn-pause-settings").addEventListener("click", () => {
      this.audio.playClick();
      this.openModal("settings");
    });
    this.modalBackdropEl.querySelector("#btn-pause-menu").addEventListener("click", () => {
      this.audio.playClick();
      this.engine.returnToMenu();
    });
  }
  renderGameOverModal() {
    const s = this.lastGameOverStats ?? this.engine.stats;
    const canRevive = !s.revivedUsed && this.storage.data.diamonds >= 5;
    const missionsHtml = s.completedMissionsThisRun.length > 0 ? `<div class="list-row" style="color:var(--gold-bright)">\u{1F4DC} ${t("completed")}: ${s.completedMissionsThisRun.map((m) => t(m)).join(", ")}</div>` : "";
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel" style="max-width:480px">
        <div class="modal-header">
          <h2 class="modal-title">${t("game_over")}${s.isNewRecord ? `<span class="new-record-badge">${t("new_record")}</span>` : ""}</h2>
        </div>
        <div class="modal-body">
          <div class="gameover-stats">
            <div class="go-stat"><div class="go-stat-val">${Math.floor(s.score).toLocaleString()}</div><div class="go-stat-lbl">${t("score")}</div></div>
            <div class="go-stat"><div class="go-stat-val">${this.storage.data.highScore.toLocaleString()}</div><div class="go-stat-lbl">${t("best")}</div></div>
            <div class="go-stat"><div class="go-stat-val">${Math.floor(s.distance)} m</div><div class="go-stat-lbl">${t("distance")}</div></div>
            <div class="go-stat"><div class="go-stat-val">\u{1FA99} ${s.coins} &nbsp; \u{1F48E} ${s.diamonds}</div><div class="go-stat-lbl">${t("coins")} & ${t("diamonds")}</div></div>
          </div>
          ${missionsHtml}
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">
            <button id="btn-go-play" class="btn-gold">${t("play_again")}</button>
            <button id="btn-go-revive" class="btn-emerald" ${canRevive ? "" : 'disabled style="opacity:0.5"'}>
              ${s.revivedUsed ? t("revive_used") : t("revive")}
            </button>
            <div style="display:flex;gap:8px">
              <button id="btn-go-share" class="btn-emerald" style="flex:1">\u{1F4E4} ${t("share_score")}</button>
              <button id="btn-go-menu" class="btn-emerald" style="flex:1">${t("main_menu")}</button>
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector("#btn-go-play").addEventListener("click", () => {
      this.audio.playClick();
      this.engine.startRun(true);
    });
    this.modalBackdropEl.querySelector("#btn-go-revive").addEventListener("click", () => {
      if (this.engine.reviveWithDiamonds()) {
        this.closeModal();
      }
    });
    this.modalBackdropEl.querySelector("#btn-go-share").addEventListener("click", () => {
      this.audio.playClick();
      const text = `Jungle Escape 3D \u2014 Score: ${Math.floor(s.score).toLocaleString()} | Distance: ${Math.floor(s.distance)}m | Coins: ${s.coins}`;
      navigator.clipboard?.writeText?.(text).catch(() => {
      });
      this.showToast(t("copied_share"));
    });
    this.modalBackdropEl.querySelector("#btn-go-menu").addEventListener("click", () => {
      this.audio.playClick();
      this.engine.returnToMenu();
    });
  }
};

// src/main.ts
async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  const uiRoot = document.getElementById("ui-root");
  const storage = new PlatformStorage();
  const audio = new AudioManager(storage.data.settings);
  const ui = new UIManager(uiRoot, storage, audio);
  const engine = new GameEngine(canvas, storage, audio, {
    onScreenChange: (screen) => ui.onScreenChange(screen),
    onHudUpdate: () => ui.updateHud(),
    onToast: (msg) => ui.showToast(msg),
    onCinematicCaption: (key) => ui.onCinematicCaption(key),
    onTutorialStep: (step) => ui.onTutorialStep(step),
    onGameOver: (stats) => ui.onGameOver(stats)
  });
  ui.attachEngine(engine);
  await storage.init();
  setLanguage(storage.data.settings.language);
  audio.applySettings(storage.data.settings);
  engine.applyGraphicsQuality(storage.data.settings.graphicsQuality);
  engine.syncCharacterModel();
  ui.renderMenu();
}
void bootstrap();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2F1ZGlvLnRzIiwgIi4uL3NyYy9nYW1lL0dhbWVFbmdpbmUudHMiLCAiLi4vc3JjL2VudGl0aWVzL0NoYXJhY3RlclJpZy50cyIsICIuLi9zcmMvdHlwZXMudHMiLCAiLi4vc3JjL2VudGl0aWVzL0d1YXJkaWFuUmlnLnRzIiwgIi4uL3NyYy9pMThuLnRzIiwgIi4uL3NyYy93b3JsZC9Xb3JsZE1hbmFnZXIudHMiLCAiLi4vc3JjL3dvcmxkL1NjZW5lcnlGYWN0b3J5LnRzIiwgIi4uL3NyYy9wbGF0Zm9ybS50cyIsICIuLi9zcmMvdWkvVUlNYW5hZ2VyLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJpbXBvcnQgeyBTZXR0aW5nc0RhdGEgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNsYXNzIEF1ZGlvTWFuYWdlciB7XG4gIHByaXZhdGUgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBiZ206IEhUTUxBdWRpb0VsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB1bmxvY2tlZCA9IGZhbHNlO1xuICBwcml2YXRlIHNldHRpbmdzOiBTZXR0aW5nc0RhdGE7XG4gIHByaXZhdGUgYmlyZFRpbWVyID0gMDtcblxuICBjb25zdHJ1Y3RvcihzZXR0aW5nczogU2V0dGluZ3NEYXRhKSB7XG4gICAgdGhpcy5zZXR0aW5ncyA9IHNldHRpbmdzO1xuICB9XG5cbiAgcHVibGljIGFwcGx5U2V0dGluZ3Moc2V0dGluZ3M6IFNldHRpbmdzRGF0YSk6IHZvaWQge1xuICAgIHRoaXMuc2V0dGluZ3MgPSBzZXR0aW5ncztcbiAgICBpZiAodGhpcy5iZ20pIHtcbiAgICAgIHRoaXMuYmdtLnZvbHVtZSA9IHNldHRpbmdzLm11dGVkID8gMCA6IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIHNldHRpbmdzLm11c2ljVm9sdW1lICogMC42NSkpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2soKTogdm9pZCB7XG4gICAgaWYgKHRoaXMudW5sb2NrZWQpIHtcbiAgICAgIGlmICh0aGlzLmN0eCAmJiB0aGlzLmN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgdm9pZCB0aGlzLmN0eC5yZXN1bWUoKTtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLmJnbSAmJiB0aGlzLmJnbS5wYXVzZWQgJiYgIXRoaXMuc2V0dGluZ3MubXV0ZWQpIHtcbiAgICAgICAgdm9pZCB0aGlzLmJnbS5wbGF5KCkuY2F0Y2goKCkgPT4ge30pO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLnVubG9ja2VkID0gdHJ1ZTtcblxuICAgIHRyeSB7XG4gICAgICBjb25zdCBBdWRpb0N0eCA9IHdpbmRvdy5BdWRpb0NvbnRleHQgfHwgKHdpbmRvdyBhcyB1bmtub3duIGFzIHsgd2Via2l0QXVkaW9Db250ZXh0OiB0eXBlb2YgQXVkaW9Db250ZXh0IH0pLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgIGlmIChBdWRpb0N0eCkge1xuICAgICAgICB0aGlzLmN0eCA9IG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgdGhpcy5jdHggPSBudWxsO1xuICAgIH1cblxuICAgIHRyeSB7XG4gICAgICB0aGlzLmJnbSA9IG5ldyBBdWRpbygnYXNzZXRzL2F1ZGlvL2p1bmdsZV90aGVtZS5tcDMnKTtcbiAgICAgIHRoaXMuYmdtLmxvb3AgPSB0cnVlO1xuICAgICAgdGhpcy5iZ20udm9sdW1lID0gdGhpcy5zZXR0aW5ncy5tdXRlZCA/IDAgOiBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCB0aGlzLnNldHRpbmdzLm11c2ljVm9sdW1lICogMC42NSkpO1xuICAgICAgdm9pZCB0aGlzLmJnbS5wbGF5KCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0gY2F0Y2gge1xuICAgICAgdGhpcy5iZ20gPSBudWxsO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVBbWJpZW5jZShkdDogbnVtYmVyLCBpbkdhbWU6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMudW5sb2NrZWQgfHwgdGhpcy5zZXR0aW5ncy5tdXRlZCB8fCB0aGlzLnNldHRpbmdzLnNmeFZvbHVtZSA8PSAwLjAxKSByZXR1cm47XG4gICAgdGhpcy5iaXJkVGltZXIgLT0gZHQ7XG4gICAgaWYgKHRoaXMuYmlyZFRpbWVyIDw9IDApIHtcbiAgICAgIHRoaXMuYmlyZFRpbWVyID0gaW5HYW1lID8gNC41ICsgTWF0aC5yYW5kb20oKSAqIDUuMCA6IDMuNSArIE1hdGgucmFuZG9tKCkgKiA0LjU7XG4gICAgICB0aGlzLnBsYXlCaXJkQ2hpcnAoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNmeEdhaW4oKTogbnVtYmVyIHtcbiAgICBpZiAodGhpcy5zZXR0aW5ncy5tdXRlZCkgcmV0dXJuIDA7XG4gICAgcmV0dXJuIE1hdGgubWF4KDAsIE1hdGgubWluKDEsIHRoaXMuc2V0dGluZ3Muc2Z4Vm9sdW1lKSk7XG4gIH1cblxuICBwcml2YXRlIHBsYXlUb25lKFxuICAgIGZyZXFTdGFydDogbnVtYmVyLFxuICAgIGZyZXFFbmQ6IG51bWJlcixcbiAgICBkdXJhdGlvbjogbnVtYmVyLFxuICAgIHR5cGU6IE9zY2lsbGF0b3JUeXBlID0gJ3NpbmUnLFxuICAgIHZvbCA9IDAuMixcbiAgICBkZWxheSA9IDBcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgZ1NjYWxlID0gdGhpcy5zZnhHYWluKCk7XG4gICAgaWYgKCF0aGlzLmN0eCB8fCBnU2NhbGUgPD0gMC4wMDEpIHJldHVybjtcbiAgICBpZiAodGhpcy5jdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB2b2lkIHRoaXMuY3R4LnJlc3VtZSgpO1xuXG4gICAgY29uc3Qgbm93ID0gdGhpcy5jdHguY3VycmVudFRpbWUgKyBkZWxheTtcbiAgICBjb25zdCBvc2MgPSB0aGlzLmN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IHRoaXMuY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9IHR5cGU7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxU3RhcnQsIG5vdyk7XG4gICAgaWYgKGZyZXFFbmQgIT09IGZyZXFTdGFydCkge1xuICAgICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKE1hdGgubWF4KDIwLCBmcmVxRW5kKSwgbm93ICsgZHVyYXRpb24pO1xuICAgIH1cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh2b2wgKiBnU2NhbGUsIG5vdyArIDAuMDEyKTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIG5vdyArIGR1cmF0aW9uKTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdCh0aGlzLmN0eC5kZXN0aW5hdGlvbik7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgZHVyYXRpb24gKyAwLjAyKTtcbiAgfVxuXG4gIHByaXZhdGUgcGxheU5vaXNlKGR1cmF0aW9uOiBudW1iZXIsIGZpbHRlckZyZXE6IG51bWJlciwgdm9sID0gMC4xNiwgZGVsYXkgPSAwKTogdm9pZCB7XG4gICAgY29uc3QgZ1NjYWxlID0gdGhpcy5zZnhHYWluKCk7XG4gICAgaWYgKCF0aGlzLmN0eCB8fCBnU2NhbGUgPD0gMC4wMDEpIHJldHVybjtcbiAgICBpZiAodGhpcy5jdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB2b2lkIHRoaXMuY3R4LnJlc3VtZSgpO1xuXG4gICAgY29uc3Qgbm93ID0gdGhpcy5jdHguY3VycmVudFRpbWUgKyBkZWxheTtcbiAgICBjb25zdCBzYW1wbGVDb3VudCA9IE1hdGgubWF4KDEsIE1hdGguZmxvb3IodGhpcy5jdHguc2FtcGxlUmF0ZSAqIGR1cmF0aW9uKSk7XG4gICAgY29uc3QgYnVmZmVyID0gdGhpcy5jdHguY3JlYXRlQnVmZmVyKDEsIHNhbXBsZUNvdW50LCB0aGlzLmN0eC5zYW1wbGVSYXRlKTtcbiAgICBjb25zdCBkYXRhID0gYnVmZmVyLmdldENoYW5uZWxEYXRhKDApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc2FtcGxlQ291bnQ7IGkrKykge1xuICAgICAgZGF0YVtpXSA9IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogKDEgLSBpIC8gc2FtcGxlQ291bnQpO1xuICAgIH1cblxuICAgIGNvbnN0IHNyYyA9IHRoaXMuY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgIHNyYy5idWZmZXIgPSBidWZmZXI7XG5cbiAgICBjb25zdCBmaWx0ZXIgPSB0aGlzLmN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBmaWx0ZXIudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmaWx0ZXJGcmVxLCBub3cpO1xuICAgIGZpbHRlci5RLnNldFZhbHVlQXRUaW1lKDEuMSwgbm93KTtcblxuICAgIGNvbnN0IGdhaW4gPSB0aGlzLmN0eC5jcmVhdGVHYWluKCk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKHZvbCAqIGdTY2FsZSwgbm93KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIG5vdyArIGR1cmF0aW9uKTtcblxuICAgIHNyYy5jb25uZWN0KGZpbHRlcik7XG4gICAgZmlsdGVyLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KHRoaXMuY3R4LmRlc3RpbmF0aW9uKTtcbiAgICBzcmMuc3RhcnQobm93KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q2xpY2soKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5VG9uZSg2MjAsIDg4MCwgMC4wNiwgJ3RyaWFuZ2xlJywgMC4xNCk7XG4gIH1cblxuICBwdWJsaWMgcGxheUZvb3RzdGVwKCk6IHZvaWQge1xuICAgIGNvbnN0IGZyZXEgPSAyMjAgKyBNYXRoLnJhbmRvbSgpICogOTA7XG4gICAgdGhpcy5wbGF5Tm9pc2UoMC4wNDUsIGZyZXEsIDAuMDgpO1xuICB9XG5cbiAgcHVibGljIHBsYXlMYW5lU3dpdGNoKCk6IHZvaWQge1xuICAgIHRoaXMucGxheVRvbmUoMjgwLCA0MjAsIDAuMDcsICdzaW5lJywgMC4xMSk7XG4gIH1cblxuICBwdWJsaWMgcGxheUp1bXAoc3VwZXJKdW1wID0gZmFsc2UpOiB2b2lkIHtcbiAgICB0aGlzLnBsYXlUb25lKHN1cGVySnVtcCA/IDI2MCA6IDIxMCwgc3VwZXJKdW1wID8gNzYwIDogNTQwLCAwLjE4LCAndHJpYW5nbGUnLCAwLjIpO1xuICAgIHRoaXMucGxheU5vaXNlKDAuMSwgOTAwLCAwLjA3KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5U2xpZGUoKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5Tm9pc2UoMC4yNCwgNTIwLCAwLjE2KTtcbiAgICB0aGlzLnBsYXlUb25lKDI0MCwgMTIwLCAwLjE4LCAnc2luZScsIDAuMSk7XG4gIH1cblxuICBwdWJsaWMgcGxheUNvaW4oY29tYm8gPSAwKTogdm9pZCB7XG4gICAgY29uc3QgcGl0Y2ggPSBNYXRoLm1pbigxLjUsIDEgKyAoY29tYm8gJSAxMikgKiAwLjA0KTtcbiAgICB0aGlzLnBsYXlUb25lKDkyMCAqIHBpdGNoLCAxMzgwICogcGl0Y2gsIDAuMDksICdzaW5lJywgMC4xOCk7XG4gICAgdGhpcy5wbGF5VG9uZSgxMzgwICogcGl0Y2gsIDE4NDAgKiBwaXRjaCwgMC4xLCAndHJpYW5nbGUnLCAwLjExLCAwLjA0NSk7XG4gIH1cblxuICBwdWJsaWMgcGxheURpYW1vbmQoKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5VG9uZSgxMDQ2LCAxNTY4LCAwLjEyLCAnc2luZScsIDAuMjIpO1xuICAgIHRoaXMucGxheVRvbmUoMTMxOCwgMjA5MywgMC4xNiwgJ3RyaWFuZ2xlJywgMC4xOCwgMC4wNik7XG4gICAgdGhpcy5wbGF5VG9uZSgxNTY4LCAyNjM3LCAwLjIsICdzaW5lJywgMC4xNSwgMC4xMik7XG4gIH1cblxuICBwdWJsaWMgcGxheUNoZXN0KCk6IHZvaWQge1xuICAgIGNvbnN0IG5vdGVzID0gWzUyMywgNjU5LCA3ODQsIDEwNDZdO1xuICAgIG5vdGVzLmZvckVhY2goKG4sIGlkeCkgPT4ge1xuICAgICAgdGhpcy5wbGF5VG9uZShuLCBuICogMS4wMiwgMC4xNiwgJ3RyaWFuZ2xlJywgMC4yLCBpZHggKiAwLjA2NSk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVBvd2VyVXAoKTogdm9pZCB7XG4gICAgY29uc3Qgbm90ZXMgPSBbNDQwLCA1NTQsIDY1OSwgODgwXTtcbiAgICBub3Rlcy5mb3JFYWNoKChuLCBpZHgpID0+IHtcbiAgICAgIHRoaXMucGxheVRvbmUobiwgbiAqIDEuMDUsIDAuMTgsICdzYXd0b290aCcsIDAuMTEsIGlkeCAqIDAuMDU1KTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5TmVhck1pc3MoKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5Tm9pc2UoMC4xNCwgMTQwMCwgMC4xNCk7XG4gICAgdGhpcy5wbGF5VG9uZSg5MCwgNTUsIDAuMTIsICdzaW5lJywgMC4yNSk7XG4gICAgdGhpcy5wbGF5VG9uZSg5NSwgNTIsIDAuMTIsICdzaW5lJywgMC4yMiwgMC4xNCk7XG4gIH1cblxuICBwdWJsaWMgcGxheVN0dW1ibGUoKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5Tm9pc2UoMC4yMiwgMjYwLCAwLjI2KTtcbiAgICB0aGlzLnBsYXlUb25lKDE1MCwgNTgsIDAuMjQsICdzYXd0b290aCcsIDAuMik7XG4gIH1cblxuICBwdWJsaWMgcGxheVNoaWVsZEJyZWFrKCk6IHZvaWQge1xuICAgIHRoaXMucGxheVRvbmUoODAwLCAyNjAsIDAuMjIsICd0cmlhbmdsZScsIDAuMjIpO1xuICAgIHRoaXMucGxheU5vaXNlKDAuMTgsIDIyMDAsIDAuMTgpO1xuICB9XG5cbiAgcHVibGljIHBsYXlHdWFyZGlhblN0b21wKCk6IHZvaWQge1xuICAgIHRoaXMucGxheVRvbmUoODgsIDM0LCAwLjMsICdzaW5lJywgMC4zNCk7XG4gICAgdGhpcy5wbGF5Tm9pc2UoMC4yMiwgMTYwLCAwLjIyKTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5R2FtZU92ZXIoKTogdm9pZCB7XG4gICAgY29uc3Qgbm90ZXMgPSBbMzkyLCAzNDksIDMxMSwgMjYxXTtcbiAgICBub3Rlcy5mb3JFYWNoKChuLCBpZHgpID0+IHtcbiAgICAgIHRoaXMucGxheVRvbmUobiwgbiAqIDAuOTYsIDAuMjgsICd0cmlhbmdsZScsIDAuMjIsIGlkeCAqIDAuMTQpO1xuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlCaXJkQ2hpcnAoKTogdm9pZCB7XG4gICAgY29uc3QgYmFzZSA9IDE4MDAgKyBNYXRoLnJhbmRvbSgpICogOTAwO1xuICAgIHRoaXMucGxheVRvbmUoYmFzZSwgYmFzZSAqIDEuMzIsIDAuMDY1LCAnc2luZScsIDAuMDQpO1xuICAgIHRoaXMucGxheVRvbmUoYmFzZSAqIDEuMiwgYmFzZSAqIDAuOTUsIDAuMDcsICdzaW5lJywgMC4wMzUsIDAuMDgpO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHsgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnLi4vYXVkaW8nO1xuaW1wb3J0IHsgQ2hhcmFjdGVyQW5pbVN0YXRlLCBDaGFyYWN0ZXJSaWcgfSBmcm9tICcuLi9lbnRpdGllcy9DaGFyYWN0ZXJSaWcnO1xuaW1wb3J0IHsgR3VhcmRpYW5SaWcgfSBmcm9tICcuLi9lbnRpdGllcy9HdWFyZGlhblJpZyc7XG5pbXBvcnQgeyB0IH0gZnJvbSAnLi4vaTE4bic7XG5pbXBvcnQgeyBQbGF0Zm9ybVN0b3JhZ2UgfSBmcm9tICcuLi9wbGF0Zm9ybSc7XG5pbXBvcnQge1xuICBBY3RpdmVQb3dlclVwU3RhdGUsXG4gIEJpb21lSWQsXG4gIEdyYXBoaWNzUXVhbGl0eSxcbiAgTEFORV9QT1NJVElPTlMsXG4gIFBvd2VyVXBUeXBlLFxuICBSdW5TdGF0cyxcbiAgU2NyZWVuU3RhdGUsXG59IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB7IFdvcmxkTWFuYWdlciB9IGZyb20gJy4uL3dvcmxkL1dvcmxkTWFuYWdlcic7XG5cbmV4cG9ydCBpbnRlcmZhY2UgRW5naW5lQ2FsbGJhY2tzIHtcbiAgb25TY3JlZW5DaGFuZ2U6IChzY3JlZW46IFNjcmVlblN0YXRlKSA9PiB2b2lkO1xuICBvbkh1ZFVwZGF0ZTogKCkgPT4gdm9pZDtcbiAgb25Ub2FzdDogKG1zZzogc3RyaW5nKSA9PiB2b2lkO1xuICBvbkNpbmVtYXRpY0NhcHRpb246IChrZXk6IHN0cmluZykgPT4gdm9pZDtcbiAgb25UdXRvcmlhbFN0ZXA6IChzdGVwSW5kZXg6IG51bWJlcikgPT4gdm9pZDtcbiAgb25HYW1lT3ZlcjogKHN0YXRzOiBSdW5TdGF0cykgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGNsYXNzIEdhbWVFbmdpbmUge1xuICBwcml2YXRlIHJlYWRvbmx5IGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgcmVuZGVyZXI6IFRIUkVFLldlYkdMUmVuZGVyZXI7XG4gIHByaXZhdGUgcmVhZG9ubHkgc2NlbmU6IFRIUkVFLlNjZW5lO1xuICBwcml2YXRlIHJlYWRvbmx5IGNhbWVyYTogVEhSRUUuUGVyc3BlY3RpdmVDYW1lcmE7XG4gIHByaXZhdGUgcmVhZG9ubHkgZGlyTGlnaHQ6IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgaGVtaUxpZ2h0OiBUSFJFRS5IZW1pc3BoZXJlTGlnaHQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgdGltZXIgPSBuZXcgVEhSRUUuVGltZXIoKTtcblxuICBwdWJsaWMgcmVhZG9ubHkgd29ybGQ6IFdvcmxkTWFuYWdlcjtcbiAgcHVibGljIHJlYWRvbmx5IHBsYXllclJpZzogQ2hhcmFjdGVyUmlnO1xuICBwdWJsaWMgcmVhZG9ubHkgZ3VhcmRpYW5SaWc6IEd1YXJkaWFuUmlnO1xuICBwcml2YXRlIHJlYWRvbmx5IHN0b3JhZ2U6IFBsYXRmb3JtU3RvcmFnZTtcbiAgcHJpdmF0ZSByZWFkb25seSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIHJlYWRvbmx5IGNhbGxiYWNrczogRW5naW5lQ2FsbGJhY2tzO1xuXG4gIHB1YmxpYyBzY3JlZW46IFNjcmVlblN0YXRlID0gJ3RpdGxlJztcbiAgcHVibGljIHN0YXRzOiBSdW5TdGF0cyA9IHRoaXMuZnJlc2hTdGF0cygpO1xuICBwdWJsaWMgYWN0aXZlUG93ZXJVcHMgPSBuZXcgTWFwPFBvd2VyVXBUeXBlLCBBY3RpdmVQb3dlclVwU3RhdGU+KCk7XG5cbiAgLy8gQ2FtZXJhICYgR3VhcmRpYW4gY2hhc2UgZnJhbWluZyBjb25zdGFudHNcbiAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgQ0FNX0ZPTExPV19aID0gNy42O1xuICBwcml2YXRlIHN0YXRpYyByZWFkb25seSBDQU1fQkFTRV9ZID0gNC4zNTtcbiAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgQ0FNX0xPT0tfWSA9IDEuNTU7XG4gIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IENBTV9MT09LX1ogPSAtMTEuMDtcbiAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgQ0FNX0NIQVNFX0ZPTExPV19aID0gMTEuNDtcbiAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgQ0FNX0NIQVNFX0JBU0VfWSA9IDUuODU7XG4gIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IENBTV9DSEFTRV9MT09LX1kgPSAxLjg1O1xuICBwcml2YXRlIHN0YXRpYyByZWFkb25seSBDQU1fQ0hBU0VfTE9PS19aID0gLTEwLjA7XG4gIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IENBTV9NQVhfQUJTX1ggPSAyLjU1O1xuXG4gIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IEdVQVJESUFOX05PUk1BTF9ESVNUID0gMTEuODtcbiAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgR1VBUkRJQU5fQ0xPU0VfRElTVCA9IDUuMjtcbiAgcHJpdmF0ZSBzdGF0aWMgcmVhZG9ubHkgR1VBUkRJQU5fV0FSTl9USFJFU0hPTEQgPSA4LjQ7XG4gIHByaXZhdGUgc3RhdGljIHJlYWRvbmx5IFNUVU1CTEVfREFOR0VSX0RVUkFUSU9OID0gNy4wO1xuICBwcml2YXRlIHN0YXRpYyByZWFkb25seSBTVFVNQkxFX0FOSU1fRFVSQVRJT04gPSAwLjY1O1xuICBwcml2YXRlIHN0YXRpYyByZWFkb25seSBTVFVNQkxFX1NMT1dfRFVSQVRJT04gPSAxLjE1O1xuXG4gIC8vIFBsYXllciBwaHlzaWNzIHN0YXRlXG4gIHByaXZhdGUgbGFuZSA9IDA7IC8vIC0xLCAwLCAxXG4gIHByaXZhdGUgcGxheWVyWCA9IDA7XG4gIHByaXZhdGUgcGxheWVyWSA9IDA7XG4gIHByaXZhdGUgcGxheWVyWiA9IDA7XG4gIHByaXZhdGUgdmVsWSA9IDA7XG4gIHByaXZhdGUgaXNKdW1waW5nID0gZmFsc2U7XG4gIHByaXZhdGUgaXNTbGlkaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgc2xpZGVUaW1lciA9IDA7XG4gIHByaXZhdGUgc3BlZWQgPSAxNztcbiAgcHJpdmF0ZSBpbnZ1bG5UaW1lciA9IDA7XG4gIHByaXZhdGUgc3R1bWJsZVRpbWVyID0gMDtcbiAgcHJpdmF0ZSBzdHVtYmxlQW5pbVRpbWVyID0gMDtcbiAgcHJpdmF0ZSBzdHVtYmxlU2xvd1RpbWVyID0gMDtcbiAgcHJpdmF0ZSBzdHVtYmxlQ291bnQgPSAwO1xuICBwcml2YXRlIGd1YXJkaWFuRGlzdCA9IEdhbWVFbmdpbmUuR1VBUkRJQU5fTk9STUFMX0RJU1Q7XG4gIHByaXZhdGUgZ3VhcmRpYW5DaGFzZUJsZW5kID0gMDtcbiAgcHJpdmF0ZSBndWFyZGlhbkNoYXNlU2lkZTogLTEgfCAxID0gLTE7XG4gIHByaXZhdGUgZ3VhcmRpYW5DdXJyZW50WCA9IDA7XG4gIHByaXZhdGUgZ3VhcmRpYW5CbG9ja2luZ0NhbWVyYSA9IGZhbHNlO1xuICBwcml2YXRlIGZvb3RzdGVwVGltZXIgPSAwO1xuICBwcml2YXRlIHNsb3dNb1RpbWVyID0gMDtcbiAgcHJpdmF0ZSBjYW1lcmFTaGFrZSA9IDA7XG4gIHByaXZhdGUgcmVhZG9ubHkgdG1wR3VhcmRpYW5Cb3ggPSBuZXcgVEhSRUUuQm94MygpO1xuICBwcml2YXRlIHJlYWRvbmx5IHRtcENhbVRvUGxheWVyID0gbmV3IFRIUkVFLkxpbmUzKCk7XG4gIHByaXZhdGUgcmVhZG9ubHkgdG1wQ2xvc2VzdFB0ID0gbmV3IFRIUkVFLlZlY3RvcjMoKTtcbiAgcHJpdmF0ZSByZWFkb25seSB0bXBCb3hDbG9zZXN0UHQgPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuICBwcml2YXRlIHJlYWRvbmx5IHRtcFByb2pWZWMgPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuXG4gIHB1YmxpYyBnZXQgaXNHdWFyZGlhbkNsb3NpbmdJbigpOiBib29sZWFuIHtcbiAgICByZXR1cm4gKFxuICAgICAgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJlxuICAgICAgKHRoaXMuc3R1bWJsZUNvdW50ID4gMCB8fCB0aGlzLmd1YXJkaWFuRGlzdCA8IEdhbWVFbmdpbmUuR1VBUkRJQU5fV0FSTl9USFJFU0hPTEQpXG4gICAgKTtcbiAgfVxuXG4gIC8vIENpbmVtYXRpYyAmIFR1dG9yaWFsXG4gIHByaXZhdGUgY2luZW1hdGljVGltZSA9IDA7XG4gIHByaXZhdGUgbGFzdENpbkJlYXQgPSAtMTtcbiAgcHVibGljIHR1dG9yaWFsQWN0aXZlID0gZmFsc2U7XG4gIHB1YmxpYyB0dXRvcmlhbFN0ZXAgPSAwOyAvLyAwOmxlZnQsIDE6cmlnaHQsIDI6anVtcCwgMzpzbGlkZSwgNDpkb25lXG5cbiAgLy8gVG91Y2ggJiBHYW1lcGFkXG4gIHByaXZhdGUgdG91Y2hTdGFydFggPSAwO1xuICBwcml2YXRlIHRvdWNoU3RhcnRZID0gMDtcbiAgcHJpdmF0ZSB0b3VjaEFjdGl2ZSA9IGZhbHNlO1xuICBwcml2YXRlIGxhc3RHYW1lcGFkQXhpcyA9IDA7XG4gIHByaXZhdGUgbGFzdEdhbWVwYWRKdW1wID0gZmFsc2U7XG4gIHByaXZhdGUgbGFzdEdhbWVwYWRTbGlkZSA9IGZhbHNlO1xuXG4gIHByaXZhdGUgcmFmSWQgPSAwO1xuICBwcml2YXRlIGxhc3RCaW9tZTogQmlvbWVJZCA9ICd0cm9waWNhbF9qdW5nbGUnO1xuICBwcml2YXRlIGh1ZFRocm90dGxlID0gMDtcblxuICBjb25zdHJ1Y3RvcihcbiAgICBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LFxuICAgIHN0b3JhZ2U6IFBsYXRmb3JtU3RvcmFnZSxcbiAgICBhdWRpbzogQXVkaW9NYW5hZ2VyLFxuICAgIGNhbGxiYWNrczogRW5naW5lQ2FsbGJhY2tzXG4gICkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIHRoaXMuc3RvcmFnZSA9IHN0b3JhZ2U7XG4gICAgdGhpcy5hdWRpbyA9IGF1ZGlvO1xuICAgIHRoaXMuY2FsbGJhY2tzID0gY2FsbGJhY2tzO1xuXG4gICAgdGhpcy5yZW5kZXJlciA9IG5ldyBUSFJFRS5XZWJHTFJlbmRlcmVyKHsgY2FudmFzLCBhbnRpYWxpYXM6IHRydWUsIHBvd2VyUHJlZmVyZW5jZTogJ2hpZ2gtcGVyZm9ybWFuY2UnIH0pO1xuICAgIHRoaXMucmVuZGVyZXIub3V0cHV0Q29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICAgIHRoaXMucmVuZGVyZXIudG9uZU1hcHBpbmcgPSBUSFJFRS5BQ0VTRmlsbWljVG9uZU1hcHBpbmc7XG4gICAgdGhpcy5yZW5kZXJlci50b25lTWFwcGluZ0V4cG9zdXJlID0gMS4xMjtcbiAgICB0aGlzLnJlbmRlcmVyLnNoYWRvd01hcC5lbmFibGVkID0gdHJ1ZTtcbiAgICB0aGlzLnJlbmRlcmVyLnNoYWRvd01hcC50eXBlID0gVEhSRUUuUENGU2hhZG93TWFwO1xuXG4gICAgdGhpcy5zY2VuZSA9IG5ldyBUSFJFRS5TY2VuZSgpO1xuICAgIHRoaXMuc2NlbmUuZm9nID0gbmV3IFRIUkVFLkZvZygweDliZDZiZSwgMzAsIDEzMik7XG5cbiAgICB0aGlzLmNhbWVyYSA9IG5ldyBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYSg2MiwgMSwgMC4yLCAyNDApO1xuXG4gICAgdGhpcy5oZW1pTGlnaHQgPSBuZXcgVEhSRUUuSGVtaXNwaGVyZUxpZ2h0KDB4OWNlOGZmLCAweDJkNWUyZSwgMS41KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLmhlbWlMaWdodCk7XG5cbiAgICB0aGlzLmRpckxpZ2h0ID0gbmV3IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQoMHhmZmU4YjMsIDMuMSk7XG4gICAgdGhpcy5kaXJMaWdodC5wb3NpdGlvbi5zZXQoMTgsIDIzLCAxMik7XG4gICAgdGhpcy5kaXJMaWdodC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLmRpckxpZ2h0LnNoYWRvdy5jYW1lcmEubmVhciA9IDI7XG4gICAgdGhpcy5kaXJMaWdodC5zaGFkb3cuY2FtZXJhLmZhciA9IDc1O1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93LmNhbWVyYS5sZWZ0ID0gLTIwO1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93LmNhbWVyYS5yaWdodCA9IDIwO1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93LmNhbWVyYS50b3AgPSAyMDtcbiAgICB0aGlzLmRpckxpZ2h0LnNoYWRvdy5jYW1lcmEuYm90dG9tID0gLTIwO1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93LmJpYXMgPSAtMC4wMDA1O1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93Lm5vcm1hbEJpYXMgPSAwLjAyNTtcbiAgICB0aGlzLmRpckxpZ2h0LnNoYWRvdy5tYXBTaXplLnNldCgxMDI0LCAxMDI0KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLmRpckxpZ2h0KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLmRpckxpZ2h0LnRhcmdldCk7XG5cbiAgICB0aGlzLndvcmxkID0gbmV3IFdvcmxkTWFuYWdlcih0aGlzLnNjZW5lLCB0aGlzLmRpckxpZ2h0LCB0aGlzLmhlbWlMaWdodCk7XG4gICAgdGhpcy5wbGF5ZXJSaWcgPSBuZXcgQ2hhcmFjdGVyUmlnKHN0b3JhZ2UuZGF0YS5lcXVpcHBlZENoYXJhY3Rlcik7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5wbGF5ZXJSaWcucm9vdCk7XG5cbiAgICB0aGlzLmd1YXJkaWFuUmlnID0gbmV3IEd1YXJkaWFuUmlnKHRoaXMud29ybGQudGVtcGxlU3RvbmVUZXgsIHRoaXMud29ybGQudGVtcGxlU3RvbmVOb3JtYWwpO1xuICAgIHRoaXMuZ3VhcmRpYW5SaWcucm9vdC5wb3NpdGlvbi5zZXQoMCwgMCwgOS41KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLmd1YXJkaWFuUmlnLnJvb3QpO1xuXG4gICAgdGhpcy5hcHBseUdyYXBoaWNzUXVhbGl0eShzdG9yYWdlLmRhdGEuc2V0dGluZ3MuZ3JhcGhpY3NRdWFsaXR5KTtcbiAgICB0aGlzLmhhbmRsZVJlc2l6ZSgpO1xuICAgIHRoaXMuYmluZElucHV0cygpO1xuICAgIHRoaXMuc2V0dXBEZWJ1Z0hhbmRsZSgpO1xuICAgIHRoaXMuc2V0dXBUaXRsZVBvc2UoKTtcblxuICAgIHRoaXMubG9vcCgwKTtcbiAgfVxuXG4gIHByaXZhdGUgZnJlc2hTdGF0cygpOiBSdW5TdGF0cyB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjb3JlOiAwLFxuICAgICAgZGlzdGFuY2U6IDAsXG4gICAgICBjb2luczogMCxcbiAgICAgIGRpYW1vbmRzOiAwLFxuICAgICAgb2JzdGFjbGVzQXZvaWRlZDogMCxcbiAgICAgIGp1bXBzT3ZlcjogMCxcbiAgICAgIHNsaWRlc1VuZGVyOiAwLFxuICAgICAgcG93ZXJVcHNVc2VkOiAwLFxuICAgICAgbmVhck1pc3NlczogMCxcbiAgICAgIGNvbWJvOiAxLFxuICAgICAgc3Vydml2YWxTZWNvbmRzOiAwLFxuICAgICAgcmV2aXZlZFVzZWQ6IGZhbHNlLFxuICAgICAgaXNOZXdSZWNvcmQ6IGZhbHNlLFxuICAgICAgY29tcGxldGVkTWlzc2lvbnNUaGlzUnVuOiBbXSxcbiAgICB9O1xuICB9XG5cbiAgcHVibGljIGFwcGx5R3JhcGhpY3NRdWFsaXR5KHE6IEdyYXBoaWNzUXVhbGl0eSk6IHZvaWQge1xuICAgIGNvbnN0IGRwciA9IHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDE7XG4gICAgaWYgKHEgPT09ICdsb3cnKSB7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNldFBpeGVsUmF0aW8oTWF0aC5taW4oZHByLCAxKSk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNoYWRvd01hcC5lbmFibGVkID0gZmFsc2U7XG4gICAgfSBlbHNlIGlmIChxID09PSAnbWVkaXVtJykge1xuICAgICAgdGhpcy5yZW5kZXJlci5zZXRQaXhlbFJhdGlvKE1hdGgubWluKGRwciwgMS41KSk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNoYWRvd01hcC5lbmFibGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93Lm1hcFNpemUuc2V0KDEwMjQsIDEwMjQpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNldFBpeGVsUmF0aW8oTWF0aC5taW4oZHByLCAyKSk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNoYWRvd01hcC5lbmFibGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93Lm1hcFNpemUuc2V0KDIwNDgsIDIwNDgpO1xuICAgIH1cbiAgICB0aGlzLndvcmxkLnNldFF1YWxpdHkocSk7XG4gICAgdGhpcy5oYW5kbGVSZXNpemUoKTtcbiAgfVxuXG4gIHB1YmxpYyBzeW5jQ2hhcmFjdGVyTW9kZWwoKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5ZXJSaWcuYXBwbHlDaGFyYWN0ZXIodGhpcy5zdG9yYWdlLmRhdGEuZXF1aXBwZWRDaGFyYWN0ZXIpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXR1cFRpdGxlUG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLndvcmxkLnJlc2V0Rm9yTmV3UnVuKCk7XG4gICAgdGhpcy5wbGF5ZXJYID0gMDtcbiAgICB0aGlzLnBsYXllclkgPSAwO1xuICAgIHRoaXMucGxheWVyWiA9IDA7XG4gICAgdGhpcy5wbGF5ZXJSaWcucm9vdC5wb3NpdGlvbi5zZXQoMCwgMCwgMCk7XG4gICAgdGhpcy5wbGF5ZXJSaWcucm9vdC5yb3RhdGlvbi5zZXQoMCwgTWF0aC5QSSwgMCk7XG4gICAgdGhpcy5wbGF5ZXJSaWcucm9vdC52aXNpYmxlID0gdHJ1ZTtcbiAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3QucG9zaXRpb24uc2V0KDAsIDAsIC0xMyk7XG4gICAgdGhpcy5ndWFyZGlhblJpZy5yb290LnJvdGF0aW9uLnkgPSBNYXRoLlBJO1xuICAgIHRoaXMuZ3VhcmRpYW5SaWcuc2V0T3BhY2l0eSgxKTtcbiAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3QudmlzaWJsZSA9IHRydWU7XG4gICAgdGhpcy5ndWFyZGlhbkJsb2NraW5nQ2FtZXJhID0gZmFsc2U7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRSdW4oc2tpcEludHJvID0gZmFsc2UpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIHRoaXMuc3luY0NoYXJhY3Rlck1vZGVsKCk7XG4gICAgdGhpcy5zdGF0cyA9IHRoaXMuZnJlc2hTdGF0cygpO1xuICAgIHRoaXMuYWN0aXZlUG93ZXJVcHMuY2xlYXIoKTtcbiAgICB0aGlzLmxhbmUgPSAwO1xuICAgIHRoaXMucGxheWVyWCA9IDA7XG4gICAgdGhpcy5wbGF5ZXJZID0gMDtcbiAgICB0aGlzLnBsYXllclogPSAwO1xuICAgIHRoaXMudmVsWSA9IDA7XG4gICAgdGhpcy5pc0p1bXBpbmcgPSBmYWxzZTtcbiAgICB0aGlzLmlzU2xpZGluZyA9IGZhbHNlO1xuICAgIHRoaXMuc2xpZGVUaW1lciA9IDA7XG4gICAgdGhpcy5zcGVlZCA9IDE3LjU7XG4gICAgdGhpcy5pbnZ1bG5UaW1lciA9IDA7XG4gICAgdGhpcy5zdHVtYmxlVGltZXIgPSAwO1xuICAgIHRoaXMuc3R1bWJsZUFuaW1UaW1lciA9IDA7XG4gICAgdGhpcy5zdHVtYmxlU2xvd1RpbWVyID0gMDtcbiAgICB0aGlzLnN0dW1ibGVDb3VudCA9IDA7XG4gICAgdGhpcy5ndWFyZGlhbkRpc3QgPSBHYW1lRW5naW5lLkdVQVJESUFOX05PUk1BTF9ESVNUO1xuICAgIHRoaXMuZ3VhcmRpYW5DaGFzZUJsZW5kID0gMDtcbiAgICB0aGlzLmd1YXJkaWFuQ2hhc2VTaWRlID0gLTE7XG4gICAgdGhpcy5ndWFyZGlhbkN1cnJlbnRYID0gMDtcbiAgICB0aGlzLmd1YXJkaWFuQmxvY2tpbmdDYW1lcmEgPSBmYWxzZTtcbiAgICB0aGlzLnNsb3dNb1RpbWVyID0gMDtcbiAgICB0aGlzLmNhbWVyYVNoYWtlID0gMDtcbiAgICB0aGlzLmxhc3RCaW9tZSA9ICd0cm9waWNhbF9qdW5nbGUnO1xuICAgIHRoaXMud29ybGQucmVzZXRGb3JOZXdSdW4oKTtcbiAgICB0aGlzLmd1YXJkaWFuUmlnLnNldE9wYWNpdHkoMSk7XG5cbiAgICBjb25zdCBwbGF5Q2luZW1hdGljID0gIXNraXBJbnRybyAmJiAhdGhpcy5zdG9yYWdlLmRhdGEuY2luZW1hdGljU2VlbjtcbiAgICBpZiAocGxheUNpbmVtYXRpYykge1xuICAgICAgdGhpcy5zY3JlZW4gPSAnY2luZW1hdGljJztcbiAgICAgIHRoaXMuY2luZW1hdGljVGltZSA9IDA7XG4gICAgICB0aGlzLmxhc3RDaW5CZWF0ID0gLTE7XG4gICAgICB0aGlzLnBsYXllclJpZy5yb290LnJvdGF0aW9uLnNldCgwLCAwLCAwKTtcbiAgICAgIHRoaXMucGxheWVyUmlnLnJvb3QucG9zaXRpb24uc2V0KDAsIDAsIDEuNSk7XG4gICAgICB0aGlzLnBsYXllclJpZy5yb290LnZpc2libGUgPSB0cnVlO1xuICAgICAgdGhpcy5ndWFyZGlhblJpZy5yb290LnBvc2l0aW9uLnNldCgwLCAwLCAtMTEuNSk7XG4gICAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3Qucm90YXRpb24ueSA9IE1hdGguUEk7XG4gICAgICB0aGlzLnN5bmNEZWJ1Z1N0YXRlKCk7XG4gICAgICB0aGlzLmNhbGxiYWNrcy5vblNjcmVlbkNoYW5nZSgnY2luZW1hdGljJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZW50ZXJBY3RpdmVHYW1lcGxheSgpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBza2lwQ2luZW1hdGljKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ2NpbmVtYXRpYycpIHJldHVybjtcbiAgICB0aGlzLnN0b3JhZ2UuZGF0YS5jaW5lbWF0aWNTZWVuID0gdHJ1ZTtcbiAgICB0aGlzLnN0b3JhZ2Uuc2F2ZSgpO1xuICAgIHRoaXMuZW50ZXJBY3RpdmVHYW1lcGxheSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzbmFwR2FtZXBsYXlDYW1lcmEoKTogdm9pZCB7XG4gICAgY29uc3QgY2FtWCA9IE1hdGgubWF4KFxuICAgICAgLUdhbWVFbmdpbmUuQ0FNX01BWF9BQlNfWCxcbiAgICAgIE1hdGgubWluKEdhbWVFbmdpbmUuQ0FNX01BWF9BQlNfWCwgdGhpcy5wbGF5ZXJYICogMC42MilcbiAgICApO1xuICAgIGNvbnN0IGNhbVkgPSBHYW1lRW5naW5lLkNBTV9CQVNFX1kgKyB0aGlzLnBsYXllclkgKiAwLjQyO1xuICAgIGNvbnN0IGNhbVogPSB0aGlzLnBsYXllclogKyBHYW1lRW5naW5lLkNBTV9GT0xMT1dfWjtcbiAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5zZXQoY2FtWCwgY2FtWSwgY2FtWik7XG4gICAgdGhpcy5jYW1lcmEubG9va0F0KHRoaXMucGxheWVyWCAqIDAuNTIsIEdhbWVFbmdpbmUuQ0FNX0xPT0tfWSArIHRoaXMucGxheWVyWSAqIDAuMjgsIHRoaXMucGxheWVyWiArIEdhbWVFbmdpbmUuQ0FNX0xPT0tfWik7XG4gIH1cblxuICBwcml2YXRlIGVudGVyQWN0aXZlR2FtZXBsYXkoKTogdm9pZCB7XG4gICAgdGhpcy5zdG9yYWdlLmRhdGEuY2luZW1hdGljU2VlbiA9IHRydWU7XG4gICAgdGhpcy53b3JsZC5hcnRpZmFjdEdyb3VwLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnBsYXllclJpZy5yb290LnJvdGF0aW9uLnNldCgwLCAwLCAwKTtcbiAgICB0aGlzLnBsYXllclJpZy5yb290LnBvc2l0aW9uLnNldCgwLCAwLCAwKTtcbiAgICB0aGlzLnBsYXllclJpZy5yb290LnZpc2libGUgPSB0cnVlO1xuICAgIHRoaXMuZ3VhcmRpYW5EaXN0ID0gR2FtZUVuZ2luZS5HVUFSRElBTl9OT1JNQUxfRElTVDtcbiAgICB0aGlzLmd1YXJkaWFuQ2hhc2VCbGVuZCA9IDA7XG4gICAgdGhpcy5ndWFyZGlhbkNoYXNlU2lkZSA9IC0xO1xuICAgIHRoaXMuZ3VhcmRpYW5DdXJyZW50WCA9IDA7XG4gICAgdGhpcy5ndWFyZGlhblJpZy5yb290LnJvdGF0aW9uLnkgPSAwO1xuICAgIHRoaXMuZ3VhcmRpYW5SaWcucm9vdC5wb3NpdGlvbi5zZXQoMCwgMCwgdGhpcy5wbGF5ZXJaICsgdGhpcy5ndWFyZGlhbkRpc3QpO1xuICAgIHRoaXMuZ3VhcmRpYW5SaWcuc2V0T3BhY2l0eSgxKTtcbiAgICB0aGlzLmd1YXJkaWFuQmxvY2tpbmdDYW1lcmEgPSBmYWxzZTtcbiAgICB0aGlzLnNuYXBHYW1lcGxheUNhbWVyYSgpO1xuXG4gICAgLy8gU3RhcnRpbmcgc3BlZWQgYm9vc3QgdXBncmFkZVxuICAgIGNvbnN0IGJvb3N0THZsID0gdGhpcy5zdG9yYWdlLmRhdGEudXBncmFkZXMuc3RhcnRfYm9vc3QgPz8gMDtcbiAgICBpZiAoYm9vc3RMdmwgPiAwKSB7XG4gICAgICB0aGlzLmFjdGl2YXRlUG93ZXJVcCgnc3BlZWQnLCAyLjUgKyBib29zdEx2bCAqIDEuMik7XG4gICAgfVxuXG4gICAgdGhpcy50dXRvcmlhbEFjdGl2ZSA9ICF0aGlzLnN0b3JhZ2UuZGF0YS50dXRvcmlhbENvbXBsZXRlZDtcbiAgICB0aGlzLnR1dG9yaWFsU3RlcCA9IDA7XG4gICAgaWYgKHRoaXMudHV0b3JpYWxBY3RpdmUpIHtcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uVHV0b3JpYWxTdGVwKDApO1xuICAgIH1cblxuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuc3luY0RlYnVnU3RhdGUoKTtcbiAgICB0aGlzLmNhbGxiYWNrcy5vblNjcmVlbkNoYW5nZSgncGxheWluZycpO1xuICAgIHRoaXMuY2FsbGJhY2tzLm9uSHVkVXBkYXRlKCk7XG4gIH1cblxuICBwdWJsaWMgc2tpcFR1dG9yaWFsKCk6IHZvaWQge1xuICAgIHRoaXMudHV0b3JpYWxBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLnN0b3JhZ2UuZGF0YS50dXRvcmlhbENvbXBsZXRlZCA9IHRydWU7XG4gICAgdGhpcy5zdG9yYWdlLnNhdmUoKTtcbiAgICB0aGlzLmNhbGxiYWNrcy5vblR1dG9yaWFsU3RlcCgtMSk7XG4gIH1cblxuICBwdWJsaWMgcGF1c2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICB0aGlzLnNjcmVlbiA9ICdwYXVzZWQnO1xuICAgIHRoaXMuc3luY0RlYnVnU3RhdGUoKTtcbiAgICB0aGlzLmNhbGxiYWNrcy5vblNjcmVlbkNoYW5nZSgncGF1c2VkJyk7XG4gIH1cblxuICBwdWJsaWMgcmVzdW1lKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BhdXNlZCcpIHJldHVybjtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLnN5bmNEZWJ1Z1N0YXRlKCk7XG4gICAgdGhpcy5jYWxsYmFja3Mub25TY3JlZW5DaGFuZ2UoJ3BsYXlpbmcnKTtcbiAgfVxuXG4gIHB1YmxpYyByZXR1cm5Ub01lbnUoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAndGl0bGUnO1xuICAgIHRoaXMudHV0b3JpYWxBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLnNldHVwVGl0bGVQb3NlKCk7XG4gICAgdGhpcy5zeW5jRGVidWdTdGF0ZSgpO1xuICAgIHRoaXMuY2FsbGJhY2tzLm9uU2NyZWVuQ2hhbmdlKCd0aXRsZScpO1xuICB9XG5cbiAgcHVibGljIHJldml2ZVdpdGhEaWFtb25kcygpOiBib29sZWFuIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdnYW1lb3ZlcicgfHwgdGhpcy5zdGF0cy5yZXZpdmVkVXNlZCkgcmV0dXJuIGZhbHNlO1xuICAgIGlmICh0aGlzLnN0b3JhZ2UuZGF0YS5kaWFtb25kcyA8IDUpIHJldHVybiBmYWxzZTtcbiAgICB0aGlzLnN0b3JhZ2UuZGF0YS5kaWFtb25kcyAtPSA1O1xuICAgIHRoaXMuc3RvcmFnZS5zYXZlKCk7XG5cbiAgICB0aGlzLnN0YXRzLnJldml2ZWRVc2VkID0gdHJ1ZTtcbiAgICB0aGlzLnN0dW1ibGVDb3VudCA9IDA7XG4gICAgdGhpcy5zdHVtYmxlVGltZXIgPSAwO1xuICAgIHRoaXMuc3R1bWJsZUFuaW1UaW1lciA9IDA7XG4gICAgdGhpcy5zdHVtYmxlU2xvd1RpbWVyID0gMDtcbiAgICB0aGlzLmd1YXJkaWFuRGlzdCA9IEdhbWVFbmdpbmUuR1VBUkRJQU5fTk9STUFMX0RJU1Q7XG4gICAgdGhpcy5ndWFyZGlhbkNoYXNlQmxlbmQgPSAwO1xuICAgIHRoaXMuZ3VhcmRpYW5DdXJyZW50WCA9IHRoaXMucGxheWVyWCAqIDAuNjtcbiAgICB0aGlzLmd1YXJkaWFuQmxvY2tpbmdDYW1lcmEgPSBmYWxzZTtcbiAgICB0aGlzLmludnVsblRpbWVyID0gMi42O1xuICAgIHRoaXMucGxheWVyWSA9IDA7XG4gICAgdGhpcy52ZWxZID0gMDtcbiAgICB0aGlzLmlzSnVtcGluZyA9IGZhbHNlO1xuICAgIHRoaXMuaXNTbGlkaW5nID0gZmFsc2U7XG4gICAgdGhpcy5wbGF5ZXJSaWcucm9vdC5yb3RhdGlvbi5zZXQoMCwgMCwgMCk7XG4gICAgdGhpcy5wbGF5ZXJSaWcucm9vdC52aXNpYmxlID0gdHJ1ZTtcbiAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3Qucm90YXRpb24ueSA9IDA7XG4gICAgdGhpcy5ndWFyZGlhblJpZy5yb290LnBvc2l0aW9uLnNldCh0aGlzLmd1YXJkaWFuQ3VycmVudFgsIDAsIHRoaXMucGxheWVyWiArIHRoaXMuZ3VhcmRpYW5EaXN0KTtcbiAgICB0aGlzLmd1YXJkaWFuUmlnLnNldE9wYWNpdHkoMSk7XG4gICAgdGhpcy53b3JsZC5jbGVhck9ic3RhY2xlc05lYXIodGhpcy5wbGF5ZXJaLCAyOCk7XG4gICAgdGhpcy5zbmFwR2FtZXBsYXlDYW1lcmEoKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlQb3dlclVwKCk7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5zeW5jRGVidWdTdGF0ZSgpO1xuICAgIHRoaXMuY2FsbGJhY2tzLm9uU2NyZWVuQ2hhbmdlKCdwbGF5aW5nJyk7XG4gICAgdGhpcy5jYWxsYmFja3Mub25IdWRVcGRhdGUoKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIC8vIENvbnRyb2xzXG4gIHB1YmxpYyBtb3ZlTGVmdCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGlmICh0aGlzLmxhbmUgPiAtMSkge1xuICAgICAgdGhpcy5sYW5lLS07XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlMYW5lU3dpdGNoKCk7XG4gICAgICBpZiAodGhpcy50dXRvcmlhbEFjdGl2ZSAmJiB0aGlzLnR1dG9yaWFsU3RlcCA9PT0gMCkgdGhpcy5hZHZhbmNlVHV0b3JpYWwoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgbW92ZVJpZ2h0KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgaWYgKHRoaXMubGFuZSA8IDEpIHtcbiAgICAgIHRoaXMubGFuZSsrO1xuICAgICAgdGhpcy5hdWRpby5wbGF5TGFuZVN3aXRjaCgpO1xuICAgICAgaWYgKHRoaXMudHV0b3JpYWxBY3RpdmUgJiYgdGhpcy50dXRvcmlhbFN0ZXAgPT09IDEpIHRoaXMuYWR2YW5jZVR1dG9yaWFsKCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGp1bXAoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBpZiAoIXRoaXMuaXNKdW1waW5nKSB7XG4gICAgICB0aGlzLmlzSnVtcGluZyA9IHRydWU7XG4gICAgICB0aGlzLmlzU2xpZGluZyA9IGZhbHNlO1xuICAgICAgdGhpcy5zbGlkZVRpbWVyID0gMDtcbiAgICAgIGNvbnN0IHN1cGVySnVtcCA9IHRoaXMuYWN0aXZlUG93ZXJVcHMuaGFzKCdzdXBlcl9qdW1wJyk7XG4gICAgICB0aGlzLnZlbFkgPSBzdXBlckp1bXAgPyAxNS44IDogMTIuMjtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUp1bXAoc3VwZXJKdW1wKTtcbiAgICAgIGlmICh0aGlzLnR1dG9yaWFsQWN0aXZlICYmIHRoaXMudHV0b3JpYWxTdGVwID09PSAyKSB0aGlzLmFkdmFuY2VUdXRvcmlhbCgpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzbGlkZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGlmICh0aGlzLmlzSnVtcGluZykge1xuICAgICAgLy8gRmFzdC1mYWxsIHNsYW0gaW50byBzbGlkZVxuICAgICAgdGhpcy52ZWxZID0gLTIyO1xuICAgIH1cbiAgICB0aGlzLmlzU2xpZGluZyA9IHRydWU7XG4gICAgdGhpcy5zbGlkZVRpbWVyID0gMC42ODtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTbGlkZSgpO1xuICAgIGlmICh0aGlzLnR1dG9yaWFsQWN0aXZlICYmIHRoaXMudHV0b3JpYWxTdGVwID09PSAzKSB0aGlzLmFkdmFuY2VUdXRvcmlhbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBhZHZhbmNlVHV0b3JpYWwoKTogdm9pZCB7XG4gICAgdGhpcy50dXRvcmlhbFN0ZXArKztcbiAgICBpZiAodGhpcy50dXRvcmlhbFN0ZXAgPj0gNCkge1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25UdXRvcmlhbFN0ZXAoNCk7XG4gICAgICBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMudHV0b3JpYWxBY3RpdmUpIHRoaXMuc2tpcFR1dG9yaWFsKCk7XG4gICAgICB9LCAyNDAwKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25UdXRvcmlhbFN0ZXAodGhpcy50dXRvcmlhbFN0ZXApO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBhY3RpdmF0ZVBvd2VyVXAodHlwZTogUG93ZXJVcFR5cGUsIGN1c3RvbUR1cmF0aW9uPzogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgdXBnID0gdGhpcy5zdG9yYWdlLmRhdGEudXBncmFkZXM7XG4gICAgbGV0IGR1cmF0aW9uID0gY3VzdG9tRHVyYXRpb24gPz8gMTI7XG4gICAgbGV0IGhpdHNSZW1haW5pbmc6IG51bWJlciB8IHVuZGVmaW5lZDtcblxuICAgIGlmICh0eXBlID09PSAnbWFnbmV0JykgZHVyYXRpb24gPSBjdXN0b21EdXJhdGlvbiA/PyAxNSArIHVwZy5tYWduZXRfZHVyYXRpb24gKiAyLjU7XG4gICAgZWxzZSBpZiAodHlwZSA9PT0gJ3NoaWVsZCcpIHtcbiAgICAgIGR1cmF0aW9uID0gY3VzdG9tRHVyYXRpb24gPz8gMTggKyB1cGcuc2hpZWxkX3N0cmVuZ3RoICogMztcbiAgICAgIGhpdHNSZW1haW5pbmcgPSAxICsgTWF0aC5mbG9vcih1cGcuc2hpZWxkX3N0cmVuZ3RoIC8gMik7XG4gICAgfSBlbHNlIGlmICh0eXBlID09PSAnc3BlZWQnKSBkdXJhdGlvbiA9IGN1c3RvbUR1cmF0aW9uID8/IDYuNTtcbiAgICBlbHNlIGlmICh0eXBlID09PSAnZG91YmxlX2NvaW5zJykgZHVyYXRpb24gPSBjdXN0b21EdXJhdGlvbiA/PyAyMCArIHVwZy5kb3VibGVfY29pbl9kdXJhdGlvbiAqIDM7XG4gICAgZWxzZSBpZiAodHlwZSA9PT0gJ211bHRpcGxpZXInKSBkdXJhdGlvbiA9IGN1c3RvbUR1cmF0aW9uID8/IDE1ICsgdXBnLm11bHRpcGxpZXJfZHVyYXRpb24gKiAzO1xuICAgIGVsc2UgaWYgKHR5cGUgPT09ICdzdXBlcl9qdW1wJykgZHVyYXRpb24gPSBjdXN0b21EdXJhdGlvbiA/PyAxNDtcblxuICAgIHRoaXMuYWN0aXZlUG93ZXJVcHMuc2V0KHR5cGUsIHsgdHlwZSwgcmVtYWluaW5nOiBkdXJhdGlvbiwgZHVyYXRpb24sIGhpdHNSZW1haW5pbmcgfSk7XG4gICAgdGhpcy5zdGF0cy5wb3dlclVwc1VzZWQrKztcbiAgICB0aGlzLmNoZWNrTWlzc2lvbignbV9wb3dlcnVwc18zJywgMSwgdHJ1ZSk7XG4gICAgdGhpcy5wbGF5ZXJSaWcudHJpZ2dlclBvd2VyVXBQdWxzZSgpO1xuICAgIHRoaXMuYXVkaW8ucGxheVBvd2VyVXAoKTtcbiAgICB0aGlzLmNhbGxiYWNrcy5vblRvYXN0KGAke3QoJ3B1XycgKyB0eXBlKX0hYCk7XG4gICAgdGhpcy5jYWxsYmFja3Mub25IdWRVcGRhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tNaXNzaW9uKGlkOiBzdHJpbmcsIHZhbDogbnVtYmVyLCBhZGRpdGl2ZTogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IG5ld2x5Q29tcGxldGVkID0gdGhpcy5zdG9yYWdlLnVwZGF0ZU1pc3Npb24oaWQsIHZhbCwgYWRkaXRpdmUpO1xuICAgIGlmIChuZXdseUNvbXBsZXRlZCkge1xuICAgICAgdGhpcy5zdGF0cy5jb21wbGV0ZWRNaXNzaW9uc1RoaXNSdW4ucHVzaChpZCk7XG4gICAgICB0aGlzLmNhbGxiYWNrcy5vblRvYXN0KGAke3QoJ21pc3Npb25fZG9uZScpfSAke3QoaWQpfWApO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2hlc3QoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc3RlcEZpeGVkKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVwZGF0ZUFtYmllbmNlKGR0LCB0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgdGhpcy53b3JsZC51cGRhdGUoZHQsIDAsIDAsIDAsIGZhbHNlKTtcbiAgICAgIHRoaXMucGxheWVyUmlnLnVwZGF0ZShkdCwgJ2lkbGUnKTtcbiAgICAgIHRoaXMuZ3VhcmRpYW5SaWcudXBkYXRlKGR0LCAnaWRsZScpO1xuICAgICAgLy8gU3VidGxlIGNpbmVtYXRpYyBvcmJpdCBvbiBtYWluIG1lbnVcbiAgICAgIGNvbnN0IHROb3cgPSBwZXJmb3JtYW5jZS5ub3coKSAqIDAuMDAwNDtcbiAgICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLnNldChNYXRoLnNpbih0Tm93KSAqIDEuNCwgMi4zNSwgNS4yKTtcbiAgICAgIHRoaXMuY2FtZXJhLmxvb2tBdCgwLCAxLjQsIC0zLjUpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2NpbmVtYXRpYycpIHtcbiAgICAgIHRoaXMudXBkYXRlQ2luZW1hdGljKGR0KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwYXVzZWQnKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAnZ2FtZW92ZXInKSB7XG4gICAgICB0aGlzLnBsYXllclJpZy51cGRhdGUoZHQsICdmYWxsJyk7XG4gICAgICAvLyBEcmFtYXRpYyBnYW1lLW92ZXIgY2F0Y2g6IGd1YXJkaWFuIHN1cmdlcyB0byBBbGV4IGF0IGZ1bGwgb3BhY2l0eSBhbmQgbHVuZ2VzXG4gICAgICB0aGlzLmd1YXJkaWFuUmlnLnNldE9wYWNpdHkoMSk7XG4gICAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3QudmlzaWJsZSA9IHRydWU7XG4gICAgICBjb25zdCBjYXRjaFRhcmdldFogPSB0aGlzLnBsYXllclogKyAyLjM7XG4gICAgICBjb25zdCBjYXRjaFRhcmdldFggPSB0aGlzLnBsYXllclggKiAwLjkyO1xuICAgICAgY29uc3QgY2F0Y2hMZXJwID0gMSAtIE1hdGguZXhwKC01LjggKiBkdCk7XG4gICAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3QucG9zaXRpb24ueCArPSAoY2F0Y2hUYXJnZXRYIC0gdGhpcy5ndWFyZGlhblJpZy5yb290LnBvc2l0aW9uLngpICogY2F0Y2hMZXJwO1xuICAgICAgdGhpcy5ndWFyZGlhblJpZy5yb290LnBvc2l0aW9uLnogKz0gKGNhdGNoVGFyZ2V0WiAtIHRoaXMuZ3VhcmRpYW5SaWcucm9vdC5wb3NpdGlvbi56KSAqIGNhdGNoTGVycDtcbiAgICAgIHRoaXMuZ3VhcmRpYW5SaWcucm9vdC5yb3RhdGlvbi55ID0gTWF0aC5hdGFuMihcbiAgICAgICAgLSh0aGlzLnBsYXllclggLSB0aGlzLmd1YXJkaWFuUmlnLnJvb3QucG9zaXRpb24ueCksXG4gICAgICAgIC0odGhpcy5wbGF5ZXJaIC0gdGhpcy5ndWFyZGlhblJpZy5yb290LnBvc2l0aW9uLnopXG4gICAgICApO1xuICAgICAgdGhpcy5ndWFyZGlhbkRpc3QgPSBNYXRoLm1heCgwLCB0aGlzLmd1YXJkaWFuUmlnLnJvb3QucG9zaXRpb24ueiAtIHRoaXMucGxheWVyWik7XG4gICAgICB0aGlzLmd1YXJkaWFuQmxvY2tpbmdDYW1lcmEgPSBmYWxzZTtcbiAgICAgIHRoaXMuZ3VhcmRpYW5SaWcudXBkYXRlKGR0LCAnbHVuZ2UnKTtcblxuICAgICAgLy8gQ2luZW1hdGljIDMvNCBzaWRlLWZyb250IGFuZ2xlIGZyYW1pbmcgYm90aCBmYWxsZW4gcGxheWVyIGFuZCB0b3dlcmluZyBsdW5naW5nIGd1YXJkaWFuXG4gICAgICBjb25zdCBnb0NhbVNpZGUgPSB0aGlzLnBsYXllclggPiAwID8gLTEgOiAxO1xuICAgICAgY29uc3QgZ29DYW1UYXJnZXRYID0gTWF0aC5tYXgoLTQuMiwgTWF0aC5taW4oNC4yLCB0aGlzLnBsYXllclggKyBnb0NhbVNpZGUgKiAzLjYpKTtcbiAgICAgIGNvbnN0IGdvQ2FtTGVycCA9IDEgLSBNYXRoLmV4cCgtMy40ICogZHQpO1xuICAgICAgdGhpcy5jYW1lcmEucG9zaXRpb24ueCArPSAoZ29DYW1UYXJnZXRYIC0gdGhpcy5jYW1lcmEucG9zaXRpb24ueCkgKiBnb0NhbUxlcnA7XG4gICAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi55ICs9ICgzLjA1IC0gdGhpcy5jYW1lcmEucG9zaXRpb24ueSkgKiBnb0NhbUxlcnA7XG4gICAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi56ICs9ICh0aGlzLnBsYXllclogLSAzLjYgLSB0aGlzLmNhbWVyYS5wb3NpdGlvbi56KSAqIGdvQ2FtTGVycDtcbiAgICAgIHRoaXMuY2FtZXJhLmxvb2tBdCh0aGlzLnBsYXllclgsIDEuODUsIHRoaXMucGxheWVyWiArIDEuMSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gQWN0aXZlIEdhbWVwbGF5ICgncGxheWluZycpXG4gICAgdGhpcy5wb2xsR2FtZXBhZCgpO1xuXG4gICAgLy8gU2xvdy1tbyBzbmFwIG9uIG5lYXItbWlzc1xuICAgIGxldCBzaW1EdCA9IGR0O1xuICAgIGlmICh0aGlzLnNsb3dNb1RpbWVyID4gMCkge1xuICAgICAgdGhpcy5zbG93TW9UaW1lciA9IE1hdGgubWF4KDAsIHRoaXMuc2xvd01vVGltZXIgLSBkdCk7XG4gICAgICBzaW1EdCA9IGR0ICogMC40NTtcbiAgICB9XG5cbiAgICAvLyBJbnZ1bG5lcmFiaWxpdHksIHN0dW1ibGUgYW5pbWF0aW9uLCB0ZW1wb3Jhcnkgc2xvd2Rvd24sIGFuZCBjaGFzZSByZWNvdmVyeSB0aW1lcnNcbiAgICBpZiAodGhpcy5pbnZ1bG5UaW1lciA+IDApIHRoaXMuaW52dWxuVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmludnVsblRpbWVyIC0gZHQpO1xuICAgIGlmICh0aGlzLnN0dW1ibGVBbmltVGltZXIgPiAwKSB0aGlzLnN0dW1ibGVBbmltVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLnN0dW1ibGVBbmltVGltZXIgLSBkdCk7XG4gICAgaWYgKHRoaXMuc3R1bWJsZVNsb3dUaW1lciA+IDApIHRoaXMuc3R1bWJsZVNsb3dUaW1lciA9IE1hdGgubWF4KDAsIHRoaXMuc3R1bWJsZVNsb3dUaW1lciAtIGR0KTtcbiAgICBpZiAodGhpcy5zdHVtYmxlVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLnN0dW1ibGVUaW1lciA9IE1hdGgubWF4KDAsIHRoaXMuc3R1bWJsZVRpbWVyIC0gZHQpO1xuICAgICAgaWYgKHRoaXMuc3R1bWJsZVRpbWVyID09PSAwICYmIHRoaXMuc3R1bWJsZUNvdW50ID4gMCkge1xuICAgICAgICB0aGlzLnN0dW1ibGVDb3VudCA9IDA7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gR3JhZHVhbGx5IHNjYWxlIHNwZWVkIHdpdGggZGlzdGFuY2UsIHdpdGggYnJpZWYgc2xvd2Rvd24gZHVyaW5nIHN0dW1ibGUgcmVjb3ZlcnlcbiAgICBjb25zdCBiYXNlU3BlZWQgPSBNYXRoLm1pbigzNiwgMTcuNSArIHRoaXMuc3RhdHMuZGlzdGFuY2UgKiAwLjAxMSk7XG4gICAgY29uc3QgYm9vc3RNdWx0ID0gdGhpcy5hY3RpdmVQb3dlclVwcy5oYXMoJ3NwZWVkJykgPyAxLjU1IDogMS4wO1xuICAgIGNvbnN0IHN0dW1ibGVTbG93TXVsdCA9XG4gICAgICB0aGlzLnN0dW1ibGVTbG93VGltZXIgPiAwXG4gICAgICAgID8gMC42OCArIDAuMzIgKiAoMSAtIHRoaXMuc3R1bWJsZVNsb3dUaW1lciAvIEdhbWVFbmdpbmUuU1RVTUJMRV9TTE9XX0RVUkFUSU9OKVxuICAgICAgICA6IDEuMDtcbiAgICB0aGlzLnNwZWVkID0gYmFzZVNwZWVkICogYm9vc3RNdWx0ICogc3R1bWJsZVNsb3dNdWx0O1xuXG4gICAgY29uc3QgZHogPSB0aGlzLnNwZWVkICogc2ltRHQ7XG4gICAgdGhpcy5wbGF5ZXJaIC09IGR6O1xuICAgIHRoaXMuc3RhdHMuZGlzdGFuY2UgKz0gZHogKiAwLjcyO1xuICAgIHRoaXMuc3RhdHMuc3Vydml2YWxTZWNvbmRzICs9IHNpbUR0O1xuXG4gICAgY29uc3Qgc2NvcmVNdWx0ID0gKHRoaXMuYWN0aXZlUG93ZXJVcHMuaGFzKCdtdWx0aXBsaWVyJykgPyAyIDogMSkgKiBNYXRoLm1pbig1LCB0aGlzLnN0YXRzLmNvbWJvKTtcbiAgICB0aGlzLnN0YXRzLnNjb3JlICs9IGR6ICogMS42ICogc2NvcmVNdWx0O1xuXG4gICAgLy8gVXBkYXRlIHRpbWVkIG1pc3Npb25zXG4gICAgdGhpcy5jaGVja01pc3Npb24oJ21fZGlzdF81MDAnLCBNYXRoLmZsb29yKHRoaXMuc3RhdHMuZGlzdGFuY2UpLCBmYWxzZSk7XG4gICAgdGhpcy5jaGVja01pc3Npb24oJ21fc3Vydml2ZV8xODAnLCBNYXRoLmZsb29yKHRoaXMuc3RhdHMuc3Vydml2YWxTZWNvbmRzKSwgZmFsc2UpO1xuICAgIHRoaXMuY2hlY2tNaXNzaW9uKCdtX3Njb3JlXzEwMDAwJywgTWF0aC5mbG9vcih0aGlzLnN0YXRzLnNjb3JlKSwgZmFsc2UpO1xuXG4gICAgLy8gTGF0ZXJhbCBsYW5lIG1vdmVtZW50XG4gICAgY29uc3QgdGFyZ2V0WCA9IExBTkVfUE9TSVRJT05TW3RoaXMubGFuZSArIDFdO1xuICAgIGNvbnN0IHByZXZYID0gdGhpcy5wbGF5ZXJYO1xuICAgIHRoaXMucGxheWVyWCArPSAodGFyZ2V0WCAtIHRoaXMucGxheWVyWCkgKiBNYXRoLm1pbigxLCBzaW1EdCAqIDE2KTtcbiAgICBjb25zdCBsYXRWZWwgPSAodGhpcy5wbGF5ZXJYIC0gcHJldlgpIC8gTWF0aC5tYXgoMC4wMDEsIHNpbUR0KTtcblxuICAgIC8vIEp1bXAgJiBncmF2aXR5XG4gICAgaWYgKHRoaXMuaXNKdW1waW5nKSB7XG4gICAgICB0aGlzLnBsYXllclkgKz0gdGhpcy52ZWxZICogc2ltRHQ7XG4gICAgICB0aGlzLnZlbFkgLT0gMzIgKiBzaW1EdDtcbiAgICAgIGlmICh0aGlzLnBsYXllclkgPD0gMCkge1xuICAgICAgICB0aGlzLnBsYXllclkgPSAwO1xuICAgICAgICB0aGlzLnZlbFkgPSAwO1xuICAgICAgICB0aGlzLmlzSnVtcGluZyA9IGZhbHNlO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFNsaWRlIHRpbWVyXG4gICAgaWYgKHRoaXMuaXNTbGlkaW5nKSB7XG4gICAgICB0aGlzLnNsaWRlVGltZXIgLT0gc2ltRHQ7XG4gICAgICBpZiAodGhpcy5zbGlkZVRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5pc1NsaWRpbmcgPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBHdWFyZGlhbiBjaGFzZSBkaXN0YW5jZSAmIGR5bmFtaWMgY2FtZXJhIGZyYW1pbmc6XG4gICAgLy8gLSBOb3JtYWwgcnVubmluZzogZ3VhcmRpYW4gc3RheXMgYXQgYSBzYWZlIGNoYXNlIGRpc3RhbmNlIGJlaGluZCB0aGUgcGxheWVyLlxuICAgIC8vIC0gRmlyc3QgY29sbGlzaW9uOiBndWFyZGlhbiB2aXNpYmx5IGFwcHJvYWNoZXMgZnJvbSBiZWhpbmQgd2hpbGUgY2FtZXJhIHJpc2VzICYgcHVsbHMgYmFja1xuICAgIC8vICAgc28gYm90aCBBbGV4IGFuZCB0aGUgZ3VhcmRpYW4gKHR1Y2tlZCB0b3dhcmQgdGhlIGxvd2VyLWxlZnQgb3IgbG93ZXItcmlnaHQgZWRnZSkgc3RheSBjbGVhcmx5IHZpc2libGUuXG4gICAgLy8gLSBSZWNvdmVyeTogZ3VhcmRpYW4gZ3JhZHVhbGx5IGZhbGxzIGJlaGluZCBhbmQgY2FtZXJhIGVhc2VzIGJhY2sgdG8gbm9ybWFsIGZyYW1pbmcuXG4gICAgY29uc3QgcmVjb3ZlcnlQcm9ncmVzcyA9XG4gICAgICB0aGlzLnN0dW1ibGVDb3VudCA+IDAgPyAxIC0gTWF0aC5taW4oMSwgdGhpcy5zdHVtYmxlVGltZXIgLyBHYW1lRW5naW5lLlNUVU1CTEVfREFOR0VSX0RVUkFUSU9OKSA6IDE7XG4gICAgY29uc3QgdGFyZ2V0R3VhcmRpYW5EaXN0ID1cbiAgICAgIHRoaXMuc3R1bWJsZUNvdW50ID4gMFxuICAgICAgICA/IEdhbWVFbmdpbmUuR1VBUkRJQU5fQ0xPU0VfRElTVCArXG4gICAgICAgICAgKEdhbWVFbmdpbmUuR1VBUkRJQU5fTk9STUFMX0RJU1QgLSBHYW1lRW5naW5lLkdVQVJESUFOX0NMT1NFX0RJU1QpICogKHJlY292ZXJ5UHJvZ3Jlc3MgKiAwLjM1KVxuICAgICAgICA6IEdhbWVFbmdpbmUuR1VBUkRJQU5fTk9STUFMX0RJU1Q7XG4gICAgY29uc3QgZGlzdFJhdGUgPSB0aGlzLnN0dW1ibGVDb3VudCA+IDAgPyA0LjQgOiAyLjE7XG4gICAgdGhpcy5ndWFyZGlhbkRpc3QgKz0gKHRhcmdldEd1YXJkaWFuRGlzdCAtIHRoaXMuZ3VhcmRpYW5EaXN0KSAqIE1hdGgubWluKDEsIGR0ICogZGlzdFJhdGUpO1xuXG4gICAgY29uc3QgcmF3Q2hhc2VGYWN0b3IgPSBNYXRoLm1heChcbiAgICAgIDAsXG4gICAgICBNYXRoLm1pbihcbiAgICAgICAgMSxcbiAgICAgICAgKEdhbWVFbmdpbmUuR1VBUkRJQU5fTk9STUFMX0RJU1QgLSB0aGlzLmd1YXJkaWFuRGlzdCkgL1xuICAgICAgICAgIChHYW1lRW5naW5lLkdVQVJESUFOX05PUk1BTF9ESVNUIC0gR2FtZUVuZ2luZS5HVUFSRElBTl9DTE9TRV9ESVNUKVxuICAgICAgKVxuICAgICk7XG4gICAgY29uc3QgdGFyZ2V0Q2hhc2VCbGVuZCA9IHRoaXMuc3R1bWJsZUNvdW50ID4gMCA/IE1hdGgubWF4KDAuODUsIHJhd0NoYXNlRmFjdG9yKSA6IHJhd0NoYXNlRmFjdG9yO1xuICAgIHRoaXMuZ3VhcmRpYW5DaGFzZUJsZW5kICs9ICh0YXJnZXRDaGFzZUJsZW5kIC0gdGhpcy5ndWFyZGlhbkNoYXNlQmxlbmQpICogTWF0aC5taW4oMSwgZHQgKiA0LjgpO1xuICAgIGNvbnN0IHNtb290aENoYXNlID1cbiAgICAgIHRoaXMuZ3VhcmRpYW5DaGFzZUJsZW5kICogdGhpcy5ndWFyZGlhbkNoYXNlQmxlbmQgKiAoMyAtIDIgKiB0aGlzLmd1YXJkaWFuQ2hhc2VCbGVuZCk7XG5cbiAgICAvLyBEeW5hbWljIGNhbWVyYSBmb2xsb3cgZGlzdGFuY2UsIGhlaWdodCwgYW5kIGxvb2sgYW5nbGVcbiAgICBjb25zdCBkeW5DYW1Gb2xsb3daID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAoXG4gICAgICBHYW1lRW5naW5lLkNBTV9GT0xMT1dfWixcbiAgICAgIEdhbWVFbmdpbmUuQ0FNX0NIQVNFX0ZPTExPV19aLFxuICAgICAgc21vb3RoQ2hhc2VcbiAgICApO1xuICAgIGNvbnN0IGR5bkNhbUJhc2VZID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAoXG4gICAgICBHYW1lRW5naW5lLkNBTV9CQVNFX1ksXG4gICAgICBHYW1lRW5naW5lLkNBTV9DSEFTRV9CQVNFX1ksXG4gICAgICBzbW9vdGhDaGFzZVxuICAgICk7XG4gICAgY29uc3QgZHluQ2FtTG9va1kgPSBUSFJFRS5NYXRoVXRpbHMubGVycChcbiAgICAgIEdhbWVFbmdpbmUuQ0FNX0xPT0tfWSxcbiAgICAgIEdhbWVFbmdpbmUuQ0FNX0NIQVNFX0xPT0tfWSxcbiAgICAgIHNtb290aENoYXNlXG4gICAgKTtcbiAgICBjb25zdCBkeW5DYW1Mb29rWiA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKFxuICAgICAgR2FtZUVuZ2luZS5DQU1fTE9PS19aLFxuICAgICAgR2FtZUVuZ2luZS5DQU1fQ0hBU0VfTE9PS19aLFxuICAgICAgc21vb3RoQ2hhc2VcbiAgICApO1xuXG4gICAgY29uc3QgY2FtVGFyZ2V0WCA9IE1hdGgubWF4KFxuICAgICAgLUdhbWVFbmdpbmUuQ0FNX01BWF9BQlNfWCxcbiAgICAgIE1hdGgubWluKEdhbWVFbmdpbmUuQ0FNX01BWF9BQlNfWCwgdGhpcy5wbGF5ZXJYICogMC42MilcbiAgICApO1xuICAgIGNvbnN0IGNhbVRhcmdldFogPSB0aGlzLnBsYXllclogKyBkeW5DYW1Gb2xsb3daO1xuXG4gICAgLy8gUG9zaXRpb24gdGhlIGd1YXJkaWFuIHNsaWdodGx5IHRvd2FyZCB0aGUgbG93ZXItbGVmdCBvciBsb3dlci1yaWdodCBlZGdlIGR1cmluZyBjbG9zZSBjaGFzZVxuICAgIC8vIChvbiB0aGUgb3Bwb3NpdGUgc2lkZSBvZiB0aGUgcGxheWVyJ3MgY3VycmVudCBsYW5lKSBzbyBpdCBuZXZlciBjb3ZlcnMgQWxleCBvciB0aGUgcnVubmluZyBsYW5lcy5cbiAgICBpZiAodGhpcy5wbGF5ZXJYID4gMC41KSB7XG4gICAgICB0aGlzLmd1YXJkaWFuQ2hhc2VTaWRlID0gLTE7XG4gICAgfSBlbHNlIGlmICh0aGlzLnBsYXllclggPCAtMC41KSB7XG4gICAgICB0aGlzLmd1YXJkaWFuQ2hhc2VTaWRlID0gMTtcbiAgICB9XG5cbiAgICBjb25zdCBndWFyZGlhblogPSB0aGlzLnBsYXllclogKyB0aGlzLmd1YXJkaWFuRGlzdDtcbiAgICBjb25zdCBkZXB0aEZyb21DYW0gPSBNYXRoLm1heCgyLjgsIGNhbVRhcmdldFogLSBndWFyZGlhblopO1xuICAgIGNvbnN0IHZGb3ZSYWQgPSBUSFJFRS5NYXRoVXRpbHMuZGVnVG9SYWQodGhpcy5jYW1lcmEuZm92KTtcbiAgICBjb25zdCBmcnVzdHVtSGFsZlcgPSBkZXB0aEZyb21DYW0gKiBNYXRoLnRhbih2Rm92UmFkICogMC41KSAqIHRoaXMuY2FtZXJhLmFzcGVjdDtcbiAgICBjb25zdCBpc1BvcnRyYWl0ID0gdGhpcy5jYW1lcmEuYXNwZWN0IDwgMTtcbiAgICBjb25zdCBlZGdlT2Zmc2V0ID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKFxuICAgICAgZnJ1c3R1bUhhbGZXICogKGlzUG9ydHJhaXQgPyAwLjY0IDogMC41NiksXG4gICAgICBpc1BvcnRyYWl0ID8gMS41NSA6IDIuOTUsXG4gICAgICA0LjE1XG4gICAgKTtcbiAgICBjb25zdCBjaGFzZVRhcmdldFggPSBjYW1UYXJnZXRYICsgdGhpcy5ndWFyZGlhbkNoYXNlU2lkZSAqIGVkZ2VPZmZzZXQ7XG4gICAgY29uc3Qgbm9ybWFsVGFyZ2V0WCA9IHRoaXMucGxheWVyWCAqIDAuNjtcbiAgICBjb25zdCB0YXJnZXRHdWFyZGlhblggPSBUSFJFRS5NYXRoVXRpbHMubGVycChub3JtYWxUYXJnZXRYLCBjaGFzZVRhcmdldFgsIHNtb290aENoYXNlKTtcbiAgICB0aGlzLmd1YXJkaWFuQ3VycmVudFggKz0gKHRhcmdldEd1YXJkaWFuWCAtIHRoaXMuZ3VhcmRpYW5DdXJyZW50WCkgKiBNYXRoLm1pbigxLCBkdCAqIDYuNSk7XG5cbiAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3QucG9zaXRpb24uc2V0KHRoaXMuZ3VhcmRpYW5DdXJyZW50WCwgMCwgZ3VhcmRpYW5aKTtcblxuICAgIC8vIFNsaWdodGx5IGFuZ2xlIGd1YXJkaWFuICYgaGVhZCBpbndhcmQgdG93YXJkIEFsZXggc28gZ2xvd2luZyBleWVzIGFuZCBtZW5hY2luZyBzdGFuY2UgcmVhZCBjbGVhcmx5XG4gICAgY29uc3QgYWltQW5nbGUgPSBNYXRoLmF0YW4yKFxuICAgICAgLSh0aGlzLnBsYXllclggLSB0aGlzLmd1YXJkaWFuQ3VycmVudFgpLFxuICAgICAgLSh0aGlzLnBsYXllclogLSBndWFyZGlhblopXG4gICAgKTtcbiAgICBjb25zdCBjbGFtcGVkQm9keVlhdyA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcChhaW1BbmdsZSAqIDAuNTUsIC0wLjMyLCAwLjMyKSAqIHNtb290aENoYXNlO1xuICAgIGNvbnN0IGhlYWRUdXJuWSA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcChhaW1BbmdsZSAqIDAuNDUsIC0wLjM4LCAwLjM4KSAqIHNtb290aENoYXNlO1xuICAgIHRoaXMuZ3VhcmRpYW5SaWcucm9vdC5yb3RhdGlvbi55ID0gY2xhbXBlZEJvZHlZYXc7XG5cbiAgICB0aGlzLmd1YXJkaWFuUmlnLnVwZGF0ZShcbiAgICAgIHNpbUR0LFxuICAgICAgJ2NoYXNlJyxcbiAgICAgIChmb290U2lkZSkgPT4ge1xuICAgICAgICBpZiAodGhpcy5zdHVtYmxlQ291bnQgPiAwIHx8IHRoaXMuZ3VhcmRpYW5EaXN0IDwgOS41KSB7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5R3VhcmRpYW5TdG9tcCgpO1xuICAgICAgICAgIHRoaXMuYWRkQ2FtZXJhU2hha2UoMC4wNyArIHNtb290aENoYXNlICogMC4wOCk7XG4gICAgICAgICAgdGhpcy53b3JsZC5zcGF3bkJ1cnN0KFxuICAgICAgICAgICAgbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICAgICAgICAgIHRoaXMuZ3VhcmRpYW5DdXJyZW50WCArIGZvb3RTaWRlICogMC43OCxcbiAgICAgICAgICAgICAgMC4yNSxcbiAgICAgICAgICAgICAgZ3VhcmRpYW5aIC0gMC4xNVxuICAgICAgICAgICAgKSxcbiAgICAgICAgICAgIDB4YjhhNjgyLFxuICAgICAgICAgICAgN1xuICAgICAgICAgICk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICBoZWFkVHVybllcbiAgICApO1xuXG4gICAgLy8gVXBkYXRlIHBvd2VyLXVwIHRpbWVyc1xuICAgIGZvciAoY29uc3QgW2tleSwgcHVdIG9mIHRoaXMuYWN0aXZlUG93ZXJVcHMuZW50cmllcygpKSB7XG4gICAgICBwdS5yZW1haW5pbmcgLT0gZHQ7XG4gICAgICBpZiAocHUucmVtYWluaW5nIDw9IDApIHtcbiAgICAgICAgdGhpcy5hY3RpdmVQb3dlclVwcy5kZWxldGUoa2V5KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgcGxheWVyIHJpZyAmIGZvb3RzdGVwcyAocGxheWVyIGFsd2F5cyByZW1haW5zIHZpc2libGUgZHVyaW5nIGFjdGl2ZSBnYW1lcGxheSlcbiAgICB0aGlzLnBsYXllclJpZy5yb290LnZpc2libGUgPSB0cnVlO1xuICAgIHRoaXMucGxheWVyUmlnLnJvb3QucG9zaXRpb24uc2V0KHRoaXMucGxheWVyWCwgdGhpcy5wbGF5ZXJZLCB0aGlzLnBsYXllclopO1xuICAgIGNvbnN0IGFuaW1TdGF0ZTogQ2hhcmFjdGVyQW5pbVN0YXRlID0gdGhpcy5zdHVtYmxlQW5pbVRpbWVyID4gMFxuICAgICAgPyAnc3R1bWJsZSdcbiAgICAgIDogdGhpcy5pc0p1bXBpbmdcbiAgICAgICAgPyAnanVtcCdcbiAgICAgICAgOiB0aGlzLmlzU2xpZGluZ1xuICAgICAgICAgID8gJ3NsaWRlJ1xuICAgICAgICAgIDogdGhpcy5hY3RpdmVQb3dlclVwcy5oYXMoJ3NwZWVkJylcbiAgICAgICAgICAgID8gJ3NwcmludCdcbiAgICAgICAgICAgIDogJ3J1bic7XG4gICAgdGhpcy5wbGF5ZXJSaWcudXBkYXRlKHNpbUR0LCBhbmltU3RhdGUsIE1hdGgubWF4KDAuNzUsIHRoaXMuc3BlZWQgLyAxOCksIGxhdFZlbCk7XG4gICAgdGhpcy5wbGF5ZXJSaWcuc2V0RWZmZWN0cyh0aGlzLmFjdGl2ZVBvd2VyVXBzLmhhcygnc2hpZWxkJyksIHRoaXMuYWN0aXZlUG93ZXJVcHMuc2l6ZSA+IDApO1xuXG4gICAgaWYgKCF0aGlzLmlzSnVtcGluZyAmJiAhdGhpcy5pc1NsaWRpbmcpIHtcbiAgICAgIHRoaXMuZm9vdHN0ZXBUaW1lciAtPSBzaW1EdDtcbiAgICAgIGlmICh0aGlzLmZvb3RzdGVwVGltZXIgPD0gMCkge1xuICAgICAgICB0aGlzLmZvb3RzdGVwVGltZXIgPSBNYXRoLm1heCgwLjE2LCAwLjM0IC0gKHRoaXMuc3BlZWQgLSAxNykgKiAwLjAwOCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUZvb3RzdGVwKCk7XG4gICAgICAgIHRoaXMud29ybGQuc3Bhd25Gb290RHVzdCh0aGlzLnBsYXllclJpZy5yb290LnBvc2l0aW9uKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHRoaXMuaXNTbGlkaW5nICYmIE1hdGgucmFuZG9tKCkgPCAwLjM1KSB7XG4gICAgICB0aGlzLndvcmxkLnNwYXduRm9vdER1c3QodGhpcy5wbGF5ZXJSaWcucm9vdC5wb3NpdGlvbik7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHdvcmxkICYgYmlvbWUgdHJhbnNpdGlvbiBub3RpZmljYXRpb25cbiAgICBjb25zdCBiaW9tZSA9IHRoaXMud29ybGQudXBkYXRlKHNpbUR0LCB0aGlzLnBsYXllclosIHRoaXMuc3RhdHMuZGlzdGFuY2UsIHRoaXMuc3BlZWQsICF0aGlzLnR1dG9yaWFsQWN0aXZlIHx8IHRoaXMudHV0b3JpYWxTdGVwID49IDIpO1xuICAgIGlmIChiaW9tZSAhPT0gdGhpcy5sYXN0QmlvbWUpIHtcbiAgICAgIHRoaXMubGFzdEJpb21lID0gYmlvbWU7XG4gICAgICB0aGlzLmNhbGxiYWNrcy5vblRvYXN0KHQoJ2Jpb21lXycgKyBiaW9tZSkpO1xuICAgIH1cblxuICAgIC8vIENvbGxpc2lvbnMgd2l0aCBvYnN0YWNsZXMsIGNvbGxlY3RpYmxlcywgYW5kIHBvd2VyLXVwc1xuICAgIHRoaXMuY2hlY2tDb2xsaXNpb25zKHNpbUR0KTtcblxuICAgIC8vIExpZ2h0IGZvbGxvd3MgcGxheWVyIGZvciBjcmlzcCBkeW5hbWljIHNoYWRvd3NcbiAgICB0aGlzLmRpckxpZ2h0LnBvc2l0aW9uLnNldCh0aGlzLnBsYXllclggKyAxOCwgMjMsIHRoaXMucGxheWVyWiArIDEyKTtcbiAgICB0aGlzLmRpckxpZ2h0LnRhcmdldC5wb3NpdGlvbi5zZXQodGhpcy5wbGF5ZXJYLCAwLCB0aGlzLnBsYXllclogLSAxMCk7XG5cbiAgICAvLyBTbW9vdGggdGhpcmQtcGVyc29uIGNhbWVyYSB3aXRoIHN0YWJsZSBGT1YgKG5vIHN1ZGRlbiB6b29tIG9uIHN0dW1ibGUpLCBkeW5hbWljIGNoYXNlIGVsZXZhdGlvbiwgYW5kIG9jY2x1c2lvbiBndWFyZFxuICAgIGlmICh0aGlzLmNhbWVyYVNoYWtlID4gMCkgdGhpcy5jYW1lcmFTaGFrZSA9IE1hdGgubWF4KDAsIHRoaXMuY2FtZXJhU2hha2UgLSBkdCAqIDIuNCk7XG4gICAgY29uc3Qgc2hha2VBbXAgPSB0aGlzLnN0b3JhZ2UuZGF0YS5zZXR0aW5ncy5jYW1lcmFTaGFrZSA/IHRoaXMuY2FtZXJhU2hha2UgOiAwO1xuICAgIGNvbnN0IHN4ID0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogc2hha2VBbXA7XG4gICAgY29uc3Qgc3kgPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiBzaGFrZUFtcDtcblxuICAgIC8vIENvbXB1dGUgRk9WIGZyb20gYmFzZVNwZWVkIChub3Qgc3R1bWJsZSBzbG93ZG93bikgc28gb2JzdGFjbGUgY29sbGlzaW9ucyBuZXZlciB0cmlnZ2VyIHN1ZGRlbiB6b29tc1xuICAgIGNvbnN0IGJhc2VGb3YgPSB3aW5kb3cuaW5uZXJXaWR0aCA8IHdpbmRvdy5pbm5lckhlaWdodCA/IDc0IDogNjI7XG4gICAgY29uc3Qgc3BlZWRGb3ZCb29zdCA9IE1hdGgubWluKDYsIE1hdGgubWF4KDAsIChiYXNlU3BlZWQgLSAxNy41KSAqIDAuMzIpKSArICh0aGlzLmFjdGl2ZVBvd2VyVXBzLmhhcygnc3BlZWQnKSA/IDQuNSA6IDApO1xuICAgIGNvbnN0IGRlc2lyZWRGb3YgPSBiYXNlRm92ICsgc3BlZWRGb3ZCb29zdDtcbiAgICBpZiAoTWF0aC5hYnModGhpcy5jYW1lcmEuZm92IC0gZGVzaXJlZEZvdikgPiAwLjA1KSB7XG4gICAgICB0aGlzLmNhbWVyYS5mb3YgKz0gKGRlc2lyZWRGb3YgLSB0aGlzLmNhbWVyYS5mb3YpICogTWF0aC5taW4oMSwgZHQgKiA1KTtcbiAgICAgIHRoaXMuY2FtZXJhLnVwZGF0ZVByb2plY3Rpb25NYXRyaXgoKTtcbiAgICB9XG5cbiAgICBjb25zdCBydW5Cb2IgPSAhdGhpcy5pc0p1bXBpbmcgJiYgIXRoaXMuaXNTbGlkaW5nID8gTWF0aC5zaW4odGhpcy5zdGF0cy5zdXJ2aXZhbFNlY29uZHMgKiAxMSkgKiAwLjA0IDogMDtcbiAgICBjb25zdCBjYW1UYXJnZXRZID0gTWF0aC5tYXgoMy40LCBkeW5DYW1CYXNlWSArIHRoaXMucGxheWVyWSAqIDAuNDIgKyBydW5Cb2IpO1xuICAgIGNvbnN0IGNhbVRyYWNrQWxwaGEgPSAxIC0gTWF0aC5leHAoLTkuNSAqIGR0KTtcbiAgICBjb25zdCBuZXh0Q2FtWCA9IE1hdGgubWF4KFxuICAgICAgLUdhbWVFbmdpbmUuQ0FNX01BWF9BQlNfWCxcbiAgICAgIE1hdGgubWluKEdhbWVFbmdpbmUuQ0FNX01BWF9BQlNfWCwgdGhpcy5jYW1lcmEucG9zaXRpb24ueCArIChjYW1UYXJnZXRYIC0gdGhpcy5jYW1lcmEucG9zaXRpb24ueCkgKiBjYW1UcmFja0FscGhhICsgc3gpXG4gICAgKTtcbiAgICBjb25zdCBuZXh0Q2FtWSA9IE1hdGgubWF4KFxuICAgICAgMy4zLFxuICAgICAgdGhpcy5jYW1lcmEucG9zaXRpb24ueSArIChjYW1UYXJnZXRZIC0gdGhpcy5jYW1lcmEucG9zaXRpb24ueSkgKiBjYW1UcmFja0FscGhhICsgc3lcbiAgICApO1xuICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLnNldChuZXh0Q2FtWCwgbmV4dENhbVksIGNhbVRhcmdldFopO1xuICAgIHRoaXMuY2FtZXJhLmxvb2tBdCh0aGlzLnBsYXllclggKiAwLjUyLCBkeW5DYW1Mb29rWSArIHRoaXMucGxheWVyWSAqIDAuMjgsIHRoaXMucGxheWVyWiArIGR5bkNhbUxvb2taKTtcbiAgICAvLyBTdWJ0bGUgYmFua2luZyByb2xsIGludG8gbGFuZSBzd2l0Y2hlcyB3aXRob3V0IGludGVyZmVyaW5nIHdpdGggYWltIG9yIHJlYWRhYmlsaXR5XG4gICAgdGhpcy5jYW1lcmEucm90YXRpb24ueiArPSBNYXRoLm1heCgtMC4wNCwgTWF0aC5taW4oMC4wNCwgLWxhdFZlbCAqIDAuMDAzNSkpO1xuXG4gICAgLy8gQXV0b21hdGljIGNhbWVyYSBjb2xsaXNpb24gJiBvY2NsdXNpb24gZGV0ZWN0aW9uIChndWFyZGlhbiArIHBhc3NlZCBvYnN0YWNsZXMpXG4gICAgdGhpcy5lbmZvcmNlQ2FtZXJhT2NjbHVzaW9uKGR0KTtcblxuICAgIHRoaXMuaHVkVGhyb3R0bGUgKz0gZHQ7XG4gICAgaWYgKHRoaXMuaHVkVGhyb3R0bGUgPj0gMC4wOCkge1xuICAgICAgdGhpcy5odWRUaHJvdHRsZSA9IDA7XG4gICAgICB0aGlzLmNhbGxiYWNrcy5vbkh1ZFVwZGF0ZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZW5mb3JjZUNhbWVyYU9jY2x1c2lvbihkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2FtUG9zID0gdGhpcy5jYW1lcmEucG9zaXRpb247XG4gICAgdGhpcy50bXBDYW1Ub1BsYXllci5zdGFydC5jb3B5KGNhbVBvcyk7XG4gICAgdGhpcy50bXBDYW1Ub1BsYXllci5lbmQuc2V0KHRoaXMucGxheWVyWCwgdGhpcy5wbGF5ZXJZICsgMS4wLCB0aGlzLnBsYXllclopO1xuXG4gICAgLy8gMS4gR3VhcmRpYW4gb2NjbHVzaW9uIGNoZWNrOlxuICAgIC8vIFVzZSB0ZW1wb3JhcnkgcGFydGlhbCB0cmFuc3BhcmVuY3kgT05MWSB3aGVuIHRoZSBndWFyZGlhbidzIGNvcmUgYm9keSBhY3R1YWxseSBjbGlwcyB0aGUgY2FtZXJhXG4gICAgLy8gbGVucyBvciBjcm9zc2VzIGRpcmVjdGx5IGJldHdlZW4gdGhlIGNhbWVyYSBhbmQgcGxheWVyOyByZXN0b3JlIGZ1bGwgb3BhY2l0eSBpbW1lZGlhdGVseSB3aGVuIGNsZWFyLlxuICAgIGNvbnN0IGdQb3MgPSB0aGlzLmd1YXJkaWFuUmlnLnJvb3QucG9zaXRpb247XG4gICAgdGhpcy5ndWFyZGlhblJpZy5nZXRDb3JlQm91bmRzKHRoaXMudG1wR3VhcmRpYW5Cb3gpO1xuXG4gICAgY29uc3QgY2xpcHBpbmdDYW1lcmFMZW5zID1cbiAgICAgIE1hdGguYWJzKGdQb3MueiAtIGNhbVBvcy56KSA8IDEuNTUgJiYgTWF0aC5hYnMoZ1Bvcy54IC0gY2FtUG9zLngpIDwgMS45O1xuXG4gICAgY29uc3QgYmV0d2VlbkNhbUFuZFBsYXllclogPSBnUG9zLnogPCBjYW1Qb3MueiAtIDAuNSAmJiBnUG9zLnogPiB0aGlzLnBsYXllclogKyAwLjQ7XG4gICAgdGhpcy50bXBDYW1Ub1BsYXllci5jbG9zZXN0UG9pbnRUb1BvaW50KGdQb3MsIHRydWUsIHRoaXMudG1wQ2xvc2VzdFB0KTtcbiAgICB0aGlzLnRtcEd1YXJkaWFuQm94LmNsYW1wUG9pbnQodGhpcy50bXBDbG9zZXN0UHQsIHRoaXMudG1wQm94Q2xvc2VzdFB0KTtcbiAgICBjb25zdCBkaXN0VG9TaWdodGxpbmUgPSB0aGlzLnRtcENsb3Nlc3RQdC5kaXN0YW5jZVRvKHRoaXMudG1wQm94Q2xvc2VzdFB0KTtcbiAgICBjb25zdCBvYnN0cnVjdGluZ1BsYXllclNpZ2h0bGluZSA9IGJldHdlZW5DYW1BbmRQbGF5ZXJaICYmIGRpc3RUb1NpZ2h0bGluZSA8IDAuNDU7XG5cbiAgICBjb25zdCBpc09ic3RydWN0aW5nID0gY2xpcHBpbmdDYW1lcmFMZW5zIHx8IG9ic3RydWN0aW5nUGxheWVyU2lnaHRsaW5lO1xuICAgIHRoaXMuZ3VhcmRpYW5CbG9ja2luZ0NhbWVyYSA9IGlzT2JzdHJ1Y3Rpbmc7XG5cbiAgICBpZiAoaXNPYnN0cnVjdGluZykge1xuICAgICAgY29uc3QgdGFyZ2V0T3BhY2l0eSA9IDAuMzU7XG4gICAgICBjb25zdCBuZXh0T3BhY2l0eSA9XG4gICAgICAgIHRoaXMuZ3VhcmRpYW5SaWcuZ2V0T3BhY2l0eSgpICtcbiAgICAgICAgKHRhcmdldE9wYWNpdHkgLSB0aGlzLmd1YXJkaWFuUmlnLmdldE9wYWNpdHkoKSkgKiBNYXRoLm1pbigxLCBkdCAqIDE4KTtcbiAgICAgIHRoaXMuZ3VhcmRpYW5SaWcuc2V0T3BhY2l0eShuZXh0T3BhY2l0eSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIFJlc3RvcmUgZnVsbCBvcGFjaXR5IGltbWVkaWF0ZWx5IHdoZW4gdGhlIG9ic3RydWN0aW9uIGVuZHNcbiAgICAgIHRoaXMuZ3VhcmRpYW5SaWcuc2V0T3BhY2l0eSgxLjApO1xuICAgIH1cblxuICAgIC8vIDIuIFBhc3NlZCBvYnN0YWNsZXMgY2FtZXJhIGNsaXBwaW5nICYgb2NjbHVzaW9uIHByb3RlY3Rpb246XG4gICAgLy8gSGlkZSBhbnkgYWxyZWFkeS1wYXNzZWQgb2JzdGFjbGUgdGhhdCBlbnRlcnMgdGhlIGNhbWVyYS10by1wbGF5ZXIgY29ycmlkb3Igb3IgY2xpcHMgbmVhciB0aGUgY2FtZXJhIGxlbnMuXG4gICAgZm9yIChjb25zdCBvIG9mIHRoaXMud29ybGQub2JzdGFjbGVzKSB7XG4gICAgICBpZiAoby56IDw9IHRoaXMucGxheWVyWiArIDAuNTUpIHtcbiAgICAgICAgaWYgKCFvLm1lc2gudmlzaWJsZSkgby5tZXNoLnZpc2libGUgPSB0cnVlO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGluQ2FtZXJhQ2xpcFpvbmUgPVxuICAgICAgICBvLnogPiBjYW1Qb3MueiAtIDIuNCAmJlxuICAgICAgICBvLnogPCBjYW1Qb3MueiArIDEuOCAmJlxuICAgICAgICBNYXRoLmFicyhvLnggLSBjYW1Qb3MueCkgPCBvLmhhbGZXaWR0aCArIDEuODU7XG4gICAgICBjb25zdCBiZXR3ZWVuQ2FtQW5kUGxheWVyID1cbiAgICAgICAgby56ID4gdGhpcy5wbGF5ZXJaICsgMC41NSAmJlxuICAgICAgICBvLnogPD0gY2FtUG9zLnogKyAwLjUgJiZcbiAgICAgICAgby5tYXhZID4gMS4zNSAmJlxuICAgICAgICBNYXRoLmFicyhvLnggLSAodGhpcy5wbGF5ZXJYICogMC41NSArIGNhbVBvcy54ICogMC40NSkpIDwgby5oYWxmV2lkdGggKyAxLjI1O1xuICAgICAgby5tZXNoLnZpc2libGUgPSAhKGluQ2FtZXJhQ2xpcFpvbmUgfHwgYmV0d2VlbkNhbUFuZFBsYXllcik7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVDaW5lbWF0aWMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuY2luZW1hdGljVGltZSArPSBkdDtcbiAgICB0aGlzLndvcmxkLnVwZGF0ZShkdCwgMCwgMCwgMCwgZmFsc2UpO1xuXG4gICAgLy8gNi1zY2VuZSBvcGVuaW5nIHNlcXVlbmNlICh+NS42IHNlY29uZHMgdG90YWwsIHNraXBwYWJsZSBhbnl0aW1lKVxuICAgIGNvbnN0IGN0ID0gdGhpcy5jaW5lbWF0aWNUaW1lO1xuICAgIGNvbnN0IGJlYXQgPSBjdCA8IDAuOSA/IDEgOiBjdCA8IDEuOCA/IDIgOiBjdCA8IDIuNyA/IDMgOiBjdCA8IDMuNiA/IDQgOiBjdCA8IDQuNyA/IDUgOiA2O1xuICAgIGlmIChiZWF0ICE9PSB0aGlzLmxhc3RDaW5CZWF0KSB7XG4gICAgICB0aGlzLmxhc3RDaW5CZWF0ID0gYmVhdDtcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uQ2luZW1hdGljQ2FwdGlvbihgY2luXyR7YmVhdH1gKTtcbiAgICAgIGlmIChiZWF0ID09PSA0KSB7XG4gICAgICAgIHRoaXMud29ybGQuYXJ0aWZhY3RHcm91cC52aXNpYmxlID0gZmFsc2U7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheURpYW1vbmQoKTtcbiAgICAgIH0gZWxzZSBpZiAoYmVhdCA9PT0gNSkge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlHdWFyZGlhblN0b21wKCk7XG4gICAgICAgIHRoaXMuYWRkQ2FtZXJhU2hha2UoMC40NSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKGN0IDwgMS44KSB7XG4gICAgICAvLyBGbHlvdmVyIGFwcHJvYWNoaW5nIHRlbXBsZVxuICAgICAgY29uc3QgcCA9IGN0IC8gMS44O1xuICAgICAgdGhpcy5jYW1lcmEucG9zaXRpb24uc2V0KE1hdGguc2luKHAgKiAxLjQpICogNSwgOSAtIHAgKiA1LjgsIDE4IC0gcCAqIDEyKTtcbiAgICAgIHRoaXMuY2FtZXJhLmxvb2tBdCgwLCAxLjYsIC00KTtcbiAgICAgIHRoaXMucGxheWVyUmlnLnVwZGF0ZShkdCwgJ2lkbGUnKTtcbiAgICAgIHRoaXMuZ3VhcmRpYW5SaWcudXBkYXRlKGR0LCAnaWRsZScpO1xuICAgIH0gZWxzZSBpZiAoY3QgPCAzLjYpIHtcbiAgICAgIC8vIEFsZXggYXBwcm9hY2hlcyAmIGdyYWJzIGdvbGRlbiBhcnRpZmFjdFxuICAgICAgY29uc3QgcCA9IChjdCAtIDEuOCkgLyAxLjg7XG4gICAgICB0aGlzLnBsYXllclJpZy5yb290LnBvc2l0aW9uLnNldCgwLCAwLCAxLjUgLSBwICogMy44KTtcbiAgICAgIHRoaXMucGxheWVyUmlnLnVwZGF0ZShkdCwgcCA8IDAuNiA/ICdydW4nIDogJ3ZpY3RvcnknKTtcbiAgICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLnNldCgyLjggLSBwICogMS4yLCAyLjMsIDEuOCAtIHAgKiAyLjIpO1xuICAgICAgdGhpcy5jYW1lcmEubG9va0F0KDAsIDEuNCwgLTMuMik7XG4gICAgICB0aGlzLmd1YXJkaWFuUmlnLnVwZGF0ZShkdCwgJ2lkbGUnKTtcbiAgICB9IGVsc2UgaWYgKGN0IDwgNC44KSB7XG4gICAgICAvLyBTdG9uZSBHdWFyZGlhbiBhd2FrZW5zIGJlaGluZCB0ZW1wbGUgYXJjaFxuICAgICAgY29uc3QgcCA9IChjdCAtIDMuNikgLyAxLjI7XG4gICAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3QucG9zaXRpb24uc2V0KDAsIDAsIC0xMSArIHAgKiAzLjUpO1xuICAgICAgdGhpcy5ndWFyZGlhblJpZy51cGRhdGUoZHQsICdhd2FrZW4nKTtcbiAgICAgIHRoaXMucGxheWVyUmlnLnVwZGF0ZShkdCwgJ3N0dW1ibGUnKTtcbiAgICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLnNldCgwLCAyLjYsIDEuNSk7XG4gICAgICB0aGlzLmNhbWVyYS5sb29rQXQoMCwgMi40LCAtOSk7XG4gICAgfSBlbHNlIGlmIChjdCA8IDUuNykge1xuICAgICAgLy8gU21vb3RoIHRyYW5zaXRpb24gdG8gdGhpcmQtcGVyc29uIGNoYXNlIGNhbWVyYVxuICAgICAgY29uc3QgcCA9IChjdCAtIDQuOCkgLyAwLjk7XG4gICAgICB0aGlzLnBsYXllclJpZy5yb290LnBvc2l0aW9uLnNldCgwLCAwLCAtMi4zICogKDEgLSBwKSk7XG4gICAgICB0aGlzLnBsYXllclJpZy51cGRhdGUoZHQsICdzcHJpbnQnKTtcbiAgICAgIHRoaXMuZ3VhcmRpYW5SaWcucm9vdC5wb3NpdGlvbi5zZXQoMCwgMCwgR2FtZUVuZ2luZS5HVUFSRElBTl9OT1JNQUxfRElTVCk7XG4gICAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3Qucm90YXRpb24ueSA9IDA7XG4gICAgICB0aGlzLmd1YXJkaWFuUmlnLnVwZGF0ZShkdCwgJ2NoYXNlJyk7XG4gICAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5sZXJwKFxuICAgICAgICBuZXcgVEhSRUUuVmVjdG9yMygwLCBHYW1lRW5naW5lLkNBTV9CQVNFX1ksIEdhbWVFbmdpbmUuQ0FNX0ZPTExPV19aKSxcbiAgICAgICAgTWF0aC5taW4oMSwgZHQgKiA4KVxuICAgICAgKTtcbiAgICAgIHRoaXMuY2FtZXJhLmxvb2tBdCgwLCAxLjU1LCAtMTEpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVudGVyQWN0aXZlR2FtZXBsYXkoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNoZWNrQ29sbGlzaW9ucyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcGxheWVySGVpZ2h0ID0gdGhpcy5pc1NsaWRpbmcgPyAwLjg1IDogMS43NTtcbiAgICBjb25zdCBwbGF5ZXJNaW5ZID0gdGhpcy5wbGF5ZXJZO1xuICAgIGNvbnN0IHBsYXllck1heFkgPSB0aGlzLnBsYXllclkgKyBwbGF5ZXJIZWlnaHQ7XG4gICAgY29uc3QgcGxheWVySGFsZlcgPSAwLjQyO1xuXG4gICAgLy8gMS4gQ29sbGVjdGlibGVzICh3aXRoIE1hZ25ldCBhdHRyYWN0aW9uKVxuICAgIGNvbnN0IGhhc01hZ25ldCA9IHRoaXMuYWN0aXZlUG93ZXJVcHMuaGFzKCdtYWduZXQnKTtcbiAgICBjb25zdCBkb3VibGVDb2lucyA9IHRoaXMuYWN0aXZlUG93ZXJVcHMuaGFzKCdkb3VibGVfY29pbnMnKTtcbiAgICBmb3IgKGNvbnN0IGMgb2YgdGhpcy53b3JsZC5jb2xsZWN0aWJsZXMpIHtcbiAgICAgIGlmIChjLmNvbGxlY3RlZCkgY29udGludWU7XG4gICAgICBpZiAoaGFzTWFnbmV0ICYmIGMudHlwZSA9PT0gJ2NvaW4nKSB7XG4gICAgICAgIGNvbnN0IGR4ID0gdGhpcy5wbGF5ZXJYIC0gYy54O1xuICAgICAgICBjb25zdCBkeiA9IHRoaXMucGxheWVyWiAtIGMuejtcbiAgICAgICAgY29uc3QgZGlzdFNxID0gZHggKiBkeCArIGR6ICogZHo7XG4gICAgICAgIGlmIChkaXN0U3EgPCAxMTApIHtcbiAgICAgICAgICBjLnggKz0gZHggKiBNYXRoLm1pbigxLCBkdCAqIDExKTtcbiAgICAgICAgICBjLnogKz0gZHogKiBNYXRoLm1pbigxLCBkdCAqIDExKTtcbiAgICAgICAgICBjLmJhc2VZICs9ICh0aGlzLnBsYXllclkgKyAxLjAgLSBjLmJhc2VZKSAqIE1hdGgubWluKDEsIGR0ICogMTEpO1xuICAgICAgICAgIGMubWVzaC5wb3NpdGlvbi5zZXQoYy54LCBjLmJhc2VZLCBjLnopO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChcbiAgICAgICAgTWF0aC5hYnMoYy54IC0gdGhpcy5wbGF5ZXJYKSA8IDAuOTUgJiZcbiAgICAgICAgTWF0aC5hYnMoYy56IC0gdGhpcy5wbGF5ZXJaKSA8IDEuMTUgJiZcbiAgICAgICAgTWF0aC5hYnMoYy5iYXNlWSAtICh0aGlzLnBsYXllclkgKyAwLjkpKSA8IDEuMjVcbiAgICAgICkge1xuICAgICAgICBjLmNvbGxlY3RlZCA9IHRydWU7XG4gICAgICAgIGlmIChjLnR5cGUgPT09ICdjb2luJykge1xuICAgICAgICAgIGNvbnN0IGdhaW4gPSBkb3VibGVDb2lucyA/IDIgOiAxO1xuICAgICAgICAgIHRoaXMuc3RhdHMuY29pbnMgKz0gZ2FpbjtcbiAgICAgICAgICB0aGlzLnN0YXRzLnNjb3JlICs9IDE1ICogZ2FpbjtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDb2luKHRoaXMuc3RhdHMuY29pbnMpO1xuICAgICAgICAgIHRoaXMud29ybGQuc3Bhd25CdXJzdChjLm1lc2gucG9zaXRpb24sIDB4ZmZkOTVhLCA1KTtcbiAgICAgICAgICB0aGlzLmNoZWNrTWlzc2lvbignbV9jb2luc18xMDAnLCBnYWluLCB0cnVlKTtcbiAgICAgICAgfSBlbHNlIGlmIChjLnR5cGUgPT09ICdkaWFtb25kJykge1xuICAgICAgICAgIHRoaXMuc3RhdHMuZGlhbW9uZHMgKz0gMTtcbiAgICAgICAgICB0aGlzLnN0YXRzLnNjb3JlICs9IDE1MDtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlEaWFtb25kKCk7XG4gICAgICAgICAgdGhpcy53b3JsZC5zcGF3bkJ1cnN0KGMubWVzaC5wb3NpdGlvbiwgMHg0ZmQ2ZmYsIDEwKTtcbiAgICAgICAgICB0aGlzLmNoZWNrTWlzc2lvbignbV9kaWFtb25kc181JywgMSwgdHJ1ZSk7XG4gICAgICAgIH0gZWxzZSBpZiAoYy50eXBlID09PSAnY2hlc3QnKSB7XG4gICAgICAgICAgY29uc3QgYm9udXMgPSBkb3VibGVDb2lucyA/IDUwIDogMjU7XG4gICAgICAgICAgdGhpcy5zdGF0cy5jb2lucyArPSBib251cztcbiAgICAgICAgICB0aGlzLnN0YXRzLnNjb3JlICs9IDMwMDtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDaGVzdCgpO1xuICAgICAgICAgIHRoaXMud29ybGQuc3Bhd25CdXJzdChjLm1lc2gucG9zaXRpb24sIDB4ZmZkMjQ1LCAxNCk7XG4gICAgICAgICAgdGhpcy5jYWxsYmFja3Mub25Ub2FzdChgKyR7Ym9udXN9IFx1RDgzRVx1REU5OSFgKTtcbiAgICAgICAgICB0aGlzLmNoZWNrTWlzc2lvbignbV9jb2luc18xMDAnLCBib251cywgdHJ1ZSk7XG4gICAgICAgIH0gZWxzZSBpZiAoYy50eXBlID09PSAnYXJ0aWZhY3QnKSB7XG4gICAgICAgICAgdGhpcy5zdGF0cy5zY29yZSArPSA1MDA7XG4gICAgICAgICAgdGhpcy5zdGF0cy5kaWFtb25kcyArPSAxO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheUNoZXN0KCk7XG4gICAgICAgICAgdGhpcy53b3JsZC5zcGF3bkJ1cnN0KGMubWVzaC5wb3NpdGlvbiwgMHhmZmUwNjYsIDE0KTtcbiAgICAgICAgICB0aGlzLmNhbGxiYWNrcy5vblRvYXN0KCcrNTAwIFx1MjcyOCArMSBcdUQ4M0RcdURDOEUhJyk7XG4gICAgICAgIH0gZWxzZSBpZiAoYy50eXBlID09PSAnbXlzdGVyeV9ib3gnKSB7XG4gICAgICAgICAgY29uc3QgdHlwZXM6IFBvd2VyVXBUeXBlW10gPSBbJ21hZ25ldCcsICdzaGllbGQnLCAnc3BlZWQnLCAnZG91YmxlX2NvaW5zJywgJ211bHRpcGxpZXInLCAnc3VwZXJfanVtcCddO1xuICAgICAgICAgIHRoaXMuYWN0aXZhdGVQb3dlclVwKHR5cGVzW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIHR5cGVzLmxlbmd0aCldKTtcbiAgICAgICAgICB0aGlzLndvcmxkLnNwYXduQnVyc3QoYy5tZXNoLnBvc2l0aW9uLCAweGM3NmJmZiwgMTIpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMi4gUG93ZXItVXBzXG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMud29ybGQucG93ZXJVcHMpIHtcbiAgICAgIGlmIChwLmNvbGxlY3RlZCkgY29udGludWU7XG4gICAgICBpZiAoTWF0aC5hYnMocC54IC0gdGhpcy5wbGF5ZXJYKSA8IDEuMSAmJiBNYXRoLmFicyhwLnogLSB0aGlzLnBsYXllclopIDwgMS4zKSB7XG4gICAgICAgIHAuY29sbGVjdGVkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5hY3RpdmF0ZVBvd2VyVXAocC50eXBlKTtcbiAgICAgICAgdGhpcy53b3JsZC5zcGF3bkJ1cnN0KHAubWVzaC5wb3NpdGlvbiwgMHg0MmY1OWIsIDEyKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyAzLiBPYnN0YWNsZXMgJiBOZWFyLU1pc3MgZGV0ZWN0aW9uXG4gICAgZm9yIChjb25zdCBvIG9mIHRoaXMud29ybGQub2JzdGFjbGVzKSB7XG4gICAgICBjb25zdCBkeiA9IE1hdGguYWJzKG8ueiAtIHRoaXMucGxheWVyWik7XG4gICAgICBjb25zdCBkeCA9IE1hdGguYWJzKG8ueCAtIHRoaXMucGxheWVyWCk7XG5cbiAgICAgIC8vIEF3YXJkIGF2b2lkZWQgb2JzdGFjbGUgJiBtaXNzaW9uIHByb2dyZXNzIG9uY2UgcGFzc2VkIGNsZWFubHlcbiAgICAgIGlmICghby5wYXNzZWQgJiYgby56ID4gdGhpcy5wbGF5ZXJaICsgMS4yKSB7XG4gICAgICAgIG8ucGFzc2VkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5zdGF0cy5vYnN0YWNsZXNBdm9pZGVkKys7XG4gICAgICAgIHRoaXMuc3RhdHMuc2NvcmUgKz0gMjU7XG4gICAgICAgIGlmICh0aGlzLnN0dW1ibGVDb3VudCA+IDApIHtcbiAgICAgICAgICAvLyBHcmFkdWFsbHkgcmVzdG9yZSBub3JtYWwgZ3VhcmRpYW4gY2hhc2UgZGlzdGFuY2UgYWZ0ZXIgc3VjY2Vzc2Z1bCBvYnN0YWNsZSBkb2RnZXNcbiAgICAgICAgICB0aGlzLnN0dW1ibGVUaW1lciA9IE1hdGgubWF4KDAsIHRoaXMuc3R1bWJsZVRpbWVyIC0gMS42KTtcbiAgICAgICAgICBpZiAodGhpcy5zdHVtYmxlVGltZXIgPD0gMCkge1xuICAgICAgICAgICAgdGhpcy5zdHVtYmxlQ291bnQgPSAwO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBpZiAoby5hY3Rpb25SZXF1aXJlZCA9PT0gJ2p1bXAnICYmIHRoaXMuaXNKdW1waW5nKSB7XG4gICAgICAgICAgdGhpcy5zdGF0cy5qdW1wc092ZXIrKztcbiAgICAgICAgICB0aGlzLmNoZWNrTWlzc2lvbignbV9qdW1wXzIwJywgMSwgdHJ1ZSk7XG4gICAgICAgIH0gZWxzZSBpZiAoby5hY3Rpb25SZXF1aXJlZCA9PT0gJ3NsaWRlJyAmJiB0aGlzLmlzU2xpZGluZykge1xuICAgICAgICAgIHRoaXMuc3RhdHMuc2xpZGVzVW5kZXIrKztcbiAgICAgICAgICB0aGlzLmNoZWNrTWlzc2lvbignbV9zbGlkZV8xMCcsIDEsIHRydWUpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChkeiA8IG8uaGFsZkRlcHRoICsgMC40NSkge1xuICAgICAgICBjb25zdCBvdmVybGFwWCA9IGR4IDwgby5oYWxmV2lkdGggKyBwbGF5ZXJIYWxmVztcbiAgICAgICAgY29uc3Qgb3ZlcmxhcFkgPSBwbGF5ZXJNYXhZID4gby5taW5ZICsgMC4wOCAmJiBwbGF5ZXJNaW5ZIDwgby5tYXhZIC0gMC4wODtcblxuICAgICAgICBpZiAob3ZlcmxhcFggJiYgb3ZlcmxhcFkpIHtcbiAgICAgICAgICB0aGlzLmhhbmRsZU9ic3RhY2xlSGl0KG8pO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIE5lYXItbWlzcyAvIGNsb3NlLWNhbGwgYm9udXMgd2hlbiBuYXJyb3dseSBkb2RnaW5nIVxuICAgICAgICBpZiAoIW8ubmVhck1pc3NBd2FyZGVkICYmIGR6IDwgMC43ICYmIGR4IDwgby5oYWxmV2lkdGggKyBwbGF5ZXJIYWxmVyArIDAuOTUgJiYgIW92ZXJsYXBYKSB7XG4gICAgICAgICAgby5uZWFyTWlzc0F3YXJkZWQgPSB0cnVlO1xuICAgICAgICAgIHRoaXMudHJpZ2dlck5lYXJNaXNzKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJOZWFyTWlzcygpOiB2b2lkIHtcbiAgICB0aGlzLnN0YXRzLm5lYXJNaXNzZXMrKztcbiAgICB0aGlzLnN0YXRzLmNvbWJvID0gTWF0aC5taW4oNSwgdGhpcy5zdGF0cy5jb21ibyArIDEpO1xuICAgIGNvbnN0IGJvbnVzID0gMTAwICogdGhpcy5zdGF0cy5jb21ibztcbiAgICB0aGlzLnN0YXRzLnNjb3JlICs9IGJvbnVzO1xuICAgIHRoaXMuc2xvd01vVGltZXIgPSAwLjE2O1xuICAgIHRoaXMuYXVkaW8ucGxheU5lYXJNaXNzKCk7XG4gICAgdGhpcy53b3JsZC5zcGF3bkJ1cnN0KG5ldyBUSFJFRS5WZWN0b3IzKHRoaXMucGxheWVyWCwgMC40LCB0aGlzLnBsYXllclopLCAweGZmZTQ5YywgOCk7XG4gICAgdGhpcy5jYWxsYmFja3Mub25Ub2FzdChgJHt0KCduZWFyX21pc3MnKX0ke2JvbnVzfSAoJHt0aGlzLnN0YXRzLmNvbWJvfXgpYCk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZU9ic3RhY2xlSGl0KG86IHsgZmF0YWw6IGJvb2xlYW47IG1lc2g6IFRIUkVFLkdyb3VwOyB6OiBudW1iZXI7IHBhc3NlZD86IGJvb2xlYW4gfSk6IHZvaWQge1xuICAgIGlmICh0aGlzLmludnVsblRpbWVyID4gMCkgcmV0dXJuO1xuXG4gICAgLy8gU3BlZWQgQm9vc3RlciBzbWFzaGVzIHNhZmVseSB0aHJvdWdoIG9ic3RhY2xlc1xuICAgIGlmICh0aGlzLmFjdGl2ZVBvd2VyVXBzLmhhcygnc3BlZWQnKSkge1xuICAgICAgdGhpcy53b3JsZC5zcGF3bkJ1cnN0KG8ubWVzaC5wb3NpdGlvbiwgMHhmZmE4MzgsIDEyKTtcbiAgICAgIG8ueiA9IHRoaXMucGxheWVyWiArIDI1O1xuICAgICAgby5wYXNzZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hZGRDYW1lcmFTaGFrZSgwLjE4KTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVN0dW1ibGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBQcm90ZWN0aXZlIFNoaWVsZCBhYnNvcmJzIGhpdFxuICAgIGNvbnN0IHNoaWVsZCA9IHRoaXMuYWN0aXZlUG93ZXJVcHMuZ2V0KCdzaGllbGQnKTtcbiAgICBpZiAoc2hpZWxkKSB7XG4gICAgICBzaGllbGQuaGl0c1JlbWFpbmluZyA9IChzaGllbGQuaGl0c1JlbWFpbmluZyA/PyAxKSAtIDE7XG4gICAgICBpZiAoc2hpZWxkLmhpdHNSZW1haW5pbmcgPD0gMCkge1xuICAgICAgICB0aGlzLmFjdGl2ZVBvd2VyVXBzLmRlbGV0ZSgnc2hpZWxkJyk7XG4gICAgICB9XG4gICAgICBvLnBhc3NlZCA9IHRydWU7XG4gICAgICB0aGlzLmludnVsblRpbWVyID0gMS40O1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2hpZWxkQnJlYWsoKTtcbiAgICAgIHRoaXMud29ybGQuc3Bhd25CdXJzdCh0aGlzLnBsYXllclJpZy5yb290LnBvc2l0aW9uLCAweDM4ZDlmZiwgMTQpO1xuICAgICAgdGhpcy5hZGRDYW1lcmFTaGFrZSgwLjIyKTtcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uVG9hc3QodCgnc2hpZWxkX3NhdmVkJykpO1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25IdWRVcGRhdGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBGYXRhbCBwaXQgb3Igc2Vjb25kIHN0dW1ibGUgd2hpbGUgR3VhcmRpYW4gaXMgY2xvc2UgLT4gR2FtZSBPdmVyXG4gICAgdGhpcy5zdGF0cy5jb21ibyA9IDE7XG4gICAgby5wYXNzZWQgPSB0cnVlO1xuICAgIGlmIChvLmZhdGFsIHx8IHRoaXMuc3R1bWJsZUNvdW50ID49IDEpIHtcbiAgICAgIHRoaXMudHJpZ2dlckdhbWVPdmVyKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuYXBwbHlTdHVtYmxlKCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHRyaWdnZXJTdHVtYmxlKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgaWYgKHRoaXMuc3R1bWJsZUNvdW50ID49IDEpIHtcbiAgICAgIHRoaXMudHJpZ2dlckdhbWVPdmVyKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuYXBwbHlTdHVtYmxlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhcHBseVN0dW1ibGUoKTogdm9pZCB7XG4gICAgLy8gRmlyc3Qgc3R1bWJsZTogYnJpZWYgc3R1bWJsZSBhbmltYXRpb24sIHRlbXBvcmFyeSBzcGVlZCBkaXAsIGd1YXJkaWFuIHZpc2libHkgYXBwcm9hY2hlcyBmcm9tIGJlaGluZFxuICAgIHRoaXMuc3R1bWJsZUNvdW50ID0gMTtcbiAgICB0aGlzLnN0dW1ibGVUaW1lciA9IEdhbWVFbmdpbmUuU1RVTUJMRV9EQU5HRVJfRFVSQVRJT047XG4gICAgdGhpcy5zdHVtYmxlQW5pbVRpbWVyID0gR2FtZUVuZ2luZS5TVFVNQkxFX0FOSU1fRFVSQVRJT047XG4gICAgdGhpcy5zdHVtYmxlU2xvd1RpbWVyID0gR2FtZUVuZ2luZS5TVFVNQkxFX1NMT1dfRFVSQVRJT047XG4gICAgdGhpcy5pbnZ1bG5UaW1lciA9IDEuMTU7XG4gICAgdGhpcy5ndWFyZGlhbkRpc3QgPSBNYXRoLm1pbih0aGlzLmd1YXJkaWFuRGlzdCwgOC4yKTtcbiAgICB0aGlzLndvcmxkLnNwYXduQnVyc3QodGhpcy5wbGF5ZXJSaWcucm9vdC5wb3NpdGlvbiwgMHhkOWMyOTYsIDgpO1xuICAgIHRoaXMuYXVkaW8ucGxheVN0dW1ibGUoKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlHdWFyZGlhblN0b21wKCk7XG4gICAgdGhpcy5hZGRDYW1lcmFTaGFrZSgwLjIyKTtcbiAgICB0aGlzLmNhbGxiYWNrcy5vbkh1ZFVwZGF0ZSgpO1xuICB9XG5cbiAgcHVibGljIHRyaWdnZXJHYW1lT3ZlcigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHJldHVybjtcbiAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgdGhpcy50dXRvcmlhbEFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuZ3VhcmRpYW5SaWcuc2V0T3BhY2l0eSgxKTtcbiAgICB0aGlzLmd1YXJkaWFuUmlnLnJvb3QudmlzaWJsZSA9IHRydWU7XG4gICAgdGhpcy5hdWRpby5wbGF5U3R1bWJsZSgpO1xuICAgIHRoaXMuYXVkaW8ucGxheUdhbWVPdmVyKCk7XG4gICAgdGhpcy5hZGRDYW1lcmFTaGFrZSgwLjM1KTtcblxuICAgIC8vIEJhbmsgZWFybmVkIGNvaW5zICYgZGlhbW9uZHMgaW50byBwZXJzaXN0ZW50IHNhdmVcbiAgICB0aGlzLnN0b3JhZ2UuZGF0YS5jb2lucyArPSB0aGlzLnN0YXRzLmNvaW5zO1xuICAgIHRoaXMuc3RvcmFnZS5kYXRhLmRpYW1vbmRzICs9IHRoaXMuc3RhdHMuZGlhbW9uZHM7XG4gICAgY29uc3QgaXNOZXdSZWNvcmQgPSB0aGlzLnN0b3JhZ2UucmVjb3JkUnVuKHtcbiAgICAgIHNjb3JlOiBNYXRoLmZsb29yKHRoaXMuc3RhdHMuc2NvcmUpLFxuICAgICAgZGlzdGFuY2U6IE1hdGguZmxvb3IodGhpcy5zdGF0cy5kaXN0YW5jZSksXG4gICAgICBjb2luczogdGhpcy5zdGF0cy5jb2lucyxcbiAgICAgIGNoYXJhY3RlcjogdGhpcy5zdG9yYWdlLmRhdGEuZXF1aXBwZWRDaGFyYWN0ZXIsXG4gICAgICBkYXRlOiB0aGlzLnN0b3JhZ2UuZ2V0VG9kYXlTdHIoKSxcbiAgICB9KTtcbiAgICB0aGlzLnN0YXRzLmlzTmV3UmVjb3JkID0gaXNOZXdSZWNvcmQ7XG4gICAgdGhpcy5zeW5jRGVidWdTdGF0ZSgpO1xuXG4gICAgdGhpcy5jYWxsYmFja3Mub25TY3JlZW5DaGFuZ2UoJ2dhbWVvdmVyJyk7XG4gICAgdGhpcy5jYWxsYmFja3Mub25HYW1lT3Zlcih7IC4uLnRoaXMuc3RhdHMgfSk7XG4gIH1cblxuICBwcml2YXRlIGFkZENhbWVyYVNoYWtlKGFtb3VudDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5jYW1lcmFTaGFrZSA9IE1hdGgubWluKDAuNjUsIHRoaXMuY2FtZXJhU2hha2UgKyBhbW91bnQpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kSW5wdXRzKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLmhhbmRsZVJlc2l6ZSk7XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ0VzY2FwZScpIHtcbiAgICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHRoaXMucGF1c2UoKTtcbiAgICAgICAgZWxzZSBpZiAodGhpcy5zY3JlZW4gPT09ICdwYXVzZWQnKSB0aGlzLnJlc3VtZSgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdjaW5lbWF0aWMnICYmIChlLmNvZGUgPT09ICdTcGFjZScgfHwgZS5jb2RlID09PSAnRW50ZXInKSkge1xuICAgICAgICB0aGlzLnNraXBDaW5lbWF0aWMoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgICAgaWYgKGUuY29kZSA9PT0gJ0tleUEnIHx8IGUuY29kZSA9PT0gJ0Fycm93TGVmdCcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLm1vdmVMZWZ0KCk7XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleUQnIHx8IGUuY29kZSA9PT0gJ0Fycm93UmlnaHQnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5tb3ZlUmlnaHQoKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5VycgfHwgZS5jb2RlID09PSAnQXJyb3dVcCcgfHwgZS5jb2RlID09PSAnU3BhY2UnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5qdW1wKCk7XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleVMnIHx8IGUuY29kZSA9PT0gJ0Fycm93RG93bicpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnNsaWRlKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvLyBNb2JpbGUgdG91Y2ggc3dpcGUgY29udHJvbHNcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKFxuICAgICAgJ3RvdWNoc3RhcnQnLFxuICAgICAgKGUpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICAgICAgaWYgKGUudG91Y2hlcy5sZW5ndGggPT09IDApIHJldHVybjtcbiAgICAgICAgdGhpcy50b3VjaEFjdGl2ZSA9IHRydWU7XG4gICAgICAgIHRoaXMudG91Y2hTdGFydFggPSBlLnRvdWNoZXNbMF0uY2xpZW50WDtcbiAgICAgICAgdGhpcy50b3VjaFN0YXJ0WSA9IGUudG91Y2hlc1swXS5jbGllbnRZO1xuICAgICAgfSxcbiAgICAgIHsgcGFzc2l2ZTogdHJ1ZSB9XG4gICAgKTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgICAndG91Y2htb3ZlJyxcbiAgICAgIChlKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB9LFxuICAgICAgeyBwYXNzaXZlOiBmYWxzZSB9XG4gICAgKTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgICAndG91Y2hlbmQnLFxuICAgICAgKGUpID0+IHtcbiAgICAgICAgaWYgKCF0aGlzLnRvdWNoQWN0aXZlIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgICAgdGhpcy50b3VjaEFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICBjb25zdCB0b3VjaCA9IGUuY2hhbmdlZFRvdWNoZXNbMF07XG4gICAgICAgIGlmICghdG91Y2gpIHJldHVybjtcbiAgICAgICAgY29uc3QgZHggPSB0b3VjaC5jbGllbnRYIC0gdGhpcy50b3VjaFN0YXJ0WDtcbiAgICAgICAgY29uc3QgZHkgPSB0b3VjaC5jbGllbnRZIC0gdGhpcy50b3VjaFN0YXJ0WTtcbiAgICAgICAgY29uc3Qgc2VucyA9IHRoaXMuc3RvcmFnZS5kYXRhLnNldHRpbmdzLmNvbnRyb2xTZW5zaXRpdml0eSB8fCAxLjA7XG4gICAgICAgIGNvbnN0IHRocmVzaG9sZCA9IDMyIC8gc2VucztcbiAgICAgICAgaWYgKE1hdGgubWF4KE1hdGguYWJzKGR4KSwgTWF0aC5hYnMoZHkpKSA8IHRocmVzaG9sZCkgcmV0dXJuO1xuXG4gICAgICAgIGlmIChNYXRoLmFicyhkeCkgPiBNYXRoLmFicyhkeSkpIHtcbiAgICAgICAgICBpZiAoZHggPCAwKSB0aGlzLm1vdmVMZWZ0KCk7XG4gICAgICAgICAgZWxzZSB0aGlzLm1vdmVSaWdodCgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGlmIChkeSA8IDApIHRoaXMuanVtcCgpO1xuICAgICAgICAgIGVsc2UgdGhpcy5zbGlkZSgpO1xuICAgICAgICB9XG4gICAgICB9LFxuICAgICAgeyBwYXNzaXZlOiB0cnVlIH1cbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBwb2xsR2FtZXBhZCgpOiB2b2lkIHtcbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzPy4oKTtcbiAgICBpZiAoIXBhZHMpIHJldHVybjtcbiAgICBjb25zdCBwYWQgPSBwYWRzWzBdO1xuICAgIGlmICghcGFkKSByZXR1cm47XG5cbiAgICBjb25zdCBheGlzWCA9IHBhZC5heGVzWzBdID8/IDA7XG4gICAgY29uc3QgZHBhZExlZnQgPSBwYWQuYnV0dG9uc1sxNF0/LnByZXNzZWQ7XG4gICAgY29uc3QgZHBhZFJpZ2h0ID0gcGFkLmJ1dHRvbnNbMTVdPy5wcmVzc2VkO1xuICAgIGNvbnN0IGRpciA9IGRwYWRMZWZ0IHx8IGF4aXNYIDwgLTAuNTUgPyAtMSA6IGRwYWRSaWdodCB8fCBheGlzWCA+IDAuNTUgPyAxIDogMDtcbiAgICBpZiAoZGlyICE9PSAwICYmIGRpciAhPT0gdGhpcy5sYXN0R2FtZXBhZEF4aXMpIHtcbiAgICAgIGlmIChkaXIgPCAwKSB0aGlzLm1vdmVMZWZ0KCk7XG4gICAgICBlbHNlIHRoaXMubW92ZVJpZ2h0KCk7XG4gICAgfVxuICAgIHRoaXMubGFzdEdhbWVwYWRBeGlzID0gZGlyO1xuXG4gICAgY29uc3QganVtcEJ0biA9IEJvb2xlYW4ocGFkLmJ1dHRvbnNbMF0/LnByZXNzZWQgfHwgcGFkLmJ1dHRvbnNbMTJdPy5wcmVzc2VkKTtcbiAgICBpZiAoanVtcEJ0biAmJiAhdGhpcy5sYXN0R2FtZXBhZEp1bXApIHRoaXMuanVtcCgpO1xuICAgIHRoaXMubGFzdEdhbWVwYWRKdW1wID0ganVtcEJ0bjtcblxuICAgIGNvbnN0IHNsaWRlQnRuID0gQm9vbGVhbihwYWQuYnV0dG9uc1sxXT8ucHJlc3NlZCB8fCBwYWQuYnV0dG9uc1sxM10/LnByZXNzZWQpO1xuICAgIGlmIChzbGlkZUJ0biAmJiAhdGhpcy5sYXN0R2FtZXBhZFNsaWRlKSB0aGlzLnNsaWRlKCk7XG4gICAgdGhpcy5sYXN0R2FtZXBhZFNsaWRlID0gc2xpZGVCdG47XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVJlc2l6ZSA9ICgpOiB2b2lkID0+IHtcbiAgICBjb25zdCB3ID0gTWF0aC5tYXgoMSwgd2luZG93LmlubmVyV2lkdGgpO1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCgxLCB3aW5kb3cuaW5uZXJIZWlnaHQpO1xuICAgIHRoaXMuY2FtZXJhLmFzcGVjdCA9IHcgLyBoO1xuICAgIC8vIFNsaWdodGx5IHdpZGVuIEZPViBvbiBuYXJyb3cgcG9ydHJhaXQgdmlld3BvcnRzIHNvIGFsbCAzIGxhbmVzIHN0YXkgY2xlYW5seSB2aXNpYmxlXG4gICAgdGhpcy5jYW1lcmEuZm92ID0gdyA8IGggPyA3NCA6IDYyO1xuICAgIHRoaXMuY2FtZXJhLnVwZGF0ZVByb2plY3Rpb25NYXRyaXgoKTtcbiAgICB0aGlzLnJlbmRlcmVyLnNldFNpemUodywgaCwgZmFsc2UpO1xuICB9O1xuXG4gIHByaXZhdGUgbG9vcCA9ICh0aW1lTXM6IG51bWJlcik6IHZvaWQgPT4ge1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGhpcy5sb29wKTtcbiAgICB0aGlzLnRpbWVyLnVwZGF0ZSh0aW1lTXMpO1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMC4wMDEsIHRoaXMudGltZXIuZ2V0RGVsdGEoKSkpO1xuICAgIHRoaXMuc3RlcEZpeGVkKGR0KTtcbiAgICB0aGlzLnN5bmNEZWJ1Z1N0YXRlKCk7XG4gICAgdGhpcy5yZW5kZXJlci5yZW5kZXIodGhpcy5zY2VuZSwgdGhpcy5jYW1lcmEpO1xuICB9O1xuXG4gIHByaXZhdGUgc2V0dXBEZWJ1Z0hhbmRsZSgpOiB2b2lkIHtcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIHN0YXRlOiB7XG4gICAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICAgIHNjb3JlOiAwLFxuICAgICAgICBoaWdoU2NvcmU6IHRoaXMuc3RvcmFnZS5kYXRhLmhpZ2hTY29yZSxcbiAgICAgICAgbGl2ZXM6IDIsXG4gICAgICAgIGRpc3RhbmNlOiAwLFxuICAgICAgICBjb2luczogMCxcbiAgICAgICAgZGlhbW9uZHM6IDAsXG4gICAgICAgIHNwZWVkOiB0aGlzLnNwZWVkLFxuICAgICAgICBiaW9tZTogdGhpcy53b3JsZC5jdXJyZW50QmlvbWUsXG4gICAgICAgIGNvbWJvOiAxLFxuICAgICAgICBwbGF5ZXI6IHtcbiAgICAgICAgICBsYW5lOiAwLFxuICAgICAgICAgIHg6IDAsXG4gICAgICAgICAgeTogMCxcbiAgICAgICAgICB6OiAwLFxuICAgICAgICAgIGlzSnVtcGluZzogZmFsc2UsXG4gICAgICAgICAgaXNTbGlkaW5nOiBmYWxzZSxcbiAgICAgICAgICBzdHVtYmxlZDogZmFsc2UsXG4gICAgICAgIH0sXG4gICAgICAgIGd1YXJkaWFuRGlzdGFuY2U6IHRoaXMuZ3VhcmRpYW5EaXN0LFxuICAgICAgICBndWFyZGlhblo6IHRoaXMuZ3VhcmRpYW5SaWcucm9vdC5wb3NpdGlvbi56LFxuICAgICAgICBndWFyZGlhbk9wYWNpdHk6IHRoaXMuZ3VhcmRpYW5SaWcuZ2V0T3BhY2l0eSgpLFxuICAgICAgICBndWFyZGlhbkJsb2NraW5nQ2FtZXJhOiB0aGlzLmd1YXJkaWFuQmxvY2tpbmdDYW1lcmEsXG4gICAgICAgIGd1YXJkaWFuQ2xvc2luZ0luOiB0aGlzLmlzR3VhcmRpYW5DbG9zaW5nSW4sXG4gICAgICAgIGd1YXJkaWFuUG9zOiB7XG4gICAgICAgICAgeDogTnVtYmVyKHRoaXMuZ3VhcmRpYW5SaWcucm9vdC5wb3NpdGlvbi54LnRvRml4ZWQoMikpLFxuICAgICAgICAgIHk6IE51bWJlcih0aGlzLmd1YXJkaWFuUmlnLnJvb3QucG9zaXRpb24ueS50b0ZpeGVkKDIpKSxcbiAgICAgICAgICB6OiBOdW1iZXIodGhpcy5ndWFyZGlhblJpZy5yb290LnBvc2l0aW9uLnoudG9GaXhlZCgyKSksXG4gICAgICAgIH0sXG4gICAgICAgIGd1YXJkaWFuU2NyZWVuTmRjOiB7IHg6IDAsIHk6IDAsIGluVmlldzogZmFsc2UgfSxcbiAgICAgICAgY2FtZXJhUG9zOiB7XG4gICAgICAgICAgeDogTnVtYmVyKHRoaXMuY2FtZXJhLnBvc2l0aW9uLngudG9GaXhlZCgyKSksXG4gICAgICAgICAgeTogTnVtYmVyKHRoaXMuY2FtZXJhLnBvc2l0aW9uLnkudG9GaXhlZCgyKSksXG4gICAgICAgICAgejogTnVtYmVyKHRoaXMuY2FtZXJhLnBvc2l0aW9uLnoudG9GaXhlZCgyKSksXG4gICAgICAgIH0sXG4gICAgICAgIGFjdGl2ZVBvd2VyVXBzOiBbXSxcbiAgICAgIH0sXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICB0aGlzLnN0ZXBGaXhlZCgxIC8gNjApO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuc3luY0RlYnVnU3RhdGUoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4gdGhpcy5wYXVzZSgpLFxuICAgICAgcmVzdW1lOiAoKSA9PiB0aGlzLnJlc3VtZSgpLFxuICAgICAgc3RhcnRSdW46IChza2lwSW50cm8gPSB0cnVlKSA9PiB0aGlzLnN0YXJ0UnVuKHNraXBJbnRybyksXG4gICAgICBza2lwQ2luZW1hdGljOiAoKSA9PiB0aGlzLnNraXBDaW5lbWF0aWMoKSxcbiAgICAgIHNraXBUdXRvcmlhbDogKCkgPT4gdGhpcy5za2lwVHV0b3JpYWwoKSxcbiAgICAgIHRyaWdnZXJHYW1lT3ZlcjogKCkgPT4gdGhpcy50cmlnZ2VyR2FtZU92ZXIoKSxcbiAgICAgIHRyaWdnZXJTdHVtYmxlOiAoKSA9PiB0aGlzLnRyaWdnZXJTdHVtYmxlKCksXG4gICAgICBzZXRCaW9tZTogKGI6IEJpb21lSWQpID0+IHRoaXMud29ybGQuc2V0Rm9yY2VkQmlvbWUoYiksXG4gICAgICBnaXZlUG93ZXJVcDogKHR5cGU6IFBvd2VyVXBUeXBlKSA9PiB0aGlzLmFjdGl2YXRlUG93ZXJVcCh0eXBlKSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jRGVidWdTdGF0ZSgpOiB2b2lkIHtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgdGhpcy5jYW1lcmEudXBkYXRlTWF0cml4V29ybGQoKTtcbiAgICBjb25zdCBnUG9zID0gdGhpcy5ndWFyZGlhblJpZy5yb290LnBvc2l0aW9uO1xuICAgIHRoaXMudG1wUHJvalZlYy5zZXQoZ1Bvcy54LCBnUG9zLnkgKyAzLjIsIGdQb3MueikucHJvamVjdCh0aGlzLmNhbWVyYSk7XG4gICAgY29uc3QgaW5Gcm9udCA9IGdQb3MueiA8IHRoaXMuY2FtZXJhLnBvc2l0aW9uLnogLSAwLjMgfHwgdGhpcy5zY3JlZW4gPT09ICdnYW1lb3Zlcic7XG4gICAgY29uc3QgaW5WaWV3ID1cbiAgICAgIGluRnJvbnQgJiZcbiAgICAgIHRoaXMudG1wUHJvalZlYy56ID49IC0xICYmXG4gICAgICB0aGlzLnRtcFByb2pWZWMueiA8PSAxICYmXG4gICAgICBNYXRoLmFicyh0aGlzLnRtcFByb2pWZWMueCkgPD0gMS4wNSAmJlxuICAgICAgTWF0aC5hYnModGhpcy50bXBQcm9qVmVjLnkpIDw9IDEuMDU7XG5cbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZSA9IHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZTogTWF0aC5mbG9vcih0aGlzLnN0YXRzLnNjb3JlKSxcbiAgICAgIGhpZ2hTY29yZTogTWF0aC5tYXgodGhpcy5zdG9yYWdlLmRhdGEuaGlnaFNjb3JlLCBNYXRoLmZsb29yKHRoaXMuc3RhdHMuc2NvcmUpKSxcbiAgICAgIGxpdmVzOiB0aGlzLnN0dW1ibGVDb3VudCA+IDAgPyAxIDogMixcbiAgICAgIGRpc3RhbmNlOiBNYXRoLmZsb29yKHRoaXMuc3RhdHMuZGlzdGFuY2UpLFxuICAgICAgY29pbnM6IHRoaXMuc3RhdHMuY29pbnMsXG4gICAgICBkaWFtb25kczogdGhpcy5zdGF0cy5kaWFtb25kcyxcbiAgICAgIHNwZWVkOiBOdW1iZXIodGhpcy5zcGVlZC50b0ZpeGVkKDEpKSxcbiAgICAgIGJpb21lOiB0aGlzLndvcmxkLmN1cnJlbnRCaW9tZSxcbiAgICAgIGNvbWJvOiB0aGlzLnN0YXRzLmNvbWJvLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIGxhbmU6IHRoaXMubGFuZSxcbiAgICAgICAgeDogTnVtYmVyKHRoaXMucGxheWVyWC50b0ZpeGVkKDIpKSxcbiAgICAgICAgeTogTnVtYmVyKHRoaXMucGxheWVyWS50b0ZpeGVkKDIpKSxcbiAgICAgICAgejogTnVtYmVyKHRoaXMucGxheWVyWi50b0ZpeGVkKDIpKSxcbiAgICAgICAgaXNKdW1waW5nOiB0aGlzLmlzSnVtcGluZyxcbiAgICAgICAgaXNTbGlkaW5nOiB0aGlzLmlzU2xpZGluZyxcbiAgICAgICAgc3R1bWJsZWQ6IHRoaXMuc3R1bWJsZUNvdW50ID4gMCxcbiAgICAgIH0sXG4gICAgICBndWFyZGlhbkRpc3RhbmNlOiBOdW1iZXIodGhpcy5ndWFyZGlhbkRpc3QudG9GaXhlZCgyKSksXG4gICAgICBndWFyZGlhblo6IE51bWJlcihnUG9zLnoudG9GaXhlZCgyKSksXG4gICAgICBndWFyZGlhbk9wYWNpdHk6IE51bWJlcih0aGlzLmd1YXJkaWFuUmlnLmdldE9wYWNpdHkoKS50b0ZpeGVkKDIpKSxcbiAgICAgIGd1YXJkaWFuQmxvY2tpbmdDYW1lcmE6IHRoaXMuZ3VhcmRpYW5CbG9ja2luZ0NhbWVyYSxcbiAgICAgIGd1YXJkaWFuQ2xvc2luZ0luOiB0aGlzLmlzR3VhcmRpYW5DbG9zaW5nSW4sXG4gICAgICBndWFyZGlhblBvczoge1xuICAgICAgICB4OiBOdW1iZXIoZ1Bvcy54LnRvRml4ZWQoMikpLFxuICAgICAgICB5OiBOdW1iZXIoZ1Bvcy55LnRvRml4ZWQoMikpLFxuICAgICAgICB6OiBOdW1iZXIoZ1Bvcy56LnRvRml4ZWQoMikpLFxuICAgICAgfSxcbiAgICAgIGd1YXJkaWFuU2NyZWVuTmRjOiB7XG4gICAgICAgIHg6IE51bWJlcih0aGlzLnRtcFByb2pWZWMueC50b0ZpeGVkKDIpKSxcbiAgICAgICAgeTogTnVtYmVyKHRoaXMudG1wUHJvalZlYy55LnRvRml4ZWQoMikpLFxuICAgICAgICBpblZpZXcsXG4gICAgICB9LFxuICAgICAgY2FtZXJhUG9zOiB7XG4gICAgICAgIHg6IE51bWJlcih0aGlzLmNhbWVyYS5wb3NpdGlvbi54LnRvRml4ZWQoMikpLFxuICAgICAgICB5OiBOdW1iZXIodGhpcy5jYW1lcmEucG9zaXRpb24ueS50b0ZpeGVkKDIpKSxcbiAgICAgICAgejogTnVtYmVyKHRoaXMuY2FtZXJhLnBvc2l0aW9uLnoudG9GaXhlZCgyKSksXG4gICAgICB9LFxuICAgICAgYWN0aXZlUG93ZXJVcHM6IEFycmF5LmZyb20odGhpcy5hY3RpdmVQb3dlclVwcy5rZXlzKCkpLFxuICAgIH07XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLnJhZklkKTtcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5oYW5kbGVSZXNpemUpO1xuICAgIHRoaXMucmVuZGVyZXIuZGlzcG9zZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHsgQ0hBUkFDVEVSUywgQ2hhcmFjdGVyQ29uZmlnLCBDaGFyYWN0ZXJJZCB9IGZyb20gJy4uL3R5cGVzJztcblxuZXhwb3J0IHR5cGUgQ2hhcmFjdGVyQW5pbVN0YXRlID1cbiAgfCAnaWRsZSdcbiAgfCAncnVuJ1xuICB8ICdzcHJpbnQnXG4gIHwgJ2p1bXAnXG4gIHwgJ3NsaWRlJ1xuICB8ICdzdHVtYmxlJ1xuICB8ICdmYWxsJ1xuICB8ICd2aWN0b3J5J1xuICB8ICdwb3dlcnVwJztcblxuZXhwb3J0IGNsYXNzIENoYXJhY3RlclJpZyB7XG4gIHB1YmxpYyByZWFkb25seSByb290ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHByaXZhdGUgcmVhZG9ubHkgaGlwcyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwcml2YXRlIHJlYWRvbmx5IHRvcnNvID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHByaXZhdGUgcmVhZG9ubHkgaGVhZCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gIHByaXZhdGUgcmVhZG9ubHkgbGVmdEFybVBpdm90ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHByaXZhdGUgcmVhZG9ubHkgcmlnaHRBcm1QaXZvdCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwcml2YXRlIHJlYWRvbmx5IGxlZnRGb3JlYXJtUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHJpdmF0ZSByZWFkb25seSByaWdodEZvcmVhcm1QaXZvdCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gIHByaXZhdGUgcmVhZG9ubHkgbGVmdExlZ1Bpdm90ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHByaXZhdGUgcmVhZG9ubHkgcmlnaHRMZWdQaXZvdCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwcml2YXRlIHJlYWRvbmx5IGxlZnRLbmVlUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHJpdmF0ZSByZWFkb25seSByaWdodEtuZWVQaXZvdCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gIHByaXZhdGUgcmVhZG9ubHkgc2hpZWxkQnViYmxlOiBUSFJFRS5NZXNoO1xuICBwcml2YXRlIHJlYWRvbmx5IGF1cmFSaW5nOiBUSFJFRS5NZXNoO1xuXG4gIHByaXZhdGUgamFja2V0TWF0ITogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHByaXZhdGUgc2hpcnRNYXQhOiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcHJpdmF0ZSBwYW50c01hdCE6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBwcml2YXRlIHNraW5NYXQhOiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcHJpdmF0ZSBoYWlyTWF0ITogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHByaXZhdGUgYWNjZW50TWF0ITogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHByaXZhdGUgYm9vdE1hdCE6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuXG4gIHByaXZhdGUgY3Jvd25Hcm91cCE6IFRIUkVFLkdyb3VwO1xuICBwcml2YXRlIHBvbnl0YWlsTWVzaCE6IFRIUkVFLk1lc2g7XG4gIHByaXZhdGUgdmlzb3JNZXNoITogVEhSRUUuTWVzaDtcblxuICBwcml2YXRlIGFuaW1UaW1lID0gMDtcbiAgcHJpdmF0ZSBsZWFuQW5nbGUgPSAwO1xuICBwcml2YXRlIHR1cm5ZYXcgPSAwO1xuICBwcml2YXRlIHBvd2VydXBQdWxzZSA9IDA7XG5cbiAgY29uc3RydWN0b3IoaW5pdGlhbENoYXI6IENoYXJhY3RlcklkID0gJ2FsZXgnKSB7XG4gICAgY29uc3QgY2ZnID0gdGhpcy5nZXRDb25maWcoaW5pdGlhbENoYXIpO1xuXG4gICAgdGhpcy5qYWNrZXRNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IGNmZy5qYWNrZXRDb2xvcixcbiAgICAgIHJvdWdobmVzczogMC42OCxcbiAgICAgIG1ldGFsbmVzczogMC4wOCxcbiAgICB9KTtcbiAgICB0aGlzLnNoaXJ0TWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGU4ZGVjOCxcbiAgICAgIHJvdWdobmVzczogMC44MixcbiAgICAgIG1ldGFsbmVzczogMC4wMixcbiAgICB9KTtcbiAgICB0aGlzLnBhbnRzTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiBjZmcucGFudHNDb2xvcixcbiAgICAgIHJvdWdobmVzczogMC44NCxcbiAgICAgIG1ldGFsbmVzczogMC4wNCxcbiAgICB9KTtcbiAgICB0aGlzLnNraW5NYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IGNmZy5za2luQ29sb3IsXG4gICAgICByb3VnaG5lc3M6IDAuNTgsXG4gICAgICBtZXRhbG5lc3M6IDAuMDIsXG4gICAgfSk7XG4gICAgdGhpcy5oYWlyTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiBjZmcuaGFpckNvbG9yLFxuICAgICAgcm91Z2huZXNzOiAwLjcyLFxuICAgICAgbWV0YWxuZXNzOiAwLjA1LFxuICAgIH0pO1xuICAgIHRoaXMuYWNjZW50TWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiBjZmcuYWNjZW50Q29sb3IsXG4gICAgICByb3VnaG5lc3M6IDAuMyxcbiAgICAgIG1ldGFsbmVzczogMC42NSxcbiAgICAgIGVtaXNzaXZlOiBjZmcuZW1pc3NpdmVBY2NlbnQgPz8gMHgwMDAwMDAsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogY2ZnLmVtaXNzaXZlQWNjZW50ID8gMC42IDogMCxcbiAgICB9KTtcbiAgICB0aGlzLmJvb3RNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IGNmZy5ib290Q29sb3IsXG4gICAgICByb3VnaG5lc3M6IDAuNzgsXG4gICAgICBtZXRhbG5lc3M6IDAuMDgsXG4gICAgfSk7XG5cbiAgICBjb25zdCBsZWF0aGVyRGFya01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHgyYTFkMTUsXG4gICAgICByb3VnaG5lc3M6IDAuNzIsXG4gICAgICBtZXRhbG5lc3M6IDAuMSxcbiAgICB9KTtcbiAgICBjb25zdCBwYWNrTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDVjM2UyNCxcbiAgICAgIHJvdWdobmVzczogMC44MixcbiAgICAgIG1ldGFsbmVzczogMC4wNSxcbiAgICB9KTtcbiAgICBjb25zdCBiZWRyb2xsTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDNiNjMzYyxcbiAgICAgIHJvdWdobmVzczogMC44OCxcbiAgICB9KTtcbiAgICBjb25zdCBzb2xlTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDE4MTQxMixcbiAgICAgIHJvdWdobmVzczogMC45MixcbiAgICB9KTtcblxuICAgIC8vIEhpcHMgYXQgbmF0dXJhbCBsZWcgaGVpZ2h0XG4gICAgdGhpcy5oaXBzLnBvc2l0aW9uLnNldCgwLCAwLjk0LCAwKTtcbiAgICB0aGlzLnJvb3QuYWRkKHRoaXMuaGlwcyk7XG5cbiAgICAvLyBTY3VscHRlZCBQZWx2aXMgJiBVdGlsaXR5IEJlbHRcbiAgICBjb25zdCBwZWx2aXMgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DYXBzdWxlR2VvbWV0cnkoMC4xOSwgMC4xNiwgNiwgMTIpLFxuICAgICAgdGhpcy5wYW50c01hdFxuICAgICk7XG4gICAgcGVsdmlzLnJvdGF0aW9uLnogPSBNYXRoLlBJIC8gMjtcbiAgICBwZWx2aXMuc2NhbGUuc2V0KDEsIDEsIDAuNzgpO1xuICAgIHBlbHZpcy5wb3NpdGlvbi55ID0gMC4wMjtcbiAgICBwZWx2aXMuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy5oaXBzLmFkZChwZWx2aXMpO1xuXG4gICAgY29uc3QgYmVsdCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4yNCwgMC4yNDUsIDAuMDg1LCAxNCksXG4gICAgICBsZWF0aGVyRGFya01hdFxuICAgICk7XG4gICAgYmVsdC5zY2FsZS5zZXQoMS4wOCwgMSwgMC43OCk7XG4gICAgYmVsdC5wb3NpdGlvbi55ID0gMC4wODtcbiAgICB0aGlzLmhpcHMuYWRkKGJlbHQpO1xuXG4gICAgY29uc3QgYnVja2xlID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4xLCAwLjA4LCAwLjA0KSxcbiAgICAgIHRoaXMuYWNjZW50TWF0XG4gICAgKTtcbiAgICBidWNrbGUucG9zaXRpb24uc2V0KDAsIDAuMDgsIC0wLjE5KTtcbiAgICB0aGlzLmhpcHMuYWRkKGJ1Y2tsZSk7XG5cbiAgICAvLyBTaWRlIHV0aWxpdHkgcG91Y2hlc1xuICAgIGZvciAoY29uc3Qgc3ggb2YgWy0wLjI0LCAwLjI0XSkge1xuICAgICAgY29uc3QgcG91Y2ggPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMDgsIDAuMTIsIDAuMTEpLFxuICAgICAgICBwYWNrTWF0XG4gICAgICApO1xuICAgICAgcG91Y2gucG9zaXRpb24uc2V0KHN4LCAwLjA1LCAwLjAyKTtcbiAgICAgIHBvdWNoLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgdGhpcy5oaXBzLmFkZChwb3VjaCk7XG4gICAgfVxuXG4gICAgLy8gQXRobGV0aWMgVGFwZXJlZCBUb3Jzb1xuICAgIHRoaXMudG9yc28ucG9zaXRpb24uc2V0KDAsIDAuMTEsIDApO1xuICAgIHRoaXMuaGlwcy5hZGQodGhpcy50b3Jzbyk7XG5cbiAgICAvLyBJbm5lciB1bmRlcnNoaXJ0IGNvcmVcbiAgICBjb25zdCBpbm5lclRvcnNvID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjIzLCAwLjE5LCAwLjU2LCAxNCksXG4gICAgICB0aGlzLnNoaXJ0TWF0XG4gICAgKTtcbiAgICBpbm5lclRvcnNvLnNjYWxlLnNldCgxLjEyLCAxLCAwLjcyKTtcbiAgICBpbm5lclRvcnNvLnBvc2l0aW9uLnkgPSAwLjM7XG4gICAgaW5uZXJUb3Jzby5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLnRvcnNvLmFkZChpbm5lclRvcnNvKTtcblxuICAgIC8vIFNjdWxwdGVkIEV4cGxvcmVyIEphY2tldCAoYmFjayArIGNvbnRvdXJlZCBzaWRlIGxhcGVscyBzbyB1bmRlcnNoaXJ0IHNob3dzIGNsZWFubHkgYXQgZnJvbnQpXG4gICAgY29uc3QgamFja2V0QmFjayA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4yNTUsIDAuMjE1LCAwLjU4LCAxNCwgMSwgZmFsc2UsIC1NYXRoLlBJICogMC43MiwgTWF0aC5QSSAqIDEuNDQpLFxuICAgICAgdGhpcy5qYWNrZXRNYXRcbiAgICApO1xuICAgIGphY2tldEJhY2suc2NhbGUuc2V0KDEuMTQsIDEsIDAuNzYpO1xuICAgIGphY2tldEJhY2sucG9zaXRpb24ueSA9IDAuMztcbiAgICBqYWNrZXRCYWNrLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIGphY2tldEJhY2sucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy50b3Jzby5hZGQoamFja2V0QmFjayk7XG5cbiAgICAvLyBSb3VuZGVkIHNob3VsZGVycyBjYXBcbiAgICBjb25zdCBzaG91bGRlckJhciA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkNhcHN1bGVHZW9tZXRyeSgwLjExNSwgMC40NCwgNiwgMTIpLFxuICAgICAgdGhpcy5qYWNrZXRNYXRcbiAgICApO1xuICAgIHNob3VsZGVyQmFyLnJvdGF0aW9uLnogPSBNYXRoLlBJIC8gMjtcbiAgICBzaG91bGRlckJhci5wb3NpdGlvbi5zZXQoMCwgMC41NCwgMCk7XG4gICAgc2hvdWxkZXJCYXIuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy50b3Jzby5hZGQoc2hvdWxkZXJCYXIpO1xuXG4gICAgLy8gSmFja2V0IGZyb250IGxhcGVsc1xuICAgIGZvciAoY29uc3Qgc3ggb2YgWy0wLjEzLCAwLjEzXSkge1xuICAgICAgY29uc3QgbGFwZWwgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMTMsIDAuNTIsIDAuMDcpLFxuICAgICAgICB0aGlzLmphY2tldE1hdFxuICAgICAgKTtcbiAgICAgIGxhcGVsLnBvc2l0aW9uLnNldChzeCwgMC4zLCAtMC4xNDUpO1xuICAgICAgbGFwZWwucm90YXRpb24ueSA9IHN4ID4gMCA/IC0wLjIyIDogMC4yMjtcbiAgICAgIGxhcGVsLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgdGhpcy50b3Jzby5hZGQobGFwZWwpO1xuICAgIH1cblxuICAgIC8vIEV4cGxvcmVyIFNjYXJmIC8gQ29sbGFyXG4gICAgY29uc3QgY29sbGFyID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuVG9ydXNHZW9tZXRyeSgwLjE1NSwgMC4wNTUsIDgsIDE2KSxcbiAgICAgIHRoaXMuYWNjZW50TWF0XG4gICAgKTtcbiAgICBjb2xsYXIucm90YXRpb24ueCA9IE1hdGguUEkgLyAyICsgMC4xMjtcbiAgICBjb2xsYXIucG9zaXRpb24uc2V0KDAsIDAuNjEsIC0wLjAxKTtcbiAgICBjb2xsYXIuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy50b3Jzby5hZGQoY29sbGFyKTtcblxuICAgIC8vIE5lY2tcbiAgICBjb25zdCBuZWNrID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjA3NSwgMC4wOSwgMC4xMywgMTApLFxuICAgICAgdGhpcy5za2luTWF0XG4gICAgKTtcbiAgICBuZWNrLnBvc2l0aW9uLnkgPSAwLjY2O1xuICAgIHRoaXMudG9yc28uYWRkKG5lY2spO1xuXG4gICAgLy8gRGV0YWlsZWQgRXhwZWRpdGlvbiBCYWNrcGFja1xuICAgIGNvbnN0IHBhY2tHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIHBhY2tHcm91cC5wb3NpdGlvbi5zZXQoMCwgMC4zMywgMC4yMik7XG4gICAgdGhpcy50b3Jzby5hZGQocGFja0dyb3VwKTtcblxuICAgIGNvbnN0IHBhY2tCb2R5ID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQ2Fwc3VsZUdlb21ldHJ5KDAuMTcsIDAuMjIsIDYsIDEwKSxcbiAgICAgIHBhY2tNYXRcbiAgICApO1xuICAgIHBhY2tCb2R5LnNjYWxlLnNldCgxLjE4LCAxLCAwLjY1KTtcbiAgICBwYWNrQm9keS5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICBwYWNrR3JvdXAuYWRkKHBhY2tCb2R5KTtcblxuICAgIGNvbnN0IHBhY2tGbGFwID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4zNiwgMC4xMSwgMC4yKSxcbiAgICAgIGxlYXRoZXJEYXJrTWF0XG4gICAgKTtcbiAgICBwYWNrRmxhcC5wb3NpdGlvbi5zZXQoMCwgMC4xNiwgMC4wMik7XG4gICAgcGFja0dyb3VwLmFkZChwYWNrRmxhcCk7XG5cbiAgICBmb3IgKGNvbnN0IHN4IG9mIFstMC4xLCAwLjFdKSB7XG4gICAgICBjb25zdCBjbGFzcCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjA0LCAwLjE0LCAwLjAzKSwgdGhpcy5hY2NlbnRNYXQpO1xuICAgICAgY2xhc3AucG9zaXRpb24uc2V0KHN4LCAwLjEsIDAuMTIpO1xuICAgICAgcGFja0dyb3VwLmFkZChjbGFzcCk7XG4gICAgfVxuXG4gICAgLy8gUm9sbGVkIHNsZWVwaW5nIG1hdC9iZWRyb2xsIHN0cmFwcGVkIHRvIGJvdHRvbSBvZiBwYWNrXG4gICAgY29uc3QgYmVkcm9sbCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4wNjUsIDAuMDY1LCAwLjQyLCAxMCksXG4gICAgICBiZWRyb2xsTWF0XG4gICAgKTtcbiAgICBiZWRyb2xsLnJvdGF0aW9uLnogPSBNYXRoLlBJIC8gMjtcbiAgICBiZWRyb2xsLnBvc2l0aW9uLnNldCgwLCAtMC4yLCAwLjA0KTtcbiAgICBiZWRyb2xsLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHBhY2tHcm91cC5hZGQoYmVkcm9sbCk7XG5cbiAgICAvLyBTY3VscHRlZCBIZWFkICYgRmFjZVxuICAgIHRoaXMuaGVhZC5wb3NpdGlvbi5zZXQoMCwgMC43MiwgMCk7XG4gICAgdGhpcy50b3Jzby5hZGQodGhpcy5oZWFkKTtcblxuICAgIGNvbnN0IHNrdWxsID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuMTk1LCAxNiwgMTQpLCB0aGlzLnNraW5NYXQpO1xuICAgIHNrdWxsLnNjYWxlLnNldCgwLjk1LCAxLjA4LCAwLjk4KTtcbiAgICBza3VsbC5wb3NpdGlvbi55ID0gMC4xODtcbiAgICBza3VsbC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLmhlYWQuYWRkKHNrdWxsKTtcblxuICAgIC8vIFN1YnRsZSBzY3VscHRlZCBqYXcvY2hpblxuICAgIGNvbnN0IGphdyA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgwLjEzLCAxMiwgMTApLCB0aGlzLnNraW5NYXQpO1xuICAgIGphdy5zY2FsZS5zZXQoMC45MiwgMC44MiwgMC45NSk7XG4gICAgamF3LnBvc2l0aW9uLnNldCgwLCAwLjA4LCAtMC4wNDUpO1xuICAgIHRoaXMuaGVhZC5hZGQoamF3KTtcblxuICAgIC8vIE5vc2VcbiAgICBjb25zdCBub3NlID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkNvbmVHZW9tZXRyeSgwLjAyOCwgMC4wNjUsIDYpLCB0aGlzLnNraW5NYXQpO1xuICAgIG5vc2Uucm90YXRpb24ueCA9IC1NYXRoLlBJICogMC40MjtcbiAgICBub3NlLnBvc2l0aW9uLnNldCgwLCAwLjE2NSwgLTAuMTk1KTtcbiAgICB0aGlzLmhlYWQuYWRkKG5vc2UpO1xuXG4gICAgLy8gRWFyc1xuICAgIGZvciAoY29uc3Qgc3ggb2YgWy0wLjE4LCAwLjE4XSkge1xuICAgICAgY29uc3QgZWFyID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuMDQyLCA4LCA4KSwgdGhpcy5za2luTWF0KTtcbiAgICAgIGVhci5zY2FsZS5zZXQoMC41NSwgMS4xNSwgMC44KTtcbiAgICAgIGVhci5wb3NpdGlvbi5zZXQoc3gsIDAuMTgsIDApO1xuICAgICAgdGhpcy5oZWFkLmFkZChlYXIpO1xuICAgIH1cblxuICAgIC8vIEV4cHJlc3NpdmUgc3R5bGl6ZWQgZXllcyB3aXRoIGlyaXMgJiBzcGVjdWxhciBjYXRjaGxpZ2h0XG4gICAgY29uc3QgZXllV2hpdGVNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhmYmZiZmIgfSk7XG4gICAgY29uc3QgaXJpc01hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7IGNvbG9yOiAweDNiMjYxOCB9KTtcbiAgICBjb25zdCBwdXBpbE1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7IGNvbG9yOiAweDBmMGMwYSB9KTtcbiAgICBjb25zdCBnbGludE1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7IGNvbG9yOiAweGZmZmZmZiB9KTtcbiAgICBmb3IgKGNvbnN0IHN4IG9mIFstMC4wNjgsIDAuMDY4XSkge1xuICAgICAgY29uc3QgZXllVyA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgwLjAzMiwgMTAsIDgpLCBleWVXaGl0ZU1hdCk7XG4gICAgICBleWVXLnNjYWxlLnNldCgxLjA1LCAwLjg4LCAwLjY1KTtcbiAgICAgIGV5ZVcucG9zaXRpb24uc2V0KHN4LCAwLjIwNSwgLTAuMTc1KTtcbiAgICAgIHRoaXMuaGVhZC5hZGQoZXllVyk7XG5cbiAgICAgIGNvbnN0IGlyaXMgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMC4wMiwgOCwgOCksIGlyaXNNYXQpO1xuICAgICAgaXJpcy5wb3NpdGlvbi5zZXQoc3gsIDAuMjA1LCAtMC4xOTMpO1xuICAgICAgdGhpcy5oZWFkLmFkZChpcmlzKTtcblxuICAgICAgY29uc3QgcHVwaWwgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMC4wMTIsIDgsIDgpLCBwdXBpbE1hdCk7XG4gICAgICBwdXBpbC5wb3NpdGlvbi5zZXQoc3gsIDAuMjA1LCAtMC4yMDQpO1xuICAgICAgdGhpcy5oZWFkLmFkZChwdXBpbCk7XG5cbiAgICAgIGNvbnN0IGdsaW50ID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuMDA1NSwgNiwgNiksIGdsaW50TWF0KTtcbiAgICAgIGdsaW50LnBvc2l0aW9uLnNldChzeCArIDAuMDA5LCAwLjIxNSwgLTAuMjEpO1xuICAgICAgdGhpcy5oZWFkLmFkZChnbGludCk7XG5cbiAgICAgIC8vIEV5ZWJyb3dcbiAgICAgIGNvbnN0IGJyb3cgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4wNjIsIDAuMDE2LCAwLjAyKSwgdGhpcy5oYWlyTWF0KTtcbiAgICAgIGJyb3cucG9zaXRpb24uc2V0KHN4LCAwLjI0OCwgLTAuMTgyKTtcbiAgICAgIGJyb3cucm90YXRpb24ueiA9IHN4ID4gMCA/IC0wLjEgOiAwLjE7XG4gICAgICB0aGlzLmhlYWQuYWRkKGJyb3cpO1xuICAgIH1cblxuICAgIC8vIExheWVyZWQgU3R5bGl6ZWQgSGFpclxuICAgIGNvbnN0IGhhaXJNYWluID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMC4yMSwgMTYsIDEyLCAwLCBNYXRoLlBJICogMiwgMCwgTWF0aC5QSSAqIDAuNjIpLFxuICAgICAgdGhpcy5oYWlyTWF0XG4gICAgKTtcbiAgICBoYWlyTWFpbi5zY2FsZS5zZXQoMC45OCwgMS4wNiwgMS4wNCk7XG4gICAgaGFpck1haW4ucG9zaXRpb24uc2V0KDAsIDAuMjA1LCAwLjAxOCk7XG4gICAgaGFpck1haW4uY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy5oZWFkLmFkZChoYWlyTWFpbik7XG5cbiAgICAvLyBTd2VwdCBmcm9udCBoYWlyIHR1ZnRzXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIHtcbiAgICAgIGNvbnN0IHR1ZnQgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ29uZUdlb21ldHJ5KDAuMDQ4LCAwLjEyLCA2KSwgdGhpcy5oYWlyTWF0KTtcbiAgICAgIGNvbnN0IHR4ID0gLTAuMDkgKyBpICogMC4wNjtcbiAgICAgIHR1ZnQucG9zaXRpb24uc2V0KHR4LCAwLjM0LCAtMC4xMSk7XG4gICAgICB0dWZ0LnJvdGF0aW9uLnNldCgwLjY1LCAwLCAoaSAtIDEuNSkgKiAtMC4yMik7XG4gICAgICB0aGlzLmhlYWQuYWRkKHR1ZnQpO1xuICAgIH1cblxuICAgIC8vIEJhY2sgaGFpciB2b2x1bWVcbiAgICBjb25zdCBoYWlyQmFjayA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgwLjE2LCAxMiwgMTApLCB0aGlzLmhhaXJNYXQpO1xuICAgIGhhaXJCYWNrLnNjYWxlLnNldCgxLjA1LCAxLjE1LCAwLjcyKTtcbiAgICBoYWlyQmFjay5wb3NpdGlvbi5zZXQoMCwgMC4xNiwgMC4xMyk7XG4gICAgdGhpcy5oZWFkLmFkZChoYWlyQmFjayk7XG5cbiAgICAvLyBPcHRpb25hbCBQb255dGFpbCAoZm9yIE1heWEpXG4gICAgdGhpcy5wb255dGFpbE1lc2ggPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5Db25lR2VvbWV0cnkoMC4wNzUsIDAuMzQsIDgpLFxuICAgICAgdGhpcy5oYWlyTWF0XG4gICAgKTtcbiAgICB0aGlzLnBvbnl0YWlsTWVzaC5wb3NpdGlvbi5zZXQoMCwgMC4xNCwgMC4yNSk7XG4gICAgdGhpcy5wb255dGFpbE1lc2gucm90YXRpb24ueCA9IDAuNjU7XG4gICAgdGhpcy5wb255dGFpbE1lc2gudmlzaWJsZSA9IGluaXRpYWxDaGFyID09PSAnbWF5YSc7XG4gICAgdGhpcy5oZWFkLmFkZCh0aGlzLnBvbnl0YWlsTWVzaCk7XG5cbiAgICAvLyBPcHRpb25hbCBHbG93aW5nIFZpc29yIChmb3IgU2hhZG93KVxuICAgIHRoaXMudmlzb3JNZXNoID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4yOCwgMC4wNjUsIDAuMSksXG4gICAgICB0aGlzLmFjY2VudE1hdFxuICAgICk7XG4gICAgdGhpcy52aXNvck1lc2gucG9zaXRpb24uc2V0KDAsIDAuMjA1LCAtMC4xNzUpO1xuICAgIHRoaXMudmlzb3JNZXNoLnZpc2libGUgPSBpbml0aWFsQ2hhciA9PT0gJ3NoYWRvdyc7XG4gICAgdGhpcy5oZWFkLmFkZCh0aGlzLnZpc29yTWVzaCk7XG5cbiAgICAvLyBPcm5hdGUgQ3Jvd24gLyBUZW1wbGUgSGVhZGdlYXIgKGZvciBKdW5nbGUgS2luZyAvIEdvbGRlbiBHdWFyZGlhbilcbiAgICB0aGlzLmNyb3duR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBjb25zdCBjcm93bkJhbmQgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMjA1LCAwLjE5NSwgMC4wOCwgMTIpLFxuICAgICAgdGhpcy5hY2NlbnRNYXRcbiAgICApO1xuICAgIHRoaXMuY3Jvd25Hcm91cC5hZGQoY3Jvd25CYW5kKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDU7IGkrKykge1xuICAgICAgY29uc3QgYW5nbGUgPSAoaSAvIDUpICogTWF0aC5QSSAqIDIgLSBNYXRoLlBJIC8gMjtcbiAgICAgIGNvbnN0IHNwaWtlID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkNvbmVHZW9tZXRyeSgwLjAzNiwgMC4xMiwgNSksIHRoaXMuYWNjZW50TWF0KTtcbiAgICAgIHNwaWtlLnBvc2l0aW9uLnNldChNYXRoLmNvcyhhbmdsZSkgKiAwLjE4LCAwLjA5LCBNYXRoLnNpbihhbmdsZSkgKiAwLjE4KTtcbiAgICAgIHRoaXMuY3Jvd25Hcm91cC5hZGQoc3Bpa2UpO1xuICAgIH1cbiAgICB0aGlzLmNyb3duR3JvdXAucG9zaXRpb24uc2V0KDAsIDAuMzcsIDApO1xuICAgIHRoaXMuY3Jvd25Hcm91cC52aXNpYmxlID0gaW5pdGlhbENoYXIgPT09ICdqdW5nbGVfa2luZycgfHwgaW5pdGlhbENoYXIgPT09ICdnb2xkZW5fZ3VhcmRpYW4nO1xuICAgIHRoaXMuaGVhZC5hZGQodGhpcy5jcm93bkdyb3VwKTtcblxuICAgIC8vIEFydGljdWxhdGVkIDItU2VnbWVudCBBcm1zIChTaG91bGRlciAtPiBVcHBlciBBcm0gLT4gRWxib3cgLT4gRm9yZWFybSArIEdsb3ZlKVxuICAgIHRoaXMubGVmdEFybVBpdm90LnBvc2l0aW9uLnNldCgtMC4zMiwgMC41NCwgMCk7XG4gICAgdGhpcy5yaWdodEFybVBpdm90LnBvc2l0aW9uLnNldCgwLjMyLCAwLjU0LCAwKTtcbiAgICB0aGlzLnRvcnNvLmFkZCh0aGlzLmxlZnRBcm1QaXZvdCwgdGhpcy5yaWdodEFybVBpdm90KTtcblxuICAgIGNvbnN0IGFybVBhaXJzOiBBcnJheTxbVEhSRUUuR3JvdXAsIFRIUkVFLkdyb3VwXT4gPSBbXG4gICAgICBbdGhpcy5sZWZ0QXJtUGl2b3QsIHRoaXMubGVmdEZvcmVhcm1QaXZvdF0sXG4gICAgICBbdGhpcy5yaWdodEFybVBpdm90LCB0aGlzLnJpZ2h0Rm9yZWFybVBpdm90XSxcbiAgICBdO1xuICAgIGZvciAoY29uc3QgW3Nob3VsZGVyLCBlbGJvd10gb2YgYXJtUGFpcnMpIHtcbiAgICAgIGNvbnN0IHVwcGVyQXJtID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICAgIG5ldyBUSFJFRS5DYXBzdWxlR2VvbWV0cnkoMC4wNjgsIDAuMiwgNiwgMTApLFxuICAgICAgICB0aGlzLmphY2tldE1hdFxuICAgICAgKTtcbiAgICAgIHVwcGVyQXJtLnBvc2l0aW9uLnkgPSAtMC4xNDtcbiAgICAgIHVwcGVyQXJtLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgc2hvdWxkZXIuYWRkKHVwcGVyQXJtKTtcblxuICAgICAgLy8gUm9sbGVkIHNsZWV2ZSBjdWZmXG4gICAgICBjb25zdCBjdWZmID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMDcyLCAwLjA2OCwgMC4wNSwgMTApLFxuICAgICAgICB0aGlzLmphY2tldE1hdFxuICAgICAgKTtcbiAgICAgIGN1ZmYucG9zaXRpb24ueSA9IC0wLjI2O1xuICAgICAgc2hvdWxkZXIuYWRkKGN1ZmYpO1xuXG4gICAgICBlbGJvdy5wb3NpdGlvbi5zZXQoMCwgLTAuMjgsIDApO1xuICAgICAgc2hvdWxkZXIuYWRkKGVsYm93KTtcblxuICAgICAgY29uc3QgZm9yZWFybSA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICBuZXcgVEhSRUUuQ2Fwc3VsZUdlb21ldHJ5KDAuMDU0LCAwLjE4LCA2LCAxMCksXG4gICAgICAgIHRoaXMuc2tpbk1hdFxuICAgICAgKTtcbiAgICAgIGZvcmVhcm0ucG9zaXRpb24ueSA9IC0wLjEzO1xuICAgICAgZm9yZWFybS5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGVsYm93LmFkZChmb3JlYXJtKTtcblxuICAgICAgLy8gV3Jpc3RiYW5kXG4gICAgICBjb25zdCB3cmlzdCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjA1NiwgMC4wNTYsIDAuMDQ1LCAxMCksXG4gICAgICAgIGxlYXRoZXJEYXJrTWF0XG4gICAgICApO1xuICAgICAgd3Jpc3QucG9zaXRpb24ueSA9IC0wLjIzO1xuICAgICAgZWxib3cuYWRkKHdyaXN0KTtcblxuICAgICAgLy8gRmluZ2VybGVzcyBnbG92ZSArIGZpc3RcbiAgICAgIGNvbnN0IGhhbmQgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuMDU4LCAxMCwgOCksXG4gICAgICAgIGxlYXRoZXJEYXJrTWF0XG4gICAgICApO1xuICAgICAgaGFuZC5zY2FsZS5zZXQoMC45MiwgMS4wNSwgMS4xKTtcbiAgICAgIGhhbmQucG9zaXRpb24ueSA9IC0wLjI4NTtcbiAgICAgIGhhbmQuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBlbGJvdy5hZGQoaGFuZCk7XG4gICAgfVxuXG4gICAgLy8gQXJ0aWN1bGF0ZWQgMi1TZWdtZW50IExlZ3MgKEhpcCAtPiBUaGlnaCAtPiBLbmVlIC0+IFNoaW4gKyBIaWtpbmcgQm9vdClcbiAgICB0aGlzLmxlZnRMZWdQaXZvdC5wb3NpdGlvbi5zZXQoLTAuMTM1LCAtMC4wNSwgMCk7XG4gICAgdGhpcy5yaWdodExlZ1Bpdm90LnBvc2l0aW9uLnNldCgwLjEzNSwgLTAuMDUsIDApO1xuICAgIHRoaXMuaGlwcy5hZGQodGhpcy5sZWZ0TGVnUGl2b3QsIHRoaXMucmlnaHRMZWdQaXZvdCk7XG5cbiAgICBjb25zdCBsZWdQYWlyczogQXJyYXk8W1RIUkVFLkdyb3VwLCBUSFJFRS5Hcm91cF0+ID0gW1xuICAgICAgW3RoaXMubGVmdExlZ1Bpdm90LCB0aGlzLmxlZnRLbmVlUGl2b3RdLFxuICAgICAgW3RoaXMucmlnaHRMZWdQaXZvdCwgdGhpcy5yaWdodEtuZWVQaXZvdF0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IFtoaXAsIGtuZWVdIG9mIGxlZ1BhaXJzKSB7XG4gICAgICBjb25zdCB0aGlnaCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICBuZXcgVEhSRUUuQ2Fwc3VsZUdlb21ldHJ5KDAuMDkyLCAwLjI3LCA2LCAxMCksXG4gICAgICAgIHRoaXMucGFudHNNYXRcbiAgICAgICk7XG4gICAgICB0aGlnaC5wb3NpdGlvbi55ID0gLTAuMjtcbiAgICAgIHRoaWdoLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgaGlwLmFkZCh0aGlnaCk7XG5cbiAgICAgIGtuZWUucG9zaXRpb24uc2V0KDAsIC0wLjQyLCAwKTtcbiAgICAgIGhpcC5hZGQoa25lZSk7XG5cbiAgICAgIGNvbnN0IHNoaW4gPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLkNhcHN1bGVHZW9tZXRyeSgwLjA3MiwgMC4yNCwgNiwgMTApLFxuICAgICAgICB0aGlzLnBhbnRzTWF0XG4gICAgICApO1xuICAgICAgc2hpbi5wb3NpdGlvbi55ID0gLTAuMTc7XG4gICAgICBzaGluLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAga25lZS5hZGQoc2hpbik7XG5cbiAgICAgIC8vIExhY2VkIEhpa2luZyBCb290XG4gICAgICBjb25zdCBib290VXBwZXIgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4wNzgsIDAuMDgyLCAwLjE2LCAxMCksXG4gICAgICAgIHRoaXMuYm9vdE1hdFxuICAgICAgKTtcbiAgICAgIGJvb3RVcHBlci5wb3NpdGlvbi5zZXQoMCwgLTAuMzQsIDApO1xuICAgICAgYm9vdFVwcGVyLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAga25lZS5hZGQoYm9vdFVwcGVyKTtcblxuICAgICAgY29uc3QgYm9vdEZvb3QgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLkNhcHN1bGVHZW9tZXRyeSgwLjA3NSwgMC4xMywgNiwgMTApLFxuICAgICAgICB0aGlzLmJvb3RNYXRcbiAgICAgICk7XG4gICAgICBib290Rm9vdC5yb3RhdGlvbi54ID0gTWF0aC5QSSAvIDI7XG4gICAgICBib290Rm9vdC5wb3NpdGlvbi5zZXQoMCwgLTAuNDEsIC0wLjA1NSk7XG4gICAgICBib290Rm9vdC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGtuZWUuYWRkKGJvb3RGb290KTtcblxuICAgICAgY29uc3QgYm9vdFNvbGUgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMTUsIDAuMDM2LCAwLjI2KSxcbiAgICAgICAgc29sZU1hdFxuICAgICAgKTtcbiAgICAgIGJvb3RTb2xlLnBvc2l0aW9uLnNldCgwLCAtMC40NiwgLTAuMDUpO1xuICAgICAga25lZS5hZGQoYm9vdFNvbGUpO1xuICAgIH1cblxuICAgIC8vIFByb3RlY3RpdmUgU2hpZWxkIEJ1YmJsZVxuICAgIHRoaXMuc2hpZWxkQnViYmxlID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMS4xOCwgMjIsIDE4KSxcbiAgICAgIG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgIGNvbG9yOiAweDM4ZDlmZixcbiAgICAgICAgZW1pc3NpdmU6IDB4MWFhOGZmLFxuICAgICAgICBlbWlzc2l2ZUludGVuc2l0eTogMC44NSxcbiAgICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICAgIG9wYWNpdHk6IDAuMjYsXG4gICAgICAgIHJvdWdobmVzczogMC4xMixcbiAgICAgICAgbWV0YWxuZXNzOiAwLjEsXG4gICAgICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICAgICAgfSlcbiAgICApO1xuICAgIHRoaXMuc2hpZWxkQnViYmxlLnBvc2l0aW9uLnkgPSAxLjAyO1xuICAgIHRoaXMuc2hpZWxkQnViYmxlLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnJvb3QuYWRkKHRoaXMuc2hpZWxkQnViYmxlKTtcblxuICAgIC8vIEdsb3dpbmcgUG93ZXItVXAgQXVyYSBSaW5nIGF0IGZlZXRcbiAgICB0aGlzLmF1cmFSaW5nID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KDAuNTgsIDAuOTIsIDI4KSxcbiAgICAgIG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICAgIGNvbG9yOiAweGZmZDk1YSxcbiAgICAgICAgc2lkZTogVEhSRUUuRG91YmxlU2lkZSxcbiAgICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICAgIG9wYWNpdHk6IDAuNzgsXG4gICAgICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICAgICAgICBibGVuZGluZzogVEhSRUUuQWRkaXRpdmVCbGVuZGluZyxcbiAgICAgIH0pXG4gICAgKTtcbiAgICB0aGlzLmF1cmFSaW5nLnJvdGF0aW9uLnggPSAtTWF0aC5QSSAvIDI7XG4gICAgdGhpcy5hdXJhUmluZy5wb3NpdGlvbi55ID0gMC4wNztcbiAgICB0aGlzLmF1cmFSaW5nLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnJvb3QuYWRkKHRoaXMuYXVyYVJpbmcpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRDb25maWcoaWQ6IENoYXJhY3RlcklkKTogQ2hhcmFjdGVyQ29uZmlnIHtcbiAgICByZXR1cm4gQ0hBUkFDVEVSUy5maW5kKChjKSA9PiBjLmlkID09PSBpZCkgPz8gQ0hBUkFDVEVSU1swXTtcbiAgfVxuXG4gIHB1YmxpYyBhcHBseUNoYXJhY3RlcihpZDogQ2hhcmFjdGVySWQpOiB2b2lkIHtcbiAgICBjb25zdCBjZmcgPSB0aGlzLmdldENvbmZpZyhpZCk7XG4gICAgdGhpcy5qYWNrZXRNYXQuY29sb3Iuc2V0SGV4KGNmZy5qYWNrZXRDb2xvcik7XG4gICAgdGhpcy5wYW50c01hdC5jb2xvci5zZXRIZXgoY2ZnLnBhbnRzQ29sb3IpO1xuICAgIHRoaXMuc2tpbk1hdC5jb2xvci5zZXRIZXgoY2ZnLnNraW5Db2xvcik7XG4gICAgdGhpcy5oYWlyTWF0LmNvbG9yLnNldEhleChjZmcuaGFpckNvbG9yKTtcbiAgICB0aGlzLmFjY2VudE1hdC5jb2xvci5zZXRIZXgoY2ZnLmFjY2VudENvbG9yKTtcbiAgICB0aGlzLmFjY2VudE1hdC5lbWlzc2l2ZS5zZXRIZXgoY2ZnLmVtaXNzaXZlQWNjZW50ID8/IDB4MDAwMDAwKTtcbiAgICB0aGlzLmFjY2VudE1hdC5lbWlzc2l2ZUludGVuc2l0eSA9IGNmZy5lbWlzc2l2ZUFjY2VudCA/IDAuNiA6IDA7XG4gICAgdGhpcy5ib290TWF0LmNvbG9yLnNldEhleChjZmcuYm9vdENvbG9yKTtcbiAgICB0aGlzLmNyb3duR3JvdXAudmlzaWJsZSA9IGlkID09PSAnanVuZ2xlX2tpbmcnIHx8IGlkID09PSAnZ29sZGVuX2d1YXJkaWFuJztcbiAgICB0aGlzLnBvbnl0YWlsTWVzaC52aXNpYmxlID0gaWQgPT09ICdtYXlhJztcbiAgICB0aGlzLnZpc29yTWVzaC52aXNpYmxlID0gaWQgPT09ICdzaGFkb3cnO1xuICB9XG5cbiAgcHVibGljIHRyaWdnZXJQb3dlclVwUHVsc2UoY29sb3JIZXggPSAweGZmZDk1YSk6IHZvaWQge1xuICAgIHRoaXMucG93ZXJ1cFB1bHNlID0gMC42NTtcbiAgICAodGhpcy5hdXJhUmluZy5tYXRlcmlhbCBhcyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCkuY29sb3Iuc2V0SGV4KGNvbG9ySGV4KTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRFZmZlY3RzKGhhc1NoaWVsZDogYm9vbGVhbiwgaGFzQW55UG93ZXJVcDogYm9vbGVhbiwgcG93ZXJDb2xvciA9IDB4ZmZkOTVhKTogdm9pZCB7XG4gICAgdGhpcy5zaGllbGRCdWJibGUudmlzaWJsZSA9IGhhc1NoaWVsZDtcbiAgICB0aGlzLmF1cmFSaW5nLnZpc2libGUgPSBoYXNBbnlQb3dlclVwIHx8IHRoaXMucG93ZXJ1cFB1bHNlID4gMDtcbiAgICBpZiAoaGFzQW55UG93ZXJVcCkge1xuICAgICAgKHRoaXMuYXVyYVJpbmcubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwpLmNvbG9yLnNldEhleChwb3dlckNvbG9yKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKFxuICAgIGR0OiBudW1iZXIsXG4gICAgc3RhdGU6IENoYXJhY3RlckFuaW1TdGF0ZSxcbiAgICBzcGVlZFJhdGlvID0gMSxcbiAgICBsYXRlcmFsVmVsb2NpdHkgPSAwXG4gICk6IHZvaWQge1xuICAgIHRoaXMuYW5pbVRpbWUgKz0gZHQgKiAoc3RhdGUgPT09ICdzcHJpbnQnID8gMTQuNSA6IHN0YXRlID09PSAncnVuJyA/IDExLjAgKiBzcGVlZFJhdGlvIDogMy42KTtcbiAgICBpZiAodGhpcy5wb3dlcnVwUHVsc2UgPiAwKSB7XG4gICAgICB0aGlzLnBvd2VydXBQdWxzZSA9IE1hdGgubWF4KDAsIHRoaXMucG93ZXJ1cFB1bHNlIC0gZHQpO1xuICAgIH1cblxuICAgIC8vIFNtb290aCBsYXRlcmFsIGJhbmtpbmcgJiBzbGlnaHQgdG9yc28geWF3IGR1cmluZyBsYW5lIHN3aXRjaGVzXG4gICAgY29uc3QgdGFyZ2V0TGVhbiA9IE1hdGgubWF4KC0wLjM2LCBNYXRoLm1pbigwLjM2LCAtbGF0ZXJhbFZlbG9jaXR5ICogMC4wNDgpKTtcbiAgICB0aGlzLmxlYW5BbmdsZSArPSAodGFyZ2V0TGVhbiAtIHRoaXMubGVhbkFuZ2xlKSAqIE1hdGgubWluKDEsIGR0ICogMTUpO1xuICAgIHRoaXMucm9vdC5yb3RhdGlvbi56ID0gdGhpcy5sZWFuQW5nbGU7XG5cbiAgICBjb25zdCB0YXJnZXRZYXcgPSBNYXRoLm1heCgtMC4yMiwgTWF0aC5taW4oMC4yMiwgLWxhdGVyYWxWZWxvY2l0eSAqIDAuMDMyKSk7XG4gICAgdGhpcy50dXJuWWF3ICs9ICh0YXJnZXRZYXcgLSB0aGlzLnR1cm5ZYXcpICogTWF0aC5taW4oMSwgZHQgKiAxNCk7XG5cbiAgICBsZXQgaGlwc1kgPSAwLjk0O1xuICAgIGxldCB0b3Jzb1JvdFggPSAwO1xuICAgIGxldCB0b3Jzb1JvdFkgPSB0aGlzLnR1cm5ZYXc7XG4gICAgbGV0IGhlYWRSb3RYID0gMDtcbiAgICBsZXQgcm9vdFJvdFggPSAwO1xuXG4gICAgbGV0IGxMZWdYID0gMDtcbiAgICBsZXQgckxlZ1ggPSAwO1xuICAgIGxldCBsS25lZVggPSAwO1xuICAgIGxldCByS25lZVggPSAwO1xuXG4gICAgbGV0IGxBcm1YID0gMDtcbiAgICBsZXQgckFybVggPSAwO1xuICAgIGxldCBsRWxib3dYID0gLTAuMjtcbiAgICBsZXQgckVsYm93WCA9IC0wLjI7XG5cbiAgICBpZiAoc3RhdGUgPT09ICdpZGxlJyB8fCBzdGF0ZSA9PT0gJ3ZpY3RvcnknKSB7XG4gICAgICBjb25zdCBicmVhdGggPSBNYXRoLnNpbih0aGlzLmFuaW1UaW1lICogMC44NSk7XG4gICAgICBoaXBzWSA9IDAuOTQgKyBicmVhdGggKiAwLjAyO1xuICAgICAgdG9yc29Sb3RYID0gYnJlYXRoICogMC4wMjU7XG4gICAgICB0b3Jzb1JvdFkgPSBNYXRoLnNpbih0aGlzLmFuaW1UaW1lICogMC40NSkgKiAwLjA2O1xuICAgICAgbEFybVggPSAwLjA2ICsgTWF0aC5zaW4odGhpcy5hbmltVGltZSAqIDAuNykgKiAwLjA2O1xuICAgICAgckFybVggPSAwLjA2IC0gTWF0aC5zaW4odGhpcy5hbmltVGltZSAqIDAuNykgKiAwLjA2O1xuICAgICAgbEVsYm93WCA9IC0wLjI1O1xuICAgICAgckVsYm93WCA9IC0wLjI1O1xuICAgICAgaWYgKHN0YXRlID09PSAndmljdG9yeScpIHtcbiAgICAgICAgbEFybVggPSAtMi40NSArIE1hdGguc2luKHRoaXMuYW5pbVRpbWUgKiAyLjIpICogMC4xNjtcbiAgICAgICAgckFybVggPSAtMi40NSAtIE1hdGguc2luKHRoaXMuYW5pbVRpbWUgKiAyLjIpICogMC4xNjtcbiAgICAgICAgbEVsYm93WCA9IC0wLjQ1O1xuICAgICAgICByRWxib3dYID0gLTAuNDU7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChzdGF0ZSA9PT0gJ3J1bicgfHwgc3RhdGUgPT09ICdzcHJpbnQnIHx8IHN0YXRlID09PSAncG93ZXJ1cCcpIHtcbiAgICAgIGNvbnN0IHMgPSBNYXRoLnNpbih0aGlzLmFuaW1UaW1lKTtcbiAgICAgIGNvbnN0IGMgPSBNYXRoLmNvcyh0aGlzLmFuaW1UaW1lKTtcbiAgICAgIGNvbnN0IGFtcCA9IHN0YXRlID09PSAnc3ByaW50JyA/IDEuMDUgOiAwLjg4O1xuXG4gICAgICBoaXBzWSA9IDAuOTEgKyBNYXRoLmFicyhjKSAqIDAuMTI7XG4gICAgICB0b3Jzb1JvdFggPSBzdGF0ZSA9PT0gJ3NwcmludCcgPyAwLjI4IDogMC4xODtcbiAgICAgIHRvcnNvUm90WSA9IHRoaXMudHVybllhdyArIHMgKiAwLjE2O1xuICAgICAgaGVhZFJvdFggPSAtdG9yc29Sb3RYICogMC42NTtcblxuICAgICAgLy8gTmF0dXJhbCBydW5uaW5nIGxlZ3Mgd2l0aCBrbmVlIGJlbmQgb24gc3dpbmcgcmVjb3ZlcnlcbiAgICAgIGxMZWdYID0gcyAqIGFtcDtcbiAgICAgIHJMZWdYID0gLXMgKiBhbXA7XG4gICAgICBsS25lZVggPSBNYXRoLm1heCgwLjEyLCAocyA8IDAgPyAtcyA6IHMgKiAwLjM1KSAqIDEuMjUpO1xuICAgICAgcktuZWVYID0gTWF0aC5tYXgoMC4xMiwgKHMgPiAwID8gcyA6IC1zICogMC4zNSkgKiAxLjI1KTtcblxuICAgICAgLy8gUHVtcGluZyBhdGhsZXRpYyBhcm1zIHdpdGggYmVudCBlbGJvd3NcbiAgICAgIGxBcm1YID0gLXMgKiBhbXAgKiAwLjkyO1xuICAgICAgckFybVggPSBzICogYW1wICogMC45MjtcbiAgICAgIGxFbGJvd1ggPSAtMS4wNSAtIE1hdGgubWF4KDAsIC1zKSAqIDAuNDU7XG4gICAgICByRWxib3dYID0gLTEuMDUgLSBNYXRoLm1heCgwLCBzKSAqIDAuNDU7XG5cbiAgICAgIGlmICh0aGlzLnBvd2VydXBQdWxzZSA+IDApIHtcbiAgICAgICAgaGlwc1kgKz0gMC4wNyAqIE1hdGguc2luKHRoaXMucG93ZXJ1cFB1bHNlICogMTIpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoc3RhdGUgPT09ICdqdW1wJykge1xuICAgICAgaGlwc1kgPSAxLjAyO1xuICAgICAgdG9yc29Sb3RYID0gMC4xNjtcbiAgICAgIGhlYWRSb3RYID0gLTAuMTtcbiAgICAgIGxMZWdYID0gLTAuODI7XG4gICAgICBsS25lZVggPSAxLjE1O1xuICAgICAgckxlZ1ggPSAwLjQyO1xuICAgICAgcktuZWVYID0gMC42NTtcbiAgICAgIGxBcm1YID0gLTEuNDU7XG4gICAgICByQXJtWCA9IC0xLjE7XG4gICAgICBsRWxib3dYID0gLTAuNjU7XG4gICAgICByRWxib3dYID0gLTAuODU7XG4gICAgfSBlbHNlIGlmIChzdGF0ZSA9PT0gJ3NsaWRlJykge1xuICAgICAgaGlwc1kgPSAwLjM1O1xuICAgICAgcm9vdFJvdFggPSAtMS4xMjtcbiAgICAgIHRvcnNvUm90WCA9IDAuMjU7XG4gICAgICBoZWFkUm90WCA9IDAuNzI7XG4gICAgICBsTGVnWCA9IC0wLjI1O1xuICAgICAgbEtuZWVYID0gMC4xNTtcbiAgICAgIHJMZWdYID0gMC40NTtcbiAgICAgIHJLbmVlWCA9IDEuMzU7XG4gICAgICBsQXJtWCA9IC0wLjY1O1xuICAgICAgckFybVggPSAwLjU1O1xuICAgICAgbEVsYm93WCA9IC0wLjc7XG4gICAgICByRWxib3dYID0gLTAuNztcbiAgICB9IGVsc2UgaWYgKHN0YXRlID09PSAnc3R1bWJsZScpIHtcbiAgICAgIGhpcHNZID0gMC44NDtcbiAgICAgIHRvcnNvUm90WCA9IDAuNDQgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lICogNSkgKiAwLjEyO1xuICAgICAgbEFybVggPSAtMS4xNTtcbiAgICAgIHJBcm1YID0gLTAuOTU7XG4gICAgICBsRWxib3dYID0gLTAuNTtcbiAgICAgIHJFbGJvd1ggPSAtMC41O1xuICAgICAgbExlZ1ggPSBNYXRoLnNpbih0aGlzLmFuaW1UaW1lICogNCkgKiAwLjQ7XG4gICAgICByTGVnWCA9IC1NYXRoLnNpbih0aGlzLmFuaW1UaW1lICogNCkgKiAwLjQ7XG4gICAgICBsS25lZVggPSAwLjQ1O1xuICAgICAgcktuZWVYID0gMC40NTtcbiAgICB9IGVsc2UgaWYgKHN0YXRlID09PSAnZmFsbCcpIHtcbiAgICAgIGhpcHNZID0gMC4zNDtcbiAgICAgIHJvb3RSb3RYID0gMS4zMjtcbiAgICAgIGxBcm1YID0gLTEuNDU7XG4gICAgICByQXJtWCA9IC0xLjI7XG4gICAgICBsS25lZVggPSAwLjQ7XG4gICAgICByS25lZVggPSAwLjU7XG4gICAgfVxuXG4gICAgY29uc3QgbGVycFJhdGUgPSBNYXRoLm1pbigxLCBkdCAqIDE4KTtcbiAgICB0aGlzLmhpcHMucG9zaXRpb24ueSArPSAoaGlwc1kgLSB0aGlzLmhpcHMucG9zaXRpb24ueSkgKiBsZXJwUmF0ZTtcbiAgICB0aGlzLnRvcnNvLnJvdGF0aW9uLnggKz0gKHRvcnNvUm90WCAtIHRoaXMudG9yc28ucm90YXRpb24ueCkgKiBsZXJwUmF0ZTtcbiAgICB0aGlzLnRvcnNvLnJvdGF0aW9uLnkgKz0gKHRvcnNvUm90WSAtIHRoaXMudG9yc28ucm90YXRpb24ueSkgKiBsZXJwUmF0ZTtcbiAgICB0aGlzLmhlYWQucm90YXRpb24ueCArPSAoaGVhZFJvdFggLSB0aGlzLmhlYWQucm90YXRpb24ueCkgKiBsZXJwUmF0ZTtcbiAgICB0aGlzLnJvb3Qucm90YXRpb24ueCArPSAocm9vdFJvdFggLSB0aGlzLnJvb3Qucm90YXRpb24ueCkgKiBsZXJwUmF0ZTtcblxuICAgIHRoaXMubGVmdExlZ1Bpdm90LnJvdGF0aW9uLnggKz0gKGxMZWdYIC0gdGhpcy5sZWZ0TGVnUGl2b3Qucm90YXRpb24ueCkgKiBsZXJwUmF0ZTtcbiAgICB0aGlzLnJpZ2h0TGVnUGl2b3Qucm90YXRpb24ueCArPSAockxlZ1ggLSB0aGlzLnJpZ2h0TGVnUGl2b3Qucm90YXRpb24ueCkgKiBsZXJwUmF0ZTtcbiAgICB0aGlzLmxlZnRLbmVlUGl2b3Qucm90YXRpb24ueCArPSAobEtuZWVYIC0gdGhpcy5sZWZ0S25lZVBpdm90LnJvdGF0aW9uLngpICogbGVycFJhdGU7XG4gICAgdGhpcy5yaWdodEtuZWVQaXZvdC5yb3RhdGlvbi54ICs9IChyS25lZVggLSB0aGlzLnJpZ2h0S25lZVBpdm90LnJvdGF0aW9uLngpICogbGVycFJhdGU7XG5cbiAgICB0aGlzLmxlZnRBcm1QaXZvdC5yb3RhdGlvbi54ICs9IChsQXJtWCAtIHRoaXMubGVmdEFybVBpdm90LnJvdGF0aW9uLngpICogbGVycFJhdGU7XG4gICAgdGhpcy5yaWdodEFybVBpdm90LnJvdGF0aW9uLnggKz0gKHJBcm1YIC0gdGhpcy5yaWdodEFybVBpdm90LnJvdGF0aW9uLngpICogbGVycFJhdGU7XG4gICAgdGhpcy5sZWZ0Rm9yZWFybVBpdm90LnJvdGF0aW9uLnggKz0gKGxFbGJvd1ggLSB0aGlzLmxlZnRGb3JlYXJtUGl2b3Qucm90YXRpb24ueCkgKiBsZXJwUmF0ZTtcbiAgICB0aGlzLnJpZ2h0Rm9yZWFybVBpdm90LnJvdGF0aW9uLnggKz0gKHJFbGJvd1ggLSB0aGlzLnJpZ2h0Rm9yZWFybVBpdm90LnJvdGF0aW9uLngpICogbGVycFJhdGU7XG5cbiAgICBpZiAodGhpcy5wb255dGFpbE1lc2gudmlzaWJsZSkge1xuICAgICAgdGhpcy5wb255dGFpbE1lc2gucm90YXRpb24ueCA9IDAuNjUgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lICogMikgKiAwLjE0O1xuICAgIH1cbiAgICBpZiAodGhpcy5zaGllbGRCdWJibGUudmlzaWJsZSkge1xuICAgICAgY29uc3QgcHVsc2UgPSAxICsgTWF0aC5zaW4odGhpcy5hbmltVGltZSAqIDEuNCkgKiAwLjA0O1xuICAgICAgdGhpcy5zaGllbGRCdWJibGUuc2NhbGUuc2V0U2NhbGFyKHB1bHNlKTtcbiAgICB9XG4gICAgaWYgKHRoaXMuYXVyYVJpbmcudmlzaWJsZSkge1xuICAgICAgdGhpcy5hdXJhUmluZy5yb3RhdGlvbi56ICs9IGR0ICogMy40O1xuICAgICAgY29uc3Qgc2NhbGUgPSAxICsgTWF0aC5zaW4odGhpcy5hbmltVGltZSAqIDIuMikgKiAwLjEgKyB0aGlzLnBvd2VydXBQdWxzZSAqIDAuNDI7XG4gICAgICB0aGlzLmF1cmFSaW5nLnNjYWxlLnNldFNjYWxhcihzY2FsZSk7XG4gICAgfVxuICB9XG59XG4iLCAiZXhwb3J0IHR5cGUgU2NyZWVuU3RhdGUgPSAndGl0bGUnIHwgJ2NpbmVtYXRpYycgfCAncGxheWluZycgfCAncGF1c2VkJyB8ICdnYW1lb3Zlcic7XG5cbmV4cG9ydCB0eXBlIEJpb21lSWQgPVxuICB8ICd0cm9waWNhbF9qdW5nbGUnXG4gIHwgJ2FuY2llbnRfdGVtcGxlJ1xuICB8ICd3YXRlcmZhbGxfdmFsbGV5J1xuICB8ICdkYXJrX2NhdmUnXG4gIHwgJ2ZvcmdvdHRlbl9ydWlucydcbiAgfCAnbmlnaHRfanVuZ2xlJztcblxuZXhwb3J0IHR5cGUgQ2hhcmFjdGVySWQgPVxuICB8ICdhbGV4J1xuICB8ICdtYXlhJ1xuICB8ICdhcmp1bidcbiAgfCAnc2hhZG93J1xuICB8ICdnb2xkZW5fZ3VhcmRpYW4nXG4gIHwgJ2p1bmdsZV9raW5nJztcblxuZXhwb3J0IHR5cGUgVXBncmFkZUlkID1cbiAgfCAnbWFnbmV0X2R1cmF0aW9uJ1xuICB8ICdzaGllbGRfc3RyZW5ndGgnXG4gIHwgJ211bHRpcGxpZXJfZHVyYXRpb24nXG4gIHwgJ3N0YXJ0X2Jvb3N0J1xuICB8ICdkb3VibGVfY29pbl9kdXJhdGlvbic7XG5cbmV4cG9ydCB0eXBlIFBvd2VyVXBUeXBlID1cbiAgfCAnbWFnbmV0J1xuICB8ICdzaGllbGQnXG4gIHwgJ3NwZWVkJ1xuICB8ICdkb3VibGVfY29pbnMnXG4gIHwgJ211bHRpcGxpZXInXG4gIHwgJ3N1cGVyX2p1bXAnO1xuXG5leHBvcnQgdHlwZSBPYnN0YWNsZVR5cGUgPVxuICB8ICdmYWxsZW5fdHJlZSdcbiAgfCAncm9jaydcbiAgfCAnYnJva2VuX2JyaWRnZSdcbiAgfCAncGl0J1xuICB8ICd3b29kZW5fYmFycmllcidcbiAgfCAncm9sbGluZ19ib3VsZGVyJ1xuICB8ICdzd2luZ2luZ19sb2cnXG4gIHwgJ2xvd19icmFuY2gnXG4gIHwgJ3N0b25lX3RyYXAnXG4gIHwgJ2NvbGxhcHNpbmdfcGlsbGFyJ1xuICB8ICdtb3ZpbmdfcGxhdGZvcm0nXG4gIHwgJ3NwaW5uaW5nX3N0b25lJztcblxuZXhwb3J0IHR5cGUgQ29sbGVjdGlibGVUeXBlID1cbiAgfCAnY29pbidcbiAgfCAnZGlhbW9uZCdcbiAgfCAnY2hlc3QnXG4gIHwgJ2FydGlmYWN0J1xuICB8ICdteXN0ZXJ5X2JveCc7XG5cbmV4cG9ydCB0eXBlIEdyYXBoaWNzUXVhbGl0eSA9ICdsb3cnIHwgJ21lZGl1bScgfCAnaGlnaCc7XG5leHBvcnQgdHlwZSBMYW5ndWFnZSA9ICdlbicgfCAnaGknO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNldHRpbmdzRGF0YSB7XG4gIG11c2ljVm9sdW1lOiBudW1iZXI7IC8vIDAuLjFcbiAgc2Z4Vm9sdW1lOiBudW1iZXI7IC8vIDAuLjFcbiAgbXV0ZWQ6IGJvb2xlYW47XG4gIGdyYXBoaWNzUXVhbGl0eTogR3JhcGhpY3NRdWFsaXR5O1xuICBjYW1lcmFTaGFrZTogYm9vbGVhbjtcbiAgY29udHJvbFNlbnNpdGl2aXR5OiBudW1iZXI7IC8vIDAuNS4uMS41XG4gIGxhbmd1YWdlOiBMYW5ndWFnZTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaXNzaW9uUHJvZ3Jlc3Mge1xuICBpZDogc3RyaW5nO1xuICBjdXJyZW50OiBudW1iZXI7XG4gIHRhcmdldDogbnVtYmVyO1xuICBjb21wbGV0ZWQ6IGJvb2xlYW47XG4gIGNsYWltZWQ6IGJvb2xlYW47XG4gIHJld2FyZENvaW5zOiBudW1iZXI7XG4gIHJld2FyZERpYW1vbmRzOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGVhZGVyYm9hcmRFbnRyeSB7XG4gIHNjb3JlOiBudW1iZXI7XG4gIGRpc3RhbmNlOiBudW1iZXI7XG4gIGNvaW5zOiBudW1iZXI7XG4gIGNoYXJhY3RlcjogQ2hhcmFjdGVySWQ7XG4gIGRhdGU6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBEYWlseVJld2FyZHNEYXRhIHtcbiAgY2xhaW1lZERheXM6IG51bWJlcltdOyAvLyAxLi43XG4gIGxhc3RDbGFpbURhdGU6IHN0cmluZyB8IG51bGw7IC8vIFlZWVktTU0tRERcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTYXZlRGF0YSB7XG4gIHNjaGVtYVZlcnNpb246IG51bWJlcjtcbiAgY29pbnM6IG51bWJlcjtcbiAgZGlhbW9uZHM6IG51bWJlcjtcbiAgaGlnaFNjb3JlOiBudW1iZXI7XG4gIHVubG9ja2VkQ2hhcmFjdGVyczogQ2hhcmFjdGVySWRbXTtcbiAgZXF1aXBwZWRDaGFyYWN0ZXI6IENoYXJhY3RlcklkO1xuICB1cGdyYWRlczogUmVjb3JkPFVwZ3JhZGVJZCwgbnVtYmVyPjsgLy8gMC4uNVxuICBtaXNzaW9uczogUmVjb3JkPHN0cmluZywgTWlzc2lvblByb2dyZXNzPjtcbiAgZGFpbHlSZXdhcmRzOiBEYWlseVJld2FyZHNEYXRhO1xuICBsZWFkZXJib2FyZDogTGVhZGVyYm9hcmRFbnRyeVtdO1xuICBzZXR0aW5nczogU2V0dGluZ3NEYXRhO1xuICB0dXRvcmlhbENvbXBsZXRlZDogYm9vbGVhbjtcbiAgY2luZW1hdGljU2VlbjogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDaGFyYWN0ZXJDb25maWcge1xuICBpZDogQ2hhcmFjdGVySWQ7XG4gIGNvc3RDb2luczogbnVtYmVyO1xuICBjb3N0RGlhbW9uZHM6IG51bWJlcjtcbiAgamFja2V0Q29sb3I6IG51bWJlcjtcbiAgcGFudHNDb2xvcjogbnVtYmVyO1xuICBza2luQ29sb3I6IG51bWJlcjtcbiAgaGFpckNvbG9yOiBudW1iZXI7XG4gIGFjY2VudENvbG9yOiBudW1iZXI7XG4gIGJvb3RDb2xvcjogbnVtYmVyO1xuICBlbWlzc2l2ZUFjY2VudD86IG51bWJlcjtcbiAgc3dhdGNoR3JhZGllbnQ6IHN0cmluZztcbiAgaWNvbjogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFVwZ3JhZGVDb25maWcge1xuICBpZDogVXBncmFkZUlkO1xuICBtYXhMZXZlbDogbnVtYmVyO1xuICBiYXNlQ29zdDogbnVtYmVyO1xuICBzdGVwQ29zdDogbnVtYmVyO1xuICBpY29uOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQWN0aXZlUG93ZXJVcFN0YXRlIHtcbiAgdHlwZTogUG93ZXJVcFR5cGU7XG4gIHJlbWFpbmluZzogbnVtYmVyO1xuICBkdXJhdGlvbjogbnVtYmVyO1xuICBoaXRzUmVtYWluaW5nPzogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJ1blN0YXRzIHtcbiAgc2NvcmU6IG51bWJlcjtcbiAgZGlzdGFuY2U6IG51bWJlcjtcbiAgY29pbnM6IG51bWJlcjtcbiAgZGlhbW9uZHM6IG51bWJlcjtcbiAgb2JzdGFjbGVzQXZvaWRlZDogbnVtYmVyO1xuICBqdW1wc092ZXI6IG51bWJlcjtcbiAgc2xpZGVzVW5kZXI6IG51bWJlcjtcbiAgcG93ZXJVcHNVc2VkOiBudW1iZXI7XG4gIG5lYXJNaXNzZXM6IG51bWJlcjtcbiAgY29tYm86IG51bWJlcjtcbiAgc3Vydml2YWxTZWNvbmRzOiBudW1iZXI7XG4gIHJldml2ZWRVc2VkOiBib29sZWFuO1xuICBpc05ld1JlY29yZDogYm9vbGVhbjtcbiAgY29tcGxldGVkTWlzc2lvbnNUaGlzUnVuOiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBHYW1lSGFuZGxlIHtcbiAgc3RhdGU6IHtcbiAgICBzY3JlZW46IFNjcmVlblN0YXRlO1xuICAgIHNjb3JlOiBudW1iZXI7XG4gICAgaGlnaFNjb3JlOiBudW1iZXI7XG4gICAgbGl2ZXM6IG51bWJlcjtcbiAgICBkaXN0YW5jZTogbnVtYmVyO1xuICAgIGNvaW5zOiBudW1iZXI7XG4gICAgZGlhbW9uZHM6IG51bWJlcjtcbiAgICBzcGVlZDogbnVtYmVyO1xuICAgIGJpb21lOiBCaW9tZUlkO1xuICAgIGNvbWJvOiBudW1iZXI7XG4gICAgcGxheWVyOiB7XG4gICAgICBsYW5lOiBudW1iZXI7XG4gICAgICB4OiBudW1iZXI7XG4gICAgICB5OiBudW1iZXI7XG4gICAgICB6OiBudW1iZXI7XG4gICAgICBpc0p1bXBpbmc6IGJvb2xlYW47XG4gICAgICBpc1NsaWRpbmc6IGJvb2xlYW47XG4gICAgICBzdHVtYmxlZDogYm9vbGVhbjtcbiAgICB9O1xuICAgIGd1YXJkaWFuRGlzdGFuY2U6IG51bWJlcjtcbiAgICBndWFyZGlhblo/OiBudW1iZXI7XG4gICAgZ3VhcmRpYW5PcGFjaXR5PzogbnVtYmVyO1xuICAgIGd1YXJkaWFuQmxvY2tpbmdDYW1lcmE/OiBib29sZWFuO1xuICAgIGd1YXJkaWFuQ2xvc2luZ0luPzogYm9vbGVhbjtcbiAgICBndWFyZGlhblBvcz86IHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IHo6IG51bWJlciB9O1xuICAgIGd1YXJkaWFuU2NyZWVuTmRjPzogeyB4OiBudW1iZXI7IHk6IG51bWJlcjsgaW5WaWV3OiBib29sZWFuIH07XG4gICAgY2FtZXJhUG9zPzogeyB4OiBudW1iZXI7IHk6IG51bWJlcjsgejogbnVtYmVyIH07XG4gICAgYWN0aXZlUG93ZXJVcHM6IFBvd2VyVXBUeXBlW107XG4gIH07XG4gIHNpbShzZWNvbmRzOiBudW1iZXIpOiB2b2lkO1xuICBwYXVzZSgpOiB2b2lkO1xuICByZXN1bWUoKTogdm9pZDtcbiAgc3RhcnRSdW4oc2tpcEludHJvPzogYm9vbGVhbik6IHZvaWQ7XG4gIHNraXBDaW5lbWF0aWMoKTogdm9pZDtcbiAgc2tpcFR1dG9yaWFsKCk6IHZvaWQ7XG4gIHRyaWdnZXJHYW1lT3ZlcigpOiB2b2lkO1xuICB0cmlnZ2VyU3R1bWJsZT86ICgpID0+IHZvaWQ7XG4gIHNldEJpb21lKGJpb21lOiBCaW9tZUlkKTogdm9pZDtcbiAgZ2l2ZVBvd2VyVXAodHlwZTogUG93ZXJVcFR5cGUpOiB2b2lkO1xufVxuXG5kZWNsYXJlIGdsb2JhbCB7XG4gIGludGVyZmFjZSBXaW5kb3cge1xuICAgIGdhbWU/OiBHYW1lSGFuZGxlO1xuICAgIHBpbGxvd2ZvcnQ/OiB7XG4gICAgICBzdG9yYWdlPzoge1xuICAgICAgICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gICAgICAgIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICAgICAgICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICAgICAgICBjbGVhcigpOiBQcm9taXNlPHZvaWQ+O1xuICAgICAgICBrZXlzKCk6IFByb21pc2U8c3RyaW5nW10+O1xuICAgICAgICBvbkF1dG9TYXZlKFxuICAgICAgICAgIGNhbGxiYWNrOiAocmVhc29uOiBzdHJpbmcpID0+IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQsXG4gICAgICAgICAgb3B0aW9ucz86IHsgaW50ZXJ2YWxNcz86IG51bWJlcjsga2V5Pzogc3RyaW5nIH1cbiAgICAgICAgKTogKCkgPT4gdm9pZDtcbiAgICAgIH07XG4gICAgICBnYW1lcGFkPzoge1xuICAgICAgICBzZXRDb250cm9scz86IChjb25maWc6IHVua25vd24pID0+IHZvaWQ7XG4gICAgICB9O1xuICAgIH07XG4gIH1cbn1cblxuZXhwb3J0IGNvbnN0IExBTkVfUE9TSVRJT05TID0gWy0yLjQsIDAsIDIuNF0gYXMgY29uc3Q7XG5cbmV4cG9ydCBjb25zdCBCSU9NRV9PUkRFUjogQmlvbWVJZFtdID0gW1xuICAndHJvcGljYWxfanVuZ2xlJyxcbiAgJ2FuY2llbnRfdGVtcGxlJyxcbiAgJ3dhdGVyZmFsbF92YWxsZXknLFxuICAnZGFya19jYXZlJyxcbiAgJ2ZvcmdvdHRlbl9ydWlucycsXG4gICduaWdodF9qdW5nbGUnLFxuXTtcblxuZXhwb3J0IGNvbnN0IENIQVJBQ1RFUlM6IENoYXJhY3RlckNvbmZpZ1tdID0gW1xuICB7XG4gICAgaWQ6ICdhbGV4JyxcbiAgICBjb3N0Q29pbnM6IDAsXG4gICAgY29zdERpYW1vbmRzOiAwLFxuICAgIGphY2tldENvbG9yOiAweDdhNGIyYSxcbiAgICBwYW50c0NvbG9yOiAweDJkMzQyYyxcbiAgICBza2luQ29sb3I6IDB4ZTZiNDhhLFxuICAgIGhhaXJDb2xvcjogMHgzYjI0MTYsXG4gICAgYWNjZW50Q29sb3I6IDB4ZDlhMTNiLFxuICAgIGJvb3RDb2xvcjogMHgzZDIzMTQsXG4gICAgc3dhdGNoR3JhZGllbnQ6ICdsaW5lYXItZ3JhZGllbnQoMTM1ZGVnLCAjOGI1YTJiLCAjM2E0ZjM5KScsXG4gICAgaWNvbjogJ1x1RDgzRVx1RERFRCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ21heWEnLFxuICAgIGNvc3RDb2luczogNjAwLFxuICAgIGNvc3REaWFtb25kczogMCxcbiAgICBqYWNrZXRDb2xvcjogMHgyMTdhNWUsXG4gICAgcGFudHNDb2xvcjogMHgyYTJkMzYsXG4gICAgc2tpbkNvbG9yOiAweGQ5OWU3MyxcbiAgICBoYWlyQ29sb3I6IDB4MWMxNDEyLFxuICAgIGFjY2VudENvbG9yOiAweGZmYzg0NSxcbiAgICBib290Q29sb3I6IDB4NDUyNzE4LFxuICAgIHN3YXRjaEdyYWRpZW50OiAnbGluZWFyLWdyYWRpZW50KDEzNWRlZywgIzIxN2E1ZSwgI2U4Yjg0YiknLFxuICAgIGljb246ICdcdUQ4M0NcdURGM0YnLFxuICB9LFxuICB7XG4gICAgaWQ6ICdhcmp1bicsXG4gICAgY29zdENvaW5zOiAxMjAwLFxuICAgIGNvc3REaWFtb25kczogMCxcbiAgICBqYWNrZXRDb2xvcjogMHhiODRhMjcsXG4gICAgcGFudHNDb2xvcjogMHgzODJlMjUsXG4gICAgc2tpbkNvbG9yOiAweGMyODM1NSxcbiAgICBoYWlyQ29sb3I6IDB4MTcxMjEwLFxuICAgIGFjY2VudENvbG9yOiAweGY3ZDE1NCxcbiAgICBib290Q29sb3I6IDB4MzMxYzEwLFxuICAgIHN3YXRjaEdyYWRpZW50OiAnbGluZWFyLWdyYWRpZW50KDEzNWRlZywgI2I4NGEyNywgI2Y3ZDE1NCknLFxuICAgIGljb246ICdcdUQ4M0NcdURGRkEnLFxuICB9LFxuICB7XG4gICAgaWQ6ICdzaGFkb3cnLFxuICAgIGNvc3RDb2luczogMjAwMCxcbiAgICBjb3N0RGlhbW9uZHM6IDUsXG4gICAgamFja2V0Q29sb3I6IDB4MWQyMzMwLFxuICAgIHBhbnRzQ29sb3I6IDB4MTExNTFkLFxuICAgIHNraW5Db2xvcjogMHhjOTljN2EsXG4gICAgaGFpckNvbG9yOiAweDBiMGQxMixcbiAgICBhY2NlbnRDb2xvcjogMHg0ZmQ2ZmYsXG4gICAgYm9vdENvbG9yOiAweDExMTQxYyxcbiAgICBlbWlzc2l2ZUFjY2VudDogMHgyYmI4ZmYsXG4gICAgc3dhdGNoR3JhZGllbnQ6ICdsaW5lYXItZ3JhZGllbnQoMTM1ZGVnLCAjMWQyMzMwLCAjNGZkNmZmKScsXG4gICAgaWNvbjogJ1x1RDgzQ1x1REYxOScsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2dvbGRlbl9ndWFyZGlhbicsXG4gICAgY29zdENvaW5zOiAwLFxuICAgIGNvc3REaWFtb25kczogMTgsXG4gICAgamFja2V0Q29sb3I6IDB4ZGJhMDIzLFxuICAgIHBhbnRzQ29sb3I6IDB4NmI0NzBjLFxuICAgIHNraW5Db2xvcjogMHhmZmUwODIsXG4gICAgaGFpckNvbG9yOiAweGZmZjNiMCxcbiAgICBhY2NlbnRDb2xvcjogMHgzZGZmYjAsXG4gICAgYm9vdENvbG9yOiAweDg1NTgwYixcbiAgICBlbWlzc2l2ZUFjY2VudDogMHhmZmM4MzgsXG4gICAgc3dhdGNoR3JhZGllbnQ6ICdsaW5lYXItZ3JhZGllbnQoMTM1ZGVnLCAjZmZkMjRjLCAjOWI2MTBhKScsXG4gICAgaWNvbjogJ1x1RDgzRFx1RERGRicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2p1bmdsZV9raW5nJyxcbiAgICBjb3N0Q29pbnM6IDQwMDAsXG4gICAgY29zdERpYW1vbmRzOiAxNSxcbiAgICBqYWNrZXRDb2xvcjogMHgxODVlMzgsXG4gICAgcGFudHNDb2xvcjogMHgyMjI5MWYsXG4gICAgc2tpbkNvbG9yOiAweGQ0OWE2YSxcbiAgICBoYWlyQ29sb3I6IDB4MjYxNzBlLFxuICAgIGFjY2VudENvbG9yOiAweGZmZDk1YSxcbiAgICBib290Q29sb3I6IDB4NDIyNjE0LFxuICAgIGVtaXNzaXZlQWNjZW50OiAweDQyZjU5YixcbiAgICBzd2F0Y2hHcmFkaWVudDogJ2xpbmVhci1ncmFkaWVudCgxMzVkZWcsICMxYjdhNDYsICNmZmQ5NWEpJyxcbiAgICBpY29uOiAnXHVEODNEXHVEQzUxJyxcbiAgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBVUEdSQURFUzogVXBncmFkZUNvbmZpZ1tdID0gW1xuICB7IGlkOiAnbWFnbmV0X2R1cmF0aW9uJywgbWF4TGV2ZWw6IDUsIGJhc2VDb3N0OiAyMDAsIHN0ZXBDb3N0OiAyMDAsIGljb246ICdcdUQ4M0VcdURERjInIH0sXG4gIHsgaWQ6ICdzaGllbGRfc3RyZW5ndGgnLCBtYXhMZXZlbDogNSwgYmFzZUNvc3Q6IDMwMCwgc3RlcENvc3Q6IDI1MCwgaWNvbjogJ1x1RDgzRFx1REVFMVx1RkUwRicgfSxcbiAgeyBpZDogJ211bHRpcGxpZXJfZHVyYXRpb24nLCBtYXhMZXZlbDogNSwgYmFzZUNvc3Q6IDI1MCwgc3RlcENvc3Q6IDIyMCwgaWNvbjogJ1x1MjcyOCcgfSxcbiAgeyBpZDogJ3N0YXJ0X2Jvb3N0JywgbWF4TGV2ZWw6IDUsIGJhc2VDb3N0OiAzNTAsIHN0ZXBDb3N0OiAzMDAsIGljb246ICdcdTI2QTEnIH0sXG4gIHsgaWQ6ICdkb3VibGVfY29pbl9kdXJhdGlvbicsIG1heExldmVsOiA1LCBiYXNlQ29zdDogMjUwLCBzdGVwQ29zdDogMjIwLCBpY29uOiAnXHVEODNFXHVERTk5JyB9LFxuXTtcblxuZXhwb3J0IGNvbnN0IERBSUxZX1JFV0FSRFNfVEFCTEUgPSBbXG4gIHsgZGF5OiAxLCBjb2luczogMTAwLCBkaWFtb25kczogMCwgbGFiZWxLZXk6ICdkYXlfMV9yZXdhcmQnIH0sXG4gIHsgZGF5OiAyLCBjb2luczogMjUwLCBkaWFtb25kczogMCwgbGFiZWxLZXk6ICdkYXlfMl9yZXdhcmQnIH0sXG4gIHsgZGF5OiAzLCBjb2luczogMCwgZGlhbW9uZHM6IDUsIGxhYmVsS2V5OiAnZGF5XzNfcmV3YXJkJyB9LFxuICB7IGRheTogNCwgY29pbnM6IDUwMCwgZGlhbW9uZHM6IDAsIGxhYmVsS2V5OiAnZGF5XzRfcmV3YXJkJyB9LFxuICB7IGRheTogNSwgY29pbnM6IDQwMCwgZGlhbW9uZHM6IDQsIGxhYmVsS2V5OiAnZGF5XzVfcmV3YXJkJyB9LFxuICB7IGRheTogNiwgY29pbnM6IDEwMDAsIGRpYW1vbmRzOiAwLCBsYWJlbEtleTogJ2RheV82X3Jld2FyZCcgfSxcbiAgeyBkYXk6IDcsIGNvaW5zOiAxNTAwLCBkaWFtb25kczogMTAsIGxhYmVsS2V5OiAnZGF5XzdfcmV3YXJkJyB9LFxuXTtcbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5cbmV4cG9ydCBjbGFzcyBHdWFyZGlhblJpZyB7XG4gIHB1YmxpYyByZWFkb25seSByb290ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHByaXZhdGUgcmVhZG9ubHkgdG9yc28gPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHJpdmF0ZSByZWFkb25seSBoZWFkR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHJpdmF0ZSByZWFkb25seSBsZWZ0QXJtID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHByaXZhdGUgcmVhZG9ubHkgcmlnaHRBcm0gPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHJpdmF0ZSByZWFkb25seSBsZWZ0Rm9yZWFybSA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwcml2YXRlIHJlYWRvbmx5IHJpZ2h0Rm9yZWFybSA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwcml2YXRlIHJlYWRvbmx5IGxlZnRMZWcgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHJpdmF0ZSByZWFkb25seSByaWdodExlZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwcml2YXRlIHJlYWRvbmx5IGV5ZUxpZ2h0OiBUSFJFRS5Qb2ludExpZ2h0O1xuICBwcml2YXRlIHJlYWRvbmx5IGNvcmVNZXNoOiBUSFJFRS5NZXNoO1xuICBwcml2YXRlIHJlYWRvbmx5IHJ1bmVNYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBwcml2YXRlIHJlYWRvbmx5IG1hdGVyaWFsczogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWxbXTtcbiAgcHJpdmF0ZSBjdXJyZW50T3BhY2l0eSA9IDE7XG4gIHByaXZhdGUgYW5pbVRpbWUgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKHN0b25lVGV4dHVyZT86IFRIUkVFLlRleHR1cmUsIHN0b25lTm9ybWFsPzogVEhSRUUuVGV4dHVyZSkge1xuICAgIGNvbnN0IHN0b25lTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIG1hcDogc3RvbmVUZXh0dXJlID8/IG51bGwsXG4gICAgICBub3JtYWxNYXA6IHN0b25lTm9ybWFsID8/IG51bGwsXG4gICAgICBub3JtYWxTY2FsZTogbmV3IFRIUkVFLlZlY3RvcjIoMS4xLCAxLjEpLFxuICAgICAgY29sb3I6IDB4NmI2YTVlLFxuICAgICAgcm91Z2huZXNzOiAwLjg2LFxuICAgICAgbWV0YWxuZXNzOiAwLjEyLFxuICAgIH0pO1xuICAgIGNvbnN0IGRhcmtTdG9uZU1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHN0b25lVGV4dHVyZSA/PyBudWxsLFxuICAgICAgY29sb3I6IDB4M2IzZDM4LFxuICAgICAgcm91Z2huZXNzOiAwLjksXG4gICAgICBtZXRhbG5lc3M6IDAuMTYsXG4gICAgfSk7XG4gICAgY29uc3QgYXJtb3JUcmltTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDljN2IzOCxcbiAgICAgIHJvdWdobmVzczogMC40MixcbiAgICAgIG1ldGFsbmVzczogMC42OCxcbiAgICB9KTtcbiAgICBjb25zdCBtb3NzTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDI5NWYzMixcbiAgICAgIHJvdWdobmVzczogMC45MixcbiAgICB9KTtcbiAgICB0aGlzLnJ1bmVNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZkMjRhLFxuICAgICAgZW1pc3NpdmU6IDB4ZmY5ZDAwLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDIuNixcbiAgICAgIHJvdWdobmVzczogMC4yLFxuICAgICAgbWV0YWxuZXNzOiAwLjIsXG4gICAgfSk7XG4gICAgdGhpcy5tYXRlcmlhbHMgPSBbc3RvbmVNYXQsIGRhcmtTdG9uZU1hdCwgYXJtb3JUcmltTWF0LCBtb3NzTWF0LCB0aGlzLnJ1bmVNYXRdO1xuXG4gICAgLy8gSGVhdnkgU3RvbmUtQXJtb3JlZCBMZWdzXG4gICAgdGhpcy5sZWZ0TGVnLnBvc2l0aW9uLnNldCgtMC43NiwgMS41NSwgMCk7XG4gICAgdGhpcy5yaWdodExlZy5wb3NpdGlvbi5zZXQoMC43NiwgMS41NSwgMCk7XG4gICAgdGhpcy5yb290LmFkZCh0aGlzLmxlZnRMZWcsIHRoaXMucmlnaHRMZWcpO1xuXG4gICAgZm9yIChjb25zdCBsZWcgb2YgW3RoaXMubGVmdExlZywgdGhpcy5yaWdodExlZ10pIHtcbiAgICAgIGNvbnN0IHRoaWdoID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC40MiwgMC4zNCwgMC44NSwgOCksIGRhcmtTdG9uZU1hdCk7XG4gICAgICB0aGlnaC5wb3NpdGlvbi55ID0gLTAuMzg7XG4gICAgICB0aGlnaC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGxlZy5hZGQodGhpZ2gpO1xuXG4gICAgICBjb25zdCBrbmVlR3VhcmQgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuRG9kZWNhaGVkcm9uR2VvbWV0cnkoMC4zNiwgMCksIHN0b25lTWF0KTtcbiAgICAgIGtuZWVHdWFyZC5zY2FsZS5zZXQoMS4wNSwgMC45NSwgMS4xKTtcbiAgICAgIGtuZWVHdWFyZC5wb3NpdGlvbi5zZXQoMCwgLTAuNzgsIC0wLjEpO1xuICAgICAga25lZUd1YXJkLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgbGVnLmFkZChrbmVlR3VhcmQpO1xuXG4gICAgICBjb25zdCBzaGluID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4zNiwgMC40NiwgMC43OCwgOCksIHN0b25lTWF0KTtcbiAgICAgIHNoaW4ucG9zaXRpb24ueSA9IC0xLjE2O1xuICAgICAgc2hpbi5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGxlZy5hZGQoc2hpbik7XG5cbiAgICAgIGNvbnN0IGZvb3QgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC43NiwgMC4yNiwgMC45NiksIGRhcmtTdG9uZU1hdCk7XG4gICAgICBmb290LnBvc2l0aW9uLnNldCgwLCAtMS40NCwgLTAuMSk7XG4gICAgICBmb290LmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgbGVnLmFkZChmb290KTtcbiAgICB9XG5cbiAgICAvLyBNYXNzaXZlIFNjdWxwdGVkIFN0b25lIFRvcnNvXG4gICAgdGhpcy50b3Jzby5wb3NpdGlvbi5zZXQoMCwgMS41NSwgMCk7XG4gICAgdGhpcy5yb290LmFkZCh0aGlzLnRvcnNvKTtcblxuICAgIC8vIFdhaXN0IGNvcmVcbiAgICBjb25zdCB3YWlzdCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuODgsIDAuNzQsIDAuNjUsIDEwKSwgZGFya1N0b25lTWF0KTtcbiAgICB3YWlzdC5wb3NpdGlvbi55ID0gMC4yNTtcbiAgICB3YWlzdC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLnRvcnNvLmFkZCh3YWlzdCk7XG5cbiAgICAvLyBXYWlzdCBhcm1vcmVkIGJlbHRcbiAgICBjb25zdCB3YWlzdEJlbHQgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjk1LCAwLjkyLCAwLjIyLCAxMCksIGFybW9yVHJpbU1hdCk7XG4gICAgd2Fpc3RCZWx0LnBvc2l0aW9uLnkgPSAwLjI7XG4gICAgdGhpcy50b3Jzby5hZGQod2Fpc3RCZWx0KTtcblxuICAgIC8vIEJyb2FkIHVwcGVyIGNoZXN0IG1vbm9saXRoICh0YXBlcmVkIGNoYW1mZXJlZCBjeWxpbmRlcilcbiAgICBjb25zdCBjaGVzdCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDEuMzgsIDAuOTYsIDEuNTUsIDgpLCBzdG9uZU1hdCk7XG4gICAgY2hlc3Quc2NhbGUuc2V0KDEuMSwgMSwgMC43OCk7XG4gICAgY2hlc3QucG9zaXRpb24ueSA9IDEuMjU7XG4gICAgY2hlc3QuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgY2hlc3QucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy50b3Jzby5hZGQoY2hlc3QpO1xuXG4gICAgLy8gTGF5ZXJlZCBjaGVzdCBhcm1vciBwbGF0ZXMgKGZyb250KVxuICAgIGZvciAoY29uc3Qgc3ggb2YgWy0wLjU0LCAwLjU0XSkge1xuICAgICAgY29uc3QgcGxhdGUgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC44MiwgMC45MiwgMC4zNCksIHN0b25lTWF0KTtcbiAgICAgIHBsYXRlLnBvc2l0aW9uLnNldChzeCwgMS4zOCwgLTAuODIpO1xuICAgICAgcGxhdGUucm90YXRpb24ueSA9IHN4ID4gMCA/IC0wLjI1IDogMC4yNTtcbiAgICAgIHBsYXRlLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgdGhpcy50b3Jzby5hZGQocGxhdGUpO1xuXG4gICAgICBjb25zdCB0cmltID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuODYsIDAuMSwgMC4zOCksIGFybW9yVHJpbU1hdCk7XG4gICAgICB0cmltLnBvc2l0aW9uLnNldChzeCwgMS44MiwgLTAuODIpO1xuICAgICAgdHJpbS5yb3RhdGlvbi55ID0gc3ggPiAwID8gLTAuMjUgOiAwLjI1O1xuICAgICAgdGhpcy50b3Jzby5hZGQodHJpbSk7XG4gICAgfVxuXG4gICAgLy8gTW9zcyBwYXRjaGVzIGRyYXBlZCBhY3Jvc3MgdXBwZXIgc2hvdWxkZXJzICYgYmFja1xuICAgIGZvciAoY29uc3QgW214LCBteSwgbXosIHJdIG9mIFtcbiAgICAgIFstMC45NSwgMi4wMiwgMC4xLCAwLjU1XSxcbiAgICAgIFswLjk1LCAyLjA0LCAwLjA1LCAwLjUyXSxcbiAgICAgIFswLCAyLjA1LCAwLjU1LCAwLjYyXSxcbiAgICAgIFstMC40NSwgMS43NSwgMC43OCwgMC40NV0sXG4gICAgXSkge1xuICAgICAgY29uc3QgbW9zcyA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Eb2RlY2FoZWRyb25HZW9tZXRyeShyLCAxKSwgbW9zc01hdCk7XG4gICAgICBtb3NzLnNjYWxlLnNldCgxLjMsIDAuNDUsIDEuMCk7XG4gICAgICBtb3NzLnBvc2l0aW9uLnNldChteCwgbXksIG16KTtcbiAgICAgIHRoaXMudG9yc28uYWRkKG1vc3MpO1xuICAgIH1cblxuICAgIC8vIEdsb3dpbmcgQ2hlc3QgQ29yZSAmIFJ1bmUgRnJhbWVcbiAgICBjb25zdCBjb3JlUmluZyA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Ub3J1c0dlb21ldHJ5KDAuNDIsIDAuMDgsIDgsIDEyKSwgYXJtb3JUcmltTWF0KTtcbiAgICBjb3JlUmluZy5wb3NpdGlvbi5zZXQoMCwgMS4yNiwgLTAuOTYpO1xuICAgIHRoaXMudG9yc28uYWRkKGNvcmVSaW5nKTtcblxuICAgIHRoaXMuY29yZU1lc2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuT2N0YWhlZHJvbkdlb21ldHJ5KDAuMzQsIDApLCB0aGlzLnJ1bmVNYXQpO1xuICAgIHRoaXMuY29yZU1lc2gucG9zaXRpb24uc2V0KDAsIDEuMjYsIC0wLjk2KTtcbiAgICB0aGlzLnRvcnNvLmFkZCh0aGlzLmNvcmVNZXNoKTtcblxuICAgIC8vIEdsb3dpbmcgZmlzc3VyZSBsaW5lcyBhY3Jvc3MgY2hlc3RcbiAgICBmb3IgKGNvbnN0IGFuZyBvZiBbLTAuNiwgMC42XSkge1xuICAgICAgY29uc3QgdmVpbiA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjA3LCAwLjcyLCAwLjA4KSwgdGhpcy5ydW5lTWF0KTtcbiAgICAgIHZlaW4ucG9zaXRpb24uc2V0KGFuZyAqIDAuOSwgMS4yOCwgLTAuOTUpO1xuICAgICAgdmVpbi5yb3RhdGlvbi56ID0gYW5nO1xuICAgICAgdGhpcy50b3Jzby5hZGQodmVpbik7XG4gICAgfVxuXG4gICAgLy8gR2xvd2luZyBiYWNrIHNwaW5lIHJ1bmVzIHNvIHRoZSBndWFyZGlhbiByZWFkcyBtZW5hY2luZ2x5IGZyb20gMy80IHJlYXIgY2hhc2UgYW5nbGVzXG4gICAgZm9yIChjb25zdCByeSBvZiBbMC45NSwgMS40NSwgMS45Ml0pIHtcbiAgICAgIGNvbnN0IGJhY2tSdW5lID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLk9jdGFoZWRyb25HZW9tZXRyeSgwLjE2LCAwKSwgdGhpcy5ydW5lTWF0KTtcbiAgICAgIGJhY2tSdW5lLnBvc2l0aW9uLnNldCgwLCByeSwgMC45Mik7XG4gICAgICB0aGlzLnRvcnNvLmFkZChiYWNrUnVuZSk7XG4gICAgfVxuXG4gICAgLy8gU2N1bHB0ZWQgQ2FydmVkIFRlbXBsZSBIZWFkICYgTWFza1xuICAgIHRoaXMuaGVhZEdyb3VwLnBvc2l0aW9uLnNldCgwLCAyLjM4LCAtMC4xNSk7XG4gICAgdGhpcy50b3Jzby5hZGQodGhpcy5oZWFkR3JvdXApO1xuXG4gICAgY29uc3QgY3Jhbml1bSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuNTgsIDAuNjgsIDEuMDUsIDgpLCBzdG9uZU1hdCk7XG4gICAgY3Jhbml1bS5wb3NpdGlvbi55ID0gMC40MjtcbiAgICBjcmFuaXVtLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHRoaXMuaGVhZEdyb3VwLmFkZChjcmFuaXVtKTtcblxuICAgIC8vIEhlYXZ5IHN0b25lIGJyb3cgcmlkZ2VcbiAgICBjb25zdCBicm93ID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDEuMTYsIDAuMjQsIDAuNDQpLCBkYXJrU3RvbmVNYXQpO1xuICAgIGJyb3cucG9zaXRpb24uc2V0KDAsIDAuNjIsIC0wLjQ2KTtcbiAgICB0aGlzLmhlYWRHcm91cC5hZGQoYnJvdyk7XG5cbiAgICAvLyBDYXJ2ZWQgc3RvbmUgamF3XG4gICAgY29uc3QgamF3ID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuOTIsIDAuMjgsIDAuNDIpLCBkYXJrU3RvbmVNYXQpO1xuICAgIGphdy5wb3NpdGlvbi5zZXQoMCwgMC4wNiwgLTAuNDIpO1xuICAgIHRoaXMuaGVhZEdyb3VwLmFkZChqYXcpO1xuXG4gICAgLy8gUmVjZXNzZWQgR2xvd2luZyBHb2xkZW4gRXllcyAoZmFjaW5nIC1aIHRvd2FyZCBBbGV4LCB3cmFwcGluZyBzbGlnaHRseSB0byB0ZW1wbGVzIGZvciAzLzQgdmlzaWJpbGl0eSlcbiAgICBmb3IgKGNvbnN0IHN4IG9mIFstMC4yNiwgMC4yNl0pIHtcbiAgICAgIGNvbnN0IGV5ZSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjI4LCAwLjE0LCAwLjE0KSwgdGhpcy5ydW5lTWF0KTtcbiAgICAgIGV5ZS5wb3NpdGlvbi5zZXQoc3gsIDAuNDYsIC0wLjU4KTtcbiAgICAgIGV5ZS5yb3RhdGlvbi56ID0gc3ggPiAwID8gMC4xNiA6IC0wLjE2O1xuICAgICAgdGhpcy5oZWFkR3JvdXAuYWRkKGV5ZSk7XG5cbiAgICAgIGNvbnN0IHRlbXBsZUdsb3cgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4xMiwgMC4xMSwgMC4zNiksIHRoaXMucnVuZU1hdCk7XG4gICAgICB0ZW1wbGVHbG93LnBvc2l0aW9uLnNldChzeCA+IDAgPyAwLjU0IDogLTAuNTQsIDAuNDYsIC0wLjM0KTtcbiAgICAgIHRoaXMuaGVhZEdyb3VwLmFkZCh0ZW1wbGVHbG93KTtcbiAgICB9XG5cbiAgICAvLyBPcm5hdGUgVGVtcGxlIENyb3duIENyZXN0ICYgU3RvbmUgSG9ybnNcbiAgICBjb25zdCBjcm93bkJhbmQgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjY0LCAwLjYyLCAwLjE4LCA4KSwgYXJtb3JUcmltTWF0KTtcbiAgICBjcm93bkJhbmQucG9zaXRpb24ueSA9IDAuODg7XG4gICAgdGhpcy5oZWFkR3JvdXAuYWRkKGNyb3duQmFuZCk7XG5cbiAgICBmb3IgKGNvbnN0IHN4IG9mIFstMC40NiwgMC40Nl0pIHtcbiAgICAgIGNvbnN0IGhvcm4gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ29uZUdlb21ldHJ5KDAuMTgsIDAuNzgsIDYpLCBzdG9uZU1hdCk7XG4gICAgICBob3JuLnBvc2l0aW9uLnNldChzeCwgMS4yNiwgLTAuMDIpO1xuICAgICAgaG9ybi5yb3RhdGlvbi56ID0gc3ggPiAwID8gLTAuMjggOiAwLjI4O1xuICAgICAgaG9ybi5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIHRoaXMuaGVhZEdyb3VwLmFkZChob3JuKTtcbiAgICB9XG4gICAgY29uc3QgY2VudGVyQ3Jlc3QgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuT2N0YWhlZHJvbkdlb21ldHJ5KDAuMjIsIDApLCB0aGlzLnJ1bmVNYXQpO1xuICAgIGNlbnRlckNyZXN0LnBvc2l0aW9uLnNldCgwLCAxLjA1LCAtMC41Mik7XG4gICAgdGhpcy5oZWFkR3JvdXAuYWRkKGNlbnRlckNyZXN0KTtcblxuICAgIHRoaXMuZXllTGlnaHQgPSBuZXcgVEhSRUUuUG9pbnRMaWdodCgweGZmYjgzMCwgOCwgMTQpO1xuICAgIHRoaXMuZXllTGlnaHQucG9zaXRpb24uc2V0KDAsIDAuNSwgLTEuMDUpO1xuICAgIHRoaXMuaGVhZEdyb3VwLmFkZCh0aGlzLmV5ZUxpZ2h0KTtcblxuICAgIC8vIE1hc3NpdmUgQXJ0aWN1bGF0ZWQgMi1TZWdtZW50IEFybXNcbiAgICB0aGlzLmxlZnRBcm0ucG9zaXRpb24uc2V0KC0xLjYyLCAxLjg1LCAwKTtcbiAgICB0aGlzLnJpZ2h0QXJtLnBvc2l0aW9uLnNldCgxLjYyLCAxLjg1LCAwKTtcbiAgICB0aGlzLnRvcnNvLmFkZCh0aGlzLmxlZnRBcm0sIHRoaXMucmlnaHRBcm0pO1xuXG4gICAgY29uc3QgYXJtUGFpcnM6IEFycmF5PFtUSFJFRS5Hcm91cCwgVEhSRUUuR3JvdXAsIG51bWJlcl0+ID0gW1xuICAgICAgW3RoaXMubGVmdEFybSwgdGhpcy5sZWZ0Rm9yZWFybSwgLTFdLFxuICAgICAgW3RoaXMucmlnaHRBcm0sIHRoaXMucmlnaHRGb3JlYXJtLCAxXSxcbiAgICBdO1xuICAgIGZvciAoY29uc3QgW3Nob3VsZGVyLCBmb3JlYXJtUGl2b3QsIHNpZGVdIG9mIGFybVBhaXJzKSB7XG4gICAgICAvLyBTY3VscHRlZCBib3VsZGVyIHBhdWxkcm9uICsgZ29sZCByaW1cbiAgICAgIGNvbnN0IHBhdWxkcm9uID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkRvZGVjYWhlZHJvbkdlb21ldHJ5KDAuNTgsIDEpLCBzdG9uZU1hdCk7XG4gICAgICBwYXVsZHJvbi5zY2FsZS5zZXQoMS4xNSwgMC45LCAxLjEpO1xuICAgICAgcGF1bGRyb24uY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBzaG91bGRlci5hZGQocGF1bGRyb24pO1xuXG4gICAgICBjb25zdCBwYXVsZHJvblRyaW0gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuVG9ydXNHZW9tZXRyeSgwLjUsIDAuMDcsIDYsIDEyKSwgYXJtb3JUcmltTWF0KTtcbiAgICAgIHBhdWxkcm9uVHJpbS5yb3RhdGlvbi54ID0gTWF0aC5QSSAvIDI7XG4gICAgICBwYXVsZHJvblRyaW0ucG9zaXRpb24ueSA9IC0wLjEyO1xuICAgICAgc2hvdWxkZXIuYWRkKHBhdWxkcm9uVHJpbSk7XG5cbiAgICAgIGNvbnN0IHVwcGVyQXJtID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4zNCwgMC4yOCwgMC45NSwgOCksIGRhcmtTdG9uZU1hdCk7XG4gICAgICB1cHBlckFybS5wb3NpdGlvbi55ID0gLTAuNTg7XG4gICAgICB1cHBlckFybS5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIHNob3VsZGVyLmFkZCh1cHBlckFybSk7XG5cbiAgICAgIGZvcmVhcm1QaXZvdC5wb3NpdGlvbi5zZXQoMCwgLTEuMDUsIDApO1xuICAgICAgc2hvdWxkZXIuYWRkKGZvcmVhcm1QaXZvdCk7XG5cbiAgICAgIGNvbnN0IGJyYWNlciA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMzgsIDAuNDYsIDEuMDIsIDgpLCBzdG9uZU1hdCk7XG4gICAgICBicmFjZXIucG9zaXRpb24ueSA9IC0wLjQ4O1xuICAgICAgYnJhY2VyLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgZm9yZWFybVBpdm90LmFkZChicmFjZXIpO1xuXG4gICAgICBjb25zdCBmaXN0ID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkRvZGVjYWhlZHJvbkdlb21ldHJ5KDAuNDgsIDApLCBkYXJrU3RvbmVNYXQpO1xuICAgICAgZmlzdC5zY2FsZS5zZXQoMS4wNSwgMC45NSwgMS4xNSk7XG4gICAgICBmaXN0LnBvc2l0aW9uLnNldChzaWRlICogMC4wNCwgLTEuMDgsIC0wLjA2KTtcbiAgICAgIGZpc3QuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBmb3JlYXJtUGl2b3QuYWRkKGZpc3QpO1xuXG4gICAgICBjb25zdCBmaXN0UnVuZSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjQ2LCAwLjE2LCAwLjU2KSwgdGhpcy5ydW5lTWF0KTtcbiAgICAgIGZpc3RSdW5lLnBvc2l0aW9uLnNldChzaWRlICogMC4wNCwgLTEuMDIsIC0wLjE0KTtcbiAgICAgIGZvcmVhcm1QaXZvdC5hZGQoZmlzdFJ1bmUpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoXG4gICAgZHQ6IG51bWJlcixcbiAgICBtb2RlOiAnaWRsZScgfCAnYXdha2VuJyB8ICdjaGFzZScgfCAnbHVuZ2UnLFxuICAgIG9uU3RvbXA/OiAoZm9vdFNpZGU6IC0xIHwgMSkgPT4gdm9pZCxcbiAgICBoZWFkVHVyblkgPSAwXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHByZXZTaW4gPSBNYXRoLnNpbih0aGlzLmFuaW1UaW1lKTtcbiAgICBjb25zdCByYXRlID0gbW9kZSA9PT0gJ2NoYXNlJyA/IDcuMiA6IG1vZGUgPT09ICdsdW5nZScgPyA5LjUgOiAyLjU7XG4gICAgdGhpcy5hbmltVGltZSArPSBkdCAqIHJhdGU7XG4gICAgY29uc3QgcyA9IE1hdGguc2luKHRoaXMuYW5pbVRpbWUpO1xuICAgIGNvbnN0IGMgPSBNYXRoLmNvcyh0aGlzLmFuaW1UaW1lKTtcblxuICAgIGlmIChtb2RlID09PSAnY2hhc2UnICYmIG9uU3RvbXApIHtcbiAgICAgIGlmIChwcmV2U2luIDwgMCAmJiBzID49IDApIHtcbiAgICAgICAgb25TdG9tcCgtMSk7XG4gICAgICB9IGVsc2UgaWYgKHByZXZTaW4gPiAwICYmIHMgPD0gMCkge1xuICAgICAgICBvblN0b21wKDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChtb2RlID09PSAnY2hhc2UnKSB7XG4gICAgICAvLyBIZWF2eSwgZ3JvdW5kZWQgcnVubmluZyBzdHJpZGUgd2l0aCB0b3JzbyBib3VuY2UsIHNob3VsZGVyIHR3aXN0LCBhbmQgZm9yd2FyZCBsZWFuXG4gICAgICB0aGlzLnRvcnNvLnBvc2l0aW9uLnkgPSAxLjU1ICsgTWF0aC5hYnMoYykgKiAwLjI4O1xuICAgICAgdGhpcy50b3Jzby5yb3RhdGlvbi54ID0gMC4yNiArIE1hdGguYWJzKGMpICogMC4wNTtcbiAgICAgIHRoaXMudG9yc28ucm90YXRpb24ueiA9IHMgKiAwLjA4O1xuICAgICAgdGhpcy50b3Jzby5yb3RhdGlvbi55ID0gcyAqIDAuMTQ7XG4gICAgICB0aGlzLmhlYWRHcm91cC5yb3RhdGlvbi54ID0gLTAuMTg7XG4gICAgICB0aGlzLmhlYWRHcm91cC5yb3RhdGlvbi55ID0gaGVhZFR1cm5ZO1xuICAgICAgdGhpcy5sZWZ0TGVnLnJvdGF0aW9uLnggPSBzICogMC43ODtcbiAgICAgIHRoaXMucmlnaHRMZWcucm90YXRpb24ueCA9IC1zICogMC43ODtcbiAgICAgIHRoaXMubGVmdEFybS5yb3RhdGlvbi54ID0gLXMgKiAwLjkyIC0gMC4zODtcbiAgICAgIHRoaXMucmlnaHRBcm0ucm90YXRpb24ueCA9IHMgKiAwLjkyIC0gMC4zODtcbiAgICAgIHRoaXMubGVmdEZvcmVhcm0ucm90YXRpb24ueCA9IC0wLjU4ICsgTWF0aC5tYXgoMCwgLXMpICogMC4yNDtcbiAgICAgIHRoaXMucmlnaHRGb3JlYXJtLnJvdGF0aW9uLnggPSAtMC41OCArIE1hdGgubWF4KDAsIHMpICogMC4yNDtcbiAgICB9IGVsc2UgaWYgKG1vZGUgPT09ICdhd2FrZW4nKSB7XG4gICAgICB0aGlzLnRvcnNvLnBvc2l0aW9uLnkgPSAxLjU1ICsgTWF0aC5zaW4odGhpcy5hbmltVGltZSAqIDIpICogMC4xMjtcbiAgICAgIHRoaXMudG9yc28ucm90YXRpb24ueCA9IC0wLjEyO1xuICAgICAgdGhpcy50b3Jzby5yb3RhdGlvbi56ID0gMDtcbiAgICAgIHRoaXMudG9yc28ucm90YXRpb24ueSA9IDA7XG4gICAgICB0aGlzLmhlYWRHcm91cC5yb3RhdGlvbi54ID0gLTAuMTU7XG4gICAgICB0aGlzLmhlYWRHcm91cC5yb3RhdGlvbi55ID0gMDtcbiAgICAgIHRoaXMubGVmdEFybS5yb3RhdGlvbi54ID0gLTEuNzUgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lKSAqIDAuMjI7XG4gICAgICB0aGlzLnJpZ2h0QXJtLnJvdGF0aW9uLnggPSAtMS43NSAtIE1hdGguc2luKHRoaXMuYW5pbVRpbWUpICogMC4yMjtcbiAgICAgIHRoaXMubGVmdEZvcmVhcm0ucm90YXRpb24ueCA9IC0wLjQ1O1xuICAgICAgdGhpcy5yaWdodEZvcmVhcm0ucm90YXRpb24ueCA9IC0wLjQ1O1xuICAgICAgdGhpcy5sZWZ0TGVnLnJvdGF0aW9uLnggPSAwO1xuICAgICAgdGhpcy5yaWdodExlZy5yb3RhdGlvbi54ID0gMDtcbiAgICB9IGVsc2UgaWYgKG1vZGUgPT09ICdsdW5nZScpIHtcbiAgICAgIHRoaXMudG9yc28ucG9zaXRpb24ueSA9IDEuNDggKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lICogMS40KSAqIDAuMDg7XG4gICAgICB0aGlzLnRvcnNvLnJvdGF0aW9uLnggPSAwLjQ0O1xuICAgICAgdGhpcy50b3Jzby5yb3RhdGlvbi56ID0gMDtcbiAgICAgIHRoaXMudG9yc28ucm90YXRpb24ueSA9IDA7XG4gICAgICB0aGlzLmhlYWRHcm91cC5yb3RhdGlvbi54ID0gLTAuMjU7XG4gICAgICB0aGlzLmhlYWRHcm91cC5yb3RhdGlvbi55ID0gMDtcbiAgICAgIHRoaXMubGVmdEFybS5yb3RhdGlvbi54ID0gLTEuNDUgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lKSAqIDAuMTg7XG4gICAgICB0aGlzLnJpZ2h0QXJtLnJvdGF0aW9uLnggPSAtMS40NSAtIE1hdGguc2luKHRoaXMuYW5pbVRpbWUpICogMC4xODtcbiAgICAgIHRoaXMubGVmdEZvcmVhcm0ucm90YXRpb24ueCA9IC0wLjI1O1xuICAgICAgdGhpcy5yaWdodEZvcmVhcm0ucm90YXRpb24ueCA9IC0wLjI1O1xuICAgICAgdGhpcy5sZWZ0TGVnLnJvdGF0aW9uLnggPSAwLjI1O1xuICAgICAgdGhpcy5yaWdodExlZy5yb3RhdGlvbi54ID0gLTAuMjU7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudG9yc28ucG9zaXRpb24ueSA9IDEuNTUgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lKSAqIDAuMDc7XG4gICAgICB0aGlzLnRvcnNvLnJvdGF0aW9uLnNldCgwLCAwLCAwKTtcbiAgICAgIHRoaXMuaGVhZEdyb3VwLnJvdGF0aW9uLnNldCgwLCAwLCAwKTtcbiAgICAgIHRoaXMubGVmdEFybS5yb3RhdGlvbi54ID0gMC4wODtcbiAgICAgIHRoaXMucmlnaHRBcm0ucm90YXRpb24ueCA9IDAuMDg7XG4gICAgICB0aGlzLmxlZnRGb3JlYXJtLnJvdGF0aW9uLnggPSAtMC4yNTtcbiAgICAgIHRoaXMucmlnaHRGb3JlYXJtLnJvdGF0aW9uLnggPSAtMC4yNTtcbiAgICAgIHRoaXMubGVmdExlZy5yb3RhdGlvbi54ID0gMDtcbiAgICAgIHRoaXMucmlnaHRMZWcucm90YXRpb24ueCA9IDA7XG4gICAgfVxuXG4gICAgY29uc3QgcHVsc2UgPSAyLjQgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lICogMy4yKSAqIDAuNzU7XG4gICAgdGhpcy5ydW5lTWF0LmVtaXNzaXZlSW50ZW5zaXR5ID0gcHVsc2U7XG4gICAgdGhpcy5jb3JlTWVzaC5yb3RhdGlvbi55ICs9IGR0ICogMS42O1xuICAgIHRoaXMuZXllTGlnaHQuaW50ZW5zaXR5ID0gNy41ICsgTWF0aC5zaW4odGhpcy5hbmltVGltZSAqIDMuMikgKiAyLjI7XG4gIH1cblxuICBwdWJsaWMgc2V0T3BhY2l0eShhbHBoYTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KDAuMDUsIE1hdGgubWluKDEsIGFscGhhKSk7XG4gICAgaWYgKE1hdGguYWJzKGNsYW1wZWQgLSB0aGlzLmN1cnJlbnRPcGFjaXR5KSA8IDAuMDA1KSB7XG4gICAgICB0aGlzLnJvb3QudmlzaWJsZSA9IHRydWU7XG4gICAgICB0aGlzLmV5ZUxpZ2h0LnZpc2libGUgPSBjbGFtcGVkID4gMC4xNTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5jdXJyZW50T3BhY2l0eSA9IGNsYW1wZWQ7XG4gICAgY29uc3QgaXNUcmFuc3BhcmVudCA9IGNsYW1wZWQgPCAwLjk5O1xuICAgIGZvciAoY29uc3QgbWF0IG9mIHRoaXMubWF0ZXJpYWxzKSB7XG4gICAgICBpZiAobWF0LnRyYW5zcGFyZW50ICE9PSBpc1RyYW5zcGFyZW50KSB7XG4gICAgICAgIG1hdC50cmFuc3BhcmVudCA9IGlzVHJhbnNwYXJlbnQ7XG4gICAgICAgIG1hdC5kZXB0aFdyaXRlID0gIWlzVHJhbnNwYXJlbnQ7XG4gICAgICAgIG1hdC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gICAgICB9XG4gICAgICBtYXQub3BhY2l0eSA9IGNsYW1wZWQ7XG4gICAgfVxuICAgIHRoaXMuZXllTGlnaHQudmlzaWJsZSA9IGNsYW1wZWQgPiAwLjE1O1xuICAgIHRoaXMucm9vdC52aXNpYmxlID0gdHJ1ZTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRPcGFjaXR5KCk6IG51bWJlciB7XG4gICAgcmV0dXJuIHRoaXMuY3VycmVudE9wYWNpdHk7XG4gIH1cblxuICBwdWJsaWMgZ2V0V29ybGRCb3VuZHModGFyZ2V0OiBUSFJFRS5Cb3gzKTogVEhSRUUuQm94MyB7XG4gICAgY29uc3QgcG9zID0gdGhpcy5yb290LnBvc2l0aW9uO1xuICAgIHRhcmdldC5taW4uc2V0KHBvcy54IC0gMi4xLCBwb3MueSwgcG9zLnogLSAxLjM1KTtcbiAgICB0YXJnZXQubWF4LnNldChwb3MueCArIDIuMSwgcG9zLnkgKyA1LjMsIHBvcy56ICsgMS4zNSk7XG4gICAgcmV0dXJuIHRhcmdldDtcbiAgfVxuXG4gIHB1YmxpYyBnZXRDb3JlQm91bmRzKHRhcmdldDogVEhSRUUuQm94Myk6IFRIUkVFLkJveDMge1xuICAgIGNvbnN0IHBvcyA9IHRoaXMucm9vdC5wb3NpdGlvbjtcbiAgICB0YXJnZXQubWluLnNldChwb3MueCAtIDEuMjUsIHBvcy55ICsgMC40LCBwb3MueiAtIDAuOTUpO1xuICAgIHRhcmdldC5tYXguc2V0KHBvcy54ICsgMS4yNSwgcG9zLnkgKyA0LjgsIHBvcy56ICsgMC45NSk7XG4gICAgcmV0dXJuIHRhcmdldDtcbiAgfVxufVxuIiwgImltcG9ydCB7IExhbmd1YWdlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmNvbnN0IEVOOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICB0aXRsZTogJ0pVTkdMRSBFU0NBUEUgM0QnLFxuICBzdWJ0aXRsZTogJ091dHJ1biB0aGUgQXdha2VuZWQgU3RvbmUgR3VhcmRpYW4nLFxuICBwbGF5OiAnUExBWScsXG4gIHNob3A6ICdTaG9wJyxcbiAgZGFpbHk6ICdEYWlseScsXG4gIG1pc3Npb25zOiAnTWlzc2lvbnMnLFxuICBsZWFkZXJib2FyZDogJ1JhbmtzJyxcbiAgc2V0dGluZ3M6ICdTZXR0aW5ncycsXG4gIGhvd3RvOiAnSG93IHRvIFBsYXknLFxuICBza2lwOiAnU0tJUCcsXG4gIHNraXBfdHV0b3JpYWw6ICdTa2lwIFR1dG9yaWFsJyxcbiAgcGF1c2U6ICdQYXVzZWQnLFxuICByZXN1bWU6ICdSZXN1bWUnLFxuICByZXN0YXJ0OiAnUmVzdGFydCcsXG4gIG1haW5fbWVudTogJ01haW4gTWVudScsXG4gIHBsYXlfYWdhaW46ICdQbGF5IEFnYWluJyxcbiAgcmV2aXZlOiAnUmV2aXZlICg1IFx1RDgzRFx1REM4RSknLFxuICByZXZpdmVfdXNlZDogJ1Jldml2ZSBVc2VkJyxcbiAgc2hhcmVfc2NvcmU6ICdTaGFyZSBTY29yZScsXG4gIGNvcGllZF9zaGFyZTogJ1Njb3JlIGNvcGllZCB0byBjbGlwYm9hcmQhJyxcbiAgZ2FtZV9vdmVyOiAnQ0FVR0hUIEJZIFRIRSBHVUFSRElBTiEnLFxuICBuZXdfcmVjb3JkOiAnTkVXIFJFQ09SRCEnLFxuICBzY29yZTogJ1Njb3JlJyxcbiAgYmVzdDogJ0Jlc3QnLFxuICBkaXN0YW5jZTogJ0Rpc3RhbmNlJyxcbiAgY29pbnM6ICdDb2lucycsXG4gIGRpYW1vbmRzOiAnRGlhbW9uZHMnLFxuICBjbG9zZTogJ0Nsb3NlJyxcbiAgY2hhcmFjdGVyczogJ0NoYXJhY3RlcnMnLFxuICB1cGdyYWRlczogJ1VwZ3JhZGVzJyxcbiAgZXF1aXA6ICdFcXVpcCcsXG4gIGVxdWlwcGVkOiAnRXF1aXBwZWQnLFxuICBidXk6ICdCdXknLFxuICBtYXhlZDogJ01BWCcsXG4gIGxldmVsOiAnTHYuJyxcbiAgY2xhaW06ICdDbGFpbScsXG4gIGNsYWltZWQ6ICdDbGFpbWVkJyxcbiAgZGF5OiAnRGF5JyxcbiAgY29tcGxldGVkOiAnQ29tcGxldGVkJyxcbiAgbm9fcnVuczogJ05vIHJ1bnMgcmVjb3JkZWQgeWV0LiBIaXQgUExBWSB0byBzZXQgeW91ciBmaXJzdCByZWNvcmQhJyxcbiAgbG9jYWxfdG9wXzEwOiAnTG9jYWwgVG9wIDEwIFJ1bnMnLFxuXG4gIC8vIFNldHRpbmdzXG4gIG11c2ljX3ZvbDogJ011c2ljIFZvbHVtZScsXG4gIHNmeF92b2w6ICdTRlggVm9sdW1lJyxcbiAgbXV0ZV9hbGw6ICdNdXRlIEF1ZGlvJyxcbiAgZ3JhcGhpY3M6ICdHcmFwaGljcyBRdWFsaXR5JyxcbiAgbG93OiAnTG93JyxcbiAgbWVkaXVtOiAnTWVkaXVtJyxcbiAgaGlnaDogJ0hpZ2gnLFxuICBjYW1lcmFfc2hha2U6ICdDYW1lcmEgU2hha2UnLFxuICBmdWxsc2NyZWVuOiAnRnVsbHNjcmVlbicsXG4gIHNlbnNpdGl2aXR5OiAnU3dpcGUgU2Vuc2l0aXZpdHknLFxuICBsYW5ndWFnZTogJ0xhbmd1YWdlJyxcbiAgcmVzZXRfcHJvZ3Jlc3M6ICdSZXNldCBQcm9ncmVzcycsXG4gIHJlc2V0X2NvbmZpcm06ICdUYXAgYWdhaW4gdG8gY29uZmlybSByZXNldCcsXG4gIG9uOiAnT04nLFxuICBvZmY6ICdPRkYnLFxuXG4gIC8vIENoYXJhY3RlcnNcbiAgY2hhcl9hbGV4OiAnQWxleCcsXG4gIGNoYXJfYWxleF9kZXNjOiAnRGVmYXVsdCBFeHBsb3JlcicsXG4gIGNoYXJfbWF5YTogJ01heWEnLFxuICBjaGFyX21heWFfZGVzYzogJ0p1bmdsZSBBZHZlbnR1cmVyJyxcbiAgY2hhcl9hcmp1bjogJ0FyanVuJyxcbiAgY2hhcl9hcmp1bl9kZXNjOiAnVGVtcGxlIEV4cGxvcmVyJyxcbiAgY2hhcl9zaGFkb3c6ICdTaGFkb3cnLFxuICBjaGFyX3NoYWRvd19kZXNjOiAnTXlzdGVyeSBSdW5uZXInLFxuICBjaGFyX2dvbGRlbl9ndWFyZGlhbjogJ0dvbGRlbiBHdWFyZGlhbicsXG4gIGNoYXJfZ29sZGVuX2d1YXJkaWFuX2Rlc2M6ICdMZWdlbmRhcnkgRXhwbG9yZXInLFxuICBjaGFyX2p1bmdsZV9raW5nOiAnSnVuZ2xlIEtpbmcnLFxuICBjaGFyX2p1bmdsZV9raW5nX2Rlc2M6ICdVbHRpbWF0ZSBFeHBsb3JlcicsXG5cbiAgLy8gVXBncmFkZXNcbiAgdXBnX21hZ25ldF9kdXJhdGlvbjogJ0NvaW4gTWFnbmV0IER1cmF0aW9uJyxcbiAgdXBnX3NoaWVsZF9zdHJlbmd0aDogJ1NoaWVsZCBTdHJlbmd0aCcsXG4gIHVwZ19tdWx0aXBsaWVyX2R1cmF0aW9uOiAnTXVsdGlwbGllciBEdXJhdGlvbicsXG4gIHVwZ19zdGFydF9ib29zdDogJ1N0YXJ0aW5nIFNwZWVkIEJvb3N0JyxcbiAgdXBnX2RvdWJsZV9jb2luX2R1cmF0aW9uOiAnRG91YmxlIENvaW4gRHVyYXRpb24nLFxuXG4gIC8vIEJpb21lc1xuICBiaW9tZV90cm9waWNhbF9qdW5nbGU6ICdUcm9waWNhbCBKdW5nbGUnLFxuICBiaW9tZV9hbmNpZW50X3RlbXBsZTogJ0FuY2llbnQgVGVtcGxlJyxcbiAgYmlvbWVfd2F0ZXJmYWxsX3ZhbGxleTogJ1dhdGVyZmFsbCBWYWxsZXknLFxuICBiaW9tZV9kYXJrX2NhdmU6ICdEYXJrIE15c3RlcnkgQ2F2ZScsXG4gIGJpb21lX2ZvcmdvdHRlbl9ydWluczogJ0ZvcmdvdHRlbiBSdWlucycsXG4gIGJpb21lX25pZ2h0X2p1bmdsZTogJ05pZ2h0IEp1bmdsZScsXG5cbiAgLy8gUG93ZXItdXBzXG4gIHB1X21hZ25ldDogJ0NvaW4gTWFnbmV0JyxcbiAgcHVfc2hpZWxkOiAnU2hpZWxkJyxcbiAgcHVfc3BlZWQ6ICdTcGVlZCBCb29zdCcsXG4gIHB1X2RvdWJsZV9jb2luczogJzJ4IENvaW5zJyxcbiAgcHVfbXVsdGlwbGllcjogJzJ4IFNjb3JlJyxcbiAgcHVfc3VwZXJfanVtcDogJ1N1cGVyIEp1bXAnLFxuXG4gIC8vIE1pc3Npb25zXG4gIG1fY29pbnNfMTAwOiAnQ29sbGVjdCAxMDAgQ29pbnMnLFxuICBtX2Rpc3RfNTAwOiAnUnVuIDUwMCBNZXRlcnMnLFxuICBtX2p1bXBfMjA6ICdKdW1wIG92ZXIgMjAgT2JzdGFjbGVzJyxcbiAgbV9zbGlkZV8xMDogJ1NsaWRlIHVuZGVyIDEwIE9ic3RhY2xlcycsXG4gIG1fZGlhbW9uZHNfNTogJ0NvbGxlY3QgNSBEaWFtb25kcycsXG4gIG1fc3Vydml2ZV8xODA6ICdTdXJ2aXZlIGZvciAzIE1pbnV0ZXMnLFxuICBtX3Njb3JlXzEwMDAwOiAnUmVhY2ggYSBTY29yZSBvZiAxMCwwMDAnLFxuICBtX3Bvd2VydXBzXzM6ICdBY3RpdmF0ZSAzIFBvd2VyLVVwcycsXG4gIG1fdW5sb2NrX2NoYXI6ICdVbmxvY2sgYSBOZXcgQ2hhcmFjdGVyJyxcblxuICAvLyBEYWlseSBSZXdhcmRzXG4gIGRheV8xX3Jld2FyZDogJzEwMCBDb2lucycsXG4gIGRheV8yX3Jld2FyZDogJzI1MCBDb2lucycsXG4gIGRheV8zX3Jld2FyZDogJzUgRGlhbW9uZHMnLFxuICBkYXlfNF9yZXdhcmQ6ICc1MDAgQ29pbnMnLFxuICBkYXlfNV9yZXdhcmQ6ICdNeXN0ZXJ5IFJld2FyZCcsXG4gIGRheV82X3Jld2FyZDogJzEsMDAwIENvaW5zJyxcbiAgZGF5XzdfcmV3YXJkOiAnUm95YWwgVHJlYXN1cmUnLFxuXG4gIC8vIENpbmVtYXRpYyBDYXB0aW9uc1xuICBjaW5fMTogJ0RlZXAgd2l0aGluIHRoZSB1bmNoYXJ0ZWQgZW1lcmFsZCBqdW5nbGUuLi4nLFxuICBjaW5fMjogJ0V4cGxvcmVyIEFsZXggYXBwcm9hY2hlcyB0aGUgZm9yZ290dGVuIFN1biBUZW1wbGUuJyxcbiAgY2luXzM6ICdJbnNpZGUgbGllcyB0aGUgbGVnZW5kYXJ5IEdvbGRlbiBTdW4gQXJ0aWZhY3QhJyxcbiAgY2luXzQ6ICdBbGV4IGNsYWltcyB0aGUgcmVsaWNcdTIwMTR0cmlnZ2VyaW5nIGFuIGFuY2llbnQgc2VhbCEnLFxuICBjaW5fNTogJ1RoZSBBbmNpZW50IFN0b25lIEd1YXJkaWFuIGF3YWtlbnMhJyxcbiAgY2luXzY6ICdSVU4hIEVzY2FwZSB0aGUgdGVtcGxlIGJlZm9yZSBpdCBjYXRjaGVzIHlvdSEnLFxuXG4gIC8vIFR1dG9yaWFsXG4gIHR1dF9sZWZ0OiAnTW92ZSBMRUZUOiBQcmVzcyBBIC8gTGVmdCBBcnJvdyBvciBTd2lwZSBMZWZ0JyxcbiAgdHV0X3JpZ2h0OiAnTW92ZSBSSUdIVDogUHJlc3MgRCAvIFJpZ2h0IEFycm93IG9yIFN3aXBlIFJpZ2h0JyxcbiAgdHV0X2p1bXA6ICdKVU1QIG92ZXIgb2JzdGFjbGVzOiBQcmVzcyBXIC8gVXAgLyBTcGFjZSBvciBTd2lwZSBVcCcsXG4gIHR1dF9zbGlkZTogJ1NMSURFIHVuZGVyIGJyYW5jaGVzOiBQcmVzcyBTIC8gRG93biBvciBTd2lwZSBEb3duJyxcbiAgdHV0X2NvaW5zOiAnQ29sbGVjdCBHb2xkIENvaW5zLCBCbHVlIERpYW1vbmRzICYgR2xvd2luZyBQb3dlci1VcHMhJyxcbiAgdHV0X2RvbmU6ICdHcmVhdCEgV2F0Y2ggb3V0IGZvciB0aGUgU3RvbmUgR3VhcmRpYW4hJyxcblxuICAvLyBUb2FzdHNcbiAgbmVhcl9taXNzOiAnQ0xPU0UgQ0FMTCEgKycsXG4gIG1pc3Npb25fZG9uZTogJ01JU1NJT04gQ09NUExFVEUhJyxcbiAgc2hpZWxkX3NhdmVkOiAnU0hJRUxEIFNBVkVEIFlPVSEnLFxuICBzdHVtYmxlX3dhcm46ICdHVUFSRElBTiBDTE9TSU5HIElOIScsXG5cbiAgLy8gSG93IHRvIFBsYXlcbiAgaG93dG9fZGVza3RvcDogJ0Rlc2t0b3A6IEEvRCBvciBMZWZ0L1JpZ2h0IHRvIHN3aXRjaCBsYW5lcyBcdTIwMjIgVy9VcC9TcGFjZSB0byBKdW1wIFx1MjAyMiBTL0Rvd24gdG8gU2xpZGUgXHUyMDIyIEVzYyB0byBQYXVzZScsXG4gIGhvd3RvX21vYmlsZTogJ01vYmlsZTogU3dpcGUgTGVmdC9SaWdodCB0byBjaGFuZ2UgbGFuZXMgXHUyMDIyIFN3aXBlIFVwIHRvIEp1bXAgXHUyMDIyIFN3aXBlIERvd24gdG8gU2xpZGUnLFxuICBob3d0b190aXBzOiAnRG9kZ2luZyBvYnN0YWNsZXMgY2xvc2VseSBncmFudHMgTmVhci1NaXNzIGJvbnVzIHBvaW50cyBhbmQgYnVpbGRzIHlvdXIgQ29tYm8hIEdyYWIgUG93ZXItVXBzIGxpa2UgQ29pbiBNYWduZXQsIFNoaWVsZCwgYW5kIFNwZWVkIEJvb3N0IHRvIHN1cnZpdmUgbG9uZ2VyLicsXG59O1xuXG5jb25zdCBISTogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgdGl0bGU6ICdcdTA5MUNcdTA5MDJcdTA5MTdcdTA5MzIgXHUwOTBGXHUwOTM4XHUwOTREXHUwOTE1XHUwOTQ3XHUwOTJBIDNEJyxcbiAgc3VidGl0bGU6ICdcdTA5MUNcdTA5M0VcdTA5MTdcdTA5NDNcdTA5MjQgXHUwOTJBXHUwOTI0XHUwOTREXHUwOTI1XHUwOTMwIFx1MDkxNVx1MDk0NyBcdTA5MzBcdTA5MTVcdTA5NERcdTA5MzdcdTA5MTUgXHUwOTM4XHUwOTQ3IFx1MDkyRFx1MDkzRVx1MDkxN1x1MDk0QicsXG4gIHBsYXk6ICdcdTA5MTZcdTA5NDdcdTA5MzJcdTA5NDdcdTA5MDInLFxuICBzaG9wOiAnXHUwOTI2XHUwOTQxXHUwOTE1XHUwOTNFXHUwOTI4JyxcbiAgZGFpbHk6ICdcdTA5MjZcdTA5NDhcdTA5MjhcdTA5M0ZcdTA5MTUnLFxuICBtaXNzaW9uczogJ1x1MDkyRVx1MDkzRlx1MDkzNlx1MDkyOCcsXG4gIGxlYWRlcmJvYXJkOiAnXHUwOTMyXHUwOTQwXHUwOTIxXHUwOTMwXHUwOTJDXHUwOTRCXHUwOTMwXHUwOTREXHUwOTIxJyxcbiAgc2V0dGluZ3M6ICdcdTA5MzhcdTA5NDdcdTA5MUZcdTA5M0ZcdTA5MDJcdTA5MTdcdTA5NERcdTA5MzgnLFxuICBob3d0bzogJ1x1MDkxNVx1MDk0OFx1MDkzOFx1MDk0NyBcdTA5MTZcdTA5NDdcdTA5MzJcdTA5NDdcdTA5MDInLFxuICBza2lwOiAnXHUwOTFCXHUwOTRCXHUwOTIxXHUwOTNDXHUwOTQ3XHUwOTAyJyxcbiAgc2tpcF90dXRvcmlhbDogJ1x1MDkxRlx1MDk0RFx1MDkyRlx1MDk0Mlx1MDkxRlx1MDk0Qlx1MDkzMFx1MDkzRlx1MDkyRlx1MDkzMiBcdTA5MUJcdTA5NEJcdTA5MjFcdTA5M0NcdTA5NDdcdTA5MDInLFxuICBwYXVzZTogJ1x1MDkzMFx1MDk0MVx1MDkxNVx1MDkzRSBcdTA5MzlcdTA5NDFcdTA5MDYnLFxuICByZXN1bWU6ICdcdTA5MUNcdTA5M0VcdTA5MzBcdTA5NDAgXHUwOTMwXHUwOTE2XHUwOTQ3XHUwOTAyJyxcbiAgcmVzdGFydDogJ1x1MDkyQlx1MDkzRlx1MDkzMCBcdTA5MzhcdTA5NDcgXHUwOTM2XHUwOTQxXHUwOTMwXHUwOTQyJyxcbiAgbWFpbl9tZW51OiAnXHUwOTJFXHUwOTQxXHUwOTE2XHUwOTREXHUwOTJGIFx1MDkyRVx1MDk0N1x1MDkyOFx1MDk0MicsXG4gIHBsYXlfYWdhaW46ICdcdTA5MkJcdTA5M0ZcdTA5MzAgXHUwOTM4XHUwOTQ3IFx1MDkxNlx1MDk0N1x1MDkzMlx1MDk0N1x1MDkwMicsXG4gIHJldml2ZTogJ1x1MDkyQVx1MDk0MVx1MDkyOFx1MDkzMFx1MDk0RFx1MDkxQ1x1MDk0MFx1MDkzNVx1MDkzRlx1MDkyNCAoNSBcdUQ4M0RcdURDOEUpJyxcbiAgcmV2aXZlX3VzZWQ6ICdcdTA5MDlcdTA5MkFcdTA5MkZcdTA5NEJcdTA5MTcgXHUwOTM5XHUwOTRCIFx1MDkxQVx1MDk0MVx1MDkxNVx1MDkzRScsXG4gIHNoYXJlX3Njb3JlOiAnXHUwOTM4XHUwOTREXHUwOTE1XHUwOTRCXHUwOTMwIFx1MDkzOFx1MDkzRVx1MDkxRFx1MDkzRSBcdTA5MTVcdTA5MzBcdTA5NDdcdTA5MDInLFxuICBjb3BpZWRfc2hhcmU6ICdcdTA5MzhcdTA5NERcdTA5MTVcdTA5NEJcdTA5MzAgXHUwOTE1XHUwOTQ5XHUwOTJBXHUwOTQwIFx1MDkzOVx1MDk0QiBcdTA5MTdcdTA5MkZcdTA5M0UhJyxcbiAgZ2FtZV9vdmVyOiAnXHUwOTMwXHUwOTE1XHUwOTREXHUwOTM3XHUwOTE1IFx1MDkyOFx1MDk0NyBcdTA5MkFcdTA5MTVcdTA5MjFcdTA5M0MgXHUwOTMyXHUwOTNGXHUwOTJGXHUwOTNFIScsXG4gIG5ld19yZWNvcmQ6ICdcdTA5MjhcdTA5MkZcdTA5M0UgXHUwOTMwXHUwOTNGXHUwOTE1XHUwOTQ5XHUwOTMwXHUwOTREXHUwOTIxIScsXG4gIHNjb3JlOiAnXHUwOTM4XHUwOTREXHUwOTE1XHUwOTRCXHUwOTMwJyxcbiAgYmVzdDogJ1x1MDkzOFx1MDkzMFx1MDk0RFx1MDkzNVx1MDkzNlx1MDk0RFx1MDkzMFx1MDk0N1x1MDkzN1x1MDk0RFx1MDkyMCcsXG4gIGRpc3RhbmNlOiAnXHUwOTI2XHUwOTQyXHUwOTMwXHUwOTQwJyxcbiAgY29pbnM6ICdcdTA5MzhcdTA5M0ZcdTA5MTVcdTA5NERcdTA5MTVcdTA5NDcnLFxuICBkaWFtb25kczogJ1x1MDkzOVx1MDk0MFx1MDkzMFx1MDk0NycsXG4gIGNsb3NlOiAnXHUwOTJDXHUwOTAyXHUwOTI2IFx1MDkxNVx1MDkzMFx1MDk0N1x1MDkwMicsXG4gIGNoYXJhY3RlcnM6ICdcdTA5MkFcdTA5M0VcdTA5MjRcdTA5NERcdTA5MzAnLFxuICB1cGdyYWRlczogJ1x1MDkwNVx1MDkyQVx1MDkxN1x1MDk0RFx1MDkzMFx1MDk0N1x1MDkyMScsXG4gIGVxdWlwOiAnXHUwOTFBXHUwOTQxXHUwOTI4XHUwOTQ3XHUwOTAyJyxcbiAgZXF1aXBwZWQ6ICdcdTA5MUFcdTA5NDFcdTA5MjhcdTA5M0UgXHUwOTM5XHUwOTQxXHUwOTA2JyxcbiAgYnV5OiAnXHUwOTE2XHUwOTMwXHUwOTQwXHUwOTI2XHUwOTQ3XHUwOTAyJyxcbiAgbWF4ZWQ6ICdcdTA5MkFcdTA5NDJcdTA5MzBcdTA5NERcdTA5MjMnLFxuICBsZXZlbDogJ1x1MDkzOFx1MDk0RFx1MDkyNFx1MDkzMCcsXG4gIGNsYWltOiAnXHUwOTJBXHUwOTREXHUwOTMwXHUwOTNFXHUwOTJBXHUwOTREXHUwOTI0IFx1MDkxNVx1MDkzMFx1MDk0N1x1MDkwMicsXG4gIGNsYWltZWQ6ICdcdTA5MkFcdTA5NERcdTA5MzBcdTA5M0VcdTA5MkFcdTA5NERcdTA5MjQnLFxuICBkYXk6ICdcdTA5MjZcdTA5M0ZcdTA5MjgnLFxuICBjb21wbGV0ZWQ6ICdcdTA5MkFcdTA5NDJcdTA5MzBcdTA5NERcdTA5MjMnLFxuICBub19ydW5zOiAnXHUwOTA1XHUwOTJEXHUwOTQwIFx1MDkxNVx1MDk0Qlx1MDkwOCBcdTA5MzBcdTA5M0ZcdTA5MTVcdTA5NDlcdTA5MzBcdTA5NERcdTA5MjEgXHUwOTI4XHUwOTM5XHUwOTQwXHUwOTAyIFx1MDkzOVx1MDk0OFx1MDk2NCBcdTA5MkFcdTA5MzlcdTA5MzJcdTA5M0UgXHUwOTMwXHUwOTNGXHUwOTE1XHUwOTQ5XHUwOTMwXHUwOTREXHUwOTIxIFx1MDkyQ1x1MDkyOFx1MDkzRVx1MDkyOFx1MDk0NyBcdTA5MTVcdTA5NDcgXHUwOTMyXHUwOTNGXHUwOTBGIFx1MDkxNlx1MDk0N1x1MDkzMlx1MDk0N1x1MDkwMiEnLFxuICBsb2NhbF90b3BfMTA6ICdcdTA5MzZcdTA5NDBcdTA5MzBcdTA5NERcdTA5MzcgMTAgXHUwOTM4XHUwOTREXHUwOTI1XHUwOTNFXHUwOTI4XHUwOTQwXHUwOTJGIFx1MDkzOFx1MDk0RFx1MDkxNVx1MDk0Qlx1MDkzMCcsXG5cbiAgbXVzaWNfdm9sOiAnXHUwOTM4XHUwOTAyXHUwOTE3XHUwOTQwXHUwOTI0IFx1MDkwNlx1MDkzNVx1MDkzRVx1MDkxQ1x1MDkzQycsXG4gIHNmeF92b2w6ICdcdTA5MjdcdTA5NERcdTA5MzVcdTA5MjhcdTA5M0YgXHUwOTJBXHUwOTREXHUwOTMwXHUwOTJEXHUwOTNFXHUwOTM1JyxcbiAgbXV0ZV9hbGw6ICdcdTA5MkVcdTA5NERcdTA5MkZcdTA5NDJcdTA5MUYgXHUwOTE1XHUwOTMwXHUwOTQ3XHUwOTAyJyxcbiAgZ3JhcGhpY3M6ICdcdTA5MTdcdTA5NERcdTA5MzBcdTA5M0VcdTA5MkJcdTA5M0ZcdTA5MTVcdTA5NERcdTA5MzggXHUwOTE3XHUwOTQxXHUwOTIzXHUwOTM1XHUwOTI0XHUwOTREXHUwOTI0XHUwOTNFJyxcbiAgbG93OiAnXHUwOTE1XHUwOTJFJyxcbiAgbWVkaXVtOiAnXHUwOTJFXHUwOTI3XHUwOTREXHUwOTJGXHUwOTJFJyxcbiAgaGlnaDogJ1x1MDkwOVx1MDkxQVx1MDk0RFx1MDkxQScsXG4gIGNhbWVyYV9zaGFrZTogJ1x1MDkxNVx1MDk0OFx1MDkyRVx1MDkzMFx1MDkzRSBcdTA5MzZcdTA5NDdcdTA5MTUnLFxuICBmdWxsc2NyZWVuOiAnXHUwOTJCXHUwOTQxXHUwOTMyXHUwOTM4XHUwOTREXHUwOTE1XHUwOTREXHUwOTMwXHUwOTQwXHUwOTI4JyxcbiAgc2Vuc2l0aXZpdHk6ICdcdTA5MzhcdTA5NERcdTA5MzVcdTA5M0VcdTA5MDdcdTA5MkEgXHUwOTM4XHUwOTAyXHUwOTM1XHUwOTQ3XHUwOTI2XHUwOTI4XHUwOTM2XHUwOTQwXHUwOTMyXHUwOTI0XHUwOTNFJyxcbiAgbGFuZ3VhZ2U6ICdcdTA5MkRcdTA5M0VcdTA5MzdcdTA5M0UnLFxuICByZXNldF9wcm9ncmVzczogJ1x1MDkyQVx1MDk0RFx1MDkzMFx1MDkxN1x1MDkyNFx1MDkzRiBcdTA5MzBcdTA5NDBcdTA5MzhcdTA5NDdcdTA5MUYgXHUwOTE1XHUwOTMwXHUwOTQ3XHUwOTAyJyxcbiAgcmVzZXRfY29uZmlybTogJ1x1MDkyQVx1MDk0MVx1MDkzN1x1MDk0RFx1MDkxRlx1MDkzRiBcdTA5MTVcdTA5NDcgXHUwOTMyXHUwOTNGXHUwOTBGIFx1MDkyQlx1MDkzRlx1MDkzMCBcdTA5MjZcdTA5MkNcdTA5M0VcdTA5MEZcdTA5MDEnLFxuICBvbjogJ1x1MDkxQVx1MDkzRVx1MDkzMlx1MDk0MicsXG4gIG9mZjogJ1x1MDkyQ1x1MDkwMlx1MDkyNicsXG5cbiAgY2hhcl9hbGV4OiAnXHUwOTBGXHUwOTMyXHUwOTQ3XHUwOTE1XHUwOTREXHUwOTM4JyxcbiAgY2hhcl9hbGV4X2Rlc2M6ICdcdTA5MkVcdTA5NDFcdTA5MTZcdTA5NERcdTA5MkYgXHUwOTE2XHUwOTRCXHUwOTFDXHUwOTE1XHUwOTMwXHUwOTREXHUwOTI0XHUwOTNFJyxcbiAgY2hhcl9tYXlhOiAnXHUwOTJFXHUwOTNFXHUwOTJGXHUwOTNFJyxcbiAgY2hhcl9tYXlhX2Rlc2M6ICdcdTA5MUNcdTA5MDJcdTA5MTdcdTA5MzIgXHUwOTM4XHUwOTNFXHUwOTM5XHUwOTM4XHUwOTQwJyxcbiAgY2hhcl9hcmp1bjogJ1x1MDkwNVx1MDkzMFx1MDk0RFx1MDkxQ1x1MDk0MVx1MDkyOCcsXG4gIGNoYXJfYXJqdW5fZGVzYzogJ1x1MDkyRVx1MDkwMlx1MDkyNlx1MDkzRlx1MDkzMCBcdTA5MTZcdTA5NEJcdTA5MUNcdTA5MTVcdTA5MzBcdTA5NERcdTA5MjRcdTA5M0UnLFxuICBjaGFyX3NoYWRvdzogJ1x1MDkzNlx1MDk0OFx1MDkyMVx1MDk0QicsXG4gIGNoYXJfc2hhZG93X2Rlc2M6ICdcdTA5MzBcdTA5MzlcdTA5MzhcdTA5NERcdTA5MkZcdTA5MkVcdTA5MkYgXHUwOTI3XHUwOTNFXHUwOTM1XHUwOTE1JyxcbiAgY2hhcl9nb2xkZW5fZ3VhcmRpYW46ICdcdTA5MzhcdTA5NERcdTA5MzVcdTA5MzBcdTA5NERcdTA5MjMgXHUwOTMwXHUwOTE1XHUwOTREXHUwOTM3XHUwOTE1JyxcbiAgY2hhcl9nb2xkZW5fZ3VhcmRpYW5fZGVzYzogJ1x1MDkyRVx1MDkzOVx1MDkzRVx1MDkyOCBcdTA5MkFcdTA5M0VcdTA5MjRcdTA5NERcdTA5MzAnLFxuICBjaGFyX2p1bmdsZV9raW5nOiAnXHUwOTFDXHUwOTAyXHUwOTE3XHUwOTMyIFx1MDkxNVx1MDkzRlx1MDkwMlx1MDkxNycsXG4gIGNoYXJfanVuZ2xlX2tpbmdfZGVzYzogJ1x1MDkzOFx1MDkzMFx1MDk0RFx1MDkzNVx1MDk0Qlx1MDkxQVx1MDk0RFx1MDkxQSBcdTA5MkFcdTA5M0VcdTA5MjRcdTA5NERcdTA5MzAnLFxuXG4gIHVwZ19tYWduZXRfZHVyYXRpb246ICdcdTA5MTVcdTA5NDlcdTA5MDdcdTA5MjggXHUwOTJFXHUwOTQ4XHUwOTE3XHUwOTREXHUwOTI4XHUwOTQ3XHUwOTFGIFx1MDkzOFx1MDkyRVx1MDkyRicsXG4gIHVwZ19zaGllbGRfc3RyZW5ndGg6ICdcdTA5MzZcdTA5NDBcdTA5MzJcdTA5NERcdTA5MjEgXHUwOTM2XHUwOTE1XHUwOTREXHUwOTI0XHUwOTNGJyxcbiAgdXBnX211bHRpcGxpZXJfZHVyYXRpb246ICdcdTA5MzhcdTA5NERcdTA5MTVcdTA5NEJcdTA5MzAgXHUwOTE3XHUwOTQxXHUwOTIzXHUwOTE1IFx1MDkzOFx1MDkyRVx1MDkyRicsXG4gIHVwZ19zdGFydF9ib29zdDogJ1x1MDkyQVx1MDk0RFx1MDkzMFx1MDkzRVx1MDkzMFx1MDkwMlx1MDkyRFx1MDkzRlx1MDkxNSBcdTA5MzhcdTA5NERcdTA5MkFcdTA5NDBcdTA5MjEgXHUwOTJDXHUwOTQyXHUwOTM4XHUwOTREXHUwOTFGJyxcbiAgdXBnX2RvdWJsZV9jb2luX2R1cmF0aW9uOiAnXHUwOTIxXHUwOTJDXHUwOTMyIFx1MDkxNVx1MDk0OVx1MDkwN1x1MDkyOCBcdTA5MzhcdTA5MkVcdTA5MkYnLFxuXG4gIGJpb21lX3Ryb3BpY2FsX2p1bmdsZTogJ1x1MDkwOVx1MDkzN1x1MDk0RFx1MDkyM1x1MDkxNVx1MDkxRlx1MDkzRlx1MDkyQ1x1MDkwMlx1MDkyN1x1MDk0MFx1MDkyRiBcdTA5MUNcdTA5MDJcdTA5MTdcdTA5MzInLFxuICBiaW9tZV9hbmNpZW50X3RlbXBsZTogJ1x1MDkyQVx1MDk0RFx1MDkzMFx1MDkzRVx1MDkxQVx1MDk0MFx1MDkyOCBcdTA5MkVcdTA5MDJcdTA5MjZcdTA5M0ZcdTA5MzAnLFxuICBiaW9tZV93YXRlcmZhbGxfdmFsbGV5OiAnXHUwOTFEXHUwOTMwXHUwOTI4XHUwOTNFIFx1MDkxOFx1MDkzRVx1MDkxRlx1MDk0MCcsXG4gIGJpb21lX2RhcmtfY2F2ZTogJ1x1MDkzMFx1MDkzOVx1MDkzOFx1MDk0RFx1MDkyRlx1MDkyRVx1MDkyRiBcdTA5MTdcdTA5NDFcdTA5MkJcdTA5M0UnLFxuICBiaW9tZV9mb3Jnb3R0ZW5fcnVpbnM6ICdcdTA5MkRcdTA5NDJcdTA5MzJcdTA5NDcgXHUwOTM5XHUwOTQxXHUwOTBGIFx1MDkxNlx1MDkwMlx1MDkyMVx1MDkzOVx1MDkzMCcsXG4gIGJpb21lX25pZ2h0X2p1bmdsZTogJ1x1MDkzMFx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDkzRiBcdTA5MUNcdTA5MDJcdTA5MTdcdTA5MzInLFxuXG4gIHB1X21hZ25ldDogJ1x1MDkxNVx1MDk0OVx1MDkwN1x1MDkyOCBcdTA5MkVcdTA5NDhcdTA5MTdcdTA5NERcdTA5MjhcdTA5NDdcdTA5MUYnLFxuICBwdV9zaGllbGQ6ICdcdTA5MzBcdTA5MTVcdTA5NERcdTA5MzdcdTA5M0UgXHUwOTE1XHUwOTM1XHUwOTFBJyxcbiAgcHVfc3BlZWQ6ICdcdTA5MzhcdTA5NERcdTA5MkFcdTA5NDBcdTA5MjEgXHUwOTJDXHUwOTQyXHUwOTM4XHUwOTREXHUwOTFGJyxcbiAgcHVfZG91YmxlX2NvaW5zOiAnMnggXHUwOTM4XHUwOTNGXHUwOTE1XHUwOTREXHUwOTE1XHUwOTQ3JyxcbiAgcHVfbXVsdGlwbGllcjogJzJ4IFx1MDkzOFx1MDk0RFx1MDkxNVx1MDk0Qlx1MDkzMCcsXG4gIHB1X3N1cGVyX2p1bXA6ICdcdTA5MzhcdTA5NDFcdTA5MkFcdTA5MzAgXHUwOTFDXHUwOTAyXHUwOTJBJyxcblxuICBtX2NvaW5zXzEwMDogJzEwMCBcdTA5MzhcdTA5M0ZcdTA5MTVcdTA5NERcdTA5MTVcdTA5NDcgXHUwOTA3XHUwOTE1XHUwOTFGXHUwOTREXHUwOTIwXHUwOTNFIFx1MDkxNVx1MDkzMFx1MDk0N1x1MDkwMicsXG4gIG1fZGlzdF81MDA6ICc1MDAgXHUwOTJFXHUwOTQwXHUwOTFGXHUwOTMwIFx1MDkyNlx1MDk0Q1x1MDkyMVx1MDkzQ1x1MDk0N1x1MDkwMicsXG4gIG1fanVtcF8yMDogJzIwIFx1MDkyQ1x1MDkzRVx1MDkyN1x1MDkzRVx1MDkxM1x1MDkwMiBcdTA5MkFcdTA5MzAgXHUwOTE1XHUwOTQyXHUwOTI2XHUwOTQ3XHUwOTAyJyxcbiAgbV9zbGlkZV8xMDogJzEwIFx1MDkyQ1x1MDkzRVx1MDkyN1x1MDkzRVx1MDkxM1x1MDkwMiBcdTA5MTVcdTA5NDcgXHUwOTI4XHUwOTQwXHUwOTFBXHUwOTQ3IFx1MDkzOFx1MDk0RFx1MDkzMlx1MDkzRVx1MDkwN1x1MDkyMSBcdTA5MTVcdTA5MzBcdTA5NDdcdTA5MDInLFxuICBtX2RpYW1vbmRzXzU6ICc1IFx1MDkzOVx1MDk0MFx1MDkzMFx1MDk0NyBcdTA5MDdcdTA5MTVcdTA5MUZcdTA5NERcdTA5MjBcdTA5M0UgXHUwOTE1XHUwOTMwXHUwOTQ3XHUwOTAyJyxcbiAgbV9zdXJ2aXZlXzE4MDogJzMgXHUwOTJFXHUwOTNGXHUwOTI4XHUwOTFGIFx1MDkxQ1x1MDk0MFx1MDkzNVx1MDkzRlx1MDkyNCBcdTA5MzBcdTA5MzlcdTA5NDdcdTA5MDInLFxuICBtX3Njb3JlXzEwMDAwOiAnMTAsMDAwIFx1MDkzOFx1MDk0RFx1MDkxNVx1MDk0Qlx1MDkzMCBcdTA5MjRcdTA5MTUgXHUwOTJBXHUwOTM5XHUwOTQxXHUwOTAxXHUwOTFBXHUwOTQ3XHUwOTAyJyxcbiAgbV9wb3dlcnVwc18zOiAnMyBcdTA5MkFcdTA5M0VcdTA5MzVcdTA5MzAtXHUwOTA1XHUwOTJBIFx1MDkwOVx1MDkyQVx1MDkyRlx1MDk0Qlx1MDkxNyBcdTA5MTVcdTA5MzBcdTA5NDdcdTA5MDInLFxuICBtX3VubG9ja19jaGFyOiAnXHUwOTI4XHUwOTJGXHUwOTNFIFx1MDkyQVx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMCBcdTA5MDVcdTA5MjhcdTA5MzJcdTA5NDlcdTA5MTUgXHUwOTE1XHUwOTMwXHUwOTQ3XHUwOTAyJyxcblxuICBkYXlfMV9yZXdhcmQ6ICcxMDAgXHUwOTM4XHUwOTNGXHUwOTE1XHUwOTREXHUwOTE1XHUwOTQ3JyxcbiAgZGF5XzJfcmV3YXJkOiAnMjUwIFx1MDkzOFx1MDkzRlx1MDkxNVx1MDk0RFx1MDkxNVx1MDk0NycsXG4gIGRheV8zX3Jld2FyZDogJzUgXHUwOTM5XHUwOTQwXHUwOTMwXHUwOTQ3JyxcbiAgZGF5XzRfcmV3YXJkOiAnNTAwIFx1MDkzOFx1MDkzRlx1MDkxNVx1MDk0RFx1MDkxNVx1MDk0NycsXG4gIGRheV81X3Jld2FyZDogJ1x1MDkzMFx1MDkzOVx1MDkzOFx1MDk0RFx1MDkyRiBcdTA5MDdcdTA5MjhcdTA5M0VcdTA5MkUnLFxuICBkYXlfNl9yZXdhcmQ6ICcxLDAwMCBcdTA5MzhcdTA5M0ZcdTA5MTVcdTA5NERcdTA5MTVcdTA5NDcnLFxuICBkYXlfN19yZXdhcmQ6ICdcdTA5MzZcdTA5M0VcdTA5MzlcdTA5NDAgXHUwOTE2XHUwOTFDXHUwOTNFXHUwOTI4XHUwOTNFJyxcblxuICBjaW5fMTogJ1x1MDkxOFx1MDkyOFx1MDk0NyBcdTA5MzBcdTA5MzlcdTA5MzhcdTA5NERcdTA5MkZcdTA5MkVcdTA5MkYgXHUwOTM5XHUwOTMwXHUwOTQ3IFx1MDkxQ1x1MDkwMlx1MDkxN1x1MDkzMiBcdTA5MTVcdTA5NDcgXHUwOTJEXHUwOTQwXHUwOTI0XHUwOTMwLi4uJyxcbiAgY2luXzI6ICdcdTA5MEZcdTA5MzJcdTA5NDdcdTA5MTVcdTA5NERcdTA5MzggXHUwOTJBXHUwOTREXHUwOTMwXHUwOTNFXHUwOTFBXHUwOTQwXHUwOTI4IFx1MDkzOFx1MDk0Mlx1MDkzMFx1MDk0RFx1MDkyRiBcdTA5MkVcdTA5MDJcdTA5MjZcdTA5M0ZcdTA5MzAgXHUwOTE1XHUwOTQwIFx1MDkxM1x1MDkzMCBcdTA5MkNcdTA5MjJcdTA5M0NcdTA5MjRcdTA5M0UgXHUwOTM5XHUwOTQ4XHUwOTY0JyxcbiAgY2luXzM6ICdcdTA5MDVcdTA5MDJcdTA5MjZcdTA5MzAgXHUwOTFBXHUwOTJFXHUwOTE1XHUwOTI0XHUwOTNFIFx1MDkzOVx1MDk0MVx1MDkwNiBcdTA5MzhcdTA5NERcdTA5MzVcdTA5MzBcdTA5NERcdTA5MjMgXHUwOTM4XHUwOTQyXHUwOTMwXHUwOTREXHUwOTJGIFx1MDkwNVx1MDkzNVx1MDkzNlx1MDk0N1x1MDkzNyBcdTA5MzlcdTA5NDghJyxcbiAgY2luXzQ6ICdcdTA5MEZcdTA5MzJcdTA5NDdcdTA5MTVcdTA5NERcdTA5MzggXHUwOTA1XHUwOTM1XHUwOTM2XHUwOTQ3XHUwOTM3IFx1MDkwOVx1MDkyMFx1MDkzRVx1MDkyNFx1MDkzRSBcdTA5MzlcdTA5NDhcdTIwMTRcdTA5MkFcdTA5NERcdTA5MzBcdTA5M0VcdTA5MUFcdTA5NDBcdTA5MjggXHUwOTFDXHUwOTNFXHUwOTMyIFx1MDkxQ1x1MDkzRVx1MDkxNyBcdTA5MDlcdTA5MjBcdTA5MjRcdTA5M0UgXHUwOTM5XHUwOTQ4IScsXG4gIGNpbl81OiAnXHUwOTM1XHUwOTNGXHUwOTM2XHUwOTNFXHUwOTMyIFx1MDkyQVx1MDkyNFx1MDk0RFx1MDkyNVx1MDkzMCBcdTA5MTVcdTA5M0UgXHUwOTMwXHUwOTE1XHUwOTREXHUwOTM3XHUwOTE1IFx1MDkxQ1x1MDkzRVx1MDkxNyBcdTA5MDlcdTA5MjBcdTA5M0UgXHUwOTM5XHUwOTQ4IScsXG4gIGNpbl82OiAnXHUwOTJEXHUwOTNFXHUwOTE3XHUwOTRCISBcdTA5MzBcdTA5MTVcdTA5NERcdTA5MzdcdTA5MTUgXHUwOTM4XHUwOTQ3IFx1MDkyQVx1MDkzOVx1MDkzMlx1MDk0NyBcdTA5MUNcdTA5MDJcdTA5MTdcdTA5MzIgXHUwOTM4XHUwOTQ3IFx1MDkyQ1x1MDkzRVx1MDkzOVx1MDkzMCBcdTA5MjhcdTA5M0ZcdTA5MTVcdTA5MzJcdTA5NEIhJyxcblxuICB0dXRfbGVmdDogJ1x1MDkyQ1x1MDkzRVx1MDkwRlx1MDkwMSBcdTA5MUNcdTA5M0VcdTA5MEZcdTA5MDE6IEEgLyBcdTA5MkNcdTA5M0VcdTA5MkZcdTA5M0VcdTA5MDEgXHUwOTI0XHUwOTQwXHUwOTMwIFx1MDkyNlx1MDkyQ1x1MDkzRVx1MDkwRlx1MDkwMSBcdTA5MkZcdTA5M0UgXHUwOTJDXHUwOTNFXHUwOTBGXHUwOTAxIFx1MDkzOFx1MDk0RFx1MDkzNVx1MDkzRVx1MDkwN1x1MDkyQSBcdTA5MTVcdTA5MzBcdTA5NDdcdTA5MDInLFxuICB0dXRfcmlnaHQ6ICdcdTA5MjZcdTA5M0VcdTA5MEZcdTA5MDEgXHUwOTFDXHUwOTNFXHUwOTBGXHUwOTAxOiBEIC8gXHUwOTI2XHUwOTNFXHUwOTJGXHUwOTNFXHUwOTAxIFx1MDkyNFx1MDk0MFx1MDkzMCBcdTA5MjZcdTA5MkNcdTA5M0VcdTA5MEZcdTA5MDEgXHUwOTJGXHUwOTNFIFx1MDkyNlx1MDkzRVx1MDkwRlx1MDkwMSBcdTA5MzhcdTA5NERcdTA5MzVcdTA5M0VcdTA5MDdcdTA5MkEgXHUwOTE1XHUwOTMwXHUwOTQ3XHUwOTAyJyxcbiAgdHV0X2p1bXA6ICdcdTA5MTVcdTA5NDJcdTA5MjZcdTA5NDdcdTA5MDI6IFcgLyBcdTA5MEFcdTA5MkFcdTA5MzAgLyBTcGFjZSBcdTA5MjZcdTA5MkNcdTA5M0VcdTA5MEZcdTA5MDEgXHUwOTJGXHUwOTNFIFx1MDkwQVx1MDkyQVx1MDkzMCBcdTA5MzhcdTA5NERcdTA5MzVcdTA5M0VcdTA5MDdcdTA5MkEgXHUwOTE1XHUwOTMwXHUwOTQ3XHUwOTAyJyxcbiAgdHV0X3NsaWRlOiAnXHUwOTM4XHUwOTREXHUwOTMyXHUwOTNFXHUwOTA3XHUwOTIxIFx1MDkxNVx1MDkzMFx1MDk0N1x1MDkwMjogUyAvIFx1MDkyOFx1MDk0MFx1MDkxQVx1MDk0NyBcdTA5MjZcdTA5MkNcdTA5M0VcdTA5MEZcdTA5MDEgXHUwOTJGXHUwOTNFIFx1MDkyOFx1MDk0MFx1MDkxQVx1MDk0NyBcdTA5MzhcdTA5NERcdTA5MzVcdTA5M0VcdTA5MDdcdTA5MkEgXHUwOTE1XHUwOTMwXHUwOTQ3XHUwOTAyJyxcbiAgdHV0X2NvaW5zOiAnXHUwOTM4XHUwOTRCXHUwOTI4XHUwOTQ3IFx1MDkxNVx1MDk0NyBcdTA5MzhcdTA5M0ZcdTA5MTVcdTA5NERcdTA5MTVcdTA5NDcsIFx1MDkzOVx1MDk0MFx1MDkzMFx1MDk0NyBcdTA5MTRcdTA5MzAgXHUwOTJBXHUwOTNFXHUwOTM1XHUwOTMwLVx1MDkwNVx1MDkyQSBcdTA5MDdcdTA5MTVcdTA5MUZcdTA5NERcdTA5MjBcdTA5M0UgXHUwOTE1XHUwOTMwXHUwOTQ3XHUwOTAyIScsXG4gIHR1dF9kb25lOiAnXHUwOTJDXHUwOTIyXHUwOTNDXHUwOTNGXHUwOTJGXHUwOTNFISBcdTA5MDVcdTA5MkMgXHUwOTJBXHUwOTI0XHUwOTREXHUwOTI1XHUwOTMwIFx1MDkxNVx1MDk0NyBcdTA5MzBcdTA5MTVcdTA5NERcdTA5MzdcdTA5MTUgXHUwOTM4XHUwOTQ3IFx1MDkyQ1x1MDkxQVx1MDkxNVx1MDkzMCBcdTA5MkRcdTA5M0VcdTA5MTdcdTA5NEIhJyxcblxuICBuZWFyX21pc3M6ICdcdTA5MkNcdTA5M0VcdTA5MzItXHUwOTJDXHUwOTNFXHUwOTMyIFx1MDkyQ1x1MDkxQVx1MDk0NyEgKycsXG4gIG1pc3Npb25fZG9uZTogJ1x1MDkyRVx1MDkzRlx1MDkzNlx1MDkyOCBcdTA5MkFcdTA5NDJcdTA5MzBcdTA5NERcdTA5MjMhJyxcbiAgc2hpZWxkX3NhdmVkOiAnXHUwOTE1XHUwOTM1XHUwOTFBIFx1MDkyOFx1MDk0NyBcdTA5MkNcdTA5MUFcdTA5M0VcdTA5MkZcdTA5M0UhJyxcbiAgc3R1bWJsZV93YXJuOiAnXHUwOTMwXHUwOTE1XHUwOTREXHUwOTM3XHUwOTE1IFx1MDkxNVx1MDkzMFx1MDk0MFx1MDkyQyBcdTA5MDYgXHUwOTMwXHUwOTM5XHUwOTNFIFx1MDkzOVx1MDk0OCEnLFxuXG4gIGhvd3RvX2Rlc2t0b3A6ICdcdTA5MjFcdTA5NDdcdTA5MzhcdTA5NERcdTA5MTVcdTA5MUZcdTA5NDlcdTA5MkE6IEEvRCBcdTA5MkZcdTA5M0UgXHUwOTI0XHUwOTQwXHUwOTMwIFx1MDkzOFx1MDk0NyBcdTA5MzJcdTA5NDdcdTA5MjggXHUwOTJDXHUwOTI2XHUwOTMyXHUwOTQ3XHUwOTAyIFx1MjAyMiBXL1VwL1NwYWNlIFx1MDkzOFx1MDk0NyBcdTA5MTVcdTA5NDJcdTA5MjZcdTA5NDdcdTA5MDIgXHUyMDIyIFMvRG93biBcdTA5MzhcdTA5NDcgXHUwOTM4XHUwOTREXHUwOTMyXHUwOTNFXHUwOTA3XHUwOTIxIFx1MDkxNVx1MDkzMFx1MDk0N1x1MDkwMiBcdTIwMjIgRXNjIFx1MDkzOFx1MDk0NyBcdTA5MzBcdTA5NEJcdTA5MTVcdTA5NDdcdTA5MDInLFxuICBob3d0b19tb2JpbGU6ICdcdTA5MkVcdTA5NEJcdTA5MkNcdTA5M0VcdTA5MDdcdTA5MzI6IFx1MDkyQ1x1MDkzRVx1MDkwRlx1MDkwMS9cdTA5MjZcdTA5M0VcdTA5MEZcdTA5MDEgXHUwOTM4XHUwOTREXHUwOTM1XHUwOTNFXHUwOTA3XHUwOTJBIFx1MDkzOFx1MDk0NyBcdTA5MzJcdTA5NDdcdTA5MjggXHUwOTJDXHUwOTI2XHUwOTMyXHUwOTQ3XHUwOTAyIFx1MjAyMiBcdTA5MEFcdTA5MkFcdTA5MzAgXHUwOTM4XHUwOTREXHUwOTM1XHUwOTNFXHUwOTA3XHUwOTJBIFx1MDkzOFx1MDk0NyBcdTA5MTVcdTA5NDJcdTA5MjZcdTA5NDdcdTA5MDIgXHUyMDIyIFx1MDkyOFx1MDk0MFx1MDkxQVx1MDk0NyBcdTA5MzhcdTA5NERcdTA5MzVcdTA5M0VcdTA5MDdcdTA5MkEgXHUwOTM4XHUwOTQ3IFx1MDkzOFx1MDk0RFx1MDkzMlx1MDkzRVx1MDkwN1x1MDkyMSBcdTA5MTVcdTA5MzBcdTA5NDdcdTA5MDInLFxuICBob3d0b190aXBzOiAnXHUwOTJDXHUwOTNFXHUwOTI3XHUwOTNFXHUwOTEzXHUwOTAyIFx1MDkxNVx1MDk0NyBcdTA5MTVcdTA5MzBcdTA5NDBcdTA5MkMgXHUwOTM4XHUwOTQ3IFx1MDkyOFx1MDkzRlx1MDkxNVx1MDkzMlx1MDkyOFx1MDk0NyBcdTA5MkFcdTA5MzAgXHUwOTJDXHUwOTRCXHUwOTI4XHUwOTM4IFx1MDkwNVx1MDkwMlx1MDkxNSBcdTA5MkVcdTA5M0ZcdTA5MzJcdTA5MjRcdTA5NDcgXHUwOTM5XHUwOTQ4XHUwOTAyISBcdTA5MkVcdTA5NDhcdTA5MTdcdTA5NERcdTA5MjhcdTA5NDdcdTA5MUYsIFx1MDkzNlx1MDk0MFx1MDkzMlx1MDk0RFx1MDkyMSBcdTA5MTRcdTA5MzAgXHUwOTM4XHUwOTREXHUwOTJBXHUwOTQwXHUwOTIxIFx1MDkyQ1x1MDk0Mlx1MDkzOFx1MDk0RFx1MDkxRiBcdTA5MTVcdTA5M0UgXHUwOTA5XHUwOTJBXHUwOTJGXHUwOTRCXHUwOTE3IFx1MDkxNVx1MDkzMFx1MDk0N1x1MDkwMlx1MDk2NCcsXG59O1xuXG5sZXQgY3VycmVudExhbmc6IExhbmd1YWdlID0gJ2VuJztcblxuZXhwb3J0IGZ1bmN0aW9uIHNldExhbmd1YWdlKGxhbmc6IExhbmd1YWdlKTogdm9pZCB7XG4gIGN1cnJlbnRMYW5nID0gbGFuZztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldExhbmd1YWdlKCk6IExhbmd1YWdlIHtcbiAgcmV0dXJuIGN1cnJlbnRMYW5nO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdChrZXk6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGRpY3QgPSBjdXJyZW50TGFuZyA9PT0gJ2hpJyA/IEhJIDogRU47XG4gIHJldHVybiBkaWN0W2tleV0gPz8gRU5ba2V5XSA/PyBrZXk7XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHsgR0xURkxvYWRlciB9IGZyb20gJ3RocmVlL2FkZG9ucy9sb2FkZXJzL0dMVEZMb2FkZXIuanMnO1xuaW1wb3J0IHtcbiAgQklPTUVfT1JERVIsXG4gIEJpb21lSWQsXG4gIENvbGxlY3RpYmxlVHlwZSxcbiAgR3JhcGhpY3NRdWFsaXR5LFxuICBMQU5FX1BPU0lUSU9OUyxcbiAgT2JzdGFjbGVUeXBlLFxuICBQb3dlclVwVHlwZSxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHsgU2NlbmVyeUZhY3RvcnkgfSBmcm9tICcuL1NjZW5lcnlGYWN0b3J5JztcblxuZXhwb3J0IGludGVyZmFjZSBCaW9tZVBhbGV0dGUge1xuICBza3lUb3A6IG51bWJlcjtcbiAgc2t5TWlkOiBudW1iZXI7XG4gIHNreUhvcml6b246IG51bWJlcjtcbiAgc3VuSW50ZW5zaXR5OiBudW1iZXI7XG4gIGZvZzogbnVtYmVyO1xuICBmb2dOZWFyOiBudW1iZXI7XG4gIGZvZ0ZhcjogbnVtYmVyO1xuICBkaXJDb2xvcjogbnVtYmVyO1xuICBkaXJJbnRlbnNpdHk6IG51bWJlcjtcbiAgaGVtaVNreTogbnVtYmVyO1xuICBoZW1pR3JvdW5kOiBudW1iZXI7XG4gIGhlbWlJbnRlbnNpdHk6IG51bWJlcjtcbiAgcGF0aEtpbmQ6ICdqdW5nbGUnIHwgJ3RlbXBsZScgfCAnd29vZCcgfCAnY2F2ZSc7XG4gIHNob3dTdW5SYXlzOiBib29sZWFuO1xuICBzaG93QnV0dGVyZmxpZXM6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjb25zdCBCSU9NRV9QQUxFVFRFUzogUmVjb3JkPEJpb21lSWQsIEJpb21lUGFsZXR0ZT4gPSB7XG4gIHRyb3BpY2FsX2p1bmdsZToge1xuICAgIHNreVRvcDogMHgyNjg3Y2YsXG4gICAgc2t5TWlkOiAweDc2Y2RlNixcbiAgICBza3lIb3Jpem9uOiAweGZmZGZhMixcbiAgICBzdW5JbnRlbnNpdHk6IDEuMDUsXG4gICAgZm9nOiAweDliZDZiZSxcbiAgICBmb2dOZWFyOiAzMCxcbiAgICBmb2dGYXI6IDEzMixcbiAgICBkaXJDb2xvcjogMHhmZmU4YjMsXG4gICAgZGlySW50ZW5zaXR5OiAzLjEsXG4gICAgaGVtaVNreTogMHg5Y2U4ZmYsXG4gICAgaGVtaUdyb3VuZDogMHgyZDVlMmUsXG4gICAgaGVtaUludGVuc2l0eTogMS41LFxuICAgIHBhdGhLaW5kOiAnanVuZ2xlJyxcbiAgICBzaG93U3VuUmF5czogdHJ1ZSxcbiAgICBzaG93QnV0dGVyZmxpZXM6IHRydWUsXG4gIH0sXG4gIGFuY2llbnRfdGVtcGxlOiB7XG4gICAgc2t5VG9wOiAweDZlNWM3OCxcbiAgICBza3lNaWQ6IDB4ZDk5YjUyLFxuICAgIHNreUhvcml6b246IDB4ZmZkNTg0LFxuICAgIHN1bkludGVuc2l0eTogMS4yNSxcbiAgICBmb2c6IDB4ZDFhMzY2LFxuICAgIGZvZ05lYXI6IDI4LFxuICAgIGZvZ0ZhcjogMTIyLFxuICAgIGRpckNvbG9yOiAweGZmY2Y3ZCxcbiAgICBkaXJJbnRlbnNpdHk6IDMuMyxcbiAgICBoZW1pU2t5OiAweGZmZTRiMyxcbiAgICBoZW1pR3JvdW5kOiAweDRkM2EyMixcbiAgICBoZW1pSW50ZW5zaXR5OiAxLjQsXG4gICAgcGF0aEtpbmQ6ICd0ZW1wbGUnLFxuICAgIHNob3dTdW5SYXlzOiB0cnVlLFxuICAgIHNob3dCdXR0ZXJmbGllczogdHJ1ZSxcbiAgfSxcbiAgd2F0ZXJmYWxsX3ZhbGxleToge1xuICAgIHNreVRvcDogMHgxZTdlYzQsXG4gICAgc2t5TWlkOiAweDYyYzRlOCxcbiAgICBza3lIb3Jpem9uOiAweGNmZjVmMCxcbiAgICBzdW5JbnRlbnNpdHk6IDAuOTUsXG4gICAgZm9nOiAweDk1ZGZlNixcbiAgICBmb2dOZWFyOiAzMixcbiAgICBmb2dGYXI6IDEzNixcbiAgICBkaXJDb2xvcjogMHhmZmY4ZTYsXG4gICAgZGlySW50ZW5zaXR5OiAzLjEsXG4gICAgaGVtaVNreTogMHhiMmYyZmYsXG4gICAgaGVtaUdyb3VuZDogMHgxZTVjNWUsXG4gICAgaGVtaUludGVuc2l0eTogMS41NSxcbiAgICBwYXRoS2luZDogJ3dvb2QnLFxuICAgIHNob3dTdW5SYXlzOiB0cnVlLFxuICAgIHNob3dCdXR0ZXJmbGllczogdHJ1ZSxcbiAgfSxcbiAgZGFya19jYXZlOiB7XG4gICAgc2t5VG9wOiAweDBmMWEyNixcbiAgICBza3lNaWQ6IDB4MTgyODM4LFxuICAgIHNreUhvcml6b246IDB4MWUzMjQ1LFxuICAgIHN1bkludGVuc2l0eTogMC4wLFxuICAgIGZvZzogMHgxYTJjM2QsXG4gICAgZm9nTmVhcjogMjIsXG4gICAgZm9nRmFyOiAxMDAsXG4gICAgZGlyQ29sb3I6IDB4OGNlMmZmLFxuICAgIGRpckludGVuc2l0eTogMi4wLFxuICAgIGhlbWlTa3k6IDB4NWFiMGQ2LFxuICAgIGhlbWlHcm91bmQ6IDB4MjAyYjM4LFxuICAgIGhlbWlJbnRlbnNpdHk6IDEuMzUsXG4gICAgcGF0aEtpbmQ6ICdjYXZlJyxcbiAgICBzaG93U3VuUmF5czogZmFsc2UsXG4gICAgc2hvd0J1dHRlcmZsaWVzOiBmYWxzZSxcbiAgfSxcbiAgZm9yZ290dGVuX3J1aW5zOiB7XG4gICAgc2t5VG9wOiAweDRhNmU2YSxcbiAgICBza3lNaWQ6IDB4OGRiMGEyLFxuICAgIHNreUhvcml6b246IDB4ZTZkNGE4LFxuICAgIHN1bkludGVuc2l0eTogMC44LFxuICAgIGZvZzogMHg4Y2E2OTYsXG4gICAgZm9nTmVhcjogMjYsXG4gICAgZm9nRmFyOiAxMTgsXG4gICAgZGlyQ29sb3I6IDB4ZmZlNmJkLFxuICAgIGRpckludGVuc2l0eTogMi43LFxuICAgIGhlbWlTa3k6IDB4YzJkOWNiLFxuICAgIGhlbWlHcm91bmQ6IDB4MzU0NzM2LFxuICAgIGhlbWlJbnRlbnNpdHk6IDEuNCxcbiAgICBwYXRoS2luZDogJ3RlbXBsZScsXG4gICAgc2hvd1N1blJheXM6IHRydWUsXG4gICAgc2hvd0J1dHRlcmZsaWVzOiB0cnVlLFxuICB9LFxuICBuaWdodF9qdW5nbGU6IHtcbiAgICBza3lUb3A6IDB4MDkxMzI0LFxuICAgIHNreU1pZDogMHgxNDI5NDUsXG4gICAgc2t5SG9yaXpvbjogMHgxZjQ1NWMsXG4gICAgc3VuSW50ZW5zaXR5OiAwLjI1LFxuICAgIGZvZzogMHgxOTM2NGQsXG4gICAgZm9nTmVhcjogMjYsXG4gICAgZm9nRmFyOiAxMTAsXG4gICAgZGlyQ29sb3I6IDB4OWNjN2ZmLFxuICAgIGRpckludGVuc2l0eTogMi4xNSxcbiAgICBoZW1pU2t5OiAweDYyOTRkYixcbiAgICBoZW1pR3JvdW5kOiAweDE3M2IzMCxcbiAgICBoZW1pSW50ZW5zaXR5OiAxLjI1LFxuICAgIHBhdGhLaW5kOiAnanVuZ2xlJyxcbiAgICBzaG93U3VuUmF5czogZmFsc2UsXG4gICAgc2hvd0J1dHRlcmZsaWVzOiBmYWxzZSxcbiAgfSxcbn07XG5cbmV4cG9ydCBpbnRlcmZhY2UgT2JzdGFjbGVFbnRpdHkge1xuICBpZDogbnVtYmVyO1xuICB0eXBlOiBPYnN0YWNsZVR5cGU7XG4gIGxhbmU6IG51bWJlcjsgLy8gLTEsIDAsIDFcbiAgeDogbnVtYmVyO1xuICB6OiBudW1iZXI7XG4gIGhhbGZXaWR0aDogbnVtYmVyO1xuICBoYWxmRGVwdGg6IG51bWJlcjtcbiAgbWluWTogbnVtYmVyO1xuICBtYXhZOiBudW1iZXI7XG4gIGFjdGlvblJlcXVpcmVkOiAnanVtcCcgfCAnc2xpZGUnIHwgJ2RvZGdlJztcbiAgZmF0YWw6IGJvb2xlYW47XG4gIG1lc2g6IFRIUkVFLkdyb3VwO1xuICBwYXNzZWQ6IGJvb2xlYW47XG4gIG5lYXJNaXNzQXdhcmRlZDogYm9vbGVhbjtcbiAgcGhhc2U6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDb2xsZWN0aWJsZUVudGl0eSB7XG4gIHR5cGU6IENvbGxlY3RpYmxlVHlwZTtcbiAgbGFuZTogbnVtYmVyO1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgejogbnVtYmVyO1xuICBtZXNoOiBUSFJFRS5PYmplY3QzRDtcbiAgY29sbGVjdGVkOiBib29sZWFuO1xuICBiYXNlWTogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFBvd2VyVXBFbnRpdHkge1xuICB0eXBlOiBQb3dlclVwVHlwZTtcbiAgbGFuZTogbnVtYmVyO1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgejogbnVtYmVyO1xuICBtZXNoOiBUSFJFRS5Hcm91cDtcbiAgY29sbGVjdGVkOiBib29sZWFuO1xufVxuXG5pbnRlcmZhY2UgVHJhY2tTZWdtZW50IHtcbiAgZ3JvdXA6IFRIUkVFLkdyb3VwO1xuICB6OiBudW1iZXI7XG4gIGJpb21lOiBCaW9tZUlkO1xuICBmbG9vck1lc2g6IFRIUkVFLk1lc2g7XG4gIHdhdGVyTWVzaDogVEhSRUUuTWVzaDtcbiAgZGVjb0dyb3VwOiBUSFJFRS5Hcm91cDtcbn1cblxuaW50ZXJmYWNlIEJ1cnN0UGFydGljbGUge1xuICBtZXNoOiBUSFJFRS5NZXNoO1xuICB2ZWw6IFRIUkVFLlZlY3RvcjM7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgQnV0dGVyZmx5RW50aXR5IHtcbiAgZ3JvdXA6IFRIUkVFLkdyb3VwO1xuICBsZWZ0V2luZzogVEhSRUUuTWVzaDtcbiAgcmlnaHRXaW5nOiBUSFJFRS5NZXNoO1xuICBiYXNlWDogbnVtYmVyO1xuICBiYXNlWTogbnVtYmVyO1xuICBwaGFzZTogbnVtYmVyO1xuICBzcGVlZDogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgRmFsbGluZ0xlYWYge1xuICBtZXNoOiBUSFJFRS5NZXNoO1xuICB2eTogbnVtYmVyO1xuICBzd2F5QW1wOiBudW1iZXI7XG4gIHBoYXNlOiBudW1iZXI7XG59XG5cbmNvbnN0IFNFR01FTlRfTEVOR1RIID0gMjA7XG5jb25zdCBTRUdNRU5UX0NPVU5UID0gMTA7XG5cbmV4cG9ydCBjbGFzcyBXb3JsZE1hbmFnZXIge1xuICBwcml2YXRlIHJlYWRvbmx5IHNjZW5lOiBUSFJFRS5TY2VuZTtcbiAgcHVibGljIHJlYWRvbmx5IHdvcmxkR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IHRlbXBsZVBsYXphID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHB1YmxpYyByZWFkb25seSBhcnRpZmFjdEdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG5cbiAgcHVibGljIHJlYWRvbmx5IHRlbXBsZVN0b25lVGV4OiBUSFJFRS5UZXh0dXJlO1xuICBwdWJsaWMgcmVhZG9ubHkgdGVtcGxlU3RvbmVOb3JtYWw6IFRIUkVFLlRleHR1cmU7XG5cbiAgcHJpdmF0ZSByZWFkb25seSBkaXJMaWdodDogVEhSRUUuRGlyZWN0aW9uYWxMaWdodDtcbiAgcHJpdmF0ZSByZWFkb25seSBoZW1pTGlnaHQ6IFRIUkVFLkhlbWlzcGhlcmVMaWdodDtcbiAgcHJpdmF0ZSByZWFkb25seSBmb2dDb2xvciA9IG5ldyBUSFJFRS5Db2xvcihCSU9NRV9QQUxFVFRFUy50cm9waWNhbF9qdW5nbGUuZm9nKTtcblxuICBwcml2YXRlIHJlYWRvbmx5IHNreURvbWU6IFRIUkVFLk1lc2g7XG4gIHByaXZhdGUgcmVhZG9ubHkgc2t5VW5pZm9ybXM6IFJlY29yZDxzdHJpbmcsIFRIUkVFLklVbmlmb3JtPjtcbiAgcHJpdmF0ZSByZWFkb25seSBzdW5SYXlzOiBUSFJFRS5Hcm91cDtcbiAgcHJpdmF0ZSByZWFkb25seSBzY2VuZXJ5OiBTY2VuZXJ5RmFjdG9yeTtcblxuICBwcml2YXRlIHJlYWRvbmx5IGZsb29yTWF0czogUmVjb3JkPCdqdW5nbGUnIHwgJ3RlbXBsZScgfCAnd29vZCcgfCAnY2F2ZScsIFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsPjtcbiAgcHJpdmF0ZSByZWFkb25seSBiYW5rTWF0czogUmVjb3JkPEJpb21lSWQsIFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsPjtcbiAgcHJpdmF0ZSByZWFkb25seSB3YXRlclRleDogVEhSRUUuVGV4dHVyZTtcbiAgcHJpdmF0ZSByZWFkb25seSB3YXRlck1hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHByaXZhdGUgcmVhZG9ubHkgc3RvbmVNYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBwcml2YXRlIHJlYWRvbmx5IHRydW5rTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcHJpdmF0ZSByZWFkb25seSBmb2xpYWdlTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcHJpdmF0ZSByZWFkb25seSBnb2xkTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcHJpdmF0ZSByZWFkb25seSBkaWFtb25kTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcHJpdmF0ZSByZWFkb25seSB3b29kT2JzTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcblxuICBwcml2YXRlIGlkb2xUZW1wbGF0ZTogVEhSRUUuT2JqZWN0M0QgfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIHNlZ21lbnRzOiBUcmFja1NlZ21lbnRbXSA9IFtdO1xuICBwdWJsaWMgb2JzdGFjbGVzOiBPYnN0YWNsZUVudGl0eVtdID0gW107XG4gIHB1YmxpYyBjb2xsZWN0aWJsZXM6IENvbGxlY3RpYmxlRW50aXR5W10gPSBbXTtcbiAgcHVibGljIHBvd2VyVXBzOiBQb3dlclVwRW50aXR5W10gPSBbXTtcblxuICBwcml2YXRlIGFtYmllbnRQb2ludHM6IFRIUkVFLlBvaW50cztcbiAgcHJpdmF0ZSBhbWJpZW50UG9zaXRpb25zOiBGbG9hdDMyQXJyYXk7XG4gIHByaXZhdGUgYnV0dGVyZmxpZXM6IEJ1dHRlcmZseUVudGl0eVtdID0gW107XG4gIHByaXZhdGUgYnV0dGVyZmx5R3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHJpdmF0ZSBmYWxsaW5nTGVhdmVzOiBGYWxsaW5nTGVhZltdID0gW107XG4gIHByaXZhdGUgbGVhZkdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG5cbiAgcHJpdmF0ZSBtb3VudGFpbkJhY2tkcm9wOiBUSFJFRS5Hcm91cDtcbiAgcHJpdmF0ZSBidXJzdFBhcnRpY2xlczogQnVyc3RQYXJ0aWNsZVtdID0gW107XG4gIHByaXZhdGUgcmVhZG9ubHkgYnVyc3RHZW8gPSBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMC4xMiwgNiwgNik7XG5cbiAgcHJpdmF0ZSBuZXh0T2JzdGFjbGVJZCA9IDE7XG4gIHByaXZhdGUgbmV4dFNwYXduWiA9IC0yNjtcbiAgcHVibGljIGN1cnJlbnRCaW9tZTogQmlvbWVJZCA9ICd0cm9waWNhbF9qdW5nbGUnO1xuICBwcml2YXRlIGZvcmNlZEJpb21lOiBCaW9tZUlkIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcXVhbGl0eTogR3JhcGhpY3NRdWFsaXR5ID0gJ2hpZ2gnO1xuICBwcml2YXRlIHRpbWUgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKFxuICAgIHNjZW5lOiBUSFJFRS5TY2VuZSxcbiAgICBkaXJMaWdodDogVEhSRUUuRGlyZWN0aW9uYWxMaWdodCxcbiAgICBoZW1pTGlnaHQ6IFRIUkVFLkhlbWlzcGhlcmVMaWdodFxuICApIHtcbiAgICB0aGlzLnNjZW5lID0gc2NlbmU7XG4gICAgdGhpcy5kaXJMaWdodCA9IGRpckxpZ2h0O1xuICAgIHRoaXMuaGVtaUxpZ2h0ID0gaGVtaUxpZ2h0O1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMud29ybGRHcm91cCk7XG5cbiAgICBjb25zdCB0ZXhMb2FkZXIgPSBuZXcgVEhSRUUuVGV4dHVyZUxvYWRlcigpO1xuICAgIGNvbnN0IGxvYWRUaWxlVGV4ID0gKHBhdGg6IHN0cmluZywgcng6IG51bWJlciwgcnk6IG51bWJlciwgaXNMaW5lYXIgPSBmYWxzZSk6IFRIUkVFLlRleHR1cmUgPT4ge1xuICAgICAgY29uc3QgdGV4ID0gdGV4TG9hZGVyLmxvYWQocGF0aCk7XG4gICAgICBpZiAoIWlzTGluZWFyKSB0ZXguY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICAgICAgdGV4LndyYXBTID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gICAgICB0ZXgud3JhcFQgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgICAgIHRleC5yZXBlYXQuc2V0KHJ4LCByeSk7XG4gICAgICB0ZXguYW5pc290cm9weSA9IDQ7XG4gICAgICByZXR1cm4gdGV4O1xuICAgIH07XG5cbiAgICB0aGlzLnRlbXBsZVN0b25lVGV4ID0gbG9hZFRpbGVUZXgoJ2Fzc2V0cy90ZXh0dXJlcy90ZW1wbGVfc3RvbmUucG5nJywgMSwgMik7XG4gICAgdGhpcy50ZW1wbGVTdG9uZU5vcm1hbCA9IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvdGVtcGxlX3N0b25lX25vcm1hbC5wbmcnLCAxLCAyLCB0cnVlKTtcbiAgICBjb25zdCB0ZW1wbGVTdG9uZVJvdWdoID0gbG9hZFRpbGVUZXgoJ2Fzc2V0cy90ZXh0dXJlcy90ZW1wbGVfc3RvbmVfcm91Z2huZXNzLnBuZycsIDEsIDIsIHRydWUpO1xuXG4gICAgY29uc3QganVuZ2xlUGF0aE5vcm1hbCA9IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvanVuZ2xlX3BhdGhfbm9ybWFsLnBuZycsIDIsIDQsIHRydWUpO1xuICAgIGNvbnN0IGp1bmdsZVBhdGhSb3VnaCA9IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvanVuZ2xlX3BhdGhfcm91Z2huZXNzLnBuZycsIDIsIDQsIHRydWUpO1xuXG4gICAgY29uc3QganVuZ2xlRmxvb3JUZXggPSBsb2FkVGlsZVRleCgnYXNzZXRzL3RleHR1cmVzL2p1bmdsZV9mbG9vci5wbmcnLCAzLCA0KTtcbiAgICBjb25zdCB0cmVlQmFya1RleCA9IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvdHJlZV9iYXJrLnBuZycsIDEsIDMpO1xuICAgIGNvbnN0IGNsaWZmUm9ja1RleCA9IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvcm9ja19jbGlmZi5wbmcnLCAzLCAyKTtcbiAgICB0aGlzLndhdGVyVGV4ID0gbG9hZFRpbGVUZXgoJ2Fzc2V0cy90ZXh0dXJlcy93YXRlcl9zdXJmYWNlLnBuZycsIDgsIDQpO1xuXG4gICAgdGhpcy5mbG9vck1hdHMgPSB7XG4gICAgICBqdW5nbGU6IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgIG1hcDogbG9hZFRpbGVUZXgoJ2Fzc2V0cy90ZXh0dXJlcy9qdW5nbGVfcGF0aC5wbmcnLCAyLCA0KSxcbiAgICAgICAgbm9ybWFsTWFwOiBqdW5nbGVQYXRoTm9ybWFsLFxuICAgICAgICBub3JtYWxTY2FsZTogbmV3IFRIUkVFLlZlY3RvcjIoMC44NSwgMC44NSksXG4gICAgICAgIHJvdWdobmVzc01hcDoganVuZ2xlUGF0aFJvdWdoLFxuICAgICAgICByb3VnaG5lc3M6IDAuOSxcbiAgICAgIH0pLFxuICAgICAgdGVtcGxlOiBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgICBtYXA6IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvdGVtcGxlX3N0b25lLnBuZycsIDIsIDQpLFxuICAgICAgICBub3JtYWxNYXA6IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvdGVtcGxlX3N0b25lX25vcm1hbC5wbmcnLCAyLCA0LCB0cnVlKSxcbiAgICAgICAgbm9ybWFsU2NhbGU6IG5ldyBUSFJFRS5WZWN0b3IyKDAuOTUsIDAuOTUpLFxuICAgICAgICByb3VnaG5lc3NNYXA6IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvdGVtcGxlX3N0b25lX3JvdWdobmVzcy5wbmcnLCAyLCA0LCB0cnVlKSxcbiAgICAgICAgcm91Z2huZXNzOiAwLjgyLFxuICAgICAgfSksXG4gICAgICB3b29kOiBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgICBtYXA6IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvd29vZF9wbGFua3MucG5nJywgMiwgNSksXG4gICAgICAgIHJvdWdobmVzczogMC44LFxuICAgICAgfSksXG4gICAgICBjYXZlOiBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgICBtYXA6IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvY2F2ZV9yb2NrLnBuZycsIDIsIDQpLFxuICAgICAgICByb3VnaG5lc3M6IDAuODQsXG4gICAgICB9KSxcbiAgICB9O1xuXG4gICAgdGhpcy5iYW5rTWF0cyA9IHtcbiAgICAgIHRyb3BpY2FsX2p1bmdsZTogbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgbWFwOiBqdW5nbGVGbG9vclRleCwgY29sb3I6IDB4YmNlMGI0LCByb3VnaG5lc3M6IDAuOTIgfSksXG4gICAgICBhbmNpZW50X3RlbXBsZTogbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgbWFwOiBqdW5nbGVGbG9vclRleCwgY29sb3I6IDB4YzJiMDhhLCByb3VnaG5lc3M6IDAuOSB9KSxcbiAgICAgIHdhdGVyZmFsbF92YWxsZXk6IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IG1hcDoganVuZ2xlRmxvb3JUZXgsIGNvbG9yOiAweDk5Y2NiMCwgcm91Z2huZXNzOiAwLjkgfSksXG4gICAgICBkYXJrX2NhdmU6IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IG1hcDogY2xpZmZSb2NrVGV4LCBjb2xvcjogMHgzYjRhNTksIHJvdWdobmVzczogMC45MiB9KSxcbiAgICAgIGZvcmdvdHRlbl9ydWluczogbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgbWFwOiBqdW5nbGVGbG9vclRleCwgY29sb3I6IDB4OTliMDljLCByb3VnaG5lc3M6IDAuOTIgfSksXG4gICAgICBuaWdodF9qdW5nbGU6IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IG1hcDoganVuZ2xlRmxvb3JUZXgsIGNvbG9yOiAweDRjODI3Mywgcm91Z2huZXNzOiAwLjkgfSksXG4gICAgfTtcblxuICAgIHRoaXMud2F0ZXJNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgbWFwOiB0aGlzLndhdGVyVGV4LFxuICAgICAgY29sb3I6IDB4M2NkNGU4LFxuICAgICAgZW1pc3NpdmU6IDB4MGI1YjczLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMzUsXG4gICAgICByb3VnaG5lc3M6IDAuMTYsXG4gICAgICBtZXRhbG5lc3M6IDAuMjIsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDAuOSxcbiAgICB9KTtcblxuICAgIHRoaXMuc3RvbmVNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgbWFwOiB0aGlzLnRlbXBsZVN0b25lVGV4LFxuICAgICAgbm9ybWFsTWFwOiB0aGlzLnRlbXBsZVN0b25lTm9ybWFsLFxuICAgICAgbm9ybWFsU2NhbGU6IG5ldyBUSFJFRS5WZWN0b3IyKDEuMCwgMS4wKSxcbiAgICAgIHJvdWdobmVzc01hcDogdGVtcGxlU3RvbmVSb3VnaCxcbiAgICAgIGNvbG9yOiAweGM4YmZhOCxcbiAgICAgIHJvdWdobmVzczogMC44NCxcbiAgICB9KTtcbiAgICB0aGlzLnRydW5rTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIG1hcDogdHJlZUJhcmtUZXgsXG4gICAgICBjb2xvcjogMHg5ZTdkNWYsXG4gICAgICByb3VnaG5lc3M6IDAuOSxcbiAgICB9KTtcbiAgICB0aGlzLmZvbGlhZ2VNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogMHgyNjgyMzYsIHJvdWdobmVzczogMC43OCB9KTtcbiAgICB0aGlzLmdvbGRNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZkMjQ1LFxuICAgICAgZW1pc3NpdmU6IDB4OTY2MDAwLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuNDgsXG4gICAgICBtZXRhbG5lc3M6IDAuODUsXG4gICAgICByb3VnaG5lc3M6IDAuMixcbiAgICB9KTtcbiAgICB0aGlzLmRpYW1vbmRNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4NGZlM2ZmLFxuICAgICAgZW1pc3NpdmU6IDB4MWI5NmQ2LFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuOCxcbiAgICAgIG1ldGFsbmVzczogMC4zNSxcbiAgICAgIHJvdWdobmVzczogMC4xLFxuICAgIH0pO1xuICAgIHRoaXMud29vZE9ic01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IGxvYWRUaWxlVGV4KCdhc3NldHMvdGV4dHVyZXMvd29vZF9wbGFua3MucG5nJywgMSwgMSksXG4gICAgICBjb2xvcjogMHg5YzZlNDYsXG4gICAgICByb3VnaG5lc3M6IDAuODQsXG4gICAgfSk7XG5cbiAgICB0aGlzLnNjZW5lcnkgPSBuZXcgU2NlbmVyeUZhY3RvcnkoXG4gICAgICB0cmVlQmFya1RleCxcbiAgICAgIGNsaWZmUm9ja1RleCxcbiAgICAgIHRoaXMuc3RvbmVNYXQsXG4gICAgICB0aGlzLmdvbGRNYXQsXG4gICAgICB0aGlzLndvb2RPYnNNYXRcbiAgICApO1xuXG4gICAgLy8gQXRtb3NwaGVyaWMgZ3JhZGllbnQgc2t5IGRvbWVcbiAgICBjb25zdCBza3kgPSB0aGlzLnNjZW5lcnkuY3JlYXRlU2t5RG9tZSgpO1xuICAgIHRoaXMuc2t5RG9tZSA9IHNreS5tZXNoO1xuICAgIHRoaXMuc2t5VW5pZm9ybXMgPSBza3kudW5pZm9ybXM7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5za3lEb21lKTtcblxuICAgIC8vIE5hdHVyYWwgbXVsdGktcmlkZ2VkIG1vdW50YWluIHJhbmdlcyBmb2xsb3dpbmcgdGhlIHBsYXllclxuICAgIHRoaXMubW91bnRhaW5CYWNrZHJvcCA9IHRoaXMuc2NlbmVyeS5jcmVhdGVNb3VudGFpbkJhY2tkcm9wKCk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5tb3VudGFpbkJhY2tkcm9wKTtcblxuICAgIC8vIFZvbHVtZXRyaWMgc3VubGlnaHQgcmF5cyAoZ29kIHJheXMpXG4gICAgdGhpcy5zdW5SYXlzID0gdGhpcy5zY2VuZXJ5LmNyZWF0ZVN1blJheXMoKTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLnN1blJheXMpO1xuXG4gICAgLy8gU29mdCBnbG93aW5nIGFtYmllbnQgcGFydGljbGVzIChwb2xsZW4gLyBmaXJlZmxpZXMgLyBjYXZlIHNwb3JlcylcbiAgICBjb25zdCBwQ291bnQgPSAyMjA7XG4gICAgdGhpcy5hbWJpZW50UG9zaXRpb25zID0gbmV3IEZsb2F0MzJBcnJheShwQ291bnQgKiAzKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHBDb3VudDsgaSsrKSB7XG4gICAgICB0aGlzLmFtYmllbnRQb3NpdGlvbnNbaSAqIDNdID0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMzA7XG4gICAgICB0aGlzLmFtYmllbnRQb3NpdGlvbnNbaSAqIDMgKyAxXSA9IDAuNiArIE1hdGgucmFuZG9tKCkgKiA4LjU7XG4gICAgICB0aGlzLmFtYmllbnRQb3NpdGlvbnNbaSAqIDMgKyAyXSA9IC1NYXRoLnJhbmRvbSgpICogMTE1O1xuICAgIH1cbiAgICBjb25zdCBwR2VvID0gbmV3IFRIUkVFLkJ1ZmZlckdlb21ldHJ5KCk7XG4gICAgcEdlby5zZXRBdHRyaWJ1dGUoJ3Bvc2l0aW9uJywgbmV3IFRIUkVFLkJ1ZmZlckF0dHJpYnV0ZSh0aGlzLmFtYmllbnRQb3NpdGlvbnMsIDMpKTtcbiAgICBjb25zdCBzb2Z0VGV4ID0gU2NlbmVyeUZhY3RvcnkuY3JlYXRlU29mdFBhcnRpY2xlVGV4dHVyZSgpO1xuICAgIGNvbnN0IHBNYXQgPSBuZXcgVEhSRUUuUG9pbnRzTWF0ZXJpYWwoe1xuICAgICAgbWFwOiBzb2Z0VGV4LFxuICAgICAgY29sb3I6IDB4ZmZlODk0LFxuICAgICAgc2l6ZTogMC40NSxcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC44NSxcbiAgICAgIGJsZW5kaW5nOiBUSFJFRS5BZGRpdGl2ZUJsZW5kaW5nLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgfSk7XG4gICAgdGhpcy5hbWJpZW50UG9pbnRzID0gbmV3IFRIUkVFLlBvaW50cyhwR2VvLCBwTWF0KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLmFtYmllbnRQb2ludHMpO1xuXG4gICAgLy8gQW5pbWF0ZWQgdHJvcGljYWwgYnV0dGVyZmxpZXMgJiBkcmlmdGluZyBmYWxsaW5nIGxlYXZlc1xuICAgIHRoaXMuaW5pdEJ1dHRlcmZsaWVzQW5kTGVhdmVzKCk7XG5cbiAgICB0aGlzLmJ1aWxkVGVtcGxlUGxhemEoKTtcbiAgICB0aGlzLmluaXRTZWdtZW50cygpO1xuICAgIHRoaXMubG9hZEdMQk1vZGVscygpO1xuICB9XG5cbiAgcHJpdmF0ZSBpbml0QnV0dGVyZmxpZXNBbmRMZWF2ZXMoKTogdm9pZCB7XG4gICAgY29uc3Qgd2luZ0dlbyA9IG5ldyBUSFJFRS5QbGFuZUdlb21ldHJ5KDAuMjIsIDAuMTYpO1xuICAgIHdpbmdHZW8udHJhbnNsYXRlKDAuMTEsIDAsIDApO1xuICAgIGNvbnN0IHdpbmdDb2xvcnMgPSBbMHgzOGQ5ZmYsIDB4ZmZhYTJiLCAweGZmNWU3OCwgMHhmZmU4NWNdO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjsgaSsrKSB7XG4gICAgICBjb25zdCBtYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgICBjb2xvcjogd2luZ0NvbG9yc1tpICUgd2luZ0NvbG9ycy5sZW5ndGhdLFxuICAgICAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgICAgfSk7XG4gICAgICBjb25zdCBnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgICBjb25zdCBsZWZ0V2luZyA9IG5ldyBUSFJFRS5NZXNoKHdpbmdHZW8sIG1hdCk7XG4gICAgICBjb25zdCByaWdodFdpbmcgPSBuZXcgVEhSRUUuTWVzaCh3aW5nR2VvLCBtYXQpO1xuICAgICAgcmlnaHRXaW5nLnNjYWxlLnggPSAtMTtcbiAgICAgIGcuYWRkKGxlZnRXaW5nLCByaWdodFdpbmcpO1xuXG4gICAgICBjb25zdCBzaWRlID0gaSAlIDIgPT09IDAgPyAtMSA6IDE7XG4gICAgICBjb25zdCBieCA9IHNpZGUgKiAoMy42ICsgTWF0aC5yYW5kb20oKSAqIDQuMik7XG4gICAgICBjb25zdCBieSA9IDEuNCArIE1hdGgucmFuZG9tKCkgKiAyLjg7XG4gICAgICBnLnBvc2l0aW9uLnNldChieCwgYnksIC1NYXRoLnJhbmRvbSgpICogNzApO1xuICAgICAgdGhpcy5idXR0ZXJmbHlHcm91cC5hZGQoZyk7XG4gICAgICB0aGlzLmJ1dHRlcmZsaWVzLnB1c2goe1xuICAgICAgICBncm91cDogZyxcbiAgICAgICAgbGVmdFdpbmcsXG4gICAgICAgIHJpZ2h0V2luZyxcbiAgICAgICAgYmFzZVg6IGJ4LFxuICAgICAgICBiYXNlWTogYnksXG4gICAgICAgIHBoYXNlOiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICAgIHNwZWVkOiAxLjYgKyBNYXRoLnJhbmRvbSgpICogMS40LFxuICAgICAgfSk7XG4gICAgfVxuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuYnV0dGVyZmx5R3JvdXApO1xuXG4gICAgY29uc3QgbGVhZkdlbyA9IG5ldyBUSFJFRS5QbGFuZUdlb21ldHJ5KDAuMjQsIDAuMTQpO1xuICAgIGNvbnN0IGxlYWZDb2xvcnMgPSBbMHg1YWI4NDYsIDB4OGFkMTQ1LCAweGQ0YTQzNywgMHgzYjhjMzZdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjg7IGkrKykge1xuICAgICAgY29uc3QgbWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6IGxlYWZDb2xvcnNbaSAlIGxlYWZDb2xvcnMubGVuZ3RoXSxcbiAgICAgICAgcm91Z2huZXNzOiAwLjc1LFxuICAgICAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgICAgfSk7XG4gICAgICBjb25zdCBtZXNoID0gbmV3IFRIUkVFLk1lc2gobGVhZkdlbywgbWF0KTtcbiAgICAgIG1lc2gucG9zaXRpb24uc2V0KChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDE4LCAxLjUgKyBNYXRoLnJhbmRvbSgpICogOSwgLU1hdGgucmFuZG9tKCkgKiA5MCk7XG4gICAgICB0aGlzLmxlYWZHcm91cC5hZGQobWVzaCk7XG4gICAgICB0aGlzLmZhbGxpbmdMZWF2ZXMucHVzaCh7XG4gICAgICAgIG1lc2gsXG4gICAgICAgIHZ5OiAwLjggKyBNYXRoLnJhbmRvbSgpICogMC45LFxuICAgICAgICBzd2F5QW1wOiAwLjggKyBNYXRoLnJhbmRvbSgpICogMS4xLFxuICAgICAgICBwaGFzZTogTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyLFxuICAgICAgfSk7XG4gICAgfVxuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMubGVhZkdyb3VwKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRRdWFsaXR5KHE6IEdyYXBoaWNzUXVhbGl0eSk6IHZvaWQge1xuICAgIHRoaXMucXVhbGl0eSA9IHE7XG4gICAgdGhpcy5zdW5SYXlzLnZpc2libGUgPSBxICE9PSAnbG93JyAmJiBCSU9NRV9QQUxFVFRFU1t0aGlzLmN1cnJlbnRCaW9tZV0uc2hvd1N1blJheXM7XG4gICAgdGhpcy5idXR0ZXJmbHlHcm91cC52aXNpYmxlID0gcSAhPT0gJ2xvdycgJiYgQklPTUVfUEFMRVRURVNbdGhpcy5jdXJyZW50QmlvbWVdLnNob3dCdXR0ZXJmbGllcztcbiAgICB0aGlzLmxlYWZHcm91cC52aXNpYmxlID0gcSAhPT0gJ2xvdyc7XG4gIH1cblxuICBwcml2YXRlIGxvYWRHTEJNb2RlbHMoKTogdm9pZCB7XG4gICAgY29uc3QgbG9hZGVyID0gbmV3IEdMVEZMb2FkZXIoKTtcbiAgICBsb2FkZXJcbiAgICAgIC5sb2FkQXN5bmMoJ2Fzc2V0cy9tb2RlbHMvZ29sZGVuX2FydGlmYWN0LmdsYicpXG4gICAgICAudGhlbigoZ2x0ZikgPT4ge1xuICAgICAgICBjb25zdCBtb2RlbCA9IGdsdGYuc2NlbmU7XG4gICAgICAgIG1vZGVsLnRyYXZlcnNlKChvYmopID0+IHtcbiAgICAgICAgICBpZiAoKG9iaiBhcyBUSFJFRS5NZXNoKS5pc01lc2gpIHtcbiAgICAgICAgICAgIG9iai5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgICAgICBtb2RlbC5zY2FsZS5zZXRTY2FsYXIoMS4xKTtcbiAgICAgICAgdGhpcy5hcnRpZmFjdEdyb3VwLmNsZWFyKCk7XG4gICAgICAgIHRoaXMuYXJ0aWZhY3RHcm91cC5hZGQobW9kZWwpO1xuICAgICAgfSlcbiAgICAgIC5jYXRjaCgoKSA9PiB7fSk7XG5cbiAgICBsb2FkZXJcbiAgICAgIC5sb2FkQXN5bmMoJ2Fzc2V0cy9tb2RlbHMvdGVtcGxlX2lkb2wuZ2xiJylcbiAgICAgIC50aGVuKChnbHRmKSA9PiB7XG4gICAgICAgIGNvbnN0IG1vZGVsID0gZ2x0Zi5zY2VuZTtcbiAgICAgICAgbW9kZWwudHJhdmVyc2UoKG9iaikgPT4ge1xuICAgICAgICAgIGlmICgob2JqIGFzIFRIUkVFLk1lc2gpLmlzTWVzaCkge1xuICAgICAgICAgICAgb2JqLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgICAgICAgb2JqLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgICAgIHRoaXMuaWRvbFRlbXBsYXRlID0gbW9kZWw7XG4gICAgICAgIC8vIEZsYW5raW5nIHdlYXRoZXJlZCB0ZW1wbGUgaWRvbHMgb24gc3RlcHBlZCBwbGludGhzIGF0IHRoZSBzdGFydGluZyBwbGF6YVxuICAgICAgICBmb3IgKGNvbnN0IHN4IG9mIFstNS41LCA1LjVdKSB7XG4gICAgICAgICAgY29uc3QgcGxpbnRoID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDEuNywgMC41LCAxLjcpLCB0aGlzLnN0b25lTWF0KTtcbiAgICAgICAgICBwbGludGgucG9zaXRpb24uc2V0KHN4LCAwLjI1LCAtNS42KTtcbiAgICAgICAgICBwbGludGgucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgICAgICAgdGhpcy50ZW1wbGVQbGF6YS5hZGQocGxpbnRoKTtcblxuICAgICAgICAgIGNvbnN0IGNsb25lID0gbW9kZWwuY2xvbmUodHJ1ZSk7XG4gICAgICAgICAgY2xvbmUucG9zaXRpb24uc2V0KHN4LCAwLjUsIC01LjYpO1xuICAgICAgICAgIGNsb25lLnJvdGF0aW9uLnkgPSBzeCA8IDAgPyAwLjQ1IDogLTAuNDU7XG4gICAgICAgICAgY2xvbmUuc2NhbGUuc2V0U2NhbGFyKDEuMSk7XG4gICAgICAgICAgdGhpcy50ZW1wbGVQbGF6YS5hZGQoY2xvbmUpO1xuICAgICAgICB9XG4gICAgICB9KVxuICAgICAgLmNhdGNoKCgpID0+IHt9KTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRUZW1wbGVQbGF6YSgpOiB2b2lkIHtcbiAgICAvLyBHcmFuZCBBbmNpZW50IFRlbXBsZSBBcmNod2F5IHdpdGggY2FydmVkIHN0ZXBwZWQgcGlsbGFycywgZnJpZXplLCBoYW5naW5nIHZpbmVzICYgZmxpY2tlcmluZyBicmF6aWVyc1xuICAgIGZvciAoY29uc3Qgc3ggb2YgWy00LjksIDQuOV0pIHtcbiAgICAgIGNvbnN0IHBpbGxhciA9IHRoaXMuc2NlbmVyeS5tYWtlVGVtcGxlUGlsbGFyKDcuNCwgZmFsc2UsIGZhbHNlKTtcbiAgICAgIHBpbGxhci5wb3NpdGlvbi5zZXQoc3gsIDAsIC04LjIpO1xuICAgICAgdGhpcy50ZW1wbGVQbGF6YS5hZGQocGlsbGFyKTtcblxuICAgICAgLy8gRmxhbmtpbmcgc3RvbmUgYnJhemllcnMgd2l0aCB3YXJtIHRvcmNoZXNcbiAgICAgIGNvbnN0IGJyYXppZXIgPSB0aGlzLnNjZW5lcnkubWFrZVRlbXBsZVBpbGxhcigyLjQsIHRydWUsIHRydWUpO1xuICAgICAgYnJhemllci5zY2FsZS5zZXRTY2FsYXIoMC43Mik7XG4gICAgICBicmF6aWVyLnBvc2l0aW9uLnNldChzeCAqIDAuOTIsIDAsIC0yLjUpO1xuICAgICAgdGhpcy50ZW1wbGVQbGF6YS5hZGQoYnJhemllcik7XG4gICAgfVxuXG4gICAgLy8gTGF5ZXJlZCBjYXJ2ZWQgc3RvbmUgbGludGVsICYgcm9vZiBjb3JuaWNlXG4gICAgY29uc3QgbGludGVsTWFpbiA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgxMS44LCAxLjM1LCAxLjkpLCB0aGlzLnN0b25lTWF0KTtcbiAgICBsaW50ZWxNYWluLnBvc2l0aW9uLnNldCgwLCA3LjYsIC04LjIpO1xuICAgIGxpbnRlbE1haW4uY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgbGludGVsTWFpbi5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLnRlbXBsZVBsYXphLmFkZChsaW50ZWxNYWluKTtcblxuICAgIGNvbnN0IGxpbnRlbENhcCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgxMi42LCAwLjU1LCAyLjMpLCB0aGlzLnN0b25lTWF0KTtcbiAgICBsaW50ZWxDYXAucG9zaXRpb24uc2V0KDAsIDguNDUsIC04LjIpO1xuICAgIGxpbnRlbENhcC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLnRlbXBsZVBsYXphLmFkZChsaW50ZWxDYXApO1xuXG4gICAgLy8gR29sZGVuIHN1bi10ZW1wbGUgZW1ibGVtIGNyZXN0XG4gICAgY29uc3QgY3Jlc3RGcmFtZSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg0LjQsIDAuOTUsIDIuMDUpLCB0aGlzLnN0b25lTWF0KTtcbiAgICBjcmVzdEZyYW1lLnBvc2l0aW9uLnNldCgwLCA5LjA1LCAtOC4yKTtcbiAgICB0aGlzLnRlbXBsZVBsYXphLmFkZChjcmVzdEZyYW1lKTtcblxuICAgIGNvbnN0IGNyZXN0R29sZCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5PY3RhaGVkcm9uR2VvbWV0cnkoMC43NSwgMCksIHRoaXMuZ29sZE1hdCk7XG4gICAgY3Jlc3RHb2xkLnNjYWxlLnNldCgxLjUsIDAuODUsIDAuNik7XG4gICAgY3Jlc3RHb2xkLnBvc2l0aW9uLnNldCgwLCA5LjEsIC03LjIpO1xuICAgIHRoaXMudGVtcGxlUGxhemEuYWRkKGNyZXN0R29sZCk7XG5cbiAgICAvLyBNb3NzICYgaGFuZ2luZyB2aW5lcyBkcmFwaW5nIGRvd24gZnJvbSB0aGUgdGVtcGxlIGFyY2h3YXlcbiAgICBmb3IgKGNvbnN0IHZ4IG9mIFstMy4yLCAtMS42LCAxLjQsIDMuMF0pIHtcbiAgICAgIGNvbnN0IG1vc3MgPSB0aGlzLnNjZW5lcnkubWFrZUZsb3dlcmluZ0J1c2goZmFsc2UsIGZhbHNlKTtcbiAgICAgIG1vc3Muc2NhbGUuc2V0KDAuOSwgMC41LCAwLjgpO1xuICAgICAgbW9zcy5wb3NpdGlvbi5zZXQodngsIDguNSwgLTcuOCk7XG4gICAgICB0aGlzLnRlbXBsZVBsYXphLmFkZChtb3NzKTtcblxuICAgICAgY29uc3QgdmluZSA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjA0LCAwLjAyNSwgMi4yLCA1KSxcbiAgICAgICAgdGhpcy5zY2VuZXJ5Lm1hdHMudmluZU1hdFxuICAgICAgKTtcbiAgICAgIHZpbmUucG9zaXRpb24uc2V0KHZ4LCA2LjIsIC03LjQpO1xuICAgICAgdGhpcy50ZW1wbGVQbGF6YS5hZGQodmluZSk7XG4gICAgfVxuXG4gICAgLy8gTHVzaCBmcmFtaW5nIHBhbG1zICYgZmVybnMgYXJvdW5kIHRoZSBzdGFydGluZyB0ZW1wbGUgcGxhemEgc28gdGhlIHRpdGxlIHNjcmVlbiBpcyBjaW5lbWF0aWMhXG4gICAgY29uc3QgbGVmdFBhbG0gPSB0aGlzLnNjZW5lcnkubWFrZVBhbG1UcmVlKGZhbHNlLCAxLjA1KTtcbiAgICBsZWZ0UGFsbS5wb3NpdGlvbi5zZXQoLTcuNiwgMCwgLTQuNSk7XG4gICAgdGhpcy50ZW1wbGVQbGF6YS5hZGQobGVmdFBhbG0pO1xuXG4gICAgY29uc3QgcmlnaHRQYWxtID0gdGhpcy5zY2VuZXJ5Lm1ha2VQYWxtVHJlZShmYWxzZSwgMS4wOCk7XG4gICAgcmlnaHRQYWxtLnBvc2l0aW9uLnNldCg3LjgsIDAsIC0zLjgpO1xuICAgIHJpZ2h0UGFsbS5yb3RhdGlvbi55ID0gTWF0aC5QSTtcbiAgICB0aGlzLnRlbXBsZVBsYXphLmFkZChyaWdodFBhbG0pO1xuXG4gICAgY29uc3QgYmFja0xlZnRUcmVlID0gdGhpcy5zY2VuZXJ5Lm1ha2VSYWluZm9yZXN0VHJlZShmYWxzZSwgMS4xNSk7XG4gICAgYmFja0xlZnRUcmVlLnBvc2l0aW9uLnNldCgtMTAuNSwgMCwgLTExLjUpO1xuICAgIHRoaXMudGVtcGxlUGxhemEuYWRkKGJhY2tMZWZ0VHJlZSk7XG5cbiAgICBjb25zdCBiYWNrUmlnaHRUcmVlID0gdGhpcy5zY2VuZXJ5Lm1ha2VSYWluZm9yZXN0VHJlZShmYWxzZSwgMS4xNSk7XG4gICAgYmFja1JpZ2h0VHJlZS5wb3NpdGlvbi5zZXQoMTAuNSwgMCwgLTExLjUpO1xuICAgIHRoaXMudGVtcGxlUGxhemEuYWRkKGJhY2tSaWdodFRyZWUpO1xuXG4gICAgZm9yIChjb25zdCBbZngsIGZ6LCBzY10gb2YgW1xuICAgICAgWy01LjYsIC0xLjAsIDEuMl0sXG4gICAgICBbNS42LCAtMS4wLCAxLjJdLFxuICAgICAgWy02LjgsIC03LjAsIDEuNF0sXG4gICAgICBbNi44LCAtNy4wLCAxLjRdLFxuICAgICAgWy01LjgsIDIuMiwgMS4xXSxcbiAgICAgIFs1LjgsIDIuMiwgMS4xXSxcbiAgICBdKSB7XG4gICAgICBjb25zdCBmZXJuID0gdGhpcy5zY2VuZXJ5Lm1ha2VGZXJuQ2x1c3RlcihzYyk7XG4gICAgICBmZXJuLnBvc2l0aW9uLnNldChmeCwgMC4wNSwgZnopO1xuICAgICAgdGhpcy50ZW1wbGVQbGF6YS5hZGQoZmVybik7XG4gICAgfVxuXG4gICAgLy8gU3RlcHBlZCBQZWRlc3RhbCAmIGZhbGxiYWNrIGFydGlmYWN0IChyZXBsYWNlZCBieSBHTEIgb25jZSBsb2FkZWQpXG4gICAgY29uc3QgcGVkZXN0YWwgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjYyLCAwLjg4LCAxLjA1LCA4KSwgdGhpcy5zdG9uZU1hdCk7XG4gICAgcGVkZXN0YWwucG9zaXRpb24uc2V0KDAsIDAuNTIsIC0zLjIpO1xuICAgIHBlZGVzdGFsLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHBlZGVzdGFsLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIHRoaXMudGVtcGxlUGxhemEuYWRkKHBlZGVzdGFsKTtcblxuICAgIGNvbnN0IGZhbGxiYWNrT3JiID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLk9jdGFoZWRyb25HZW9tZXRyeSgwLjQyLCAwKSwgdGhpcy5nb2xkTWF0KTtcbiAgICBmYWxsYmFja09yYi5wb3NpdGlvbi55ID0gMC40NTtcbiAgICB0aGlzLmFydGlmYWN0R3JvdXAuYWRkKGZhbGxiYWNrT3JiKTtcbiAgICB0aGlzLmFydGlmYWN0R3JvdXAucG9zaXRpb24uc2V0KDAsIDEuMTUsIC0zLjIpO1xuICAgIHRoaXMudGVtcGxlUGxhemEuYWRkKHRoaXMuYXJ0aWZhY3RHcm91cCk7XG5cbiAgICBjb25zdCBhcnRpZmFjdExpZ2h0ID0gbmV3IFRIUkVFLlBvaW50TGlnaHQoMHhmZmQyNGMsIDgsIDE0KTtcbiAgICBhcnRpZmFjdExpZ2h0LnBvc2l0aW9uLnNldCgwLCAxLjgsIC0zLjIpO1xuICAgIHRoaXMudGVtcGxlUGxhemEuYWRkKGFydGlmYWN0TGlnaHQpO1xuXG4gICAgLy8gV2FybSBoZXJvIGtleSBmaWxsIGxpZ2h0IHNvIEFsZXgncyBmYWNlICYgZXhwbG9yZXIgamFja2V0IHNoaW5lIG9uIHRoZSB0aXRsZSBzY3JlZW5cbiAgICBjb25zdCBoZXJvRmlsbCA9IG5ldyBUSFJFRS5Qb2ludExpZ2h0KDB4ZmZlOWJhLCA3LCAxMik7XG4gICAgaGVyb0ZpbGwucG9zaXRpb24uc2V0KDEuMiwgMi40LCAyLjQpO1xuICAgIHRoaXMudGVtcGxlUGxhemEuYWRkKGhlcm9GaWxsKTtcblxuICAgIHRoaXMud29ybGRHcm91cC5hZGQodGhpcy50ZW1wbGVQbGF6YSk7XG4gIH1cblxuICBwcml2YXRlIGluaXRTZWdtZW50cygpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IFNFR01FTlRfQ09VTlQ7IGkrKykge1xuICAgICAgY29uc3QgeiA9IDEwIC0gaSAqIFNFR01FTlRfTEVOR1RIO1xuICAgICAgY29uc3Qgc2VnID0gdGhpcy5jcmVhdGVTZWdtZW50KHosICd0cm9waWNhbF9qdW5nbGUnKTtcbiAgICAgIHRoaXMuc2VnbWVudHMucHVzaChzZWcpO1xuICAgICAgdGhpcy53b3JsZEdyb3VwLmFkZChzZWcuZ3JvdXApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlU2VnbWVudCh6OiBudW1iZXIsIGJpb21lOiBCaW9tZUlkKTogVHJhY2tTZWdtZW50IHtcbiAgICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGdyb3VwLnBvc2l0aW9uLnNldCgwLCAwLCB6KTtcblxuICAgIGNvbnN0IGZsb29yTWVzaCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoOC44LCBTRUdNRU5UX0xFTkdUSCksXG4gICAgICB0aGlzLmZsb29yTWF0c1tCSU9NRV9QQUxFVFRFU1tiaW9tZV0ucGF0aEtpbmRdXG4gICAgKTtcbiAgICBmbG9vck1lc2gucm90YXRpb24ueCA9IC1NYXRoLlBJIC8gMjtcbiAgICBmbG9vck1lc2gucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgZ3JvdXAuYWRkKGZsb29yTWVzaCk7XG5cbiAgICAvLyBXZWF0aGVyZWQgc3RvbmUgY3VyYnMgbGluaW5nIHRoZSBydW5uaW5nIHBhdGhcbiAgICBjb25zdCBjdXJiR2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuNSwgMC4zNCwgU0VHTUVOVF9MRU5HVEgpO1xuICAgIGZvciAoY29uc3Qgc3ggb2YgWy00LjYsIDQuNl0pIHtcbiAgICAgIGNvbnN0IGN1cmIgPSBuZXcgVEhSRUUuTWVzaChjdXJiR2VvLCB0aGlzLnN0b25lTWF0KTtcbiAgICAgIGN1cmIucG9zaXRpb24uc2V0KHN4LCAwLjE2LCAwKTtcbiAgICAgIGN1cmIucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgICBjdXJiLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgZ3JvdXAuYWRkKGN1cmIpO1xuICAgIH1cblxuICAgIC8vIEZsb3dpbmcgdHVycXVvaXNlIHJpdmVyIGJlbG93IHRoZSBicmlkZ2UgLyBjYW55b25cbiAgICBjb25zdCB3YXRlck1lc2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuUGxhbmVHZW9tZXRyeSg2MCwgU0VHTUVOVF9MRU5HVEgpLCB0aGlzLndhdGVyTWF0KTtcbiAgICB3YXRlck1lc2gucm90YXRpb24ueCA9IC1NYXRoLlBJIC8gMjtcbiAgICB3YXRlck1lc2gucG9zaXRpb24ueSA9IC0xLjQ1O1xuICAgIGdyb3VwLmFkZCh3YXRlck1lc2gpO1xuXG4gICAgY29uc3QgZGVjb0dyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgZ3JvdXAuYWRkKGRlY29Hcm91cCk7XG5cbiAgICBjb25zdCBzZWc6IFRyYWNrU2VnbWVudCA9IHsgZ3JvdXAsIHosIGJpb21lLCBmbG9vck1lc2gsIHdhdGVyTWVzaCwgZGVjb0dyb3VwIH07XG4gICAgdGhpcy5wb3B1bGF0ZVNlZ21lbnREZWNvKHNlZywgYmlvbWUpO1xuICAgIHJldHVybiBzZWc7XG4gIH1cblxuICBwcml2YXRlIHBvcHVsYXRlU2VnbWVudERlY28oc2VnOiBUcmFja1NlZ21lbnQsIGJpb21lOiBCaW9tZUlkKTogdm9pZCB7XG4gICAgc2VnLmRlY29Hcm91cC5jbGVhcigpO1xuICAgIHNlZy5iaW9tZSA9IGJpb21lO1xuICAgIHNlZy5mbG9vck1lc2gubWF0ZXJpYWwgPSB0aGlzLmZsb29yTWF0c1tCSU9NRV9QQUxFVFRFU1tiaW9tZV0ucGF0aEtpbmRdO1xuICAgIHNlZy53YXRlck1lc2gudmlzaWJsZSA9IGJpb21lID09PSAnd2F0ZXJmYWxsX3ZhbGxleSc7XG5cbiAgICBjb25zdCBiYW5rTWF0ID0gdGhpcy5iYW5rTWF0c1tiaW9tZV07XG5cbiAgICAvLyBXaWRlIHRleHR1cmVkIGx1c2gganVuZ2xlIGZsb29yIGJhbmtzIG9uIGJvdGggc2lkZXMgcmVhY2hpbmcgaW50byB0aGUgZGlzdGFudCBtb3VudGFpbnNcbiAgICBpZiAoYmlvbWUgIT09ICd3YXRlcmZhbGxfdmFsbGV5Jykge1xuICAgICAgZm9yIChjb25zdCBzeCBvZiBbLTMyLCAzMl0pIHtcbiAgICAgICAgY29uc3QgYmFuayA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg1NSwgMS40LCBTRUdNRU5UX0xFTkdUSCksIGJhbmtNYXQpO1xuICAgICAgICBiYW5rLnBvc2l0aW9uLnNldChzeCwgLTAuNywgMCk7XG4gICAgICAgIGJhbmsucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgICAgIHNlZy5kZWNvR3JvdXAuYWRkKGJhbmspO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICAvLyBXb29kZW4gYnJpZGdlIHJhaWxpbmdzIGFsb25nIGJvdGggc2lkZXMgb2YgdGhlIHJpdmVyIGJyaWRnZSFcbiAgICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEsIDFdKSB7XG4gICAgICAgIGNvbnN0IHJhaWwgPSB0aGlzLnNjZW5lcnkubWFrZUJyaWRnZVJhaWxpbmcoU0VHTUVOVF9MRU5HVEgpO1xuICAgICAgICByYWlsLnBvc2l0aW9uLnNldChzaWRlICogNC42NSwgMC4yNSwgMCk7XG4gICAgICAgIHNlZy5kZWNvR3JvdXAuYWRkKHJhaWwpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IGlzTmlnaHQgPSBiaW9tZSA9PT0gJ25pZ2h0X2p1bmdsZSc7XG4gICAgY29uc3QgaXNEZW5zZSA9IHRoaXMucXVhbGl0eSAhPT0gJ2xvdyc7XG5cbiAgICAvLyBSaWNoLCBsYXllcmVkIGJpb21lLXNwZWNpZmljIDNEIHNjZW5lcnkgYWxvbmcgYm90aCBzaWRlc1xuICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEsIDFdKSB7XG4gICAgICBjb25zdCB6QSA9IC1TRUdNRU5UX0xFTkdUSCAqIDAuMjggKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAzLjU7XG4gICAgICBjb25zdCB6QiA9IFNFR01FTlRfTEVOR1RIICogMC4yNiArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDMuNTtcblxuICAgICAgaWYgKGJpb21lID09PSAndHJvcGljYWxfanVuZ2xlJyB8fCBiaW9tZSA9PT0gJ25pZ2h0X2p1bmdsZScpIHtcbiAgICAgICAgLy8gTmVhci1wYXRoIGhlcm8gdHJlZSAoYWx0ZXJuYXRlIHJhaW5mb3Jlc3QgJiBwYWxtKVxuICAgICAgICBjb25zdCBuZWFyVHJlZSA9XG4gICAgICAgICAgTWF0aC5yYW5kb20oKSA8IDAuNjJcbiAgICAgICAgICAgID8gdGhpcy5zY2VuZXJ5Lm1ha2VSYWluZm9yZXN0VHJlZShpc05pZ2h0LCAwLjkyICsgTWF0aC5yYW5kb20oKSAqIDAuMzUpXG4gICAgICAgICAgICA6IHRoaXMuc2NlbmVyeS5tYWtlUGFsbVRyZWUoaXNOaWdodCwgMC45NSArIE1hdGgucmFuZG9tKCkgKiAwLjMpO1xuICAgICAgICBuZWFyVHJlZS5wb3NpdGlvbi5zZXQoc2lkZSAqICg3LjIgKyBNYXRoLnJhbmRvbSgpICogMi4yKSwgMCwgekEpO1xuICAgICAgICBuZWFyVHJlZS5yb3RhdGlvbi55ID0gTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyO1xuICAgICAgICBzZWcuZGVjb0dyb3VwLmFkZChuZWFyVHJlZSk7XG5cbiAgICAgICAgLy8gU2Vjb25kICYgdGhpcmQgbWlkLWdyb3VuZCBjYW5vcHkgdHJlZXMgZm9yIGRlbnNlIHRyb3BpY2FsIHJhaW5mb3Jlc3QgZGVwdGhcbiAgICAgICAgaWYgKGlzRGVuc2UpIHtcbiAgICAgICAgICBjb25zdCBtaWRUcmVlID1cbiAgICAgICAgICAgIE1hdGgucmFuZG9tKCkgPCAwLjU1XG4gICAgICAgICAgICAgID8gdGhpcy5zY2VuZXJ5Lm1ha2VSYWluZm9yZXN0VHJlZShpc05pZ2h0LCAxLjE1ICsgTWF0aC5yYW5kb20oKSAqIDAuNClcbiAgICAgICAgICAgICAgOiB0aGlzLnNjZW5lcnkubWFrZVBhbG1UcmVlKGlzTmlnaHQsIDEuMSArIE1hdGgucmFuZG9tKCkgKiAwLjMpO1xuICAgICAgICAgIG1pZFRyZWUucG9zaXRpb24uc2V0KHNpZGUgKiAoMTMuMCArIE1hdGgucmFuZG9tKCkgKiA0LjUpLCAwLCB6Qik7XG4gICAgICAgICAgbWlkVHJlZS5yb3RhdGlvbi55ID0gTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyO1xuICAgICAgICAgIHNlZy5kZWNvR3JvdXAuYWRkKG1pZFRyZWUpO1xuXG4gICAgICAgICAgY29uc3QgZmFyVHJlZSA9IHRoaXMuc2NlbmVyeS5tYWtlUmFpbmZvcmVzdFRyZWUoaXNOaWdodCwgMS4zNSArIE1hdGgucmFuZG9tKCkgKiAwLjM1KTtcbiAgICAgICAgICBmYXJUcmVlLnBvc2l0aW9uLnNldChzaWRlICogKDIxLjAgKyBNYXRoLnJhbmRvbSgpICogNi4wKSwgMCwgLXpCICogMC42KTtcbiAgICAgICAgICBzZWcuZGVjb0dyb3VwLmFkZChmYXJUcmVlKTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIERlbnNlIHJvYWRzaWRlIHVuZGVyZ3Jvd3RoOiBmbG93ZXJpbmcgYnVzaGVzLCBmZXJuIHJvc2V0dGVzICYgbW9zc3kgYm91bGRlcnNcbiAgICAgICAgY29uc3QgYnVzaCA9IHRoaXMuc2NlbmVyeS5tYWtlRmxvd2VyaW5nQnVzaChpc05pZ2h0LCAhaXNOaWdodCk7XG4gICAgICAgIGJ1c2gucG9zaXRpb24uc2V0KHNpZGUgKiAoNS42NSArIE1hdGgucmFuZG9tKCkgKiAwLjgpLCAwLCB6Qik7XG4gICAgICAgIHNlZy5kZWNvR3JvdXAuYWRkKGJ1c2gpO1xuXG4gICAgICAgIGNvbnN0IGZlcm4xID0gdGhpcy5zY2VuZXJ5Lm1ha2VGZXJuQ2x1c3RlcigxLjA1ICsgTWF0aC5yYW5kb20oKSAqIDAuNDUpO1xuICAgICAgICBmZXJuMS5wb3NpdGlvbi5zZXQoc2lkZSAqICg1LjIgKyBNYXRoLnJhbmRvbSgpICogMC43KSwgMC4wNSwgekEgKiAwLjUpO1xuICAgICAgICBzZWcuZGVjb0dyb3VwLmFkZChmZXJuMSk7XG5cbiAgICAgICAgaWYgKGlzRGVuc2UpIHtcbiAgICAgICAgICBjb25zdCBmZXJuMiA9IHRoaXMuc2NlbmVyeS5tYWtlRmVybkNsdXN0ZXIoMS4yICsgTWF0aC5yYW5kb20oKSAqIDAuNCk7XG4gICAgICAgICAgZmVybjIucG9zaXRpb24uc2V0KHNpZGUgKiAoOC41ICsgTWF0aC5yYW5kb20oKSAqIDIuMiksIDAuMDUsIC16QSAqIDAuNyk7XG4gICAgICAgICAgc2VnLmRlY29Hcm91cC5hZGQoZmVybjIpO1xuXG4gICAgICAgICAgaWYgKE1hdGgucmFuZG9tKCkgPCAwLjY1KSB7XG4gICAgICAgICAgICBjb25zdCByb2NrID0gdGhpcy5zY2VuZXJ5Lm1ha2VNb3NzeUJvdWxkZXIoMC44ICsgTWF0aC5yYW5kb20oKSAqIDAuNTUpO1xuICAgICAgICAgICAgcm9jay5wb3NpdGlvbi5zZXQoc2lkZSAqICg2LjIgKyBNYXRoLnJhbmRvbSgpICogMS40KSwgMCwgKHpBICsgekIpICogMC41KTtcbiAgICAgICAgICAgIHNlZy5kZWNvR3JvdXAuYWRkKHJvY2spO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChiaW9tZSA9PT0gJ2FuY2llbnRfdGVtcGxlJyB8fCBiaW9tZSA9PT0gJ2ZvcmdvdHRlbl9ydWlucycpIHtcbiAgICAgICAgY29uc3QgcnVpbmVkID0gYmlvbWUgPT09ICdmb3Jnb3R0ZW5fcnVpbnMnO1xuICAgICAgICBjb25zdCBoID0gcnVpbmVkID8gMy44ICsgTWF0aC5yYW5kb20oKSAqIDIuNiA6IDYuNDtcbiAgICAgICAgY29uc3QgcGlsbGFyID0gdGhpcy5zY2VuZXJ5Lm1ha2VUZW1wbGVQaWxsYXIoaCwgcnVpbmVkLCAhcnVpbmVkICYmIE1hdGgucmFuZG9tKCkgPCAwLjUpO1xuICAgICAgICBwaWxsYXIucG9zaXRpb24uc2V0KHNpZGUgKiA1LjksIDAsIHpBKTtcbiAgICAgICAgaWYgKHJ1aW5lZCkgcGlsbGFyLnJvdGF0aW9uLnogPSBzaWRlICogKDAuMDggKyBNYXRoLnJhbmRvbSgpICogMC4xKTtcbiAgICAgICAgc2VnLmRlY29Hcm91cC5hZGQocGlsbGFyKTtcblxuICAgICAgICAvLyBCYWNrZ3JvdW5kIGp1bmdsZSB0cmVlcyBmcmFtaW5nIHRoZSBhbmNpZW50IHJ1aW5zXG4gICAgICAgIGNvbnN0IGJnVHJlZSA9IHRoaXMuc2NlbmVyeS5tYWtlUmFpbmZvcmVzdFRyZWUoZmFsc2UsIDEuMTUpO1xuICAgICAgICBiZ1RyZWUucG9zaXRpb24uc2V0KHNpZGUgKiAoMTIuMiArIE1hdGgucmFuZG9tKCkgKiA0LjApLCAwLCB6Qik7XG4gICAgICAgIHNlZy5kZWNvR3JvdXAuYWRkKGJnVHJlZSk7XG5cbiAgICAgICAgY29uc3QgZmVybiA9IHRoaXMuc2NlbmVyeS5tYWtlRmVybkNsdXN0ZXIoMS4xKTtcbiAgICAgICAgZmVybi5wb3NpdGlvbi5zZXQoc2lkZSAqIDUuNCwgMC4wNSwgekIpO1xuICAgICAgICBzZWcuZGVjb0dyb3VwLmFkZChmZXJuKTtcblxuICAgICAgICBpZiAoIXJ1aW5lZCAmJiB0aGlzLmlkb2xUZW1wbGF0ZSAmJiBNYXRoLnJhbmRvbSgpIDwgMC40NSkge1xuICAgICAgICAgIGNvbnN0IGlkb2wgPSB0aGlzLmlkb2xUZW1wbGF0ZS5jbG9uZSh0cnVlKTtcbiAgICAgICAgICBpZG9sLnBvc2l0aW9uLnNldChzaWRlICogNy44LCAwLCB6QiAqIDAuNyk7XG4gICAgICAgICAgaWRvbC5yb3RhdGlvbi55ID0gc2lkZSA+IDAgPyAtTWF0aC5QSSAvIDIgOiBNYXRoLlBJIC8gMjtcbiAgICAgICAgICBpZG9sLnNjYWxlLnNldFNjYWxhcigxLjApO1xuICAgICAgICAgIHNlZy5kZWNvR3JvdXAuYWRkKGlkb2wpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGJpb21lID09PSAnd2F0ZXJmYWxsX3ZhbGxleScpIHtcbiAgICAgICAgLy8gUnVnZ2VkIGxheWVyZWQgY2xpZmYgd2FsbCB3aXRoIHN0YWdnZXJlZCBuYXR1cmFsIGhlaWdodCAmIG1vc3N5IGZvbGlhZ2UgbGVkZ2VzXG4gICAgICAgIGNvbnN0IGNsaWZmSCA9IDE1ICsgTWF0aC5yYW5kb20oKSAqIDQuNTtcbiAgICAgICAgY29uc3QgY2xpZmYgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMTAsIGNsaWZmSCwgU0VHTUVOVF9MRU5HVEggKiAwLjk2KSxcbiAgICAgICAgICB0aGlzLnNjZW5lcnkubWF0cy5jbGlmZk1hdFxuICAgICAgICApO1xuICAgICAgICBjbGlmZi5wb3NpdGlvbi5zZXQoc2lkZSAqIDE3LjUsIGNsaWZmSCAqIDAuNSAtIDIuMCwgMCk7XG4gICAgICAgIGNsaWZmLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgICAgICBzZWcuZGVjb0dyb3VwLmFkZChjbGlmZik7XG5cbiAgICAgICAgLy8gQ2xpZmYtdG9wIGx1c2ggY2Fub3B5IHRyZWVzXG4gICAgICAgIGNvbnN0IGNsaWZmVHJlZSA9IHRoaXMuc2NlbmVyeS5tYWtlUGFsbVRyZWUoZmFsc2UsIDEuMTUpO1xuICAgICAgICBjbGlmZlRyZWUucG9zaXRpb24uc2V0KHNpZGUgKiAxMy44LCBjbGlmZkggLSAyLjEsIHpBICogMC41KTtcbiAgICAgICAgc2VnLmRlY29Hcm91cC5hZGQoY2xpZmZUcmVlKTtcblxuICAgICAgICAvLyBDYXNjYWRpbmcgYW5pbWF0ZWQgd2F0ZXJmYWxsIHNoZWV0IHVzaW5nIHNjcm9sbGluZyB3YXRlciB0ZXh0dXJlXG4gICAgICAgIHRoaXMuc2NlbmVyeS5tYXRzLndhdGVyZmFsbE1hdC5tYXAgPSB0aGlzLndhdGVyVGV4O1xuICAgICAgICBjb25zdCBmYWxsID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICAgICAgbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoMy44LCBjbGlmZkgpLFxuICAgICAgICAgIHRoaXMuc2NlbmVyeS5tYXRzLndhdGVyZmFsbE1hdFxuICAgICAgICApO1xuICAgICAgICBmYWxsLnBvc2l0aW9uLnNldChzaWRlICogMTIuMzUsIGNsaWZmSCAqIDAuNSAtIDIuMCwgekEgKiAwLjM1KTtcbiAgICAgICAgZmFsbC5yb3RhdGlvbi55ID0gc2lkZSA+IDAgPyAtTWF0aC5QSSAvIDIgOiBNYXRoLlBJIC8gMjtcbiAgICAgICAgc2VnLmRlY29Hcm91cC5hZGQoZmFsbCk7XG5cbiAgICAgICAgLy8gRm9hbXkgbWlzdCBjbG91ZCBhdCB3YXRlcmZhbGwgYmFzZVxuICAgICAgICBjb25zdCBtaXN0ID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICAgICAgbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDIuNCwgMTAsIDgpLFxuICAgICAgICAgIHRoaXMuc2NlbmVyeS5tYXRzLm1pc3RNYXRcbiAgICAgICAgKTtcbiAgICAgICAgbWlzdC5zY2FsZS5zZXQoMC44LCAwLjU1LCAxLjQpO1xuICAgICAgICBtaXN0LnBvc2l0aW9uLnNldChzaWRlICogMTEuOCwgLTAuOCwgekEgKiAwLjM1KTtcbiAgICAgICAgc2VnLmRlY29Hcm91cC5hZGQobWlzdCk7XG4gICAgICB9IGVsc2UgaWYgKGJpb21lID09PSAnZGFya19jYXZlJykge1xuICAgICAgICAvLyBHbG93aW5nIGNhdmUgY3J5c3RhbCBjbHVzdGVyXG4gICAgICAgIGNvbnN0IGNyeXN0YWxDb2xvciA9IE1hdGgucmFuZG9tKCkgPCAwLjUgPyAweDNlZjJmZiA6IDB4ZDQ2YmZmO1xuICAgICAgICBjb25zdCBjcnlzdGFsTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgICBjb2xvcjogY3J5c3RhbENvbG9yLFxuICAgICAgICAgIGVtaXNzaXZlOiBjcnlzdGFsQ29sb3IsXG4gICAgICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDEuNixcbiAgICAgICAgICByb3VnaG5lc3M6IDAuMTgsXG4gICAgICAgICAgbWV0YWxuZXNzOiAwLjI1LFxuICAgICAgICB9KTtcbiAgICAgICAgZm9yIChsZXQgayA9IDA7IGsgPCAyOyBrKyspIHtcbiAgICAgICAgICBjb25zdCBjcnlzdGFsID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkNvbmVHZW9tZXRyeSgwLjQ1IC0gayAqIDAuMTQsIDIuNiAtIGsgKiAwLjgsIDUpLCBjcnlzdGFsTWF0KTtcbiAgICAgICAgICBjcnlzdGFsLnBvc2l0aW9uLnNldChzaWRlICogKDUuNiArIGsgKiAwLjYpLCAxLjEgLSBrICogMC4yNSwgekEgKyBrICogMC43KTtcbiAgICAgICAgICBjcnlzdGFsLnJvdGF0aW9uLnogPSBzaWRlICogKC0wLjI1IC0gayAqIDAuMTUpO1xuICAgICAgICAgIHNlZy5kZWNvR3JvdXAuYWRkKGNyeXN0YWwpO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gVGV4dHVyZWQgc3RvbmUgY2F2ZXJuIGFyY2hcbiAgICAgICAgaWYgKHNpZGUgPT09IC0xKSB7XG4gICAgICAgICAgY29uc3QgYXJjaCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICAgICAgbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkoNi42LCAwLjk1LCA3LCAxNCwgTWF0aC5QSSksXG4gICAgICAgICAgICB0aGlzLnNjZW5lcnkubWF0cy5jbGlmZk1hdFxuICAgICAgICAgICk7XG4gICAgICAgICAgYXJjaC5wb3NpdGlvbi5zZXQoMCwgMC42LCAwKTtcbiAgICAgICAgICBzZWcuZGVjb0dyb3VwLmFkZChhcmNoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzZXRGb3JjZWRCaW9tZShiaW9tZTogQmlvbWVJZCB8IG51bGwpOiB2b2lkIHtcbiAgICB0aGlzLmZvcmNlZEJpb21lID0gYmlvbWU7XG4gICAgaWYgKGJpb21lKSB7XG4gICAgICB0aGlzLmN1cnJlbnRCaW9tZSA9IGJpb21lO1xuICAgICAgZm9yIChjb25zdCBzZWcgb2YgdGhpcy5zZWdtZW50cykge1xuICAgICAgICB0aGlzLnBvcHVsYXRlU2VnbWVudERlY28oc2VnLCBiaW9tZSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlc2V0Rm9yTmV3UnVuKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgbyBvZiB0aGlzLm9ic3RhY2xlcykgdGhpcy53b3JsZEdyb3VwLnJlbW92ZShvLm1lc2gpO1xuICAgIGZvciAoY29uc3QgYyBvZiB0aGlzLmNvbGxlY3RpYmxlcykgdGhpcy53b3JsZEdyb3VwLnJlbW92ZShjLm1lc2gpO1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBvd2VyVXBzKSB0aGlzLndvcmxkR3JvdXAucmVtb3ZlKHAubWVzaCk7XG4gICAgdGhpcy5vYnN0YWNsZXMgPSBbXTtcbiAgICB0aGlzLmNvbGxlY3RpYmxlcyA9IFtdO1xuICAgIHRoaXMucG93ZXJVcHMgPSBbXTtcblxuICAgIHRoaXMuY3VycmVudEJpb21lID0gdGhpcy5mb3JjZWRCaW9tZSA/PyAndHJvcGljYWxfanVuZ2xlJztcbiAgICB0aGlzLm5leHRTcGF3blogPSAtMjg7XG4gICAgdGhpcy50ZW1wbGVQbGF6YS52aXNpYmxlID0gdHJ1ZTtcbiAgICB0aGlzLmFydGlmYWN0R3JvdXAudmlzaWJsZSA9IHRydWU7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuc2VnbWVudHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHogPSAxMCAtIGkgKiBTRUdNRU5UX0xFTkdUSDtcbiAgICAgIHRoaXMuc2VnbWVudHNbaV0ueiA9IHo7XG4gICAgICB0aGlzLnNlZ21lbnRzW2ldLmdyb3VwLnBvc2l0aW9uLnogPSB6O1xuICAgICAgdGhpcy5wb3B1bGF0ZVNlZ21lbnREZWNvKHRoaXMuc2VnbWVudHNbaV0sIHRoaXMuY3VycmVudEJpb21lKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgY2xlYXJPYnN0YWNsZXNOZWFyKHBsYXllclo6IG51bWJlciwgcmFkaXVzID0gMjYpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gdGhpcy5vYnN0YWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGlmIChNYXRoLmFicyh0aGlzLm9ic3RhY2xlc1tpXS56IC0gcGxheWVyWikgPCByYWRpdXMpIHtcbiAgICAgICAgdGhpcy53b3JsZEdyb3VwLnJlbW92ZSh0aGlzLm9ic3RhY2xlc1tpXS5tZXNoKTtcbiAgICAgICAgdGhpcy5vYnN0YWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzcGF3bkJ1cnN0KHBvczogVEhSRUUuVmVjdG9yMywgY29sb3JIZXg6IG51bWJlciwgY291bnQgPSAxMCk6IHZvaWQge1xuICAgIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7IGNvbG9yOiBjb2xvckhleCB9KTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IG0gPSBuZXcgVEhSRUUuTWVzaCh0aGlzLmJ1cnN0R2VvLCBtYXQpO1xuICAgICAgbS5wb3NpdGlvbi5jb3B5KHBvcyk7XG4gICAgICB0aGlzLnNjZW5lLmFkZChtKTtcbiAgICAgIHRoaXMuYnVyc3RQYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIG1lc2g6IG0sXG4gICAgICAgIHZlbDogbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICAgICAgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNS44LFxuICAgICAgICAgIDEuNCArIE1hdGgucmFuZG9tKCkgKiA0LjIsXG4gICAgICAgICAgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNS44XG4gICAgICAgICksXG4gICAgICAgIGxpZmU6IDAuNDIgKyBNYXRoLnJhbmRvbSgpICogMC4yNSxcbiAgICAgICAgbWF4TGlmZTogMC42NyxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzcGF3bkZvb3REdXN0KHBvczogVEhSRUUuVmVjdG9yMyk6IHZvaWQge1xuICAgIGlmICh0aGlzLnF1YWxpdHkgPT09ICdsb3cnKSByZXR1cm47XG4gICAgY29uc3QgbWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGQ5YzdhMyxcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC41NSxcbiAgICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICAgIH0pO1xuICAgIGNvbnN0IG0gPSBuZXcgVEhSRUUuTWVzaCh0aGlzLmJ1cnN0R2VvLCBtYXQpO1xuICAgIG0uc2NhbGUuc2V0U2NhbGFyKDEuMyk7XG4gICAgbS5wb3NpdGlvbi5zZXQocG9zLnggKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjI1LCAwLjE0LCBwb3MueiArIDAuMik7XG4gICAgdGhpcy5zY2VuZS5hZGQobSk7XG4gICAgdGhpcy5idXJzdFBhcnRpY2xlcy5wdXNoKHtcbiAgICAgIG1lc2g6IG0sXG4gICAgICB2ZWw6IG5ldyBUSFJFRS5WZWN0b3IzKChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDEuMSwgMC44ICsgTWF0aC5yYW5kb20oKSAqIDAuNywgMS40KSxcbiAgICAgIGxpZmU6IDAuMzIsXG4gICAgICBtYXhMaWZlOiAwLjMyLFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZShcbiAgICBkdDogbnVtYmVyLFxuICAgIHBsYXllclo6IG51bWJlcixcbiAgICBkaXN0YW5jZU1ldGVyczogbnVtYmVyLFxuICAgIHNwZWVkOiBudW1iZXIsXG4gICAgc3Bhd25FbmFibGVkOiBib29sZWFuXG4gICk6IEJpb21lSWQge1xuICAgIHRoaXMudGltZSArPSBkdDtcblxuICAgIC8vIFNlYW1sZXNzIGJpb21lIHRyYW5zaXRpb24gZXZlcnkgMjIwIG1ldGVyc1xuICAgIGNvbnN0IHRhcmdldEJpb21lID1cbiAgICAgIHRoaXMuZm9yY2VkQmlvbWUgPz8gQklPTUVfT1JERVJbTWF0aC5mbG9vcihkaXN0YW5jZU1ldGVycyAvIDIyMCkgJSBCSU9NRV9PUkRFUi5sZW5ndGhdO1xuICAgIHRoaXMuY3VycmVudEJpb21lID0gdGFyZ2V0QmlvbWU7XG5cbiAgICAvLyBTbW9vdGggc2t5IGRvbWUsIGZvZywgYW5kIGNpbmVtYXRpYyBsaWdodGluZyBpbnRlcnBvbGF0aW9uXG4gICAgY29uc3QgcGFsID0gQklPTUVfUEFMRVRURVNbdGFyZ2V0QmlvbWVdO1xuICAgIGNvbnN0IHRMZXJwID0gTWF0aC5taW4oMSwgZHQgKiAxLjgpO1xuICAgICh0aGlzLnNreVVuaWZvcm1zLnVUb3BDb2xvci52YWx1ZSBhcyBUSFJFRS5Db2xvcikubGVycChuZXcgVEhSRUUuQ29sb3IocGFsLnNreVRvcCksIHRMZXJwKTtcbiAgICAodGhpcy5za3lVbmlmb3Jtcy51TWlkQ29sb3IudmFsdWUgYXMgVEhSRUUuQ29sb3IpLmxlcnAobmV3IFRIUkVFLkNvbG9yKHBhbC5za3lNaWQpLCB0TGVycCk7XG4gICAgKHRoaXMuc2t5VW5pZm9ybXMudUhvcml6b25Db2xvci52YWx1ZSBhcyBUSFJFRS5Db2xvcikubGVycChuZXcgVEhSRUUuQ29sb3IocGFsLnNreUhvcml6b24pLCB0TGVycCk7XG4gICAgdGhpcy5za3lVbmlmb3Jtcy51U3VuSW50ZW5zaXR5LnZhbHVlICs9IChwYWwuc3VuSW50ZW5zaXR5IC0gKHRoaXMuc2t5VW5pZm9ybXMudVN1bkludGVuc2l0eS52YWx1ZSBhcyBudW1iZXIpKSAqIHRMZXJwO1xuXG4gICAgdGhpcy5mb2dDb2xvci5sZXJwKG5ldyBUSFJFRS5Db2xvcihwYWwuZm9nKSwgdExlcnApO1xuICAgIGlmICh0aGlzLnNjZW5lLmZvZyBpbnN0YW5jZW9mIFRIUkVFLkZvZykge1xuICAgICAgdGhpcy5zY2VuZS5mb2cuY29sb3IuY29weSh0aGlzLmZvZ0NvbG9yKTtcbiAgICAgIHRoaXMuc2NlbmUuZm9nLm5lYXIgKz0gKHBhbC5mb2dOZWFyIC0gdGhpcy5zY2VuZS5mb2cubmVhcikgKiB0TGVycDtcbiAgICAgIHRoaXMuc2NlbmUuZm9nLmZhciArPSAocGFsLmZvZ0ZhciAtIHRoaXMuc2NlbmUuZm9nLmZhcikgKiB0TGVycDtcbiAgICB9XG4gICAgdGhpcy5kaXJMaWdodC5jb2xvci5sZXJwKG5ldyBUSFJFRS5Db2xvcihwYWwuZGlyQ29sb3IpLCB0TGVycCk7XG4gICAgdGhpcy5kaXJMaWdodC5pbnRlbnNpdHkgKz0gKHBhbC5kaXJJbnRlbnNpdHkgLSB0aGlzLmRpckxpZ2h0LmludGVuc2l0eSkgKiB0TGVycDtcbiAgICB0aGlzLmhlbWlMaWdodC5jb2xvci5sZXJwKG5ldyBUSFJFRS5Db2xvcihwYWwuaGVtaVNreSksIHRMZXJwKTtcbiAgICB0aGlzLmhlbWlMaWdodC5ncm91bmRDb2xvci5sZXJwKG5ldyBUSFJFRS5Db2xvcihwYWwuaGVtaUdyb3VuZCksIHRMZXJwKTtcbiAgICB0aGlzLmhlbWlMaWdodC5pbnRlbnNpdHkgKz0gKHBhbC5oZW1pSW50ZW5zaXR5IC0gdGhpcy5oZW1pTGlnaHQuaW50ZW5zaXR5KSAqIHRMZXJwO1xuXG4gICAgLy8gQW5pbWF0ZSBzY3JvbGxpbmcgcml2ZXIgd2F0ZXJcbiAgICB0aGlzLndhdGVyVGV4Lm9mZnNldC55IC09IGR0ICogMC42NTtcbiAgICB0aGlzLndhdGVyVGV4Lm9mZnNldC54ICs9IGR0ICogMC4wODtcblxuICAgIC8vIEtlZXAgc2t5IGRvbWUsIG1vdW50YWluIHJhbmdlcywgYW5kIHN1biByYXlzIGFuY2hvcmVkIGFyb3VuZCBwbGF5ZXJcbiAgICB0aGlzLnNreURvbWUucG9zaXRpb24uc2V0KDAsIDAsIHBsYXllclopO1xuICAgIHRoaXMubW91bnRhaW5CYWNrZHJvcC5wb3NpdGlvbi56ID0gcGxheWVyWjtcbiAgICB0aGlzLm1vdW50YWluQmFja2Ryb3AudmlzaWJsZSA9IHRhcmdldEJpb21lICE9PSAnZGFya19jYXZlJztcblxuICAgIHRoaXMuc3VuUmF5cy5wb3NpdGlvbi5zZXQoMCwgMCwgcGxheWVyWik7XG4gICAgdGhpcy5zdW5SYXlzLnZpc2libGUgPSB0aGlzLnF1YWxpdHkgIT09ICdsb3cnICYmIHBhbC5zaG93U3VuUmF5cztcblxuICAgIC8vIFJvdGF0ZSBzdGFydGluZyBhcnRpZmFjdCB3aGVuIHZpc2libGVcbiAgICBpZiAodGhpcy5hcnRpZmFjdEdyb3VwLnZpc2libGUpIHtcbiAgICAgIHRoaXMuYXJ0aWZhY3RHcm91cC5yb3RhdGlvbi55ICs9IGR0ICogMS44O1xuICAgICAgdGhpcy5hcnRpZmFjdEdyb3VwLnBvc2l0aW9uLnkgPSAxLjIgKyBNYXRoLnNpbih0aGlzLnRpbWUgKiAyLjgpICogMC4xMjtcbiAgICB9XG4gICAgdGhpcy50ZW1wbGVQbGF6YS52aXNpYmxlID0gcGxheWVyWiA+IC00NjtcblxuICAgIC8vIFJlY3ljbGUgdHJhY2sgc2VnbWVudHMgYWhlYWQgb2YgcGxheWVyXG4gICAgbGV0IGZhcnRoZXN0WiA9IEluZmluaXR5O1xuICAgIGZvciAoY29uc3Qgc2VnIG9mIHRoaXMuc2VnbWVudHMpIHtcbiAgICAgIGlmIChzZWcueiA8IGZhcnRoZXN0WikgZmFydGhlc3RaID0gc2VnLno7XG4gICAgfVxuICAgIGZvciAoY29uc3Qgc2VnIG9mIHRoaXMuc2VnbWVudHMpIHtcbiAgICAgIGlmIChzZWcueiAtIHBsYXllclogPiBTRUdNRU5UX0xFTkdUSCAqIDEuMzUpIHtcbiAgICAgICAgZmFydGhlc3RaIC09IFNFR01FTlRfTEVOR1RIO1xuICAgICAgICBzZWcueiA9IGZhcnRoZXN0WjtcbiAgICAgICAgc2VnLmdyb3VwLnBvc2l0aW9uLnogPSBzZWcuejtcbiAgICAgICAgaWYgKHNlZy5iaW9tZSAhPT0gdGFyZ2V0QmlvbWUpIHtcbiAgICAgICAgICB0aGlzLnBvcHVsYXRlU2VnbWVudERlY28oc2VnLCB0YXJnZXRCaW9tZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBTcGF3biBvYnN0YWNsZXMsIGNvbGxlY3RpYmxlcywgYW5kIHBvd2VyLXVwcyBhaGVhZCBvZiBwbGF5ZXJcbiAgICBpZiAoc3Bhd25FbmFibGVkKSB7XG4gICAgICBjb25zdCBkaWZmaWN1bHR5ID0gTWF0aC5taW4oMSwgZGlzdGFuY2VNZXRlcnMgLyAxMjAwKTtcbiAgICAgIHdoaWxlICh0aGlzLm5leHRTcGF3blogPiBwbGF5ZXJaIC0gMTE1KSB7XG4gICAgICAgIHRoaXMuc3Bhd25QYXR0ZXJuQXQodGhpcy5uZXh0U3Bhd25aLCBkaWZmaWN1bHR5KTtcbiAgICAgICAgY29uc3QgZ2FwID0gTWF0aC5tYXgoMTIuNSwgMjAuNSAtIGRpZmZpY3VsdHkgKiA2LjUpICsgTWF0aC5yYW5kb20oKSAqIDQuNTtcbiAgICAgICAgdGhpcy5uZXh0U3Bhd25aIC09IGdhcDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgYW5pbWF0ZWQgb2JzdGFjbGVzICYgY2xlYW51cCBwYXNzZWQgb25lc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLm9ic3RhY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgbyA9IHRoaXMub2JzdGFjbGVzW2ldO1xuICAgICAgaWYgKG8udHlwZSA9PT0gJ3JvbGxpbmdfYm91bGRlcicpIHtcbiAgICAgICAgby56ICs9IGR0ICogKDQuNSArIHNwZWVkICogMC4xNik7XG4gICAgICAgIG8ubWVzaC5wb3NpdGlvbi56ID0gby56O1xuICAgICAgICBvLm1lc2guY2hpbGRyZW5bMF0ucm90YXRpb24ueCArPSBkdCAqIDQuMjtcbiAgICAgIH0gZWxzZSBpZiAoby50eXBlID09PSAnc3dpbmdpbmdfbG9nJykge1xuICAgICAgICBjb25zdCBzd2luZyA9IE1hdGguc2luKHRoaXMudGltZSAqIDIuNiArIG8ucGhhc2UpICogMi4yO1xuICAgICAgICBvLnggPSBzd2luZztcbiAgICAgICAgby5tZXNoLnBvc2l0aW9uLnggPSBvLng7XG4gICAgICAgIG8ubWVzaC5yb3RhdGlvbi56ID0gTWF0aC5jb3ModGhpcy50aW1lICogMi42ICsgby5waGFzZSkgKiAwLjI1O1xuICAgICAgfSBlbHNlIGlmIChvLnR5cGUgPT09ICdzcGlubmluZ19zdG9uZScpIHtcbiAgICAgICAgby5tZXNoLnJvdGF0aW9uLnkgKz0gZHQgKiAzLjg7XG4gICAgICB9IGVsc2UgaWYgKG8udHlwZSA9PT0gJ21vdmluZ19wbGF0Zm9ybScpIHtcbiAgICAgICAgby54ID0gTWF0aC5zaW4odGhpcy50aW1lICogMi4wICsgby5waGFzZSkgKiAyLjM7XG4gICAgICAgIG8ubWVzaC5wb3NpdGlvbi54ID0gby54O1xuICAgICAgfSBlbHNlIGlmIChvLnR5cGUgPT09ICdjb2xsYXBzaW5nX3BpbGxhcicgJiYgby56ID4gcGxheWVyWiAtIDI2KSB7XG4gICAgICAgIG8ubWVzaC5yb3RhdGlvbi56ID0gTWF0aC5taW4oMC40NSwgby5tZXNoLnJvdGF0aW9uLnogKyBkdCAqIDAuNTUpO1xuICAgICAgfVxuXG4gICAgICBpZiAoby56ID4gcGxheWVyWiArIDE2KSB7XG4gICAgICAgIHRoaXMud29ybGRHcm91cC5yZW1vdmUoby5tZXNoKTtcbiAgICAgICAgdGhpcy5vYnN0YWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEFuaW1hdGUgY29sbGVjdGlibGVzICYgY2xlYW51cFxuICAgIGZvciAobGV0IGkgPSB0aGlzLmNvbGxlY3RpYmxlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgYyA9IHRoaXMuY29sbGVjdGlibGVzW2ldO1xuICAgICAgaWYgKCFjLmNvbGxlY3RlZCkge1xuICAgICAgICBjLm1lc2gucm90YXRpb24ueSArPSBkdCAqIDMuMjtcbiAgICAgICAgYy5tZXNoLnBvc2l0aW9uLnkgPSBjLmJhc2VZICsgTWF0aC5zaW4odGhpcy50aW1lICogNCArIGMueikgKiAwLjEyO1xuICAgICAgfVxuICAgICAgaWYgKGMuY29sbGVjdGVkIHx8IGMueiA+IHBsYXllclogKyAxMikge1xuICAgICAgICB0aGlzLndvcmxkR3JvdXAucmVtb3ZlKGMubWVzaCk7XG4gICAgICAgIHRoaXMuY29sbGVjdGlibGVzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBbmltYXRlIHBvd2VyLXVwcyAmIGNsZWFudXBcbiAgICBmb3IgKGxldCBpID0gdGhpcy5wb3dlclVwcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucG93ZXJVcHNbaV07XG4gICAgICBpZiAoIXAuY29sbGVjdGVkKSB7XG4gICAgICAgIHAubWVzaC5yb3RhdGlvbi55ICs9IGR0ICogMi44O1xuICAgICAgICBwLm1lc2gucG9zaXRpb24ueSA9IHAueSArIE1hdGguc2luKHRoaXMudGltZSAqIDQuNSkgKiAwLjE4O1xuICAgICAgfVxuICAgICAgaWYgKHAuY29sbGVjdGVkIHx8IHAueiA+IHBsYXllclogKyAxMikge1xuICAgICAgICB0aGlzLndvcmxkR3JvdXAucmVtb3ZlKHAubWVzaCk7XG4gICAgICAgIHRoaXMucG93ZXJVcHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBhbWJpZW50IGdsb3dpbmcgcGFydGljbGVzIChzdW5saXQgcG9sbGVuIC8gZmlyZWZsaWVzIC8gY2F2ZSBzcG9yZXMpXG4gICAgY29uc3QgcE1hdCA9IHRoaXMuYW1iaWVudFBvaW50cy5tYXRlcmlhbCBhcyBUSFJFRS5Qb2ludHNNYXRlcmlhbDtcbiAgICBwTWF0LmNvbG9yLnNldEhleChcbiAgICAgIHRhcmdldEJpb21lID09PSAnbmlnaHRfanVuZ2xlJ1xuICAgICAgICA/IDB4ZDhmZjY2XG4gICAgICAgIDogdGFyZ2V0QmlvbWUgPT09ICdkYXJrX2NhdmUnXG4gICAgICAgICAgPyAweDZlZjJmZlxuICAgICAgICAgIDogMHhmZmU4OTRcbiAgICApO1xuICAgIHBNYXQuc2l6ZSA9IHRhcmdldEJpb21lID09PSAnbmlnaHRfanVuZ2xlJyB8fCB0YXJnZXRCaW9tZSA9PT0gJ2RhcmtfY2F2ZScgPyAwLjU4IDogMC40O1xuXG4gICAgY29uc3QgcG9zQXR0ciA9IHRoaXMuYW1iaWVudFBvaW50cy5nZW9tZXRyeS5nZXRBdHRyaWJ1dGUoJ3Bvc2l0aW9uJykgYXMgVEhSRUUuQnVmZmVyQXR0cmlidXRlO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5hbWJpZW50UG9zaXRpb25zLmxlbmd0aDsgaSArPSAzKSB7XG4gICAgICB0aGlzLmFtYmllbnRQb3NpdGlvbnNbaSArIDFdICs9IE1hdGguc2luKHRoaXMudGltZSAqIDEuOCArIGkpICogZHQgKiAwLjM1O1xuICAgICAgaWYgKHRoaXMuYW1iaWVudFBvc2l0aW9uc1tpICsgMl0gPiBwbGF5ZXJaICsgMTIpIHtcbiAgICAgICAgdGhpcy5hbWJpZW50UG9zaXRpb25zW2kgKyAyXSA9IHBsYXllclogLSA5NSAtIE1hdGgucmFuZG9tKCkgKiAyMDtcbiAgICAgICAgdGhpcy5hbWJpZW50UG9zaXRpb25zW2ldID0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMjg7XG4gICAgICAgIHRoaXMuYW1iaWVudFBvc2l0aW9uc1tpICsgMV0gPSAwLjYgKyBNYXRoLnJhbmRvbSgpICogOC4wO1xuICAgICAgfVxuICAgIH1cbiAgICBwb3NBdHRyLm5lZWRzVXBkYXRlID0gdHJ1ZTtcblxuICAgIC8vIFVwZGF0ZSBhbmltYXRlZCBmbHV0dGVyaW5nIGJ1dHRlcmZsaWVzXG4gICAgdGhpcy5idXR0ZXJmbHlHcm91cC52aXNpYmxlID0gdGhpcy5xdWFsaXR5ICE9PSAnbG93JyAmJiBwYWwuc2hvd0J1dHRlcmZsaWVzO1xuICAgIGlmICh0aGlzLmJ1dHRlcmZseUdyb3VwLnZpc2libGUpIHtcbiAgICAgIGZvciAoY29uc3QgYiBvZiB0aGlzLmJ1dHRlcmZsaWVzKSB7XG4gICAgICAgIGNvbnN0IGZsYXAgPSBNYXRoLnNpbih0aGlzLnRpbWUgKiAxNiArIGIucGhhc2UpICogMC45NTtcbiAgICAgICAgYi5sZWZ0V2luZy5yb3RhdGlvbi55ID0gZmxhcDtcbiAgICAgICAgYi5yaWdodFdpbmcucm90YXRpb24ueSA9IC1mbGFwO1xuICAgICAgICBiLmdyb3VwLnBvc2l0aW9uLnggPSBiLmJhc2VYICsgTWF0aC5zaW4odGhpcy50aW1lICogYi5zcGVlZCArIGIucGhhc2UpICogMS40O1xuICAgICAgICBiLmdyb3VwLnBvc2l0aW9uLnkgPSBiLmJhc2VZICsgTWF0aC5jb3ModGhpcy50aW1lICogYi5zcGVlZCAqIDEuMyArIGIucGhhc2UpICogMC41NTtcbiAgICAgICAgaWYgKGIuZ3JvdXAucG9zaXRpb24ueiA+IHBsYXllclogKyA4KSB7XG4gICAgICAgICAgYi5ncm91cC5wb3NpdGlvbi56ID0gcGxheWVyWiAtIDU1IC0gTWF0aC5yYW5kb20oKSAqIDI1O1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGRyaWZ0aW5nIGZhbGxpbmcgbGVhdmVzXG4gICAgdGhpcy5sZWFmR3JvdXAudmlzaWJsZSA9IHRoaXMucXVhbGl0eSAhPT0gJ2xvdycgJiYgdGFyZ2V0QmlvbWUgIT09ICdkYXJrX2NhdmUnO1xuICAgIGlmICh0aGlzLmxlYWZHcm91cC52aXNpYmxlKSB7XG4gICAgICBmb3IgKGNvbnN0IGxmIG9mIHRoaXMuZmFsbGluZ0xlYXZlcykge1xuICAgICAgICBsZi5tZXNoLnBvc2l0aW9uLnkgLT0gbGYudnkgKiBkdDtcbiAgICAgICAgbGYubWVzaC5wb3NpdGlvbi54ICs9IE1hdGguc2luKHRoaXMudGltZSAqIDIuMiArIGxmLnBoYXNlKSAqIGxmLnN3YXlBbXAgKiBkdDtcbiAgICAgICAgbGYubWVzaC5yb3RhdGlvbi54ICs9IGR0ICogMS44O1xuICAgICAgICBsZi5tZXNoLnJvdGF0aW9uLnogKz0gZHQgKiAxLjM7XG4gICAgICAgIGlmIChsZi5tZXNoLnBvc2l0aW9uLnkgPCAwLjIgfHwgbGYubWVzaC5wb3NpdGlvbi56ID4gcGxheWVyWiArIDEwKSB7XG4gICAgICAgICAgbGYubWVzaC5wb3NpdGlvbi5zZXQoXG4gICAgICAgICAgICAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxOCxcbiAgICAgICAgICAgIDcuNSArIE1hdGgucmFuZG9tKCkgKiA0LFxuICAgICAgICAgICAgcGxheWVyWiAtIDE1IC0gTWF0aC5yYW5kb20oKSAqIDc1XG4gICAgICAgICAgKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBidXJzdCAmIGZvb3RzdGVwIGR1c3QgcGFydGljbGVzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuYnVyc3RQYXJ0aWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGJwID0gdGhpcy5idXJzdFBhcnRpY2xlc1tpXTtcbiAgICAgIGJwLmxpZmUgLT0gZHQ7XG4gICAgICBicC52ZWwueSAtPSAxMCAqIGR0O1xuICAgICAgYnAubWVzaC5wb3NpdGlvbi5hZGRTY2FsZWRWZWN0b3IoYnAudmVsLCBkdCk7XG4gICAgICBicC5tZXNoLnNjYWxlLnNldFNjYWxhcihNYXRoLm1heCgwLjAxLCBicC5saWZlIC8gYnAubWF4TGlmZSkpO1xuICAgICAgaWYgKGJwLmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLnNjZW5lLnJlbW92ZShicC5tZXNoKTtcbiAgICAgICAgdGhpcy5idXJzdFBhcnRpY2xlcy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHRhcmdldEJpb21lO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blBhdHRlcm5BdCh6OiBudW1iZXIsIGRpZmZpY3VsdHk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGxhbmVzID0gWy0xLCAwLCAxXTtcbiAgICBjb25zdCBzYWZlTGFuZSA9IGxhbmVzW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIDMpXTtcblxuICAgIGNvbnN0IHBvb2xCYXNpYzogT2JzdGFjbGVUeXBlW10gPSBbXG4gICAgICAnZmFsbGVuX3RyZWUnLFxuICAgICAgJ3JvY2snLFxuICAgICAgJ3dvb2Rlbl9iYXJyaWVyJyxcbiAgICAgICdsb3dfYnJhbmNoJyxcbiAgICAgICdwaXQnLFxuICAgICAgJ2Jyb2tlbl9icmlkZ2UnLFxuICAgIF07XG4gICAgY29uc3QgcG9vbEFkdmFuY2VkOiBPYnN0YWNsZVR5cGVbXSA9IFtcbiAgICAgICdyb2xsaW5nX2JvdWxkZXInLFxuICAgICAgJ3N3aW5naW5nX2xvZycsXG4gICAgICAnc3RvbmVfdHJhcCcsXG4gICAgICAnY29sbGFwc2luZ19waWxsYXInLFxuICAgICAgJ21vdmluZ19wbGF0Zm9ybScsXG4gICAgICAnc3Bpbm5pbmdfc3RvbmUnLFxuICAgIF07XG5cbiAgICBjb25zdCBhdmFpbGFibGU6IE9ic3RhY2xlVHlwZVtdID1cbiAgICAgIGRpZmZpY3VsdHkgPiAwLjI1ID8gWy4uLnBvb2xCYXNpYywgLi4ucG9vbEFkdmFuY2VkXSA6IFsuLi5wb29sQmFzaWMsICdzdG9uZV90cmFwJywgJ3JvbGxpbmdfYm91bGRlciddO1xuXG4gICAgY29uc3QgYmxvY2tDb3VudCA9IE1hdGgucmFuZG9tKCkgPCAwLjQyICsgZGlmZmljdWx0eSAqIDAuMyA/IDIgOiAxO1xuICAgIGNvbnN0IGJsb2NrZWRMYW5lcyA9IGxhbmVzLmZpbHRlcigobCkgPT4gbCAhPT0gc2FmZUxhbmUpO1xuICAgIGlmIChibG9ja0NvdW50ID09PSAxKSB7XG4gICAgICBibG9ja2VkTGFuZXMuc3BsaWNlKE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIGJsb2NrZWRMYW5lcy5sZW5ndGgpLCAxKTtcbiAgICB9XG5cbiAgICBmb3IgKGNvbnN0IGxhbmUgb2YgYmxvY2tlZExhbmVzKSB7XG4gICAgICBjb25zdCB0eXBlID0gYXZhaWxhYmxlW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIGF2YWlsYWJsZS5sZW5ndGgpXTtcbiAgICAgIHRoaXMuc3Bhd25PYnN0YWNsZSh0eXBlLCBsYW5lLCB6KTtcbiAgICB9XG5cbiAgICBpZiAoTWF0aC5yYW5kb20oKSA8IDAuMzUpIHtcbiAgICAgIGNvbnN0IHBhc3NhYmxlVHlwZTogT2JzdGFjbGVUeXBlID0gTWF0aC5yYW5kb20oKSA8IDAuNSA/ICdmYWxsZW5fdHJlZScgOiAnbG93X2JyYW5jaCc7XG4gICAgICB0aGlzLnNwYXduT2JzdGFjbGUocGFzc2FibGVUeXBlLCBzYWZlTGFuZSwgeik7XG4gICAgICBpZiAocGFzc2FibGVUeXBlID09PSAnZmFsbGVuX3RyZWUnKSB7XG4gICAgICAgIHRoaXMuc3Bhd25Db2luQXJjKHNhZmVMYW5lLCB6KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuc3Bhd25Db2luTGluZShzYWZlTGFuZSwgeiArIDMsIDUsIDAuNTUpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBwYXR0ZXJuUm9sbCA9IE1hdGgucmFuZG9tKCk7XG4gICAgICBpZiAocGF0dGVyblJvbGwgPCAwLjQpIHtcbiAgICAgICAgdGhpcy5zcGF3bkNvaW5MaW5lKHNhZmVMYW5lLCB6ICsgNCwgNSwgMS4wKTtcbiAgICAgIH0gZWxzZSBpZiAocGF0dGVyblJvbGwgPCAwLjY1KSB7XG4gICAgICAgIHRoaXMuc3Bhd25Db2luWmlnemFnKHogKyA0KTtcbiAgICAgIH0gZWxzZSBpZiAocGF0dGVyblJvbGwgPCAwLjg1KSB7XG4gICAgICAgIHRoaXMuc3Bhd25Db2luQXJjKHNhZmVMYW5lLCB6KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGZvciAoY29uc3QgbCBvZiBsYW5lcykge1xuICAgICAgICAgIGlmICghYmxvY2tlZExhbmVzLmluY2x1ZGVzKGwpKSB7XG4gICAgICAgICAgICB0aGlzLnNwYXduQ29pbkxpbmUobCwgeiArIDIsIDMsIDEuMCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgcmFyZVJvbGwgPSBNYXRoLnJhbmRvbSgpO1xuICAgIGlmIChyYXJlUm9sbCA8IDAuMTQpIHtcbiAgICAgIHRoaXMuc3Bhd25Db2xsZWN0aWJsZSgnZGlhbW9uZCcsIHNhZmVMYW5lLCB6IC0gNSwgMS4zNSk7XG4gICAgfSBlbHNlIGlmIChyYXJlUm9sbCA8IDAuMTkpIHtcbiAgICAgIHRoaXMuc3Bhd25Db2xsZWN0aWJsZSgnY2hlc3QnLCBzYWZlTGFuZSwgeiAtIDYsIDAuNjUpO1xuICAgIH0gZWxzZSBpZiAocmFyZVJvbGwgPCAwLjIyKSB7XG4gICAgICB0aGlzLnNwYXduQ29sbGVjdGlibGUoJ215c3RlcnlfYm94Jywgc2FmZUxhbmUsIHogLSA2LCAwLjkpO1xuICAgIH0gZWxzZSBpZiAocmFyZVJvbGwgPCAwLjI0KSB7XG4gICAgICB0aGlzLnNwYXduQ29sbGVjdGlibGUoJ2FydGlmYWN0Jywgc2FmZUxhbmUsIHogLSA2LCAxLjI1KTtcbiAgICB9XG5cbiAgICBpZiAoTWF0aC5yYW5kb20oKSA8IDAuMTYpIHtcbiAgICAgIGNvbnN0IHR5cGVzOiBQb3dlclVwVHlwZVtdID0gWydtYWduZXQnLCAnc2hpZWxkJywgJ3NwZWVkJywgJ2RvdWJsZV9jb2lucycsICdtdWx0aXBsaWVyJywgJ3N1cGVyX2p1bXAnXTtcbiAgICAgIGNvbnN0IHBUeXBlID0gdHlwZXNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogdHlwZXMubGVuZ3RoKV07XG4gICAgICB0aGlzLnNwYXduUG93ZXJVcChwVHlwZSwgc2FmZUxhbmUsIHogLSA4KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduT2JzdGFjbGUodHlwZTogT2JzdGFjbGVUeXBlLCBsYW5lOiBudW1iZXIsIHo6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHggPSBMQU5FX1BPU0lUSU9OU1tsYW5lICsgMV07XG4gICAgY29uc3QgZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGcucG9zaXRpb24uc2V0KHgsIDAsIHopO1xuXG4gICAgbGV0IGhhbGZXaWR0aCA9IDAuODU7XG4gICAgbGV0IGhhbGZEZXB0aCA9IDAuNztcbiAgICBsZXQgbWluWSA9IDA7XG4gICAgbGV0IG1heFkgPSAxLjg7XG4gICAgbGV0IGFjdGlvblJlcXVpcmVkOiAnanVtcCcgfCAnc2xpZGUnIHwgJ2RvZGdlJyA9ICdkb2RnZSc7XG4gICAgbGV0IGZhdGFsID0gZmFsc2U7XG5cbiAgICBpZiAodHlwZSA9PT0gJ2ZhbGxlbl90cmVlJykge1xuICAgICAgY29uc3QgbG9nID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC40MiwgMC40OCwgMi4yNSwgMTApLCB0aGlzLnRydW5rTWF0KTtcbiAgICAgIGxvZy5yb3RhdGlvbi56ID0gTWF0aC5QSSAvIDI7XG4gICAgICBsb2cucG9zaXRpb24ueSA9IDAuNDU7XG4gICAgICBsb2cuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBnLmFkZChsb2cpO1xuICAgICAgLy8gTW9zcyAmIHN0dWJieSBicmFuY2ggZGV0YWlsXG4gICAgICBjb25zdCBzdHViID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4xMSwgMC4xNiwgMC41NSwgNiksIHRoaXMudHJ1bmtNYXQpO1xuICAgICAgc3R1Yi5wb3NpdGlvbi5zZXQoMC41NSwgMC43OCwgMC4xKTtcbiAgICAgIHN0dWIucm90YXRpb24ueiA9IC0wLjU7XG4gICAgICBnLmFkZChzdHViKTtcbiAgICAgIGNvbnN0IG1vc3MgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuRG9kZWNhaGVkcm9uR2VvbWV0cnkoMC4zMiwgMCksIHRoaXMuZm9saWFnZU1hdCk7XG4gICAgICBtb3NzLnNjYWxlLnNldCgxLjgsIDAuNSwgMC45KTtcbiAgICAgIG1vc3MucG9zaXRpb24uc2V0KC0wLjM1LCAwLjg2LCAwKTtcbiAgICAgIGcuYWRkKG1vc3MpO1xuICAgICAgbWF4WSA9IDAuOTI7XG4gICAgICBhY3Rpb25SZXF1aXJlZCA9ICdqdW1wJztcbiAgICB9IGVsc2UgaWYgKHR5cGUgPT09ICdsb3dfYnJhbmNoJykge1xuICAgICAgZm9yIChjb25zdCBzeCBvZiBbLTEuMDIsIDEuMDJdKSB7XG4gICAgICAgIGNvbnN0IHBvc3QgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjE0LCAwLjE4LCAyLjY1LCA4KSwgdGhpcy50cnVua01hdCk7XG4gICAgICAgIHBvc3QucG9zaXRpb24uc2V0KHN4LCAxLjMyLCAwKTtcbiAgICAgICAgcG9zdC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgICAgZy5hZGQocG9zdCk7XG4gICAgICB9XG4gICAgICBjb25zdCBicmFuY2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjMsIDAuMzYsIDIuMzgsIDEwKSwgdGhpcy50cnVua01hdCk7XG4gICAgICBicmFuY2gucm90YXRpb24ueiA9IE1hdGguUEkgLyAyO1xuICAgICAgYnJhbmNoLnBvc2l0aW9uLnkgPSAxLjYyO1xuICAgICAgYnJhbmNoLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgZy5hZGQoYnJhbmNoKTtcbiAgICAgIGZvciAoY29uc3QgbHggb2YgWy0wLjc1LCAwLCAwLjc1XSkge1xuICAgICAgICBjb25zdCBwdWZmID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkljb3NhaGVkcm9uR2VvbWV0cnkoMC41NSwgMSksIHRoaXMuZm9saWFnZU1hdCk7XG4gICAgICAgIHB1ZmYuc2NhbGUuc2V0KDEuMiwgMC42NSwgMC45NSk7XG4gICAgICAgIHB1ZmYucG9zaXRpb24uc2V0KGx4LCAyLjA4LCAwKTtcbiAgICAgICAgZy5hZGQocHVmZik7XG4gICAgICB9XG4gICAgICBtaW5ZID0gMS4xNTtcbiAgICAgIG1heFkgPSAyLjU1O1xuICAgICAgYWN0aW9uUmVxdWlyZWQgPSAnc2xpZGUnO1xuICAgIH0gZWxzZSBpZiAodHlwZSA9PT0gJ3dvb2Rlbl9iYXJyaWVyJykge1xuICAgICAgY29uc3QgYm9hcmQgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMi4wMiwgMS4wNSwgMC40MiksIHRoaXMud29vZE9ic01hdCk7XG4gICAgICBib2FyZC5wb3NpdGlvbi55ID0gMC41NTtcbiAgICAgIGJvYXJkLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgZy5hZGQoYm9hcmQpO1xuICAgICAgY29uc3Qgc3RyaXBlID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDIuMDYsIDAuMTYsIDAuNDYpLCB0aGlzLmdvbGRNYXQpO1xuICAgICAgc3RyaXBlLnBvc2l0aW9uLnkgPSAwLjkyO1xuICAgICAgZy5hZGQoc3RyaXBlKTtcbiAgICAgIG1heFkgPSAxLjA4O1xuICAgICAgYWN0aW9uUmVxdWlyZWQgPSAnanVtcCc7XG4gICAgfSBlbHNlIGlmICh0eXBlID09PSAncm9jaycgfHwgdHlwZSA9PT0gJ3N0b25lX3RyYXAnKSB7XG4gICAgICBjb25zdCByb2NrID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkRvZGVjYWhlZHJvbkdlb21ldHJ5KDAuOTUsIDEpLCB0aGlzLnN0b25lTWF0KTtcbiAgICAgIHJvY2sucG9zaXRpb24ueSA9IDAuOTtcbiAgICAgIHJvY2suY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBnLmFkZChyb2NrKTtcbiAgICAgIGlmICh0eXBlID09PSAnc3RvbmVfdHJhcCcpIHtcbiAgICAgICAgY29uc3Qgc3Bpa2UgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ29uZUdlb21ldHJ5KDAuMzIsIDAuOSwgNiksIHRoaXMuZ29sZE1hdCk7XG4gICAgICAgIHNwaWtlLnBvc2l0aW9uLnkgPSAxLjk7XG4gICAgICAgIGcuYWRkKHNwaWtlKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IG1vc3MgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuRG9kZWNhaGVkcm9uR2VvbWV0cnkoMC41LCAwKSwgdGhpcy5mb2xpYWdlTWF0KTtcbiAgICAgICAgbW9zcy5zY2FsZS5zZXQoMS4yLCAwLjQsIDEuMCk7XG4gICAgICAgIG1vc3MucG9zaXRpb24uc2V0KDAsIDEuNjgsIDApO1xuICAgICAgICBnLmFkZChtb3NzKTtcbiAgICAgIH1cbiAgICAgIG1heFkgPSAyLjE7XG4gICAgICBhY3Rpb25SZXF1aXJlZCA9ICdkb2RnZSc7XG4gICAgfSBlbHNlIGlmICh0eXBlID09PSAncGl0JyB8fCB0eXBlID09PSAnYnJva2VuX2JyaWRnZScpIHtcbiAgICAgIGNvbnN0IHBpdCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMi4xNSwgMC4xNiwgMi44KSxcbiAgICAgICAgbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHsgY29sb3I6IDB4MDUwYjBlIH0pXG4gICAgICApO1xuICAgICAgcGl0LnBvc2l0aW9uLnkgPSAwLjAyO1xuICAgICAgZy5hZGQocGl0KTtcbiAgICAgIGNvbnN0IHJpbSA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMi4yNSwgMC4xOCwgMC4zKSxcbiAgICAgICAgdHlwZSA9PT0gJ2Jyb2tlbl9icmlkZ2UnID8gdGhpcy53b29kT2JzTWF0IDogdGhpcy5zdG9uZU1hdFxuICAgICAgKTtcbiAgICAgIHJpbS5wb3NpdGlvbi5zZXQoMCwgMC4wOSwgMS40KTtcbiAgICAgIGcuYWRkKHJpbSk7XG4gICAgICBoYWxmRGVwdGggPSAxLjI1O1xuICAgICAgbWF4WSA9IDAuMzU7XG4gICAgICBhY3Rpb25SZXF1aXJlZCA9ICdqdW1wJztcbiAgICAgIGZhdGFsID0gdHJ1ZTtcbiAgICB9IGVsc2UgaWYgKHR5cGUgPT09ICdyb2xsaW5nX2JvdWxkZXInKSB7XG4gICAgICBjb25zdCBiYWxsID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkljb3NhaGVkcm9uR2VvbWV0cnkoMC45NCwgMSksIHRoaXMuc3RvbmVNYXQpO1xuICAgICAgYmFsbC5wb3NpdGlvbi55ID0gMC45NDtcbiAgICAgIGJhbGwuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBnLmFkZChiYWxsKTtcbiAgICAgIG1heFkgPSAxLjg1O1xuICAgICAgYWN0aW9uUmVxdWlyZWQgPSAnZG9kZ2UnO1xuICAgIH0gZWxzZSBpZiAodHlwZSA9PT0gJ3N3aW5naW5nX2xvZycpIHtcbiAgICAgIGNvbnN0IGxvZyA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMzUsIDAuMzgsIDEuOCwgMTApLCB0aGlzLnRydW5rTWF0KTtcbiAgICAgIGxvZy5wb3NpdGlvbi55ID0gMS4xNTtcbiAgICAgIGxvZy5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGcuYWRkKGxvZyk7XG4gICAgICBtYXhZID0gMi4wO1xuICAgICAgYWN0aW9uUmVxdWlyZWQgPSAnZG9kZ2UnO1xuICAgIH0gZWxzZSBpZiAodHlwZSA9PT0gJ2NvbGxhcHNpbmdfcGlsbGFyJykge1xuICAgICAgY29uc3QgY29sID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC40OCwgMC41NSwgMy4yLCA4KSwgdGhpcy5zdG9uZU1hdCk7XG4gICAgICBjb2wucG9zaXRpb24ueSA9IDEuNjtcbiAgICAgIGNvbC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGcuYWRkKGNvbCk7XG4gICAgICBtYXhZID0gMy4yO1xuICAgICAgYWN0aW9uUmVxdWlyZWQgPSAnZG9kZ2UnO1xuICAgIH0gZWxzZSBpZiAodHlwZSA9PT0gJ21vdmluZ19wbGF0Zm9ybScpIHtcbiAgICAgIGNvbnN0IHBsYXQgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMS45LCAwLjk1LCAxLjEpLCB0aGlzLnN0b25lTWF0KTtcbiAgICAgIHBsYXQucG9zaXRpb24ueSA9IDAuNTtcbiAgICAgIHBsYXQuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBnLmFkZChwbGF0KTtcbiAgICAgIG1heFkgPSAxLjA7XG4gICAgICBhY3Rpb25SZXF1aXJlZCA9ICdqdW1wJztcbiAgICB9IGVsc2UgaWYgKHR5cGUgPT09ICdzcGlubmluZ19zdG9uZScpIHtcbiAgICAgIGNvbnN0IGJhciA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgyLjEsIDAuNTUsIDAuNTUpLCB0aGlzLnN0b25lTWF0KTtcbiAgICAgIGJhci5wb3NpdGlvbi55ID0gMC44NTtcbiAgICAgIGJhci5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGcuYWRkKGJhcik7XG4gICAgICBjb25zdCBodWIgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjM1LCAwLjM1LCAxLjQsIDgpLCB0aGlzLmdvbGRNYXQpO1xuICAgICAgaHViLnBvc2l0aW9uLnkgPSAwLjc7XG4gICAgICBnLmFkZChodWIpO1xuICAgICAgbWF4WSA9IDEuMztcbiAgICAgIGFjdGlvblJlcXVpcmVkID0gJ2p1bXAnO1xuICAgIH1cblxuICAgIHRoaXMud29ybGRHcm91cC5hZGQoZyk7XG4gICAgdGhpcy5vYnN0YWNsZXMucHVzaCh7XG4gICAgICBpZDogdGhpcy5uZXh0T2JzdGFjbGVJZCsrLFxuICAgICAgdHlwZSxcbiAgICAgIGxhbmUsXG4gICAgICB4LFxuICAgICAgeixcbiAgICAgIGhhbGZXaWR0aCxcbiAgICAgIGhhbGZEZXB0aCxcbiAgICAgIG1pblksXG4gICAgICBtYXhZLFxuICAgICAgYWN0aW9uUmVxdWlyZWQsXG4gICAgICBmYXRhbCxcbiAgICAgIG1lc2g6IGcsXG4gICAgICBwYXNzZWQ6IGZhbHNlLFxuICAgICAgbmVhck1pc3NBd2FyZGVkOiBmYWxzZSxcbiAgICAgIHBoYXNlOiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduQ29pbkxpbmUobGFuZTogbnVtYmVyLCBzdGFydFo6IG51bWJlciwgY291bnQ6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICB0aGlzLnNwYXduQ29sbGVjdGlibGUoJ2NvaW4nLCBsYW5lLCBzdGFydFogLSBpICogMS44NSwgeSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkNvaW5BcmMobGFuZTogbnVtYmVyLCBjZW50ZXJaOiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gLTI7IGkgPD0gMjsgaSsrKSB7XG4gICAgICBjb25zdCBhcmNZID0gMS4wICsgKDQgLSBpICogaSkgKiAwLjM2O1xuICAgICAgdGhpcy5zcGF3bkNvbGxlY3RpYmxlKCdjb2luJywgbGFuZSwgY2VudGVyWiAtIGkgKiAxLjQ1LCBhcmNZKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduQ29pblppZ3phZyhzdGFydFo6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNlcSA9IFstMSwgMCwgMSwgMCwgLTFdO1xuICAgIHNlcS5mb3JFYWNoKChsLCBpZHgpID0+IHtcbiAgICAgIHRoaXMuc3Bhd25Db2xsZWN0aWJsZSgnY29pbicsIGwsIHN0YXJ0WiAtIGlkeCAqIDIuMSwgMS4wKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25Db2xsZWN0aWJsZSh0eXBlOiBDb2xsZWN0aWJsZVR5cGUsIGxhbmU6IG51bWJlciwgejogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCB4ID0gTEFORV9QT1NJVElPTlNbbGFuZSArIDFdO1xuICAgIGxldCBtZXNoOiBUSFJFRS5PYmplY3QzRDtcblxuICAgIGlmICh0eXBlID09PSAnY29pbicpIHtcbiAgICAgIGNvbnN0IGNvaW4gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjM4LCAwLjM4LCAwLjEsIDE0KSwgdGhpcy5nb2xkTWF0KTtcbiAgICAgIGNvaW4ucm90YXRpb24ueCA9IE1hdGguUEkgLyAyO1xuICAgICAgbWVzaCA9IGNvaW47XG4gICAgfSBlbHNlIGlmICh0eXBlID09PSAnZGlhbW9uZCcpIHtcbiAgICAgIG1lc2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuT2N0YWhlZHJvbkdlb21ldHJ5KDAuNDUsIDApLCB0aGlzLmRpYW1vbmRNYXQpO1xuICAgIH0gZWxzZSBpZiAodHlwZSA9PT0gJ2NoZXN0Jykge1xuICAgICAgY29uc3QgZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgICAgY29uc3QgYm94ID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuODUsIDAuNTgsIDAuNiksIHRoaXMud29vZE9ic01hdCk7XG4gICAgICBjb25zdCB0cmltID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuOSwgMC4xNiwgMC42NCksIHRoaXMuZ29sZE1hdCk7XG4gICAgICB0cmltLnBvc2l0aW9uLnkgPSAwLjE2O1xuICAgICAgZy5hZGQoYm94LCB0cmltKTtcbiAgICAgIG1lc2ggPSBnO1xuICAgIH0gZWxzZSBpZiAodHlwZSA9PT0gJ215c3RlcnlfYm94Jykge1xuICAgICAgY29uc3QgYm94ID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjcyLCAwLjcyLCAwLjcyKSxcbiAgICAgICAgbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgICBjb2xvcjogMHhiOTRmZmYsXG4gICAgICAgICAgZW1pc3NpdmU6IDB4NmIxZGI4LFxuICAgICAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjY1LFxuICAgICAgICAgIHJvdWdobmVzczogMC4yNSxcbiAgICAgICAgfSlcbiAgICAgICk7XG4gICAgICBtZXNoID0gYm94O1xuICAgIH0gZWxzZSB7XG4gICAgICBtZXNoID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlRvcnVzS25vdEdlb21ldHJ5KDAuMjgsIDAuMDksIDI4LCA2KSwgdGhpcy5nb2xkTWF0KTtcbiAgICB9XG5cbiAgICBtZXNoLnBvc2l0aW9uLnNldCh4LCB5LCB6KTtcbiAgICB0aGlzLndvcmxkR3JvdXAuYWRkKG1lc2gpO1xuICAgIHRoaXMuY29sbGVjdGlibGVzLnB1c2goeyB0eXBlLCBsYW5lLCB4LCB5LCB6LCBtZXNoLCBjb2xsZWN0ZWQ6IGZhbHNlLCBiYXNlWTogeSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25Qb3dlclVwKHR5cGU6IFBvd2VyVXBUeXBlLCBsYW5lOiBudW1iZXIsIHo6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHggPSBMQU5FX1BPU0lUSU9OU1tsYW5lICsgMV07XG4gICAgY29uc3QgY29sb3JNYXA6IFJlY29yZDxQb3dlclVwVHlwZSwgbnVtYmVyPiA9IHtcbiAgICAgIG1hZ25ldDogMHhmZjRkNmQsXG4gICAgICBzaGllbGQ6IDB4MzhkOWZmLFxuICAgICAgc3BlZWQ6IDB4ZmY5ZjFjLFxuICAgICAgZG91YmxlX2NvaW5zOiAweGZmZDk1YSxcbiAgICAgIG11bHRpcGxpZXI6IDB4YjU1Y2ZmLFxuICAgICAgc3VwZXJfanVtcDogMHgzOGYyODgsXG4gICAgfTtcbiAgICBjb25zdCBjb2xvciA9IGNvbG9yTWFwW3R5cGVdO1xuICAgIGNvbnN0IGcgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBjb25zdCBjb3JlID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuT2N0YWhlZHJvbkdlb21ldHJ5KDAuNDgsIDApLFxuICAgICAgbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgY29sb3IsXG4gICAgICAgIGVtaXNzaXZlOiBjb2xvcixcbiAgICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDEuMSxcbiAgICAgICAgcm91Z2huZXNzOiAwLjIsXG4gICAgICB9KVxuICAgICk7XG4gICAgY29uc3QgcmluZyA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkoMC42NiwgMC4wNywgOCwgMTgpLFxuICAgICAgbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHsgY29sb3I6IDB4ZmZmZmZmIH0pXG4gICAgKTtcbiAgICBnLmFkZChjb3JlLCByaW5nKTtcbiAgICBnLnBvc2l0aW9uLnNldCh4LCAxLjMsIHopO1xuICAgIHRoaXMud29ybGRHcm91cC5hZGQoZyk7XG4gICAgdGhpcy5wb3dlclVwcy5wdXNoKHsgdHlwZSwgbGFuZSwgeCwgeTogMS4zLCB6LCBtZXNoOiBnLCBjb2xsZWN0ZWQ6IGZhbHNlIH0pO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNjZW5lcnlNYXRlcmlhbHMge1xuICBiYXJrOiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgZm9saWFnZURhcms6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBmb2xpYWdlTWlkOiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgZm9saWFnZUJyaWdodDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIGZvbGlhZ2VOaWdodDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIGZlcm5NYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICB2aW5lTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgZmxvd2VyTWF0czogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWxbXTtcbiAgbW9zc1JvY2s6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBjbGlmZk1hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHN0b25lTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgZ29sZE1hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHdvb2RNYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBmaXJlTWF0OiBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbDtcbiAgd2F0ZXJmYWxsTWF0OiBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbDtcbiAgbWlzdE1hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG59XG5cbmV4cG9ydCBjbGFzcyBTY2VuZXJ5RmFjdG9yeSB7XG4gIHB1YmxpYyByZWFkb25seSBtYXRzOiBTY2VuZXJ5TWF0ZXJpYWxzO1xuXG4gIC8vIFNoYXJlZCBnZW9tZXRyaWVzIGZvciB6ZXJvLWFsbG9jYXRpb24gaW5zdGFuY2luZyBhY3Jvc3MgdHJhY2sgc2VnbWVudHNcbiAgcHJpdmF0ZSByZWFkb25seSBsZWFmQ2x1c3RlckdlbyA9IG5ldyBUSFJFRS5JY29zYWhlZHJvbkdlb21ldHJ5KDEuMCwgMSk7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnVzaEdlbyA9IG5ldyBUSFJFRS5Eb2RlY2FoZWRyb25HZW9tZXRyeSgwLjg1LCAxKTtcbiAgcHJpdmF0ZSByZWFkb25seSBmZXJuQmxhZGVHZW86IFRIUkVFLkJ1ZmZlckdlb21ldHJ5O1xuICBwcml2YXRlIHJlYWRvbmx5IHBhbG1Gcm9uZEdlbzogVEhSRUUuQnVmZmVyR2VvbWV0cnk7XG4gIHByaXZhdGUgcmVhZG9ubHkgZmxvd2VyR2VvID0gbmV3IFRIUkVFLk9jdGFoZWRyb25HZW9tZXRyeSgwLjE4LCAwKTtcbiAgcHJpdmF0ZSByZWFkb25seSByb2NrR2VvID0gbmV3IFRIUkVFLkRvZGVjYWhlZHJvbkdlb21ldHJ5KDAuOSwgMSk7XG4gIHByaXZhdGUgcmVhZG9ubHkgdmluZUdlbyA9IG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMDM1LCAwLjAyNSwgMSwgNSk7XG4gIHByaXZhdGUgcmVhZG9ubHkgcm9vdEdlbyA9IG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMTQsIDAuMjQsIDEuOCwgNik7XG5cbiAgY29uc3RydWN0b3IoXG4gICAgYmFya1RleDogVEhSRUUuVGV4dHVyZSxcbiAgICBjbGlmZlRleDogVEhSRUUuVGV4dHVyZSxcbiAgICBzdG9uZU1hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwsXG4gICAgZ29sZE1hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwsXG4gICAgd29vZE1hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWxcbiAgKSB7XG4gICAgdGhpcy5tYXRzID0ge1xuICAgICAgYmFyazogbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgbWFwOiBiYXJrVGV4LFxuICAgICAgICBjb2xvcjogMHhhNjg5NmIsXG4gICAgICAgIHJvdWdobmVzczogMC45LFxuICAgICAgICBtZXRhbG5lc3M6IDAuMDIsXG4gICAgICB9KSxcbiAgICAgIGZvbGlhZ2VEYXJrOiBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgICBjb2xvcjogMHgxNjUyMjYsXG4gICAgICAgIHJvdWdobmVzczogMC44MixcbiAgICAgIH0pLFxuICAgICAgZm9saWFnZU1pZDogbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6IDB4MjU3YTM0LFxuICAgICAgICByb3VnaG5lc3M6IDAuNzgsXG4gICAgICB9KSxcbiAgICAgIGZvbGlhZ2VCcmlnaHQ6IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgIGNvbG9yOiAweDQ1YTMzYyxcbiAgICAgICAgcm91Z2huZXNzOiAwLjcyLFxuICAgICAgfSksXG4gICAgICBmb2xpYWdlTmlnaHQ6IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgIGNvbG9yOiAweDE4NTc0NSxcbiAgICAgICAgZW1pc3NpdmU6IDB4MTJhODdlLFxuICAgICAgICBlbWlzc2l2ZUludGVuc2l0eTogMC40NSxcbiAgICAgICAgcm91Z2huZXNzOiAwLjY4LFxuICAgICAgfSksXG4gICAgICBmZXJuTWF0OiBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgICBjb2xvcjogMHgyZThjMzgsXG4gICAgICAgIHJvdWdobmVzczogMC43NixcbiAgICAgICAgc2lkZTogVEhSRUUuRG91YmxlU2lkZSxcbiAgICAgIH0pLFxuICAgICAgdmluZU1hdDogbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6IDB4MmQ2ZTJjLFxuICAgICAgICByb3VnaG5lc3M6IDAuODUsXG4gICAgICB9KSxcbiAgICAgIGZsb3dlck1hdHM6IFtcbiAgICAgICAgbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgY29sb3I6IDB4ZmY0ZjVlLCBlbWlzc2l2ZTogMHg1YzBjMTQsIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjM1LCByb3VnaG5lc3M6IDAuNSB9KSxcbiAgICAgICAgbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgY29sb3I6IDB4ZmZjODNiLCBlbWlzc2l2ZTogMHg2YjQzMDAsIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjMsIHJvdWdobmVzczogMC41IH0pLFxuICAgICAgICBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogMHhlNjZiZmYsIGVtaXNzaXZlOiAweDUyMTI2NiwgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMzUsIHJvdWdobmVzczogMC41IH0pLFxuICAgICAgXSxcbiAgICAgIG1vc3NSb2NrOiBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgICBtYXA6IGNsaWZmVGV4LFxuICAgICAgICBjb2xvcjogMHg3YzhhNzgsXG4gICAgICAgIHJvdWdobmVzczogMC45LFxuICAgICAgfSksXG4gICAgICBjbGlmZk1hdDogbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgbWFwOiBjbGlmZlRleCxcbiAgICAgICAgY29sb3I6IDB4OGU5Njg4LFxuICAgICAgICByb3VnaG5lc3M6IDAuOTIsXG4gICAgICB9KSxcbiAgICAgIHN0b25lTWF0LFxuICAgICAgZ29sZE1hdCxcbiAgICAgIHdvb2RNYXQsXG4gICAgICBmaXJlTWF0OiBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgICBjb2xvcjogMHhmZmI3MzMsXG4gICAgICB9KSxcbiAgICAgIHdhdGVyZmFsbE1hdDogbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6IDB4YmNmN2ZmLFxuICAgICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgICAgb3BhY2l0eTogMC43OCxcbiAgICAgICAgc2lkZTogVEhSRUUuRG91YmxlU2lkZSxcbiAgICAgIH0pLFxuICAgICAgbWlzdE1hdDogbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6IDB4ZThmYmZmLFxuICAgICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgICAgb3BhY2l0eTogMC40MixcbiAgICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICB9KSxcbiAgICB9O1xuXG4gICAgLy8gU2N1bHB0IGN1cnZlZCBmZXJuIGJsYWRlIGdlb21ldHJ5XG4gICAgdGhpcy5mZXJuQmxhZGVHZW8gPSB0aGlzLmNyZWF0ZUN1cnZlZEZyb25kR2VvbWV0cnkoMC40MiwgMS40NSwgMC4zOCwgNSk7XG4gICAgLy8gU2N1bHB0IGxvbmcgYXJjaGluZyBwYWxtIGZyb25kIGdlb21ldHJ5XG4gICAgdGhpcy5wYWxtRnJvbmRHZW8gPSB0aGlzLmNyZWF0ZUN1cnZlZEZyb25kR2VvbWV0cnkoMC43NSwgMy4xLCAwLjk1LCA3KTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlQ3VydmVkRnJvbmRHZW9tZXRyeShcbiAgICB3aWR0aDogbnVtYmVyLFxuICAgIGxlbmd0aDogbnVtYmVyLFxuICAgIGRyb29wOiBudW1iZXIsXG4gICAgc2VnbWVudHM6IG51bWJlclxuICApOiBUSFJFRS5CdWZmZXJHZW9tZXRyeSB7XG4gICAgY29uc3QgZ2VvID0gbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkod2lkdGgsIGxlbmd0aCwgMiwgc2VnbWVudHMpO1xuICAgIGNvbnN0IHBvcyA9IGdlby5hdHRyaWJ1dGVzLnBvc2l0aW9uIGFzIFRIUkVFLkJ1ZmZlckF0dHJpYnV0ZTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHBvcy5jb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCB4ID0gcG9zLmdldFgoaSk7XG4gICAgICBjb25zdCB5ID0gcG9zLmdldFkoaSk7IC8vIC1sZW5ndGgvMiAuLiArbGVuZ3RoLzJcbiAgICAgIGNvbnN0IHQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAoeSArIGxlbmd0aCAvIDIpIC8gbGVuZ3RoKSk7IC8vIDAgYXQgYmFzZSwgMSBhdCB0aXBcbiAgICAgIC8vIFRhcGVyIHdpZHRoIHNtb290aGx5IGludG8gYSBwb2ludGVkIHRyb3BpY2FsIGxlYWYgdGlwXG4gICAgICBjb25zdCB3aWR0aFNjYWxlID0gTWF0aC5zaW4oTWF0aC5wb3codCwgMC42NSkgKiBNYXRoLlBJKSAqIDEuMTI7XG4gICAgICBjb25zdCBueCA9IHggKiBNYXRoLm1heCgwLjA1LCB3aWR0aFNjYWxlKTtcbiAgICAgIC8vIEFyY2ggdXB3YXJkIHRoZW4gZHJvb3AgZ3JhY2VmdWxseSBhdCB0aGUgdGlwXG4gICAgICBjb25zdCBhcmNoWiA9IE1hdGguc2luKHQgKiBNYXRoLlBJICogMC44NSkgKiBkcm9vcCAqIDAuNDggLSB0ICogdCAqIGRyb29wO1xuICAgICAgLy8gU3VidGxlIGNlbnRlciBjcmVhc2VcbiAgICAgIGNvbnN0IGNyZWFzZSA9IE1hdGguYWJzKG54KSAqIDAuMTY7XG4gICAgICBwb3Muc2V0WFlaKGksIG54LCB0ICogbGVuZ3RoLCBhcmNoWiAtIGNyZWFzZSk7XG4gICAgfVxuICAgIGdlby5jb21wdXRlVmVydGV4Tm9ybWFscygpO1xuICAgIGdlby5jb21wdXRlQm91bmRpbmdTcGhlcmUoKTtcbiAgICByZXR1cm4gZ2VvO1xuICB9XG5cbiAgLyoqXG4gICAqIENyZWF0ZXMgYSBzb2Z0IHJhZGlhbCBnbG93IHRleHR1cmUgZm9yIGZpcmVmbGllcywgZHVzdCBtb3RlcywgYW5kIHN1bmJlYW1zXG4gICAqL1xuICBwdWJsaWMgc3RhdGljIGNyZWF0ZVNvZnRQYXJ0aWNsZVRleHR1cmUoKTogVEhSRUUuQ2FudmFzVGV4dHVyZSB7XG4gICAgY29uc3QgYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICAgIGMud2lkdGggPSA2NDtcbiAgICBjLmhlaWdodCA9IDY0O1xuICAgIGNvbnN0IGN0eCA9IGMuZ2V0Q29udGV4dCgnMmQnKSE7XG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCgzMiwgMzIsIDIsIDMyLCAzMiwgMzApO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDEpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC4zNSwgJ3JnYmEoMjU1LCAyNTIsIDIyNSwgMC44NSknKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLjcsICdyZ2JhKDI1NSwgMjM1LCAxNzAsIDAuMjUpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LCAyMjAsIDE0MCwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgNjQsIDY0KTtcbiAgICBjb25zdCB0ZXggPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZShjKTtcbiAgICB0ZXguY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICAgIHJldHVybiB0ZXg7XG4gIH1cblxuICAvKipcbiAgICogQnVpbGRzIGEgcmljaCBhdG1vc3BoZXJpYyBza3kgZG9tZSB3aXRoIHdhcm0gZ29sZGVuLWhvdXIgaG9yaXpvbiBncmFkaWVudCBhbmQgZ2xvd2luZyBzdW5cbiAgICovXG4gIHB1YmxpYyBjcmVhdGVTa3lEb21lKCk6IHsgbWVzaDogVEhSRUUuTWVzaDsgdW5pZm9ybXM6IFJlY29yZDxzdHJpbmcsIFRIUkVFLklVbmlmb3JtPiB9IHtcbiAgICBjb25zdCB1bmlmb3JtczogUmVjb3JkPHN0cmluZywgVEhSRUUuSVVuaWZvcm0+ID0ge1xuICAgICAgdVRvcENvbG9yOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoMHgyZDhmZDQpIH0sXG4gICAgICB1TWlkQ29sb3I6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcigweDdjZDFlOCkgfSxcbiAgICAgIHVIb3Jpem9uQ29sb3I6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcigweGZmZGZhNikgfSxcbiAgICAgIHVTdW5EaXI6IHsgdmFsdWU6IG5ldyBUSFJFRS5WZWN0b3IzKDAuMzIsIDAuMywgLTAuOSkubm9ybWFsaXplKCkgfSxcbiAgICAgIHVTdW5Db2xvcjogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKDB4ZmZmMWM0KSB9LFxuICAgICAgdVN1bkludGVuc2l0eTogeyB2YWx1ZTogMS4wIH0sXG4gICAgfTtcblxuICAgIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5TaGFkZXJNYXRlcmlhbCh7XG4gICAgICB1bmlmb3JtcyxcbiAgICAgIHNpZGU6IFRIUkVFLkJhY2tTaWRlLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBmb2c6IGZhbHNlLFxuICAgICAgdmVydGV4U2hhZGVyOiBgXG4gICAgICAgIHZhcnlpbmcgdmVjMyB2V29ybGREaXI7XG4gICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICB2ZWM0IHdwID0gbW9kZWxNYXRyaXggKiB2ZWM0KHBvc2l0aW9uLCAxLjApO1xuICAgICAgICAgIHZXb3JsZERpciA9IG5vcm1hbGl6ZShwb3NpdGlvbik7XG4gICAgICAgICAgZ2xfUG9zaXRpb24gPSBwcm9qZWN0aW9uTWF0cml4ICogdmlld01hdHJpeCAqIHdwO1xuICAgICAgICB9XG4gICAgICBgLFxuICAgICAgZnJhZ21lbnRTaGFkZXI6IGBcbiAgICAgICAgdW5pZm9ybSB2ZWMzIHVUb3BDb2xvcjtcbiAgICAgICAgdW5pZm9ybSB2ZWMzIHVNaWRDb2xvcjtcbiAgICAgICAgdW5pZm9ybSB2ZWMzIHVIb3Jpem9uQ29sb3I7XG4gICAgICAgIHVuaWZvcm0gdmVjMyB1U3VuRGlyO1xuICAgICAgICB1bmlmb3JtIHZlYzMgdVN1bkNvbG9yO1xuICAgICAgICB1bmlmb3JtIGZsb2F0IHVTdW5JbnRlbnNpdHk7XG4gICAgICAgIHZhcnlpbmcgdmVjMyB2V29ybGREaXI7XG4gICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICB2ZWMzIGQgPSBub3JtYWxpemUodldvcmxkRGlyKTtcbiAgICAgICAgICBmbG9hdCBoID0gY2xhbXAoZC55LCAwLjAsIDEuMCk7XG4gICAgICAgICAgdmVjMyBjb2wgPSBtaXgodUhvcml6b25Db2xvciwgdU1pZENvbG9yLCBzbW9vdGhzdGVwKDAuMCwgMC4yOCwgaCkpO1xuICAgICAgICAgIGNvbCA9IG1peChjb2wsIHVUb3BDb2xvciwgc21vb3Roc3RlcCgwLjI0LCAwLjc4LCBoKSk7XG4gICAgICAgICAgZmxvYXQgc3VuRG90ID0gbWF4KGRvdChkLCBub3JtYWxpemUodVN1bkRpcikpLCAwLjApO1xuICAgICAgICAgIGZsb2F0IHN1bkdsb3cgPSBwb3coc3VuRG90LCAyMi4wKSAqIDAuMjggKyBwb3coc3VuRG90LCAyNDAuMCkgKiAwLjg1O1xuICAgICAgICAgIGNvbCArPSB1U3VuQ29sb3IgKiBzdW5HbG93ICogdVN1bkludGVuc2l0eTtcbiAgICAgICAgICBnbF9GcmFnQ29sb3IgPSB2ZWM0KGNvbCwgMS4wKTtcbiAgICAgICAgfVxuICAgICAgYCxcbiAgICB9KTtcblxuICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMTg1LCAyNCwgMTYpLCBtYXQpO1xuICAgIHJldHVybiB7IG1lc2gsIHVuaWZvcm1zIH07XG4gIH1cblxuICAvKipcbiAgICogQnVpbGRzIG5hdHVyYWwgbXVsdGktcmlkZ2VkLCBsYXllcmVkIG1vdW50YWluIHJhbmdlcyAocmVwbGFjaW5nIGdlb21ldHJpYyBjb25lcylcbiAgICovXG4gIHB1YmxpYyBjcmVhdGVNb3VudGFpbkJhY2tkcm9wKCk6IFRIUkVFLkdyb3VwIHtcbiAgICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gICAgY29uc3QgbWFrZVJpZGdlID0gKFxuICAgICAgd2lkdGg6IG51bWJlcixcbiAgICAgIGRlcHRoOiBudW1iZXIsXG4gICAgICBtYXhIZWlnaHQ6IG51bWJlcixcbiAgICAgIHpQb3M6IG51bWJlcixcbiAgICAgIHhPZmZzZXQ6IG51bWJlcixcbiAgICAgIHNlZWQ6IG51bWJlcixcbiAgICAgIGJhc2VDb2xvcjogbnVtYmVyLFxuICAgICAgcGVha0NvbG9yOiBudW1iZXIsXG4gICAgICBtaXN0VGludDogbnVtYmVyXG4gICAgKTogVEhSRUUuTWVzaCA9PiB7XG4gICAgICBjb25zdCBzZWdYID0gNDg7XG4gICAgICBjb25zdCBzZWdaID0gMTQ7XG4gICAgICBjb25zdCBnZW8gPSBuZXcgVEhSRUUuUGxhbmVHZW9tZXRyeSh3aWR0aCwgZGVwdGgsIHNlZ1gsIHNlZ1opO1xuICAgICAgZ2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcblxuICAgICAgY29uc3QgcG9zID0gZ2VvLmF0dHJpYnV0ZXMucG9zaXRpb24gYXMgVEhSRUUuQnVmZmVyQXR0cmlidXRlO1xuICAgICAgY29uc3QgY29sb3JzID0gbmV3IEZsb2F0MzJBcnJheShwb3MuY291bnQgKiAzKTtcbiAgICAgIGNvbnN0IGNCYXNlID0gbmV3IFRIUkVFLkNvbG9yKGJhc2VDb2xvcik7XG4gICAgICBjb25zdCBjUGVhayA9IG5ldyBUSFJFRS5Db2xvcihwZWFrQ29sb3IpO1xuICAgICAgY29uc3QgY01pc3QgPSBuZXcgVEhSRUUuQ29sb3IobWlzdFRpbnQpO1xuICAgICAgY29uc3QgdG1wID0gbmV3IFRIUkVFLkNvbG9yKCk7XG5cbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcG9zLmNvdW50OyBpKyspIHtcbiAgICAgICAgY29uc3QgdnggPSBwb3MuZ2V0WChpKTtcbiAgICAgICAgY29uc3QgdnogPSBwb3MuZ2V0WihpKTtcbiAgICAgICAgY29uc3QgbnggPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAodnggKyB3aWR0aCAqIDAuNSkgLyB3aWR0aCkpO1xuICAgICAgICBjb25zdCBueiA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsICh2eiArIGRlcHRoICogMC41KSAvIGRlcHRoKSk7XG5cbiAgICAgICAgLy8gRW52ZWxvcGUgc28gZWRnZXMgdGFwZXIgY2xlYW5seSBpbnRvIHRoZSB0ZXJyYWluXG4gICAgICAgIGNvbnN0IGVkZ2VYID0gTWF0aC5tYXgoMCwgTWF0aC5zaW4obnggKiBNYXRoLlBJKSk7XG4gICAgICAgIGNvbnN0IGVkZ2VaID0gTWF0aC5tYXgoMCwgTWF0aC5zaW4obnogKiBNYXRoLlBJKSk7XG4gICAgICAgIGNvbnN0IGVudiA9IE1hdGgucG93KGVkZ2VYLCAwLjU1KSAqIE1hdGgucG93KGVkZ2VaLCAwLjgpO1xuXG4gICAgICAgIC8vIE11bHRpLW9jdGF2ZSBvcmdhbmljIG1vdW50YWluIHJpZGdlIHByb2ZpbGVcbiAgICAgICAgY29uc3QgbjEgPSBNYXRoLnNpbih2eCAqIDAuMDQyICsgc2VlZCkgKiAwLjUgKyAwLjU7XG4gICAgICAgIGNvbnN0IG4yID0gTWF0aC5zaW4odnggKiAwLjA5NSArIHZ6ICogMC4wNiArIHNlZWQgKiAyLjEpICogMC41ICsgMC41O1xuICAgICAgICBjb25zdCBuMyA9IE1hdGguYWJzKE1hdGguc2luKHZ4ICogMC4xOSAtIHZ6ICogMC4xMSArIHNlZWQgKiAzLjcpKTtcbiAgICAgICAgY29uc3QgdmFsbGV5RGlwID0gMS4wIC0gMC4zOCAqIE1hdGguZXhwKC1NYXRoLnBvdygodnggKyB4T2Zmc2V0KSAvIDIyLCAyKSk7XG5cbiAgICAgICAgY29uc3QgcmlkZ2UgPSAobjEgKiAwLjUyICsgbjIgKiAwLjMyICsgKDEuMCAtIG4zKSAqIDAuMTYpICogdmFsbGV5RGlwO1xuICAgICAgICBjb25zdCBoID0gTWF0aC5tYXgoMCwgcmlkZ2UgKiBlbnYgKiBtYXhIZWlnaHQpO1xuICAgICAgICBwb3Muc2V0WShpLCBoIC0gMi41KTtcblxuICAgICAgICAvLyBWZXJ0ZXggY29sb3JzOiBsdXNoIGp1bmdsZSBmb290aGlsbHMgLT4gY3JhZ2d5IHJvY2t5IHNsb3BlcyAtPiBzdW5saXQgbWlzdHkgcGVha3NcbiAgICAgICAgY29uc3QgaE5vcm0gPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBoIC8gTWF0aC5tYXgoMSwgbWF4SGVpZ2h0ICogMC43MikpKTtcbiAgICAgICAgdG1wLmNvcHkoY0Jhc2UpLmxlcnAoY1BlYWssIE1hdGgucG93KGhOb3JtLCAxLjM1KSk7XG4gICAgICAgIHRtcC5sZXJwKGNNaXN0LCAoMS4wIC0gaE5vcm0pICogMC4yMik7XG4gICAgICAgIGNvbG9yc1tpICogM10gPSB0bXAucjtcbiAgICAgICAgY29sb3JzW2kgKiAzICsgMV0gPSB0bXAuZztcbiAgICAgICAgY29sb3JzW2kgKiAzICsgMl0gPSB0bXAuYjtcbiAgICAgIH1cblxuICAgICAgZ2VvLnNldEF0dHJpYnV0ZSgnY29sb3InLCBuZXcgVEhSRUUuQnVmZmVyQXR0cmlidXRlKGNvbG9ycywgMykpO1xuICAgICAgZ2VvLmNvbXB1dGVWZXJ0ZXhOb3JtYWxzKCk7XG4gICAgICBnZW8uY29tcHV0ZUJvdW5kaW5nU3BoZXJlKCk7XG5cbiAgICAgIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgIHZlcnRleENvbG9yczogdHJ1ZSxcbiAgICAgICAgbWFwOiB0aGlzLm1hdHMuY2xpZmZNYXQubWFwLFxuICAgICAgICByb3VnaG5lc3M6IDAuOTQsXG4gICAgICAgIG1ldGFsbmVzczogMC4wMixcbiAgICAgIH0pO1xuICAgICAgY29uc3QgbWVzaCA9IG5ldyBUSFJFRS5NZXNoKGdlbywgbWF0KTtcbiAgICAgIG1lc2gucG9zaXRpb24uc2V0KHhPZmZzZXQsIDAsIHpQb3MpO1xuICAgICAgcmV0dXJuIG1lc2g7XG4gICAgfTtcblxuICAgIC8vIEZhciBtYWplc3RpYyBtb3VudGFpbiByaWRnZSBhY3Jvc3MgdGhlIGhvcml6b25cbiAgICBncm91cC5hZGQobWFrZVJpZGdlKDI2MCwgNDQsIDUyLCAtMTMwLCAwLCAxLjMsIDB4MjY1YzQ1LCAweDYyN2E3MywgMHg5NWQ0YzIpKTtcbiAgICAvLyBNaWQgZm9yZXN0ZWQgbW91bnRhaW4gcmFuZ2Ugd2l0aCBkcmFtYXRpYyB2YWxsZXkgZ2FwIGZyYW1pbmcgdGhlIGp1bmdsZSBwYXRoXG4gICAgZ3JvdXAuYWRkKG1ha2VSaWRnZSgyMjAsIDM0LCAzNCwgLTEwNCwgLTEwLCA0LjEsIDB4MWU1NzMzLCAweDRlNjY1NiwgMHg3YmMyYTgpKTtcbiAgICAvLyBGbGFua2luZyBzaWRlIHJpZGdlcyBzbyB0aGUgaG9yaXpvbiBuZXZlciBsb29rcyBlbXB0eVxuICAgIGNvbnN0IGxlZnRSaWRnZSA9IG1ha2VSaWRnZSgxMzAsIDI4LCAyOCwgLTU2LCAtNzgsIDcuMiwgMHgxYjRmMmIsIDB4NDk1ZTRmLCAweDZhYjU5Nik7XG4gICAgbGVmdFJpZGdlLnJvdGF0aW9uLnkgPSBNYXRoLlBJICogMC4zODtcbiAgICBncm91cC5hZGQobGVmdFJpZGdlKTtcblxuICAgIGNvbnN0IHJpZ2h0UmlkZ2UgPSBtYWtlUmlkZ2UoMTMwLCAyOCwgMjgsIC01NiwgNzgsIDkuNSwgMHgxYjRmMmIsIDB4NDk1ZTRmLCAweDZhYjU5Nik7XG4gICAgcmlnaHRSaWRnZS5yb3RhdGlvbi55ID0gLU1hdGguUEkgKiAwLjM4O1xuICAgIGdyb3VwLmFkZChyaWdodFJpZGdlKTtcblxuICAgIHJldHVybiBncm91cDtcbiAgfVxuXG4gIC8qKlxuICAgKiBCdWlsZHMgdm9sdW1ldHJpYy1zdHlsZSB0cmFuc2x1Y2VudCBkaWFnb25hbCBzdW5saWdodCByYXlzIChnb2QgcmF5cylcbiAgICovXG4gIHB1YmxpYyBjcmVhdGVTdW5SYXlzKCk6IFRIUkVFLkdyb3VwIHtcbiAgICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGNvbnN0IHJheVRleCA9IHRoaXMuY3JlYXRlU3VuUmF5VGV4dHVyZSgpO1xuICAgIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICBtYXA6IHJheVRleCxcbiAgICAgIGNvbG9yOiAweGZmZTlhNixcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC4xNixcbiAgICAgIGJsZW5kaW5nOiBUSFJFRS5BZGRpdGl2ZUJsZW5kaW5nLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgIH0pO1xuXG4gICAgY29uc3QgY29uZmlncyA9IFtcbiAgICAgIHsgeDogLTQuNSwgeTogOS41LCB6OiAtMjAsIHc6IDYuNSwgaDogMjQsIHJ6OiAtMC4zNiB9LFxuICAgICAgeyB4OiAyLjIsIHk6IDEwLjUsIHo6IC0zNiwgdzogOC4wLCBoOiAyNiwgcno6IC0wLjM0IH0sXG4gICAgICB7IHg6IC0yLjAsIHk6IDEwLjAsIHo6IC01NiwgdzogOS41LCBoOiAyOCwgcno6IC0wLjM1IH0sXG4gICAgICB7IHg6IDUuNSwgeTogOS4yLCB6OiAtNzQsIHc6IDguMCwgaDogMjUsIHJ6OiAtMC4zMyB9LFxuICAgIF07XG4gICAgZm9yIChjb25zdCBjIG9mIGNvbmZpZ3MpIHtcbiAgICAgIGNvbnN0IHBsYW5lID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoYy53LCBjLmgpLCBtYXQpO1xuICAgICAgcGxhbmUucG9zaXRpb24uc2V0KGMueCwgYy55LCBjLnopO1xuICAgICAgcGxhbmUucm90YXRpb24ueiA9IGMucno7XG4gICAgICBwbGFuZS5yb3RhdGlvbi55ID0gMC4yNTtcbiAgICAgIGdyb3VwLmFkZChwbGFuZSk7XG4gICAgfVxuICAgIHJldHVybiBncm91cDtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlU3VuUmF5VGV4dHVyZSgpOiBUSFJFRS5DYW52YXNUZXh0dXJlIHtcbiAgICBjb25zdCBjID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgYy53aWR0aCA9IDY0O1xuICAgIGMuaGVpZ2h0ID0gMTI4O1xuICAgIGNvbnN0IGN0eCA9IGMuZ2V0Q29udGV4dCgnMmQnKSE7XG4gICAgY29uc3QgZ3JhZFggPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgMCwgNjQsIDApO1xuICAgIGdyYWRYLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNTUsMjU1LDI1NSwwKScpO1xuICAgIGdyYWRYLmFkZENvbG9yU3RvcCgwLjUsICdyZ2JhKDI1NSwyNTUsMjU1LDEpJyk7XG4gICAgZ3JhZFguYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwyNTUsMjU1LDApJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdyYWRYO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCA2NCwgMTI4KTtcblxuICAgIGN0eC5nbG9iYWxDb21wb3NpdGVPcGVyYXRpb24gPSAnZGVzdGluYXRpb24taW4nO1xuICAgIGNvbnN0IGdyYWRZID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIDAsIDAsIDEyOCk7XG4gICAgZ3JhZFkuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwyNTUsMjU1LDAuOTUpJyk7XG4gICAgZ3JhZFkuYWRkQ29sb3JTdG9wKDAuNjUsICdyZ2JhKDI1NSwyNTUsMjU1LDAuNCknKTtcbiAgICBncmFkWS5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LDI1NSwyNTUsMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZFk7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIDY0LCAxMjgpO1xuXG4gICAgY29uc3QgdGV4ID0gbmV3IFRIUkVFLkNhbnZhc1RleHR1cmUoYyk7XG4gICAgdGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICByZXR1cm4gdGV4O1xuICB9XG5cbiAgLyoqXG4gICAqIERldGFpbGVkIG11bHRpLWxheWVyZWQgcmFpbmZvcmVzdCB0cmVlIHdpdGggZmxhcmVkIGJ1dHRyZXNzIHJvb3RzLCBjdXJ2ZWQgdHJ1bmssIGJyYW5jaGVzLCBjYW5vcHkgY2x1c3RlcnMgJiBoYW5naW5nIHZpbmVzXG4gICAqL1xuICBwdWJsaWMgbWFrZVJhaW5mb3Jlc3RUcmVlKGdsb3dpbmc6IGJvb2xlYW4sIHNjYWxlID0gMSk6IFRIUkVFLkdyb3VwIHtcbiAgICBjb25zdCBnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY29uc3QgbGVhbiA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuMTY7XG5cbiAgICAvLyBCdXR0cmVzcyByb290cyBhdCBiYXNlXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChpIC8gNCkgKiBNYXRoLlBJICogMiArIE1hdGgucmFuZG9tKCkgKiAwLjQ7XG4gICAgICBjb25zdCByb290ID0gbmV3IFRIUkVFLk1lc2godGhpcy5yb290R2VvLCB0aGlzLm1hdHMuYmFyayk7XG4gICAgICByb290LnBvc2l0aW9uLnNldChNYXRoLmNvcyhhbmcpICogMC40NSwgMC41NSwgTWF0aC5zaW4oYW5nKSAqIDAuNDUpO1xuICAgICAgcm9vdC5yb3RhdGlvbi56ID0gLU1hdGguY29zKGFuZykgKiAwLjQ4O1xuICAgICAgcm9vdC5yb3RhdGlvbi54ID0gTWF0aC5zaW4oYW5nKSAqIDAuNDg7XG4gICAgICBnLmFkZChyb290KTtcbiAgICB9XG5cbiAgICAvLyBMb3dlciBjdXJ2ZWQgdHJ1bmsgc2VnbWVudFxuICAgIGNvbnN0IHRydW5rTG93ID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjQyLCAwLjYyLCAzLjgsIDkpLFxuICAgICAgdGhpcy5tYXRzLmJhcmtcbiAgICApO1xuICAgIHRydW5rTG93LnBvc2l0aW9uLnNldCgwLCAxLjksIDApO1xuICAgIHRydW5rTG93LnJvdGF0aW9uLnogPSBsZWFuICogMC41O1xuICAgIHRydW5rTG93LmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHRydW5rTG93LnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIGcuYWRkKHRydW5rTG93KTtcblxuICAgIC8vIFVwcGVyIHRydW5rIHNlZ21lbnRcbiAgICBjb25zdCB0cnVua1RvcCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4yNiwgMC40MiwgMy42LCA4KSxcbiAgICAgIHRoaXMubWF0cy5iYXJrXG4gICAgKTtcbiAgICB0cnVua1RvcC5wb3NpdGlvbi5zZXQoLWxlYW4gKiAxLjQsIDUuMiwgMCk7XG4gICAgdHJ1bmtUb3Aucm90YXRpb24ueiA9IGxlYW47XG4gICAgdHJ1bmtUb3AuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgZy5hZGQodHJ1bmtUb3ApO1xuXG4gICAgLy8gMiBzcHJlYWRpbmcgYnJhbmNoZXNcbiAgICBmb3IgKGNvbnN0IGRpciBvZiBbLTEsIDFdKSB7XG4gICAgICBjb25zdCBicmFuY2ggPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4xMSwgMC4yLCAyLjMsIDYpLFxuICAgICAgICB0aGlzLm1hdHMuYmFya1xuICAgICAgKTtcbiAgICAgIGJyYW5jaC5wb3NpdGlvbi5zZXQoLWxlYW4gKiAxLjYgKyBkaXIgKiAwLjk1LCA2LjIsIGRpciAqIDAuMzUpO1xuICAgICAgYnJhbmNoLnJvdGF0aW9uLnogPSAtZGlyICogMC43MjtcbiAgICAgIGJyYW5jaC5yb3RhdGlvbi54ID0gZGlyICogMC4yO1xuICAgICAgZy5hZGQoYnJhbmNoKTtcbiAgICB9XG5cbiAgICAvLyBSaWNoIG11bHRpLXRpZXJlZCBvcmdhbmljIGNhbm9weSBjbHVzdGVycyBpbiAzIGx1c2ggc2hhZGVzXG4gICAgY29uc3QgbWF0QSA9IGdsb3dpbmcgPyB0aGlzLm1hdHMuZm9saWFnZU5pZ2h0IDogdGhpcy5tYXRzLmZvbGlhZ2VEYXJrO1xuICAgIGNvbnN0IG1hdEIgPSBnbG93aW5nID8gdGhpcy5tYXRzLmZvbGlhZ2VOaWdodCA6IHRoaXMubWF0cy5mb2xpYWdlTWlkO1xuICAgIGNvbnN0IG1hdEMgPSBnbG93aW5nID8gdGhpcy5tYXRzLmZvbGlhZ2VOaWdodCA6IHRoaXMubWF0cy5mb2xpYWdlQnJpZ2h0O1xuXG4gICAgY29uc3QgY2x1c3RlcnM6IEFycmF5PFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWxdPiA9IFtcbiAgICAgIFstbGVhbiAqIDEuOCwgNy40LCAwLCAyLjUsIDAuNjgsIG1hdEJdLFxuICAgICAgWy1sZWFuICogMS44IC0gMS41LCA2LjcsIDAuNiwgMS44NSwgMC42NSwgbWF0QV0sXG4gICAgICBbLWxlYW4gKiAxLjggKyAxLjYsIDYuOCwgLTAuNSwgMS45LCAwLjY1LCBtYXRBXSxcbiAgICAgIFstbGVhbiAqIDEuOCArIDAuNCwgOC4yLCAwLjQsIDEuNjUsIDAuNjIsIG1hdENdLFxuICAgICAgWy1sZWFuICogMS44IC0gMC43LCA3LjksIC0wLjgsIDEuNDUsIDAuNjQsIG1hdENdLFxuICAgIF07XG4gICAgZm9yIChjb25zdCBbY3gsIGN5LCBjeiwgciwgc3ksIG1dIG9mIGNsdXN0ZXJzKSB7XG4gICAgICBjb25zdCBwdWZmID0gbmV3IFRIUkVFLk1lc2godGhpcy5sZWFmQ2x1c3RlckdlbywgbSk7XG4gICAgICBwdWZmLnBvc2l0aW9uLnNldChjeCwgY3ksIGN6KTtcbiAgICAgIHB1ZmYuc2NhbGUuc2V0KHIsIHIgKiBzeSwgciAqIDAuOTIpO1xuICAgICAgcHVmZi5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGcuYWRkKHB1ZmYpO1xuICAgIH1cblxuICAgIC8vIERyYXBlZCBoYW5naW5nIGp1bmdsZSB2aW5lc1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICBjb25zdCB2eCA9IC1sZWFuICogMS44ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMy4wO1xuICAgICAgY29uc3QgdnogPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAyLjI7XG4gICAgICBjb25zdCBsZW4gPSAyLjQgKyBNYXRoLnJhbmRvbSgpICogMi4yO1xuICAgICAgY29uc3QgdmluZSA9IG5ldyBUSFJFRS5NZXNoKHRoaXMudmluZUdlbywgdGhpcy5tYXRzLnZpbmVNYXQpO1xuICAgICAgdmluZS5zY2FsZS5zZXQoMSwgbGVuLCAxKTtcbiAgICAgIHZpbmUucG9zaXRpb24uc2V0KHZ4LCA2LjMgLSBsZW4gKiAwLjUsIHZ6KTtcbiAgICAgIGcuYWRkKHZpbmUpO1xuICAgIH1cblxuICAgIGcuc2NhbGUuc2V0U2NhbGFyKHNjYWxlKTtcbiAgICByZXR1cm4gZztcbiAgfVxuXG4gIC8qKlxuICAgKiBHcmFjZWZ1bCBhcmNoZWQgdHJvcGljYWwgcGFsbSB0cmVlIHdpdGggZmFubmluZyBjdXJ2ZWQgZnJvbmRzICYgY29jb251dHNcbiAgICovXG4gIHB1YmxpYyBtYWtlUGFsbVRyZWUoZ2xvd2luZzogYm9vbGVhbiwgc2NhbGUgPSAxKTogVEhSRUUuR3JvdXAge1xuICAgIGNvbnN0IGcgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBjb25zdCBjdXJ2ZURpciA9IE1hdGgucmFuZG9tKCkgPCAwLjUgPyAxIDogLTE7XG4gICAgbGV0IGN1clggPSAwO1xuICAgIGxldCBjdXJZID0gMDtcblxuICAgIC8vIDQgc2xpZ2h0bHkgYXJjaGVkIHRydW5rIHNlZ21lbnRzXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIHtcbiAgICAgIGNvbnN0IHJUb3AgPSAwLjI4IC0gaSAqIDAuMDQ7XG4gICAgICBjb25zdCByQm90ID0gMC4zNCAtIGkgKiAwLjA0O1xuICAgICAgY29uc3Qgc2VnSCA9IDEuNjU7XG4gICAgICBjb25zdCB0aWx0ID0gY3VydmVEaXIgKiAoMC4wOCArIGkgKiAwLjA3KTtcbiAgICAgIGNvbnN0IHNlZyA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeShyVG9wLCByQm90LCBzZWdILCA3KSxcbiAgICAgICAgdGhpcy5tYXRzLmJhcmtcbiAgICAgICk7XG4gICAgICBzZWcucG9zaXRpb24uc2V0KGN1clggKyBNYXRoLnNpbih0aWx0KSAqIHNlZ0ggKiAwLjUsIGN1clkgKyBNYXRoLmNvcyh0aWx0KSAqIHNlZ0ggKiAwLjUsIDApO1xuICAgICAgc2VnLnJvdGF0aW9uLnogPSAtdGlsdDtcbiAgICAgIHNlZy5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGcuYWRkKHNlZyk7XG4gICAgICBjdXJYICs9IE1hdGguc2luKHRpbHQpICogc2VnSCAqIDAuOTQ7XG4gICAgICBjdXJZICs9IE1hdGguY29zKHRpbHQpICogc2VnSCAqIDAuOTQ7XG4gICAgfVxuXG4gICAgLy8gQ29jb251dHMgY2x1c3RlclxuICAgIGNvbnN0IGNvY29NYXQgPSB0aGlzLm1hdHMuYmFyaztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gKGkgLyAzKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3QgY29jbyA9IG5ldyBUSFJFRS5NZXNoKHRoaXMuZmxvd2VyR2VvLCBjb2NvTWF0KTtcbiAgICAgIGNvY28uc2NhbGUuc2V0U2NhbGFyKDEuMik7XG4gICAgICBjb2NvLnBvc2l0aW9uLnNldChjdXJYICsgTWF0aC5jb3MoYW5nKSAqIDAuMjIsIGN1clkgLSAwLjEyLCBNYXRoLnNpbihhbmcpICogMC4yMik7XG4gICAgICBnLmFkZChjb2NvKTtcbiAgICB9XG5cbiAgICAvLyA4IGFyY2hpbmcgcGFsbSBmcm9uZHMgcmFkaWF0aW5nIG91dHdhcmRcbiAgICBjb25zdCBmcm9uZE1hdCA9IGdsb3dpbmcgPyB0aGlzLm1hdHMuZm9saWFnZU5pZ2h0IDogdGhpcy5tYXRzLmZlcm5NYXQ7XG4gICAgY29uc3QgZnJvbmRDb3VudCA9IDg7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBmcm9uZENvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHlhdyA9IChpIC8gZnJvbmRDb3VudCkgKiBNYXRoLlBJICogMiArIE1hdGgucmFuZG9tKCkgKiAwLjI1O1xuICAgICAgY29uc3QgZnJvbmRXcmFwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgICBmcm9uZFdyYXAucG9zaXRpb24uc2V0KGN1clgsIGN1clkgKyAwLjA1LCAwKTtcbiAgICAgIGZyb25kV3JhcC5yb3RhdGlvbi55ID0geWF3O1xuICAgICAgZnJvbmRXcmFwLnJvdGF0aW9uLnggPSAwLjYyICsgKGkgJSAyKSAqIDAuMjQ7XG5cbiAgICAgIGNvbnN0IGZyb25kID0gbmV3IFRIUkVFLk1lc2godGhpcy5wYWxtRnJvbmRHZW8sIGZyb25kTWF0KTtcbiAgICAgIGZyb25kLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgZnJvbmRXcmFwLmFkZChmcm9uZCk7XG4gICAgICBnLmFkZChmcm9uZFdyYXApO1xuICAgIH1cblxuICAgIGcuc2NhbGUuc2V0U2NhbGFyKHNjYWxlKTtcbiAgICByZXR1cm4gZztcbiAgfVxuXG4gIC8qKlxuICAgKiBMdXNoIHJhZGlhbCB0cm9waWNhbCBmZXJuIHJvc2V0dGVcbiAgICovXG4gIHB1YmxpYyBtYWtlRmVybkNsdXN0ZXIoc2NhbGUgPSAxKTogVEhSRUUuR3JvdXAge1xuICAgIGNvbnN0IGcgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBjb25zdCBibGFkZXMgPSA2O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYmxhZGVzOyBpKyspIHtcbiAgICAgIGNvbnN0IHdyYXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICAgIHdyYXAucm90YXRpb24ueSA9IChpIC8gYmxhZGVzKSAqIE1hdGguUEkgKiAyICsgTWF0aC5yYW5kb20oKSAqIDAuMztcbiAgICAgIHdyYXAucm90YXRpb24ueCA9IDAuNzIgKyBNYXRoLnJhbmRvbSgpICogMC4yODtcbiAgICAgIGNvbnN0IGJsYWRlID0gbmV3IFRIUkVFLk1lc2godGhpcy5mZXJuQmxhZGVHZW8sIHRoaXMubWF0cy5mZXJuTWF0KTtcbiAgICAgIHdyYXAuYWRkKGJsYWRlKTtcbiAgICAgIGcuYWRkKHdyYXApO1xuICAgIH1cbiAgICBnLnNjYWxlLnNldFNjYWxhcihzY2FsZSk7XG4gICAgcmV0dXJuIGc7XG4gIH1cblxuICAvKipcbiAgICogTXVsdGktY2x1c3RlcmVkIGJ1c2ggd2l0aCBjb2xvcmZ1bCB0cm9waWNhbCBoaWJpc2N1cy9tYXJpZ29sZCBmbG93ZXJzXG4gICAqL1xuICBwdWJsaWMgbWFrZUZsb3dlcmluZ0J1c2goZ2xvd2luZzogYm9vbGVhbiwgd2l0aEZsb3dlcnMgPSB0cnVlKTogVEhSRUUuR3JvdXAge1xuICAgIGNvbnN0IGcgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBjb25zdCBtYXRBID0gZ2xvd2luZyA/IHRoaXMubWF0cy5mb2xpYWdlTmlnaHQgOiB0aGlzLm1hdHMuZm9saWFnZURhcms7XG4gICAgY29uc3QgbWF0QiA9IGdsb3dpbmcgPyB0aGlzLm1hdHMuZm9saWFnZU5pZ2h0IDogdGhpcy5tYXRzLmZvbGlhZ2VNaWQ7XG5cbiAgICBjb25zdCBtYWluID0gbmV3IFRIUkVFLk1lc2godGhpcy5idXNoR2VvLCBtYXRBKTtcbiAgICBtYWluLnNjYWxlLnNldCgxLjI1LCAwLjg1LCAxLjE1KTtcbiAgICBtYWluLnBvc2l0aW9uLnkgPSAwLjU1O1xuICAgIG1haW4uY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgZy5hZGQobWFpbik7XG5cbiAgICBjb25zdCBzdWIgPSBuZXcgVEhSRUUuTWVzaCh0aGlzLmJ1c2hHZW8sIG1hdEIpO1xuICAgIHN1Yi5zY2FsZS5zZXQoMC44MiwgMC43MiwgMC44NSk7XG4gICAgc3ViLnBvc2l0aW9uLnNldCgwLjY1LCAwLjQyLCAwLjM1KTtcbiAgICBnLmFkZChzdWIpO1xuXG4gICAgaWYgKHdpdGhGbG93ZXJzKSB7XG4gICAgICBjb25zdCBmTWF0ID0gdGhpcy5tYXRzLmZsb3dlck1hdHNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogdGhpcy5tYXRzLmZsb3dlck1hdHMubGVuZ3RoKV07XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykge1xuICAgICAgICBjb25zdCBmbCA9IG5ldyBUSFJFRS5NZXNoKHRoaXMuZmxvd2VyR2VvLCBmTWF0KTtcbiAgICAgICAgZmwucG9zaXRpb24uc2V0KFxuICAgICAgICAgIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDEuMyxcbiAgICAgICAgICAwLjY1ICsgTWF0aC5yYW5kb20oKSAqIDAuNDUsXG4gICAgICAgICAgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMS4xXG4gICAgICAgICk7XG4gICAgICAgIGcuYWRkKGZsKTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGc7XG4gIH1cblxuICAvKipcbiAgICogTW9zc3kganVuZ2xlIGJvdWxkZXJcbiAgICovXG4gIHB1YmxpYyBtYWtlTW9zc3lCb3VsZGVyKHNjYWxlID0gMSk6IFRIUkVFLkdyb3VwIHtcbiAgICBjb25zdCBnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY29uc3Qgcm9jayA9IG5ldyBUSFJFRS5NZXNoKHRoaXMucm9ja0dlbywgdGhpcy5tYXRzLm1vc3NSb2NrKTtcbiAgICByb2NrLnNjYWxlLnNldCgxLjE1LCAwLjc4LCAwLjk1KTtcbiAgICByb2NrLnBvc2l0aW9uLnkgPSAwLjQ1O1xuICAgIHJvY2sucm90YXRpb24uc2V0KE1hdGgucmFuZG9tKCkgKiAwLjQsIE1hdGgucmFuZG9tKCkgKiAzLCBNYXRoLnJhbmRvbSgpICogMC40KTtcbiAgICByb2NrLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHJvY2sucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgZy5hZGQocm9jayk7XG5cbiAgICBjb25zdCBtb3NzQ2FwID0gbmV3IFRIUkVFLk1lc2godGhpcy5idXNoR2VvLCB0aGlzLm1hdHMuZm9saWFnZURhcmspO1xuICAgIG1vc3NDYXAuc2NhbGUuc2V0KDAuODUsIDAuMjgsIDAuNzUpO1xuICAgIG1vc3NDYXAucG9zaXRpb24uc2V0KDAsIDAuOTIsIDApO1xuICAgIGcuYWRkKG1vc3NDYXApO1xuXG4gICAgZy5zY2FsZS5zZXRTY2FsYXIoc2NhbGUpO1xuICAgIHJldHVybiBnO1xuICB9XG5cbiAgLyoqXG4gICAqIENhcnZlZCBhbmNpZW50IHRlbXBsZSBwaWxsYXIgd2l0aCBzdGVwcGVkIHBsaW50aCwgZmx1dGVkIHNoYWZ0LCBtb3NzeSBjYXBpdGFsLCBhbmQgb3B0aW9uYWwgYnJhemllclxuICAgKi9cbiAgcHVibGljIG1ha2VUZW1wbGVQaWxsYXIoaGVpZ2h0OiBudW1iZXIsIHJ1aW5lZDogYm9vbGVhbiwgd2l0aEJyYXppZXI6IGJvb2xlYW4pOiBUSFJFRS5Hcm91cCB7XG4gICAgY29uc3QgZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gICAgLy8gU3RlcHBlZCBzdG9uZSBwbGludGhcbiAgICBjb25zdCBiYXNlMSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgxLjg1LCAwLjQyLCAxLjg1KSwgdGhpcy5tYXRzLnN0b25lTWF0KTtcbiAgICBiYXNlMS5wb3NpdGlvbi55ID0gMC4yMTtcbiAgICBiYXNlMS5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgICBnLmFkZChiYXNlMSk7XG5cbiAgICBjb25zdCBiYXNlMiA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgxLjUsIDAuMzYsIDEuNSksIHRoaXMubWF0cy5zdG9uZU1hdCk7XG4gICAgYmFzZTIucG9zaXRpb24ueSA9IDAuNjtcbiAgICBnLmFkZChiYXNlMik7XG5cbiAgICAvLyBDYXJ2ZWQgOC1zaWRlZCBjb2x1bW4gc2hhZnRcbiAgICBjb25zdCBzaGFmdEggPSBNYXRoLm1heCgxLjgsIGhlaWdodCAtIDEuMSk7XG4gICAgY29uc3Qgc2hhZnQgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuNTYsIDAuNjQsIHNoYWZ0SCwgOCksXG4gICAgICB0aGlzLm1hdHMuc3RvbmVNYXRcbiAgICApO1xuICAgIHNoYWZ0LnBvc2l0aW9uLnkgPSAwLjc4ICsgc2hhZnRIICogMC41O1xuICAgIHNoYWZ0LmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHNoYWZ0LnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIGcuYWRkKHNoYWZ0KTtcblxuICAgIC8vIERlY29yYXRpdmUgZ29sZCBjYXJ2ZWQgYmFuZFxuICAgIGNvbnN0IGJhbmQgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuNjIsIDAuNjIsIDAuMjQsIDgpLFxuICAgICAgdGhpcy5tYXRzLmdvbGRNYXRcbiAgICApO1xuICAgIGJhbmQucG9zaXRpb24ueSA9IDAuNzggKyBzaGFmdEggKiAwLjcyO1xuICAgIGcuYWRkKGJhbmQpO1xuXG4gICAgLy8gTW9zcyBwYXRjaGVzIG9uIHNoYWZ0XG4gICAgY29uc3QgbW9zcyA9IG5ldyBUSFJFRS5NZXNoKHRoaXMuYnVzaEdlbywgdGhpcy5tYXRzLmZvbGlhZ2VEYXJrKTtcbiAgICBtb3NzLnNjYWxlLnNldCgwLjc1LCAwLjM4LCAwLjc1KTtcbiAgICBtb3NzLnBvc2l0aW9uLnNldCgwLjI4LCAwLjg1ICsgc2hhZnRIICogMC4zNSwgLTAuMyk7XG4gICAgZy5hZGQobW9zcyk7XG5cbiAgICBpZiAoIXJ1aW5lZCkge1xuICAgICAgY29uc3QgY2FwID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDEuNjIsIDAuNDUsIDEuNjIpLCB0aGlzLm1hdHMuc3RvbmVNYXQpO1xuICAgICAgY2FwLnBvc2l0aW9uLnkgPSAwLjc4ICsgc2hhZnRIICsgMC4yMjtcbiAgICAgIGNhcC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIGcuYWRkKGNhcCk7XG4gICAgfVxuXG4gICAgaWYgKHdpdGhCcmF6aWVyKSB7XG4gICAgICBjb25zdCBib3dsID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC41NSwgMC4zMiwgMC40NSwgOCksIHRoaXMubWF0cy5zdG9uZU1hdCk7XG4gICAgICBib3dsLnBvc2l0aW9uLnkgPSAwLjc4ICsgc2hhZnRIICsgKHJ1aW5lZCA/IDAuMiA6IDAuNjIpO1xuICAgICAgZy5hZGQoYm93bCk7XG5cbiAgICAgIGNvbnN0IGZsYW1lID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLk9jdGFoZWRyb25HZW9tZXRyeSgwLjM1LCAwKSwgdGhpcy5tYXRzLmZpcmVNYXQpO1xuICAgICAgZmxhbWUuc2NhbGUuc2V0KDAuODUsIDEuNDUsIDAuODUpO1xuICAgICAgZmxhbWUucG9zaXRpb24ueSA9IGJvd2wucG9zaXRpb24ueSArIDAuMzg7XG4gICAgICBnLmFkZChmbGFtZSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIGc7XG4gIH1cblxuICAvKipcbiAgICogV29vZGVuIGJyaWRnZSByYWlsaW5nIHNlY3Rpb24gZm9yIHdhdGVyZmFsbF92YWxsZXlcbiAgICovXG4gIHB1YmxpYyBtYWtlQnJpZGdlUmFpbGluZyhsZW5ndGg6IG51bWJlcik6IFRIUkVFLkdyb3VwIHtcbiAgICBjb25zdCBnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY29uc3QgcG9zdENvdW50ID0gNDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHBvc3RDb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBweiA9IC1sZW5ndGggKiAwLjQ1ICsgKGkgLyAocG9zdENvdW50IC0gMSkpICogKGxlbmd0aCAqIDAuOSk7XG4gICAgICBjb25zdCBwb3N0ID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4xMSwgMC4xMywgMS4yNSwgNiksIHRoaXMubWF0cy53b29kTWF0KTtcbiAgICAgIHBvc3QucG9zaXRpb24uc2V0KDAsIDAuNjIsIHB6KTtcbiAgICAgIHBvc3QuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBnLmFkZChwb3N0KTtcbiAgICB9XG4gICAgY29uc3QgdG9wUmFpbCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjE0LCAwLjEyLCBsZW5ndGgpLCB0aGlzLm1hdHMud29vZE1hdCk7XG4gICAgdG9wUmFpbC5wb3NpdGlvbi5zZXQoMCwgMS4xMiwgMCk7XG4gICAgZy5hZGQodG9wUmFpbCk7XG5cbiAgICBjb25zdCBtaWRSYWlsID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMSwgMC4wOSwgbGVuZ3RoKSwgdGhpcy5tYXRzLndvb2RNYXQpO1xuICAgIG1pZFJhaWwucG9zaXRpb24uc2V0KDAsIDAuNjIsIDApO1xuICAgIGcuYWRkKG1pZFJhaWwpO1xuXG4gICAgcmV0dXJuIGc7XG4gIH1cbn1cbiIsICJpbXBvcnQge1xuICBDSEFSQUNURVJTLFxuICBDaGFyYWN0ZXJJZCxcbiAgREFJTFlfUkVXQVJEU19UQUJMRSxcbiAgTGVhZGVyYm9hcmRFbnRyeSxcbiAgTWlzc2lvblByb2dyZXNzLFxuICBTYXZlRGF0YSxcbiAgVVBHUkFERVMsXG4gIFVwZ3JhZGVJZCxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmNvbnN0IFNUT1JBR0VfS0VZID0gJ2p1bmdsZV9lc2NhcGVfM2Rfc2F2ZV92MSc7XG5jb25zdCBtZW1vcnlGYWxsYmFjayA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVEZWZhdWx0TWlzc2lvbnMoKTogUmVjb3JkPHN0cmluZywgTWlzc2lvblByb2dyZXNzPiB7XG4gIHJldHVybiB7XG4gICAgbV9jb2luc18xMDA6IHsgaWQ6ICdtX2NvaW5zXzEwMCcsIGN1cnJlbnQ6IDAsIHRhcmdldDogMTAwLCBjb21wbGV0ZWQ6IGZhbHNlLCBjbGFpbWVkOiBmYWxzZSwgcmV3YXJkQ29pbnM6IDIwMCwgcmV3YXJkRGlhbW9uZHM6IDEgfSxcbiAgICBtX2Rpc3RfNTAwOiB7IGlkOiAnbV9kaXN0XzUwMCcsIGN1cnJlbnQ6IDAsIHRhcmdldDogNTAwLCBjb21wbGV0ZWQ6IGZhbHNlLCBjbGFpbWVkOiBmYWxzZSwgcmV3YXJkQ29pbnM6IDI1MCwgcmV3YXJkRGlhbW9uZHM6IDEgfSxcbiAgICBtX2p1bXBfMjA6IHsgaWQ6ICdtX2p1bXBfMjAnLCBjdXJyZW50OiAwLCB0YXJnZXQ6IDIwLCBjb21wbGV0ZWQ6IGZhbHNlLCBjbGFpbWVkOiBmYWxzZSwgcmV3YXJkQ29pbnM6IDIwMCwgcmV3YXJkRGlhbW9uZHM6IDEgfSxcbiAgICBtX3NsaWRlXzEwOiB7IGlkOiAnbV9zbGlkZV8xMCcsIGN1cnJlbnQ6IDAsIHRhcmdldDogMTAsIGNvbXBsZXRlZDogZmFsc2UsIGNsYWltZWQ6IGZhbHNlLCByZXdhcmRDb2luczogMjAwLCByZXdhcmREaWFtb25kczogMSB9LFxuICAgIG1fZGlhbW9uZHNfNTogeyBpZDogJ21fZGlhbW9uZHNfNScsIGN1cnJlbnQ6IDAsIHRhcmdldDogNSwgY29tcGxldGVkOiBmYWxzZSwgY2xhaW1lZDogZmFsc2UsIHJld2FyZENvaW5zOiAzMDAsIHJld2FyZERpYW1vbmRzOiAyIH0sXG4gICAgbV9zdXJ2aXZlXzE4MDogeyBpZDogJ21fc3Vydml2ZV8xODAnLCBjdXJyZW50OiAwLCB0YXJnZXQ6IDE4MCwgY29tcGxldGVkOiBmYWxzZSwgY2xhaW1lZDogZmFsc2UsIHJld2FyZENvaW5zOiA0MDAsIHJld2FyZERpYW1vbmRzOiAzIH0sXG4gICAgbV9zY29yZV8xMDAwMDogeyBpZDogJ21fc2NvcmVfMTAwMDAnLCBjdXJyZW50OiAwLCB0YXJnZXQ6IDEwMDAwLCBjb21wbGV0ZWQ6IGZhbHNlLCBjbGFpbWVkOiBmYWxzZSwgcmV3YXJkQ29pbnM6IDUwMCwgcmV3YXJkRGlhbW9uZHM6IDMgfSxcbiAgICBtX3Bvd2VydXBzXzM6IHsgaWQ6ICdtX3Bvd2VydXBzXzMnLCBjdXJyZW50OiAwLCB0YXJnZXQ6IDMsIGNvbXBsZXRlZDogZmFsc2UsIGNsYWltZWQ6IGZhbHNlLCByZXdhcmRDb2luczogMjUwLCByZXdhcmREaWFtb25kczogMSB9LFxuICAgIG1fdW5sb2NrX2NoYXI6IHsgaWQ6ICdtX3VubG9ja19jaGFyJywgY3VycmVudDogMCwgdGFyZ2V0OiAxLCBjb21wbGV0ZWQ6IGZhbHNlLCBjbGFpbWVkOiBmYWxzZSwgcmV3YXJkQ29pbnM6IDQwMCwgcmV3YXJkRGlhbW9uZHM6IDMgfSxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZURlZmF1bHRTYXZlKCk6IFNhdmVEYXRhIHtcbiAgcmV0dXJuIHtcbiAgICBzY2hlbWFWZXJzaW9uOiAxLFxuICAgIGNvaW5zOiAyNTAsXG4gICAgZGlhbW9uZHM6IDgsXG4gICAgaGlnaFNjb3JlOiAwLFxuICAgIHVubG9ja2VkQ2hhcmFjdGVyczogWydhbGV4J10sXG4gICAgZXF1aXBwZWRDaGFyYWN0ZXI6ICdhbGV4JyxcbiAgICB1cGdyYWRlczoge1xuICAgICAgbWFnbmV0X2R1cmF0aW9uOiAwLFxuICAgICAgc2hpZWxkX3N0cmVuZ3RoOiAwLFxuICAgICAgbXVsdGlwbGllcl9kdXJhdGlvbjogMCxcbiAgICAgIHN0YXJ0X2Jvb3N0OiAwLFxuICAgICAgZG91YmxlX2NvaW5fZHVyYXRpb246IDAsXG4gICAgfSxcbiAgICBtaXNzaW9uczogY3JlYXRlRGVmYXVsdE1pc3Npb25zKCksXG4gICAgZGFpbHlSZXdhcmRzOiB7XG4gICAgICBjbGFpbWVkRGF5czogW10sXG4gICAgICBsYXN0Q2xhaW1EYXRlOiBudWxsLFxuICAgIH0sXG4gICAgbGVhZGVyYm9hcmQ6IFtdLFxuICAgIHNldHRpbmdzOiB7XG4gICAgICBtdXNpY1ZvbHVtZTogMC41NSxcbiAgICAgIHNmeFZvbHVtZTogMC43NSxcbiAgICAgIG11dGVkOiBmYWxzZSxcbiAgICAgIGdyYXBoaWNzUXVhbGl0eTogJ21lZGl1bScsXG4gICAgICBjYW1lcmFTaGFrZTogdHJ1ZSxcbiAgICAgIGNvbnRyb2xTZW5zaXRpdml0eTogMS4wLFxuICAgICAgbGFuZ3VhZ2U6ICdlbicsXG4gICAgfSxcbiAgICB0dXRvcmlhbENvbXBsZXRlZDogZmFsc2UsXG4gICAgY2luZW1hdGljU2VlbjogZmFsc2UsXG4gIH07XG59XG5cbmZ1bmN0aW9uIGh5ZHJhdGVTYXZlKHJhdzogdW5rbm93bik6IFNhdmVEYXRhIHtcbiAgY29uc3QgZGVmID0gY3JlYXRlRGVmYXVsdFNhdmUoKTtcbiAgaWYgKCFyYXcgfHwgdHlwZW9mIHJhdyAhPT0gJ29iamVjdCcpIHJldHVybiBkZWY7XG4gIGNvbnN0IHIgPSByYXcgYXMgUGFydGlhbDxTYXZlRGF0YT47XG5cbiAgY29uc3QgdmFsaWRDaGFycyA9IG5ldyBTZXQ8Q2hhcmFjdGVySWQ+KENIQVJBQ1RFUlMubWFwKChjKSA9PiBjLmlkKSk7XG4gIGNvbnN0IHVubG9ja2VkID0gQXJyYXkuaXNBcnJheShyLnVubG9ja2VkQ2hhcmFjdGVycylcbiAgICA/IHIudW5sb2NrZWRDaGFyYWN0ZXJzLmZpbHRlcigoYyk6IGMgaXMgQ2hhcmFjdGVySWQgPT4gdmFsaWRDaGFycy5oYXMoYykpXG4gICAgOiBbLi4uZGVmLnVubG9ja2VkQ2hhcmFjdGVyc107XG4gIGlmICghdW5sb2NrZWQuaW5jbHVkZXMoJ2FsZXgnKSkgdW5sb2NrZWQudW5zaGlmdCgnYWxleCcpO1xuXG4gIGNvbnN0IGVxdWlwcGVkID1cbiAgICByLmVxdWlwcGVkQ2hhcmFjdGVyICYmIHVubG9ja2VkLmluY2x1ZGVzKHIuZXF1aXBwZWRDaGFyYWN0ZXIpXG4gICAgICA/IHIuZXF1aXBwZWRDaGFyYWN0ZXJcbiAgICAgIDogJ2FsZXgnO1xuXG4gIGNvbnN0IG1pc3Npb25zID0gY3JlYXRlRGVmYXVsdE1pc3Npb25zKCk7XG4gIGlmIChyLm1pc3Npb25zICYmIHR5cGVvZiByLm1pc3Npb25zID09PSAnb2JqZWN0Jykge1xuICAgIGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKG1pc3Npb25zKSkge1xuICAgICAgY29uc3QgbSA9IHIubWlzc2lvbnNba2V5XTtcbiAgICAgIGlmIChtICYmIHR5cGVvZiBtID09PSAnb2JqZWN0Jykge1xuICAgICAgICBtaXNzaW9uc1trZXldID0ge1xuICAgICAgICAgIC4uLm1pc3Npb25zW2tleV0sXG4gICAgICAgICAgY3VycmVudDogTnVtYmVyLmlzRmluaXRlKG0uY3VycmVudCkgPyBNYXRoLm1heCgwLCBtLmN1cnJlbnQpIDogMCxcbiAgICAgICAgICBjb21wbGV0ZWQ6IEJvb2xlYW4obS5jb21wbGV0ZWQpLFxuICAgICAgICAgIGNsYWltZWQ6IEJvb2xlYW4obS5jbGFpbWVkKSxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCB1cGdyYWRlcyA9IHsgLi4uZGVmLnVwZ3JhZGVzIH07XG4gIGlmIChyLnVwZ3JhZGVzICYmIHR5cGVvZiByLnVwZ3JhZGVzID09PSAnb2JqZWN0Jykge1xuICAgIGZvciAoY29uc3QgdSBvZiBVUEdSQURFUykge1xuICAgICAgY29uc3QgbHZsID0gci51cGdyYWRlc1t1LmlkXTtcbiAgICAgIGlmIChOdW1iZXIuaXNGaW5pdGUobHZsKSkge1xuICAgICAgICB1cGdyYWRlc1t1LmlkXSA9IE1hdGgubWF4KDAsIE1hdGgubWluKHUubWF4TGV2ZWwsIE1hdGguZmxvb3IobHZsKSkpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IHNldHRpbmdzID0ge1xuICAgIC4uLmRlZi5zZXR0aW5ncyxcbiAgICAuLi4oci5zZXR0aW5ncyAmJiB0eXBlb2Ygci5zZXR0aW5ncyA9PT0gJ29iamVjdCcgPyByLnNldHRpbmdzIDoge30pLFxuICB9O1xuICBzZXR0aW5ncy5tdXNpY1ZvbHVtZSA9IE51bWJlci5pc0Zpbml0ZShzZXR0aW5ncy5tdXNpY1ZvbHVtZSkgPyBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBzZXR0aW5ncy5tdXNpY1ZvbHVtZSkpIDogZGVmLnNldHRpbmdzLm11c2ljVm9sdW1lO1xuICBzZXR0aW5ncy5zZnhWb2x1bWUgPSBOdW1iZXIuaXNGaW5pdGUoc2V0dGluZ3Muc2Z4Vm9sdW1lKSA/IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIHNldHRpbmdzLnNmeFZvbHVtZSkpIDogZGVmLnNldHRpbmdzLnNmeFZvbHVtZTtcbiAgc2V0dGluZ3MuY29udHJvbFNlbnNpdGl2aXR5ID0gTnVtYmVyLmlzRmluaXRlKHNldHRpbmdzLmNvbnRyb2xTZW5zaXRpdml0eSkgPyBNYXRoLm1heCgwLjUsIE1hdGgubWluKDEuNSwgc2V0dGluZ3MuY29udHJvbFNlbnNpdGl2aXR5KSkgOiAxLjA7XG5cbiAgcmV0dXJuIHtcbiAgICBzY2hlbWFWZXJzaW9uOiAxLFxuICAgIGNvaW5zOiBOdW1iZXIuaXNGaW5pdGUoci5jb2lucykgPyBNYXRoLm1heCgwLCBNYXRoLmZsb29yKHIuY29pbnMhKSkgOiBkZWYuY29pbnMsXG4gICAgZGlhbW9uZHM6IE51bWJlci5pc0Zpbml0ZShyLmRpYW1vbmRzKSA/IE1hdGgubWF4KDAsIE1hdGguZmxvb3Ioci5kaWFtb25kcyEpKSA6IGRlZi5kaWFtb25kcyxcbiAgICBoaWdoU2NvcmU6IE51bWJlci5pc0Zpbml0ZShyLmhpZ2hTY29yZSkgPyBNYXRoLm1heCgwLCBNYXRoLmZsb29yKHIuaGlnaFNjb3JlISkpIDogMCxcbiAgICB1bmxvY2tlZENoYXJhY3RlcnM6IHVubG9ja2VkLFxuICAgIGVxdWlwcGVkQ2hhcmFjdGVyOiBlcXVpcHBlZCxcbiAgICB1cGdyYWRlcyxcbiAgICBtaXNzaW9ucyxcbiAgICBkYWlseVJld2FyZHM6IHtcbiAgICAgIGNsYWltZWREYXlzOiBBcnJheS5pc0FycmF5KHIuZGFpbHlSZXdhcmRzPy5jbGFpbWVkRGF5cylcbiAgICAgICAgPyByLmRhaWx5UmV3YXJkcyEuY2xhaW1lZERheXMuZmlsdGVyKChkKSA9PiBOdW1iZXIuaXNGaW5pdGUoZCkgJiYgZCA+PSAxICYmIGQgPD0gNylcbiAgICAgICAgOiBbXSxcbiAgICAgIGxhc3RDbGFpbURhdGU6IHR5cGVvZiByLmRhaWx5UmV3YXJkcz8ubGFzdENsYWltRGF0ZSA9PT0gJ3N0cmluZycgPyByLmRhaWx5UmV3YXJkcyEubGFzdENsYWltRGF0ZSA6IG51bGwsXG4gICAgfSxcbiAgICBsZWFkZXJib2FyZDogQXJyYXkuaXNBcnJheShyLmxlYWRlcmJvYXJkKSA/IHIubGVhZGVyYm9hcmQuc2xpY2UoMCwgMTApIDogW10sXG4gICAgc2V0dGluZ3MsXG4gICAgdHV0b3JpYWxDb21wbGV0ZWQ6IEJvb2xlYW4oci50dXRvcmlhbENvbXBsZXRlZCksXG4gICAgY2luZW1hdGljU2VlbjogQm9vbGVhbihyLmNpbmVtYXRpY1NlZW4pLFxuICB9O1xufVxuXG5leHBvcnQgY2xhc3MgUGxhdGZvcm1TdG9yYWdlIHtcbiAgcHVibGljIGRhdGE6IFNhdmVEYXRhID0gY3JlYXRlRGVmYXVsdFNhdmUoKTtcbiAgcHJpdmF0ZSBsaXN0ZW5lcnMgPSBuZXcgU2V0PCgpID0+IHZvaWQ+KCk7XG4gIHByaXZhdGUgdW5zdWJBdXRvU2F2ZT86ICgpID0+IHZvaWQ7XG5cbiAgcHVibGljIGFzeW5jIGluaXQoKTogUHJvbWlzZTxTYXZlRGF0YT4ge1xuICAgIGxldCByYXc6IHVua25vd24gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAod2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2UpIHtcbiAgICAgICAgY29uc3QgdGltZW91dCA9IG5ldyBQcm9taXNlPG51bGw+KChyZXNvbHZlKSA9PiBzZXRUaW1lb3V0KCgpID0+IHJlc29sdmUobnVsbCksIDEyMDApKTtcbiAgICAgICAgcmF3ID0gYXdhaXQgUHJvbWlzZS5yYWNlKFt3aW5kb3cucGlsbG93Zm9ydC5zdG9yYWdlLmdldChTVE9SQUdFX0tFWSwgbnVsbCksIHRpbWVvdXRdKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IHN0ciA9IHRoaXMucmVhZExvY2FsKFNUT1JBR0VfS0VZKTtcbiAgICAgICAgaWYgKHN0cikgcmF3ID0gSlNPTi5wYXJzZShzdHIpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgcmF3ID0gbnVsbDtcbiAgICB9XG5cbiAgICB0aGlzLmRhdGEgPSBoeWRyYXRlU2F2ZShyYXcpO1xuXG4gICAgaWYgKHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlPy5vbkF1dG9TYXZlKSB7XG4gICAgICB0aGlzLnVuc3ViQXV0b1NhdmUgPSB3aW5kb3cucGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmUoXG4gICAgICAgICgpID0+ICh7IFtTVE9SQUdFX0tFWV06IHRoaXMuZGF0YSB9KSxcbiAgICAgICAgeyBpbnRlcnZhbE1zOiAxMjAwMCB9XG4gICAgICApO1xuICAgIH1cblxuICAgIHRoaXMubm90aWZ5KCk7XG4gICAgcmV0dXJuIHRoaXMuZGF0YTtcbiAgfVxuXG4gIHB1YmxpYyBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHRoaXMudW5zdWJBdXRvU2F2ZT8uKCk7XG4gIH1cblxuICBwdWJsaWMgb25DaGFuZ2UoZm46ICgpID0+IHZvaWQpOiAoKSA9PiB2b2lkIHtcbiAgICB0aGlzLmxpc3RlbmVycy5hZGQoZm4pO1xuICAgIHJldHVybiAoKSA9PiB0aGlzLmxpc3RlbmVycy5kZWxldGUoZm4pO1xuICB9XG5cbiAgcHJpdmF0ZSBub3RpZnkoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBmbiBvZiB0aGlzLmxpc3RlbmVycykgZm4oKTtcbiAgfVxuXG4gIHB1YmxpYyBzYXZlKCk6IHZvaWQge1xuICAgIHRyeSB7XG4gICAgICBpZiAod2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2UpIHtcbiAgICAgICAgdm9pZCB3aW5kb3cucGlsbG93Zm9ydC5zdG9yYWdlLnNldChTVE9SQUdFX0tFWSwgdGhpcy5kYXRhKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMud3JpdGVMb2NhbChTVE9SQUdFX0tFWSwgSlNPTi5zdHJpbmdpZnkodGhpcy5kYXRhKSk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICBtZW1vcnlGYWxsYmFjay5zZXQoU1RPUkFHRV9LRVksIEpTT04uc3RyaW5naWZ5KHRoaXMuZGF0YSkpO1xuICAgIH1cbiAgICB0aGlzLm5vdGlmeSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWFkTG9jYWwoa2V5OiBzdHJpbmcpOiBzdHJpbmcgfCBudWxsIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIHdpbmRvdy5sb2NhbFN0b3JhZ2UuZ2V0SXRlbShrZXkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG1lbW9yeUZhbGxiYWNrLmdldChrZXkpID8/IG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB3cml0ZUxvY2FsKGtleTogc3RyaW5nLCB2YWw6IHN0cmluZyk6IHZvaWQge1xuICAgIHRyeSB7XG4gICAgICB3aW5kb3cubG9jYWxTdG9yYWdlLnNldEl0ZW0oa2V5LCB2YWwpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgbWVtb3J5RmFsbGJhY2suc2V0KGtleSwgdmFsKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcmVzZXRBbGwoKTogdm9pZCB7XG4gICAgdGhpcy5kYXRhID0gY3JlYXRlRGVmYXVsdFNhdmUoKTtcbiAgICB0aGlzLnNhdmUoKTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRUb2RheVN0cigpOiBzdHJpbmcge1xuICAgIGNvbnN0IGQgPSBuZXcgRGF0ZSgpO1xuICAgIGNvbnN0IHkgPSBkLmdldEZ1bGxZZWFyKCk7XG4gICAgY29uc3QgbSA9IFN0cmluZyhkLmdldE1vbnRoKCkgKyAxKS5wYWRTdGFydCgyLCAnMCcpO1xuICAgIGNvbnN0IGRheSA9IFN0cmluZyhkLmdldERhdGUoKSkucGFkU3RhcnQoMiwgJzAnKTtcbiAgICByZXR1cm4gYCR7eX0tJHttfS0ke2RheX1gO1xuICB9XG5cbiAgcHVibGljIGNhbkNsYWltRGFpbHlUb2RheSgpOiBib29sZWFuIHtcbiAgICBjb25zdCB0b2RheSA9IHRoaXMuZ2V0VG9kYXlTdHIoKTtcbiAgICBpZiAodGhpcy5kYXRhLmRhaWx5UmV3YXJkcy5sYXN0Q2xhaW1EYXRlID09PSB0b2RheSkgcmV0dXJuIGZhbHNlO1xuICAgIHJldHVybiB0aGlzLmRhdGEuZGFpbHlSZXdhcmRzLmNsYWltZWREYXlzLmxlbmd0aCA8IDc7XG4gIH1cblxuICBwdWJsaWMgZ2V0TmV4dERhaWx5RGF5KCk6IG51bWJlciB7XG4gICAgY29uc3QgY2xhaW1lZCA9IHRoaXMuZGF0YS5kYWlseVJld2FyZHMuY2xhaW1lZERheXM7XG4gICAgZm9yIChsZXQgZCA9IDE7IGQgPD0gNzsgZCsrKSB7XG4gICAgICBpZiAoIWNsYWltZWQuaW5jbHVkZXMoZCkpIHJldHVybiBkO1xuICAgIH1cbiAgICByZXR1cm4gNztcbiAgfVxuXG4gIHB1YmxpYyBjbGFpbURhaWx5UmV3YXJkKCk6IHsgZGF5OiBudW1iZXI7IGNvaW5zOiBudW1iZXI7IGRpYW1vbmRzOiBudW1iZXIgfSB8IG51bGwge1xuICAgIGlmICghdGhpcy5jYW5DbGFpbURhaWx5VG9kYXkoKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgZGF5ID0gdGhpcy5nZXROZXh0RGFpbHlEYXkoKTtcbiAgICBjb25zdCByb3cgPSBEQUlMWV9SRVdBUkRTX1RBQkxFLmZpbmQoKHIpID0+IHIuZGF5ID09PSBkYXkpO1xuICAgIGlmICghcm93KSByZXR1cm4gbnVsbDtcbiAgICB0aGlzLmRhdGEuY29pbnMgKz0gcm93LmNvaW5zO1xuICAgIHRoaXMuZGF0YS5kaWFtb25kcyArPSByb3cuZGlhbW9uZHM7XG4gICAgdGhpcy5kYXRhLmRhaWx5UmV3YXJkcy5jbGFpbWVkRGF5cy5wdXNoKGRheSk7XG4gICAgdGhpcy5kYXRhLmRhaWx5UmV3YXJkcy5sYXN0Q2xhaW1EYXRlID0gdGhpcy5nZXRUb2RheVN0cigpO1xuICAgIHRoaXMuc2F2ZSgpO1xuICAgIHJldHVybiB7IGRheSwgY29pbnM6IHJvdy5jb2lucywgZGlhbW9uZHM6IHJvdy5kaWFtb25kcyB9O1xuICB9XG5cbiAgcHVibGljIGJ1eU9yRXF1aXBDaGFyYWN0ZXIoaWQ6IENoYXJhY3RlcklkKTogYm9vbGVhbiB7XG4gICAgY29uc3QgY2ZnID0gQ0hBUkFDVEVSUy5maW5kKChjKSA9PiBjLmlkID09PSBpZCk7XG4gICAgaWYgKCFjZmcpIHJldHVybiBmYWxzZTtcbiAgICBpZiAodGhpcy5kYXRhLnVubG9ja2VkQ2hhcmFjdGVycy5pbmNsdWRlcyhpZCkpIHtcbiAgICAgIHRoaXMuZGF0YS5lcXVpcHBlZENoYXJhY3RlciA9IGlkO1xuICAgICAgdGhpcy5zYXZlKCk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKHRoaXMuZGF0YS5jb2lucyA8IGNmZy5jb3N0Q29pbnMgfHwgdGhpcy5kYXRhLmRpYW1vbmRzIDwgY2ZnLmNvc3REaWFtb25kcykge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICB0aGlzLmRhdGEuY29pbnMgLT0gY2ZnLmNvc3RDb2lucztcbiAgICB0aGlzLmRhdGEuZGlhbW9uZHMgLT0gY2ZnLmNvc3REaWFtb25kcztcbiAgICB0aGlzLmRhdGEudW5sb2NrZWRDaGFyYWN0ZXJzLnB1c2goaWQpO1xuICAgIHRoaXMuZGF0YS5lcXVpcHBlZENoYXJhY3RlciA9IGlkO1xuICAgIHRoaXMudXBkYXRlTWlzc2lvbignbV91bmxvY2tfY2hhcicsIDEsIHRydWUpO1xuICAgIHRoaXMuc2F2ZSgpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHVibGljIGdldFVwZ3JhZGVDb3N0KGlkOiBVcGdyYWRlSWQpOiBudW1iZXIge1xuICAgIGNvbnN0IGNmZyA9IFVQR1JBREVTLmZpbmQoKHUpID0+IHUuaWQgPT09IGlkKSE7XG4gICAgY29uc3QgbHZsID0gdGhpcy5kYXRhLnVwZ3JhZGVzW2lkXSA/PyAwO1xuICAgIHJldHVybiBjZmcuYmFzZUNvc3QgKyBsdmwgKiBjZmcuc3RlcENvc3Q7XG4gIH1cblxuICBwdWJsaWMgYnV5VXBncmFkZShpZDogVXBncmFkZUlkKTogYm9vbGVhbiB7XG4gICAgY29uc3QgY2ZnID0gVVBHUkFERVMuZmluZCgodSkgPT4gdS5pZCA9PT0gaWQpO1xuICAgIGlmICghY2ZnKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgbHZsID0gdGhpcy5kYXRhLnVwZ3JhZGVzW2lkXSA/PyAwO1xuICAgIGlmIChsdmwgPj0gY2ZnLm1heExldmVsKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgY29zdCA9IHRoaXMuZ2V0VXBncmFkZUNvc3QoaWQpO1xuICAgIGlmICh0aGlzLmRhdGEuY29pbnMgPCBjb3N0KSByZXR1cm4gZmFsc2U7XG4gICAgdGhpcy5kYXRhLmNvaW5zIC09IGNvc3Q7XG4gICAgdGhpcy5kYXRhLnVwZ3JhZGVzW2lkXSA9IGx2bCArIDE7XG4gICAgdGhpcy5zYXZlKCk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlTWlzc2lvbihpZDogc3RyaW5nLCB2YWx1ZTogbnVtYmVyLCBhZGRpdGl2ZSA9IHRydWUpOiBib29sZWFuIHtcbiAgICBjb25zdCBtID0gdGhpcy5kYXRhLm1pc3Npb25zW2lkXTtcbiAgICBpZiAoIW0gfHwgbS5jb21wbGV0ZWQpIHJldHVybiBmYWxzZTtcbiAgICBtLmN1cnJlbnQgPSBhZGRpdGl2ZSA/IG0uY3VycmVudCArIHZhbHVlIDogTWF0aC5tYXgobS5jdXJyZW50LCB2YWx1ZSk7XG4gICAgaWYgKG0uY3VycmVudCA+PSBtLnRhcmdldCkge1xuICAgICAgbS5jdXJyZW50ID0gbS50YXJnZXQ7XG4gICAgICBtLmNvbXBsZXRlZCA9IHRydWU7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9XG5cbiAgcHVibGljIGNsYWltTWlzc2lvbihpZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgY29uc3QgbSA9IHRoaXMuZGF0YS5taXNzaW9uc1tpZF07XG4gICAgaWYgKCFtIHx8ICFtLmNvbXBsZXRlZCB8fCBtLmNsYWltZWQpIHJldHVybiBmYWxzZTtcbiAgICBtLmNsYWltZWQgPSB0cnVlO1xuICAgIHRoaXMuZGF0YS5jb2lucyArPSBtLnJld2FyZENvaW5zO1xuICAgIHRoaXMuZGF0YS5kaWFtb25kcyArPSBtLnJld2FyZERpYW1vbmRzO1xuICAgIHRoaXMuc2F2ZSgpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHVibGljIGhhc1VuY2xhaW1lZE1pc3Npb25zKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBPYmplY3QudmFsdWVzKHRoaXMuZGF0YS5taXNzaW9ucykuc29tZSgobSkgPT4gbS5jb21wbGV0ZWQgJiYgIW0uY2xhaW1lZCk7XG4gIH1cblxuICBwdWJsaWMgcmVjb3JkUnVuKGVudHJ5OiBMZWFkZXJib2FyZEVudHJ5KTogYm9vbGVhbiB7XG4gICAgbGV0IGlzTmV3UmVjb3JkID0gZmFsc2U7XG4gICAgaWYgKGVudHJ5LnNjb3JlID4gdGhpcy5kYXRhLmhpZ2hTY29yZSkge1xuICAgICAgdGhpcy5kYXRhLmhpZ2hTY29yZSA9IGVudHJ5LnNjb3JlO1xuICAgICAgaXNOZXdSZWNvcmQgPSB0cnVlO1xuICAgIH1cbiAgICB0aGlzLmRhdGEubGVhZGVyYm9hcmQucHVzaChlbnRyeSk7XG4gICAgdGhpcy5kYXRhLmxlYWRlcmJvYXJkLnNvcnQoKGEsIGIpID0+IGIuc2NvcmUgLSBhLnNjb3JlKTtcbiAgICB0aGlzLmRhdGEubGVhZGVyYm9hcmQgPSB0aGlzLmRhdGEubGVhZGVyYm9hcmQuc2xpY2UoMCwgMTApO1xuICAgIHRoaXMuc2F2ZSgpO1xuICAgIHJldHVybiBpc05ld1JlY29yZDtcbiAgfVxufVxuIiwgImltcG9ydCB7IEF1ZGlvTWFuYWdlciB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB7IEdhbWVFbmdpbmUgfSBmcm9tICcuLi9nYW1lL0dhbWVFbmdpbmUnO1xuaW1wb3J0IHsgc2V0TGFuZ3VhZ2UsIHQgfSBmcm9tICcuLi9pMThuJztcbmltcG9ydCB7IFBsYXRmb3JtU3RvcmFnZSB9IGZyb20gJy4uL3BsYXRmb3JtJztcbmltcG9ydCB7XG4gIENIQVJBQ1RFUlMsXG4gIERBSUxZX1JFV0FSRFNfVEFCTEUsXG4gIEdyYXBoaWNzUXVhbGl0eSxcbiAgTGFuZ3VhZ2UsXG4gIFBvd2VyVXBUeXBlLFxuICBSdW5TdGF0cyxcbiAgU2NyZWVuU3RhdGUsXG4gIFVQR1JBREVTLFxufSBmcm9tICcuLi90eXBlcyc7XG5cbnR5cGUgTW9kYWxJZCA9XG4gIHwgbnVsbFxuICB8ICdzaG9wJ1xuICB8ICdkYWlseSdcbiAgfCAnbWlzc2lvbnMnXG4gIHwgJ2xlYWRlcmJvYXJkJ1xuICB8ICdzZXR0aW5ncydcbiAgfCAnaG93dG8nXG4gIHwgJ3BhdXNlJ1xuICB8ICdnYW1lb3Zlcic7XG5cbmNvbnN0IFBPV0VSVVBfSUNPTlM6IFJlY29yZDxQb3dlclVwVHlwZSwgc3RyaW5nPiA9IHtcbiAgbWFnbmV0OiAnXHVEODNFXHVEREYyJyxcbiAgc2hpZWxkOiAnXHVEODNEXHVERUUxXHVGRTBGJyxcbiAgc3BlZWQ6ICdcdTI2QTEnLFxuICBkb3VibGVfY29pbnM6ICdcdUQ4M0VcdURFOTknLFxuICBtdWx0aXBsaWVyOiAnXHUyNzI4JyxcbiAgc3VwZXJfanVtcDogJ1x1RDgzRVx1REQ5OCcsXG59O1xuXG5leHBvcnQgY2xhc3MgVUlNYW5hZ2VyIHtcbiAgcHJpdmF0ZSByZWFkb25seSByb290OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZWFkb25seSBzdG9yYWdlOiBQbGF0Zm9ybVN0b3JhZ2U7XG4gIHByaXZhdGUgcmVhZG9ubHkgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBlbmdpbmUhOiBHYW1lRW5naW5lO1xuXG4gIHByaXZhdGUgYWN0aXZlTW9kYWw6IE1vZGFsSWQgPSBudWxsO1xuICBwcml2YXRlIHNob3BUYWI6ICdjaGFyYWN0ZXJzJyB8ICd1cGdyYWRlcycgPSAnY2hhcmFjdGVycyc7XG4gIHByaXZhdGUgbGFzdEdhbWVPdmVyU3RhdHM6IFJ1blN0YXRzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcmVzZXRBcm1lZCA9IGZhbHNlO1xuICBwcml2YXRlIHRvYXN0VGltZXIgPSAwO1xuXG4gIC8vIFBlcnNpc3RlbnQgRE9NIHJlZnMgZm9yIGZhc3QgSFVEIHVwZGF0ZXNcbiAgcHJpdmF0ZSBtZW51RWwhOiBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBjaW5lbWF0aWNFbCE6IEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIGNpbmVtYXRpY0NhcHRpb25FbCE6IEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIGh1ZEVsITogSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgdG9hc3RFbCE6IEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIHR1dEJhbm5lckVsITogSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgbW9kYWxCYWNrZHJvcEVsITogSFRNTERpdkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBodWRTY29yZUVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkQmVzdEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkRGlzdEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkTXVsdEVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkQ29pbnNFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZERpYW1vbmRzRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRQb3dlcnVwc0VsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkTWlzc2lvbkVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkQmlvbWVFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGd1YXJkaWFuV2FybmluZ0VsITogSFRNTERpdkVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3Iocm9vdDogSFRNTEVsZW1lbnQsIHN0b3JhZ2U6IFBsYXRmb3JtU3RvcmFnZSwgYXVkaW86IEF1ZGlvTWFuYWdlcikge1xuICAgIHRoaXMucm9vdCA9IHJvb3Q7XG4gICAgdGhpcy5zdG9yYWdlID0gc3RvcmFnZTtcbiAgICB0aGlzLmF1ZGlvID0gYXVkaW87XG4gICAgc2V0TGFuZ3VhZ2Uoc3RvcmFnZS5kYXRhLnNldHRpbmdzLmxhbmd1YWdlKTtcbiAgICB0aGlzLmJ1aWxkU2hlbGwoKTtcbiAgfVxuXG4gIHB1YmxpYyBhdHRhY2hFbmdpbmUoZW5naW5lOiBHYW1lRW5naW5lKTogdm9pZCB7XG4gICAgdGhpcy5lbmdpbmUgPSBlbmdpbmU7XG4gICAgdGhpcy5yZW5kZXJNZW51KCk7XG4gICAgdGhpcy5vblNjcmVlbkNoYW5nZSgndGl0bGUnKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRTaGVsbCgpOiB2b2lkIHtcbiAgICB0aGlzLnJvb3QuaW5uZXJIVE1MID0gJyc7XG5cbiAgICB0aGlzLm1lbnVFbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHRoaXMubWVudUVsLmlkID0gJ3NjcmVlbi1tZW51JztcblxuICAgIHRoaXMuY2luZW1hdGljRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICB0aGlzLmNpbmVtYXRpY0VsLmlkID0gJ3NjcmVlbi1jaW5lbWF0aWMnO1xuICAgIHRoaXMuY2luZW1hdGljRWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5jaW5lbWF0aWNFbC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwiY2luZW1hdGljLXRvcFwiPlxuICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLXNraXAtY2luXCIgY2xhc3M9XCJidG4tZ29sZCBpbnRlcmFjdGl2ZVwiPiR7dCgnc2tpcCcpfSBcdTIzRUQ8L2J1dHRvbj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBpZD1cImNpbi1jYXB0aW9uXCIgY2xhc3M9XCJwbGF0ZSBjaW5lbWF0aWMtY2FwdGlvbiBkaXNwbGF5LWZvbnRcIj48L2Rpdj5cbiAgICBgO1xuICAgIHRoaXMuY2luZW1hdGljQ2FwdGlvbkVsID0gdGhpcy5jaW5lbWF0aWNFbC5xdWVyeVNlbGVjdG9yKCcjY2luLWNhcHRpb24nKSE7XG4gICAgdGhpcy5jaW5lbWF0aWNFbC5xdWVyeVNlbGVjdG9yKCcjYnRuLXNraXAtY2luJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmVuZ2luZS5za2lwQ2luZW1hdGljKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmh1ZEVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5odWRFbC5pZCA9ICdzY3JlZW4taHVkJztcbiAgICB0aGlzLmh1ZEVsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuYnVpbGRIdWREb20oKTtcblxuICAgIHRoaXMudG9hc3RFbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHRoaXMudG9hc3RFbC5pZCA9ICdodWQtdG9hc3QnO1xuICAgIHRoaXMudG9hc3RFbC5jbGFzc05hbWUgPSAncGxhdGUnO1xuXG4gICAgdGhpcy5ndWFyZGlhbldhcm5pbmdFbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHRoaXMuZ3VhcmRpYW5XYXJuaW5nRWwuaWQgPSAnZ3VhcmRpYW4td2FybmluZyc7XG4gICAgdGhpcy5ndWFyZGlhbldhcm5pbmdFbC50ZXh0Q29udGVudCA9IGBcdTI2QTBcdUZFMEYgJHt0KCdzdHVtYmxlX3dhcm4nKX1gO1xuXG4gICAgdGhpcy50dXRCYW5uZXJFbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHRoaXMudHV0QmFubmVyRWwuaWQgPSAndHV0b3JpYWwtYmFubmVyJztcbiAgICB0aGlzLnR1dEJhbm5lckVsLmNsYXNzTmFtZSA9ICdwbGF0ZSBoaWRkZW4gaW50ZXJhY3RpdmUnO1xuXG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5jbGFzc05hbWUgPSAnbW9kYWwtYmFja2Ryb3AgaGlkZGVuJztcblxuICAgIHRoaXMucm9vdC5hcHBlbmQoXG4gICAgICB0aGlzLm1lbnVFbCxcbiAgICAgIHRoaXMuY2luZW1hdGljRWwsXG4gICAgICB0aGlzLmh1ZEVsLFxuICAgICAgdGhpcy50b2FzdEVsLFxuICAgICAgdGhpcy5ndWFyZGlhbldhcm5pbmdFbCxcbiAgICAgIHRoaXMudHV0QmFubmVyRWwsXG4gICAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbFxuICAgICk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkSHVkRG9tKCk6IHZvaWQge1xuICAgIHRoaXMuaHVkRWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cImh1ZC10b3BcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImh1ZC1sZWZ0LWNvbFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJwbGF0ZSBodWQtc2NvcmUtYm94XCI+XG4gICAgICAgICAgICA8ZGl2PlxuICAgICAgICAgICAgICA8c3BhbiBpZD1cImh1ZC1zY29yZVwiIGNsYXNzPVwiaHVkLXNjb3JlLW1haW5cIj4wPC9zcGFuPlxuICAgICAgICAgICAgICA8c3BhbiBpZD1cImh1ZC1tdWx0XCIgY2xhc3M9XCJodWQtbXVsdC1iYWRnZVwiPjF4PC9zcGFuPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiaHVkLXN1Yi1yb3dcIj5cbiAgICAgICAgICAgICAgPHNwYW4gaWQ9XCJodWQtYmVzdFwiPiR7dCgnYmVzdCcpfTogMDwvc3Bhbj5cbiAgICAgICAgICAgICAgPHNwYW4gaWQ9XCJodWQtZGlzdFwiPjAgbTwvc3Bhbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImh1ZC1yaWdodC1jb2xcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwicGxhdGUgc3RhdC1waWxsXCI+PHNwYW4gY2xhc3M9XCJpY29uXCI+XHVEODNFXHVERTk5PC9zcGFuPjxzcGFuIGlkPVwiaHVkLWNvaW5zXCI+MDwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwicGxhdGUgc3RhdC1waWxsXCI+PHNwYW4gY2xhc3M9XCJpY29uXCI+XHVEODNEXHVEQzhFPC9zcGFuPjxzcGFuIGlkPVwiaHVkLWRpYW1vbmRzXCI+MDwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWh1ZC1wYXVzZVwiIGNsYXNzPVwiYnRuLWVtZXJhbGQgaHVkLXBhdXNlLWJ0biBpbnRlcmFjdGl2ZVwiIGFyaWEtbGFiZWw9XCJQYXVzZVwiPlx1MjNGODwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBpZD1cImh1ZC1wb3dlcnVwc1wiIGNsYXNzPVwiaHVkLW1pZC1sZWZ0XCI+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiaHVkLWJvdHRvbVwiPlxuICAgICAgICA8ZGl2IGlkPVwiaHVkLW1pc3Npb25cIiBjbGFzcz1cInBsYXRlIGh1ZC1taXNzaW9uLXBpbGxcIj48L2Rpdj5cbiAgICAgICAgPGRpdiBpZD1cImh1ZC1iaW9tZVwiIGNsYXNzPVwicGxhdGUgaHVkLWJpb21lLXBpbGwgZGlzcGxheS1mb250XCI+PC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuICAgIHRoaXMuaHVkU2NvcmVFbCA9IHRoaXMuaHVkRWwucXVlcnlTZWxlY3RvcignI2h1ZC1zY29yZScpITtcbiAgICB0aGlzLmh1ZEJlc3RFbCA9IHRoaXMuaHVkRWwucXVlcnlTZWxlY3RvcignI2h1ZC1iZXN0JykhO1xuICAgIHRoaXMuaHVkRGlzdEVsID0gdGhpcy5odWRFbC5xdWVyeVNlbGVjdG9yKCcjaHVkLWRpc3QnKSE7XG4gICAgdGhpcy5odWRNdWx0RWwgPSB0aGlzLmh1ZEVsLnF1ZXJ5U2VsZWN0b3IoJyNodWQtbXVsdCcpITtcbiAgICB0aGlzLmh1ZENvaW5zRWwgPSB0aGlzLmh1ZEVsLnF1ZXJ5U2VsZWN0b3IoJyNodWQtY29pbnMnKSE7XG4gICAgdGhpcy5odWREaWFtb25kc0VsID0gdGhpcy5odWRFbC5xdWVyeVNlbGVjdG9yKCcjaHVkLWRpYW1vbmRzJykhO1xuICAgIHRoaXMuaHVkUG93ZXJ1cHNFbCA9IHRoaXMuaHVkRWwucXVlcnlTZWxlY3RvcignI2h1ZC1wb3dlcnVwcycpITtcbiAgICB0aGlzLmh1ZE1pc3Npb25FbCA9IHRoaXMuaHVkRWwucXVlcnlTZWxlY3RvcignI2h1ZC1taXNzaW9uJykhO1xuICAgIHRoaXMuaHVkQmlvbWVFbCA9IHRoaXMuaHVkRWwucXVlcnlTZWxlY3RvcignI2h1ZC1iaW9tZScpITtcblxuICAgIHRoaXMuaHVkRWwucXVlcnlTZWxlY3RvcignI2J0bi1odWQtcGF1c2UnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuZW5naW5lLnBhdXNlKCk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyTWVudSgpOiB2b2lkIHtcbiAgICBjb25zdCBkID0gdGhpcy5zdG9yYWdlLmRhdGE7XG4gICAgY29uc3QgZGFpbHlEb3QgPSB0aGlzLnN0b3JhZ2UuY2FuQ2xhaW1EYWlseVRvZGF5KCkgPyAnPHNwYW4gY2xhc3M9XCJiYWRnZS1kb3RcIj48L3NwYW4+JyA6ICcnO1xuICAgIGNvbnN0IG1pc3Npb25Eb3QgPSB0aGlzLnN0b3JhZ2UuaGFzVW5jbGFpbWVkTWlzc2lvbnMoKSA/ICc8c3BhbiBjbGFzcz1cImJhZGdlLWRvdFwiPjwvc3Bhbj4nIDogJyc7XG5cbiAgICB0aGlzLm1lbnVFbC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwibWVudS10b3AtYmFyXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJjdXJyZW5jeS1zdHJpcFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJwbGF0ZSBzdGF0LXBpbGxcIj48c3BhbiBjbGFzcz1cImljb25cIj5cdUQ4M0VcdURFOTk8L3NwYW4+PHNwYW4+JHtkLmNvaW5zLnRvTG9jYWxlU3RyaW5nKCl9PC9zcGFuPjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJwbGF0ZSBzdGF0LXBpbGxcIj48c3BhbiBjbGFzcz1cImljb25cIj5cdUQ4M0RcdURDOEU8L3NwYW4+PHNwYW4+JHtkLmRpYW1vbmRzLnRvTG9jYWxlU3RyaW5nKCl9PC9zcGFuPjwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInBsYXRlIHN0YXQtcGlsbFwiPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaWNvblwiPlx1RDgzQ1x1REZDNjwvc3Bhbj5cbiAgICAgICAgICA8c3Bhbj4ke3QoJ2Jlc3QnKX06ICR7ZC5oaWdoU2NvcmUudG9Mb2NhbGVTdHJpbmcoKX08L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG5cbiAgICAgIDxkaXYgY2xhc3M9XCJtZW51LWhlcm9cIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImxvZ28tZW1ibGVtXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxvZ28tY3Jlc3QgZGlzcGxheS1mb250XCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImxvZ28tY3Jlc3QtbGluZVwiPjwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuPlx1MjcyNiBFWFBFRElUSU9OIFx1MjcyNjwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwibG9nby1jcmVzdC1saW5lXCI+PC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxoMSBjbGFzcz1cImdhbWUtbG9nbyBkaXNwbGF5LWZvbnQgZ29sZC10ZXh0XCI+JHt0KCd0aXRsZScpfTwvaDE+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiZ2FtZS1zdWJ0aXRsZVwiPiR7dCgnc3VidGl0bGUnKX08L2Rpdj5cbiAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi1wbGF5XCIgY2xhc3M9XCJidG4tZ29sZCBwbGF5LWN0YSBpbnRlcmFjdGl2ZVwiPiR7dCgncGxheScpfTwvYnV0dG9uPlxuICAgICAgPC9kaXY+XG5cbiAgICAgIDxkaXYgY2xhc3M9XCJtZW51LW5hdlwiPlxuICAgICAgICA8YnV0dG9uIGRhdGEtbW9kYWw9XCJzaG9wXCIgY2xhc3M9XCJidG4tZW1lcmFsZCBpbnRlcmFjdGl2ZVwiPlx1RDgzRVx1RERFRCAke3QoJ3Nob3AnKX08L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiBkYXRhLW1vZGFsPVwiZGFpbHlcIiBjbGFzcz1cImJ0bi1lbWVyYWxkIGludGVyYWN0aXZlXCI+XHVEODNDXHVERjgxICR7dCgnZGFpbHknKX0ke2RhaWx5RG90fTwvYnV0dG9uPlxuICAgICAgICA8YnV0dG9uIGRhdGEtbW9kYWw9XCJtaXNzaW9uc1wiIGNsYXNzPVwiYnRuLWVtZXJhbGQgaW50ZXJhY3RpdmVcIj5cdUQ4M0RcdURDREMgJHt0KCdtaXNzaW9ucycpfSR7bWlzc2lvbkRvdH08L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiBkYXRhLW1vZGFsPVwibGVhZGVyYm9hcmRcIiBjbGFzcz1cImJ0bi1lbWVyYWxkIGludGVyYWN0aXZlXCI+XHVEODNDXHVERkM2ICR7dCgnbGVhZGVyYm9hcmQnKX08L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiBkYXRhLW1vZGFsPVwic2V0dGluZ3NcIiBjbGFzcz1cImJ0bi1lbWVyYWxkIGludGVyYWN0aXZlXCI+XHUyNjk5XHVGRTBGICR7dCgnc2V0dGluZ3MnKX08L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiBkYXRhLW1vZGFsPVwiaG93dG9cIiBjbGFzcz1cImJ0bi1lbWVyYWxkIGludGVyYWN0aXZlXCI+XHUyNzUzICR7dCgnaG93dG8nKX08L2J1dHRvbj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICB0aGlzLm1lbnVFbC5xdWVyeVNlbGVjdG9yKCcjYnRuLXBsYXknKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuY2xvc2VNb2RhbCgpO1xuICAgICAgdGhpcy5lbmdpbmUuc3RhcnRSdW4oZmFsc2UpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5tZW51RWwucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLW1vZGFsXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICBjb25zdCBtb2RhbCA9IGJ0bi5kYXRhc2V0Lm1vZGFsIGFzIE1vZGFsSWQ7XG4gICAgICAgIHRoaXMub3Blbk1vZGFsKG1vZGFsKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgLy8gS2VlcCBza2lwIGJ1dHRvbiBhbmQgZ3VhcmRpYW4gd2FybmluZyB0ZXh0IHVwZGF0ZWQgd2l0aCBsYW5ndWFnZVxuICAgIGNvbnN0IHNraXBCdG4gPSB0aGlzLmNpbmVtYXRpY0VsLnF1ZXJ5U2VsZWN0b3IoJyNidG4tc2tpcC1jaW4nKTtcbiAgICBpZiAoc2tpcEJ0bikgc2tpcEJ0bi50ZXh0Q29udGVudCA9IGAke3QoJ3NraXAnKX0gXHUyM0VEYDtcbiAgICBpZiAodGhpcy5ndWFyZGlhbldhcm5pbmdFbCkgdGhpcy5ndWFyZGlhbldhcm5pbmdFbC50ZXh0Q29udGVudCA9IGBcdTI2QTBcdUZFMEYgJHt0KCdzdHVtYmxlX3dhcm4nKX1gO1xuICB9XG5cbiAgcHVibGljIG9uU2NyZWVuQ2hhbmdlKHNjcmVlbjogU2NyZWVuU3RhdGUpOiB2b2lkIHtcbiAgICB0aGlzLm1lbnVFbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzY3JlZW4gIT09ICd0aXRsZScpO1xuICAgIHRoaXMuY2luZW1hdGljRWwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc2NyZWVuICE9PSAnY2luZW1hdGljJyk7XG4gICAgdGhpcy5odWRFbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzY3JlZW4gIT09ICdwbGF5aW5nJyAmJiBzY3JlZW4gIT09ICdwYXVzZWQnKTtcblxuICAgIGlmIChzY3JlZW4gIT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5ndWFyZGlhbldhcm5pbmdFbC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgfVxuXG4gICAgaWYgKHNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgdGhpcy50dXRCYW5uZXJFbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMucmVuZGVyTWVudSgpO1xuICAgICAgaWYgKHRoaXMuYWN0aXZlTW9kYWwgPT09ICdwYXVzZScgfHwgdGhpcy5hY3RpdmVNb2RhbCA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgICB0aGlzLmNsb3NlTW9kYWwoKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICB0aGlzLmNsb3NlTW9kYWwoKTtcbiAgICAgIHRoaXMudXBkYXRlSHVkKCk7XG4gICAgfSBlbHNlIGlmIChzY3JlZW4gPT09ICdwYXVzZWQnKSB7XG4gICAgICB0aGlzLm9wZW5Nb2RhbCgncGF1c2UnKTtcbiAgICB9IGVsc2UgaWYgKHNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgdGhpcy50dXRCYW5uZXJFbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMub3Blbk1vZGFsKCdnYW1lb3ZlcicpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBvbkNpbmVtYXRpY0NhcHRpb24oa2V5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmNpbmVtYXRpY0NhcHRpb25FbC50ZXh0Q29udGVudCA9IHQoa2V5KTtcbiAgfVxuXG4gIHB1YmxpYyBvblR1dG9yaWFsU3RlcChzdGVwOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoc3RlcCA8IDApIHtcbiAgICAgIHRoaXMudHV0QmFubmVyRWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHN0ZXBzID0gW1xuICAgICAgeyBpY29uOiAnXHUyQjA1XHVGRTBGJywga2V5OiAndHV0X2xlZnQnIH0sXG4gICAgICB7IGljb246ICdcdTI3QTFcdUZFMEYnLCBrZXk6ICd0dXRfcmlnaHQnIH0sXG4gICAgICB7IGljb246ICdcdTJCMDZcdUZFMEYnLCBrZXk6ICd0dXRfanVtcCcgfSxcbiAgICAgIHsgaWNvbjogJ1x1MkIwN1x1RkUwRicsIGtleTogJ3R1dF9zbGlkZScgfSxcbiAgICAgIHsgaWNvbjogJ1x1RDgzRVx1REU5OScsIGtleTogJ3R1dF9kb25lJyB9LFxuICAgIF07XG4gICAgY29uc3QgaW5mbyA9IHN0ZXBzW01hdGgubWluKHN0ZXAsIHN0ZXBzLmxlbmd0aCAtIDEpXTtcbiAgICB0aGlzLnR1dEJhbm5lckVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMudHV0QmFubmVyRWwuaW5uZXJIVE1MID0gYFxuICAgICAgPHNwYW4gY2xhc3M9XCJ0dXQtYXJyb3dcIj4ke2luZm8uaWNvbn08L3NwYW4+XG4gICAgICA8c3BhbiBzdHlsZT1cImZsZXg6MTtmb250LXNpemU6MTRweDtsaW5lLWhlaWdodDoxLjNcIj4ke3QoaW5mby5rZXkpfTwvc3Bhbj5cbiAgICAgIDxidXR0b24gaWQ9XCJidG4tc2tpcC10dXRcIiBjbGFzcz1cImJ0bi1lbWVyYWxkXCIgc3R5bGU9XCJwYWRkaW5nOjZweCAxMnB4O2ZvbnQtc2l6ZToxMnB4XCI+JHt0KCdza2lwX3R1dG9yaWFsJyl9PC9idXR0b24+XG4gICAgYDtcbiAgICB0aGlzLnR1dEJhbm5lckVsLnF1ZXJ5U2VsZWN0b3IoJyNidG4tc2tpcC10dXQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5lbmdpbmUuc2tpcFR1dG9yaWFsKCk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc2hvd1RvYXN0KG1zZzogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy50b2FzdEVsLnRleHRDb250ZW50ID0gbXNnO1xuICAgIHRoaXMudG9hc3RFbC5jbGFzc0xpc3QuYWRkKCd2aXNpYmxlJyk7XG4gICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnRvYXN0VGltZXIpO1xuICAgIHRoaXMudG9hc3RUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIHRoaXMudG9hc3RFbC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgfSwgMTgwMCk7XG4gIH1cblxuICBwdWJsaWMgb25HYW1lT3ZlcihzdGF0czogUnVuU3RhdHMpOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RHYW1lT3ZlclN0YXRzID0gc3RhdHM7XG4gICAgdGhpcy5vcGVuTW9kYWwoJ2dhbWVvdmVyJyk7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlSHVkKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5lbmdpbmUpIHJldHVybjtcbiAgICBjb25zdCBzID0gdGhpcy5lbmdpbmUuc3RhdHM7XG4gICAgY29uc3QgYmVzdCA9IE1hdGgubWF4KHRoaXMuc3RvcmFnZS5kYXRhLmhpZ2hTY29yZSwgTWF0aC5mbG9vcihzLnNjb3JlKSk7XG4gICAgY29uc3QgbXVsdCA9ICh0aGlzLmVuZ2luZS5hY3RpdmVQb3dlclVwcy5oYXMoJ211bHRpcGxpZXInKSA/IDIgOiAxKSAqIE1hdGgubWluKDUsIHMuY29tYm8pO1xuXG4gICAgdGhpcy5odWRTY29yZUVsLnRleHRDb250ZW50ID0gTWF0aC5mbG9vcihzLnNjb3JlKS50b0xvY2FsZVN0cmluZygpO1xuICAgIHRoaXMuaHVkQmVzdEVsLnRleHRDb250ZW50ID0gYCR7dCgnYmVzdCcpfTogJHtiZXN0LnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgICB0aGlzLmh1ZERpc3RFbC50ZXh0Q29udGVudCA9IGAke01hdGguZmxvb3Iocy5kaXN0YW5jZSl9IG1gO1xuICAgIHRoaXMuaHVkTXVsdEVsLnRleHRDb250ZW50ID0gYCR7bXVsdH14YDtcbiAgICB0aGlzLmh1ZENvaW5zRWwudGV4dENvbnRlbnQgPSBzLmNvaW5zLnRvTG9jYWxlU3RyaW5nKCk7XG4gICAgdGhpcy5odWREaWFtb25kc0VsLnRleHRDb250ZW50ID0gcy5kaWFtb25kcy50b0xvY2FsZVN0cmluZygpO1xuICAgIHRoaXMuaHVkQmlvbWVFbC50ZXh0Q29udGVudCA9IHQoJ2Jpb21lXycgKyB0aGlzLmVuZ2luZS53b3JsZC5jdXJyZW50QmlvbWUpO1xuXG4gICAgLy8gU3luY2hyb25pemUgXCJHVUFSRElBTiBDTE9TSU5HIElOIVwiIHdhcm5pbmcgd2l0aCBhY3R1YWwgZ3VhcmRpYW4gY2hhc2UgZGlzdGFuY2VcbiAgICB0aGlzLmd1YXJkaWFuV2FybmluZ0VsLmNsYXNzTGlzdC50b2dnbGUoJ3Zpc2libGUnLCB0aGlzLmVuZ2luZS5pc0d1YXJkaWFuQ2xvc2luZ0luKTtcblxuICAgIC8vIEFjdGl2ZSBQb3dlci11cHNcbiAgICBsZXQgcHVIdG1sID0gJyc7XG4gICAgZm9yIChjb25zdCBwdSBvZiB0aGlzLmVuZ2luZS5hY3RpdmVQb3dlclVwcy52YWx1ZXMoKSkge1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCAocHUucmVtYWluaW5nIC8gcHUuZHVyYXRpb24pICogMTAwKSk7XG4gICAgICBwdUh0bWwgKz0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwicGxhdGUgcG93ZXJ1cC1waWxsXCI+XG4gICAgICAgICAgPHNwYW4+JHtQT1dFUlVQX0lDT05TW3B1LnR5cGVdfTwvc3Bhbj5cbiAgICAgICAgICA8ZGl2IHN0eWxlPVwiZmxleDoxXCI+XG4gICAgICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjExcHg7ZGlzcGxheTpmbGV4O2p1c3RpZnktY29udGVudDpzcGFjZS1iZXR3ZWVuXCI+XG4gICAgICAgICAgICAgIDxzcGFuPiR7dCgncHVfJyArIHB1LnR5cGUpfTwvc3Bhbj5cbiAgICAgICAgICAgICAgPHNwYW4+JHtNYXRoLmNlaWwocHUucmVtYWluaW5nKX1zPC9zcGFuPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwicG93ZXJ1cC1iYXItd3JhcFwiPjxkaXYgY2xhc3M9XCJwb3dlcnVwLWJhci1maWxsXCIgc3R5bGU9XCJ3aWR0aDoke3BjdH0lXCI+PC9kaXY+PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgYDtcbiAgICB9XG4gICAgdGhpcy5odWRQb3dlcnVwc0VsLmlubmVySFRNTCA9IHB1SHRtbDtcblxuICAgIC8vIE5leHQgaW5jb21wbGV0ZSBtaXNzaW9uXG4gICAgY29uc3QgbmV4dE1pc3Npb24gPSBPYmplY3QudmFsdWVzKHRoaXMuc3RvcmFnZS5kYXRhLm1pc3Npb25zKS5maW5kKChtKSA9PiAhbS5jb21wbGV0ZWQpO1xuICAgIGlmIChuZXh0TWlzc2lvbikge1xuICAgICAgdGhpcy5odWRNaXNzaW9uRWwuc3R5bGUuZGlzcGxheSA9ICdibG9jayc7XG4gICAgICB0aGlzLmh1ZE1pc3Npb25FbC50ZXh0Q29udGVudCA9IGBcdUQ4M0RcdURDREMgJHt0KG5leHRNaXNzaW9uLmlkKX0gKCR7TWF0aC5mbG9vcihuZXh0TWlzc2lvbi5jdXJyZW50KX0vJHtuZXh0TWlzc2lvbi50YXJnZXR9KWA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuaHVkTWlzc2lvbkVsLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIG9wZW5Nb2RhbChpZDogTW9kYWxJZCk6IHZvaWQge1xuICAgIHRoaXMuYWN0aXZlTW9kYWwgPSBpZDtcbiAgICB0aGlzLnJlc2V0QXJtZWQgPSBmYWxzZTtcbiAgICBpZiAoIWlkKSB7XG4gICAgICB0aGlzLmNsb3NlTW9kYWwoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5yZW5kZXJBY3RpdmVNb2RhbCgpO1xuICB9XG5cbiAgcHVibGljIGNsb3NlTW9kYWwoKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmVNb2RhbCA9IG51bGw7XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwuaW5uZXJIVE1MID0gJyc7XG4gICAgaWYgKHRoaXMuZW5naW5lPy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMucmVuZGVyTWVudSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyQWN0aXZlTW9kYWwoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmFjdGl2ZU1vZGFsKSByZXR1cm47XG5cbiAgICBpZiAodGhpcy5hY3RpdmVNb2RhbCA9PT0gJ3Nob3AnKSB0aGlzLnJlbmRlclNob3BNb2RhbCgpO1xuICAgIGVsc2UgaWYgKHRoaXMuYWN0aXZlTW9kYWwgPT09ICdkYWlseScpIHRoaXMucmVuZGVyRGFpbHlNb2RhbCgpO1xuICAgIGVsc2UgaWYgKHRoaXMuYWN0aXZlTW9kYWwgPT09ICdtaXNzaW9ucycpIHRoaXMucmVuZGVyTWlzc2lvbnNNb2RhbCgpO1xuICAgIGVsc2UgaWYgKHRoaXMuYWN0aXZlTW9kYWwgPT09ICdsZWFkZXJib2FyZCcpIHRoaXMucmVuZGVyTGVhZGVyYm9hcmRNb2RhbCgpO1xuICAgIGVsc2UgaWYgKHRoaXMuYWN0aXZlTW9kYWwgPT09ICdzZXR0aW5ncycpIHRoaXMucmVuZGVyU2V0dGluZ3NNb2RhbCgpO1xuICAgIGVsc2UgaWYgKHRoaXMuYWN0aXZlTW9kYWwgPT09ICdob3d0bycpIHRoaXMucmVuZGVySG93VG9Nb2RhbCgpO1xuICAgIGVsc2UgaWYgKHRoaXMuYWN0aXZlTW9kYWwgPT09ICdwYXVzZScpIHRoaXMucmVuZGVyUGF1c2VNb2RhbCgpO1xuICAgIGVsc2UgaWYgKHRoaXMuYWN0aXZlTW9kYWwgPT09ICdnYW1lb3ZlcicpIHRoaXMucmVuZGVyR2FtZU92ZXJNb2RhbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJTaG9wTW9kYWwoKTogdm9pZCB7XG4gICAgY29uc3QgZCA9IHRoaXMuc3RvcmFnZS5kYXRhO1xuICAgIGNvbnN0IGNoYXJzSHRtbCA9IENIQVJBQ1RFUlMubWFwKChjKSA9PiB7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9IGQudW5sb2NrZWRDaGFyYWN0ZXJzLmluY2x1ZGVzKGMuaWQpO1xuICAgICAgY29uc3QgZXF1aXBwZWQgPSBkLmVxdWlwcGVkQ2hhcmFjdGVyID09PSBjLmlkO1xuICAgICAgY29uc3QgY29zdFBhcnRzOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgaWYgKGMuY29zdENvaW5zID4gMCkgY29zdFBhcnRzLnB1c2goYCR7Yy5jb3N0Q29pbnN9IFx1RDgzRVx1REU5OWApO1xuICAgICAgaWYgKGMuY29zdERpYW1vbmRzID4gMCkgY29zdFBhcnRzLnB1c2goYCR7Yy5jb3N0RGlhbW9uZHN9IFx1RDgzRFx1REM4RWApO1xuICAgICAgY29uc3QgYnRuTGFiZWwgPSBlcXVpcHBlZCA/IHQoJ2VxdWlwcGVkJykgOiB1bmxvY2tlZCA/IHQoJ2VxdWlwJykgOiBgJHt0KCdidXknKX0gKCR7Y29zdFBhcnRzLmpvaW4oJyArICcpfSlgO1xuICAgICAgY29uc3QgYnRuQ2xhc3MgPSBlcXVpcHBlZCA/ICdidG4tZW1lcmFsZCcgOiB1bmxvY2tlZCA/ICdidG4tZ29sZCcgOiAnYnRuLWVtZXJhbGQnO1xuICAgICAgcmV0dXJuIGBcbiAgICAgICAgPGRpdiBjbGFzcz1cIml0ZW0tY2FyZCAke2VxdWlwcGVkID8gJ2VxdWlwcGVkJyA6ICcnfVwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJjaGFyLXN3YXRjaFwiIHN0eWxlPVwiYmFja2dyb3VuZDoke2Muc3dhdGNoR3JhZGllbnR9XCI+JHtjLmljb259PC9kaXY+XG4gICAgICAgICAgPGRpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJkaXNwbGF5LWZvbnRcIiBzdHlsZT1cImZvbnQtc2l6ZToxN3B4O2NvbG9yOnZhcigtLWdvbGQtYnJpZ2h0KVwiPiR7dCgnY2hhcl8nICsgYy5pZCl9PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjEycHg7Y29sb3I6dmFyKC0tdGV4dC1tdXRlZClcIj4ke3QoJ2NoYXJfJyArIGMuaWQgKyAnX2Rlc2MnKX08L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8YnV0dG9uIGRhdGEtY2hhcj1cIiR7Yy5pZH1cIiBjbGFzcz1cIiR7YnRuQ2xhc3N9XCIgc3R5bGU9XCJ3aWR0aDoxMDAlO2ZvbnQtc2l6ZToxM3B4O3BhZGRpbmc6N3B4IDEwcHhcIiAke2VxdWlwcGVkID8gJ2Rpc2FibGVkJyA6ICcnfT4ke2J0bkxhYmVsfTwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIGA7XG4gICAgfSkuam9pbignJyk7XG5cbiAgICBjb25zdCB1cGdIdG1sID0gVVBHUkFERVMubWFwKCh1KSA9PiB7XG4gICAgICBjb25zdCBsdmwgPSBkLnVwZ3JhZGVzW3UuaWRdID8/IDA7XG4gICAgICBjb25zdCBtYXhlZCA9IGx2bCA+PSB1Lm1heExldmVsO1xuICAgICAgY29uc3QgY29zdCA9IHRoaXMuc3RvcmFnZS5nZXRVcGdyYWRlQ29zdCh1LmlkKTtcbiAgICAgIGNvbnN0IHBjdCA9IChsdmwgLyB1Lm1heExldmVsKSAqIDEwMDtcbiAgICAgIHJldHVybiBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJsaXN0LXJvd1wiPlxuICAgICAgICAgIDxkaXYgc3R5bGU9XCJmbGV4OjE7bWluLXdpZHRoOjE5MHB4XCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZGlzcGxheS1mb250XCIgc3R5bGU9XCJmb250LXNpemU6MTZweFwiPiR7dS5pY29ufSAke3QoJ3VwZ18nICsgdS5pZCl9IDxzcGFuIHN0eWxlPVwiY29sb3I6dmFyKC0tZ29sZC1icmlnaHQpXCI+JHt0KCdsZXZlbCcpfSAke2x2bH0vJHt1Lm1heExldmVsfTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJwcm9ncmVzcy10cmFja1wiPjxkaXYgY2xhc3M9XCJwcm9ncmVzcy1maWxsXCIgc3R5bGU9XCJ3aWR0aDoke3BjdH0lXCI+PC9kaXY+PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiBkYXRhLXVwZz1cIiR7dS5pZH1cIiBjbGFzcz1cIiR7bWF4ZWQgPyAnYnRuLWVtZXJhbGQnIDogJ2J0bi1nb2xkJ31cIiBzdHlsZT1cImZvbnQtc2l6ZToxNHB4O3BhZGRpbmc6N3B4IDE0cHhcIiAke21heGVkID8gJ2Rpc2FibGVkJyA6ICcnfT5cbiAgICAgICAgICAgICR7bWF4ZWQgPyB0KCdtYXhlZCcpIDogYCR7Y29zdH0gXHVEODNFXHVERTk5YH1cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgIH0pLmpvaW4oJycpO1xuXG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLXBhbmVsXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1oZWFkZXJcIj5cbiAgICAgICAgICA8aDIgY2xhc3M9XCJtb2RhbC10aXRsZVwiPlx1RDgzRVx1RERFRCAke3QoJ3Nob3AnKX08L2gyPlxuICAgICAgICAgIDxkaXYgc3R5bGU9XCJkaXNwbGF5OmZsZXg7Z2FwOjEwcHg7YWxpZ24taXRlbXM6Y2VudGVyXCI+XG4gICAgICAgICAgICA8c3BhbiBzdHlsZT1cImZvbnQtc2l6ZToxNHB4XCI+XHVEODNFXHVERTk5ICR7ZC5jb2luc30gJm5ic3A7IFx1RDgzRFx1REM4RSAke2QuZGlhbW9uZHN9PC9zcGFuPlxuICAgICAgICAgICAgPGJ1dHRvbiBpZD1cIm1vZGFsLWNsb3NlXCIgY2xhc3M9XCJidG4tZW1lcmFsZFwiIHN0eWxlPVwicGFkZGluZzo2cHggMTJweFwiPlx1MjcxNTwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLWJvZHlcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidGFiLXJvd1wiPlxuICAgICAgICAgICAgPGJ1dHRvbiBpZD1cInRhYi1jaGFyc1wiIGNsYXNzPVwidGFiLWJ0biAke3RoaXMuc2hvcFRhYiA9PT0gJ2NoYXJhY3RlcnMnID8gJ2FjdGl2ZScgOiAnJ31cIj4ke3QoJ2NoYXJhY3RlcnMnKX08L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gaWQ9XCJ0YWItdXBnc1wiIGNsYXNzPVwidGFiLWJ0biAke3RoaXMuc2hvcFRhYiA9PT0gJ3VwZ3JhZGVzJyA/ICdhY3RpdmUnIDogJyd9XCI+JHt0KCd1cGdyYWRlcycpfTwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICR7dGhpcy5zaG9wVGFiID09PSAnY2hhcmFjdGVycycgPyBgPGRpdiBjbGFzcz1cImNhcmQtZ3JpZFwiPiR7Y2hhcnNIdG1sfTwvZGl2PmAgOiB1cGdIdG1sfVxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yKCcjbW9kYWwtY2xvc2UnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5jbG9zZU1vZGFsKCk7XG4gICAgfSk7XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwucXVlcnlTZWxlY3RvcignI3RhYi1jaGFycycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnNob3BUYWIgPSAnY2hhcmFjdGVycyc7XG4gICAgICB0aGlzLnJlbmRlclNob3BNb2RhbCgpO1xuICAgIH0pO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyN0YWItdXBncycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnNob3BUYWIgPSAndXBncmFkZXMnO1xuICAgICAgdGhpcy5yZW5kZXJTaG9wTW9kYWwoKTtcbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtY2hhcl0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgaWQgPSBidG4uZGF0YXNldC5jaGFyIGFzIHR5cGVvZiBDSEFSQUNURVJTW251bWJlcl1bJ2lkJ107XG4gICAgICAgIGlmICh0aGlzLnN0b3JhZ2UuYnV5T3JFcXVpcENoYXJhY3RlcihpZCkpIHtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDaGVzdCgpO1xuICAgICAgICAgIHRoaXMuZW5naW5lLnN5bmNDaGFyYWN0ZXJNb2RlbCgpO1xuICAgICAgICAgIHRoaXMucmVuZGVyU2hvcE1vZGFsKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5U3R1bWJsZSgpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtdXBnXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBpZCA9IGJ0bi5kYXRhc2V0LnVwZyBhcyB0eXBlb2YgVVBHUkFERVNbbnVtYmVyXVsnaWQnXTtcbiAgICAgICAgaWYgKHRoaXMuc3RvcmFnZS5idXlVcGdyYWRlKGlkKSkge1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVBvd2VyVXAoKTtcbiAgICAgICAgICB0aGlzLnJlbmRlclNob3BNb2RhbCgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVN0dW1ibGUoKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckRhaWx5TW9kYWwoKTogdm9pZCB7XG4gICAgY29uc3QgY2xhaW1lZCA9IHRoaXMuc3RvcmFnZS5kYXRhLmRhaWx5UmV3YXJkcy5jbGFpbWVkRGF5cztcbiAgICBjb25zdCBjYW5DbGFpbSA9IHRoaXMuc3RvcmFnZS5jYW5DbGFpbURhaWx5VG9kYXkoKTtcbiAgICBjb25zdCBuZXh0RGF5ID0gdGhpcy5zdG9yYWdlLmdldE5leHREYWlseURheSgpO1xuXG4gICAgY29uc3QgY2FyZHMgPSBEQUlMWV9SRVdBUkRTX1RBQkxFLm1hcCgocm93KSA9PiB7XG4gICAgICBjb25zdCBpc0NsYWltZWQgPSBjbGFpbWVkLmluY2x1ZGVzKHJvdy5kYXkpO1xuICAgICAgY29uc3QgaXNUb2RheSA9IGNhbkNsYWltICYmIHJvdy5kYXkgPT09IG5leHREYXk7XG4gICAgICByZXR1cm4gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwiaXRlbS1jYXJkICR7aXNUb2RheSA/ICdlcXVpcHBlZCcgOiAnJ31cIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiZGlzcGxheS1mb250XCIgc3R5bGU9XCJjb2xvcjp2YXIoLS1nb2xkLWJyaWdodCk7Zm9udC1zaXplOjE1cHhcIj4ke3QoJ2RheScpfSAke3Jvdy5kYXl9PC9kaXY+XG4gICAgICAgICAgPGRpdiBzdHlsZT1cImZvbnQtc2l6ZToxNHB4O2ZvbnQtd2VpZ2h0OjcwMFwiPiR7dChyb3cubGFiZWxLZXkpfTwvZGl2PlxuICAgICAgICAgIDxkaXYgc3R5bGU9XCJmb250LXNpemU6MTJweDtjb2xvcjp2YXIoLS10ZXh0LW11dGVkKVwiPlxuICAgICAgICAgICAgJHtyb3cuY29pbnMgPiAwID8gYCske3Jvdy5jb2luc30gXHVEODNFXHVERTk5YCA6ICcnfSAke3Jvdy5kaWFtb25kcyA+IDAgPyBgKyR7cm93LmRpYW1vbmRzfSBcdUQ4M0RcdURDOEVgIDogJyd9XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgJHtcbiAgICAgICAgICAgIGlzQ2xhaW1lZFxuICAgICAgICAgICAgICA/IGA8YnV0dG9uIGNsYXNzPVwiYnRuLWVtZXJhbGRcIiBkaXNhYmxlZCBzdHlsZT1cImZvbnQtc2l6ZToxMnB4O3BhZGRpbmc6NnB4XCI+XHUyNzEzICR7dCgnY2xhaW1lZCcpfTwvYnV0dG9uPmBcbiAgICAgICAgICAgICAgOiBpc1RvZGF5XG4gICAgICAgICAgICAgICAgPyBgPGJ1dHRvbiBpZD1cImJ0bi1jbGFpbS1kYWlseVwiIGNsYXNzPVwiYnRuLWdvbGRcIiBzdHlsZT1cImZvbnQtc2l6ZToxM3B4O3BhZGRpbmc6N3B4XCI+JHt0KCdjbGFpbScpfTwvYnV0dG9uPmBcbiAgICAgICAgICAgICAgICA6IGA8YnV0dG9uIGNsYXNzPVwiYnRuLWVtZXJhbGRcIiBkaXNhYmxlZCBzdHlsZT1cImZvbnQtc2l6ZToxMnB4O3BhZGRpbmc6NnB4O29wYWNpdHk6MC41NVwiPlx1RDgzRFx1REQxMjwvYnV0dG9uPmBcbiAgICAgICAgICB9XG4gICAgICAgIDwvZGl2PlxuICAgICAgYDtcbiAgICB9KS5qb2luKCcnKTtcblxuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1wYW5lbFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtaGVhZGVyXCI+XG4gICAgICAgICAgPGgyIGNsYXNzPVwibW9kYWwtdGl0bGVcIj5cdUQ4M0NcdURGODEgJHt0KCdkYWlseScpfTwvaDI+XG4gICAgICAgICAgPGJ1dHRvbiBpZD1cIm1vZGFsLWNsb3NlXCIgY2xhc3M9XCJidG4tZW1lcmFsZFwiIHN0eWxlPVwicGFkZGluZzo2cHggMTJweFwiPlx1MjcxNTwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLWJvZHlcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiY2FyZC1ncmlkXCI+JHtjYXJkc308L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyNtb2RhbC1jbG9zZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmNsb3NlTW9kYWwoKTtcbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yKCcjYnRuLWNsYWltLWRhaWx5Jyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgcmVzID0gdGhpcy5zdG9yYWdlLmNsYWltRGFpbHlSZXdhcmQoKTtcbiAgICAgIGlmIChyZXMpIHtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5Q2hlc3QoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJEYWlseU1vZGFsKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlck1pc3Npb25zTW9kYWwoKTogdm9pZCB7XG4gICAgY29uc3Qgcm93cyA9IE9iamVjdC52YWx1ZXModGhpcy5zdG9yYWdlLmRhdGEubWlzc2lvbnMpXG4gICAgICAubWFwKChtKSA9PiB7XG4gICAgICAgIGNvbnN0IHBjdCA9IE1hdGgubWluKDEwMCwgKG0uY3VycmVudCAvIG0udGFyZ2V0KSAqIDEwMCk7XG4gICAgICAgIGNvbnN0IGJ0biA9IG0uY2xhaW1lZFxuICAgICAgICAgID8gYDxidXR0b24gY2xhc3M9XCJidG4tZW1lcmFsZFwiIGRpc2FibGVkIHN0eWxlPVwiZm9udC1zaXplOjEycHg7cGFkZGluZzo2cHggMTJweFwiPlx1MjcxMyAke3QoJ2NsYWltZWQnKX08L2J1dHRvbj5gXG4gICAgICAgICAgOiBtLmNvbXBsZXRlZFxuICAgICAgICAgICAgPyBgPGJ1dHRvbiBkYXRhLWNsYWltLW1pc3Npb249XCIke20uaWR9XCIgY2xhc3M9XCJidG4tZ29sZFwiIHN0eWxlPVwiZm9udC1zaXplOjEzcHg7cGFkZGluZzo3cHggMTRweFwiPiR7dCgnY2xhaW0nKX08L2J1dHRvbj5gXG4gICAgICAgICAgICA6IGA8c3BhbiBzdHlsZT1cImZvbnQtc2l6ZToxMnB4O2NvbG9yOnZhcigtLWdvbGQtYnJpZ2h0KVwiPiske20ucmV3YXJkQ29pbnN9XHVEODNFXHVERTk5ICske20ucmV3YXJkRGlhbW9uZHN9XHVEODNEXHVEQzhFPC9zcGFuPmA7XG4gICAgICAgIHJldHVybiBgXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxpc3Qtcm93XCI+XG4gICAgICAgICAgICA8ZGl2IHN0eWxlPVwiZmxleDoxO21pbi13aWR0aDoyMDBweFwiPlxuICAgICAgICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjE0cHg7Zm9udC13ZWlnaHQ6NzAwXCI+JHt0KG0uaWQpfSA8c3BhbiBzdHlsZT1cImNvbG9yOnZhcigtLXRleHQtbXV0ZWQpXCI+KCR7TWF0aC5mbG9vcihtLmN1cnJlbnQpfS8ke20udGFyZ2V0fSk8L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJwcm9ncmVzcy10cmFja1wiPjxkaXYgY2xhc3M9XCJwcm9ncmVzcy1maWxsXCIgc3R5bGU9XCJ3aWR0aDoke3BjdH0lXCI+PC9kaXY+PC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICR7YnRufVxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICBgO1xuICAgICAgfSlcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1wYW5lbFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtaGVhZGVyXCI+XG4gICAgICAgICAgPGgyIGNsYXNzPVwibW9kYWwtdGl0bGVcIj5cdUQ4M0RcdURDREMgJHt0KCdtaXNzaW9ucycpfTwvaDI+XG4gICAgICAgICAgPGJ1dHRvbiBpZD1cIm1vZGFsLWNsb3NlXCIgY2xhc3M9XCJidG4tZW1lcmFsZFwiIHN0eWxlPVwicGFkZGluZzo2cHggMTJweFwiPlx1MjcxNTwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLWJvZHlcIj4ke3Jvd3N9PC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyNtb2RhbC1jbG9zZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmNsb3NlTW9kYWwoKTtcbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtY2xhaW0tbWlzc2lvbl0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMuc3RvcmFnZS5jbGFpbU1pc3Npb24oYnRuLmRhdGFzZXQuY2xhaW1NaXNzaW9uISkpIHtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDaGVzdCgpO1xuICAgICAgICAgIHRoaXMucmVuZGVyTWlzc2lvbnNNb2RhbCgpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyTGVhZGVyYm9hcmRNb2RhbCgpOiB2b2lkIHtcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5zdG9yYWdlLmRhdGEubGVhZGVyYm9hcmQ7XG4gICAgY29uc3QgYm9keUh0bWwgPVxuICAgICAgbGlzdC5sZW5ndGggPT09IDBcbiAgICAgICAgPyBgPGRpdiBzdHlsZT1cInRleHQtYWxpZ246Y2VudGVyO3BhZGRpbmc6MjRweDtjb2xvcjp2YXIoLS10ZXh0LW11dGVkKVwiPiR7dCgnbm9fcnVucycpfTwvZGl2PmBcbiAgICAgICAgOiBsaXN0XG4gICAgICAgICAgICAubWFwKFxuICAgICAgICAgICAgICAoZW50cnksIGlkeCkgPT4gYFxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJsaXN0LXJvd1wiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImRpc3BsYXktZm9udFwiIHN0eWxlPVwiZm9udC1zaXplOjE4cHg7Y29sb3I6dmFyKC0tZ29sZC1icmlnaHQpO21pbi13aWR0aDozNHB4XCI+IyR7aWR4ICsgMX08L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgc3R5bGU9XCJmbGV4OjFcIj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImRpc3BsYXktZm9udFwiIHN0eWxlPVwiZm9udC1zaXplOjE3cHhcIj4ke2VudHJ5LnNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9IHB0czwvZGl2PlxuICAgICAgICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjEycHg7Y29sb3I6dmFyKC0tdGV4dC1tdXRlZClcIj4ke3QoJ2NoYXJfJyArIGVudHJ5LmNoYXJhY3Rlcil9IFx1MjAyMiAke2VudHJ5LmRpc3RhbmNlfW0gXHUyMDIyICR7ZW50cnkuY29pbnN9IFx1RDgzRVx1REU5OTwvZGl2PlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjEycHg7Y29sb3I6dmFyKC0tdGV4dC1tdXRlZClcIj4ke2VudHJ5LmRhdGV9PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIGBcbiAgICAgICAgICAgIClcbiAgICAgICAgICAgIC5qb2luKCcnKTtcblxuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1wYW5lbFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtaGVhZGVyXCI+XG4gICAgICAgICAgPGgyIGNsYXNzPVwibW9kYWwtdGl0bGVcIj5cdUQ4M0NcdURGQzYgJHt0KCdsb2NhbF90b3BfMTAnKX08L2gyPlxuICAgICAgICAgIDxidXR0b24gaWQ9XCJtb2RhbC1jbG9zZVwiIGNsYXNzPVwiYnRuLWVtZXJhbGRcIiBzdHlsZT1cInBhZGRpbmc6NnB4IDEycHhcIj5cdTI3MTU8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1ib2R5XCI+JHtib2R5SHRtbH08L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwucXVlcnlTZWxlY3RvcignI21vZGFsLWNsb3NlJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuY2xvc2VNb2RhbCgpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJTZXR0aW5nc01vZGFsKCk6IHZvaWQge1xuICAgIGNvbnN0IHMgPSB0aGlzLnN0b3JhZ2UuZGF0YS5zZXR0aW5ncztcbiAgICBjb25zdCBxdWFsaXRpZXM6IEdyYXBoaWNzUXVhbGl0eVtdID0gWydsb3cnLCAnbWVkaXVtJywgJ2hpZ2gnXTtcblxuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1wYW5lbFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtaGVhZGVyXCI+XG4gICAgICAgICAgPGgyIGNsYXNzPVwibW9kYWwtdGl0bGVcIj5cdTI2OTlcdUZFMEYgJHt0KCdzZXR0aW5ncycpfTwvaDI+XG4gICAgICAgICAgPGJ1dHRvbiBpZD1cIm1vZGFsLWNsb3NlXCIgY2xhc3M9XCJidG4tZW1lcmFsZFwiIHN0eWxlPVwicGFkZGluZzo2cHggMTJweFwiPlx1MjcxNTwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLWJvZHlcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICAgIDxzcGFuPiR7dCgnbXVzaWNfdm9sJyl9PC9zcGFuPlxuICAgICAgICAgICAgPGlucHV0IGlkPVwic2V0LW11c2ljXCIgdHlwZT1cInJhbmdlXCIgbWluPVwiMFwiIG1heD1cIjFcIiBzdGVwPVwiMC4wNVwiIHZhbHVlPVwiJHtzLm11c2ljVm9sdW1lfVwiIC8+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInNldHRpbmctcm93XCI+XG4gICAgICAgICAgICA8c3Bhbj4ke3QoJ3NmeF92b2wnKX08L3NwYW4+XG4gICAgICAgICAgICA8aW5wdXQgaWQ9XCJzZXQtc2Z4XCIgdHlwZT1cInJhbmdlXCIgbWluPVwiMFwiIG1heD1cIjFcIiBzdGVwPVwiMC4wNVwiIHZhbHVlPVwiJHtzLnNmeFZvbHVtZX1cIiAvPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzZXR0aW5nLXJvd1wiPlxuICAgICAgICAgICAgPHNwYW4+JHt0KCdtdXRlX2FsbCcpfTwvc3Bhbj5cbiAgICAgICAgICAgIDxidXR0b24gaWQ9XCJzZXQtbXV0ZVwiIGNsYXNzPVwic2VnLWJ0biAke3MubXV0ZWQgPyAnYWN0aXZlJyA6ICcnfVwiPiR7cy5tdXRlZCA/IHQoJ29uJykgOiB0KCdvZmYnKX08L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICAgIDxzcGFuPiR7dCgnZ3JhcGhpY3MnKX08L3NwYW4+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwic2VnLWdyb3VwXCI+XG4gICAgICAgICAgICAgICR7cXVhbGl0aWVzLm1hcCgocSkgPT4gYDxidXR0b24gZGF0YS1xdWFsPVwiJHtxfVwiIGNsYXNzPVwic2VnLWJ0biAke3MuZ3JhcGhpY3NRdWFsaXR5ID09PSBxID8gJ2FjdGl2ZScgOiAnJ31cIj4ke3QocSl9PC9idXR0b24+YCkuam9pbignJyl9XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICAgIDxzcGFuPiR7dCgnY2FtZXJhX3NoYWtlJyl9PC9zcGFuPlxuICAgICAgICAgICAgPGJ1dHRvbiBpZD1cInNldC1zaGFrZVwiIGNsYXNzPVwic2VnLWJ0biAke3MuY2FtZXJhU2hha2UgPyAnYWN0aXZlJyA6ICcnfVwiPiR7cy5jYW1lcmFTaGFrZSA/IHQoJ29uJykgOiB0KCdvZmYnKX08L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICAgIDxzcGFuPiR7dCgnc2Vuc2l0aXZpdHknKX08L3NwYW4+XG4gICAgICAgICAgICA8aW5wdXQgaWQ9XCJzZXQtc2Vuc1wiIHR5cGU9XCJyYW5nZVwiIG1pbj1cIjAuNVwiIG1heD1cIjEuNVwiIHN0ZXA9XCIwLjFcIiB2YWx1ZT1cIiR7cy5jb250cm9sU2Vuc2l0aXZpdHl9XCIgLz5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICAgIDxzcGFuPiR7dCgnbGFuZ3VhZ2UnKX08L3NwYW4+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwic2VnLWdyb3VwXCI+XG4gICAgICAgICAgICAgIDxidXR0b24gZGF0YS1sYW5nPVwiZW5cIiBjbGFzcz1cInNlZy1idG4gJHtzLmxhbmd1YWdlID09PSAnZW4nID8gJ2FjdGl2ZScgOiAnJ31cIj5FbmdsaXNoPC9idXR0b24+XG4gICAgICAgICAgICAgIDxidXR0b24gZGF0YS1sYW5nPVwiaGlcIiBjbGFzcz1cInNlZy1idG4gJHtzLmxhbmd1YWdlID09PSAnaGknID8gJ2FjdGl2ZScgOiAnJ31cIj5cdTA5MzlcdTA5M0ZcdTA5MjhcdTA5NERcdTA5MjZcdTA5NDA8L2J1dHRvbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzZXR0aW5nLXJvd1wiPlxuICAgICAgICAgICAgPHNwYW4+JHt0KCdmdWxsc2NyZWVuJyl9PC9zcGFuPlxuICAgICAgICAgICAgPGJ1dHRvbiBpZD1cInNldC1mc1wiIGNsYXNzPVwiYnRuLWVtZXJhbGRcIiBzdHlsZT1cInBhZGRpbmc6NnB4IDEycHg7Zm9udC1zaXplOjEzcHhcIj5cdTI2RjYgJHt0KCdmdWxsc2NyZWVuJyl9PC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInNldHRpbmctcm93XCIgc3R5bGU9XCJib3JkZXI6bm9uZVwiPlxuICAgICAgICAgICAgPHNwYW4+JHt0KCdyZXNldF9wcm9ncmVzcycpfTwvc3Bhbj5cbiAgICAgICAgICAgIDxidXR0b24gaWQ9XCJzZXQtcmVzZXRcIiBjbGFzcz1cImJ0bi1kYW5nZXJcIiBzdHlsZT1cInBhZGRpbmc6NnB4IDEycHg7Zm9udC1zaXplOjEzcHhcIj4ke3RoaXMucmVzZXRBcm1lZCA/IHQoJ3Jlc2V0X2NvbmZpcm0nKSA6IHQoJ3Jlc2V0X3Byb2dyZXNzJyl9PC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgYDtcblxuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyNtb2RhbC1jbG9zZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICBpZiAodGhpcy5lbmdpbmUuc2NyZWVuID09PSAncGF1c2VkJykgdGhpcy5vcGVuTW9kYWwoJ3BhdXNlJyk7XG4gICAgICBlbHNlIHRoaXMuY2xvc2VNb2RhbCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignI3NldC1tdXNpYycpIS5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsIChlKSA9PiB7XG4gICAgICBzLm11c2ljVm9sdW1lID0gTnVtYmVyKChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS52YWx1ZSk7XG4gICAgICB0aGlzLmF1ZGlvLmFwcGx5U2V0dGluZ3Mocyk7XG4gICAgICB0aGlzLnN0b3JhZ2Uuc2F2ZSgpO1xuICAgIH0pO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3I8SFRNTElucHV0RWxlbWVudD4oJyNzZXQtc2Z4JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKGUpID0+IHtcbiAgICAgIHMuc2Z4Vm9sdW1lID0gTnVtYmVyKChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS52YWx1ZSk7XG4gICAgICB0aGlzLmF1ZGlvLmFwcGx5U2V0dGluZ3Mocyk7XG4gICAgICB0aGlzLnN0b3JhZ2Uuc2F2ZSgpO1xuICAgIH0pO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyNzZXQtbXV0ZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHMubXV0ZWQgPSAhcy5tdXRlZDtcbiAgICAgIHRoaXMuYXVkaW8uYXBwbHlTZXR0aW5ncyhzKTtcbiAgICAgIHRoaXMuc3RvcmFnZS5zYXZlKCk7XG4gICAgICB0aGlzLnJlbmRlclNldHRpbmdzTW9kYWwoKTtcbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtcXVhbF0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgcy5ncmFwaGljc1F1YWxpdHkgPSBidG4uZGF0YXNldC5xdWFsIGFzIEdyYXBoaWNzUXVhbGl0eTtcbiAgICAgICAgdGhpcy5lbmdpbmUuYXBwbHlHcmFwaGljc1F1YWxpdHkocy5ncmFwaGljc1F1YWxpdHkpO1xuICAgICAgICB0aGlzLnN0b3JhZ2Uuc2F2ZSgpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzTW9kYWwoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyNzZXQtc2hha2UnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBzLmNhbWVyYVNoYWtlID0gIXMuY2FtZXJhU2hha2U7XG4gICAgICB0aGlzLnN0b3JhZ2Uuc2F2ZSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMucmVuZGVyU2V0dGluZ3NNb2RhbCgpO1xuICAgIH0pO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3I8SFRNTElucHV0RWxlbWVudD4oJyNzZXQtc2VucycpIS5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsIChlKSA9PiB7XG4gICAgICBzLmNvbnRyb2xTZW5zaXRpdml0eSA9IE51bWJlcigoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkudmFsdWUpO1xuICAgICAgdGhpcy5zdG9yYWdlLnNhdmUoKTtcbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtbGFuZ10nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgcy5sYW5ndWFnZSA9IGJ0bi5kYXRhc2V0LmxhbmcgYXMgTGFuZ3VhZ2U7XG4gICAgICAgIHNldExhbmd1YWdlKHMubGFuZ3VhZ2UpO1xuICAgICAgICB0aGlzLnN0b3JhZ2Uuc2F2ZSgpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnJlbmRlck1lbnUoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJTZXR0aW5nc01vZGFsKCk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yKCcjc2V0LWZzJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIGlmICghZG9jdW1lbnQuZnVsbHNjcmVlbkVsZW1lbnQpIHtcbiAgICAgICAgdm9pZCBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQucmVxdWVzdEZ1bGxzY3JlZW4/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHZvaWQgZG9jdW1lbnQuZXhpdEZ1bGxzY3JlZW4/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yKCcjc2V0LXJlc2V0JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLnJlc2V0QXJtZWQpIHtcbiAgICAgICAgdGhpcy5yZXNldEFybWVkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5yZW5kZXJTZXR0aW5nc01vZGFsKCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnN0b3JhZ2UucmVzZXRBbGwoKTtcbiAgICAgICAgc2V0TGFuZ3VhZ2UodGhpcy5zdG9yYWdlLmRhdGEuc2V0dGluZ3MubGFuZ3VhZ2UpO1xuICAgICAgICB0aGlzLmF1ZGlvLmFwcGx5U2V0dGluZ3ModGhpcy5zdG9yYWdlLmRhdGEuc2V0dGluZ3MpO1xuICAgICAgICB0aGlzLmVuZ2luZS5zeW5jQ2hhcmFjdGVyTW9kZWwoKTtcbiAgICAgICAgdGhpcy5yZXNldEFybWVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMucmVuZGVyTWVudSgpO1xuICAgICAgICB0aGlzLnJlbmRlclNldHRpbmdzTW9kYWwoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVySG93VG9Nb2RhbCgpOiB2b2lkIHtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtcGFuZWxcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLWhlYWRlclwiPlxuICAgICAgICAgIDxoMiBjbGFzcz1cIm1vZGFsLXRpdGxlXCI+XHUyNzUzICR7dCgnaG93dG8nKX08L2gyPlxuICAgICAgICAgIDxidXR0b24gaWQ9XCJtb2RhbC1jbG9zZVwiIGNsYXNzPVwiYnRuLWVtZXJhbGRcIiBzdHlsZT1cInBhZGRpbmc6NnB4IDEycHhcIj5cdTI3MTU8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1ib2R5XCIgc3R5bGU9XCJsaW5lLWhlaWdodDoxLjU7Zm9udC1zaXplOjE0cHhcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwibGlzdC1yb3dcIj5cdTIzMjhcdUZFMEYgJHt0KCdob3d0b19kZXNrdG9wJyl9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxpc3Qtcm93XCI+XHVEODNEXHVEQ0YxICR7dCgnaG93dG9fbW9iaWxlJyl9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxpc3Qtcm93XCI+XHUyNzI4ICR7dCgnaG93dG9fdGlwcycpfTwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwucXVlcnlTZWxlY3RvcignI21vZGFsLWNsb3NlJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuY2xvc2VNb2RhbCgpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJQYXVzZU1vZGFsKCk6IHZvaWQge1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1wYW5lbFwiIHN0eWxlPVwibWF4LXdpZHRoOjQyMHB4XCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1oZWFkZXJcIj5cbiAgICAgICAgICA8aDIgY2xhc3M9XCJtb2RhbC10aXRsZVwiPlx1MjNGOCAke3QoJ3BhdXNlJyl9PC9oMj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1ib2R5XCIgc3R5bGU9XCJnYXA6MTBweFwiPlxuICAgICAgICAgIDxidXR0b24gaWQ9XCJidG4tcmVzdW1lXCIgY2xhc3M9XCJidG4tZ29sZFwiPiR7dCgncmVzdW1lJyl9PC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi1yZXN0YXJ0XCIgY2xhc3M9XCJidG4tZW1lcmFsZFwiPiR7dCgncmVzdGFydCcpfTwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gaWQ9XCJidG4tcGF1c2Utc2V0dGluZ3NcIiBjbGFzcz1cImJ0bi1lbWVyYWxkXCI+XHUyNjk5XHVGRTBGICR7dCgnc2V0dGluZ3MnKX08L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLXBhdXNlLW1lbnVcIiBjbGFzcz1cImJ0bi1lbWVyYWxkXCI+JHt0KCdtYWluX21lbnUnKX08L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyNidG4tcmVzdW1lJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuZW5naW5lLnJlc3VtZSgpO1xuICAgIH0pO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyNidG4tcmVzdGFydCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmVuZ2luZS5zdGFydFJ1bih0cnVlKTtcbiAgICB9KTtcbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yKCcjYnRuLXBhdXNlLXNldHRpbmdzJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMub3Blbk1vZGFsKCdzZXR0aW5ncycpO1xuICAgIH0pO1xuICAgIHRoaXMubW9kYWxCYWNrZHJvcEVsLnF1ZXJ5U2VsZWN0b3IoJyNidG4tcGF1c2UtbWVudScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmVuZ2luZS5yZXR1cm5Ub01lbnUoKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyR2FtZU92ZXJNb2RhbCgpOiB2b2lkIHtcbiAgICBjb25zdCBzID0gdGhpcy5sYXN0R2FtZU92ZXJTdGF0cyA/PyB0aGlzLmVuZ2luZS5zdGF0cztcbiAgICBjb25zdCBjYW5SZXZpdmUgPSAhcy5yZXZpdmVkVXNlZCAmJiB0aGlzLnN0b3JhZ2UuZGF0YS5kaWFtb25kcyA+PSA1O1xuICAgIGNvbnN0IG1pc3Npb25zSHRtbCA9XG4gICAgICBzLmNvbXBsZXRlZE1pc3Npb25zVGhpc1J1bi5sZW5ndGggPiAwXG4gICAgICAgID8gYDxkaXYgY2xhc3M9XCJsaXN0LXJvd1wiIHN0eWxlPVwiY29sb3I6dmFyKC0tZ29sZC1icmlnaHQpXCI+XHVEODNEXHVEQ0RDICR7dCgnY29tcGxldGVkJyl9OiAke3MuY29tcGxldGVkTWlzc2lvbnNUaGlzUnVuLm1hcCgobSkgPT4gdChtKSkuam9pbignLCAnKX08L2Rpdj5gXG4gICAgICAgIDogJyc7XG5cbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtcGFuZWxcIiBzdHlsZT1cIm1heC13aWR0aDo0ODBweFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtaGVhZGVyXCI+XG4gICAgICAgICAgPGgyIGNsYXNzPVwibW9kYWwtdGl0bGVcIj4ke3QoJ2dhbWVfb3ZlcicpfSR7cy5pc05ld1JlY29yZCA/IGA8c3BhbiBjbGFzcz1cIm5ldy1yZWNvcmQtYmFkZ2VcIj4ke3QoJ25ld19yZWNvcmQnKX08L3NwYW4+YCA6ICcnfTwvaDI+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtYm9keVwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJnYW1lb3Zlci1zdGF0c1wiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImdvLXN0YXRcIj48ZGl2IGNsYXNzPVwiZ28tc3RhdC12YWxcIj4ke01hdGguZmxvb3Iocy5zY29yZSkudG9Mb2NhbGVTdHJpbmcoKX08L2Rpdj48ZGl2IGNsYXNzPVwiZ28tc3RhdC1sYmxcIj4ke3QoJ3Njb3JlJyl9PC9kaXY+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZ28tc3RhdFwiPjxkaXYgY2xhc3M9XCJnby1zdGF0LXZhbFwiPiR7dGhpcy5zdG9yYWdlLmRhdGEuaGlnaFNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9PC9kaXY+PGRpdiBjbGFzcz1cImdvLXN0YXQtbGJsXCI+JHt0KCdiZXN0Jyl9PC9kaXY+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZ28tc3RhdFwiPjxkaXYgY2xhc3M9XCJnby1zdGF0LXZhbFwiPiR7TWF0aC5mbG9vcihzLmRpc3RhbmNlKX0gbTwvZGl2PjxkaXYgY2xhc3M9XCJnby1zdGF0LWxibFwiPiR7dCgnZGlzdGFuY2UnKX08L2Rpdj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJnby1zdGF0XCI+PGRpdiBjbGFzcz1cImdvLXN0YXQtdmFsXCI+XHVEODNFXHVERTk5ICR7cy5jb2luc30gJm5ic3A7IFx1RDgzRFx1REM4RSAke3MuZGlhbW9uZHN9PC9kaXY+PGRpdiBjbGFzcz1cImdvLXN0YXQtbGJsXCI+JHt0KCdjb2lucycpfSAmICR7dCgnZGlhbW9uZHMnKX08L2Rpdj48L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAke21pc3Npb25zSHRtbH1cbiAgICAgICAgICA8ZGl2IHN0eWxlPVwiZGlzcGxheTpmbGV4O2ZsZXgtZGlyZWN0aW9uOmNvbHVtbjtnYXA6OHB4O21hcmdpbi10b3A6NHB4XCI+XG4gICAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWdvLXBsYXlcIiBjbGFzcz1cImJ0bi1nb2xkXCI+JHt0KCdwbGF5X2FnYWluJyl9PC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWdvLXJldml2ZVwiIGNsYXNzPVwiYnRuLWVtZXJhbGRcIiAke2NhblJldml2ZSA/ICcnIDogJ2Rpc2FibGVkIHN0eWxlPVwib3BhY2l0eTowLjVcIid9PlxuICAgICAgICAgICAgICAke3MucmV2aXZlZFVzZWQgPyB0KCdyZXZpdmVfdXNlZCcpIDogdCgncmV2aXZlJyl9XG4gICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIDxkaXYgc3R5bGU9XCJkaXNwbGF5OmZsZXg7Z2FwOjhweFwiPlxuICAgICAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWdvLXNoYXJlXCIgY2xhc3M9XCJidG4tZW1lcmFsZFwiIHN0eWxlPVwiZmxleDoxXCI+XHVEODNEXHVEQ0U0ICR7dCgnc2hhcmVfc2NvcmUnKX08L2J1dHRvbj5cbiAgICAgICAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi1nby1tZW51XCIgY2xhc3M9XCJidG4tZW1lcmFsZFwiIHN0eWxlPVwiZmxleDoxXCI+JHt0KCdtYWluX21lbnUnKX08L2J1dHRvbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICB0aGlzLm1vZGFsQmFja2Ryb3BFbC5xdWVyeVNlbGVjdG9yKCcjYnRuLWdvLXBsYXknKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5lbmdpbmUuc3RhcnRSdW4odHJ1ZSk7XG4gICAgfSk7XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwucXVlcnlTZWxlY3RvcignI2J0bi1nby1yZXZpdmUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5lbmdpbmUucmV2aXZlV2l0aERpYW1vbmRzKCkpIHtcbiAgICAgICAgdGhpcy5jbG9zZU1vZGFsKCk7XG4gICAgICB9XG4gICAgfSk7XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwucXVlcnlTZWxlY3RvcignI2J0bi1nby1zaGFyZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICBjb25zdCB0ZXh0ID0gYEp1bmdsZSBFc2NhcGUgM0QgXHUyMDE0IFNjb3JlOiAke01hdGguZmxvb3Iocy5zY29yZSkudG9Mb2NhbGVTdHJpbmcoKX0gfCBEaXN0YW5jZTogJHtNYXRoLmZsb29yKHMuZGlzdGFuY2UpfW0gfCBDb2luczogJHtzLmNvaW5zfWA7XG4gICAgICBuYXZpZ2F0b3IuY2xpcGJvYXJkPy53cml0ZVRleHQ/Lih0ZXh0KS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgICB0aGlzLnNob3dUb2FzdCh0KCdjb3BpZWRfc2hhcmUnKSk7XG4gICAgfSk7XG4gICAgdGhpcy5tb2RhbEJhY2tkcm9wRWwucXVlcnlTZWxlY3RvcignI2J0bi1nby1tZW51JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuZW5naW5lLnJldHVyblRvTWVudSgpO1xuICAgIH0pO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBHYW1lRW5naW5lIH0gZnJvbSAnLi9nYW1lL0dhbWVFbmdpbmUnO1xuaW1wb3J0IHsgc2V0TGFuZ3VhZ2UgfSBmcm9tICcuL2kxOG4nO1xuaW1wb3J0IHsgUGxhdGZvcm1TdG9yYWdlIH0gZnJvbSAnLi9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBVSU1hbmFnZXIgfSBmcm9tICcuL3VpL1VJTWFuYWdlcic7XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3RzdHJhcCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhbWUtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gIGNvbnN0IHVpUm9vdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd1aS1yb290JykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgY29uc3Qgc3RvcmFnZSA9IG5ldyBQbGF0Zm9ybVN0b3JhZ2UoKTtcbiAgY29uc3QgYXVkaW8gPSBuZXcgQXVkaW9NYW5hZ2VyKHN0b3JhZ2UuZGF0YS5zZXR0aW5ncyk7XG4gIGNvbnN0IHVpID0gbmV3IFVJTWFuYWdlcih1aVJvb3QsIHN0b3JhZ2UsIGF1ZGlvKTtcblxuICBjb25zdCBlbmdpbmUgPSBuZXcgR2FtZUVuZ2luZShjYW52YXMsIHN0b3JhZ2UsIGF1ZGlvLCB7XG4gICAgb25TY3JlZW5DaGFuZ2U6IChzY3JlZW4pID0+IHVpLm9uU2NyZWVuQ2hhbmdlKHNjcmVlbiksXG4gICAgb25IdWRVcGRhdGU6ICgpID0+IHVpLnVwZGF0ZUh1ZCgpLFxuICAgIG9uVG9hc3Q6IChtc2cpID0+IHVpLnNob3dUb2FzdChtc2cpLFxuICAgIG9uQ2luZW1hdGljQ2FwdGlvbjogKGtleSkgPT4gdWkub25DaW5lbWF0aWNDYXB0aW9uKGtleSksXG4gICAgb25UdXRvcmlhbFN0ZXA6IChzdGVwKSA9PiB1aS5vblR1dG9yaWFsU3RlcChzdGVwKSxcbiAgICBvbkdhbWVPdmVyOiAoc3RhdHMpID0+IHVpLm9uR2FtZU92ZXIoc3RhdHMpLFxuICB9KTtcblxuICB1aS5hdHRhY2hFbmdpbmUoZW5naW5lKTtcblxuICAvLyBIeWRyYXRlIHBlcnNpc3RlbnQgc2F2ZSBhc3luY2hyb25vdXNseSB3aXRob3V0IGJsb2NraW5nIGluaXRpYWwgcmVuZGVyXG4gIGF3YWl0IHN0b3JhZ2UuaW5pdCgpO1xuICBzZXRMYW5ndWFnZShzdG9yYWdlLmRhdGEuc2V0dGluZ3MubGFuZ3VhZ2UpO1xuICBhdWRpby5hcHBseVNldHRpbmdzKHN0b3JhZ2UuZGF0YS5zZXR0aW5ncyk7XG4gIGVuZ2luZS5hcHBseUdyYXBoaWNzUXVhbGl0eShzdG9yYWdlLmRhdGEuc2V0dGluZ3MuZ3JhcGhpY3NRdWFsaXR5KTtcbiAgZW5naW5lLnN5bmNDaGFyYWN0ZXJNb2RlbCgpO1xuICB1aS5yZW5kZXJNZW51KCk7XG59XG5cbnZvaWQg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SyxXQUFXO0FBQUEsTUFDbEI7QUFBQSxJQUNGLENBQUM7QUFDRCxTQUFLLGdCQUFnQixjQUFjLGVBQWUsRUFBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ25GLFdBQUssTUFBTSxVQUFVO0FBQ3JCLFlBQU0sT0FBTyxrQ0FBNkIsS0FBSyxNQUFNLEVBQUUsS0FBSyxFQUFFLGVBQWUsQ0FBQyxnQkFBZ0IsS0FBSyxNQUFNLEVBQUUsUUFBUSxDQUFDLGNBQWMsRUFBRSxLQUFLO0FBQ3pJLGdCQUFVLFdBQVcsWUFBWSxJQUFJLEVBQUUsTUFBTSxNQUFNO0FBQUEsTUFBQyxDQUFDO0FBQ3JELFdBQUssVUFBVSxFQUFFLGNBQWMsQ0FBQztBQUFBLElBQ2xDLENBQUM7QUFDRCxTQUFLLGdCQUFnQixjQUFjLGNBQWMsRUFBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ2xGLFdBQUssTUFBTSxVQUFVO0FBQ3JCLFdBQUssT0FBTyxhQUFhO0FBQUEsSUFDM0IsQ0FBQztBQUFBLEVBQ0g7QUFDRjs7O0FDLzBCQSxlQUFlLFlBQTJCO0FBQ3hDLFFBQU0sU0FBUyxTQUFTLGVBQWUsYUFBYTtBQUNwRCxRQUFNLFNBQVMsU0FBUyxlQUFlLFNBQVM7QUFFaEQsUUFBTSxVQUFVLElBQUksZ0JBQWdCO0FBQ3BDLFFBQU0sUUFBUSxJQUFJLGFBQWEsUUFBUSxLQUFLLFFBQVE7QUFDcEQsUUFBTSxLQUFLLElBQUksVUFBVSxRQUFRLFNBQVMsS0FBSztBQUUvQyxRQUFNLFNBQVMsSUFBSSxXQUFXLFFBQVEsU0FBUyxPQUFPO0FBQUEsSUFDcEQsZ0JBQWdCLENBQUMsV0FBVyxHQUFHLGVBQWUsTUFBTTtBQUFBLElBQ3BELGFBQWEsTUFBTSxHQUFHLFVBQVU7QUFBQSxJQUNoQyxTQUFTLENBQUMsUUFBUSxHQUFHLFVBQVUsR0FBRztBQUFBLElBQ2xDLG9CQUFvQixDQUFDLFFBQVEsR0FBRyxtQkFBbUIsR0FBRztBQUFBLElBQ3RELGdCQUFnQixDQUFDLFNBQVMsR0FBRyxlQUFlLElBQUk7QUFBQSxJQUNoRCxZQUFZLENBQUMsVUFBVSxHQUFHLFdBQVcsS0FBSztBQUFBLEVBQzVDLENBQUM7QUFFRCxLQUFHLGFBQWEsTUFBTTtBQUd0QixRQUFNLFFBQVEsS0FBSztBQUNuQixjQUFZLFFBQVEsS0FBSyxTQUFTLFFBQVE7QUFDMUMsUUFBTSxjQUFjLFFBQVEsS0FBSyxRQUFRO0FBQ3pDLFNBQU8scUJBQXFCLFFBQVEsS0FBSyxTQUFTLGVBQWU7QUFDakUsU0FBTyxtQkFBbUI7QUFDMUIsS0FBRyxXQUFXO0FBQ2hCO0FBRUEsS0FBSyxVQUFVOyIsCiAgIm5hbWVzIjogWyJUSFJFRSIsICJUSFJFRSIsICJUSFJFRSIsICJUSFJFRSIsICJ0Il0KfQo=
