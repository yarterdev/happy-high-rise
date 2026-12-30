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
import { resolveFloorSpriteKey } from "../data/visualCatalog";
import type { AssetLoader } from "../engine/AssetLoader";
import type { FloorData, FloorType } from "../models/GameTypes";
import { t } from "../systems/I18n";
import { getSubLevelByFloorIndex } from "../systems/SubLevelSystem";
import { CommercialFloor } from "./CommercialFloor";
import { ResidentialFloor } from "./ResidentialFloor";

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

/**
 * Renders the 36px tileable elevator shaft column and zero-gap 180x68px tower floors
 * with strict viewport culling (`[-68, 384 + 68]`).
 */
export class FloorRenderer {
  private readonly assets: AssetLoader;
  private readonly residentialFloor: ResidentialFloor;
  private readonly commercialFloor: CommercialFloor;

  constructor(assets: AssetLoader) {
    this.assets = assets;
    this.residentialFloor = new ResidentialFloor(assets);
    this.commercialFloor = new CommercialFloor(assets);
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

    if (showFloorBadge) {
      const label = floorIndex === 0 ? "L" : String(floorIndex);
      const badgeW = label.length >= 2 ? 16 : 12;
      const badgeH = 10;
      const bx = Math.round((SHAFT_WIDTH - badgeW) / 2);
      // Align with the 12px floor header band so the parked cab dome never covers the floor number
      const by = Math.round(sy + 2);
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(bx, by, badgeW, badgeH);
      ctx.fillStyle = floorIndex < 0 ? "#3c2f26" : "#2b3248";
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
    synergyColor?: string,
  ): void {
    const sy = Math.round(screenY);
    if (!this.isVisible(sy)) return;

    const fx = SHAFT_WIDTH; // exact x = 36 (zero gap next to 36px shaft)
    const subSpec = floor.floorIndex < -1 ? getSubLevelByFloorIndex(floor.floorIndex) : undefined;
    const headerColor = subSpec ? subSpec.headerColor : getFloorHeaderColor(floor.type);
    const roomY = sy + HEADER_HEIGHT;

    const isCommercial =
      floor.type !== "cargo_bay" && floor.type !== "lobby" && floor.type !== "residential";

    // 1. Room Interior (54px height at sy + 12)
    if (floor.type === "residential") {
      this.residentialFloor.renderInterior(ctx, floor, sy);
    } else if (isCommercial) {
      this.commercialFloor.renderInterior(ctx, floor, sy);
    } else {
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);
      this.assets.drawSprite(ctx, resolveFloorSpriteKey(floor), fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);
    }

    // Construction scaffolding overlay + scaling 1-5 Crystal HURRY button
    if (floor.constructionRemainingSec > 0) {
      this.commercialFloor.renderScaffolding(ctx, floor, sy);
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
    if (floor.type === "residential") {
      this.residentialFloor.renderHeader(ctx, floor, sy);
    } else if (isCommercial) {
      this.commercialFloor.renderHeader(ctx, floor, sy);
    } else {
      ctx.fillStyle = headerColor;
      ctx.fillRect(fx, sy, FLOOR_WIDTH, HEADER_HEIGHT);
      ctx.fillStyle = "rgba(255,255,255,0.26)";
      ctx.fillRect(fx, sy, FLOOR_WIDTH, 1);
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(fx, sy + HEADER_HEIGHT - 1, FLOOR_WIDTH, 1);

      const displayName = subSpec
        ? t(subSpec.nameKey as Parameters<typeof t>[0])
        : floor.type === "lobby"
          ? t("hud.arrivals")
          : t("hud.cargo_bay");
      this.assets.drawPixelText(ctx, displayName, fx + FLOOR_WIDTH / 2, sy + 6, "#fff6e5", {
        align: "center",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
        maxWidth: FLOOR_WIDTH - 8,
      });
    }

    // 3. Floor Divider Slab (2px at sy + 66) with glowing synergy link pips when active
    const slabY = sy + HEADER_HEIGHT + ROOM_HEIGHT;
    ctx.fillStyle = "#3a4568";
    ctx.fillRect(fx, slabY, FLOOR_WIDTH, 1);
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(fx, slabY + 1, FLOOR_WIDTH, SLAB_HEIGHT - 1);
    if (synergyColor) {
      ctx.fillStyle = synergyColor;
      for (let px = fx + 12; px < fx + FLOOR_WIDTH - 8; px += 22) {
        ctx.fillRect(px, slabY, 6, 1);
        ctx.fillRect(px + 2, slabY - 1, 2, 1);
        ctx.fillRect(px + 2, slabY + 1, 2, 1);
      }
    }
  }

  public renderCommercialActionButton(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    screenY: number,
  ): void {
    const sy = Math.round(screenY);
    if (!this.isVisible(sy)) return;
    if (floor.type === "cargo_bay" || floor.type === "lobby" || floor.type === "residential") return;
    this.commercialFloor.renderActionButton(ctx, floor, sy);
  }
}
