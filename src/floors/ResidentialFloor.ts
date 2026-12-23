import { DECOR_ANCHORS, getDecorCatalogItem } from "../config/CosmeticCatalog";
import {
  FLOOR_HEADER_COLORS,
  FLOOR_WIDTH,
  HEADER_HEIGHT,
  PALETTE,
  ROOM_HEIGHT,
  SHAFT_WIDTH,
} from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { FloorData } from "../models/GameTypes";
import { GameManager } from "../systems/GameManager";

/**
 * Dedicated Residential floor renderer:
 * - Sage header bar with renameable name + 2 Neighbor silhouette icons
 *   (plus a tiny pink heart badge when residents are a Couple)
 * - Soft daylight sky behind transparent apartment window cutouts
 * - 3-slot decor anchor rendering drawn strictly behind walking Neighbors:
 *   wall (92,24), floor (128,52), accent (56,48)
 */
export class ResidentialFloor {
  private readonly assets: AssetLoader;

  constructor(assets: AssetLoader) {
    this.assets = assets;
  }

  public static isCoupleFloor(floor: FloorData): boolean {
    if (floor.type !== "residential" || floor.residentIds.length < 2) return false;
    const gm = GameManager.getInstance();
    const a = gm.getNeighbor(floor.residentIds[0]);
    const b = gm.getNeighbor(floor.residentIds[1]);
    return Boolean(
      a &&
        b &&
        a.relationshipStatus === "couple" &&
        b.relationshipStatus === "couple" &&
        a.partnerId === b.id &&
        b.partnerId === a.id,
    );
  }

  public renderInterior(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    screenY: number,
  ): void {
    const fx = SHAFT_WIDTH;
    const roomY = Math.round(screenY + HEADER_HEIGHT);

    // 1. Soft daylight sky backdrop visible behind transparent apartment window cutouts
    ctx.fillStyle = "#8dc8f7";
    ctx.fillRect(fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);
    ctx.fillStyle = "#bce2ff";
    ctx.fillRect(fx, roomY + 18, FLOOR_WIDTH, 16);
    ctx.fillStyle = "#e6f5ff";
    ctx.fillRect(fx, roomY + 26, FLOOR_WIDTH, 12);

    // 2. Flat orthographic apartment shell (walls, windows, wainscoting, floorboards)
    this.assets.drawSprite(ctx, floor.spriteKey, fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);

    // 3. 3-slot decor drawn behind walking Neighbors (wall -> floor -> accent)
    this.renderDecorSlots(ctx, floor, fx, roomY);
  }

  public renderDecorSlots(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    fx: number,
    roomY: number,
  ): void {
    // Wall slot: centered at (92, 24)
    if (floor.decor.wall) {
      const item = getDecorCatalogItem(floor.decor.wall);
      if (item) {
        const ax = DECOR_ANCHORS.wall.x;
        const ay = DECOR_ANCHORS.wall.y;
        this.assets.drawSprite(
          ctx,
          item.id,
          Math.round(fx + ax - item.width / 2),
          Math.round(roomY + ay - item.height / 2),
          item.width,
          item.height,
        );
      }
    }

    // Floor slot: bottom-center at (128, 52)
    if (floor.decor.floor) {
      const item = getDecorCatalogItem(floor.decor.floor);
      if (item) {
        const ax = DECOR_ANCHORS.floor.x;
        const ay = DECOR_ANCHORS.floor.y;
        this.assets.drawSprite(
          ctx,
          item.id,
          Math.round(fx + ax - item.width / 2),
          Math.round(roomY + ay - item.height),
          item.width,
          item.height,
        );
      }
    }

    // Accent slot: bottom-center at (56, 48)
    if (floor.decor.accent) {
      const item = getDecorCatalogItem(floor.decor.accent);
      if (item) {
        const ax = DECOR_ANCHORS.accent.x;
        const ay = DECOR_ANCHORS.accent.y;
        this.assets.drawSprite(
          ctx,
          item.id,
          Math.round(fx + ax - item.width / 2),
          Math.round(roomY + ay - item.height),
          item.width,
          item.height,
        );
      }
    }
  }

  public renderHeader(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    screenY: number,
  ): void {
    const fx = SHAFT_WIDTH;
    const sy = Math.round(screenY);

    ctx.fillStyle = FLOOR_HEADER_COLORS.residential;
    ctx.fillRect(fx, sy, FLOOR_WIDTH, HEADER_HEIGHT);
    ctx.fillStyle = "rgba(255,255,255,0.26)";
    ctx.fillRect(fx, sy, FLOOR_WIDTH, 1);
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(fx, sy + HEADER_HEIGHT - 1, FLOOR_WIDTH, 1);

    // 2 Neighbor occupancy silhouette icons on left (matching 5889.png)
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

    const isCouple = ResidentialFloor.isCoupleFloor(floor);
    if (isCouple) {
      this.assets.drawSprite(ctx, "heart_pink", fx + FLOOR_WIDTH - 12, sy + 1, 9, 9);
    }

    const leftPad = 24;
    const rightPad = isCouple ? 15 : 4;
    const titleWidth = FLOOR_WIDTH - leftPad - rightPad;
    const titleCenterX = fx + leftPad + titleWidth / 2;

    this.assets.drawPixelText(ctx, floor.name, titleCenterX, sy + 6, "#fff6e5", {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
      maxWidth: titleWidth,
    });
  }
}
