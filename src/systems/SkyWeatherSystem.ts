import { VIEWPORT_H, VIEWPORT_W } from "../config/ThemeConstants";
import type { SeasonId } from "../models/GameTypes";

export type SkyPhase = "sunrise" | "day" | "golden" | "night";
export type WeatherType = "clear" | "rain" | "snow";

export const ALL_SEASONS: readonly SeasonId[] = ["spring", "summer", "autumn", "winter"] as const;

interface SkyPalette {
  bands: readonly [string, string, string, string];
  showStars: boolean;
  starAlpha: number;
  cloudColor: string;
  orbColor: string;
}

const SKY_PALETTES: Record<SkyPhase, SkyPalette> = {
  sunrise: {
    bands: ["#5b4b8a", "#c9748b", "#f2a97e", "#fbd9a0"],
    showStars: true,
    starAlpha: 0.35,
    cloudColor: "rgba(255, 228, 200, 0.55)",
    orbColor: "#ffe49e",
  },
  day: {
    bands: ["#4d7bb5", "#6ca0d9", "#98ccf5", "#c8e6fb"],
    showStars: false,
    starAlpha: 0,
    cloudColor: "rgba(255, 246, 229, 0.58)",
    orbColor: "#fff4b8",
  },
  golden: {
    bands: ["#6a4c7a", "#b86464", "#e3914f", "#f7cc78"],
    showStars: true,
    starAlpha: 0.25,
    cloudColor: "rgba(255, 222, 174, 0.52)",
    orbColor: "#ffd870",
  },
  night: {
    bands: ["#161b33", "#232c52", "#313f6e", "#46588c"],
    showStars: true,
    starAlpha: 0.95,
    cloudColor: "rgba(180, 198, 232, 0.2)",
    orbColor: "#fff4cc",
  },
};

const SKY_CYCLE_ORDER: readonly SkyPhase[] = ["sunrise", "day", "golden", "night"] as const;
const WEATHER_CYCLE_ORDER: readonly WeatherType[] = ["clear", "rain", "snow"] as const;

interface StarPoint {
  x: number;
  y: number;
  phase: number;
  size: 1 | 2;
}

interface WeatherParticle {
  x: number;
  y: number;
  speed: number;
  drift: number;
  len: number;
}

const FIXED_STARS: readonly StarPoint[] = [
  { x: 48, y: 34, phase: 0.2, size: 1 },
  { x: 66, y: 62, phase: 1.4, size: 2 },
  { x: 88, y: 28, phase: 2.3, size: 1 },
  { x: 112, y: 52, phase: 3.1, size: 1 },
  { x: 138, y: 32, phase: 0.9, size: 2 },
  { x: 162, y: 66, phase: 4.0, size: 1 },
  { x: 186, y: 38, phase: 2.7, size: 1 },
  { x: 202, y: 58, phase: 5.1, size: 2 },
  { x: 56, y: 112, phase: 0.6, size: 1 },
  { x: 96, y: 126, phase: 2.0, size: 1 },
  { x: 146, y: 118, phase: 3.8, size: 1 },
  { x: 184, y: 132, phase: 1.2, size: 1 },
  { x: 74, y: 184, phase: 4.4, size: 1 },
  { x: 128, y: 172, phase: 2.9, size: 1 },
  { x: 172, y: 196, phase: 0.4, size: 1 },
  { x: 60, y: 244, phase: 1.7, size: 1 },
  { x: 152, y: 238, phase: 3.5, size: 1 },
  { x: 198, y: 252, phase: 5.5, size: 1 },
];

const SUMMER_FIREWORKS = [
  { x: 46, y: 74, period: 3.4, phase: 0.0, color: "#ffd870" },
  { x: 184, y: 78, period: 3.8, phase: 1.1, color: "#f5a4c2" },
  { x: 114, y: 84, period: 4.2, phase: 2.1, color: "#7ed1c8" },
  { x: 78, y: 68, period: 4.6, phase: 3.0, color: "#ffb86c" },
] as const;

/**
 * Step 11 & Step 17 real-time local-clock pixel skybox, weather & Seasonal Festivals:
 * - Sky phases: Sunrise (5-8), Day (8-17), Golden Hour (17-20), Night (20-5)
 * - Weather cycle (10-15 min): Clear 65%, Cozy Rain 25%, Light Snow 10%
 * - Seasonal Festivals (zero server calls, browser `new Date().getMonth()`):
 *   Spring (Mar–May): cherry petals | Summer (Jun–Aug): night fireworks
 *   Autumn (Sep–Nov): amber/crimson leaves | Winter (Dec–Feb): gentle falling snow
 */
export class SkyWeatherSystem {
  private static instance: SkyWeatherSystem | null = null;

  private overrideSky: SkyPhase | null = null;
  private overrideSeason: SeasonId | null = null;
  private weather: WeatherType = "clear";
  private weatherTimerSec = 0;
  private timeSec = 0;
  private readonly particles: WeatherParticle[] = [];
  private readonly seasonParticles: WeatherParticle[] = [];

