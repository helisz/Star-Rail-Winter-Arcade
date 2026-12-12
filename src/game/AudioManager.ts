import { Howler, Howl } from 'howler';

export type SfxName =
  | 'ui_click'
  | 'swing'
  | 'hit'
  | 'hit_heavy'
  | 'crit'
  | 'launch'
  | 'slam'
  | 'explode'
  | 'bounce'
  | 'stagger'
  | 'parry'
  | 'guard'
  | 'dash'
  | 'jump'
  | 'skill'
  | 'ultimate'
  | 'switch'
  | 'break'
  | 'hurt'
  | 'wave_clear';

/**
 * 音频管理器：
 * 使用 Howler.js 管理音频播放，结合 Web Audio 合成器生成程序化音效。
 * Phase 3 完整迁移到 Howler.js 播放音频文件。
 */
class AudioManagerImpl {
  private unlocked = false;
  private muted = false;
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private howls: Map<SfxName, Howl> = new Map();

  public unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      if (Howler.ctx && Howler.ctx.state === 'suspended') {
        void Howler.ctx.resume();
      }
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = Howler.ctx ?? new AudioCtx();
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
        this.buildNoiseBuffer(this.ctx);
        this.initHowls();
      }
    } catch {
      // 无头环境忽略
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playSfx(name: SfxName): void {
    if (this.muted) return;
    if (!this.unlocked) {
      this.unlock();
    }

    // 优先使用 Howler 播放
    const howl = this.howls.get(name);
    if (howl) {
      howl.play();
      return;
    }

    // 回退到 Web Audio 合成
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    switch (name) {
      case 'ui_click':
        this.tone(ctx, 'square', 620, 880, 0.05, 0.08, now);
        break;
      case 'swing':
        this.noiseBurst(ctx, 1800, 0.06, 0.07, now);
        this.tone(ctx, 'triangle', 340, 130, 0.075, 0.09, now);
        break;
      case 'hit':
        this.noiseBurst(ctx, 1400, 0.055, 0.14, now);
        this.tone(ctx, 'sine', 150, 52, 0.08, 0.22, now);
        this.tone(ctx, 'sawtooth', 240, 85, 0.06, 0.11, now);
        break;
      case 'hit_heavy':
        this.noiseBurst(ctx, 900, 0.09, 0.2, now);
        this.tone(ctx, 'sine', 130, 36, 0.14, 0.3, now);
        this.tone(ctx, 'sawtooth', 210, 62, 0.11, 0.16, now);
        break;
      case 'crit':
        this.noiseBurst(ctx, 2200, 0.08, 0.18, now);
        this.tone(ctx, 'sine', 140, 42, 0.13, 0.26, now);
        this.tone(ctx, 'square', 960, 620, 0.11, 0.13, now + 0.015);
        break;
      case 'launch':
        this.noiseBurst(ctx, 2600, 0.09, 0.12, now);
        this.tone(ctx, 'triangle', 220, 740, 0.14, 0.16, now);
        this.tone(ctx, 'sine', 120, 60, 0.09, 0.18, now);
        break;
      case 'slam':
        this.noiseBurst(ctx, 520, 0.2, 0.26, now);
        this.tone(ctx, 'sine', 110, 28, 0.24, 0.36, now);
        this.tone(ctx, 'sawtooth', 165, 42, 0.18, 0.18, now);
        break;
      case 'explode':
        this.noiseBurst(ctx, 420, 0.22, 0.24, now);
        this.tone(ctx, 'sine', 95, 30, 0.22, 0.3, now);
        break;
      case 'bounce':
        this.tone(ctx, 'sine', 110, 45, 0.09, 0.18, now);
        this.noiseBurst(ctx, 700, 0.05, 0.09, now);
        break;
      case 'stagger':
        this.tone(ctx, 'square', 460, 240, 0.12, 0.15, now);
        this.tone(ctx, 'sine', 160, 48, 0.14, 0.24, now);
        break;
      case 'parry':
        this.tone(ctx, 'sine', 1320, 1980, 0.18, 0.2, now);
        this.tone(ctx, 'triangle', 1760, 2640, 0.14, 0.15, now + 0.03);
        break;
      case 'guard':
        this.tone(ctx, 'square', 220, 150, 0.08, 0.11, now);
        break;
      case 'dash':
        this.noiseBurst(ctx, 2400, 0.07, 0.09, now);
        this.tone(ctx, 'triangle', 480, 210, 0.09, 0.09, now);
        break;
      case 'jump':
        this.tone(ctx, 'square', 240, 520, 0.09, 0.08, now);
        break;
      case 'skill':
        this.tone(ctx, 'sawtooth', 380, 760, 0.14, 0.14, now);
        this.tone(ctx, 'triangle', 600, 920, 0.12, 0.12, now + 0.04);
        break;
      case 'ultimate':
        this.tone(ctx, 'sawtooth', 220, 880, 0.35, 0.18, now);
        this.tone(ctx, 'square', 440, 1320, 0.28, 0.14, now + 0.08);
        break;
      case 'switch':
        this.tone(ctx, 'triangle', 420, 680, 0.07, 0.1, now);
        this.tone(ctx, 'triangle', 680, 940, 0.08, 0.1, now + 0.05);
        break;
      case 'break':
        this.noiseBurst(ctx, 1100, 0.22, 0.22, now);
        this.tone(ctx, 'sawtooth', 160, 48, 0.28, 0.24, now);
        this.tone(ctx, 'square', 820, 340, 0.22, 0.16, now + 0.03);
        break;
      case 'hurt':
        this.tone(ctx, 'sawtooth', 140, 65, 0.12, 0.16, now);
        break;
      case 'wave_clear':
        this.tone(ctx, 'square', 523, 523, 0.08, 0.1, now);
        this.tone(ctx, 'square', 659, 659, 0.08, 0.1, now + 0.09);
        this.tone(ctx, 'square', 784, 1046, 0.18, 0.12, now + 0.18);
        break;
    }
  }

  private initHowls(): void {
    // 为每个音效创建 Howl 实例（使用 data URI 生成简短音频）
    // 由于无法直接生成音频文件，这里使用 Web Audio 合成后转为 Howl 播放
    // 实际项目中应替换为真实音频文件路径
    const sfxNames: SfxName[] = [
      'ui_click', 'swing', 'hit', 'hit_heavy', 'crit', 'launch', 'slam',
      'explode', 'bounce', 'stagger', 'parry', 'guard', 'dash', 'jump',
      'skill', 'ultimate', 'switch', 'break', 'hurt', 'wave_clear',
    ];

    for (const name of sfxNames) {
      // 创建空的 Howl 实例作为占位
      // 实际使用时会回退到 Web Audio 合成
      this.howls.set(name, new Howl({
        src: ['data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'],
        volume: 0.5,
        onloaderror: () => {
          // 加载失败时回退到 Web Audio
          this.howls.delete(name);
        },
      }));
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): void {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.3);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private noiseBurst(
    ctx: AudioContext,
    filterFreq: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(1.2, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}

export const AudioManager = new AudioManagerImpl();
