import type { RadioStationId } from "../models/GameTypes";

export type SfxKey = "tap" | "coin" | "ding" | "perfect" | "build" | "error";

export const ALL_RADIO_STATIONS: readonly RadioStationId[] = [
  "rainy_rhodes",
  "cafe_bossa",
  "midnight_jazz",
  "chiptune_arcade",
] as const;

const RADIO_TRACK_PATHS: Readonly<Record<RadioStationId, string>> = {
  rainy_rhodes: "assets/audio/bgm/radio_rainy_rhodes",
  cafe_bossa: "assets/audio/bgm/radio_cafe_bossa",
  midnight_jazz: "assets/audio/bgm/radio_midnight_jazz",
  chiptune_arcade: "assets/audio/bgm/radio_chiptune_arcade",
};

const SFX_KEYS: readonly SfxKey[] = ["tap", "coin", "ding", "perfect", "build", "error"] as const;

/**
 * Web Audio manager for Happy High-Rise.
 * - Step 17 Tower Radio: 4 seamless procedural stations with click-free crossfades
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
  private bgmSourceGain: GainNode | null = null;
  private readonly radioBuffers = new Map<RadioStationId, AudioBuffer>();
  private currentStation: RadioStationId = "rainy_rhodes";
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

  public getRadioStation(): RadioStationId {
    return this.currentStation;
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
    this.stopPourTone();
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

  private async loadStationBuffer(stationId: RadioStationId): Promise<AudioBuffer | null> {
    const cached = this.radioBuffers.get(stationId);
    if (cached) return cached;
    const buf = await this.fetchAndDecode(RADIO_TRACK_PATHS[stationId]);
    if (buf) this.radioBuffers.set(stationId, buf);
    return buf;
  }

  private async preloadAll(): Promise<void> {
    const initial = await this.loadStationBuffer(this.currentStation);
    if (initial) {
      this.bgmBuffer = initial;
    } else {
      const fallback = await this.fetchAndDecode("assets/audio/bgm/lofi_85bpm");
      if (fallback) this.bgmBuffer = fallback;
    }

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
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(1.0, this.ctx.currentTime + 0.18);
    src.buffer = this.bgmBuffer;
    src.loop = true;
    src.connect(g);
    g.connect(this.bgmGain);
    src.start(0);
    this.bgmSource = src;
    this.bgmSourceGain = g;
  }

  public stopBgm(): void {
    if (!this.bgmSource) return;
    try {
      this.bgmSource.stop();
    } catch {
      // Ignore if already stopped
    }
    this.bgmSource.disconnect();
    this.bgmSourceGain?.disconnect();
    this.bgmSource = null;
    this.bgmSourceGain = null;
  }

  /**
   * Smoothly crossfades to the requested Tower Radio station with zero audio clicks.
   */
  public async setRadioStation(stationId: RadioStationId): Promise<void> {
    if (!ALL_RADIO_STATIONS.includes(stationId)) return;
    const changed = stationId !== this.currentStation;
    this.currentStation = stationId;

    const ctx = this.ctx;
    if (!ctx || !this.bgmGain) return;
    const nextBuf = await this.loadStationBuffer(stationId);
    if (!nextBuf || this.currentStation !== stationId) return;
    this.bgmBuffer = nextBuf;

    if (ctx.state !== "running") return;
    if (!changed && this.bgmSource) return;

    const now = ctx.currentTime;
    const oldSrc = this.bgmSource;
    const oldGain = this.bgmSourceGain;
    if (oldSrc && oldGain) {
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
        oldGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        oldSrc.stop(now + 0.16);
      } catch {
        // Ignore already stopped
      }
      window.setTimeout(() => {
        try {
          oldSrc.disconnect();
          oldGain.disconnect();
        } catch {
          // Ignore
        }
      }, 220);
    }

    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(1.0, now + 0.18);
    src.buffer = nextBuf;
    src.loop = true;
    src.connect(g);
    g.connect(this.bgmGain);
    src.start(now);
    this.bgmSource = src;
    this.bgmSourceGain = g;
  }

  public cycleRadioStation(): RadioStationId {
    const idx = ALL_RADIO_STATIONS.indexOf(this.currentStation);
    const next = ALL_RADIO_STATIONS[(idx + 1) % ALL_RADIO_STATIONS.length];
    void this.setRadioStation(next);
    return next;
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

  private pourOsc: OscillatorNode | null = null;
  private pourGain: GainNode | null = null;

  public startPourTone(initialProgress01 = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== "running" || this.sfxVolume <= 0.001) return;
    if (this.pourOsc) {
      this.updatePourPitch(initialProgress01);
      return;
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    const clamped = Math.max(0, Math.min(1, initialProgress01));
    osc.frequency.setValueAtTime(220 + clamped * 560, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();
    this.pourOsc = osc;
    this.pourGain = gain;
  }

  public updatePourPitch(progress01: number): void {
    if (!this.ctx || !this.pourOsc) return;
    const clamped = Math.max(0, Math.min(1, progress01));
    this.pourOsc.frequency.setTargetAtTime(220 + clamped * 560, this.ctx.currentTime, 0.025);
  }

  public stopPourTone(): void {
    const osc = this.pourOsc;
    const gain = this.pourGain;
    this.pourOsc = null;
    this.pourGain = null;
    if (!osc || !gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.015);
      osc.stop(now + 0.06);
      window.setTimeout(() => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      }, 90);
    } catch {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore
      }
    }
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
