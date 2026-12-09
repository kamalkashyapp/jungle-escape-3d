import { AudioManager } from '../audio';
import { GameEngine } from '../game/GameEngine';
import { setLanguage, t } from '../i18n';
import { PlatformStorage } from '../platform';
import {
  CHARACTERS,
  DAILY_REWARDS_TABLE,
  GraphicsQuality,
  Language,
  PowerUpType,
  RunStats,
  ScreenState,
  UPGRADES,
} from '../types';

type ModalId =
  | null
  | 'shop'
  | 'daily'
  | 'missions'
  | 'leaderboard'
  | 'settings'
  | 'howto'
  | 'pause'
  | 'gameover';

const POWERUP_ICONS: Record<PowerUpType, string> = {
  magnet: '🧲',
  shield: '🛡️',
  speed: '⚡',
  double_coins: '🪙',
  multiplier: '✨',
  super_jump: '🦘',
};

export class UIManager {
  private readonly root: HTMLElement;
  private readonly storage: PlatformStorage;
  private readonly audio: AudioManager;
  private engine!: GameEngine;

  private activeModal: ModalId = null;
  private shopTab: 'characters' | 'upgrades' = 'characters';
  private lastGameOverStats: RunStats | null = null;
  private resetArmed = false;
  private toastTimer = 0;

  // Persistent DOM refs for fast HUD updates
  private menuEl!: HTMLDivElement;
  private cinematicEl!: HTMLDivElement;
  private cinematicCaptionEl!: HTMLDivElement;
  private hudEl!: HTMLDivElement;
  private toastEl!: HTMLDivElement;
  private tutBannerEl!: HTMLDivElement;
  private modalBackdropEl!: HTMLDivElement;

  private hudScoreEl!: HTMLElement;
  private hudBestEl!: HTMLElement;
  private hudDistEl!: HTMLElement;
  private hudMultEl!: HTMLElement;
  private hudCoinsEl!: HTMLElement;
  private hudDiamondsEl!: HTMLElement;
  private hudPowerupsEl!: HTMLElement;
  private hudMissionEl!: HTMLElement;
  private hudBiomeEl!: HTMLElement;
  private guardianWarningEl!: HTMLDivElement;

  constructor(root: HTMLElement, storage: PlatformStorage, audio: AudioManager) {
    this.root = root;
    this.storage = storage;
    this.audio = audio;
    setLanguage(storage.data.settings.language);
    this.buildShell();
  }

  public attachEngine(engine: GameEngine): void {
    this.engine = engine;
    this.renderMenu();
    this.onScreenChange('title');
  }

