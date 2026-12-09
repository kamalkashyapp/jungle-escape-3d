import {
  CHARACTERS,
  CharacterId,
  DAILY_REWARDS_TABLE,
  LeaderboardEntry,
  MissionProgress,
  SaveData,
  UPGRADES,
  UpgradeId,
} from './types';

const STORAGE_KEY = 'jungle_escape_3d_save_v1';
const memoryFallback = new Map<string, string>();

export function createDefaultMissions(): Record<string, MissionProgress> {
  return {
    m_coins_100: { id: 'm_coins_100', current: 0, target: 100, completed: false, claimed: false, rewardCoins: 200, rewardDiamonds: 1 },
    m_dist_500: { id: 'm_dist_500', current: 0, target: 500, completed: false, claimed: false, rewardCoins: 250, rewardDiamonds: 1 },
    m_jump_20: { id: 'm_jump_20', current: 0, target: 20, completed: false, claimed: false, rewardCoins: 200, rewardDiamonds: 1 },
    m_slide_10: { id: 'm_slide_10', current: 0, target: 10, completed: false, claimed: false, rewardCoins: 200, rewardDiamonds: 1 },
    m_diamonds_5: { id: 'm_diamonds_5', current: 0, target: 5, completed: false, claimed: false, rewardCoins: 300, rewardDiamonds: 2 },
    m_survive_180: { id: 'm_survive_180', current: 0, target: 180, completed: false, claimed: false, rewardCoins: 400, rewardDiamonds: 3 },
    m_score_10000: { id: 'm_score_10000', current: 0, target: 10000, completed: false, claimed: false, rewardCoins: 500, rewardDiamonds: 3 },
    m_powerups_3: { id: 'm_powerups_3', current: 0, target: 3, completed: false, claimed: false, rewardCoins: 250, rewardDiamonds: 1 },
    m_unlock_char: { id: 'm_unlock_char', current: 0, target: 1, completed: false, claimed: false, rewardCoins: 400, rewardDiamonds: 3 },
  };
}

export function createDefaultSave(): SaveData {
  return {
    schemaVersion: 1,
    coins: 250,
    diamonds: 8,
    highScore: 0,
    unlockedCharacters: ['alex'],
    equippedCharacter: 'alex',
    upgrades: {
      magnet_duration: 0,
      shield_strength: 0,
      multiplier_duration: 0,
      start_boost: 0,
      double_coin_duration: 0,
    },
    missions: createDefaultMissions(),
    dailyRewards: {
      claimedDays: [],
      lastClaimDate: null,
    },
    leaderboard: [],
    settings: {
      musicVolume: 0.55,
      sfxVolume: 0.75,
      muted: false,
      graphicsQuality: 'medium',
      cameraShake: true,
      controlSensitivity: 1.0,
      language: 'en',
    },
    tutorialCompleted: false,
    cinematicSeen: false,
  };
}