  private constructor() {
    this.rollNextWeatherDuration();
    for (let i = 0; i < 42; i++) {
      this.particles.push({
        x: Math.random() * VIEWPORT_W,
        y: Math.random() * VIEWPORT_H,
        speed: 90 + Math.random() * 65,
        drift: -28 - Math.random() * 14,
        len: 4 + Math.floor(Math.random() * 4),
      });
    }
    for (let i = 0; i < 20; i++) {
      this.seasonParticles.push({
        x: Math.random() * VIEWPORT_W,
        y: Math.random() * VIEWPORT_H,
        speed: 14 + Math.random() * 14,
        drift: -10 + Math.random() * 20,
        len: i,
      });
    }
  }

  public static getInstance(): SkyWeatherSystem {
    if (!SkyWeatherSystem.instance) {
      SkyWeatherSystem.instance = new SkyWeatherSystem();
    }
    return SkyWeatherSystem.instance;
  }

  private rollNextWeatherDuration(): void {
    this.weatherTimerSec = (10 + Math.random() * 5) * 60;
  }

  private rollWeather(): WeatherType {
    const r = Math.random();
    if (r < 0.65) return "clear";
    if (r < 0.9) return "rain";
    return "snow";
  }

  public getSeason(date = new Date()): SeasonId {
    if (this.overrideSeason) return this.overrideSeason;
    const m = date.getMonth(); // 0=Jan .. 11=Dec
    if (m >= 2 && m <= 4) return "spring";
    if (m >= 5 && m <= 7) return "summer";
    if (m >= 8 && m <= 10) return "autumn";
    return "winter";
  }

  public getSeasonOverride(): SeasonId | null {
    return this.overrideSeason;
  }

  public setSeasonOverride(season: SeasonId | null): void {
    this.overrideSeason = season;
  }

  public getSkyPhase(date = new Date()): SkyPhase {
    if (this.overrideSky) return this.overrideSky;
    const h = date.getHours();
    if (h >= 5 && h < 8) return "sunrise";
    if (h >= 8 && h < 17) return "day";
    if (h >= 17 && h < 20) return "golden";
    return "night";
  }

  public getWeather(): WeatherType {
    return this.weather;
  }

  public isCozyRain(): boolean {
    return this.weather === "rain";
  }

  /** +20% COZY RUSH sales boost on Food floors during Cozy Rain. */
  public getFoodSalesMultiplier(): number {
    return this.weather === "rain" ? 1.2 : 1.0;
  }

  public setStateForTest(sky: SkyPhase | null, weather: WeatherType): void {
    this.overrideSky = sky;
    this.weather = weather;
    this.rollNextWeatherDuration();
  }

  /** Cycles sky phase + weather for DevCheatModal / QA inspection. */
  public cycleSkyWeather(): { sky: SkyPhase; weather: WeatherType } {
    const curSky = this.getSkyPhase();
    const skyIdx = SKY_CYCLE_ORDER.indexOf(curSky);
    const weatherIdx = WEATHER_CYCLE_ORDER.indexOf(this.weather);

    const nextWeather = WEATHER_CYCLE_ORDER[(weatherIdx + 1) % WEATHER_CYCLE_ORDER.length];
    const nextSky =
      nextWeather === "clear"
        ? SKY_CYCLE_ORDER[(skyIdx + 1) % SKY_CYCLE_ORDER.length]
        : curSky;

    this.overrideSky = nextSky;
    this.weather = nextWeather;
    this.rollNextWeatherDuration();
    return { sky: nextSky, weather: nextWeather };
  }

  public update(dtSec: number): void {
    const dt = Math.min(0.05, Math.max(0, dtSec));
    this.timeSec += dt;

    this.weatherTimerSec -= dt;
    if (this.weatherTimerSec <= 0) {
      this.weather = this.rollWeather();
      this.rollNextWeatherDuration();
    }

    // Update gentle seasonal drifting particles (petals / leaves / winter snow)
    for (const p of this.seasonParticles) {
      p.x += (p.drift + Math.sin(this.timeSec * 1.3 + p.len) * 8) * dt;
      p.y += p.speed * dt;
      if (p.y > VIEWPORT_H + 8) {
        p.y = -6;
        p.x = Math.random() * VIEWPORT_W;
      }
      if (p.x < -8) p.x = VIEWPORT_W + 4;
      if (p.x > VIEWPORT_W + 8) p.x = -4;
    }

    if (this.weather === "clear") return;

    const isRain = this.weather === "rain";
    for (const p of this.particles) {
      if (isRain) {
        p.x += p.drift * dt;
        p.y += p.speed * dt;
      } else {
        p.x += Math.sin(this.timeSec * 1.4 + p.len) * 8 * dt;
        p.y += p.speed * 0.22 * dt;
      }
      if (p.y > VIEWPORT_H + 8) {
        p.y = -8;
        p.x = Math.random() * (VIEWPORT_W + 40);
      }
      if (p.x < -12) {
        p.x = VIEWPORT_W + 8;
      }
    }
  }

