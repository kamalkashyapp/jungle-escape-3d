import * as THREE from 'three';
import { CHARACTERS, CharacterConfig, CharacterId } from '../types';

export type CharacterAnimState =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'slide'
  | 'stumble'
  | 'fall'
  | 'victory'
  | 'powerup';

export class CharacterRig {
  public readonly root = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();

  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftForearmPivot = new THREE.Group();
  private readonly rightForearmPivot = new THREE.Group();

  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly leftKneePivot = new THREE.Group();
  private readonly rightKneePivot = new THREE.Group();

  private readonly shieldBubble: THREE.Mesh;
  private readonly auraRing: THREE.Mesh;

  private jacketMat!: THREE.MeshStandardMaterial;
  private shirtMat!: THREE.MeshStandardMaterial;
  private pantsMat!: THREE.MeshStandardMaterial;
  private skinMat!: THREE.MeshStandardMaterial;
  private hairMat!: THREE.MeshStandardMaterial;
  private accentMat!: THREE.MeshStandardMaterial;
  private bootMat!: THREE.MeshStandardMaterial;

  private crownGroup!: THREE.Group;
  private ponytailMesh!: THREE.Mesh;
  private visorMesh!: THREE.Mesh;

  private animTime = 0;
  private leanAngle = 0;
  private turnYaw = 0;
  private powerupPulse = 0;

