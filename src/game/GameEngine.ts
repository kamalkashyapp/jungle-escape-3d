import * as THREE from 'three';
import { AudioManager } from '../audio';
import { CharacterAnimState, CharacterRig } from '../entities/CharacterRig';
import { GuardianRig } from '../entities/GuardianRig';
import { t } from '../i18n';
import { PlatformStorage } from '../platform';
import {
  ActivePowerUpState,
  BiomeId,
  GraphicsQuality,
  LANE_POSITIONS,
  PowerUpType,
  RunStats,
  ScreenState,
} from '../types';
import { WorldManager } from '../world/WorldManager';

export interface EngineCallbacks {
  onScreenChange: (screen: ScreenState) => void;
  onHudUpdate: () => void;
  onToast: (msg: string) => void;
  onCinematicCaption: (key: string) => void;
  onTutorialStep: (stepIndex: number) => void;
  onGameOver: (stats: RunStats) => void;
}

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly timer = new THREE.Timer();

  public readonly world: WorldManager;
  public readonly playerRig: CharacterRig;
  public readonly guardianRig: GuardianRig;
  private readonly storage: PlatformStorage;
  private readonly audio: AudioManager;
  private readonly callbacks: EngineCallbacks;

  public screen: ScreenState = 'title';
  public stats: RunStats = this.freshStats();
  public activePowerUps = new Map<PowerUpType, ActivePowerUpState>();

  // Camera & Guardian chase framing constants
  private static readonly CAM_FOLLOW_Z = 7.6;
  private static readonly CAM_BASE_Y = 4.35;
  private static readonly CAM_LOOK_Y = 1.55;
  private static readonly CAM_LOOK_Z = -11.0;
  private static readonly CAM_CHASE_FOLLOW_Z = 11.4;
  private static readonly CAM_CHASE_BASE_Y = 5.85;
  private static readonly CAM_CHASE_LOOK_Y = 1.85;
  private static readonly CAM_CHASE_LOOK_Z = -10.0;
  private static readonly CAM_MAX_ABS_X = 2.55;

  private static readonly GUARDIAN_NORMAL_DIST = 11.8;
  private static readonly GUARDIAN_CLOSE_DIST = 5.2;
  private static readonly GUARDIAN_WARN_THRESHOLD = 8.4;
  private static readonly STUMBLE_DANGER_DURATION = 7.0;
  private static readonly STUMBLE_ANIM_DURATION = 0.65;
  private static readonly STUMBLE_SLOW_DURATION = 1.15;

  // Player physics state
  private lane = 0; // -1, 0, 1
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private velY = 0;
  private isJumping = false;
  private isSliding = false;
  private slideTimer = 0;
  private speed = 17;
  private invulnTimer = 0;
  private stumbleTimer = 0;
  private stumbleAnimTimer = 0;
  private stumbleSlowTimer = 0;
  private stumbleCount = 0;
  private guardianDist = GameEngine.GUARDIAN_NORMAL_DIST;
  private guardianChaseBlend = 0;
  private guardianChaseSide: -1 | 1 = -1;
  private guardianCurrentX = 0;
  private guardianBlockingCamera = false;
  private footstepTimer = 0;
  private slowMoTimer = 0;
  private cameraShake = 0;
  private readonly tmpGuardianBox = new THREE.Box3();
  private readonly tmpCamToPlayer = new THREE.Line3();
  private readonly tmpClosestPt = new THREE.Vector3();
  private readonly tmpBoxClosestPt = new THREE.Vector3();
  private readonly tmpProjVec = new THREE.Vector3();

  public get isGuardianClosingIn(): boolean {
    return (
      this.screen === 'playing' &&
      (this.stumbleCount > 0 || this.guardianDist < GameEngine.GUARDIAN_WARN_THRESHOLD)
    );
  }

  // Cinematic & Tutorial
  private cinematicTime = 0;
  private lastCinBeat = -1;
  public tutorialActive = false;
  public tutorialStep = 0; // 0:left, 1:right, 2:jump, 3:slide, 4:done

  // Touch & Gamepad
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;
  private lastGamepadAxis = 0;
  private lastGamepadJump = false;
  private lastGamepadSlide = false;

  private rafId = 0;
  private lastBiome: BiomeId = 'tropical_jungle';
  private hudThrottle = 0;

  constructor(
    canvas: HTMLCanvasElement,
    storage: PlatformStorage,
    audio: AudioManager,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    this.storage = storage;
    this.audio = audio;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x9bd6be, 30, 132);

    this.camera = new THREE.PerspectiveCamera(62, 1, 0.2, 240);

    this.hemiLight = new THREE.HemisphereLight(0x9ce8ff, 0x2d5e2e, 1.5);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffe8b3, 3.1);
    this.dirLight.position.set(18, 23, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 75;
    this.dirLight.shadow.camera.left = -20;
    this.dirLight.shadow.camera.right = 20;
    this.dirLight.shadow.camera.top = 20;
    this.dirLight.shadow.camera.bottom = -20;
    this.dirLight.shadow.bias = -0.0005;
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

  private freshStats(): RunStats {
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
      completedMissionsThisRun: [],
    };
  }

  public applyGraphicsQuality(q: GraphicsQuality): void {
    const dpr = window.devicePixelRatio || 1;
    if (q === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1));
      this.renderer.shadowMap.enabled = false;
    } else if (q === 'medium') {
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

  public syncCharacterModel(): void {
    this.playerRig.applyCharacter(this.storage.data.equippedCharacter);
  }

  private setupTitlePose(): void {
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

  public startRun(skipIntro = false): void {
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
    this.guardianDist = GameEngine.GUARDIAN_NORMAL_DIST;
    this.guardianChaseBlend = 0;
    this.guardianChaseSide = -1;
    this.guardianCurrentX = 0;
    this.guardianBlockingCamera = false;
    this.slowMoTimer = 0;
    this.cameraShake = 0;
    this.lastBiome = 'tropical_jungle';
    this.world.resetForNewRun();
    this.guardianRig.setOpacity(1);

    const playCinematic = !skipIntro && !this.storage.data.cinematicSeen;
    if (playCinematic) {
      this.screen = 'cinematic';
      this.cinematicTime = 0;
      this.lastCinBeat = -1;
      this.playerRig.root.rotation.set(0, 0, 0);
      this.playerRig.root.position.set(0, 0, 1.5);
      this.playerRig.root.visible = true;
      this.guardianRig.root.position.set(0, 0, -11.5);
      this.guardianRig.root.rotation.y = Math.PI;
      this.syncDebugState();
      this.callbacks.onScreenChange('cinematic');
    } else {
      this.enterActiveGameplay();
    }
  }

  public skipCinematic(): void {
    if (this.screen !== 'cinematic') return;
    this.storage.data.cinematicSeen = true;
    this.storage.save();
    this.enterActiveGameplay();
  }

  private snapGameplayCamera(): void {
    const camX = Math.max(
      -GameEngine.CAM_MAX_ABS_X,
      Math.min(GameEngine.CAM_MAX_ABS_X, this.playerX * 0.62)
    );
    const camY = GameEngine.CAM_BASE_Y + this.playerY * 0.42;
    const camZ = this.playerZ + GameEngine.CAM_FOLLOW_Z;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.playerX * 0.52, GameEngine.CAM_LOOK_Y + this.playerY * 0.28, this.playerZ + GameEngine.CAM_LOOK_Z);
  }

  private enterActiveGameplay(): void {
    this.storage.data.cinematicSeen = true;
    this.world.artifactGroup.visible = false;
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.visible = true;
    this.guardianDist = GameEngine.GUARDIAN_NORMAL_DIST;
    this.guardianChaseBlend = 0;
    this.guardianChaseSide = -1;
    this.guardianCurrentX = 0;
    this.guardianRig.root.rotation.y = 0;
    this.guardianRig.root.position.set(0, 0, this.playerZ + this.guardianDist);
    this.guardianRig.setOpacity(1);
    this.guardianBlockingCamera = false;
    this.snapGameplayCamera();

    // Starting speed boost upgrade
    const boostLvl = this.storage.data.upgrades.start_boost ?? 0;
    if (boostLvl > 0) {
      this.activatePowerUp('speed', 2.5 + boostLvl * 1.2);
    }

    this.tutorialActive = !this.storage.data.tutorialCompleted;
    this.tutorialStep = 0;
    if (this.tutorialActive) {
      this.callbacks.onTutorialStep(0);
    }

    this.screen = 'playing';
    this.syncDebugState();
    this.callbacks.onScreenChange('playing');
    this.callbacks.onHudUpdate();
  }

  public skipTutorial(): void {
    this.tutorialActive = false;
    this.storage.data.tutorialCompleted = true;
    this.storage.save();
    this.callbacks.onTutorialStep(-1);
  }

  public pause(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.syncDebugState();
    this.callbacks.onScreenChange('paused');
  }

  public resume(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    this.syncDebugState();
    this.callbacks.onScreenChange('playing');
  }

  public returnToMenu(): void {
    this.screen = 'title';
    this.tutorialActive = false;
    this.setupTitlePose();
    this.syncDebugState();
    this.callbacks.onScreenChange('title');
  }

  public reviveWithDiamonds(): boolean {
    if (this.screen !== 'gameover' || this.stats.revivedUsed) return false;
    if (this.storage.data.diamonds < 5) return false;
    this.storage.data.diamonds -= 5;
    this.storage.save();

    this.stats.revivedUsed = true;
    this.stumbleCount = 0;
    this.stumbleTimer = 0;
    this.stumbleAnimTimer = 0;
    this.stumbleSlowTimer = 0;
    this.guardianDist = GameEngine.GUARDIAN_NORMAL_DIST;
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
    this.screen = 'playing';
    this.syncDebugState();
    this.callbacks.onScreenChange('playing');
    this.callbacks.onHudUpdate();
    return true;
  }

  // Controls
  public moveLeft(): void {
    if (this.screen !== 'playing') return;
    if (this.lane > -1) {
      this.lane--;
      this.audio.playLaneSwitch();
      if (this.tutorialActive && this.tutorialStep === 0) this.advanceTutorial();
    }
  }

  public moveRight(): void {
    if (this.screen !== 'playing') return;
    if (this.lane < 1) {
      this.lane++;
      this.audio.playLaneSwitch();
      if (this.tutorialActive && this.tutorialStep === 1) this.advanceTutorial();
    }
  }

  public jump(): void {
    if (this.screen !== 'playing') return;
    if (!this.isJumping) {
      this.isJumping = true;
      this.isSliding = false;
      this.slideTimer = 0;
      const superJump = this.activePowerUps.has('super_jump');
      this.velY = superJump ? 15.8 : 12.2;
      this.audio.playJump(superJump);
      if (this.tutorialActive && this.tutorialStep === 2) this.advanceTutorial();
    }
  }

  public slide(): void {
    if (this.screen !== 'playing') return;
    if (this.isJumping) {
      // Fast-fall slam into slide
      this.velY = -22;
    }
    this.isSliding = true;
    this.slideTimer = 0.68;
    this.audio.playSlide();
    if (this.tutorialActive && this.tutorialStep === 3) this.advanceTutorial();
  }

  private advanceTutorial(): void {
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

  public activatePowerUp(type: PowerUpType, customDuration?: number): void {
    const upg = this.storage.data.upgrades;
    let duration = customDuration ?? 12;
    let hitsRemaining: number | undefined;

    if (type === 'magnet') duration = customDuration ?? 15 + upg.magnet_duration * 2.5;
    else if (type === 'shield') {
      duration = customDuration ?? 18 + upg.shield_strength * 3;
      hitsRemaining = 1 + Math.floor(upg.shield_strength / 2);
    } else if (type === 'speed') duration = customDuration ?? 6.5;
    else if (type === 'double_coins') duration = customDuration ?? 20 + upg.double_coin_duration * 3;
    else if (type === 'multiplier') duration = customDuration ?? 15 + upg.multiplier_duration * 3;
    else if (type === 'super_jump') duration = customDuration ?? 14;

    this.activePowerUps.set(type, { type, remaining: duration, duration, hitsRemaining });
    this.stats.powerUpsUsed++;
    this.checkMission('m_powerups_3', 1, true);
    this.playerRig.triggerPowerUpPulse();
    this.audio.playPowerUp();
    this.callbacks.onToast(`${t('pu_' + type)}!`);
    this.callbacks.onHudUpdate();
  }

  private checkMission(id: string, val: number, additive: boolean): void {
    const newlyCompleted = this.storage.updateMission(id, val, additive);
    if (newlyCompleted) {
      this.stats.completedMissionsThisRun.push(id);
      this.callbacks.onToast(`${t('mission_done')} ${t(id)}`);
      this.audio.playChest();
    }
  }

  public stepFixed(dt: number): void {
    this.audio.updateAmbience(dt, this.screen === 'playing');

    if (this.screen === 'title') {
      this.world.update(dt, 0, 0, 0, false);
      this.playerRig.update(dt, 'idle');
      this.guardianRig.update(dt, 'idle');
      // Subtle cinematic orbit on main menu
      const tNow = performance.now() * 0.0004;
      this.camera.position.set(Math.sin(tNow) * 1.4, 2.35, 5.2);
      this.camera.lookAt(0, 1.4, -3.5);
      return;
    }

    if (this.screen === 'cinematic') {
      this.updateCinematic(dt);
      return;
    }

    if (this.screen === 'paused') {
      return;
    }

    if (this.screen === 'gameover') {
      this.playerRig.update(dt, 'fall');
      // Dramatic game-over catch: guardian surges to Alex at full opacity and lunges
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
      this.guardianRig.update(dt, 'lunge');

      // Cinematic 3/4 side-front angle framing both fallen player and towering lunging guardian
      const goCamSide = this.playerX > 0 ? -1 : 1;
      const goCamTargetX = Math.max(-4.2, Math.min(4.2, this.playerX + goCamSide * 3.6));
      const goCamLerp = 1 - Math.exp(-3.4 * dt);
      this.camera.position.x += (goCamTargetX - this.camera.position.x) * goCamLerp;
      this.camera.position.y += (3.05 - this.camera.position.y) * goCamLerp;
      this.camera.position.z += (this.playerZ - 3.6 - this.camera.position.z) * goCamLerp;
      this.camera.lookAt(this.playerX, 1.85, this.playerZ + 1.1);
      return;
    }

    // Active Gameplay ('playing')
    this.pollGamepad();

    // Slow-mo snap on near-miss
    let simDt = dt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      simDt = dt * 0.45;
    }

    // Invulnerability, stumble animation, temporary slowdown, and chase recovery timers
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.stumbleAnimTimer > 0) this.stumbleAnimTimer = Math.max(0, this.stumbleAnimTimer - dt);
    if (this.stumbleSlowTimer > 0) this.stumbleSlowTimer = Math.max(0, this.stumbleSlowTimer - dt);
    if (this.stumbleTimer > 0) {
      this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
      if (this.stumbleTimer === 0 && this.stumbleCount > 0) {
        this.stumbleCount = 0;
      }
    }

    // Gradually scale speed with distance, with brief slowdown during stumble recovery
    const baseSpeed = Math.min(36, 17.5 + this.stats.distance * 0.011);
    const boostMult = this.activePowerUps.has('speed') ? 1.55 : 1.0;
    const stumbleSlowMult =
      this.stumbleSlowTimer > 0
        ? 0.68 + 0.32 * (1 - this.stumbleSlowTimer / GameEngine.STUMBLE_SLOW_DURATION)
        : 1.0;
    this.speed = baseSpeed * boostMult * stumbleSlowMult;

    const dz = this.speed * simDt;
    this.playerZ -= dz;
    this.stats.distance += dz * 0.72;
    this.stats.survivalSeconds += simDt;

    const scoreMult = (this.activePowerUps.has('multiplier') ? 2 : 1) * Math.min(5, this.stats.combo);
    this.stats.score += dz * 1.6 * scoreMult;

    // Update timed missions
    this.checkMission('m_dist_500', Math.floor(this.stats.distance), false);
    this.checkMission('m_survive_180', Math.floor(this.stats.survivalSeconds), false);
    this.checkMission('m_score_10000', Math.floor(this.stats.score), false);

    // Lateral lane movement
    const targetX = LANE_POSITIONS[this.lane + 1];
    const prevX = this.playerX;
    this.playerX += (targetX - this.playerX) * Math.min(1, simDt * 16);
    const latVel = (this.playerX - prevX) / Math.max(0.001, simDt);

    // Jump & gravity
    if (this.isJumping) {
      this.playerY += this.velY * simDt;
      this.velY -= 32 * simDt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velY = 0;
        this.isJumping = false;
      }
    }

    // Slide timer
    if (this.isSliding) {
      this.slideTimer -= simDt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }

    // Guardian chase distance & dynamic camera framing:
    // - Normal running: guardian stays at a safe chase distance behind the player.
    // - First collision: guardian visibly approaches from behind while camera rises & pulls back
    //   so both Alex and the guardian (tucked toward the lower-left or lower-right edge) stay clearly visible.
    // - Recovery: guardian gradually falls behind and camera eases back to normal framing.
    const recoveryProgress =
      this.stumbleCount > 0 ? 1 - Math.min(1, this.stumbleTimer / GameEngine.STUMBLE_DANGER_DURATION) : 1;
    const targetGuardianDist =
      this.stumbleCount > 0
        ? GameEngine.GUARDIAN_CLOSE_DIST +
          (GameEngine.GUARDIAN_NORMAL_DIST - GameEngine.GUARDIAN_CLOSE_DIST) * (recoveryProgress * 0.35)
        : GameEngine.GUARDIAN_NORMAL_DIST;
    const distRate = this.stumbleCount > 0 ? 4.4 : 2.1;
    this.guardianDist += (targetGuardianDist - this.guardianDist) * Math.min(1, dt * distRate);

    const rawChaseFactor = Math.max(
      0,
      Math.min(
        1,
        (GameEngine.GUARDIAN_NORMAL_DIST - this.guardianDist) /
          (GameEngine.GUARDIAN_NORMAL_DIST - GameEngine.GUARDIAN_CLOSE_DIST)
      )
    );
    const targetChaseBlend = this.stumbleCount > 0 ? Math.max(0.85, rawChaseFactor) : rawChaseFactor;
    this.guardianChaseBlend += (targetChaseBlend - this.guardianChaseBlend) * Math.min(1, dt * 4.8);
    const smoothChase =
      this.guardianChaseBlend * this.guardianChaseBlend * (3 - 2 * this.guardianChaseBlend);

    // Dynamic camera follow distance, height, and look angle
    const dynCamFollowZ = THREE.MathUtils.lerp(
      GameEngine.CAM_FOLLOW_Z,
      GameEngine.CAM_CHASE_FOLLOW_Z,
      smoothChase
    );
    const dynCamBaseY = THREE.MathUtils.lerp(
      GameEngine.CAM_BASE_Y,
      GameEngine.CAM_CHASE_BASE_Y,
      smoothChase
    );
    const dynCamLookY = THREE.MathUtils.lerp(
      GameEngine.CAM_LOOK_Y,
      GameEngine.CAM_CHASE_LOOK_Y,
      smoothChase
    );
    const dynCamLookZ = THREE.MathUtils.lerp(
      GameEngine.CAM_LOOK_Z,
      GameEngine.CAM_CHASE_LOOK_Z,
      smoothChase
    );

    const camTargetX = Math.max(
      -GameEngine.CAM_MAX_ABS_X,
      Math.min(GameEngine.CAM_MAX_ABS_X, this.playerX * 0.62)
    );
    const camTargetZ = this.playerZ + dynCamFollowZ;

    // Position the guardian slightly toward the lower-left or lower-right edge during close chase
    // (on the opposite side of the player's current lane) so it never covers Alex or the running lanes.
    if (this.playerX > 0.5) {
      this.guardianChaseSide = -1;
    } else if (this.playerX < -0.5) {
      this.guardianChaseSide = 1;
    }

    const guardianZ = this.playerZ + this.guardianDist;
    const depthFromCam = Math.max(2.8, camTargetZ - guardianZ);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const frustumHalfW = depthFromCam * Math.tan(vFovRad * 0.5) * this.camera.aspect;
    const isPortrait = this.camera.aspect < 1;
    const edgeOffset = THREE.MathUtils.clamp(
      frustumHalfW * (isPortrait ? 0.64 : 0.56),
      isPortrait ? 1.55 : 2.95,
      4.15
    );
    const chaseTargetX = camTargetX + this.guardianChaseSide * edgeOffset;
    const normalTargetX = this.playerX * 0.6;
    const targetGuardianX = THREE.MathUtils.lerp(normalTargetX, chaseTargetX, smoothChase);
    this.guardianCurrentX += (targetGuardianX - this.guardianCurrentX) * Math.min(1, dt * 6.5);

    this.guardianRig.root.position.set(this.guardianCurrentX, 0, guardianZ);

    // Slightly angle guardian & head inward toward Alex so glowing eyes and menacing stance read clearly
    const aimAngle = Math.atan2(
      -(this.playerX - this.guardianCurrentX),
      -(this.playerZ - guardianZ)
    );
    const clampedBodyYaw = THREE.MathUtils.clamp(aimAngle * 0.55, -0.32, 0.32) * smoothChase;
    const headTurnY = THREE.MathUtils.clamp(aimAngle * 0.45, -0.38, 0.38) * smoothChase;
    this.guardianRig.root.rotation.y = clampedBodyYaw;

    this.guardianRig.update(
      simDt,
      'chase',
      (footSide) => {
        if (this.stumbleCount > 0 || this.guardianDist < 9.5) {
          this.audio.playGuardianStomp();
          this.addCameraShake(0.07 + smoothChase * 0.08);
          this.world.spawnBurst(
            new THREE.Vector3(
              this.guardianCurrentX + footSide * 0.78,
              0.25,
              guardianZ - 0.15
            ),
            0xb8a682,
            7
          );
        }
      },
      headTurnY
    );

    // Update power-up timers
    for (const [key, pu] of this.activePowerUps.entries()) {
      pu.remaining -= dt;
      if (pu.remaining <= 0) {
        this.activePowerUps.delete(key);
      }
    }

    // Update player rig & footsteps (player always remains visible during active gameplay)
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    const animState: CharacterAnimState = this.stumbleAnimTimer > 0
      ? 'stumble'
      : this.isJumping
        ? 'jump'
        : this.isSliding
          ? 'slide'
          : this.activePowerUps.has('speed')
            ? 'sprint'
            : 'run';
    this.playerRig.update(simDt, animState, Math.max(0.75, this.speed / 18), latVel);
    this.playerRig.setEffects(this.activePowerUps.has('shield'), this.activePowerUps.size > 0);

    if (!this.isJumping && !this.isSliding) {
      this.footstepTimer -= simDt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = Math.max(0.16, 0.34 - (this.speed - 17) * 0.008);
        this.audio.playFootstep();
        this.world.spawnFootDust(this.playerRig.root.position);
      }
    } else if (this.isSliding && Math.random() < 0.35) {
      this.world.spawnFootDust(this.playerRig.root.position);
    }

    // Update world & biome transition notification
    const biome = this.world.update(simDt, this.playerZ, this.stats.distance, this.speed, !this.tutorialActive || this.tutorialStep >= 2);
    if (biome !== this.lastBiome) {
      this.lastBiome = biome;
      this.callbacks.onToast(t('biome_' + biome));
    }

    // Collisions with obstacles, collectibles, and power-ups
    this.checkCollisions(simDt);

    // Light follows player for crisp dynamic shadows
    this.dirLight.position.set(this.playerX + 18, 23, this.playerZ + 12);
    this.dirLight.target.position.set(this.playerX, 0, this.playerZ - 10);

    // Smooth third-person camera with stable FOV (no sudden zoom on stumble), dynamic chase elevation, and occlusion guard
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
    const shakeAmp = this.storage.data.settings.cameraShake ? this.cameraShake : 0;
    const sx = (Math.random() - 0.5) * shakeAmp;
    const sy = (Math.random() - 0.5) * shakeAmp;

    // Compute FOV from baseSpeed (not stumble slowdown) so obstacle collisions never trigger sudden zooms
    const baseFov = window.innerWidth < window.innerHeight ? 74 : 62;
    const speedFovBoost = Math.min(6, Math.max(0, (baseSpeed - 17.5) * 0.32)) + (this.activePowerUps.has('speed') ? 4.5 : 0);
    const desiredFov = baseFov + speedFovBoost;
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov += (desiredFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }

    const runBob = !this.isJumping && !this.isSliding ? Math.sin(this.stats.survivalSeconds * 11) * 0.04 : 0;
    const camTargetY = Math.max(3.4, dynCamBaseY + this.playerY * 0.42 + runBob);
    const camTrackAlpha = 1 - Math.exp(-9.5 * dt);
    const nextCamX = Math.max(
      -GameEngine.CAM_MAX_ABS_X,
      Math.min(GameEngine.CAM_MAX_ABS_X, this.camera.position.x + (camTargetX - this.camera.position.x) * camTrackAlpha + sx)
    );
    const nextCamY = Math.max(
      3.3,
      this.camera.position.y + (camTargetY - this.camera.position.y) * camTrackAlpha + sy
    );
    this.camera.position.set(nextCamX, nextCamY, camTargetZ);
    this.camera.lookAt(this.playerX * 0.52, dynCamLookY + this.playerY * 0.28, this.playerZ + dynCamLookZ);
    // Subtle banking roll into lane switches without interfering with aim or readability
    this.camera.rotation.z += Math.max(-0.04, Math.min(0.04, -latVel * 0.0035));

    // Automatic camera collision & occlusion detection (guardian + passed obstacles)
    this.enforceCameraOcclusion(dt);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.callbacks.onHudUpdate();
    }
  }

  private enforceCameraOcclusion(dt: number): void {
    const camPos = this.camera.position;
    this.tmpCamToPlayer.start.copy(camPos);
    this.tmpCamToPlayer.end.set(this.playerX, this.playerY + 1.0, this.playerZ);

    // 1. Guardian occlusion check:
    // Use temporary partial transparency ONLY when the guardian's core body actually clips the camera
    // lens or crosses directly between the camera and player; restore full opacity immediately when clear.
    const gPos = this.guardianRig.root.position;
    this.guardianRig.getCoreBounds(this.tmpGuardianBox);

    const clippingCameraLens =
      Math.abs(gPos.z - camPos.z) < 1.55 && Math.abs(gPos.x - camPos.x) < 1.9;

    const betweenCamAndPlayerZ = gPos.z < camPos.z - 0.5 && gPos.z > this.playerZ + 0.4;
    this.tmpCamToPlayer.closestPointToPoint(gPos, true, this.tmpClosestPt);
    this.tmpGuardianBox.clampPoint(this.tmpClosestPt, this.tmpBoxClosestPt);
    const distToSightline = this.tmpClosestPt.distanceTo(this.tmpBoxClosestPt);
    const obstructingPlayerSightline = betweenCamAndPlayerZ && distToSightline < 0.45;

    const isObstructing = clippingCameraLens || obstructingPlayerSightline;
    this.guardianBlockingCamera = isObstructing;

    if (isObstructing) {
      const targetOpacity = 0.35;
      const nextOpacity =
        this.guardianRig.getOpacity() +
        (targetOpacity - this.guardianRig.getOpacity()) * Math.min(1, dt * 18);
      this.guardianRig.setOpacity(nextOpacity);
    } else {
      // Restore full opacity immediately when the obstruction ends
      this.guardianRig.setOpacity(1.0);
    }

    // 2. Passed obstacles camera clipping & occlusion protection:
    // Hide any already-passed obstacle that enters the camera-to-player corridor or clips near the camera lens.
    for (const o of this.world.obstacles) {
      if (o.z <= this.playerZ + 0.55) {
        if (!o.mesh.visible) o.mesh.visible = true;
        continue;
      }
      const inCameraClipZone =
        o.z > camPos.z - 2.4 &&
        o.z < camPos.z + 1.8 &&
        Math.abs(o.x - camPos.x) < o.halfWidth + 1.85;
      const betweenCamAndPlayer =
        o.z > this.playerZ + 0.55 &&
        o.z <= camPos.z + 0.5 &&
        o.maxY > 1.35 &&
        Math.abs(o.x - (this.playerX * 0.55 + camPos.x * 0.45)) < o.halfWidth + 1.25;
      o.mesh.visible = !(inCameraClipZone || betweenCamAndPlayer);
    }
  }

  private updateCinematic(dt: number): void {
    this.cinematicTime += dt;
    this.world.update(dt, 0, 0, 0, false);

    // 6-scene opening sequence (~5.6 seconds total, skippable anytime)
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
      // Flyover approaching temple
      const p = ct / 1.8;
      this.camera.position.set(Math.sin(p * 1.4) * 5, 9 - p * 5.8, 18 - p * 12);
      this.camera.lookAt(0, 1.6, -4);
      this.playerRig.update(dt, 'idle');
      this.guardianRig.update(dt, 'idle');
    } else if (ct < 3.6) {
      // Alex approaches & grabs golden artifact
      const p = (ct - 1.8) / 1.8;
      this.playerRig.root.position.set(0, 0, 1.5 - p * 3.8);
      this.playerRig.update(dt, p < 0.6 ? 'run' : 'victory');
      this.camera.position.set(2.8 - p * 1.2, 2.3, 1.8 - p * 2.2);
      this.camera.lookAt(0, 1.4, -3.2);
      this.guardianRig.update(dt, 'idle');
    } else if (ct < 4.8) {
      // Stone Guardian awakens behind temple arch
      const p = (ct - 3.6) / 1.2;
      this.guardianRig.root.position.set(0, 0, -11 + p * 3.5);
      this.guardianRig.update(dt, 'awaken');
      this.playerRig.update(dt, 'stumble');
      this.camera.position.set(0, 2.6, 1.5);
      this.camera.lookAt(0, 2.4, -9);
    } else if (ct < 5.7) {
      // Smooth transition to third-person chase camera
      const p = (ct - 4.8) / 0.9;
      this.playerRig.root.position.set(0, 0, -2.3 * (1 - p));
      this.playerRig.update(dt, 'sprint');
      this.guardianRig.root.position.set(0, 0, GameEngine.GUARDIAN_NORMAL_DIST);
      this.guardianRig.root.rotation.y = 0;
      this.guardianRig.update(dt, 'chase');
      this.camera.position.lerp(
        new THREE.Vector3(0, GameEngine.CAM_BASE_Y, GameEngine.CAM_FOLLOW_Z),
        Math.min(1, dt * 8)
      );
      this.camera.lookAt(0, 1.55, -11);
    } else {
      this.enterActiveGameplay();
    }
  }

  private checkCollisions(dt: number): void {
    const playerHeight = this.isSliding ? 0.85 : 1.75;
    const playerMinY = this.playerY;
    const playerMaxY = this.playerY + playerHeight;
    const playerHalfW = 0.42;

    // 1. Collectibles (with Magnet attraction)
    const hasMagnet = this.activePowerUps.has('magnet');
    const doubleCoins = this.activePowerUps.has('double_coins');
    for (const c of this.world.collectibles) {
      if (c.collected) continue;
      if (hasMagnet && c.type === 'coin') {
        const dx = this.playerX - c.x;
        const dz = this.playerZ - c.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < 110) {
          c.x += dx * Math.min(1, dt * 11);
          c.z += dz * Math.min(1, dt * 11);
          c.baseY += (this.playerY + 1.0 - c.baseY) * Math.min(1, dt * 11);
          c.mesh.position.set(c.x, c.baseY, c.z);
        }
      }

      if (
        Math.abs(c.x - this.playerX) < 0.95 &&
        Math.abs(c.z - this.playerZ) < 1.15 &&
        Math.abs(c.baseY - (this.playerY + 0.9)) < 1.25
      ) {
        c.collected = true;
        if (c.type === 'coin') {
          const gain = doubleCoins ? 2 : 1;
          this.stats.coins += gain;
          this.stats.score += 15 * gain;
          this.audio.playCoin(this.stats.coins);
          this.world.spawnBurst(c.mesh.position, 0xffd95a, 5);
          this.checkMission('m_coins_100', gain, true);
        } else if (c.type === 'diamond') {
          this.stats.diamonds += 1;
          this.stats.score += 150;
          this.audio.playDiamond();
          this.world.spawnBurst(c.mesh.position, 0x4fd6ff, 10);
          this.checkMission('m_diamonds_5', 1, true);
        } else if (c.type === 'chest') {
          const bonus = doubleCoins ? 50 : 25;
          this.stats.coins += bonus;
          this.stats.score += 300;
          this.audio.playChest();
          this.world.spawnBurst(c.mesh.position, 0xffd245, 14);
          this.callbacks.onToast(`+${bonus} 🪙!`);
          this.checkMission('m_coins_100', bonus, true);
        } else if (c.type === 'artifact') {
          this.stats.score += 500;
          this.stats.diamonds += 1;
          this.audio.playChest();
          this.world.spawnBurst(c.mesh.position, 0xffe066, 14);
          this.callbacks.onToast('+500 ✨ +1 💎!');
        } else if (c.type === 'mystery_box') {
          const types: PowerUpType[] = ['magnet', 'shield', 'speed', 'double_coins', 'multiplier', 'super_jump'];
          this.activatePowerUp(types[Math.floor(Math.random() * types.length)]);
          this.world.spawnBurst(c.mesh.position, 0xc76bff, 12);
        }
      }
    }

    // 2. Power-Ups
    for (const p of this.world.powerUps) {
      if (p.collected) continue;
      if (Math.abs(p.x - this.playerX) < 1.1 && Math.abs(p.z - this.playerZ) < 1.3) {
        p.collected = true;
        this.activatePowerUp(p.type);
        this.world.spawnBurst(p.mesh.position, 0x42f59b, 12);
      }
    }

    // 3. Obstacles & Near-Miss detection
    for (const o of this.world.obstacles) {
      const dz = Math.abs(o.z - this.playerZ);
      const dx = Math.abs(o.x - this.playerX);

      // Award avoided obstacle & mission progress once passed cleanly
      if (!o.passed && o.z > this.playerZ + 1.2) {
        o.passed = true;
        this.stats.obstaclesAvoided++;
        this.stats.score += 25;
        if (this.stumbleCount > 0) {
          // Gradually restore normal guardian chase distance after successful obstacle dodges
          this.stumbleTimer = Math.max(0, this.stumbleTimer - 1.6);
          if (this.stumbleTimer <= 0) {
            this.stumbleCount = 0;
          }
        }
        if (o.actionRequired === 'jump' && this.isJumping) {
          this.stats.jumpsOver++;
          this.checkMission('m_jump_20', 1, true);
        } else if (o.actionRequired === 'slide' && this.isSliding) {
          this.stats.slidesUnder++;
          this.checkMission('m_slide_10', 1, true);
        }
      }

      if (dz < o.halfDepth + 0.45) {
        const overlapX = dx < o.halfWidth + playerHalfW;
        const overlapY = playerMaxY > o.minY + 0.08 && playerMinY < o.maxY - 0.08;

        if (overlapX && overlapY) {
          this.handleObstacleHit(o);
          return;
        }

        // Near-miss / close-call bonus when narrowly dodging!
        if (!o.nearMissAwarded && dz < 0.7 && dx < o.halfWidth + playerHalfW + 0.95 && !overlapX) {
          o.nearMissAwarded = true;
          this.triggerNearMiss();
        }
      }
    }
  }

  private triggerNearMiss(): void {
    this.stats.nearMisses++;
    this.stats.combo = Math.min(5, this.stats.combo + 1);
    const bonus = 100 * this.stats.combo;
    this.stats.score += bonus;
    this.slowMoTimer = 0.16;
    this.audio.playNearMiss();
    this.world.spawnBurst(new THREE.Vector3(this.playerX, 0.4, this.playerZ), 0xffe49c, 8);
    this.callbacks.onToast(`${t('near_miss')}${bonus} (${this.stats.combo}x)`);
  }

  private handleObstacleHit(o: { fatal: boolean; mesh: THREE.Group; z: number; passed?: boolean }): void {
    if (this.invulnTimer > 0) return;

    // Speed Booster smashes safely through obstacles
    if (this.activePowerUps.has('speed')) {
      this.world.spawnBurst(o.mesh.position, 0xffa838, 12);
      o.z = this.playerZ + 25;
      o.passed = true;
      this.addCameraShake(0.18);
      this.audio.playStumble();
      return;
    }

    // Protective Shield absorbs hit
    const shield = this.activePowerUps.get('shield');
    if (shield) {
      shield.hitsRemaining = (shield.hitsRemaining ?? 1) - 1;
      if (shield.hitsRemaining <= 0) {
        this.activePowerUps.delete('shield');
      }
      o.passed = true;
      this.invulnTimer = 1.4;
      this.audio.playShieldBreak();
      this.world.spawnBurst(this.playerRig.root.position, 0x38d9ff, 14);
      this.addCameraShake(0.22);
      this.callbacks.onToast(t('shield_saved'));
      this.callbacks.onHudUpdate();
      return;
    }

    // Fatal pit or second stumble while Guardian is close -> Game Over
    this.stats.combo = 1;
    o.passed = true;
    if (o.fatal || this.stumbleCount >= 1) {
      this.triggerGameOver();
    } else {
      this.applyStumble();
    }
  }

  public triggerStumble(): void {
    if (this.screen !== 'playing') return;
    if (this.stumbleCount >= 1) {
      this.triggerGameOver();
    } else {
      this.applyStumble();
    }
  }

  private applyStumble(): void {
    // First stumble: brief stumble animation, temporary speed dip, guardian visibly approaches from behind
    this.stumbleCount = 1;
    this.stumbleTimer = GameEngine.STUMBLE_DANGER_DURATION;
    this.stumbleAnimTimer = GameEngine.STUMBLE_ANIM_DURATION;
    this.stumbleSlowTimer = GameEngine.STUMBLE_SLOW_DURATION;
    this.invulnTimer = 1.15;
    this.guardianDist = Math.min(this.guardianDist, 8.2);
    this.world.spawnBurst(this.playerRig.root.position, 0xd9c296, 8);
    this.audio.playStumble();
    this.audio.playGuardianStomp();
    this.addCameraShake(0.22);
    this.callbacks.onHudUpdate();
  }

  public triggerGameOver(): void {
    if (this.screen === 'gameover') return;
    this.screen = 'gameover';
    this.tutorialActive = false;
    this.guardianRig.setOpacity(1);
    this.guardianRig.root.visible = true;
    this.audio.playStumble();
    this.audio.playGameOver();
    this.addCameraShake(0.35);

    // Bank earned coins & diamonds into persistent save
    this.storage.data.coins += this.stats.coins;
    this.storage.data.diamonds += this.stats.diamonds;
    const isNewRecord = this.storage.recordRun({
      score: Math.floor(this.stats.score),
      distance: Math.floor(this.stats.distance),
      coins: this.stats.coins,
      character: this.storage.data.equippedCharacter,
      date: this.storage.getTodayStr(),
    });
    this.stats.isNewRecord = isNewRecord;
    this.syncDebugState();

    this.callbacks.onScreenChange('gameover');
    this.callbacks.onGameOver({ ...this.stats });
  }

  private addCameraShake(amount: number): void {
    this.cameraShake = Math.min(0.65, this.cameraShake + amount);
  }

  private bindInputs(): void {
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      this.audio.unlock();
      if (e.code === 'Escape') {
        if (this.screen === 'playing') this.pause();
        else if (this.screen === 'paused') this.resume();
        return;
      }
      if (this.screen === 'cinematic' && (e.code === 'Space' || e.code === 'Enter')) {
        this.skipCinematic();
        return;
      }
      if (this.screen !== 'playing') return;

      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        this.moveLeft();
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        this.moveRight();
      } else if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
        e.preventDefault();
        this.jump();
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        e.preventDefault();
        this.slide();
      }
    });

    // Mobile touch swipe controls
    this.canvas.addEventListener(
      'touchstart',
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
      'touchmove',
      (e) => {
        if (this.screen === 'playing') e.preventDefault();
      },
      { passive: false }
    );

    this.canvas.addEventListener(
      'touchend',
      (e) => {
        if (!this.touchActive || this.screen !== 'playing') return;
        this.touchActive = false;
        const touch = e.changedTouches[0];
        if (!touch) return;
        const dx = touch.clientX - this.touchStartX;
        const dy = touch.clientY - this.touchStartY;
        const sens = this.storage.data.settings.controlSensitivity || 1.0;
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

  private pollGamepad(): void {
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

  private handleResize = (): void => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    // Slightly widen FOV on narrow portrait viewports so all 3 lanes stay cleanly visible
    this.camera.fov = w < h ? 74 : 62;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private loop = (timeMs: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    this.timer.update(timeMs);
    const dt = Math.min(0.05, Math.max(0.001, this.timer.getDelta()));
    this.stepFixed(dt);
    this.syncDebugState();
    this.renderer.render(this.scene, this.camera);
  };

  private setupDebugHandle(): void {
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
          stumbled: false,
        },
        guardianDistance: this.guardianDist,
        guardianZ: this.guardianRig.root.position.z,
        guardianOpacity: this.guardianRig.getOpacity(),
        guardianBlockingCamera: this.guardianBlockingCamera,
        guardianClosingIn: this.isGuardianClosingIn,
        guardianPos: {
          x: Number(this.guardianRig.root.position.x.toFixed(2)),
          y: Number(this.guardianRig.root.position.y.toFixed(2)),
          z: Number(this.guardianRig.root.position.z.toFixed(2)),
        },
        guardianScreenNdc: { x: 0, y: 0, inView: false },
        cameraPos: {
          x: Number(this.camera.position.x.toFixed(2)),
          y: Number(this.camera.position.y.toFixed(2)),
          z: Number(this.camera.position.z.toFixed(2)),
        },
        activePowerUps: [],
      },
      sim: (seconds: number) => {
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
      setBiome: (b: BiomeId) => this.world.setForcedBiome(b),
      givePowerUp: (type: PowerUpType) => this.activatePowerUp(type),
    };
  }

  private syncDebugState(): void {
    if (!window.game) return;
    this.camera.updateMatrixWorld();
    const gPos = this.guardianRig.root.position;
    this.tmpProjVec.set(gPos.x, gPos.y + 3.2, gPos.z).project(this.camera);
    const inFront = gPos.z < this.camera.position.z - 0.3 || this.screen === 'gameover';
    const inView =
      inFront &&
      this.tmpProjVec.z >= -1 &&
      this.tmpProjVec.z <= 1 &&
      Math.abs(this.tmpProjVec.x) <= 1.05 &&
      Math.abs(this.tmpProjVec.y) <= 1.05;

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
        stumbled: this.stumbleCount > 0,
      },
      guardianDistance: Number(this.guardianDist.toFixed(2)),
      guardianZ: Number(gPos.z.toFixed(2)),
      guardianOpacity: Number(this.guardianRig.getOpacity().toFixed(2)),
      guardianBlockingCamera: this.guardianBlockingCamera,
      guardianClosingIn: this.isGuardianClosingIn,
      guardianPos: {
        x: Number(gPos.x.toFixed(2)),
        y: Number(gPos.y.toFixed(2)),
        z: Number(gPos.z.toFixed(2)),
      },
      guardianScreenNdc: {
        x: Number(this.tmpProjVec.x.toFixed(2)),
        y: Number(this.tmpProjVec.y.toFixed(2)),
        inView,
      },
      cameraPos: {
        x: Number(this.camera.position.x.toFixed(2)),
        y: Number(this.camera.position.y.toFixed(2)),
        z: Number(this.camera.position.z.toFixed(2)),
      },
      activePowerUps: Array.from(this.activePowerUps.keys()),
    };
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
