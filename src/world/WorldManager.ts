import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  BIOME_ORDER,
  BiomeId,
  CollectibleType,
  GraphicsQuality,
  LANE_POSITIONS,
  ObstacleType,
  PowerUpType,
} from '../types';
import { SceneryFactory } from './SceneryFactory';

export interface BiomePalette {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  sunIntensity: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  dirColor: number;
  dirIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  pathKind: 'jungle' | 'temple' | 'wood' | 'cave';
  showSunRays: boolean;
  showButterflies: boolean;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  tropical_jungle: {
    skyTop: 0x2687cf,
    skyMid: 0x76cde6,
    skyHorizon: 0xffdfa2,
    sunIntensity: 1.05,
    fog: 0x9bd6be,
    fogNear: 30,
    fogFar: 132,
    dirColor: 0xffe8b3,
    dirIntensity: 3.1,
    hemiSky: 0x9ce8ff,
    hemiGround: 0x2d5e2e,
    hemiIntensity: 1.5,
    pathKind: 'jungle',
    showSunRays: true,
    showButterflies: true,
  },
  ancient_temple: {
    skyTop: 0x6e5c78,
    skyMid: 0xd99b52,
    skyHorizon: 0xffd584,
    sunIntensity: 1.25,
    fog: 0xd1a366,
    fogNear: 28,
    fogFar: 122,
    dirColor: 0xffcf7d,
    dirIntensity: 3.3,
    hemiSky: 0xffe4b3,
    hemiGround: 0x4d3a22,
    hemiIntensity: 1.4,
    pathKind: 'temple',
    showSunRays: true,
    showButterflies: true,
  },
  waterfall_valley: {
    skyTop: 0x1e7ec4,
    skyMid: 0x62c4e8,
    skyHorizon: 0xcff5f0,
    sunIntensity: 0.95,
    fog: 0x95dfe6,
    fogNear: 32,
    fogFar: 136,
    dirColor: 0xfff8e6,
    dirIntensity: 3.1,
    hemiSky: 0xb2f2ff,
    hemiGround: 0x1e5c5e,
    hemiIntensity: 1.55,
    pathKind: 'wood',
    showSunRays: true,
    showButterflies: true,
  },
  dark_cave: {
    skyTop: 0x0f1a26,
    skyMid: 0x182838,
    skyHorizon: 0x1e3245,
    sunIntensity: 0.0,
    fog: 0x1a2c3d,
    fogNear: 22,
    fogFar: 100,
    dirColor: 0x8ce2ff,
    dirIntensity: 2.0,
    hemiSky: 0x5ab0d6,
    hemiGround: 0x202b38,
    hemiIntensity: 1.35,
    pathKind: 'cave',
    showSunRays: false,
    showButterflies: false,
  },
  forgotten_ruins: {
    skyTop: 0x4a6e6a,
    skyMid: 0x8db0a2,
    skyHorizon: 0xe6d4a8,
    sunIntensity: 0.8,
    fog: 0x8ca696,
    fogNear: 26,
    fogFar: 118,
    dirColor: 0xffe6bd,
    dirIntensity: 2.7,
    hemiSky: 0xc2d9cb,
    hemiGround: 0x354736,
    hemiIntensity: 1.4,
    pathKind: 'temple',
    showSunRays: true,
    showButterflies: true,
  },
  night_jungle: {
    skyTop: 0x091324,
    skyMid: 0x142945,
    skyHorizon: 0x1f455c,
    sunIntensity: 0.25,
    fog: 0x19364d,
    fogNear: 26,
    fogFar: 110,
    dirColor: 0x9cc7ff,
    dirIntensity: 2.15,
    hemiSky: 0x6294db,
    hemiGround: 0x173b30,
    hemiIntensity: 1.25,
    pathKind: 'jungle',
    showSunRays: false,
    showButterflies: false,
  },
};

export interface ObstacleEntity {
  id: number;
  type: ObstacleType;
  lane: number; // -1, 0, 1
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  minY: number;
  maxY: number;
  actionRequired: 'jump' | 'slide' | 'dodge';
  fatal: boolean;
  mesh: THREE.Group;
  passed: boolean;
  nearMissAwarded: boolean;
  phase: number;
}

export interface CollectibleEntity {
  type: CollectibleType;
  lane: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Object3D;
  collected: boolean;
  baseY: number;
}

export interface PowerUpEntity {
  type: PowerUpType;
  lane: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

interface TrackSegment {
  group: THREE.Group;
  z: number;
  biome: BiomeId;
  floorMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  decoGroup: THREE.Group;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ButterflyEntity {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
}

interface FallingLeaf {
  mesh: THREE.Mesh;
  vy: number;
  swayAmp: number;
  phase: number;
}

const SEGMENT_LENGTH = 20;
const SEGMENT_COUNT = 10;

export class WorldManager {
  private readonly scene: THREE.Scene;
  public readonly worldGroup = new THREE.Group();
  public readonly templePlaza = new THREE.Group();
  public readonly artifactGroup = new THREE.Group();

  public readonly templeStoneTex: THREE.Texture;
  public readonly templeStoneNormal: THREE.Texture;

  private readonly dirLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fogColor = new THREE.Color(BIOME_PALETTES.tropical_jungle.fog);

  private readonly skyDome: THREE.Mesh;
  private readonly skyUniforms: Record<string, THREE.IUniform>;
  private readonly sunRays: THREE.Group;
  private readonly scenery: SceneryFactory;