  constructor(initialChar: CharacterId = 'alex') {
    const cfg = this.getConfig(initialChar);

    this.jacketMat = new THREE.MeshStandardMaterial({
      color: cfg.jacketColor,
      roughness: 0.68,
      metalness: 0.08,
    });
    this.shirtMat = new THREE.MeshStandardMaterial({
      color: 0xe8dec8,
      roughness: 0.82,
      metalness: 0.02,
    });
    this.pantsMat = new THREE.MeshStandardMaterial({
      color: cfg.pantsColor,
      roughness: 0.84,
      metalness: 0.04,
    });
    this.skinMat = new THREE.MeshStandardMaterial({
      color: cfg.skinColor,
      roughness: 0.58,
      metalness: 0.02,
    });
    this.hairMat = new THREE.MeshStandardMaterial({
      color: cfg.hairColor,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: cfg.accentColor,
      roughness: 0.3,
      metalness: 0.65,
      emissive: cfg.emissiveAccent ?? 0x000000,
      emissiveIntensity: cfg.emissiveAccent ? 0.6 : 0,
    });
    this.bootMat = new THREE.MeshStandardMaterial({
      color: cfg.bootColor,
      roughness: 0.78,
      metalness: 0.08,
    });

    const leatherDarkMat = new THREE.MeshStandardMaterial({
      color: 0x2a1d15,
      roughness: 0.72,
      metalness: 0.1,
    });
    const packMat = new THREE.MeshStandardMaterial({
      color: 0x5c3e24,
      roughness: 0.82,
      metalness: 0.05,
    });
    const bedrollMat = new THREE.MeshStandardMaterial({
      color: 0x3b633c,
      roughness: 0.88,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0x181412,
      roughness: 0.92,
    });

    // Hips at natural leg height
    this.hips.position.set(0, 0.94, 0);
    this.root.add(this.hips);

    // Sculpted Pelvis & Utility Belt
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

    // Side utility pouches
    for (const sx of [-0.24, 0.24]) {
      const pouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.12, 0.11),
        packMat
      );
      pouch.position.set(sx, 0.05, 0.02);
      pouch.castShadow = true;
      this.hips.add(pouch);
    }

    // Athletic Tapered Torso
    this.torso.position.set(0, 0.11, 0);
    this.hips.add(this.torso);

    // Inner undershirt core
    const innerTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.19, 0.56, 14),
      this.shirtMat
    );
    innerTorso.scale.set(1.12, 1, 0.72);
    innerTorso.position.y = 0.3;
    innerTorso.castShadow = true;
    this.torso.add(innerTorso);

    // Sculpted Explorer Jacket (back + contoured side lapels so undershirt shows cleanly at front)
    const jacketBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.255, 0.215, 0.58, 14, 1, false, -Math.PI * 0.72, Math.PI * 1.44),
      this.jacketMat
    );
    jacketBack.scale.set(1.14, 1, 0.76);
    jacketBack.position.y = 0.3;
    jacketBack.castShadow = true;
    jacketBack.receiveShadow = true;
    this.torso.add(jacketBack);

    // Rounded shoulders cap
    const shoulderBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.115, 0.44, 6, 12),
      this.jacketMat
    );
    shoulderBar.rotation.z = Math.PI / 2;
    shoulderBar.position.set(0, 0.54, 0);
    shoulderBar.castShadow = true;
    this.torso.add(shoulderBar);

    // Jacket front lapels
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

    // Explorer Scarf / Collar
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.055, 8, 16),
      this.accentMat
    );
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.position.set(0, 0.61, -0.01);
    collar.castShadow = true;
    this.torso.add(collar);

    // Neck
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.09, 0.13, 10),
      this.skinMat
    );
    neck.position.y = 0.66;
    this.torso.add(neck);

    // Detailed Expedition Backpack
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

    // Rolled sleeping mat/bedroll strapped to bottom of pack
    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.42, 10),
      bedrollMat
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, -0.2, 0.04);
    bedroll.castShadow = true;
    packGroup.add(bedroll);

    // Sculpted Head & Face
    this.head.position.set(0, 0.72, 0);
    this.torso.add(this.head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 14), this.skinMat);
    skull.scale.set(0.95, 1.08, 0.98);
    skull.position.y = 0.18;
    skull.castShadow = true;
    this.head.add(skull);

    // Subtle sculpted jaw/chin
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), this.skinMat);
    jaw.scale.set(0.92, 0.82, 0.95);
    jaw.position.set(0, 0.08, -0.045);
    this.head.add(jaw);

    // Nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.065, 6), this.skinMat);
    nose.rotation.x = -Math.PI * 0.42;
    nose.position.set(0, 0.165, -0.195);
    this.head.add(nose);

    // Ears
    for (const sx of [-0.18, 0.18]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), this.skinMat);
      ear.scale.set(0.55, 1.15, 0.8);
      ear.position.set(sx, 0.18, 0);
      this.head.add(ear);
    }

    // Expressive stylized eyes with iris & specular catchlight
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfbfbfb });
    const irisMat = new THREE.MeshBasicMaterial({ color: 0x3b2618 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f0c0a });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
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

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), glintMat);
      glint.position.set(sx + 0.009, 0.215, -0.21);
      this.head.add(glint);

      // Eyebrow
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.016, 0.02), this.hairMat);
      brow.position.set(sx, 0.248, -0.182);
      brow.rotation.z = sx > 0 ? -0.1 : 0.1;
      this.head.add(brow);
    }

    // Layered Stylized Hair
    const hairMain = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.hairMat
    );
    hairMain.scale.set(0.98, 1.06, 1.04);
    hairMain.position.set(0, 0.205, 0.018);
    hairMain.castShadow = true;
    this.head.add(hairMain);

    // Swept front hair tufts
    for (let i = 0; i < 4; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.12, 6), this.hairMat);
      const tx = -0.09 + i * 0.06;
      tuft.position.set(tx, 0.34, -0.11);
      tuft.rotation.set(0.65, 0, (i - 1.5) * -0.22);
      this.head.add(tuft);
    }

    // Back hair volume
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), this.hairMat);
    hairBack.scale.set(1.05, 1.15, 0.72);
    hairBack.position.set(0, 0.16, 0.13);
    this.head.add(hairBack);

    // Optional Ponytail (for Maya)
    this.ponytailMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.34, 8),
      this.hairMat
    );
    this.ponytailMesh.position.set(0, 0.14, 0.25);
    this.ponytailMesh.rotation.x = 0.65;
    this.ponytailMesh.visible = initialChar === 'maya';
    this.head.add(this.ponytailMesh);

    // Optional Glowing Visor (for Shadow)
    this.visorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.065, 0.1),
      this.accentMat
    );
    this.visorMesh.position.set(0, 0.205, -0.175);
    this.visorMesh.visible = initialChar === 'shadow';
    this.head.add(this.visorMesh);

    // Ornate Crown / Temple Headgear (for Jungle King / Golden Guardian)
    this.crownGroup = new THREE.Group();
    const crownBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.195, 0.08, 12),
      this.accentMat
    );
    this.crownGroup.add(crownBand);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 5), this.accentMat);
      spike.position.set(Math.cos(angle) * 0.18, 0.09, Math.sin(angle) * 0.18);
      this.crownGroup.add(spike);
    }
    this.crownGroup.position.set(0, 0.37, 0);
    this.crownGroup.visible = initialChar === 'jungle_king' || initialChar === 'golden_guardian';
    this.head.add(this.crownGroup);

    // Articulated 2-Segment Arms (Shoulder -> Upper Arm -> Elbow -> Forearm + Glove)
    this.leftArmPivot.position.set(-0.32, 0.54, 0);
    this.rightArmPivot.position.set(0.32, 0.54, 0);
    this.torso.add(this.leftArmPivot, this.rightArmPivot);

    const armPairs: Array<[THREE.Group, THREE.Group]> = [
      [this.leftArmPivot, this.leftForearmPivot],
      [this.rightArmPivot, this.rightForearmPivot],
    ];
    for (const [shoulder, elbow] of armPairs) {
      const upperArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.068, 0.2, 6, 10),
        this.jacketMat
      );
      upperArm.position.y = -0.14;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      // Rolled sleeve cuff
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

      // Wristband
      const wrist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.056, 0.045, 10),
        leatherDarkMat
      );
      wrist.position.y = -0.23;
      elbow.add(wrist);

      // Fingerless glove + fist
      const hand = new THREE.Mesh(
        new THREE.SphereGeometry(0.058, 10, 8),
        leatherDarkMat
      );
      hand.scale.set(0.92, 1.05, 1.1);
      hand.position.y = -0.285;
      hand.castShadow = true;
      elbow.add(hand);
    }

    // Articulated 2-Segment Legs (Hip -> Thigh -> Knee -> Shin + Hiking Boot)
    this.leftLegPivot.position.set(-0.135, -0.05, 0);
    this.rightLegPivot.position.set(0.135, -0.05, 0);
    this.hips.add(this.leftLegPivot, this.rightLegPivot);

    const legPairs: Array<[THREE.Group, THREE.Group]> = [
      [this.leftLegPivot, this.leftKneePivot],
      [this.rightLegPivot, this.rightKneePivot],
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

      // Laced Hiking Boot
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

    // Protective Shield Bubble
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 22, 18),
      new THREE.MeshStandardMaterial({
        color: 0x38d9ff,
        emissive: 0x1aa8ff,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.26,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
      })
    );
    this.shieldBubble.position.y = 1.02;
    this.shieldBubble.visible = false;
    this.root.add(this.shieldBubble);

    // Glowing Power-Up Aura Ring at feet
    this.auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.92, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd95a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.07;
    this.auraRing.visible = false;
    this.root.add(this.auraRing);
  }

  private getConfig(id: CharacterId): CharacterConfig {
    return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
  }

  public applyCharacter(id: CharacterId): void {
    const cfg = this.getConfig(id);
    this.jacketMat.color.setHex(cfg.jacketColor);
    this.pantsMat.color.setHex(cfg.pantsColor);
    this.skinMat.color.setHex(cfg.skinColor);
    this.hairMat.color.setHex(cfg.hairColor);
    this.accentMat.color.setHex(cfg.accentColor);
    this.accentMat.emissive.setHex(cfg.emissiveAccent ?? 0x000000);
    this.accentMat.emissiveIntensity = cfg.emissiveAccent ? 0.6 : 0;
    this.bootMat.color.setHex(cfg.bootColor);
    this.crownGroup.visible = id === 'jungle_king' || id === 'golden_guardian';
    this.ponytailMesh.visible = id === 'maya';
    this.visorMesh.visible = id === 'shadow';
  }

  public triggerPowerUpPulse(colorHex = 0xffd95a): void {
    this.powerupPulse = 0.65;
    (this.auraRing.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
  }

  public setEffects(hasShield: boolean, hasAnyPowerUp: boolean, powerColor = 0xffd95a): void {
    this.shieldBubble.visible = hasShield;
    this.auraRing.visible = hasAnyPowerUp || this.powerupPulse > 0;
    if (hasAnyPowerUp) {
      (this.auraRing.material as THREE.MeshBasicMaterial).color.setHex(powerColor);
    }
  }

  public update(
    dt: number,
    state: CharacterAnimState,
    speedRatio = 1,
    lateralVelocity = 0
  ): void {
    this.animTime += dt * (state === 'sprint' ? 14.5 : state === 'run' ? 11.0 * speedRatio : 3.6);
    if (this.powerupPulse > 0) {
      this.powerupPulse = Math.max(0, this.powerupPulse - dt);
    }

    // Smooth lateral banking & slight torso yaw during lane switches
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

    if (state === 'idle' || state === 'victory') {
      const breath = Math.sin(this.animTime * 0.85);
      hipsY = 0.94 + breath * 0.02;
      torsoRotX = breath * 0.025;
      torsoRotY = Math.sin(this.animTime * 0.45) * 0.06;
      lArmX = 0.06 + Math.sin(this.animTime * 0.7) * 0.06;
      rArmX = 0.06 - Math.sin(this.animTime * 0.7) * 0.06;
      lElbowX = -0.25;
      rElbowX = -0.25;
      if (state === 'victory') {
        lArmX = -2.45 + Math.sin(this.animTime * 2.2) * 0.16;
        rArmX = -2.45 - Math.sin(this.animTime * 2.2) * 0.16;
        lElbowX = -0.45;
        rElbowX = -0.45;
      }
    } else if (state === 'run' || state === 'sprint' || state === 'powerup') {
      const s = Math.sin(this.animTime);
      const c = Math.cos(this.animTime);
      const amp = state === 'sprint' ? 1.05 : 0.88;

      hipsY = 0.91 + Math.abs(c) * 0.12;
      torsoRotX = state === 'sprint' ? 0.28 : 0.18;
      torsoRotY = this.turnYaw + s * 0.16;
      headRotX = -torsoRotX * 0.65;

      // Natural running legs with knee bend on swing recovery
      lLegX = s * amp;
      rLegX = -s * amp;
      lKneeX = Math.max(0.12, (s < 0 ? -s : s * 0.35) * 1.25);
      rKneeX = Math.max(0.12, (s > 0 ? s : -s * 0.35) * 1.25);

      // Pumping athletic arms with bent elbows
      lArmX = -s * amp * 0.92;
      rArmX = s * amp * 0.92;
      lElbowX = -1.05 - Math.max(0, -s) * 0.45;
      rElbowX = -1.05 - Math.max(0, s) * 0.45;

      if (this.powerupPulse > 0) {
        hipsY += 0.07 * Math.sin(this.powerupPulse * 12);
      }
    } else if (state === 'jump') {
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
    } else if (state === 'slide') {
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
    } else if (state === 'stumble') {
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
    } else if (state === 'fall') {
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
}
