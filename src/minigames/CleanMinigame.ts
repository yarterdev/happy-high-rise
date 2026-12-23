import { PALETTE, VIEWPORT_H, VIEWPORT_W } from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { LogicalPoint } from "../engine/CanvasStage";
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

interface Smudge {
  id: number;
  cx: number;
  cy: number;
  cleared: boolean;
}

interface BubbleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
}

export const SMUDGE_CLEAN_RADIUS = 18;
const CLEAN_DURATION_SEC = 4.0;

/**
 * Exact line-segment-to-circle distance so fast mobile swipes never skip smudges.
 */
function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 0.0001) {
    return Math.hypot(px - ax, py - ay);
  }
  const u = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + u * abx;
  const cy = ay + u * aby;
  return Math.hypot(px - cx, py - cy);
}

/**
 * CleanMinigame (Service & Recreation):
 * - 5 dirt_smudge.png sprites on a 4.0s countdown timer
 * - Uses InputManager's setPointerCapture stream + line-segment-to-circle distance (radius 18px)
 * - Clear all 5 -> SPARKLING CLEAN! 1.5x + 1 CRYSTAL!
 */
export class CleanMinigame implements ActiveMinigame {
  public readonly id = "clean" as const;
  public readonly floorIndex: number;
  public readonly tier: 1 | 2 | 3;

  private readonly assets: AssetLoader;
  private readonly input: InputManager;
  private readonly init: MinigameInit;

  private readonly field = { x: 28, y: 108, w: 160, h: 176 };
  private readonly smudges: Smudge[] = [];
  private readonly bubbles: BubbleParticle[] = [];
  private lastSwipePt: LogicalPoint | null = null;
  private timeRemainingSec = CLEAN_DURATION_SEC;
  private result: MinigameResult | null = null;
  private resultTimerSec = 0;

  constructor(assets: AssetLoader, input: InputManager, init: MinigameInit) {
    this.assets = assets;
    this.input = input;
    this.init = init;
    this.floorIndex = init.floorIndex;
    this.tier = init.tier;

    this.spawnSmudges();

    this.input.setPointerInterceptor(
      {
        onDown: (pt) => {
          if (this.result) return true;
          this.lastSwipePt = pt;
          this.scrubSegment(pt, pt);
          return true;
        },
        onMove: (pt) => {
          if (this.result) return;
          const prev = this.lastSwipePt ?? pt;
          this.scrubSegment(prev, pt);
          this.lastSwipePt = pt;
        },
        onUp: (pt) => {
          if (!this.result && this.lastSwipePt) {
            this.scrubSegment(this.lastSwipePt, pt);
          }
          this.lastSwipePt = null;
        },
      },
      "minigame",
    );
  }

  private spawnSmudges(): void {
    const pad = 20;
    const minDist = 38;
    const placed: Smudge[] = [];

    for (let i = 0; i < 5; i++) {
      let chosen: Smudge | null = null;
      for (let attempt = 0; attempt < 40; attempt++) {
        const cx = Math.round(this.field.x + pad + Math.random() * (this.field.w - pad * 2));
        const cy = Math.round(this.field.y + pad + Math.random() * (this.field.h - pad * 2));
        if (placed.every((s) => Math.hypot(s.cx - cx, s.cy - cy) >= minDist)) {
          chosen = { id: i, cx, cy, cleared: false };
          break;
        }
      }
      if (!chosen) {
        const fallbacks: ReadonlyArray<readonly [number, number]> = [
          [56, 138],
          [156, 138],
          [108, 194],
          [58, 250],
          [158, 250],
        ];
        const [cx, cy] = fallbacks[i];
        chosen = { id: i, cx, cy, cleared: false };
      }
      placed.push(chosen);
    }

    this.smudges.push(...placed);
  }

  private scrubSegment(a: LogicalPoint, b: LogicalPoint): void {
    if (!this.init.reducedMotion) {
      this.bubbles.push({
        x: b.x + (Math.random() - 0.5) * 6,
        y: b.y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 18,
        vy: -14 - Math.random() * 14,
        life: 0.35,
        size: 3,
        color: "#b8ecff",
      });
    }

    let clearedNow = 0;
    for (const s of this.smudges) {
      if (s.cleared) continue;
      const d = pointToSegmentDist(s.cx, s.cy, a.x, a.y, b.x, b.y);
      if (d <= SMUDGE_CLEAN_RADIUS) {
        s.cleared = true;
        clearedNow += 1;
        this.spawnSparkleBurst(s.cx, s.cy);
      }
    }

    if (clearedNow > 0) {
      AudioManager.getInstance().playTap();
      AudioManager.getInstance().haptic(10);
      if (this.smudges.every((s) => s.cleared)) {
        AudioManager.getInstance().playPerfect();
        AudioManager.getInstance().haptic([18, 20, 25]);
        this.result = {
          floorIndex: this.floorIndex,
          floorName: this.init.floorName,
          tier: this.tier,
          tierName: this.init.tierName,
          qualityMultiplier: 1.5,
          bonusCrystals: 1,
          bannerText: t("mg.clean_perfect"),
          accentColor: PALETTE.cyanBevel,
          perfect: true,
        };
        this.resultTimerSec = RESULT_BANNER_DURATION_SEC;
      }
    }
  }

