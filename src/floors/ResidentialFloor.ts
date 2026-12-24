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
import { GameManager, MAX_APARTMENT_RESIDENTS } from "../systems/GameManager";

/**
 * Dedicated Residential floor renderer:
 * - Sage header bar with renameable name + 4 Neighbor silhouette icons
 *   (plus tiny pink heart badges for up to 2 Couples living in the same apartment)
 * - Soft daylight sky behind transparent apartment window cutouts
 * - 3-slot decor anchor rendering drawn strictly behind walking Neighbors:
 *   wall (92,24), floor (128,52), accent (56,48)
 */
export class ResidentialFloor {
  private readonly assets: AssetLoader;

  constructor(assets: AssetLoader) {
    this.assets = assets;
  }

  /** Counts distinct mutual Couple pairs (0, 1, or 2) living in a 4-person apartment. */
  public static getCoupleCount(floor: FloorData): number {
    if (floor.type !== "residential" || floor.residentIds.length < 2) return 0;
    const gm = GameManager.getInstance();
    const seen = new Set<string>();
    let couples = 0;
    for (const id of floor.residentIds) {
      if (seen.has(id)) continue;
      const a = gm.getNeighbor(id);
      if (!a || a.relationshipStatus !== "couple" || !a.partnerId) continue;
      if (!floor.residentIds.includes(a.partnerId)) continue;
      const b = gm.getNeighbor(a.partnerId);
      if (b && b.relationshipStatus === "couple" && b.partnerId === a.id) {
        seen.add(a.id);
        seen.add(b.id);
        couples += 1;
      }
    }
    return Math.min(2, couples);
  }

  public static isCoupleFloor(floor: FloorData): boolean {
    return ResidentialFloor.getCoupleCount(floor) > 0;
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

    // 4 Neighbor occupancy silhouette icons on left (supports up to 4 roommates / 2 Couples)
    for (let i = 0; i < MAX_APARTMENT_RESIDENTS; i++) {
      const occupied = i < floor.residentIds.length;
      this.assets.drawSprite(
        ctx,
        occupied ? "silhouette_filled" : "silhouette_empty",
        fx + 3 + i * 8,
        sy + 2,
        7,
        7,
      );
    }

    const coupleCount = ResidentialFloor.getCoupleCount(floor);
    for (let h = 0; h < coupleCount; h++) {
      this.assets.drawSprite(ctx, "heart_pink", fx + FLOOR_WIDTH - 11 - h * 9, sy + 2, 8, 8);
    }

    const leftPad = 36;
    const rightPad = coupleCount > 0 ? 5 + coupleCount * 9 : 4;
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
