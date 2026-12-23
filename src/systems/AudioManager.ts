export type SfxKey = "tap" | "coin" | "ding" | "perfect" | "build" | "error";

const SFX_KEYS: readonly SfxKey[] = ["tap", "coin", "ding", "perfect", "build", "error"] as const;

/**
 * Web Audio manager for Happy High-Rise.
 * - Loads audio via `${import.meta.env.BASE_URL}assets/audio/...` (.wav fallback built in)
 * - Resumes AudioContext on EVERY pointerdown and visibilitychange (visible)
 * - Independent BGM/SFX GainNodes + smooth setMenuDuck() ramp
 * - Subtle pitch randomization on SFX + navigator.vibrate haptic helper
 */
export class AudioManager {
  private static instance: AudioManager | null = null;

  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmBuffer: AudioBuffer | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private readonly sfxBuffers = new Map<SfxKey, AudioBuffer>();

  private bgmVolume = 0.55;
  private sfxVolume = 0.7;
  private hapticsEnabled = true;
  private menuDucked = false;
  private loadingPromise: Promise<void> | null = null;
  private unlocked = false;
  private cleanupListeners: Array<() => void> = [];

  public static getInstance(): AudioManager {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioManager();
    }
    return AudioManager.instance;
  }

  public init(): void {
    if (this.cleanupListeners.length > 0 || typeof window === "undefined") return;

    const onPointerDown = () => {
      void this.resumeContext();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void this.resumeContext();
      }
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    this.cleanupListeners.push(() => {
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    });
  }

  public destroy(): void {
    for (const off of this.cleanupListeners) off();
    this.cleanupListeners = [];
    this.stopBgm();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const bgmGain = ctx.createGain();
    const duckGain = ctx.createGain();
    const sfxGain = ctx.createGain();

    bgmGain.gain.value = this.bgmVolume;
    duckGain.gain.value = this.menuDucked ? 0.35 : 1.0;
    sfxGain.gain.value = this.sfxVolume;

    bgmGain.connect(duckGain);
    duckGain.connect(ctx.destination);
    sfxGain.connect(ctx.destination);

    this.ctx = ctx;
    this.bgmGain = bgmGain;
    this.duckGain = duckGain;
    this.sfxGain = sfxGain;
    return ctx;
  }

  public async resumeContext(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // Autoplay policies may still block until direct user gesture
      }
    }

    if (!this.loadingPromise) {
      this.loadingPromise = this.preloadAll();
    }
    await this.loadingPromise;

    if (!this.unlocked && ctx.state === "running") {
      this.unlocked = true;
      this.startBgm();
    } else if (ctx.state === "running" && this.bgmBuffer && !this.bgmSource) {
      this.startBgm();
    }
  }

  private async fetchAndDecode(relativePathNoExt: string): Promise<AudioBuffer | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;

    const url = `${import.meta.env.BASE_URL}${relativePathNoExt}.wav`;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }

  private async preloadAll(): Promise<void> {
    const bgm = await this.fetchAndDecode("assets/audio/bgm/lofi_85bpm");
    if (bgm) this.bgmBuffer = bgm;

    await Promise.all(
      SFX_KEYS.map(async (key) => {
        const buf = await this.fetchAndDecode(`assets/audio/sfx/${key}`);
        if (buf) this.sfxBuffers.set(key, buf);
      }),
    );
  }

  public startBgm(): void {
    if (!this.ctx || !this.bgmBuffer || !this.bgmGain || this.bgmSource) return;
    if (this.ctx.state !== "running") return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.bgmBuffer;
    src.loop = true;
    src.connect(this.bgmGain);
    src.start(0);
    this.bgmSource = src;
  }

  public stopBgm(): void {
    if (!this.bgmSource) return;
    try {
      this.bgmSource.stop();
    } catch {
      // Ignore if already stopped
    }
    this.bgmSource.disconnect();
    this.bgmSource = null;
  }

  public setBgmVolume(volume: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, volume));
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
    }
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }

  public setMenuDuck(ducked: boolean): void {
    this.menuDucked = ducked;
    if (this.duckGain && this.ctx) {
      const target = ducked ? 0.35 : 1.0;
      this.duckGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public playSfx(key: SfxKey, pitchJitter = 0.04): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== "running") return;
    if (this.sfxVolume <= 0.001) return;

    const buf = this.sfxBuffers.get(key);
    if (!buf) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const jitter = pitchJitter > 0 ? 1 + (Math.random() * 2 - 1) * pitchJitter : 1;
    src.playbackRate.value = jitter;
    src.connect(this.sfxGain);
    src.start(0);
  }

  public playTap(): void {
    this.playSfx("tap", 0.05);
  }
  public playCoin(): void {
    this.playSfx("coin", 0.04);
  }
  public playDing(): void {
    this.playSfx("ding", 0.015);
  }
  public playPerfect(): void {
    this.playSfx("perfect", 0.02);
  }
  public playBuild(): void {
    this.playSfx("build", 0.04);
  }
  public playError(): void {
    this.playSfx("error", 0.03);
  }

  public haptic(ms: number | number[] = 12): void {
    if (!this.hapticsEnabled) return;
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore browsers blocking vibrate outside gesture
      }
    }
  }
}
