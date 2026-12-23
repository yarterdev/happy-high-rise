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

type CrateColor = "red" | "blue" | "gold";

interface ShelfSlot {
  color: CrateColor;
  x: number;
  y: number;
  w: number;
  h: number;
  flashErrorSec: number;
}

interface DraggableCrate {
  color: CrateColor;
  spriteKey: "crate_red" | "crate_blue" | "crate_gold";
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  sorted: boolean;
  returning: boolean;
}

const SORT_DURATION_SEC = 4.0;
const CRATE_SIZE = 24;
const CRATE_HIT_RADIUS = 20;

const COLOR_HEX: Record<CrateColor, { fill: string; trim: string }> = {
  red: { fill: "#a82a38", trim: "#ff6b78" },
  blue: { fill: "#2c6cb0", trim: "#73c2ff" },
  gold: { fill: "#b8871c", trim: "#ffe27a" },
};

/**
 * SortMinigame (Retail):
 * - 3 colored crates (red, blue, gold) dragged to matching shelves on a 4.0s timer
 * - Uses InputManager's setPointerCapture stream
 * - Wrong-shelf drop snaps back with playError()
 * - All 3 sorted -> SUPER STOCK! 2.0x VALUE!
 */
export class SortMinigame implements ActiveMinigame {
  public readonly id = "sort" as const;
  public readonly floorIndex: number;
  public readonly tier: 1 | 2 | 3;

  private readonly assets: AssetLoader;
  private readonly input: InputManager;
  private readonly init: MinigameInit;

  private readonly shelves: ShelfSlot[] = [
    { color: "red", x: 28, y: 118, w: 48, h: 48, flashErrorSec: 0 },
    { color: "blue", x: 84, y: 118, w: 48, h: 48, flashErrorSec: 0 },
    { color: "gold", x: 140, y: 118, w: 48, h: 48, flashErrorSec: 0 },
  ];
  private readonly crates: DraggableCrate[] = [];
  private draggingCrate: DraggableCrate | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private timeRemainingSec = SORT_DURATION_SEC;
  private result: MinigameResult | null = null;
  private resultTimerSec = 0;

  constructor(assets: AssetLoader, input: InputManager, init: MinigameInit) {
    this.assets = assets;
    this.input = input;
    this.init = init;
    this.floorIndex = init.floorIndex;
    this.tier = init.tier;

    this.initCrates();

    this.input.setPointerInterceptor(
      {
        onDown: (pt) => this.handleDown(pt),
        onMove: (pt) => this.handleMove(pt),
        onUp: (pt) => this.handleUp(pt),
      },
      "minigame",
    );
  }

  private initCrates(): void {
    // Shuffle bottom tray so crates never start aligned under their matching shelf
    const orderings: ReadonlyArray<readonly [CrateColor, CrateColor, CrateColor]> = [
      ["blue", "gold", "red"],
      ["gold", "red", "blue"],
      ["gold", "blue", "red"],
      ["red", "gold", "blue"],
    ];
    const order = orderings[Math.floor(Math.random() * orderings.length)];
    const xs = [52, 108, 164];
    const homeY = 248;

    for (let i = 0; i < 3; i++) {
      const color = order[i];
      this.crates.push({
        color,
        spriteKey: `crate_${color}` as DraggableCrate["spriteKey"],
        homeX: xs[i],
        homeY,
        x: xs[i],
        y: homeY,
        sorted: false,
        returning: false,
      });
    }
  }

