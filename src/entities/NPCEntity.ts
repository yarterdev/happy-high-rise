import { NPC_FOOT_Y, PALETTE, SHAFT_WIDTH } from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { HatId, SpeciesId, VipType } from "../models/GameTypes";
import { ProceduralBounce } from "./ProceduralBounce";

export type SpriteCharacterKey =
  | SpeciesId
  | `vip_${VipType}`;

export type FloatingPopupKind = "heart" | "text";

export interface FloatingPopup {
  kind: FloatingPopupKind;
  x: number; // logical screen X or world X depending on owner
  y: number;
  text?: string;
  color?: string;
  ageSec: number;
  durationSec: number;
  worldSpace: boolean;
}

/** Walking corridor bounds inside each 180px floor interior (floor-local X). */
export const FLOOR_WALK_MIN_X = 24;
export const FLOOR_WALK_MAX_X = 156;

const SPRITE_W = 16;
const SPRITE_H = 22;
const HAT_W = 14;
const HAT_H = 10;

/** Alpha-bbox top padding (in sprite px) per character so hats sit snugly on every head. */
const HEAD_TOP_OFFSET: Partial<Record<SpriteCharacterKey, number>> = {
  axolotl_pink: 6,
  fox_red: 3,
  red_panda: 3,
  cat_orange: 2,
  otter: 2,
  bear_brown: 1,
  vip_celebrity: 1,
};

export function getHeadTopOffset(speciesKey: SpriteCharacterKey): number {
  return HEAD_TOP_OFFSET[speciesKey] ?? 0;
}

/**
 * Renders a chibi animal Neighbor (or VIP) with squash-and-stretch walk hops,
 * idle breathing, equipped cosmetic hat, autonomous floor pacing (x = 24..156),
 * and floating feedback popups (`heart_pink`, `+Coins`, `-1 MIN!`).
 */
export class NPCEntity {
  public readonly id: string;
  public speciesKey: SpriteCharacterKey;
  public hatId: HatId;
  public floorIndex: number;
  /** Floor-local X coordinate (24..156 inside the 180px floor). */
  public localX: number;
  public facingLeft = false;
  public walking = false;

  private readonly bounce: ProceduralBounce;
  private readonly walkSpeedPxPerSec: number;
  private targetX: number;
  private pauseRemainingSec = 0;
  private enteringRoom = false;

  constructor(options: {
    id: string;
    speciesKey: SpriteCharacterKey;
    hatId?: HatId;
    floorIndex: number;
    localX?: number;
    walkSpeedPxPerSec?: number;
  }) {
    this.id = options.id;
    this.speciesKey = options.speciesKey;
    this.hatId = options.hatId ?? "none";
    this.floorIndex = options.floorIndex;
    this.localX =
      options.localX ??
      FLOOR_WALK_MIN_X + Math.random() * (FLOOR_WALK_MAX_X - FLOOR_WALK_MIN_X);
    this.targetX = this.localX;
    this.walkSpeedPxPerSec = options.walkSpeedPxPerSec ?? 14 + Math.random() * 6;
    this.bounce = new ProceduralBounce(Math.random() * Math.PI * 2);
    this.pauseRemainingSec = 0.8 + Math.random() * 2.0;
  }

  public syncAppearance(speciesKey: SpriteCharacterKey, hatId: HatId, floorIndex: number): void {
    this.speciesKey = speciesKey;
    this.hatId = hatId;
    this.floorIndex = floorIndex;
  }

  /**
   * Starts walking smoothly from the left elevator doorway (localX < 24 allowed until entered)
   * into the destination room interior.
   */
  public startWalkingFromDoorway(startLocalX: number, targetLocalX: number): void {
    this.localX = startLocalX;
    this.targetX = Math.max(FLOOR_WALK_MIN_X, Math.min(FLOOR_WALK_MAX_X, targetLocalX));
    this.facingLeft = this.targetX < this.localX;
    this.walking = true;
    this.enteringRoom = true;
  }

  public setWalkTarget(targetLocalX: number): void {
    this.targetX = targetLocalX;
    this.facingLeft = targetLocalX < this.localX;
    this.walking = true;
  }

  public advanceBounce(dtSec: number, walking: boolean, speedPxPerSec = this.walkSpeedPxPerSec): void {
    this.walking = walking;
    this.bounce.advance(dtSec, walking, speedPxPerSec);
  }

