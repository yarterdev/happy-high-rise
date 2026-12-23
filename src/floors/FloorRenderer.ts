import {
  FLOOR_HEADER_COLORS,
  FLOOR_HEIGHT,
  FLOOR_WIDTH,
  HEADER_HEIGHT,
  PALETTE,
  ROOM_HEIGHT,
  SHAFT_WIDTH,
  SLAB_HEIGHT,
  VIEWPORT_H,
} from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { FloorData, FloorType } from "../models/GameTypes";
import { t } from "../systems/I18n";

const SPECIAL_HEADER_COLORS: Partial<Record<FloorType, string>> = {
  lobby: "#6a7491",
  cargo_bay: "#5c4a3e",
};

export function getFloorHeaderColor(type: FloorType): string {
  if (type in FLOOR_HEADER_COLORS) {
    return FLOOR_HEADER_COLORS[type as keyof typeof FLOOR_HEADER_COLORS];
  }
  return SPECIAL_HEADER_COLORS[type] ?? "#5a6782";
}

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
 * Renders the 36px tileable elevator shaft column and zero-gap 180x68px tower floors
 * with strict viewport culling (`[-68, 384 + 68]`).
 */
export class FloorRenderer {
  private readonly assets: AssetLoader;

  constructor(assets: AssetLoader) {
    this.assets = assets;
  }

  public isVisible(screenY: number): boolean {
    return screenY >= -FLOOR_HEIGHT && screenY <= VIEWPORT_H + FLOOR_HEIGHT;
  }

  public renderShaftSegment(
    ctx: CanvasRenderingContext2D,
    floorIndex: number,
    screenY: number,
    showFloorBadge: boolean,
  ): void {
    const sy = Math.round(screenY);
    if (!this.isVisible(sy)) return;

    // Tileable 36x68px left elevator shaft at exact x = 0
    this.assets.drawSprite(ctx, "shaft_segment", 0, sy, SHAFT_WIDTH, FLOOR_HEIGHT);

    if (showFloorBadge && floorIndex >= 0) {
      const label = floorIndex === 0 ? "L" : String(floorIndex);
      const badgeW = label.length >= 2 ? 16 : 12;
      const badgeH = 10;
      const bx = Math.round((SHAFT_WIDTH - badgeW) / 2);
      // Align with the 12px floor header band so the parked cab dome never covers the floor number
      const by = Math.round(sy + 2);
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(bx, by, badgeW, badgeH);
      ctx.fillStyle = "#2b3248";
      ctx.fillRect(bx + 1, by + 1, badgeW - 2, badgeH - 2);
      this.assets.drawPixelText(ctx, label, bx + badgeW / 2, by + badgeH / 2, "#fff6e5", {
        align: "center",
        baseline: "middle",
      });
    }
  }

  public renderFloor(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    screenY: number,
    isSelectedFlash = false,
  ): void {
    const sy = Math.round(screenY);
    if (!this.isVisible(sy)) return;

    const fx = SHAFT_WIDTH; // exact x = 36 (zero gap next to 36px shaft)
    const headerColor = getFloorHeaderColor(floor.type);

    // 1. Room Interior (54px height at sy + 12)
    const roomY = sy + HEADER_HEIGHT;

    if (floor.type === "residential") {
      // Soft daylight sky backdrop visible behind transparent apartment window cutouts
      ctx.fillStyle = "#8dc8f7";
      ctx.fillRect(fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);
      ctx.fillStyle = "#bce2ff";
      ctx.fillRect(fx, roomY + 18, FLOOR_WIDTH, 16);
      ctx.fillStyle = "#e6f5ff";
      ctx.fillRect(fx, roomY + 26, FLOOR_WIDTH, 12);
    } else {
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);
    }

    this.assets.drawSprite(ctx, floor.spriteKey, fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);