  private readonly floorMats: Record<'jungle' | 'temple' | 'wood' | 'cave', THREE.MeshStandardMaterial>;
  private readonly bankMats: Record<BiomeId, THREE.MeshStandardMaterial>;
  private readonly waterTex: THREE.Texture;
  private readonly waterMat: THREE.MeshStandardMaterial;
  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly trunkMat: THREE.MeshStandardMaterial;
  private readonly foliageMat: THREE.MeshStandardMaterial;
  private readonly goldMat: THREE.MeshStandardMaterial;
  private readonly diamondMat: THREE.MeshStandardMaterial;
  private readonly woodObsMat: THREE.MeshStandardMaterial;

  private idolTemplate: THREE.Object3D | null = null;

  private segments: TrackSegment[] = [];
  public obstacles: ObstacleEntity[] = [];
  public collectibles: CollectibleEntity[] = [];
  public powerUps: PowerUpEntity[] = [];

  private ambientPoints: THREE.Points;
  private ambientPositions: Float32Array;
  private butterflies: ButterflyEntity[] = [];
  private butterflyGroup = new THREE.Group();
  private fallingLeaves: FallingLeaf[] = [];
  private leafGroup = new THREE.Group();

  private mountainBackdrop: THREE.Group;
  private burstParticles: BurstParticle[] = [];
  private readonly burstGeo = new THREE.SphereGeometry(0.12, 6, 6);

  private nextObstacleId = 1;
  private nextSpawnZ = -26;
  public currentBiome: BiomeId = 'tropical_jungle';
  private forcedBiome: BiomeId | null = null;
  private quality: GraphicsQuality = 'high';
  private time = 0;

  constructor(
    scene: THREE.Scene,
    dirLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight
  ) {
    this.scene = scene;
    this.dirLight = dirLight;
    this.hemiLight = hemiLight;
    this.scene.add(this.worldGroup);

    const texLoader = new THREE.TextureLoader();
    const loadTileTex = (path: string, rx: number, ry: number, isLinear = false): THREE.Texture => {
      const tex = texLoader.load(path);
      if (!isLinear) tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.anisotropy = 4;
      return tex;
    };

    this.templeStoneTex = loadTileTex('assets/textures/temple_stone.png', 1, 2);
    this.templeStoneNormal = loadTileTex('assets/textures/temple_stone_normal.png', 1, 2, true);
    const templeStoneRough = loadTileTex('assets/textures/temple_stone_roughness.png', 1, 2, true);

    const junglePathNormal = loadTileTex('assets/textures/jungle_path_normal.png', 2, 4, true);
    const junglePathRough = loadTileTex('assets/textures/jungle_path_roughness.png', 2, 4, true);

    const jungleFloorTex = loadTileTex('assets/textures/jungle_floor.png', 3, 4);
    const treeBarkTex = loadTileTex('assets/textures/tree_bark.png', 1, 3);
    const cliffRockTex = loadTileTex('assets/textures/rock_cliff.png', 3, 2);
    this.waterTex = loadTileTex('assets/textures/water_surface.png', 8, 4);

    this.floorMats = {
      jungle: new THREE.MeshStandardMaterial({
        map: loadTileTex('assets/textures/jungle_path.png', 2, 4),
        normalMap: junglePathNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: junglePathRough,
        roughness: 0.9,
      }),
      temple: new THREE.MeshStandardMaterial({
        map: loadTileTex('assets/textures/temple_stone.png', 2, 4),
        normalMap: loadTileTex('assets/textures/temple_stone_normal.png', 2, 4, true),
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: loadTileTex('assets/textures/temple_stone_roughness.png', 2, 4, true),
        roughness: 0.82,
      }),
      wood: new THREE.MeshStandardMaterial({
        map: loadTileTex('assets/textures/wood_planks.png', 2, 5),
        roughness: 0.8,
      }),
      cave: new THREE.MeshStandardMaterial({
        map: loadTileTex('assets/textures/cave_rock.png', 2, 4),
        roughness: 0.84,
      }),
    };

    this.bankMats = {
      tropical_jungle: new THREE.MeshStandardMaterial({ map: jungleFloorTex, color: 0xbce0b4, roughness: 0.92 }),
      ancient_temple: new THREE.MeshStandardMaterial({ map: jungleFloorTex, color: 0xc2b08a, roughness: 0.9 }),
      waterfall_valley: new THREE.MeshStandardMaterial({ map: jungleFloorTex, color: 0x99ccb0, roughness: 0.9 }),
      dark_cave: new THREE.MeshStandardMaterial({ map: cliffRockTex, color: 0x3b4a59, roughness: 0.92 }),
      forgotten_ruins: new THREE.MeshStandardMaterial({ map: jungleFloorTex, color: 0x99b09c, roughness: 0.92 }),
      night_jungle: new THREE.MeshStandardMaterial({ map: jungleFloorTex, color: 0x4c8273, roughness: 0.9 }),
    };

    this.waterMat = new THREE.MeshStandardMaterial({
      map: this.waterTex,
      color: 0x3cd4e8,
      emissive: 0x0b5b73,
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.22,
      transparent: true,
      opacity: 0.9,
    });

    this.stoneMat = new THREE.MeshStandardMaterial({
      map: this.templeStoneTex,
      normalMap: this.templeStoneNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: templeStoneRough,
      color: 0xc8bfa8,
      roughness: 0.84,
    });
    this.trunkMat = new THREE.MeshStandardMaterial({
      map: treeBarkTex,
      color: 0x9e7d5f,
      roughness: 0.9,
    });
    this.foliageMat = new THREE.MeshStandardMaterial({ color: 0x268236, roughness: 0.78 });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd245,
      emissive: 0x966000,
      emissiveIntensity: 0.48,
      metalness: 0.85,
      roughness: 0.2,
    });
    this.diamondMat = new THREE.MeshStandardMaterial({
      color: 0x4fe3ff,
      emissive: 0x1b96d6,
      emissiveIntensity: 0.8,
      metalness: 0.35,
      roughness: 0.1,
    });
    this.woodObsMat = new THREE.MeshStandardMaterial({
      map: loadTileTex('assets/textures/wood_planks.png', 1, 1),
      color: 0x9c6e46,
      roughness: 0.84,
    });