  public updatePacing(dtSec: number): void {
    if (this.walking) {
      const dx = this.targetX - this.localX;
      const step = this.walkSpeedPxPerSec * dtSec;
      if (Math.abs(dx) <= step) {
        this.localX = this.targetX;
        this.walking = false;
        this.enteringRoom = false;
        this.pauseRemainingSec = 1.1 + Math.random() * 2.4;
      } else {
        this.localX += Math.sign(dx) * step;
        this.facingLeft = dx < 0;
      }
    } else {
      this.pauseRemainingSec -= dtSec;
      if (this.pauseRemainingSec <= 0) {
        // Pick a fresh destination inside x = 24..156
        let nextX = FLOOR_WALK_MIN_X + Math.random() * (FLOOR_WALK_MAX_X - FLOOR_WALK_MIN_X);
        if (Math.abs(nextX - this.localX) < 16) {
          nextX = this.localX < (FLOOR_WALK_MIN_X + FLOOR_WALK_MAX_X) / 2
            ? FLOOR_WALK_MAX_X - Math.random() * 24
            : FLOOR_WALK_MIN_X + Math.random() * 24;
        }
        this.targetX = nextX;
        this.facingLeft = nextX < this.localX;
        this.walking = true;
      }
    }

    if (!this.enteringRoom) {
      this.localX = Math.max(FLOOR_WALK_MIN_X, Math.min(FLOOR_WALK_MAX_X, this.localX));
    }
    this.bounce.advance(dtSec, this.walking, this.walkSpeedPxPerSec);
  }

  public updateIdleOnly(dtSec: number): void {
    this.walking = false;
    this.bounce.advance(dtSec, false, this.walkSpeedPxPerSec);
  }

  public renderOnFloor(
    ctx: CanvasRenderingContext2D,
    assets: AssetLoader,
    floorScreenY: number,
    reducedMotion: boolean,
  ): void {
    const footScreenX = Math.round(SHAFT_WIDTH + this.localX);
    const footScreenY = Math.round(floorScreenY + NPC_FOOT_Y);
    this.renderAtFoot(ctx, assets, footScreenX, footScreenY, reducedMotion);
  }

  /**
   * Renders the sprite with its bottom center planted cleanly at `(footX, footY)`,
   * applying ProceduralBounce squash-and-stretch + hop and drawing the equipped hat on top.
   */
  public renderAtFoot(
    ctx: CanvasRenderingContext2D,
    assets: AssetLoader,
    footX: number,
    footY: number,
    reducedMotion: boolean,
  ): void {
    const transform = this.bounce.sample(this.walking, reducedMotion);
    const drawW = Math.max(1, Math.round(SPRITE_W * transform.scaleX));
    const drawH = Math.max(1, Math.round(SPRITE_H * transform.scaleY));
    const hopY = Math.round(transform.hopOffsetY);

    const drawX = Math.round(footX - drawW / 2);
    const drawY = Math.round(footY - drawH + hopY);

    // Subtle soft ground shadow directly on floorboard (never floats with hop!)
    ctx.fillStyle = "rgba(26,22,36,0.28)";
    ctx.fillRect(Math.round(footX - 5), Math.round(footY - 1), 10, 2);

    // Source animal sprites face LEFT natively, so flip horizontally when walking RIGHT
    const flipX = !this.facingLeft;
    assets.drawSprite(ctx, this.speciesKey, drawX, drawY, drawW, drawH, { flipX });

    // Equipped cosmetic hat sits crisply atop the head, tracking squash/hop and head height
    if (this.hatId && this.hatId !== "none") {
      const hatW = Math.max(1, Math.round(HAT_W * transform.scaleX));
      const hatH = Math.max(1, Math.round(HAT_H * transform.scaleY));
      const hatX = Math.round(footX - hatW / 2);
      const headOffset = Math.round(getHeadTopOffset(this.speciesKey) * transform.scaleY);
      const headTopY = drawY + headOffset;
      // Tuck bottom brim slightly onto crown of head so seam looks natural
      const hatY = Math.round(headTopY - hatH + 4);
      assets.drawSprite(ctx, this.hatId, hatX, hatY, hatW, hatH, { flipX });
    }
  }
}

/**
 * Helper to update and draw world-space or screen-space floating popups
 * (`heart_pink`, `+Coins`, `-1 MIN!`).
 */
export function updateFloatingPopups(popups: FloatingPopup[], dtSec: number): void {
  for (let i = popups.length - 1; i >= 0; i--) {
    popups[i].ageSec += dtSec;
    if (popups[i].ageSec >= popups[i].durationSec) {
      popups.splice(i, 1);
    }
  }
}

export function renderFloatingPopups(
  ctx: CanvasRenderingContext2D,
  assets: AssetLoader,
  popups: FloatingPopup[],
  worldToScreenY: (worldY: number) => number,
  reducedMotion: boolean,
): void {
  for (const p of popups) {
    const progress = Math.min(1, p.ageSec / Math.max(0.01, p.durationSec));
    const rise = reducedMotion ? progress * 6 : (1 - Math.pow(1 - progress, 2)) * 20;
    const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;
    const sx = Math.round(p.x);
    const sy = Math.round((p.worldSpace ? worldToScreenY(p.y) : p.y) - rise);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (p.kind === "heart") {
      assets.drawSprite(ctx, "heart_pink", sx - 6, sy - 6, 12, 12);
    } else if (p.text) {
      assets.drawPixelText(ctx, p.text, sx, sy, p.color ?? PALETTE.goldHighlight, {
        align: "center",
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
      });
    }
    ctx.restore();
  }
}
