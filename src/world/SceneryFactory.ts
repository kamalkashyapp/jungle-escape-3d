import * as THREE from 'three';

export interface SceneryMaterials {
  bark: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  foliageMid: THREE.MeshStandardMaterial;
  foliageBright: THREE.MeshStandardMaterial;
  foliageNight: THREE.MeshStandardMaterial;
  fernMat: THREE.MeshStandardMaterial;
  vineMat: THREE.MeshStandardMaterial;
  flowerMats: THREE.MeshStandardMaterial[];
  mossRock: THREE.MeshStandardMaterial;
  cliffMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  fireMat: THREE.MeshBasicMaterial;
  waterfallMat: THREE.MeshBasicMaterial;
  mistMat: THREE.MeshBasicMaterial;
}

export class SceneryFactory {
  public readonly mats: SceneryMaterials;

  // Shared geometries for zero-allocation instancing across track segments
  private readonly leafClusterGeo = new THREE.IcosahedronGeometry(1.0, 1);
  private readonly bushGeo = new THREE.DodecahedronGeometry(0.85, 1);
  private readonly fernBladeGeo: THREE.BufferGeometry;
  private readonly palmFrondGeo: THREE.BufferGeometry;
  private readonly flowerGeo = new THREE.OctahedronGeometry(0.18, 0);
  private readonly rockGeo = new THREE.DodecahedronGeometry(0.9, 1);
  private readonly vineGeo = new THREE.CylinderGeometry(0.035, 0.025, 1, 5);
  private readonly rootGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.8, 6);

  constructor(
    barkTex: THREE.Texture,
    cliffTex: THREE.Texture,
    stoneMat: THREE.MeshStandardMaterial,
    goldMat: THREE.MeshStandardMaterial,
    woodMat: THREE.MeshStandardMaterial
  ) {
    this.mats = {
      bark: new THREE.MeshStandardMaterial({
        map: barkTex,
        color: 0xa6896b,
        roughness: 0.9,
        metalness: 0.02,
      }),
      foliageDark: new THREE.MeshStandardMaterial({
        color: 0x165226,
        roughness: 0.82,
      }),
      foliageMid: new THREE.MeshStandardMaterial({
        color: 0x257a34,
        roughness: 0.78,
      }),
      foliageBright: new THREE.MeshStandardMaterial({
        color: 0x45a33c,
        roughness: 0.72,
      }),
      foliageNight: new THREE.MeshStandardMaterial({
        color: 0x185745,
        emissive: 0x12a87e,
        emissiveIntensity: 0.45,
        roughness: 0.68,
      }),
      fernMat: new THREE.MeshStandardMaterial({
        color: 0x2e8c38,
        roughness: 0.76,
        side: THREE.DoubleSide,
      }),
      vineMat: new THREE.MeshStandardMaterial({
        color: 0x2d6e2c,
        roughness: 0.85,
      }),
      flowerMats: [
        new THREE.MeshStandardMaterial({ color: 0xff4f5e, emissive: 0x5c0c14, emissiveIntensity: 0.35, roughness: 0.5 }),
        new THREE.MeshStandardMaterial({ color: 0xffc83b, emissive: 0x6b4300, emissiveIntensity: 0.3, roughness: 0.5 }),
        new THREE.MeshStandardMaterial({ color: 0xe66bff, emissive: 0x521266, emissiveIntensity: 0.35, roughness: 0.5 }),
      ],
      mossRock: new THREE.MeshStandardMaterial({
        map: cliffTex,
        color: 0x7c8a78,
        roughness: 0.9,
      }),
      cliffMat: new THREE.MeshStandardMaterial({
        map: cliffTex,
        color: 0x8e9688,
        roughness: 0.92,
      }),
      stoneMat,
      goldMat,
      woodMat,
      fireMat: new THREE.MeshBasicMaterial({
        color: 0xffb733,
      }),
      waterfallMat: new THREE.MeshBasicMaterial({
        color: 0xbcf7ff,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
      mistMat: new THREE.MeshBasicMaterial({
        color: 0xe8fbff,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    };

    // Sculpt curved fern blade geometry
    this.fernBladeGeo = this.createCurvedFrondGeometry(0.42, 1.45, 0.38, 5);
    // Sculpt long arching palm frond geometry
    this.palmFrondGeo = this.createCurvedFrondGeometry(0.75, 3.1, 0.95, 7);
  }

  private createCurvedFrondGeometry(
    width: number,
    length: number,
    droop: number,
    segments: number
  ): THREE.BufferGeometry {
    const geo = new THREE.PlaneGeometry(width, length, 2, segments);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i); // -length/2 .. +length/2
      const t = Math.max(0, Math.min(1, (y + length / 2) / length)); // 0 at base, 1 at tip
      // Taper width smoothly into a pointed tropical leaf tip
      const widthScale = Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.12;
      const nx = x * Math.max(0.05, widthScale);
      // Arch upward then droop gracefully at the tip
      const archZ = Math.sin(t * Math.PI * 0.85) * droop * 0.48 - t * t * droop;
      // Subtle center crease
      const crease = Math.abs(nx) * 0.16;
      pos.setXYZ(i, nx, t * length, archZ - crease);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }

  /**
   * Creates a soft radial glow texture for fireflies, dust motes, and sunbeams
   */
  public static createSoftParticleTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.35, 'rgba(255, 252, 225, 0.85)');
    grad.addColorStop(0.7, 'rgba(255, 235, 170, 0.25)');
    grad.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Builds a rich atmospheric sky dome with warm golden-hour horizon gradient and glowing sun
   */
  public createSkyDome(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
    const uniforms: Record<string, THREE.IUniform> = {
      uTopColor: { value: new THREE.Color(0x2d8fd4) },
      uMidColor: { value: new THREE.Color(0x7cd1e8) },
      uHorizonColor: { value: new THREE.Color(0xffdfa6) },
      uSunDir: { value: new THREE.Vector3(0.32, 0.3, -0.9).normalize() },
      uSunColor: { value: new THREE.Color(0xfff1c4) },
      uSunIntensity: { value: 1.0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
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
      `,
    });

    const mesh = new THREE.Mesh(new THREE.SphereGeometry(185, 24, 16), mat);
    return { mesh, uniforms };
  }

  /**
   * Builds natural multi-ridged, layered mountain ranges (replacing geometric cones)
   */
  public createMountainBackdrop(): THREE.Group {
    const group = new THREE.Group();

    const makeRidge = (
      width: number,
      depth: number,
      maxHeight: number,
      zPos: number,
      xOffset: number,
      seed: number,
      baseColor: number,
      peakColor: number,
      mistTint: number
    ): THREE.Mesh => {
      const segX = 48;
      const segZ = 14;
      const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position as THREE.BufferAttribute;
      const colors = new Float32Array(pos.count * 3);
      const cBase = new THREE.Color(baseColor);
      const cPeak = new THREE.Color(peakColor);
      const cMist = new THREE.Color(mistTint);
      const tmp = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const nx = Math.max(0, Math.min(1, (vx + width * 0.5) / width));
        const nz = Math.max(0, Math.min(1, (vz + depth * 0.5) / depth));

        // Envelope so edges taper cleanly into the terrain
        const edgeX = Math.max(0, Math.sin(nx * Math.PI));
        const edgeZ = Math.max(0, Math.sin(nz * Math.PI));
        const env = Math.pow(edgeX, 0.55) * Math.pow(edgeZ, 0.8);

        // Multi-octave organic mountain ridge profile
        const n1 = Math.sin(vx * 0.042 + seed) * 0.5 + 0.5;
        const n2 = Math.sin(vx * 0.095 + vz * 0.06 + seed * 2.1) * 0.5 + 0.5;
        const n3 = Math.abs(Math.sin(vx * 0.19 - vz * 0.11 + seed * 3.7));
        const valleyDip = 1.0 - 0.38 * Math.exp(-Math.pow((vx + xOffset) / 22, 2));

        const ridge = (n1 * 0.52 + n2 * 0.32 + (1.0 - n3) * 0.16) * valleyDip;
        const h = Math.max(0, ridge * env * maxHeight);
        pos.setY(i, h - 2.5);

        // Vertex colors: lush jungle foothills -> craggy rocky slopes -> sunlit misty peaks
        const hNorm = Math.max(0, Math.min(1, h / Math.max(1, maxHeight * 0.72)));
        tmp.copy(cBase).lerp(cPeak, Math.pow(hNorm, 1.35));
        tmp.lerp(cMist, (1.0 - hNorm) * 0.22);
        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: this.mats.cliffMat.map,
        roughness: 0.94,
        metalness: 0.02,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(xOffset, 0, zPos);
      return mesh;
    };

    // Far majestic mountain ridge across the horizon
    group.add(makeRidge(260, 44, 52, -130, 0, 1.3, 0x265c45, 0x627a73, 0x95d4c2));
    // Mid forested mountain range with dramatic valley gap framing the jungle path
    group.add(makeRidge(220, 34, 34, -104, -10, 4.1, 0x1e5733, 0x4e6656, 0x7bc2a8));
    // Flanking side ridges so the horizon never looks empty
    const leftRidge = makeRidge(130, 28, 28, -56, -78, 7.2, 0x1b4f2b, 0x495e4f, 0x6ab596);
    leftRidge.rotation.y = Math.PI * 0.38;
    group.add(leftRidge);

    const rightRidge = makeRidge(130, 28, 28, -56, 78, 9.5, 0x1b4f2b, 0x495e4f, 0x6ab596);
    rightRidge.rotation.y = -Math.PI * 0.38;
    group.add(rightRidge);

    return group;
  }

  /**
   * Builds volumetric-style translucent diagonal sunlight rays (god rays)
   */
  public createSunRays(): THREE.Group {
    const group = new THREE.Group();
    const rayTex = this.createSunRayTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: rayTex,
      color: 0xffe9a6,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const configs = [
      { x: -4.5, y: 9.5, z: -20, w: 6.5, h: 24, rz: -0.36 },
      { x: 2.2, y: 10.5, z: -36, w: 8.0, h: 26, rz: -0.34 },
      { x: -2.0, y: 10.0, z: -56, w: 9.5, h: 28, rz: -0.35 },
      { x: 5.5, y: 9.2, z: -74, w: 8.0, h: 25, rz: -0.33 },
    ];
    for (const c of configs) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.h), mat);
      plane.position.set(c.x, c.y, c.z);
      plane.rotation.z = c.rz;
      plane.rotation.y = 0.25;
      group.add(plane);
    }
    return group;
  }

  private createSunRayTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const gradX = ctx.createLinearGradient(0, 0, 64, 0);
    gradX.addColorStop(0, 'rgba(255,255,255,0)');
    gradX.addColorStop(0.5, 'rgba(255,255,255,1)');
    gradX.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradX;
    ctx.fillRect(0, 0, 64, 128);

    ctx.globalCompositeOperation = 'destination-in';
    const gradY = ctx.createLinearGradient(0, 0, 0, 128);
    gradY.addColorStop(0, 'rgba(255,255,255,0.95)');
    gradY.addColorStop(0.65, 'rgba(255,255,255,0.4)');
    gradY.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradY;
    ctx.fillRect(0, 0, 64, 128);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Detailed multi-layered rainforest tree with flared buttress roots, curved trunk, branches, canopy clusters & hanging vines
   */
  public makeRainforestTree(glowing: boolean, scale = 1): THREE.Group {
    const g = new THREE.Group();
    const lean = (Math.random() - 0.5) * 0.16;

    // Buttress roots at base
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.4;
      const root = new THREE.Mesh(this.rootGeo, this.mats.bark);
      root.position.set(Math.cos(ang) * 0.45, 0.55, Math.sin(ang) * 0.45);
      root.rotation.z = -Math.cos(ang) * 0.48;
      root.rotation.x = Math.sin(ang) * 0.48;
      g.add(root);
    }

    // Lower curved trunk segment
    const trunkLow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.62, 3.8, 9),
      this.mats.bark
    );
    trunkLow.position.set(0, 1.9, 0);
    trunkLow.rotation.z = lean * 0.5;
    trunkLow.castShadow = true;
    trunkLow.receiveShadow = true;
    g.add(trunkLow);

    // Upper trunk segment
    const trunkTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.42, 3.6, 8),
      this.mats.bark
    );
    trunkTop.position.set(-lean * 1.4, 5.2, 0);
    trunkTop.rotation.z = lean;
    trunkTop.castShadow = true;
    g.add(trunkTop);

    // 2 spreading branches
    for (const dir of [-1, 1]) {
      const branch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.2, 2.3, 6),
        this.mats.bark
      );
      branch.position.set(-lean * 1.6 + dir * 0.95, 6.2, dir * 0.35);
      branch.rotation.z = -dir * 0.72;
      branch.rotation.x = dir * 0.2;
      g.add(branch);
    }

    // Rich multi-tiered organic canopy clusters in 3 lush shades
    const matA = glowing ? this.mats.foliageNight : this.mats.foliageDark;
    const matB = glowing ? this.mats.foliageNight : this.mats.foliageMid;
    const matC = glowing ? this.mats.foliageNight : this.mats.foliageBright;

    const clusters: Array<[number, number, number, number, number, THREE.MeshStandardMaterial]> = [
      [-lean * 1.8, 7.4, 0, 2.5, 0.68, matB],
      [-lean * 1.8 - 1.5, 6.7, 0.6, 1.85, 0.65, matA],
      [-lean * 1.8 + 1.6, 6.8, -0.5, 1.9, 0.65, matA],
      [-lean * 1.8 + 0.4, 8.2, 0.4, 1.65, 0.62, matC],
      [-lean * 1.8 - 0.7, 7.9, -0.8, 1.45, 0.64, matC],
    ];
    for (const [cx, cy, cz, r, sy, m] of clusters) {
      const puff = new THREE.Mesh(this.leafClusterGeo, m);
      puff.position.set(cx, cy, cz);
      puff.scale.set(r, r * sy, r * 0.92);
      puff.castShadow = true;
      g.add(puff);
    }

    // Draped hanging jungle vines
    for (let i = 0; i < 3; i++) {
      const vx = -lean * 1.8 + (Math.random() - 0.5) * 3.0;
      const vz = (Math.random() - 0.5) * 2.2;
      const len = 2.4 + Math.random() * 2.2;
      const vine = new THREE.Mesh(this.vineGeo, this.mats.vineMat);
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
  public makePalmTree(glowing: boolean, scale = 1): THREE.Group {
    const g = new THREE.Group();
    const curveDir = Math.random() < 0.5 ? 1 : -1;
    let curX = 0;
    let curY = 0;

    // 4 slightly arched trunk segments
    for (let i = 0; i < 4; i++) {
      const rTop = 0.28 - i * 0.04;
      const rBot = 0.34 - i * 0.04;
      const segH = 1.65;
      const tilt = curveDir * (0.08 + i * 0.07);
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, segH, 7),
        this.mats.bark
      );
      seg.position.set(curX + Math.sin(tilt) * segH * 0.5, curY + Math.cos(tilt) * segH * 0.5, 0);
      seg.rotation.z = -tilt;
      seg.castShadow = true;
      g.add(seg);
      curX += Math.sin(tilt) * segH * 0.94;
      curY += Math.cos(tilt) * segH * 0.94;
    }

    // Coconuts cluster
    const cocoMat = this.mats.bark;
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const coco = new THREE.Mesh(this.flowerGeo, cocoMat);
      coco.scale.setScalar(1.2);
      coco.position.set(curX + Math.cos(ang) * 0.22, curY - 0.12, Math.sin(ang) * 0.22);
      g.add(coco);
    }

    // 8 arching palm fronds radiating outward
    const frondMat = glowing ? this.mats.foliageNight : this.mats.fernMat;
    const frondCount = 8;
    for (let i = 0; i < frondCount; i++) {
      const yaw = (i / frondCount) * Math.PI * 2 + Math.random() * 0.25;
      const frondWrap = new THREE.Group();
      frondWrap.position.set(curX, curY + 0.05, 0);
      frondWrap.rotation.y = yaw;
      frondWrap.rotation.x = 0.62 + (i % 2) * 0.24;

      const frond = new THREE.Mesh(this.palmFrondGeo, frondMat);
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
  public makeFernCluster(scale = 1): THREE.Group {
    const g = new THREE.Group();
    const blades = 6;
    for (let i = 0; i < blades; i++) {
      const wrap = new THREE.Group();
      wrap.rotation.y = (i / blades) * Math.PI * 2 + Math.random() * 0.3;
      wrap.rotation.x = 0.72 + Math.random() * 0.28;
      const blade = new THREE.Mesh(this.fernBladeGeo, this.mats.fernMat);
      wrap.add(blade);
      g.add(wrap);
    }
    g.scale.setScalar(scale);
    return g;
  }

  /**
   * Multi-clustered bush with colorful tropical hibiscus/marigold flowers
   */
  public makeFloweringBush(glowing: boolean, withFlowers = true): THREE.Group {
    const g = new THREE.Group();
    const matA = glowing ? this.mats.foliageNight : this.mats.foliageDark;
    const matB = glowing ? this.mats.foliageNight : this.mats.foliageMid;

    const main = new THREE.Mesh(this.bushGeo, matA);
    main.scale.set(1.25, 0.85, 1.15);
    main.position.y = 0.55;
    main.castShadow = true;
    g.add(main);

    const sub = new THREE.Mesh(this.bushGeo, matB);
    sub.scale.set(0.82, 0.72, 0.85);
    sub.position.set(0.65, 0.42, 0.35);
    g.add(sub);

    if (withFlowers) {
      const fMat = this.mats.flowerMats[Math.floor(Math.random() * this.mats.flowerMats.length)];
      for (let i = 0; i < 4; i++) {
        const fl = new THREE.Mesh(this.flowerGeo, fMat);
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
  public makeMossyBoulder(scale = 1): THREE.Group {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(this.rockGeo, this.mats.mossRock);
    rock.scale.set(1.15, 0.78, 0.95);
    rock.position.y = 0.45;
    rock.rotation.set(Math.random() * 0.4, Math.random() * 3, Math.random() * 0.4);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);

    const mossCap = new THREE.Mesh(this.bushGeo, this.mats.foliageDark);
    mossCap.scale.set(0.85, 0.28, 0.75);
    mossCap.position.set(0, 0.92, 0);
    g.add(mossCap);

    g.scale.setScalar(scale);
    return g;
  }

  /**
   * Carved ancient temple pillar with stepped plinth, fluted shaft, mossy capital, and optional brazier
   */
  public makeTemplePillar(height: number, ruined: boolean, withBrazier: boolean): THREE.Group {
    const g = new THREE.Group();

    // Stepped stone plinth
    const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.42, 1.85), this.mats.stoneMat);
    base1.position.y = 0.21;
    base1.receiveShadow = true;
    g.add(base1);

    const base2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 1.5), this.mats.stoneMat);
    base2.position.y = 0.6;
    g.add(base2);

    // Carved 8-sided column shaft
    const shaftH = Math.max(1.8, height - 1.1);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.64, shaftH, 8),
      this.mats.stoneMat
    );
    shaft.position.y = 0.78 + shaftH * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);

    // Decorative gold carved band
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.24, 8),
      this.mats.goldMat
    );
    band.position.y = 0.78 + shaftH * 0.72;
    g.add(band);

    // Moss patches on shaft
    const moss = new THREE.Mesh(this.bushGeo, this.mats.foliageDark);
    moss.scale.set(0.75, 0.38, 0.75);
    moss.position.set(0.28, 0.85 + shaftH * 0.35, -0.3);
    g.add(moss);

    if (!ruined) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.45, 1.62), this.mats.stoneMat);
      cap.position.y = 0.78 + shaftH + 0.22;
      cap.castShadow = true;
      g.add(cap);
    }

    if (withBrazier) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.32, 0.45, 8), this.mats.stoneMat);
      bowl.position.y = 0.78 + shaftH + (ruined ? 0.2 : 0.62);
      g.add(bowl);

      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), this.mats.fireMat);
      flame.scale.set(0.85, 1.45, 0.85);
      flame.position.y = bowl.position.y + 0.38;
      g.add(flame);
    }

    return g;
  }

  /**
   * Wooden bridge railing section for waterfall_valley
   */
  public makeBridgeRailing(length: number): THREE.Group {
    const g = new THREE.Group();
    const postCount = 4;
    for (let i = 0; i < postCount; i++) {
      const pz = -length * 0.45 + (i / (postCount - 1)) * (length * 0.9);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.25, 6), this.mats.woodMat);
      post.position.set(0, 0.62, pz);
      post.castShadow = true;
      g.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, length), this.mats.woodMat);
    topRail.position.set(0, 1.12, 0);
    g.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, length), this.mats.woodMat);
    midRail.position.set(0, 0.62, 0);
    g.add(midRail);

    return g;
  }
}
