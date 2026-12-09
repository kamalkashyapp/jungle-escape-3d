import { SettingsData } from './types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private bgm: HTMLAudioElement | null = null;
  private unlocked = false;
  private settings: SettingsData;
  private birdTimer = 0;

  constructor(settings: SettingsData) {
    this.settings = settings;
  }

  public applySettings(settings: SettingsData): void {
    this.settings = settings;
    if (this.bgm) {
      this.bgm.volume = settings.muted ? 0 : Math.max(0, Math.min(1, settings.musicVolume * 0.65));
    }
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.bgm && this.bgm.paused && !this.settings.muted) {
        void this.bgm.play().catch(() => {});
      }
      return;
    }
    this.unlocked = true;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    } catch {
      this.ctx = null;
    }

    try {
      this.bgm = new Audio('assets/audio/jungle_theme.mp3');
      this.bgm.loop = true;
      this.bgm.volume = this.settings.muted ? 0 : Math.max(0, Math.min(1, this.settings.musicVolume * 0.65));
      void this.bgm.play().catch(() => {});
    } catch {
      this.bgm = null;
    }
  }

  public updateAmbience(dt: number, inGame: boolean): void {
    if (!this.unlocked || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = inGame ? 4.5 + Math.random() * 5.0 : 3.5 + Math.random() * 4.5;
      this.playBirdChirp();
    }
  }

  private sfxGain(): number {
    if (this.settings.muted) return 0;
    return Math.max(0, Math.min(1, this.settings.sfxVolume));
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    vol = 0.2,
    delay = 0
  ): void {
    const gScale = this.sfxGain();
    if (!this.ctx || gScale <= 0.001) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol * gScale, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, vol = 0.16, delay = 0): void {
    const gScale = this.sfxGain();
    if (!this.ctx || gScale <= 0.001) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();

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
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol * gScale, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  public playClick(): void {
    this.playTone(620, 880, 0.06, 'triangle', 0.14);
  }

  public playFootstep(): void {
    const freq = 220 + Math.random() * 90;
    this.playNoise(0.045, freq, 0.08);
  }

  public playLaneSwitch(): void {
    this.playTone(280, 420, 0.07, 'sine', 0.11);
  }

  public playJump(superJump = false): void {
    this.playTone(superJump ? 260 : 210, superJump ? 760 : 540, 0.18, 'triangle', 0.2);
    this.playNoise(0.1, 900, 0.07);
  }

  public playSlide(): void {
    this.playNoise(0.24, 520, 0.16);
    this.playTone(240, 120, 0.18, 'sine', 0.1);
  }

  public playCoin(combo = 0): void {
    const pitch = Math.min(1.5, 1 + (combo % 12) * 0.04);
    this.playTone(920 * pitch, 1380 * pitch, 0.09, 'sine', 0.18);
    this.playTone(1380 * pitch, 1840 * pitch, 0.1, 'triangle', 0.11, 0.045);
  }

  public playDiamond(): void {
    this.playTone(1046, 1568, 0.12, 'sine', 0.22);
    this.playTone(1318, 2093, 0.16, 'triangle', 0.18, 0.06);
    this.playTone(1568, 2637, 0.2, 'sine', 0.15, 0.12);
  }

  public playChest(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.16, 'triangle', 0.2, idx * 0.065);
    });
  }

  public playPowerUp(): void {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.05, 0.18, 'sawtooth', 0.11, idx * 0.055);
    });
  }

  public playNearMiss(): void {
    this.playNoise(0.14, 1400, 0.14);
    this.playTone(90, 55, 0.12, 'sine', 0.25);
    this.playTone(95, 52, 0.12, 'sine', 0.22, 0.14);
  }

  public playStumble(): void {
    this.playNoise(0.22, 260, 0.26);
    this.playTone(150, 58, 0.24, 'sawtooth', 0.2);
  }

  public playShieldBreak(): void {
    this.playTone(800, 260, 0.22, 'triangle', 0.22);
    this.playNoise(0.18, 2200, 0.18);
  }

  public playGuardianStomp(): void {
    this.playTone(88, 34, 0.3, 'sine', 0.34);
    this.playNoise(0.22, 160, 0.22);
  }

  public playGameOver(): void {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.28, 'triangle', 0.22, idx * 0.14);
    });
  }

  public playBirdChirp(): void {
    const base = 1800 + Math.random() * 900;
    this.playTone(base, base * 1.32, 0.065, 'sine', 0.04);
    this.playTone(base * 1.2, base * 0.95, 0.07, 'sine', 0.035, 0.08);
  }
}
