import {
  FLOOR_HEADER_COLORS,
  FLOOR_WIDTH,
  HEADER_HEIGHT,
  PALETTE,
  ROOM_HEIGHT,
  SHAFT_WIDTH,
} from "../config/ThemeConstants";
import { resolveFloorSpriteKey } from "../data/visualCatalog";
import type { AssetLoader } from "../engine/AssetLoader";
import type { FloorData } from "../models/GameTypes";
import { GameManager } from "../systems/GameManager";
import { t } from "../systems/I18n";

export interface FloorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type CommercialActionType = "alert" | "stock" | null;

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/**
 * Dedicated Commercial floor renderer matching reference 5888.png:
 * - Header bar with 3 stock pips on left, renameable title, and localized CLOSED / STOCK!
 * - Yellow right-side action button (`alert_excl.png` when CLOSED, `stock_box.png` when empty)
 * - Construction scaffolding overlay with countdown timer & scaling 1-5 Crystal HURRY button
 */
export class CommercialFloor {
  private readonly assets: AssetLoader;

  constructor(assets: AssetLoader) {
    this.assets = assets;
  }

  public static getActionType(floor: FloorData): CommercialActionType {
    if (floor.constructionRemainingSec > 0) return null;
    const hasAnyWorker = floor.workerIds.some((id) => id !== null);
    if (!hasAnyWorker && !floor.hasManager) {
      return "alert";
    }
    const needsStock = floor.stockTiers.some((tier, idx) => {
      const unlocked = floor.workerIds[idx] !== null || floor.hasManager;
      return unlocked && tier.currentQuantity <= 0 && !tier.restocking;
    });
    return needsStock ? "stock" : null;
  }

  public static getActionButtonRect(floorScreenY: number): FloorRect {
    return {
      x: SHAFT_WIDTH + FLOOR_WIDTH - 26,
      y: Math.round(floorScreenY + HEADER_HEIGHT + 4),
      w: 22,
      h: 22,
    };
  }

  public static getHurryButtonRect(floorScreenY: number): FloorRect {
    return {
      x: SHAFT_WIDTH + 84,
      y: Math.round(floorScreenY + HEADER_HEIGHT + 20),
      w: 76,
      h: 16,
    };
  }

  public renderInterior(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    screenY: number,
  ): void {
    const fx = SHAFT_WIDTH;
    const roomY = Math.round(screenY + HEADER_HEIGHT);

    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);
    this.assets.drawSprite(ctx, resolveFloorSpriteKey(floor), fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);

    // Subtle couple synergy badge in bottom-left when a Couple works together here
    if (floor.constructionRemainingSec <= 0 && floor.coupleBonusActive) {
      this.assets.drawSprite(ctx, "heart_pink", fx + 4, roomY + ROOM_HEIGHT - 12, 9, 9);
    }