function hydrateSave(raw: unknown): SaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<SaveData>;

  const validChars = new Set<CharacterId>(CHARACTERS.map((c) => c.id));
  const unlocked = Array.isArray(r.unlockedCharacters)
    ? r.unlockedCharacters.filter((c): c is CharacterId => validChars.has(c))
    : [...def.unlockedCharacters];
  if (!unlocked.includes('alex')) unlocked.unshift('alex');

  const equipped =
    r.equippedCharacter && unlocked.includes(r.equippedCharacter)
      ? r.equippedCharacter
      : 'alex';

  const missions = createDefaultMissions();
  if (r.missions && typeof r.missions === 'object') {
    for (const key of Object.keys(missions)) {
      const m = r.missions[key];
      if (m && typeof m === 'object') {
        missions[key] = {
          ...missions[key],
          current: Number.isFinite(m.current) ? Math.max(0, m.current) : 0,
          completed: Boolean(m.completed),
          claimed: Boolean(m.claimed),
        };
      }
    }
  }

  const upgrades = { ...def.upgrades };
  if (r.upgrades && typeof r.upgrades === 'object') {
    for (const u of UPGRADES) {
      const lvl = r.upgrades[u.id];
      if (Number.isFinite(lvl)) {
        upgrades[u.id] = Math.max(0, Math.min(u.maxLevel, Math.floor(lvl)));
      }
    }
  }

  const settings = {
    ...def.settings,
    ...(r.settings && typeof r.settings === 'object' ? r.settings : {}),
  };
  settings.musicVolume = Number.isFinite(settings.musicVolume) ? Math.max(0, Math.min(1, settings.musicVolume)) : def.settings.musicVolume;
  settings.sfxVolume = Number.isFinite(settings.sfxVolume) ? Math.max(0, Math.min(1, settings.sfxVolume)) : def.settings.sfxVolume;
  settings.controlSensitivity = Number.isFinite(settings.controlSensitivity) ? Math.max(0.5, Math.min(1.5, settings.controlSensitivity)) : 1.0;

  return {
    schemaVersion: 1,
    coins: Number.isFinite(r.coins) ? Math.max(0, Math.floor(r.coins!)) : def.coins,
    diamonds: Number.isFinite(r.diamonds) ? Math.max(0, Math.floor(r.diamonds!)) : def.diamonds,
    highScore: Number.isFinite(r.highScore) ? Math.max(0, Math.floor(r.highScore!)) : 0,
    unlockedCharacters: unlocked,
    equippedCharacter: equipped,
    upgrades,
    missions,
    dailyRewards: {
      claimedDays: Array.isArray(r.dailyRewards?.claimedDays)
        ? r.dailyRewards!.claimedDays.filter((d) => Number.isFinite(d) && d >= 1 && d <= 7)
        : [],
      lastClaimDate: typeof r.dailyRewards?.lastClaimDate === 'string' ? r.dailyRewards!.lastClaimDate : null,
    },
    leaderboard: Array.isArray(r.leaderboard) ? r.leaderboard.slice(0, 10) : [],
    settings,
    tutorialCompleted: Boolean(r.tutorialCompleted),
    cinematicSeen: Boolean(r.cinematicSeen),
  };
}

export class PlatformStorage {
  public data: SaveData = createDefaultSave();
  private listeners = new Set<() => void>();
  private unsubAutoSave?: () => void;

  public async init(): Promise<SaveData> {
    let raw: unknown = null;
    try {
      if (window.pillowfort?.storage) {
        const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200));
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
        { intervalMs: 12000 }
      );
    }

    this.notify();
    return this.data;
  }

  public dispose(): void {
    this.unsubAutoSave?.();
  }

  public onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  public save(): void {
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

  private readLocal(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  }

  private writeLocal(key: string, val: string): void {
    try {
      window.localStorage.setItem(key, val);
    } catch {
      memoryFallback.set(key, val);
    }
  }

  public resetAll(): void {
    this.data = createDefaultSave();
    this.save();
  }

  public getTodayStr(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  public canClaimDailyToday(): boolean {
    const today = this.getTodayStr();
    if (this.data.dailyRewards.lastClaimDate === today) return false;
    return this.data.dailyRewards.claimedDays.length < 7;
  }

  public getNextDailyDay(): number {
    const claimed = this.data.dailyRewards.claimedDays;
    for (let d = 1; d <= 7; d++) {
      if (!claimed.includes(d)) return d;
    }
    return 7;
  }

  public claimDailyReward(): { day: number; coins: number; diamonds: number } | null {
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

  public buyOrEquipCharacter(id: CharacterId): boolean {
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
    this.updateMission('m_unlock_char', 1, true);
    this.save();
    return true;
  }

  public getUpgradeCost(id: UpgradeId): number {
    const cfg = UPGRADES.find((u) => u.id === id)!;
    const lvl = this.data.upgrades[id] ?? 0;
    return cfg.baseCost + lvl * cfg.stepCost;
  }

  public buyUpgrade(id: UpgradeId): boolean {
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

  public updateMission(id: string, value: number, additive = true): boolean {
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

  public claimMission(id: string): boolean {
    const m = this.data.missions[id];
    if (!m || !m.completed || m.claimed) return false;
    m.claimed = true;
    this.data.coins += m.rewardCoins;
    this.data.diamonds += m.rewardDiamonds;
    this.save();
    return true;
  }

  public hasUnclaimedMissions(): boolean {
    return Object.values(this.data.missions).some((m) => m.completed && !m.claimed);
  }

  public recordRun(entry: LeaderboardEntry): boolean {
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
}
