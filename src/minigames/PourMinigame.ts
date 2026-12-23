import { PALETTE, VIEWPORT_H, VIEWPORT_W } from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { InputManager } from "../engine/InputManager";
import { AudioManager } from "../systems/AudioManager";
import { t } from "../systems/I18n";
import {
  MINIGAME_CARD,
  RESULT_BANNER_DURATION_SEC,
  type ActiveMinigame,
  type MinigameInit,
  type MinigameResult,
} from "./MinigameTypes";

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

/**
 * PourMinigame (Food & Entertainment):
 * - Rising coffee fill inside coffee_cup.png + tilted teapot.png stream
 * - Dashed gold target line with +/- 5px perfect precision (2.0x VALUE!)
 * - 100% overflow guard (OVERFLOW! 1.0x)
 * - Rising pitch Web Audio tone via AudioManager
 * - Supports both pointerdown hold AND Spacebar hold for desktop testing
 */
export class PourMinigame implements ActiveMinigame {
  public readonly id = "pour" as const;
  public readonly floorIndex: number;
  public readonly tier: 1 | 2 | 3;

  private readonly assets: AssetLoader;
  private readonly input: InputManager;
  private readonly init: MinigameInit;

  private readonly cupX = 68;
  private readonly cupY = 178;
  private readonly cupScale = 2; // 48x56 -> 96x112
  private readonly fillX = 82;
  private readonly fillW = 36;
  private readonly fillBottomY = 278;
  private readonly maxFillPx = 56; // 0..56px inside mug face
  private readonly targetFillPx = 42; // 75% target height
  private readonly perfectTolerancePx = 5; // +/- 5px precision
  private readonly fillSpeedPxPerSec = 44;

  private fillPx = 0;
  private pouring = false;
  private spaceHeld = false;
  private teapotTiltRad = -0.12;
  private elapsedSec = 0;
  private result: MinigameResult | null = null;
  private resultTimerSec = 0;
  private sparkles: Sparkle[] = [];
  private spilled = false;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;

