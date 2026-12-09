export type ScreenState = 'title' | 'cinematic' | 'playing' | 'paused' | 'gameover';

export type BiomeId =
  | 'tropical_jungle'
  | 'ancient_temple'
  | 'waterfall_valley'
  | 'dark_cave'
  | 'forgotten_ruins'
  | 'night_jungle';

export type CharacterId =
  | 'alex'
  | 'maya'
  | 'arjun'
  | 'shadow'
  | 'golden_guardian'
  | 'jungle_king';

export type UpgradeId =
  | 'magnet_duration'
  | 'shield_strength'
  | 'multiplier_duration'
  | 'start_boost'
  | 'double_coin_duration';

export type PowerUpType =
  | 'magnet'
  | 'shield'
  | 'speed'
  | 'double_coins'
  | 'multiplier'
  | 'super_jump';

export type ObstacleType =
  | 'fallen_tree'
  | 'rock'
  | 'broken_bridge'
  | 'pit'
  | 'wooden_barrier'
  | 'rolling_boulder'
  | 'swinging_log'
  | 'low_branch'
  | 'stone_trap'
  | 'collapsing_pillar'
  | 'moving_platform'
  | 'spinning_stone';

export type CollectibleType =
  | 'coin'
  | 'diamond'
  | 'chest'
  | 'artifact'
  | 'mystery_box';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type Language = 'en' | 'hi';

export interface SettingsData {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  cameraShake: boolean;
  controlSensitivity: number; // 0.5..1.5
  language: Language;
}

export interface MissionProgress {
  id: string;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  rewardCoins: number;
  rewardDiamonds: number;
}

export interface LeaderboardEntry {
  score: number;
  distance: number;
  coins: number;
  character: CharacterId;
  date: string;
}

export interface DailyRewardsData {
  claimedDays: number[]; // 1..7
  lastClaimDate: string | null; // YYYY-MM-DD
}

export interface SaveData {
  schemaVersion: number;
  coins: number;
  diamonds: number;
  highScore: number;
  unlockedCharacters: CharacterId[];
  equippedCharacter: CharacterId;
  upgrades: Record<UpgradeId, number>; // 0..5
  missions: Record<string, MissionProgress>;
  dailyRewards: DailyRewardsData;
  leaderboard: LeaderboardEntry[];
  settings: SettingsData;
  tutorialCompleted: boolean;
  cinematicSeen: boolean;
}

export interface CharacterConfig {
  id: CharacterId;
  costCoins: number;
  costDiamonds: number;
  jacketColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  accentColor: number;
  bootColor: number;
  emissiveAccent?: number;
  swatchGradient: string;
  icon: string;
}

export interface UpgradeConfig {
  id: UpgradeId;
  maxLevel: number;
  baseCost: number;
  stepCost: number;
  icon: string;
}

export interface ActivePowerUpState {
  type: PowerUpType;
  remaining: number;
  duration: number;
  hitsRemaining?: number;
}

export interface RunStats {
  score: number;
  distance: number;
  coins: number;
  diamonds: number;
  obstaclesAvoided: number;
  jumpsOver: number;
  slidesUnder: number;
  powerUpsUsed: number;
  nearMisses: number;
  combo: number;
  survivalSeconds: number;
  revivedUsed: boolean;
  isNewRecord: boolean;
  completedMissionsThisRun: string[];
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    score: number;
    highScore: number;
    lives: number;
    distance: number;
    coins: number;
    diamonds: number;
    speed: number;
    biome: BiomeId;
    combo: number;
    player: {
      lane: number;
      x: number;
      y: number;
      z: number;
      isJumping: boolean;
      isSliding: boolean;
      stumbled: boolean;
    };
    guardianDistance: number;
    guardianZ?: number;
    guardianOpacity?: number;
    guardianBlockingCamera?: boolean;
    guardianClosingIn?: boolean;
    guardianPos?: { x: number; y: number; z: number };
    guardianScreenNdc?: { x: number; y: number; inView: boolean };
    cameraPos?: { x: number; y: number; z: number };
    activePowerUps: PowerUpType[];
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startRun(skipIntro?: boolean): void;
  skipCinematic(): void;
  skipTutorial(): void;
  triggerGameOver(): void;
  triggerStumble?: () => void;
  setBiome(biome: BiomeId): void;
  givePowerUp(type: PowerUpType): void;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T | null>;
        set<T>(key: string, value: T): Promise<T>;
        delete(key: string): Promise<void>;
        clear(): Promise<void>;
        keys(): Promise<string[]>;
        onAutoSave(
          callback: (reason: string) => Record<string, unknown> | unknown | void,
          options?: { intervalMs?: number; key?: string }
        ): () => void;
      };
      gamepad?: {
        setControls?: (config: unknown) => void;
      };
    };
  }
}