    // Construction scaffolding overlay if under construction
    if (floor.constructionRemainingSec > 0) {
      this.assets.drawSprite(ctx, "floor_scaffolding", fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);
      const timerTxt = formatTimer(floor.constructionRemainingSec);
      const pillW = Math.max(40, this.assets.measurePixelText(timerTxt) + 12);
      const pillH = 14;
      const px = Math.round(fx + (FLOOR_WIDTH - pillW) / 2);
      const py = Math.round(roomY + (ROOM_HEIGHT - pillH) / 2);
      this.assets.drawNineSlice(ctx, "panel_hud_bar", px, py, pillW, pillH, 4);
      this.assets.drawPixelText(ctx, timerTxt, px + pillW / 2, py + pillH / 2 + 1, PALETTE.goldHighlight, {
        align: "center",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
      });
    }

    // Subtle tap highlight flash
    if (isSelectedFlash) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = PALETTE.goldHighlight;
      ctx.fillRect(fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // 2. Floor Header Bar (12px height at sy)
    ctx.fillStyle = headerColor;
    ctx.fillRect(fx, sy, FLOOR_WIDTH, HEADER_HEIGHT);
    ctx.fillStyle = "rgba(255,255,255,0.26)";
    ctx.fillRect(fx, sy, FLOOR_WIDTH, 1);
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(fx, sy + HEADER_HEIGHT - 1, FLOOR_WIDTH, 1);

    const displayName =
      floor.type === "lobby"
        ? t("hud.arrivals")
        : floor.type === "cargo_bay"
          ? t("hud.cargo_bay")
          : floor.name;

    if (floor.type === "residential") {
      // Occupied / empty Neighbor silhouette pips on left (matching 5889.png)
      for (let i = 0; i < 2; i++) {
        const occupied = i < floor.residentIds.length;
        this.assets.drawSprite(
          ctx,
          occupied ? "silhouette_filled" : "silhouette_empty",
          fx + 3 + i * 9,
          sy + 1,
          8,
          8,
        );
      }
      this.assets.drawPixelText(ctx, displayName, fx + 24 + (FLOOR_WIDTH - 28) / 2, sy + 6, "#fff6e5", {
        align: "center",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
        maxWidth: FLOOR_WIDTH - 28,
      });
    } else if (floor.type === "lobby" || floor.type === "cargo_bay") {
      this.assets.drawPixelText(ctx, displayName, fx + FLOOR_WIDTH / 2, sy + 6, "#fff6e5", {
        align: "center",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
        maxWidth: FLOOR_WIDTH - 8,
      });
    } else {
      // Commercial floor header: 3 stock pips on left, localized CLOSED/STOCK! on right
      const isConstructing = floor.constructionRemainingSec > 0;
      const hasAnyWorker = floor.workerIds.some((id) => id !== null);
      const hasAnyStock = floor.stockTiers.some((tier) => tier.currentQuantity > 0);
      for (let i = 0; i < 3; i++) {
        const tier = floor.stockTiers[i];
        const px = fx + 3 + i * 10;
        const py = sy + 1;
        if (tier && tier.currentQuantity > 0) {
          this.assets.drawSprite(ctx, "stock_pip_lit", px, py, 9, 9);
        } else if (floor.workerIds[i] !== null) {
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
        } else if (!hasAnyStock) {
          rightLabel = t("hud.stock");
          rightColor = PALETTE.goldHighlight;
        }
      }

      const rightW = rightLabel ? this.assets.measurePixelText(rightLabel) + 6 : 0;
      const titleAreaLeft = fx + 34;
      const titleAreaRight = fx + FLOOR_WIDTH - 4 - rightW;
      const titleCenterX = (titleAreaLeft + titleAreaRight) / 2;

      this.assets.drawPixelText(ctx, displayName, titleCenterX, sy + 6, "#fff6e5", {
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

    // 3. Floor Divider Slab (2px at sy + 66)
    const slabY = sy + HEADER_HEIGHT + ROOM_HEIGHT;
    ctx.fillStyle = "#3a4568";
    ctx.fillRect(fx, slabY, FLOOR_WIDTH, 1);
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(fx, slabY + 1, FLOOR_WIDTH, SLAB_HEIGHT - 1);
  }
}