  constructor(assets: AssetLoader, input: InputManager, init: MinigameInit) {
    this.assets = assets;
    this.input = input;
    this.init = init;
    this.floorIndex = init.floorIndex;
    this.tier = init.tier;

    this.input.setPointerInterceptor(
      {
        onDown: () => {
          this.beginPour();
          return true;
        },
        onUp: () => {
          this.endPour();
        },
      },
      "minigame",
    );

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      if (e.repeat || this.spaceHeld) return;
      this.spaceHeld = true;
      this.beginPour();
    };
    this.onKeyUpBound = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      if (!this.spaceHeld) return;
      this.spaceHeld = false;
      this.endPour();
    };

    window.addEventListener("keydown", this.onKeyDownBound);
    window.addEventListener("keyup", this.onKeyUpBound);
  }

  private beginPour(): void {
    if (this.result || this.pouring) return;
    this.pouring = true;
    AudioManager.getInstance().startPourTone(this.fillPx / this.maxFillPx);
  }

  private endPour(): void {
    if (this.result || !this.pouring) return;
    this.pouring = false;
    AudioManager.getInstance().stopPourTone();

    const diff = Math.abs(this.fillPx - this.targetFillPx);
    if (this.fillPx >= this.maxFillPx) {
      this.resolveOverflow();
    } else if (diff <= this.perfectTolerancePx) {
      this.spilled = false;
      AudioManager.getInstance().playPerfect();
      AudioManager.getInstance().haptic(25);
      this.spawnSparkles(this.fillX + this.fillW / 2, this.fillBottomY - this.fillPx, PALETTE.goldHighlight, 16);
      this.result = {
        floorIndex: this.floorIndex,
        floorName: this.init.floorName,
        tier: this.tier,
        tierName: this.init.tierName,
        qualityMultiplier: 2.0,
        bonusCrystals: 0,
        bannerText: t("mg.pour_perfect"),
        accentColor: PALETTE.goldHighlight,
        perfect: true,
      };
      this.resultTimerSec = RESULT_BANNER_DURATION_SEC;
    } else {
      AudioManager.getInstance().playCoin();
      AudioManager.getInstance().haptic(10);
      this.result = {
        floorIndex: this.floorIndex,
        floorName: this.init.floorName,
        tier: this.tier,
        tierName: this.init.tierName,
        qualityMultiplier: 1.0,
        bonusCrystals: 0,
        bannerText: t("mg.pour_good"),
        accentColor: "#9ed4ff",
        perfect: false,
      };
      this.resultTimerSec = RESULT_BANNER_DURATION_SEC;
    }
  }

  private resolveOverflow(): void {
    this.pouring = false;
    this.spilled = true;
    this.fillPx = this.maxFillPx;
    AudioManager.getInstance().stopPourTone();
    AudioManager.getInstance().playError();
    AudioManager.getInstance().haptic([20, 20]);
    this.spawnSparkles(this.fillX + this.fillW / 2, this.fillBottomY - this.maxFillPx, "#7c4728", 12);
    this.result = {
      floorIndex: this.floorIndex,
      floorName: this.init.floorName,
      tier: this.tier,
      tierName: this.init.tierName,
      qualityMultiplier: 1.0,
      bonusCrystals: 0,
      bannerText: t("mg.pour_overflow"),
      accentColor: PALETTE.crimsonAlert,
      perfect: false,
    };
    this.resultTimerSec = RESULT_BANNER_DURATION_SEC;
  }

  private spawnSparkles(x: number, y: number, color: string, count: number): void {
    if (this.init.reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 20 + Math.random() * 44;
      this.sparkles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        life: 0.55 + Math.random() * 0.3,
        color: i % 2 === 0 ? color : "#fff6e5",
      });
    }
  }

  public update(dtSec: number): void {
    this.elapsedSec += dtSec;

    const targetTilt = this.pouring ? -0.58 : -0.1;
    this.teapotTiltRad += (targetTilt - this.teapotTiltRad) * Math.min(1, dtSec * 14);

    if (this.pouring && !this.result) {
      this.fillPx = Math.min(this.maxFillPx, this.fillPx + this.fillSpeedPxPerSec * dtSec);
      AudioManager.getInstance().updatePourPitch(this.fillPx / this.maxFillPx);
      if (this.fillPx >= this.maxFillPx) {
        this.resolveOverflow();
      }
    }

    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.x += sp.vx * dtSec;
      sp.y += sp.vy * dtSec;
      sp.vy += 80 * dtSec;
      sp.life -= dtSec;
      if (sp.life <= 0) this.sparkles.splice(i, 1);
    }

    if (this.result) {
      this.resultTimerSec -= dtSec;
      if (this.resultTimerSec <= 0) {
        const done = this.result;
        this.result = null;
        this.init.onFinish(done);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const c = MINIGAME_CARD;

    // Dim backdrop covering full 216x384 viewport
    ctx.fillStyle = "rgba(20, 27, 45, 0.84)";
    ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);

    // Beveled purple modal frame
    this.assets.drawNineSlice(ctx, "panel_purple_modal", c.x, c.y, c.w, c.h, 6);

    // Title header
    this.assets.drawPixelText(ctx, t("mg.pour_title"), VIEWPORT_W / 2, c.y + 18, PALETTE.goldHighlight, {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });
    this.assets.drawPixelText(
      ctx,
      `${this.init.floorName} - T${this.tier}`,
      VIEWPORT_W / 2,
      c.y + 31,
      "#e2d6f5",
      {
        align: "center",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
        maxWidth: c.w - 20,
      },
    );

    // Warm tabletop well behind cup & teapot
    const wellX = c.x + 12;
    const wellY = c.y + 42;
    const wellW = c.w - 24;
    const wellH = 194;
    ctx.fillStyle = "#2b2135";
    ctx.fillRect(wellX, wellY, wellW, wellH);
    ctx.fillStyle = "#5c4033";
    ctx.fillRect(wellX + 1, wellY + wellH - 22, wellW - 2, 21);
    ctx.fillStyle = "#7a5843";
    ctx.fillRect(wellX + 1, wellY + wellH - 22, wellW - 2, 2);

    // Rising coffee stream from teapot spout while pouring
    const streamX = Math.round(this.fillX + this.fillW / 2);
    const liquidTopY = Math.round(this.fillBottomY - this.fillPx);
    if (this.pouring && !this.result) {
      ctx.fillStyle = "#5a321a";
      ctx.fillRect(streamX - 2, 168, 4, Math.max(0, liquidTopY - 168));
      ctx.fillStyle = "#a66d3e";
      const shimmerY = 170 + Math.floor((this.elapsedSec * 90) % 14);
      for (let sy = shimmerY; sy < liquidTopY - 4; sy += 14) {
        ctx.fillRect(streamX - 1, sy, 2, 5);
      }
    }

    // Coffee cup sprite scaled 2x (48x56 -> 96x112)
    this.assets.drawSprite(
      ctx,
      "coffee_cup",
      this.cupX,
      this.cupY,
      48 * this.cupScale,
      56 * this.cupScale,
    );

    // Cutaway glass liquid window nestled snugly inside coffee_cup.png belly
    const fillTopBound = this.fillBottomY - this.maxFillPx;
    ctx.fillStyle = "#fff6e5";
    ctx.fillRect(this.fillX - 2, fillTopBound - 2, this.fillW + 4, this.maxFillPx + 4);
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(this.fillX - 1, fillTopBound - 1, this.fillW + 2, this.maxFillPx + 2);
    ctx.fillStyle = "#2b2433";
    ctx.fillRect(this.fillX, fillTopBound, this.fillW, this.maxFillPx);

    // Subtle +/- 5px perfect target zone tint inside gauge
    const targetY = this.fillBottomY - this.targetFillPx;
    ctx.fillStyle = "rgba(247, 201, 72, 0.24)";
    ctx.fillRect(
      this.fillX,
      targetY - this.perfectTolerancePx,
      this.fillW,
      this.perfectTolerancePx * 2,
    );

    // Rising espresso liquid fill
    const fillH = Math.round(this.fillPx);
    if (fillH > 0) {
      ctx.fillStyle = "#5e3319";
      ctx.fillRect(this.fillX, this.fillBottomY - fillH, this.fillW, fillH);
      // Lighter coffee highlight column
      ctx.fillStyle = "#8a522a";
      ctx.fillRect(this.fillX + 4, this.fillBottomY - fillH, 7, fillH);
      // Creamy crema foam line at meniscus
      ctx.fillStyle = "#e6c38d";
      ctx.fillRect(this.fillX, this.fillBottomY - fillH, this.fillW, Math.min(3, fillH));
    }

    // Overflow spill drips down front of cup
    if (this.spilled) {
      ctx.fillStyle = "#5e3319";
      ctx.fillRect(this.fillX + 3, fillTopBound - 2, 5, 16);
      ctx.fillRect(this.fillX + 20, fillTopBound - 2, 4, 24);
      ctx.fillRect(this.fillX + 29, fillTopBound - 2, 4, 12);
    }

    // Crisp side vertical tick scale
    const gaugeX = this.cupX - 10;
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(gaugeX, fillTopBound - 1, 6, this.maxFillPx + 2);
    ctx.fillStyle = "#3c324a";
    ctx.fillRect(gaugeX + 1, fillTopBound, 4, this.maxFillPx);
    ctx.fillStyle = "rgba(247, 201, 72, 0.45)";
    ctx.fillRect(gaugeX + 1, targetY - this.perfectTolerancePx, 4, this.perfectTolerancePx * 2);
    if (fillH > 0) {
      ctx.fillStyle = this.spilled
        ? PALETTE.crimsonAlert
        : Math.abs(this.fillPx - this.targetFillPx) <= this.perfectTolerancePx
          ? PALETTE.goldHighlight
          : "#c78852";
      ctx.fillRect(gaugeX + 1, this.fillBottomY - fillH, 4, fillH);
    }

    // Dashed gold target line across cup & side gauge
    ctx.fillStyle = PALETTE.goldHighlight;
    for (let dx = gaugeX - 2; dx <= this.fillX + this.fillW + 8; dx += 6) {
      ctx.fillRect(dx, targetY, 4, 2);
    }
    this.assets.drawPixelText(ctx, "2x", gaugeX - 4, targetY + 1, PALETTE.goldHighlight, {
      align: "right",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });

    // Tilted teapot.png perched just above the cup spout
    const potImg = this.assets.getSprite("teapot");
    if (potImg) {
      ctx.save();
      ctx.translate(126, 162);
      ctx.rotate(this.teapotTiltRad);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(potImg, -26, -24, 58, 42);
      ctx.restore();
    }

    // Sparkles
    for (const sp of this.sparkles) {
      ctx.fillStyle = sp.color;
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 2);
    }

    // Bottom hint
    this.assets.drawPixelText(
      ctx,
      t("mg.pour_hint"),
      VIEWPORT_W / 2,
      c.y + c.h - 20,
      "#fff6e5",
      {
        align: "center",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
        maxWidth: c.w - 16,
      },
    );

    // Result banner (1.0s auto-close)
    if (this.result) {
      this.renderResultBanner(ctx, this.result);
    }
  }

  private renderResultBanner(ctx: CanvasRenderingContext2D, res: MinigameResult): void {
    const bx = 22;
    const by = 164;
    const bw = VIEWPORT_W - 44;
    const bh = 46;
    this.assets.drawNineSlice(ctx, "panel_hud_bar", bx, by, bw, bh, 4);
    ctx.strokeStyle = res.accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
    this.assets.drawPixelText(ctx, res.bannerText, VIEWPORT_W / 2, by + bh / 2, res.accentColor, {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
      maxWidth: bw - 14,
    });
  }

  public getDebugState(): Record<string, unknown> {
    return {
      id: this.id,
      floorIndex: this.floorIndex,
      tier: this.tier,
      pouring: this.pouring,
      fillPx: Math.round(this.fillPx * 10) / 10,
      targetFillPx: this.targetFillPx,
      maxFillPx: this.maxFillPx,
      tolerance: this.perfectTolerancePx,
      result: this.result,
    };
  }

  public destroy(): void {
    AudioManager.getInstance().stopPourTone();
    window.removeEventListener("keydown", this.onKeyDownBound);
    window.removeEventListener("keyup", this.onKeyUpBound);
    this.input.setPointerInterceptor(null, "minigame");
  }
}