export const LANE_POSITIONS = [-2.4, 0, 2.4] as const;

export const BIOME_ORDER: BiomeId[] = [
  'tropical_jungle',
  'ancient_temple',
  'waterfall_valley',
  'dark_cave',
  'forgotten_ruins',
  'night_jungle',
];

export const CHARACTERS: CharacterConfig[] = [
  {
    id: 'alex',
    costCoins: 0,
    costDiamonds: 0,
    jacketColor: 0x7a4b2a,
    pantsColor: 0x2d342c,
    skinColor: 0xe6b48a,
    hairColor: 0x3b2416,
    accentColor: 0xd9a13b,
    bootColor: 0x3d2314,
    swatchGradient: 'linear-gradient(135deg, #8b5a2b, #3a4f39)',
    icon: '🧭',
  },
  {
    id: 'maya',
    costCoins: 600,
    costDiamonds: 0,
    jacketColor: 0x217a5e,
    pantsColor: 0x2a2d36,
    skinColor: 0xd99e73,
    hairColor: 0x1c1412,
    accentColor: 0xffc845,
    bootColor: 0x452718,
    swatchGradient: 'linear-gradient(135deg, #217a5e, #e8b84b)',
    icon: '🌿',
  },
  {
    id: 'arjun',
    costCoins: 1200,
    costDiamonds: 0,
    jacketColor: 0xb84a27,
    pantsColor: 0x382e25,
    skinColor: 0xc28355,
    hairColor: 0x171210,
    accentColor: 0xf7d154,
    bootColor: 0x331c10,
    swatchGradient: 'linear-gradient(135deg, #b84a27, #f7d154)',
    icon: '🏺',
  },
  {
    id: 'shadow',
    costCoins: 2000,
    costDiamonds: 5,
    jacketColor: 0x1d2330,
    pantsColor: 0x11151d,
    skinColor: 0xc99c7a,
    hairColor: 0x0b0d12,
    accentColor: 0x4fd6ff,
    bootColor: 0x11141c,
    emissiveAccent: 0x2bb8ff,
    swatchGradient: 'linear-gradient(135deg, #1d2330, #4fd6ff)',
    icon: '🌙',
  },
  {
    id: 'golden_guardian',
    costCoins: 0,
    costDiamonds: 18,
    jacketColor: 0xdba023,
    pantsColor: 0x6b470c,
    skinColor: 0xffe082,
    hairColor: 0xfff3b0,
    accentColor: 0x3dffb0,
    bootColor: 0x85580b,
    emissiveAccent: 0xffc838,
    swatchGradient: 'linear-gradient(135deg, #ffd24c, #9b610a)',
    icon: '🗿',
  },
  {
    id: 'jungle_king',
    costCoins: 4000,
    costDiamonds: 15,
    jacketColor: 0x185e38,
    pantsColor: 0x22291f,
    skinColor: 0xd49a6a,
    hairColor: 0x26170e,
    accentColor: 0xffd95a,
    bootColor: 0x422614,
    emissiveAccent: 0x42f59b,
    swatchGradient: 'linear-gradient(135deg, #1b7a46, #ffd95a)',
    icon: '👑',
  },
];

export const UPGRADES: UpgradeConfig[] = [
  { id: 'magnet_duration', maxLevel: 5, baseCost: 200, stepCost: 200, icon: '🧲' },
  { id: 'shield_strength', maxLevel: 5, baseCost: 300, stepCost: 250, icon: '🛡️' },
  { id: 'multiplier_duration', maxLevel: 5, baseCost: 250, stepCost: 220, icon: '✨' },
  { id: 'start_boost', maxLevel: 5, baseCost: 350, stepCost: 300, icon: '⚡' },
  { id: 'double_coin_duration', maxLevel: 5, baseCost: 250, stepCost: 220, icon: '🪙' },
];

export const DAILY_REWARDS_TABLE = [
  { day: 1, coins: 100, diamonds: 0, labelKey: 'day_1_reward' },
  { day: 2, coins: 250, diamonds: 0, labelKey: 'day_2_reward' },
  { day: 3, coins: 0, diamonds: 5, labelKey: 'day_3_reward' },
  { day: 4, coins: 500, diamonds: 0, labelKey: 'day_4_reward' },
  { day: 5, coins: 400, diamonds: 4, labelKey: 'day_5_reward' },
  { day: 6, coins: 1000, diamonds: 0, labelKey: 'day_6_reward' },
  { day: 7, coins: 1500, diamonds: 10, labelKey: 'day_7_reward' },
];