    // Subtle restocking mini-bar inside room header seam if any tier is restocking
    if (floor.constructionRemainingSec <= 0) {
      const activeRestock = floor.stockTiers.find((st) => st.restocking);
      if (activeRestock && activeRestock.restockDurationSec > 0) {
        const pct = Math.max(
          0,
          Math.min(1, 1 - activeRestock.restockRemainingSec / activeRestock.restockDurationSec),
        );
        const bw = 34;
        const bh = 4;
        const bx = fx + 4;
        const by = roomY + 3;
        ctx.fillStyle = PALETTE.inkOutline;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = PALETTE.goldHighlight;
        ctx.fillRect(bx + 1, by + 1, Math.round((bw - 2) * pct), bh - 2);
      }
    }
  }

  /**
   * Renders the yellow right-side action button (matching 5888.png) strictly AFTER walking NPCs
   * so it stays clearly tappable above the room interior.
   */
  public renderActionButton(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    screenY: number,
  ): void {
    const actionType = CommercialFloor.getActionType(floor);
    if (!actionType) return;

    const r = CommercialFloor.getActionButtonRect(screenY);
    this.assets.drawNineSlice(ctx, "btn_yellow_action", r.x, r.y, r.w, r.h, 4);
    const iconKey = actionType === "alert" ? "alert_excl" : "stock_box";
    this.assets.drawSprite(ctx, iconKey, r.x + 5, r.y + 5, 12, 12);
  }

  public renderScaffolding(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    screenY: number,
  ): void {
    const fx = SHAFT_WIDTH;
    const roomY = Math.round(screenY + HEADER_HEIGHT);
    this.assets.drawSprite(ctx, "floor_scaffolding", fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);

    // Countdown timer pill on the left side of center
    const timerTxt = formatTimer(floor.constructionRemainingSec);
    const pillW = Math.max(44, this.assets.measurePixelText(timerTxt) + 12);
    const pillH = 16;
    const px = Math.round(fx + 20);
    const py = Math.round(roomY + 20);
    this.assets.drawNineSlice(ctx, "panel_hud_bar", px, py, pillW, pillH, 4);
    this.assets.drawPixelText(ctx, timerTxt, px + pillW / 2, py + pillH / 2, PALETTE.goldHighlight, {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });

    // HURRY button (1-5 Crystals scaling) right beside timer pill
    const cost = GameManager.getHurryCrystalCost(floor.constructionRemainingSec);
    const hr = CommercialFloor.getHurryButtonRect(screenY);
    this.assets.drawNineSlice(ctx, "btn_gold_frame", hr.x, hr.y, hr.w, hr.h, 4);
    this.assets.drawSprite(ctx, "crystal", hr.x + 4, hr.y + 2, 12, 12);
    this.assets.drawPixelText(ctx, t("com.hurry_cost", { cost }), hr.x + 17, hr.y + hr.h / 2, "#fff6e5", {
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
      maxWidth: hr.w - 20,
    });
  }

  public renderHeader(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    screenY: number,
  ): void {
    const fx = SHAFT_WIDTH;
    const sy = Math.round(screenY);
    const headerColor =
      floor.type in FLOOR_HEADER_COLORS
        ? FLOOR_HEADER_COLORS[floor.type as keyof typeof FLOOR_HEADER_COLORS]
        : "#5a6782";

    ctx.fillStyle = headerColor;
    ctx.fillRect(fx, sy, FLOOR_WIDTH, HEADER_HEIGHT);
    ctx.fillStyle = "rgba(255,255,255,0.26)";
    ctx.fillRect(fx, sy, FLOOR_WIDTH, 1);
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(fx, sy + HEADER_HEIGHT - 1, FLOOR_WIDTH, 1);

    const isConstructing = floor.constructionRemainingSec > 0;
    const hasAnyWorker = floor.workerIds.some((id) => id !== null) || floor.hasManager;
    const hasAnyStock = floor.stockTiers.some((tier) => tier.currentQuantity > 0);
    const needsStock = CommercialFloor.getActionType(floor) === "stock";

    // Exact 5888.png left 3 stock pips
    for (let i = 0; i < 3; i++) {
      const tier = floor.stockTiers[i];
      const px = fx + 3 + i * 10;
      const py = sy + 1;
      if (tier && tier.currentQuantity > 0) {
        this.assets.drawSprite(ctx, "stock_pip_lit", px, py, 9, 9);
      } else if (floor.workerIds[i] !== null || floor.hasManager) {
        this.assets.drawSprite(ctx, "red_x", px, py, 9, 9);
      } else {
        ctx.fillStyle = "rgba(26,22,36,0.45)";
        ctx.fillRect(px + 1, py + 1, 7, 7);
      }
    }

    let rightLabel = "";
    let rightColor = "#fff6e5";
    if (!isConstructing) {
      if (!hasAnyWorker) {
        rightLabel = t("hud.closed");
        rightColor = "#ffd1a8";
      } else if (!hasAnyStock || needsStock) {
        rightLabel = t("hud.stock");
        rightColor = PALETTE.goldHighlight;
      }
    }

    const rightW = rightLabel ? this.assets.measurePixelText(rightLabel) + 6 : 0;
    const titleAreaLeft = fx + 34;
    const titleAreaRight = fx + FLOOR_WIDTH - 4 - rightW;
    const titleCenterX = (titleAreaLeft + titleAreaRight) / 2;

    this.assets.drawPixelText(ctx, floor.name, titleCenterX, sy + 6, "#fff6e5", {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
      maxWidth: Math.max(40, titleAreaRight - titleAreaLeft),
    });

    if (rightLabel) {
      this.assets.drawPixelText(ctx, rightLabel, fx + FLOOR_WIDTH - 3, sy + 6, rightColor, {
        align: "right",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
      });
    }
  }
}
