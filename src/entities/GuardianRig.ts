import * as THREE from 'three';

export class GuardianRig {
  public readonly root = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftForearm = new THREE.Group();
  private readonly rightForearm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly eyeLight: THREE.PointLight;
  private readonly coreMesh: THREE.Mesh;
  private readonly runeMat: THREE.MeshStandardMaterial;
  private readonly materials: THREE.MeshStandardMaterial[];
  private currentOpacity = 1;
  private animTime = 0;

  constructor(stoneTexture?: THREE.Texture, stoneNormal?: THREE.Texture) {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTexture ?? null,
      normalMap: stoneNormal ?? null,
      normalScale: new THREE.Vector2(1.1, 1.1),
      color: 0x6b6a5e,
      roughness: 0.86,
      metalness: 0.12,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTexture ?? null,
      color: 0x3b3d38,
      roughness: 0.9,
      metalness: 0.16,
    });
    const armorTrimMat = new THREE.MeshStandardMaterial({
      color: 0x9c7b38,
      roughness: 0.42,
      metalness: 0.68,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x295f32,
      roughness: 0.92,
    });
    this.runeMat = new THREE.MeshStandardMaterial({
      color: 0xffd24a,
      emissive: 0xff9d00,
      emissiveIntensity: 2.6,
      roughness: 0.2,
      metalness: 0.2,
    });
    this.materials = [stoneMat, darkStoneMat, armorTrimMat, mossMat, this.runeMat];

    // Heavy Stone-Armored Legs
    this.leftLeg.position.set(-0.76, 1.55, 0);
    this.rightLeg.position.set(0.76, 1.55, 0);
    this.root.add(this.leftLeg, this.rightLeg);

    for (const leg of [this.leftLeg, this.rightLeg]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.85, 8), darkStoneMat);
      thigh.position.y = -0.38;
      thigh.castShadow = true;
      leg.add(thigh);

      const kneeGuard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), stoneMat);
      kneeGuard.scale.set(1.05, 0.95, 1.1);
      kneeGuard.position.set(0, -0.78, -0.1);
      kneeGuard.castShadow = true;
      leg.add(kneeGuard);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.78, 8), stoneMat);
      shin.position.y = -1.16;
      shin.castShadow = true;
      leg.add(shin);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.96), darkStoneMat);
      foot.position.set(0, -1.44, -0.1);
      foot.castShadow = true;
      leg.add(foot);
    }

    // Massive Sculpted Stone Torso
    this.torso.position.set(0, 1.55, 0);
    this.root.add(this.torso);

    // Waist core
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.74, 0.65, 10), darkStoneMat);
    waist.position.y = 0.25;
    waist.castShadow = true;
    this.torso.add(waist);

    // Waist armored belt
    const waistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.92, 0.22, 10), armorTrimMat);
    waistBelt.position.y = 0.2;
    this.torso.add(waistBelt);

    // Broad upper chest monolith (tapered chamfered cylinder)
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 0.96, 1.55, 8), stoneMat);
    chest.scale.set(1.1, 1, 0.78);
    chest.position.y = 1.25;
    chest.castShadow = true;
    chest.receiveShadow = true;
    this.torso.add(chest);

    // Layered chest armor plates (front)
    for (const sx of [-0.54, 0.54]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.92, 0.34), stoneMat);
      plate.position.set(sx, 1.38, -0.82);
      plate.rotation.y = sx > 0 ? -0.25 : 0.25;
      plate.castShadow = true;
      this.torso.add(plate);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.38), armorTrimMat);
      trim.position.set(sx, 1.82, -0.82);
      trim.rotation.y = sx > 0 ? -0.25 : 0.25;
      this.torso.add(trim);
    }

    // Moss patches draped across upper shoulders & back
    for (const [mx, my, mz, r] of [
      [-0.95, 2.02, 0.1, 0.55],
      [0.95, 2.04, 0.05, 0.52],
      [0, 2.05, 0.55, 0.62],
      [-0.45, 1.75, 0.78, 0.45],
    ]) {
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mossMat);
      moss.scale.set(1.3, 0.45, 1.0);
      moss.position.set(mx, my, mz);
      this.torso.add(moss);
    }

    // Glowing Chest Core & Rune Frame
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 12), armorTrimMat);
    coreRing.position.set(0, 1.26, -0.96);
    this.torso.add(coreRing);

    this.coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), this.runeMat);
    this.coreMesh.position.set(0, 1.26, -0.96);
    this.torso.add(this.coreMesh);

    // Glowing fissure lines across chest
    for (const ang of [-0.6, 0.6]) {
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.08), this.runeMat);
      vein.position.set(ang * 0.9, 1.28, -0.95);
      vein.rotation.z = ang;
      this.torso.add(vein);
    }

    // Glowing back spine runes so the guardian reads menacingly from 3/4 rear chase angles
    for (const ry of [0.95, 1.45, 1.92]) {
      const backRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), this.runeMat);
      backRune.position.set(0, ry, 0.92);
      this.torso.add(backRune);
    }

    // Sculpted Carved Temple Head & Mask
    this.headGroup.position.set(0, 2.38, -0.15);
    this.torso.add(this.headGroup);

    const cranium = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 1.05, 8), stoneMat);
    cranium.position.y = 0.42;
    cranium.castShadow = true;
    this.headGroup.add(cranium);

    // Heavy stone brow ridge
    const brow = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 0.44), darkStoneMat);
    brow.position.set(0, 0.62, -0.46);
    this.headGroup.add(brow);

    // Carved stone jaw
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.42), darkStoneMat);
    jaw.position.set(0, 0.06, -0.42);
    this.headGroup.add(jaw);

    // Recessed Glowing Golden Eyes (facing -Z toward Alex, wrapping slightly to temples for 3/4 visibility)
    for (const sx of [-0.26, 0.26]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.14), this.runeMat);
      eye.position.set(sx, 0.46, -0.58);
      eye.rotation.z = sx > 0 ? 0.16 : -0.16;
      this.headGroup.add(eye);

      const templeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.36), this.runeMat);
      templeGlow.position.set(sx > 0 ? 0.54 : -0.54, 0.46, -0.34);
      this.headGroup.add(templeGlow);
    }

    // Ornate Temple Crown Crest & Stone Horns
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.62, 0.18, 8), armorTrimMat);
    crownBand.position.y = 0.88;
    this.headGroup.add(crownBand);

    for (const sx of [-0.46, 0.46]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 6), stoneMat);
      horn.position.set(sx, 1.26, -0.02);
      horn.rotation.z = sx > 0 ? -0.28 : 0.28;
      horn.castShadow = true;
      this.headGroup.add(horn);
    }
    const centerCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.runeMat);
    centerCrest.position.set(0, 1.05, -0.52);
    this.headGroup.add(centerCrest);

    this.eyeLight = new THREE.PointLight(0xffb830, 8, 14);
    this.eyeLight.position.set(0, 0.5, -1.05);
    this.headGroup.add(this.eyeLight);

    // Massive Articulated 2-Segment Arms
    this.leftArm.position.set(-1.62, 1.85, 0);
    this.rightArm.position.set(1.62, 1.85, 0);
    this.torso.add(this.leftArm, this.rightArm);

    const armPairs: Array<[THREE.Group, THREE.Group, number]> = [
      [this.leftArm, this.leftForearm, -1],
      [this.rightArm, this.rightForearm, 1],
    ];
    for (const [shoulder, forearmPivot, side] of armPairs) {
      // Sculpted boulder pauldron + gold rim
      const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 1), stoneMat);
      pauldron.scale.set(1.15, 0.9, 1.1);
      pauldron.castShadow = true;
      shoulder.add(pauldron);

      const pauldronTrim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 12), armorTrimMat);
      pauldronTrim.rotation.x = Math.PI / 2;
      pauldronTrim.position.y = -0.12;
      shoulder.add(pauldronTrim);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.95, 8), darkStoneMat);
      upperArm.position.y = -0.58;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      forearmPivot.position.set(0, -1.05, 0);
      shoulder.add(forearmPivot);

      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 1.02, 8), stoneMat);
      bracer.position.y = -0.48;
      bracer.castShadow = true;
      forearmPivot.add(bracer);

      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), darkStoneMat);
      fist.scale.set(1.05, 0.95, 1.15);
      fist.position.set(side * 0.04, -1.08, -0.06);
      fist.castShadow = true;
      forearmPivot.add(fist);

      const fistRune = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.56), this.runeMat);
      fistRune.position.set(side * 0.04, -1.02, -0.14);
      forearmPivot.add(fistRune);
    }
  }

  public update(
    dt: number,
    mode: 'idle' | 'awaken' | 'chase' | 'lunge',
    onStomp?: (footSide: -1 | 1) => void,
    headTurnY = 0
  ): void {
    const prevSin = Math.sin(this.animTime);
    const rate = mode === 'chase' ? 7.2 : mode === 'lunge' ? 9.5 : 2.5;
    this.animTime += dt * rate;
    const s = Math.sin(this.animTime);
    const c = Math.cos(this.animTime);

    if (mode === 'chase' && onStomp) {
      if (prevSin < 0 && s >= 0) {
        onStomp(-1);
      } else if (prevSin > 0 && s <= 0) {
        onStomp(1);
      }
    }

    if (mode === 'chase') {
      // Heavy, grounded running stride with torso bounce, shoulder twist, and forward lean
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
    } else if (mode === 'awaken') {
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
    } else if (mode === 'lunge') {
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

  public setOpacity(alpha: number): void {
    const clamped = Math.max(0.05, Math.min(1, alpha));
    if (Math.abs(clamped - this.currentOpacity) < 0.005) {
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

  public getOpacity(): number {
    return this.currentOpacity;
  }

  public getWorldBounds(target: THREE.Box3): THREE.Box3 {
    const pos = this.root.position;
    target.min.set(pos.x - 2.1, pos.y, pos.z - 1.35);
    target.max.set(pos.x + 2.1, pos.y + 5.3, pos.z + 1.35);
    return target;
  }

  public getCoreBounds(target: THREE.Box3): THREE.Box3 {
    const pos = this.root.position;
    target.min.set(pos.x - 1.25, pos.y + 0.4, pos.z - 0.95);
    target.max.set(pos.x + 1.25, pos.y + 4.8, pos.z + 0.95);
    return target;
  }
}