  /**
   * Draws stepped pixel sky gradient behind the tower AND visible through transparent apartment windows.
   */
  public renderSkyBackdrop(
    ctx: CanvasRenderingContext2D,
    groundScreenY: number,
    roofScreenY: number,
    reducedMotion: boolean,
  ): void {
    const sky = this.getSkyPhase();
    const season = this.getSeason();
    const pal = SKY_PALETTES[sky];

    const bandH = Math.ceil(VIEWPORT_H / 4);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = pal.bands[i];
      ctx.fillRect(0, i * bandH, VIEWPORT_W, bandH + 1);
    }

    if (this.weather === "rain") {
      ctx.fillStyle = "rgba(32, 42, 66, 0.28)";
      ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);
    } else if (this.weather === "snow") {
      ctx.fillStyle = "rgba(220, 232, 248, 0.16)";
      ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);
    }

    if (pal.showStars) {
      for (const s of FIXED_STARS) {
        const twinkle = reducedMotion ? 1 : 0.45 + 0.55 * Math.sin(this.timeSec * 2.8 + s.phase);
        const alpha = pal.starAlpha * twinkle;
        if (alpha < 0.18) continue;
        ctx.fillStyle = `rgba(255, 246, 224, ${alpha.toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }
    }

    // Step 17 Summer Night Market: pixel fireworks bursts in the night sky!
    if (season === "summer" && sky === "night") {
      for (const fw of SUMMER_FIREWORKS) {
        const progress = ((this.timeSec + fw.phase) % fw.period) / 1.9;
        if (progress > 1) continue;
        const radius = reducedMotion ? 9 : Math.round(3 + progress * 16);
        const alpha = Math.max(0, 1 - progress * 0.9);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = fw.color;
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          const fx = Math.round(fw.x + Math.cos(ang) * radius);
          const fy = Math.round(fw.y + Math.sin(ang) * radius);
          ctx.fillRect(fx, fy, 2, 2);
          if (radius >= 7) {
            ctx.fillRect(
              Math.round(fw.x + Math.cos(ang) * (radius - 4)),
              Math.round(fw.y + Math.sin(ang) * (radius - 4)),
              1,
              1,
            );
          }
        }
        ctx.fillStyle = "#fff6e5";
        ctx.fillRect(fw.x, fw.y, 2, 2);
        ctx.restore();
      }
    }

    const cloudY = Math.round(Math.max(24, Math.min(groundScreenY - 120, roofScreenY - 42)));
    if (roofScreenY > 20) {
      ctx.fillStyle = pal.orbColor;
      const orbX = sky === "night" ? 182 : sky === "golden" ? 168 : 176;
      const orbY = Math.max(26, cloudY - 4);
      ctx.fillRect(orbX, orbY, 10, 10);
      if (sky === "night") {
        ctx.fillStyle = pal.bands[0];
        ctx.fillRect(orbX + 4, orbY, 6, 7);
      }

      const drift = reducedMotion ? 0 : Math.round(Math.sin(this.timeSec * 0.22) * 8);
      ctx.fillStyle = pal.cloudColor;
      ctx.fillRect(50 + drift, cloudY + 4, 26, 5);
      ctx.fillRect(56 + drift, cloudY, 14, 4);
      ctx.fillRect(140 - drift, cloudY + 12, 28, 5);
      ctx.fillRect(146 - drift, cloudY + 8, 16, 4);
    }
  }

  /** Draws active weather (rain/snow) plus seasonal festival drifting petals, leaves, or winter snow. */
  public renderWeatherOverlay(ctx: CanvasRenderingContext2D, reducedMotion: boolean): void {
    const season = this.getSeason();
    ctx.save();

    // Seasonal festival ambient particles
    if (season === "spring" || season === "autumn" || season === "winter") {
      for (let i = 0; i < this.seasonParticles.length; i++) {
        if (reducedMotion && i % 2 === 1) continue;
        const p = this.seasonParticles[i];
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        if (season === "spring") {
          ctx.fillStyle = i % 2 === 0 ? "#f5a4c2" : "#ffd1e0";
          ctx.fillRect(px, py, 2, 2);
        } else if (season === "autumn") {
          ctx.fillStyle = i % 3 === 0 ? "#d93848" : i % 3 === 1 ? "#d97736" : "#e0aa2b";
          ctx.fillRect(px, py, 2, 2);
        } else if (season === "winter" && this.weather === "clear") {
          ctx.fillStyle = "rgba(255, 250, 244, 0.78)";
          ctx.fillRect(px, py, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1);
        }
      }
    }

    if (this.weather !== "clear") {
      const isRain = this.weather === "rain";
      for (let i = 0; i < this.particles.length; i++) {
        if (reducedMotion && i % 2 === 1) continue;
        const p = this.particles[i];
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        if (isRain) {
          ctx.fillStyle = "rgba(182, 222, 255, 0.55)";
          ctx.fillRect(px, py, 1, p.len);
          ctx.fillRect(px - 1, py + Math.floor(p.len / 2), 1, Math.ceil(p.len / 2));
        } else {
          ctx.fillStyle = "rgba(255, 250, 244, 0.85)";
          const sz = i % 3 === 0 ? 2 : 1;
          ctx.fillRect(px, py, sz, sz);
        }
      }
    }
    ctx.restore();
  }
}