  private buildShell(): void {
    this.root.innerHTML = '';

    this.menuEl = document.createElement('div');
    this.menuEl.id = 'screen-menu';

    this.cinematicEl = document.createElement('div');
    this.cinematicEl.id = 'screen-cinematic';
    this.cinematicEl.classList.add('hidden');
    this.cinematicEl.innerHTML = `
      <div class="cinematic-top">
        <button id="btn-skip-cin" class="btn-gold interactive">${t('skip')} ⏭</button>
      </div>
      <div id="cin-caption" class="plate cinematic-caption display-font"></div>
    `;
    this.cinematicCaptionEl = this.cinematicEl.querySelector('#cin-caption')!;
    this.cinematicEl.querySelector('#btn-skip-cin')!.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.engine.skipCinematic();
    });

    this.hudEl = document.createElement('div');
    this.hudEl.id = 'screen-hud';
    this.hudEl.classList.add('hidden');
    this.buildHudDom();

    this.toastEl = document.createElement('div');
    this.toastEl.id = 'hud-toast';
    this.toastEl.className = 'plate';

    this.guardianWarningEl = document.createElement('div');
    this.guardianWarningEl.id = 'guardian-warning';
    this.guardianWarningEl.textContent = `⚠️ ${t('stumble_warn')}`;

    this.tutBannerEl = document.createElement('div');
    this.tutBannerEl.id = 'tutorial-banner';
    this.tutBannerEl.className = 'plate hidden interactive';

    this.modalBackdropEl = document.createElement('div');
    this.modalBackdropEl.className = 'modal-backdrop hidden';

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

  private buildHudDom(): void {
    this.hudEl.innerHTML = `
      <div class="hud-top">
        <div class="hud-left-col">
          <div class="plate hud-score-box">
            <div>
              <span id="hud-score" class="hud-score-main">0</span>
              <span id="hud-mult" class="hud-mult-badge">1x</span>
            </div>
            <div class="hud-sub-row">
              <span id="hud-best">${t('best')}: 0</span>
              <span id="hud-dist">0 m</span>
            </div>
          </div>
        </div>
        <div class="hud-right-col">
          <div class="plate stat-pill"><span class="icon">🪙</span><span id="hud-coins">0</span></div>
          <div class="plate stat-pill"><span class="icon">💎</span><span id="hud-diamonds">0</span></div>
          <button id="btn-hud-pause" class="btn-emerald hud-pause-btn interactive" aria-label="Pause">⏸</button>
        </div>
      </div>
      <div id="hud-powerups" class="hud-mid-left"></div>
      <div class="hud-bottom">
        <div id="hud-mission" class="plate hud-mission-pill"></div>
        <div id="hud-biome" class="plate hud-biome-pill display-font"></div>
      </div>
    `;
    this.hudScoreEl = this.hudEl.querySelector('#hud-score')!;
    this.hudBestEl = this.hudEl.querySelector('#hud-best')!;
    this.hudDistEl = this.hudEl.querySelector('#hud-dist')!;
    this.hudMultEl = this.hudEl.querySelector('#hud-mult')!;
    this.hudCoinsEl = this.hudEl.querySelector('#hud-coins')!;
    this.hudDiamondsEl = this.hudEl.querySelector('#hud-diamonds')!;
    this.hudPowerupsEl = this.hudEl.querySelector('#hud-powerups')!;
    this.hudMissionEl = this.hudEl.querySelector('#hud-mission')!;
    this.hudBiomeEl = this.hudEl.querySelector('#hud-biome')!;

    this.hudEl.querySelector('#btn-hud-pause')!.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.engine.pause();
    });
  }

  public renderMenu(): void {
    const d = this.storage.data;
    const dailyDot = this.storage.canClaimDailyToday() ? '<span class="badge-dot"></span>' : '';
    const missionDot = this.storage.hasUnclaimedMissions() ? '<span class="badge-dot"></span>' : '';

    this.menuEl.innerHTML = `
      <div class="menu-top-bar">
        <div class="currency-strip">
          <div class="plate stat-pill"><span class="icon">🪙</span><span>${d.coins.toLocaleString()}</span></div>
          <div class="plate stat-pill"><span class="icon">💎</span><span>${d.diamonds.toLocaleString()}</span></div>
        </div>
        <div class="plate stat-pill">
          <span class="icon">🏆</span>
          <span>${t('best')}: ${d.highScore.toLocaleString()}</span>
        </div>
      </div>

      <div class="menu-hero">
        <div class="logo-emblem">
          <div class="logo-crest display-font">
            <span class="logo-crest-line"></span>
            <span>✦ EXPEDITION ✦</span>
            <span class="logo-crest-line"></span>
          </div>
          <h1 class="game-logo display-font gold-text">${t('title')}</h1>
        </div>
        <div class="game-subtitle">${t('subtitle')}</div>
        <button id="btn-play" class="btn-gold play-cta interactive">${t('play')}</button>
      </div>

      <div class="menu-nav">
        <button data-modal="shop" class="btn-emerald interactive">🧭 ${t('shop')}</button>
        <button data-modal="daily" class="btn-emerald interactive">🎁 ${t('daily')}${dailyDot}</button>
        <button data-modal="missions" class="btn-emerald interactive">📜 ${t('missions')}${missionDot}</button>
        <button data-modal="leaderboard" class="btn-emerald interactive">🏆 ${t('leaderboard')}</button>
        <button data-modal="settings" class="btn-emerald interactive">⚙️ ${t('settings')}</button>
        <button data-modal="howto" class="btn-emerald interactive">❓ ${t('howto')}</button>
      </div>
    `;

    this.menuEl.querySelector('#btn-play')!.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.closeModal();
      this.engine.startRun(false);
    });

    this.menuEl.querySelectorAll<HTMLButtonElement>('[data-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playClick();
        const modal = btn.dataset.modal as ModalId;
        this.openModal(modal);
      });
    });

    // Keep skip button and guardian warning text updated with language
    const skipBtn = this.cinematicEl.querySelector('#btn-skip-cin');
    if (skipBtn) skipBtn.textContent = `${t('skip')} ⏭`;
    if (this.guardianWarningEl) this.guardianWarningEl.textContent = `⚠️ ${t('stumble_warn')}`;
  }

  public onScreenChange(screen: ScreenState): void {
    this.menuEl.classList.toggle('hidden', screen !== 'title');
    this.cinematicEl.classList.toggle('hidden', screen !== 'cinematic');
    this.hudEl.classList.toggle('hidden', screen !== 'playing' && screen !== 'paused');

    if (screen !== 'playing') {
      this.guardianWarningEl.classList.remove('visible');
    }

    if (screen === 'title') {
      this.tutBannerEl.classList.add('hidden');
      this.renderMenu();
      if (this.activeModal === 'pause' || this.activeModal === 'gameover') {
        this.closeModal();
      }
    } else if (screen === 'playing') {
      this.closeModal();
      this.updateHud();
    } else if (screen === 'paused') {
      this.openModal('pause');
    } else if (screen === 'gameover') {
      this.tutBannerEl.classList.add('hidden');
      this.openModal('gameover');
    }
  }

  public onCinematicCaption(key: string): void {
    this.cinematicCaptionEl.textContent = t(key);
  }

  public onTutorialStep(step: number): void {
    if (step < 0) {
      this.tutBannerEl.classList.add('hidden');
      return;
    }
    const steps = [
      { icon: '⬅️', key: 'tut_left' },
      { icon: '➡️', key: 'tut_right' },
      { icon: '⬆️', key: 'tut_jump' },
      { icon: '⬇️', key: 'tut_slide' },
      { icon: '🪙', key: 'tut_done' },
    ];
    const info = steps[Math.min(step, steps.length - 1)];
    this.tutBannerEl.classList.remove('hidden');
    this.tutBannerEl.innerHTML = `
      <span class="tut-arrow">${info.icon}</span>
      <span style="flex:1;font-size:14px;line-height:1.3">${t(info.key)}</span>
      <button id="btn-skip-tut" class="btn-emerald" style="padding:6px 12px;font-size:12px">${t('skip_tutorial')}</button>
    `;
    this.tutBannerEl.querySelector('#btn-skip-tut')!.addEventListener('click', () => {
      this.audio.playClick();
      this.engine.skipTutorial();
    });
  }

  public showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 1800);
  }

  public onGameOver(stats: RunStats): void {
    this.lastGameOverStats = stats;
    this.openModal('gameover');
  }

  public updateHud(): void {
    if (!this.engine) return;
    const s = this.engine.stats;
    const best = Math.max(this.storage.data.highScore, Math.floor(s.score));
    const mult = (this.engine.activePowerUps.has('multiplier') ? 2 : 1) * Math.min(5, s.combo);

    this.hudScoreEl.textContent = Math.floor(s.score).toLocaleString();
    this.hudBestEl.textContent = `${t('best')}: ${best.toLocaleString()}`;
    this.hudDistEl.textContent = `${Math.floor(s.distance)} m`;
    this.hudMultEl.textContent = `${mult}x`;
    this.hudCoinsEl.textContent = s.coins.toLocaleString();
    this.hudDiamondsEl.textContent = s.diamonds.toLocaleString();
    this.hudBiomeEl.textContent = t('biome_' + this.engine.world.currentBiome);

    // Synchronize "GUARDIAN CLOSING IN!" warning with actual guardian chase distance
    this.guardianWarningEl.classList.toggle('visible', this.engine.isGuardianClosingIn);

    // Active Power-ups
    let puHtml = '';
    for (const pu of this.engine.activePowerUps.values()) {
      const pct = Math.max(0, Math.min(100, (pu.remaining / pu.duration) * 100));
      puHtml += `
        <div class="plate powerup-pill">
          <span>${POWERUP_ICONS[pu.type]}</span>
          <div style="flex:1">
            <div style="font-size:11px;display:flex;justify-content:space-between">
              <span>${t('pu_' + pu.type)}</span>
              <span>${Math.ceil(pu.remaining)}s</span>
            </div>
            <div class="powerup-bar-wrap"><div class="powerup-bar-fill" style="width:${pct}%"></div></div>
          </div>
        </div>
      `;
    }
    this.hudPowerupsEl.innerHTML = puHtml;

    // Next incomplete mission
    const nextMission = Object.values(this.storage.data.missions).find((m) => !m.completed);
    if (nextMission) {
      this.hudMissionEl.style.display = 'block';
      this.hudMissionEl.textContent = `📜 ${t(nextMission.id)} (${Math.floor(nextMission.current)}/${nextMission.target})`;
    } else {
      this.hudMissionEl.style.display = 'none';
    }
  }

  public openModal(id: ModalId): void {
    this.activeModal = id;
    this.resetArmed = false;
    if (!id) {
      this.closeModal();
      return;
    }
    this.modalBackdropEl.classList.remove('hidden');
    this.renderActiveModal();
  }

  public closeModal(): void {
    this.activeModal = null;
    this.modalBackdropEl.classList.add('hidden');
    this.modalBackdropEl.innerHTML = '';
    if (this.engine?.screen === 'title') {
      this.renderMenu();
    }
  }

  private renderActiveModal(): void {
    if (!this.activeModal) return;

    if (this.activeModal === 'shop') this.renderShopModal();
    else if (this.activeModal === 'daily') this.renderDailyModal();
    else if (this.activeModal === 'missions') this.renderMissionsModal();
    else if (this.activeModal === 'leaderboard') this.renderLeaderboardModal();
    else if (this.activeModal === 'settings') this.renderSettingsModal();
    else if (this.activeModal === 'howto') this.renderHowToModal();
    else if (this.activeModal === 'pause') this.renderPauseModal();
    else if (this.activeModal === 'gameover') this.renderGameOverModal();
  }

  private renderShopModal(): void {
    const d = this.storage.data;
    const charsHtml = CHARACTERS.map((c) => {
      const unlocked = d.unlockedCharacters.includes(c.id);
      const equipped = d.equippedCharacter === c.id;
      const costParts: string[] = [];
      if (c.costCoins > 0) costParts.push(`${c.costCoins} 🪙`);
      if (c.costDiamonds > 0) costParts.push(`${c.costDiamonds} 💎`);
      const btnLabel = equipped ? t('equipped') : unlocked ? t('equip') : `${t('buy')} (${costParts.join(' + ')})`;
      const btnClass = equipped ? 'btn-emerald' : unlocked ? 'btn-gold' : 'btn-emerald';
      return `
        <div class="item-card ${equipped ? 'equipped' : ''}">
          <div class="char-swatch" style="background:${c.swatchGradient}">${c.icon}</div>
          <div>
            <div class="display-font" style="font-size:17px;color:var(--gold-bright)">${t('char_' + c.id)}</div>
            <div style="font-size:12px;color:var(--text-muted)">${t('char_' + c.id + '_desc')}</div>
          </div>
          <button data-char="${c.id}" class="${btnClass}" style="width:100%;font-size:13px;padding:7px 10px" ${equipped ? 'disabled' : ''}>${btnLabel}</button>
        </div>
      `;
    }).join('');

    const upgHtml = UPGRADES.map((u) => {
      const lvl = d.upgrades[u.id] ?? 0;
      const maxed = lvl >= u.maxLevel;
      const cost = this.storage.getUpgradeCost(u.id);
      const pct = (lvl / u.maxLevel) * 100;
      return `
        <div class="list-row">
          <div style="flex:1;min-width:190px">
            <div class="display-font" style="font-size:16px">${u.icon} ${t('upg_' + u.id)} <span style="color:var(--gold-bright)">${t('level')} ${lvl}/${u.maxLevel}</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>
          <button data-upg="${u.id}" class="${maxed ? 'btn-emerald' : 'btn-gold'}" style="font-size:14px;padding:7px 14px" ${maxed ? 'disabled' : ''}>
            ${maxed ? t('maxed') : `${cost} 🪙`}
          </button>
        </div>
      `;
    }).join('');

    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">🧭 ${t('shop')}</h2>
          <div style="display:flex;gap:10px;align-items:center">
            <span style="font-size:14px">🪙 ${d.coins} &nbsp; 💎 ${d.diamonds}</span>
            <button id="modal-close" class="btn-emerald" style="padding:6px 12px">✕</button>
          </div>
        </div>
        <div class="modal-body">
          <div class="tab-row">
            <button id="tab-chars" class="tab-btn ${this.shopTab === 'characters' ? 'active' : ''}">${t('characters')}</button>
            <button id="tab-upgs" class="tab-btn ${this.shopTab === 'upgrades' ? 'active' : ''}">${t('upgrades')}</button>
          </div>
          ${this.shopTab === 'characters' ? `<div class="card-grid">${charsHtml}</div>` : upgHtml}
        </div>
      </div>
    `;

    this.modalBackdropEl.querySelector('#modal-close')!.addEventListener('click', () => {
      this.audio.playClick();
      this.closeModal();
    });
    this.modalBackdropEl.querySelector('#tab-chars')!.addEventListener('click', () => {
      this.audio.playClick();
      this.shopTab = 'characters';
      this.renderShopModal();
    });
    this.modalBackdropEl.querySelector('#tab-upgs')!.addEventListener('click', () => {
      this.audio.playClick();
      this.shopTab = 'upgrades';
      this.renderShopModal();
    });
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.char as typeof CHARACTERS[number]['id'];
        if (this.storage.buyOrEquipCharacter(id)) {
          this.audio.playChest();
          this.engine.syncCharacterModel();
          this.renderShopModal();
        } else {
          this.audio.playStumble();
        }
      });
    });
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upg as typeof UPGRADES[number]['id'];
        if (this.storage.buyUpgrade(id)) {
          this.audio.playPowerUp();
          this.renderShopModal();
        } else {
          this.audio.playStumble();
        }
      });
    });
  }

  private renderDailyModal(): void {
    const claimed = this.storage.data.dailyRewards.claimedDays;
    const canClaim = this.storage.canClaimDailyToday();
    const nextDay = this.storage.getNextDailyDay();

    const cards = DAILY_REWARDS_TABLE.map((row) => {
      const isClaimed = claimed.includes(row.day);
      const isToday = canClaim && row.day === nextDay;
      return `
        <div class="item-card ${isToday ? 'equipped' : ''}">
          <div class="display-font" style="color:var(--gold-bright);font-size:15px">${t('day')} ${row.day}</div>
          <div style="font-size:14px;font-weight:700">${t(row.labelKey)}</div>
          <div style="font-size:12px;color:var(--text-muted)">
            ${row.coins > 0 ? `+${row.coins} 🪙` : ''} ${row.diamonds > 0 ? `+${row.diamonds} 💎` : ''}
          </div>
          ${
            isClaimed
              ? `<button class="btn-emerald" disabled style="font-size:12px;padding:6px">✓ ${t('claimed')}</button>`
              : isToday
                ? `<button id="btn-claim-daily" class="btn-gold" style="font-size:13px;padding:7px">${t('claim')}</button>`
                : `<button class="btn-emerald" disabled style="font-size:12px;padding:6px;opacity:0.55">🔒</button>`
          }
        </div>
      `;
    }).join('');

    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">🎁 ${t('daily')}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">✕</button>
        </div>
        <div class="modal-body">
          <div class="card-grid">${cards}</div>
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector('#modal-close')!.addEventListener('click', () => {
      this.audio.playClick();
      this.closeModal();
    });
    this.modalBackdropEl.querySelector('#btn-claim-daily')?.addEventListener('click', () => {
      const res = this.storage.claimDailyReward();
      if (res) {
        this.audio.playChest();
        this.renderDailyModal();
      }
    });
  }

  private renderMissionsModal(): void {
    const rows = Object.values(this.storage.data.missions)
      .map((m) => {
        const pct = Math.min(100, (m.current / m.target) * 100);
        const btn = m.claimed
          ? `<button class="btn-emerald" disabled style="font-size:12px;padding:6px 12px">✓ ${t('claimed')}</button>`
          : m.completed
            ? `<button data-claim-mission="${m.id}" class="btn-gold" style="font-size:13px;padding:7px 14px">${t('claim')}</button>`
            : `<span style="font-size:12px;color:var(--gold-bright)">+${m.rewardCoins}🪙 +${m.rewardDiamonds}💎</span>`;
        return `
          <div class="list-row">
            <div style="flex:1;min-width:200px">
              <div style="font-size:14px;font-weight:700">${t(m.id)} <span style="color:var(--text-muted)">(${Math.floor(m.current)}/${m.target})</span></div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
            ${btn}
          </div>
        `;
      })
      .join('');

    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">📜 ${t('missions')}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">✕</button>
        </div>
        <div class="modal-body">${rows}</div>
      </div>
    `;
    this.modalBackdropEl.querySelector('#modal-close')!.addEventListener('click', () => {
      this.audio.playClick();
      this.closeModal();
    });
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-claim-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.storage.claimMission(btn.dataset.claimMission!)) {
          this.audio.playChest();
          this.renderMissionsModal();
        }
      });
    });
  }

  private renderLeaderboardModal(): void {
    const list = this.storage.data.leaderboard;
    const bodyHtml =
      list.length === 0
        ? `<div style="text-align:center;padding:24px;color:var(--text-muted)">${t('no_runs')}</div>`
        : list
            .map(
              (entry, idx) => `
          <div class="list-row">
            <div class="display-font" style="font-size:18px;color:var(--gold-bright);min-width:34px">#${idx + 1}</div>
            <div style="flex:1">
              <div class="display-font" style="font-size:17px">${entry.score.toLocaleString()} pts</div>
              <div style="font-size:12px;color:var(--text-muted)">${t('char_' + entry.character)} • ${entry.distance}m • ${entry.coins} 🪙</div>
            </div>
            <div style="font-size:12px;color:var(--text-muted)">${entry.date}</div>
          </div>
        `
            )
            .join('');

    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">🏆 ${t('local_top_10')}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">✕</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;
    this.modalBackdropEl.querySelector('#modal-close')!.addEventListener('click', () => {
      this.audio.playClick();
      this.closeModal();
    });
  }

  private renderSettingsModal(): void {
    const s = this.storage.data.settings;
    const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];

    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">⚙️ ${t('settings')}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">✕</button>
        </div>
        <div class="modal-body">
          <div class="setting-row">
            <span>${t('music_vol')}</span>
            <input id="set-music" type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" />
          </div>
          <div class="setting-row">
            <span>${t('sfx_vol')}</span>
            <input id="set-sfx" type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" />
          </div>
          <div class="setting-row">
            <span>${t('mute_all')}</span>
            <button id="set-mute" class="seg-btn ${s.muted ? 'active' : ''}">${s.muted ? t('on') : t('off')}</button>
          </div>
          <div class="setting-row">
            <span>${t('graphics')}</span>
            <div class="seg-group">
              ${qualities.map((q) => `<button data-qual="${q}" class="seg-btn ${s.graphicsQuality === q ? 'active' : ''}">${t(q)}</button>`).join('')}
            </div>
          </div>
          <div class="setting-row">
            <span>${t('camera_shake')}</span>
            <button id="set-shake" class="seg-btn ${s.cameraShake ? 'active' : ''}">${s.cameraShake ? t('on') : t('off')}</button>
          </div>
          <div class="setting-row">
            <span>${t('sensitivity')}</span>
            <input id="set-sens" type="range" min="0.5" max="1.5" step="0.1" value="${s.controlSensitivity}" />
          </div>
          <div class="setting-row">
            <span>${t('language')}</span>
            <div class="seg-group">
              <button data-lang="en" class="seg-btn ${s.language === 'en' ? 'active' : ''}">English</button>
              <button data-lang="hi" class="seg-btn ${s.language === 'hi' ? 'active' : ''}">हिन्दी</button>
            </div>
          </div>
          <div class="setting-row">
            <span>${t('fullscreen')}</span>
            <button id="set-fs" class="btn-emerald" style="padding:6px 12px;font-size:13px">⛶ ${t('fullscreen')}</button>
          </div>
          <div class="setting-row" style="border:none">
            <span>${t('reset_progress')}</span>
            <button id="set-reset" class="btn-danger" style="padding:6px 12px;font-size:13px">${this.resetArmed ? t('reset_confirm') : t('reset_progress')}</button>
          </div>
        </div>
      </div>
    `;

    this.modalBackdropEl.querySelector('#modal-close')!.addEventListener('click', () => {
      this.audio.playClick();
      if (this.engine.screen === 'paused') this.openModal('pause');
      else this.closeModal();
    });

    this.modalBackdropEl.querySelector<HTMLInputElement>('#set-music')!.addEventListener('input', (e) => {
      s.musicVolume = Number((e.target as HTMLInputElement).value);
      this.audio.applySettings(s);
      this.storage.save();
    });
    this.modalBackdropEl.querySelector<HTMLInputElement>('#set-sfx')!.addEventListener('input', (e) => {
      s.sfxVolume = Number((e.target as HTMLInputElement).value);
      this.audio.applySettings(s);
      this.storage.save();
    });
    this.modalBackdropEl.querySelector('#set-mute')!.addEventListener('click', () => {
      s.muted = !s.muted;
      this.audio.applySettings(s);
      this.storage.save();
      this.renderSettingsModal();
    });
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-qual]').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.graphicsQuality = btn.dataset.qual as GraphicsQuality;
        this.engine.applyGraphicsQuality(s.graphicsQuality);
        this.storage.save();
        this.audio.playClick();
        this.renderSettingsModal();
      });
    });
    this.modalBackdropEl.querySelector('#set-shake')!.addEventListener('click', () => {
      s.cameraShake = !s.cameraShake;
      this.storage.save();
      this.audio.playClick();
      this.renderSettingsModal();
    });
    this.modalBackdropEl.querySelector<HTMLInputElement>('#set-sens')!.addEventListener('input', (e) => {
      s.controlSensitivity = Number((e.target as HTMLInputElement).value);
      this.storage.save();
    });
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.language = btn.dataset.lang as Language;
        setLanguage(s.language);
        this.storage.save();
        this.audio.playClick();
        this.renderMenu();
        this.renderSettingsModal();
      });
    });
    this.modalBackdropEl.querySelector('#set-fs')!.addEventListener('click', () => {
      this.audio.playClick();
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        void document.exitFullscreen?.().catch(() => {});
      }
    });
    this.modalBackdropEl.querySelector('#set-reset')!.addEventListener('click', () => {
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

  private renderHowToModal(): void {
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">❓ ${t('howto')}</h2>
          <button id="modal-close" class="btn-emerald" style="padding:6px 12px">✕</button>
        </div>
        <div class="modal-body" style="line-height:1.5;font-size:14px">
          <div class="list-row">⌨️ ${t('howto_desktop')}</div>
          <div class="list-row">📱 ${t('howto_mobile')}</div>
          <div class="list-row">✨ ${t('howto_tips')}</div>
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector('#modal-close')!.addEventListener('click', () => {
      this.audio.playClick();
      this.closeModal();
    });
  }

  private renderPauseModal(): void {
    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel" style="max-width:420px">
        <div class="modal-header">
          <h2 class="modal-title">⏸ ${t('pause')}</h2>
        </div>
        <div class="modal-body" style="gap:10px">
          <button id="btn-resume" class="btn-gold">${t('resume')}</button>
          <button id="btn-restart" class="btn-emerald">${t('restart')}</button>
          <button id="btn-pause-settings" class="btn-emerald">⚙️ ${t('settings')}</button>
          <button id="btn-pause-menu" class="btn-emerald">${t('main_menu')}</button>
        </div>
      </div>
    `;
    this.modalBackdropEl.querySelector('#btn-resume')!.addEventListener('click', () => {
      this.audio.playClick();
      this.engine.resume();
    });
    this.modalBackdropEl.querySelector('#btn-restart')!.addEventListener('click', () => {
      this.audio.playClick();
      this.engine.startRun(true);
    });
    this.modalBackdropEl.querySelector('#btn-pause-settings')!.addEventListener('click', () => {
      this.audio.playClick();
      this.openModal('settings');
    });
    this.modalBackdropEl.querySelector('#btn-pause-menu')!.addEventListener('click', () => {
      this.audio.playClick();
      this.engine.returnToMenu();
    });
  }

  private renderGameOverModal(): void {
    const s = this.lastGameOverStats ?? this.engine.stats;
    const canRevive = !s.revivedUsed && this.storage.data.diamonds >= 5;
    const missionsHtml =
      s.completedMissionsThisRun.length > 0
        ? `<div class="list-row" style="color:var(--gold-bright)">📜 ${t('completed')}: ${s.completedMissionsThisRun.map((m) => t(m)).join(', ')}</div>`
        : '';

    this.modalBackdropEl.innerHTML = `
      <div class="modal-panel" style="max-width:480px">
        <div class="modal-header">
          <h2 class="modal-title">${t('game_over')}${s.isNewRecord ? `<span class="new-record-badge">${t('new_record')}</span>` : ''}</h2>
        </div>
        <div class="modal-body">
          <div class="gameover-stats">
            <div class="go-stat"><div class="go-stat-val">${Math.floor(s.score).toLocaleString()}</div><div class="go-stat-lbl">${t('score')}</div></div>
            <div class="go-stat"><div class="go-stat-val">${this.storage.data.highScore.toLocaleString()}</div><div class="go-stat-lbl">${t('best')}</div></div>
            <div class="go-stat"><div class="go-stat-val">${Math.floor(s.distance)} m</div><div class="go-stat-lbl">${t('distance')}</div></div>
            <div class="go-stat"><div class="go-stat-val">🪙 ${s.coins} &nbsp; 💎 ${s.diamonds}</div><div class="go-stat-lbl">${t('coins')} & ${t('diamonds')}</div></div>
          </div>
          ${missionsHtml}
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">
            <button id="btn-go-play" class="btn-gold">${t('play_again')}</button>
            <button id="btn-go-revive" class="btn-emerald" ${canRevive ? '' : 'disabled style="opacity:0.5"'}>
              ${s.revivedUsed ? t('revive_used') : t('revive')}
            </button>
            <div style="display:flex;gap:8px">
              <button id="btn-go-share" class="btn-emerald" style="flex:1">📤 ${t('share_score')}</button>
              <button id="btn-go-menu" class="btn-emerald" style="flex:1">${t('main_menu')}</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalBackdropEl.querySelector('#btn-go-play')!.addEventListener('click', () => {
      this.audio.playClick();
      this.engine.startRun(true);
    });
    this.modalBackdropEl.querySelector('#btn-go-revive')!.addEventListener('click', () => {
      if (this.engine.reviveWithDiamonds()) {
        this.closeModal();
      }
    });
    this.modalBackdropEl.querySelector('#btn-go-share')!.addEventListener('click', () => {
      this.audio.playClick();
      const text = `Jungle Escape 3D — Score: ${Math.floor(s.score).toLocaleString()} | Distance: ${Math.floor(s.distance)}m | Coins: ${s.coins}`;
      navigator.clipboard?.writeText?.(text).catch(() => {});
      this.showToast(t('copied_share'));
    });
    this.modalBackdropEl.querySelector('#btn-go-menu')!.addEventListener('click', () => {
      this.audio.playClick();
      this.engine.returnToMenu();
    });
  }
}