  private handleDown(pt: LogicalPoint): boolean {
    if (this.result) return true;
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const crate = this.crates[i];
      if (crate.sorted) continue;
      if (Math.abs(pt.x - crate.x) <= CRATE_HIT_RADIUS && Math.abs(pt.y - crate.y) <= CRATE_HIT_RADIUS) {
        this.draggingCrate = crate;
        crate.returning = false;
        this.dragOffsetX = crate.x - pt.x;
        this.dragOffsetY = crate.y - pt.y;
        AudioManager.getInstance().playTap();
        return true;
      }
    }
    return true;
  }

  private handleMove(pt: LogicalPoint): void {
    if (!this.draggingCrate || this.result) return;
    this.draggingCrate.x = Math.max(28, Math.min(VIEWPORT_W - 28, pt.x + this.dragOffsetX));
    this.draggingCrate.y = Math.max(112, Math.min(282, pt.y + this.dragOffsetY));
  }

  private handleUp(pt: LogicalPoint): void {
    const crate = this.draggingCrate;
    this.draggingCrate = null;
    if (!crate || this.result) return;

    const dropX = Math.max(28, Math.min(VIEWPORT_W - 28, pt.x + this.dragOffsetX));
    const dropY = Math.max(112, Math.min(282, pt.y + this.dragOffsetY));
    crate.x = dropX;
    crate.y = dropY;

    const targetShelf = this.shelves.find(
      (s) =>
        dropX >= s.x - 4 &&
        dropX <= s.x + s.w + 4 &&
        dropY >= s.y - 4 &&
        dropY <= s.y + s.h + 8,
    );

    if (!targetShelf) {
      crate.returning = true;
      return;
    }

    if (targetShelf.color === crate.color) {
      crate.sorted = true;
      crate.returning = false;
      crate.x = Math.round(targetShelf.x + targetShelf.w / 2);
      crate.y = Math.round(targetShelf.y + targetShelf.h / 2 + 2);
      AudioManager.getInstance().playCoin();
      AudioManager.getInstance().haptic(10);

      if (this.crates.every((cr) => cr.sorted)) {
        AudioManager.getInstance().playPerfect();
        AudioManager.getInstance().haptic([18, 22]);
        this.result = {
          floorIndex: this.floorIndex,
          floorName: this.init.floorName,
          tier: this.tier,
          tierName: this.init.tierName,
          qualityMultiplier: 2.0,
          bonusCrystals: 0,
          bannerText: t("mg.sort_perfect"),
          accentColor: PALETTE.goldHighlight,
          perfect: true,
        };
        this.resultTimerSec = RESULT_BANNER_DURATION_SEC;
      }
    } else {
      targetShelf.flashErrorSec = 0.28;
      crate.returning = true;
      AudioManager.getInstance().playError();
      AudioManager.getInstance().haptic([16, 16]);
    }
  }

  public update(dtSec: number): void {
    for (const s of this.shelves) {
      if (s.flashErrorSec > 0) {
        s.flashErrorSec = Math.max(0, s.flashErrorSec - dtSec);
      }
    }

    for (const cr of this.crates) {
      if (!cr.returning || cr.sorted) continue;
      const dx = cr.homeX - cr.x;
      const dy = cr.homeY - cr.y;
      if (Math.hypot(dx, dy) < 1.5 || this.init.reducedMotion) {
        cr.x = cr.homeX;
        cr.y = cr.homeY;
        cr.returning = false;
      } else {
        const k = Math.min(1, dtSec * 16);
        cr.x += dx * k;
        cr.y += dy * k;
      }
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
      this.draggingCrate = null;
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

    this.assets.drawPixelText(ctx, t("mg.sort_title"), VIEWPORT_W / 2, c.y + 18, PALETTE.goldHighlight, {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });

    // 4.0s countdown bar
    const barX = 28;
    const barY = c.y + 32;
    const barW = 160;
    const barH = 12;
    const pct = Math.max(0, Math.min(1, this.timeRemainingSec / SORT_DURATION_SEC));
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

    // Warm stockroom background well
    ctx.fillStyle = "#241d31";
    ctx.fillRect(24, 106, 168, 184);

    // 3 matching shelves
    for (const s of this.shelves) {
      const palette = COLOR_HEX[s.color];
      ctx.fillStyle = s.flashErrorSec > 0 ? PALETTE.crimsonAlert : palette.trim;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = "#1d1729";
      ctx.fillRect(s.x + 2, s.y + 10, s.w - 4, s.h - 14);
      ctx.fillStyle = palette.fill;
      ctx.fillRect(s.x + 2, s.y + 2, s.w - 4, 7);
      // Wooden shelf lip at bottom
      ctx.fillStyle = "#8a5c38";
      ctx.fillRect(s.x - 1, s.y + s.h - 4, s.w + 2, 4);
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(s.x - 1, s.y + s.h, s.w + 2, 1);

      // Subtle dashed center pocket marker
      ctx.fillStyle = palette.trim;
      ctx.fillRect(s.x + 21, s.y + 25, 6, 2);
      ctx.fillRect(s.x + 23, s.y + 23, 2, 6);
    }

    // Bottom staging tray
    ctx.fillStyle = "#3f3047";
    ctx.fillRect(28, 224, 160, 48);
    ctx.fillStyle = "#5c4866";
    ctx.fillRect(28, 224, 160, 2);
    for (const cr of this.crates) {
      ctx.fillStyle = "rgba(20, 27, 45, 0.55)";
      ctx.fillRect(cr.homeX - 13, cr.homeY - 13, 26, 26);
    }

    // Render non-dragged crates first, dragged crate on top
    for (const cr of this.crates) {
      if (cr === this.draggingCrate) continue;
      this.assets.drawSprite(ctx, cr.spriteKey, Math.round(cr.x - CRATE_SIZE / 2), Math.round(cr.y - CRATE_SIZE / 2), CRATE_SIZE, CRATE_SIZE);
    }
    if (this.draggingCrate) {
      const cr = this.draggingCrate;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(Math.round(cr.x - 12), Math.round(cr.y - 8), 24, 24);
      this.assets.drawSprite(ctx, cr.spriteKey, Math.round(cr.x - 14), Math.round(cr.y - 14), 28, 28);
    }

    this.assets.drawPixelText(
      ctx,
      t("mg.sort_hint"),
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
      shelves: this.shelves.map((s) => ({ color: s.color, cx: s.x + s.w / 2, cy: s.y + s.h / 2 })),
      crates: this.crates.map((cr) => ({
        color: cr.color,
        x: Math.round(cr.x),
        y: Math.round(cr.y),
        homeX: cr.homeX,
        homeY: cr.homeY,
        sorted: cr.sorted,
      })),
      result: this.result,
    };
  }

  public destroy(): void {
    this.input.setPointerInterceptor(null, "minigame");
  }
}