  private spawnSparkleBurst(cx: number, cy: number): void {
    if (this.init.reducedMotion) return;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      const spd = 22 + Math.random() * 24;
      this.bubbles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45,
        size: i % 2 === 0 ? 3 : 2,
        color: i % 2 === 0 ? "#fff6e5" : "#9ed4ff",
      });
    }
  }

  public update(dtSec: number): void {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.x += b.vx * dtSec;
      b.y += b.vy * dtSec;
      b.life -= dtSec;
      if (b.life <= 0) this.bubbles.splice(i, 1);
    }

    if (this.result) {
      this.resultTimerSec -= dtSec;
      if (this.resultTimerSec <= 0) {
        const done = this.result;
        this.result = null;
        this.init.onFinish(done);
      }
      return;
    }

    this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dtSec);
    if (this.timeRemainingSec <= 0) {
      AudioManager.getInstance().playError();
      AudioManager.getInstance().haptic([20, 20]);
      this.result = {
        floorIndex: this.floorIndex,
        floorName: this.init.floorName,
        tier: this.tier,
        tierName: this.init.tierName,
        qualityMultiplier: 1.0,
        bonusCrystals: 0,
        bannerText: t("mg.time_up"),
        accentColor: PALETTE.crimsonAlert,
        perfect: false,
      };
      this.resultTimerSec = RESULT_BANNER_DURATION_SEC;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const c = MINIGAME_CARD;
    ctx.fillStyle = "rgba(20, 27, 45, 0.84)";
    ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);

    this.assets.drawNineSlice(ctx, "panel_purple_modal", c.x, c.y, c.w, c.h, 6);

    this.assets.drawPixelText(ctx, t("mg.clean_title"), VIEWPORT_W / 2, c.y + 18, PALETTE.goldHighlight, {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });

    // 4.0s countdown timer bar
    const barX = this.field.x;
    const barY = c.y + 32;
    const barW = this.field.w;
    const barH = 12;
    const pct = Math.max(0, Math.min(1, this.timeRemainingSec / CLEAN_DURATION_SEC));
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = "#2b2438";
    ctx.fillRect(barX + 1, barY + 1, barW - 2, barH - 2);
    ctx.fillStyle = pct > 0.5 ? PALETTE.emeraldButton : pct > 0.25 ? PALETTE.goldHighlight : PALETTE.crimsonAlert;
    ctx.fillRect(barX + 1, barY + 1, Math.round((barW - 2) * pct), barH - 2);
    this.assets.drawPixelText(
      ctx,
      `${this.timeRemainingSec.toFixed(1)}s`,
      barX + barW / 2,
      barY + barH / 2,
      "#fff6e5",
      {
        align: "center",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
      },
    );

    // Tiled warm ceramic countertop surface
    const f = this.field;
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(f.x - 1, f.y - 1, f.w + 2, f.h + 2);
    const tile = 20;
    for (let ty = 0; ty < f.h; ty += tile) {
      for (let tx = 0; tx < f.w; tx += tile) {
        const even = ((tx / tile + ty / tile) & 1) === 0;
        ctx.fillStyle = even ? "#dce8ef" : "#c7dbe7";
        ctx.fillRect(f.x + tx, f.y + ty, Math.min(tile, f.w - tx), Math.min(tile, f.h - ty));
      }
    }

    // Remaining smudges
    for (const s of this.smudges) {
      if (s.cleared) continue;
      this.assets.drawSprite(ctx, "dirt_smudge", s.cx - 12, s.cy - 12, 24, 24);
    }

    // Bubbles & clear sparkles
    for (const b of this.bubbles) {
      ctx.fillStyle = b.color;
      ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
    }

    const clearedCount = this.smudges.filter((s) => s.cleared).length;
    this.assets.drawPixelText(
      ctx,
      `${clearedCount}/5 - ${t("mg.clean_hint")}`,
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

    if (this.result) {
      const bx = 22;
      const by = 164;
      const bw = VIEWPORT_W - 44;
      const bh = 46;
      this.assets.drawNineSlice(ctx, "panel_hud_bar", bx, by, bw, bh, 4);
      ctx.strokeStyle = this.result.accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
      this.assets.drawPixelText(
        ctx,
        this.result.bannerText,
        VIEWPORT_W / 2,
        by + bh / 2,
        this.result.accentColor,
        {
          align: "center",
          baseline: "middle",
          shadowColor: PALETTE.inkOutline,
          maxWidth: bw - 14,
        },
      );
    }
  }

  public getDebugState(): Record<string, unknown> {
    return {
      id: this.id,
      floorIndex: this.floorIndex,
      tier: this.tier,
      timeRemainingSec: Math.round(this.timeRemainingSec * 100) / 100,
      smudges: this.smudges.map((s) => ({ ...s })),
      result: this.result,
    };
  }

  public destroy(): void {
    this.input.setPointerInterceptor(null, "minigame");
  }
}