    this.scenery = new SceneryFactory(
      treeBarkTex,
      cliffRockTex,
      this.stoneMat,
      this.goldMat,
      this.woodObsMat
    );

    // Atmospheric gradient sky dome
    const sky = this.scenery.createSkyDome();
    this.skyDome = sky.mesh;
    this.skyUniforms = sky.uniforms;
    this.scene.add(this.skyDome);

    // Natural multi-ridged mountain ranges following the player
    this.mountainBackdrop = this.scenery.createMountainBackdrop();
    this.scene.add(this.mountainBackdrop);

    // Volumetric sunlight rays (god rays)
    this.sunRays = this.scenery.createSunRays();
    this.scene.add(this.sunRays);

    // Soft glowing ambient particles (pollen / fireflies / cave spores)
    const pCount = 220;
    this.ambientPositions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 30;
      this.ambientPositions[i * 3 + 1] = 0.6 + Math.random() * 8.5;
      this.ambientPositions[i * 3 + 2] = -Math.random() * 115;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    const softTex = SceneryFactory.createSoftParticleTexture();
    const pMat = new THREE.PointsMaterial({
      map: softTex,
      color: 0xffe894,
      size: 0.45,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ambientPoints = new THREE.Points(pGeo, pMat);
    this.scene.add(this.ambientPoints);

    // Animated tropical butterflies & drifting falling leaves
    this.initButterfliesAndLeaves();

    this.buildTemplePlaza();
    this.initSegments();
    this.loadGLBModels();
  }

  private initButterfliesAndLeaves(): void {
    const wingGeo = new THREE.PlaneGeometry(0.22, 0.16);
    wingGeo.translate(0.11, 0, 0);
    const wingColors = [0x38d9ff, 0xffaa2b, 0xff5e78, 0xffe85c];

    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: wingColors[i % wingColors.length],
        side: THREE.DoubleSide,
      });
      const g = new THREE.Group();
      const leftWing = new THREE.Mesh(wingGeo, mat);
      const rightWing = new THREE.Mesh(wingGeo, mat);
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
        speed: 1.6 + Math.random() * 1.4,
      });
    }
    this.scene.add(this.butterflyGroup);

    const leafGeo = new THREE.PlaneGeometry(0.24, 0.14);
    const leafColors = [0x5ab846, 0x8ad145, 0xd4a437, 0x3b8c36];
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: leafColors[i % leafColors.length],
        roughness: 0.75,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(leafGeo, mat);
      mesh.position.set((Math.random() - 0.5) * 18, 1.5 + Math.random() * 9, -Math.random() * 90);
      this.leafGroup.add(mesh);
      this.fallingLeaves.push({
        mesh,
        vy: 0.8 + Math.random() * 0.9,
        swayAmp: 0.8 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.scene.add(this.leafGroup);
  }

  public setQuality(q: GraphicsQuality): void {
    this.quality = q;
    this.sunRays.visible = q !== 'low' && BIOME_PALETTES[this.currentBiome].showSunRays;
    this.butterflyGroup.visible = q !== 'low' && BIOME_PALETTES[this.currentBiome].showButterflies;
    this.leafGroup.visible = q !== 'low';
  }

  private loadGLBModels(): void {
    const loader = new GLTFLoader();
    loader
      .loadAsync('assets/models/golden_artifact.glb')
      .then((gltf) => {
        const model = gltf.scene;
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
          }
        });
        model.scale.setScalar(1.1);
        this.artifactGroup.clear();
        this.artifactGroup.add(model);
      })
      .catch(() => {});

    loader
      .loadAsync('assets/models/temple_idol.glb')
      .then((gltf) => {
        const model = gltf.scene;
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        this.idolTemplate = model;
        // Flanking weathered temple idols on stepped plinths at the starting plaza
        for (const sx of [-5.5, 5.5]) {
          const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 1.7), this.stoneMat);
          plinth.position.set(sx, 0.25, -5.6);
          plinth.receiveShadow = true;
          this.templePlaza.add(plinth);

          const clone = model.clone(true);
          clone.position.set(sx, 0.5, -5.6);
          clone.rotation.y = sx < 0 ? 0.45 : -0.45;
          clone.scale.setScalar(1.1);
          this.templePlaza.add(clone);
        }
      })
      .catch(() => {});
  }

  private buildTemplePlaza(): void {
    // Grand Ancient Temple Archway with carved stepped pillars, frieze, hanging vines & flickering braziers
    for (const sx of [-4.9, 4.9]) {
      const pillar = this.scenery.makeTemplePillar(7.4, false, false);
      pillar.position.set(sx, 0, -8.2);
      this.templePlaza.add(pillar);

      // Flanking stone braziers with warm torches
      const brazier = this.scenery.makeTemplePillar(2.4, true, true);
      brazier.scale.setScalar(0.72);
      brazier.position.set(sx * 0.92, 0, -2.5);
      this.templePlaza.add(brazier);
    }

    // Layered carved stone lintel & roof cornice
    const lintelMain = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.35, 1.9), this.stoneMat);
    lintelMain.position.set(0, 7.6, -8.2);
    lintelMain.castShadow = true;
    lintelMain.receiveShadow = true;
    this.templePlaza.add(lintelMain);

    const lintelCap = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.55, 2.3), this.stoneMat);
    lintelCap.position.set(0, 8.45, -8.2);
    lintelCap.castShadow = true;
    this.templePlaza.add(lintelCap);

    // Golden sun-temple emblem crest
    const crestFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 2.05), this.stoneMat);
    crestFrame.position.set(0, 9.05, -8.2);
    this.templePlaza.add(crestFrame);

    const crestGold = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), this.goldMat);
    crestGold.scale.set(1.5, 0.85, 0.6);
    crestGold.position.set(0, 9.1, -7.2);
    this.templePlaza.add(crestGold);

    // Moss & hanging vines draping down from the temple archway
    for (const vx of [-3.2, -1.6, 1.4, 3.0]) {
      const moss = this.scenery.makeFloweringBush(false, false);
      moss.scale.set(0.9, 0.5, 0.8);
      moss.position.set(vx, 8.5, -7.8);
      this.templePlaza.add(moss);

      const vine = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.025, 2.2, 5),
        this.scenery.mats.vineMat
      );
      vine.position.set(vx, 6.2, -7.4);
      this.templePlaza.add(vine);
    }

    // Lush framing palms & ferns around the starting temple plaza so the title screen is cinematic!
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
      [-5.6, -1.0, 1.2],
      [5.6, -1.0, 1.2],
      [-6.8, -7.0, 1.4],
      [6.8, -7.0, 1.4],
      [-5.8, 2.2, 1.1],
      [5.8, 2.2, 1.1],
    ]) {
      const fern = this.scenery.makeFernCluster(sc);
      fern.position.set(fx, 0.05, fz);
      this.templePlaza.add(fern);
    }

    // Stepped Pedestal & fallback artifact (replaced by GLB once loaded)
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.88, 1.05, 8), this.stoneMat);
    pedestal.position.set(0, 0.52, -3.2);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    this.templePlaza.add(pedestal);

    const fallbackOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.goldMat);
    fallbackOrb.position.y = 0.45;
    this.artifactGroup.add(fallbackOrb);
    this.artifactGroup.position.set(0, 1.15, -3.2);
    this.templePlaza.add(this.artifactGroup);

    const artifactLight = new THREE.PointLight(0xffd24c, 8, 14);
    artifactLight.position.set(0, 1.8, -3.2);
    this.templePlaza.add(artifactLight);

    // Warm hero key fill light so Alex's face & explorer jacket shine on the title screen
    const heroFill = new THREE.PointLight(0xffe9ba, 7, 12);
    heroFill.position.set(1.2, 2.4, 2.4);
    this.templePlaza.add(heroFill);

    this.worldGroup.add(this.templePlaza);
  }

  private initSegments(): void {
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const z = 10 - i * SEGMENT_LENGTH;
      const seg = this.createSegment(z, 'tropical_jungle');
      this.segments.push(seg);
      this.worldGroup.add(seg.group);
    }
  }

  private createSegment(z: number, biome: BiomeId): TrackSegment {
    const group = new THREE.Group();
    group.position.set(0, 0, z);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, SEGMENT_LENGTH),
      this.floorMats[BIOME_PALETTES[biome].pathKind]
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    group.add(floorMesh);

    // Weathered stone curbs lining the running path
    const curbGeo = new THREE.BoxGeometry(0.5, 0.34, SEGMENT_LENGTH);
    for (const sx of [-4.6, 4.6]) {
      const curb = new THREE.Mesh(curbGeo, this.stoneMat);
      curb.position.set(sx, 0.16, 0);
      curb.receiveShadow = true;
      curb.castShadow = true;
      group.add(curb);
    }

    // Flowing turquoise river below the bridge / canyon
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(60, SEGMENT_LENGTH), this.waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -1.45;
    group.add(waterMesh);

    const decoGroup = new THREE.Group();
    group.add(decoGroup);

    const seg: TrackSegment = { group, z, biome, floorMesh, waterMesh, decoGroup };
    this.populateSegmentDeco(seg, biome);
    return seg;
  }

  private populateSegmentDeco(seg: TrackSegment, biome: BiomeId): void {
    seg.decoGroup.clear();
    seg.biome = biome;
    seg.floorMesh.material = this.floorMats[BIOME_PALETTES[biome].pathKind];
    seg.waterMesh.visible = biome === 'waterfall_valley';

    const bankMat = this.bankMats[biome];

    // Wide textured lush jungle floor banks on both sides reaching into the distant mountains
    if (biome !== 'waterfall_valley') {
      for (const sx of [-32, 32]) {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(55, 1.4, SEGMENT_LENGTH), bankMat);
        bank.position.set(sx, -0.7, 0);
        bank.receiveShadow = true;
        seg.decoGroup.add(bank);
      }
    } else {
      // Wooden bridge railings along both sides of the river bridge!
      for (const side of [-1, 1]) {
        const rail = this.scenery.makeBridgeRailing(SEGMENT_LENGTH);
        rail.position.set(side * 4.65, 0.25, 0);
        seg.decoGroup.add(rail);
      }
    }

    const isNight = biome === 'night_jungle';
    const isDense = this.quality !== 'low';

    // Rich, layered biome-specific 3D scenery along both sides
    for (const side of [-1, 1]) {
      const zA = -SEGMENT_LENGTH * 0.28 + (Math.random() - 0.5) * 3.5;
      const zB = SEGMENT_LENGTH * 0.26 + (Math.random() - 0.5) * 3.5;

      if (biome === 'tropical_jungle' || biome === 'night_jungle') {
        // Near-path hero tree (alternate rainforest & palm)
        const nearTree =
          Math.random() < 0.62
            ? this.scenery.makeRainforestTree(isNight, 0.92 + Math.random() * 0.35)
            : this.scenery.makePalmTree(isNight, 0.95 + Math.random() * 0.3);
        nearTree.position.set(side * (7.2 + Math.random() * 2.2), 0, zA);
        nearTree.rotation.y = Math.random() * Math.PI * 2;
        seg.decoGroup.add(nearTree);

        // Second & third mid-ground canopy trees for dense tropical rainforest depth
        if (isDense) {
          const midTree =
            Math.random() < 0.55
              ? this.scenery.makeRainforestTree(isNight, 1.15 + Math.random() * 0.4)
              : this.scenery.makePalmTree(isNight, 1.1 + Math.random() * 0.3);
          midTree.position.set(side * (13.0 + Math.random() * 4.5), 0, zB);
          midTree.rotation.y = Math.random() * Math.PI * 2;
          seg.decoGroup.add(midTree);

          const farTree = this.scenery.makeRainforestTree(isNight, 1.35 + Math.random() * 0.35);
          farTree.position.set(side * (21.0 + Math.random() * 6.0), 0, -zB * 0.6);
          seg.decoGroup.add(farTree);
        }

        // Dense roadside undergrowth: flowering bushes, fern rosettes & mossy boulders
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
      } else if (biome === 'ancient_temple' || biome === 'forgotten_ruins') {
        const ruined = biome === 'forgotten_ruins';
        const h = ruined ? 3.8 + Math.random() * 2.6 : 6.4;
        const pillar = this.scenery.makeTemplePillar(h, ruined, !ruined && Math.random() < 0.5);
        pillar.position.set(side * 5.9, 0, zA);
        if (ruined) pillar.rotation.z = side * (0.08 + Math.random() * 0.1);
        seg.decoGroup.add(pillar);

        // Background jungle trees framing the ancient ruins
        const bgTree = this.scenery.makeRainforestTree(false, 1.15);
        bgTree.position.set(side * (12.2 + Math.random() * 4.0), 0, zB);
        seg.decoGroup.add(bgTree);

        const fern = this.scenery.makeFernCluster(1.1);
        fern.position.set(side * 5.4, 0.05, zB);
        seg.decoGroup.add(fern);

        if (!ruined && this.idolTemplate && Math.random() < 0.45) {
          const idol = this.idolTemplate.clone(true);
          idol.position.set(side * 7.8, 0, zB * 0.7);
          idol.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          idol.scale.setScalar(1.0);
          seg.decoGroup.add(idol);
        }
      } else if (biome === 'waterfall_valley') {
        // Rugged layered cliff wall with staggered natural height & mossy foliage ledges
        const cliffH = 15 + Math.random() * 4.5;
        const cliff = new THREE.Mesh(
          new THREE.BoxGeometry(10, cliffH, SEGMENT_LENGTH * 0.96),
          this.scenery.mats.cliffMat
        );
        cliff.position.set(side * 17.5, cliffH * 0.5 - 2.0, 0);
        cliff.receiveShadow = true;
        seg.decoGroup.add(cliff);

        // Cliff-top lush canopy trees
        const cliffTree = this.scenery.makePalmTree(false, 1.15);
        cliffTree.position.set(side * 13.8, cliffH - 2.1, zA * 0.5);
        seg.decoGroup.add(cliffTree);

        // Cascading animated waterfall sheet using scrolling water texture
        this.scenery.mats.waterfallMat.map = this.waterTex;
        const fall = new THREE.Mesh(
          new THREE.PlaneGeometry(3.8, cliffH),
          this.scenery.mats.waterfallMat
        );
        fall.position.set(side * 12.35, cliffH * 0.5 - 2.0, zA * 0.35);
        fall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        seg.decoGroup.add(fall);

        // Foamy mist cloud at waterfall base
        const mist = new THREE.Mesh(
          new THREE.SphereGeometry(2.4, 10, 8),
          this.scenery.mats.mistMat
        );
        mist.scale.set(0.8, 0.55, 1.4);
        mist.position.set(side * 11.8, -0.8, zA * 0.35);
        seg.decoGroup.add(mist);
      } else if (biome === 'dark_cave') {
        // Glowing cave crystal cluster
        const crystalColor = Math.random() < 0.5 ? 0x3ef2ff : 0xd46bff;
        const crystalMat = new THREE.MeshStandardMaterial({
          color: crystalColor,
          emissive: crystalColor,
          emissiveIntensity: 1.6,
          roughness: 0.18,
          metalness: 0.25,
        });
        for (let k = 0; k < 2; k++) {
          const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.45 - k * 0.14, 2.6 - k * 0.8, 5), crystalMat);
          crystal.position.set(side * (5.6 + k * 0.6), 1.1 - k * 0.25, zA + k * 0.7);
          crystal.rotation.z = side * (-0.25 - k * 0.15);
          seg.decoGroup.add(crystal);
        }

        // Textured stone cavern arch
        if (side === -1) {
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(6.6, 0.95, 7, 14, Math.PI),
            this.scenery.mats.cliffMat
          );
          arch.position.set(0, 0.6, 0);
          seg.decoGroup.add(arch);
        }
      }
    }
  }

  public setForcedBiome(biome: BiomeId | null): void {
    this.forcedBiome = biome;
    if (biome) {
      this.currentBiome = biome;
      for (const seg of this.segments) {
        this.populateSegmentDeco(seg, biome);
      }
    }
  }

  public resetForNewRun(): void {
    for (const o of this.obstacles) this.worldGroup.remove(o.mesh);
    for (const c of this.collectibles) this.worldGroup.remove(c.mesh);
    for (const p of this.powerUps) this.worldGroup.remove(p.mesh);
    this.obstacles = [];
    this.collectibles = [];
    this.powerUps = [];

    this.currentBiome = this.forcedBiome ?? 'tropical_jungle';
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

  public clearObstaclesNear(playerZ: number, radius = 26): void {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (Math.abs(this.obstacles[i].z - playerZ) < radius) {
        this.worldGroup.remove(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
  }

  public spawnBurst(pos: THREE.Vector3, colorHex: number, count = 10): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.burstGeo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.burstParticles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 5.8,
          1.4 + Math.random() * 4.2,
          (Math.random() - 0.5) * 5.8
        ),
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.67,
      });
    }
  }

  public spawnFootDust(pos: THREE.Vector3): void {
    if (this.quality === 'low') return;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd9c7a3,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.burstGeo, mat);
    m.scale.setScalar(1.3);
    m.position.set(pos.x + (Math.random() - 0.5) * 0.25, 0.14, pos.z + 0.2);
    this.scene.add(m);
    this.burstParticles.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.8 + Math.random() * 0.7, 1.4),
      life: 0.32,
      maxLife: 0.32,
    });
  }

  public update(
    dt: number,
    playerZ: number,
    distanceMeters: number,
    speed: number,
    spawnEnabled: boolean
  ): BiomeId {
    this.time += dt;

    // Seamless biome transition every 220 meters
    const targetBiome =
      this.forcedBiome ?? BIOME_ORDER[Math.floor(distanceMeters / 220) % BIOME_ORDER.length];
    this.currentBiome = targetBiome;

    // Smooth sky dome, fog, and cinematic lighting interpolation
    const pal = BIOME_PALETTES[targetBiome];
    const tLerp = Math.min(1, dt * 1.8);
    (this.skyUniforms.uTopColor.value as THREE.Color).lerp(new THREE.Color(pal.skyTop), tLerp);
    (this.skyUniforms.uMidColor.value as THREE.Color).lerp(new THREE.Color(pal.skyMid), tLerp);
    (this.skyUniforms.uHorizonColor.value as THREE.Color).lerp(new THREE.Color(pal.skyHorizon), tLerp);
    this.skyUniforms.uSunIntensity.value += (pal.sunIntensity - (this.skyUniforms.uSunIntensity.value as number)) * tLerp;

    this.fogColor.lerp(new THREE.Color(pal.fog), tLerp);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.fogColor);
      this.scene.fog.near += (pal.fogNear - this.scene.fog.near) * tLerp;
      this.scene.fog.far += (pal.fogFar - this.scene.fog.far) * tLerp;
    }
    this.dirLight.color.lerp(new THREE.Color(pal.dirColor), tLerp);
    this.dirLight.intensity += (pal.dirIntensity - this.dirLight.intensity) * tLerp;
    this.hemiLight.color.lerp(new THREE.Color(pal.hemiSky), tLerp);
    this.hemiLight.groundColor.lerp(new THREE.Color(pal.hemiGround), tLerp);
    this.hemiLight.intensity += (pal.hemiIntensity - this.hemiLight.intensity) * tLerp;

    // Animate scrolling river water
    this.waterTex.offset.y -= dt * 0.65;
    this.waterTex.offset.x += dt * 0.08;

    // Keep sky dome, mountain ranges, and sun rays anchored around player
    this.skyDome.position.set(0, 0, playerZ);
    this.mountainBackdrop.position.z = playerZ;
    this.mountainBackdrop.visible = targetBiome !== 'dark_cave';

    this.sunRays.position.set(0, 0, playerZ);
    this.sunRays.visible = this.quality !== 'low' && pal.showSunRays;

    // Rotate starting artifact when visible
    if (this.artifactGroup.visible) {
      this.artifactGroup.rotation.y += dt * 1.8;
      this.artifactGroup.position.y = 1.2 + Math.sin(this.time * 2.8) * 0.12;
    }
    this.templePlaza.visible = playerZ > -46;

    // Recycle track segments ahead of player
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

    // Spawn obstacles, collectibles, and power-ups ahead of player
    if (spawnEnabled) {
      const difficulty = Math.min(1, distanceMeters / 1200);
      while (this.nextSpawnZ > playerZ - 115) {
        this.spawnPatternAt(this.nextSpawnZ, difficulty);
        const gap = Math.max(12.5, 20.5 - difficulty * 6.5) + Math.random() * 4.5;
        this.nextSpawnZ -= gap;
      }
    }

    // Update animated obstacles & cleanup passed ones
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.type === 'rolling_boulder') {
        o.z += dt * (4.5 + speed * 0.16);
        o.mesh.position.z = o.z;
        o.mesh.children[0].rotation.x += dt * 4.2;
      } else if (o.type === 'swinging_log') {
        const swing = Math.sin(this.time * 2.6 + o.phase) * 2.2;
        o.x = swing;
        o.mesh.position.x = o.x;
        o.mesh.rotation.z = Math.cos(this.time * 2.6 + o.phase) * 0.25;
      } else if (o.type === 'spinning_stone') {
        o.mesh.rotation.y += dt * 3.8;
      } else if (o.type === 'moving_platform') {
        o.x = Math.sin(this.time * 2.0 + o.phase) * 2.3;
        o.mesh.position.x = o.x;
      } else if (o.type === 'collapsing_pillar' && o.z > playerZ - 26) {
        o.mesh.rotation.z = Math.min(0.45, o.mesh.rotation.z + dt * 0.55);
      }

      if (o.z > playerZ + 16) {
        this.worldGroup.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Animate collectibles & cleanup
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

    // Animate power-ups & cleanup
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

    // Update ambient glowing particles (sunlit pollen / fireflies / cave spores)
    const pMat = this.ambientPoints.material as THREE.PointsMaterial;
    pMat.color.setHex(
      targetBiome === 'night_jungle'
        ? 0xd8ff66
        : targetBiome === 'dark_cave'
          ? 0x6ef2ff
          : 0xffe894
    );
    pMat.size = targetBiome === 'night_jungle' || targetBiome === 'dark_cave' ? 0.58 : 0.4;

    const posAttr = this.ambientPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.ambientPositions.length; i += 3) {
      this.ambientPositions[i + 1] += Math.sin(this.time * 1.8 + i) * dt * 0.35;
      if (this.ambientPositions[i + 2] > playerZ + 12) {
        this.ambientPositions[i + 2] = playerZ - 95 - Math.random() * 20;
        this.ambientPositions[i] = (Math.random() - 0.5) * 28;
        this.ambientPositions[i + 1] = 0.6 + Math.random() * 8.0;
      }
    }
    posAttr.needsUpdate = true;

    // Update animated fluttering butterflies
    this.butterflyGroup.visible = this.quality !== 'low' && pal.showButterflies;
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

    // Update drifting falling leaves
    this.leafGroup.visible = this.quality !== 'low' && targetBiome !== 'dark_cave';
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

    // Update burst & footstep dust particles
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

  private spawnPatternAt(z: number, difficulty: number): void {
    const lanes = [-1, 0, 1];
    const safeLane = lanes[Math.floor(Math.random() * 3)];

    const poolBasic: ObstacleType[] = [
      'fallen_tree',
      'rock',
      'wooden_barrier',
      'low_branch',
      'pit',
      'broken_bridge',
    ];
    const poolAdvanced: ObstacleType[] = [
      'rolling_boulder',
      'swinging_log',
      'stone_trap',
      'collapsing_pillar',
      'moving_platform',
      'spinning_stone',
    ];

    const available: ObstacleType[] =
      difficulty > 0.25 ? [...poolBasic, ...poolAdvanced] : [...poolBasic, 'stone_trap', 'rolling_boulder'];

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
      const passableType: ObstacleType = Math.random() < 0.5 ? 'fallen_tree' : 'low_branch';
      this.spawnObstacle(passableType, safeLane, z);
      if (passableType === 'fallen_tree') {
        this.spawnCoinArc(safeLane, z);
      } else {
        this.spawnCoinLine(safeLane, z + 3, 5, 0.55);
      }
    } else {
      const patternRoll = Math.random();
      if (patternRoll < 0.4) {
        this.spawnCoinLine(safeLane, z + 4, 5, 1.0);
      } else if (patternRoll < 0.65) {
        this.spawnCoinZigzag(z + 4);
      } else if (patternRoll < 0.85) {
        this.spawnCoinArc(safeLane, z);
      } else {
        for (const l of lanes) {
          if (!blockedLanes.includes(l)) {
            this.spawnCoinLine(l, z + 2, 3, 1.0);
          }
        }
      }
    }

    const rareRoll = Math.random();
    if (rareRoll < 0.14) {
      this.spawnCollectible('diamond', safeLane, z - 5, 1.35);
    } else if (rareRoll < 0.19) {
      this.spawnCollectible('chest', safeLane, z - 6, 0.65);
    } else if (rareRoll < 0.22) {
      this.spawnCollectible('mystery_box', safeLane, z - 6, 0.9);
    } else if (rareRoll < 0.24) {
      this.spawnCollectible('artifact', safeLane, z - 6, 1.25);
    }

    if (Math.random() < 0.16) {
      const types: PowerUpType[] = ['magnet', 'shield', 'speed', 'double_coins', 'multiplier', 'super_jump'];
      const pType = types[Math.floor(Math.random() * types.length)];
      this.spawnPowerUp(pType, safeLane, z - 8);
    }
  }

  private spawnObstacle(type: ObstacleType, lane: number, z: number): void {
    const x = LANE_POSITIONS[lane + 1];
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    let halfWidth = 0.85;
    let halfDepth = 0.7;
    let minY = 0;
    let maxY = 1.8;
    let actionRequired: 'jump' | 'slide' | 'dodge' = 'dodge';
    let fatal = false;

    if (type === 'fallen_tree') {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 2.25, 10), this.trunkMat);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.45;
      log.castShadow = true;
      g.add(log);
      // Moss & stubby branch detail
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.55, 6), this.trunkMat);
      stub.position.set(0.55, 0.78, 0.1);
      stub.rotation.z = -0.5;
      g.add(stub);
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), this.foliageMat);
      moss.scale.set(1.8, 0.5, 0.9);
      moss.position.set(-0.35, 0.86, 0);
      g.add(moss);
      maxY = 0.92;
      actionRequired = 'jump';
    } else if (type === 'low_branch') {
      for (const sx of [-1.02, 1.02]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.65, 8), this.trunkMat);
        post.position.set(sx, 1.32, 0);
        post.castShadow = true;
        g.add(post);
      }
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 2.38, 10), this.trunkMat);
      branch.rotation.z = Math.PI / 2;
      branch.position.y = 1.62;
      branch.castShadow = true;
      g.add(branch);
      for (const lx of [-0.75, 0, 0.75]) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), this.foliageMat);
        puff.scale.set(1.2, 0.65, 0.95);
        puff.position.set(lx, 2.08, 0);
        g.add(puff);
      }
      minY = 1.15;
      maxY = 2.55;
      actionRequired = 'slide';
    } else if (type === 'wooden_barrier') {
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.05, 0.42), this.woodObsMat);
      board.position.y = 0.55;
      board.castShadow = true;
      g.add(board);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.16, 0.46), this.goldMat);
      stripe.position.y = 0.92;
      g.add(stripe);
      maxY = 1.08;
      actionRequired = 'jump';
    } else if (type === 'rock' || type === 'stone_trap') {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), this.stoneMat);
      rock.position.y = 0.9;
      rock.castShadow = true;
      g.add(rock);
      if (type === 'stone_trap') {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 6), this.goldMat);
        spike.position.y = 1.9;
        g.add(spike);
      } else {
        const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), this.foliageMat);
        moss.scale.set(1.2, 0.4, 1.0);
        moss.position.set(0, 1.68, 0);
        g.add(moss);
      }
      maxY = 2.1;
      actionRequired = 'dodge';
    } else if (type === 'pit' || type === 'broken_bridge') {
      const pit = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.16, 2.8),
        new THREE.MeshBasicMaterial({ color: 0x050b0e })
      );
      pit.position.y = 0.02;
      g.add(pit);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(2.25, 0.18, 0.3),
        type === 'broken_bridge' ? this.woodObsMat : this.stoneMat
      );
      rim.position.set(0, 0.09, 1.4);
      g.add(rim);
      halfDepth = 1.25;
      maxY = 0.35;
      actionRequired = 'jump';
      fatal = true;
    } else if (type === 'rolling_boulder') {
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.94, 1), this.stoneMat);
      ball.position.y = 0.94;
      ball.castShadow = true;
      g.add(ball);
      maxY = 1.85;
      actionRequired = 'dodge';
    } else if (type === 'swinging_log') {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 1.8, 10), this.trunkMat);
      log.position.y = 1.15;
      log.castShadow = true;
      g.add(log);
      maxY = 2.0;
      actionRequired = 'dodge';
    } else if (type === 'collapsing_pillar') {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, 3.2, 8), this.stoneMat);
      col.position.y = 1.6;
      col.castShadow = true;
      g.add(col);
      maxY = 3.2;
      actionRequired = 'dodge';
    } else if (type === 'moving_platform') {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 1.1), this.stoneMat);
      plat.position.y = 0.5;
      plat.castShadow = true;
      g.add(plat);
      maxY = 1.0;
      actionRequired = 'jump';
    } else if (type === 'spinning_stone') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.55), this.stoneMat);
      bar.position.y = 0.85;
      bar.castShadow = true;
      g.add(bar);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.4, 8), this.goldMat);
      hub.position.y = 0.7;
      g.add(hub);
      maxY = 1.3;
      actionRequired = 'jump';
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
      phase: Math.random() * Math.PI * 2,
    });
  }

  private spawnCoinLine(lane: number, startZ: number, count: number, y: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnCollectible('coin', lane, startZ - i * 1.85, y);
    }
  }

  private spawnCoinArc(lane: number, centerZ: number): void {
    for (let i = -2; i <= 2; i++) {
      const arcY = 1.0 + (4 - i * i) * 0.36;
      this.spawnCollectible('coin', lane, centerZ - i * 1.45, arcY);
    }
  }

  private spawnCoinZigzag(startZ: number): void {
    const seq = [-1, 0, 1, 0, -1];
    seq.forEach((l, idx) => {
      this.spawnCollectible('coin', l, startZ - idx * 2.1, 1.0);
    });
  }

  private spawnCollectible(type: CollectibleType, lane: number, z: number, y: number): void {
    const x = LANE_POSITIONS[lane + 1];
    let mesh: THREE.Object3D;

    if (type === 'coin') {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 14), this.goldMat);
      coin.rotation.x = Math.PI / 2;
      mesh = coin;
    } else if (type === 'diamond') {
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), this.diamondMat);
    } else if (type === 'chest') {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.58, 0.6), this.woodObsMat);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.64), this.goldMat);
      trim.position.y = 0.16;
      g.add(box, trim);
      mesh = g;
    } else if (type === 'mystery_box') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.72, 0.72),
        new THREE.MeshStandardMaterial({
          color: 0xb94fff,
          emissive: 0x6b1db8,
          emissiveIntensity: 0.65,
          roughness: 0.25,
        })
      );
      mesh = box;
    } else {
      mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(0.28, 0.09, 28, 6), this.goldMat);
    }

    mesh.position.set(x, y, z);
    this.worldGroup.add(mesh);
    this.collectibles.push({ type, lane, x, y, z, mesh, collected: false, baseY: y });
  }

  private spawnPowerUp(type: PowerUpType, lane: number, z: number): void {
    const x = LANE_POSITIONS[lane + 1];
    const colorMap: Record<PowerUpType, number> = {
      magnet: 0xff4d6d,
      shield: 0x38d9ff,
      speed: 0xff9f1c,
      double_coins: 0xffd95a,
      multiplier: 0xb55cff,
      super_jump: 0x38f288,
    };
    const color = colorMap[type];
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.1,
        roughness: 0.2,
      })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.66, 0.07, 8, 18),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    g.add(core, ring);
    g.position.set(x, 1.3, z);
    this.worldGroup.add(g);
    this.powerUps.push({ type, lane, x, y: 1.3, z, mesh: g, collected: false });
  }
}
