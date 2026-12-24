import { NPC_FOOT_Y, PALETTE, SHAFT_WIDTH } from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { HatId, PocketItemId, SpeciesId, VipType } from "../models/GameTypes";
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

const RAINBOW_BANDS = [
  "#ff8fb1",
  "#ffb36b",
  "#ffe88f",
  "#b4db8c",
  "#7ed1c8",
  "#9ed4ff",
] as const;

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
 * Step 13A idle Pocket Item animations, 2s rainbow celebrations, funny wobble
 * reactions, and floating feedback popups (`heart_pink`, `+Coins`, `-1 MIN!`).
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
  public pocketItems: PocketItemId[] = [];

  private readonly bounce: ProceduralBounce;
  private readonly walkSpeedPxPerSec: number;
  private targetX: number;
  private pauseRemainingSec = 0;
  private enteringRoom = false;

  // Step 13A pocket item & reaction state
  private activePocketItem: PocketItemId | null = null;
  private pocketItemRemainingSec = 0;
  private pocketItemCooldownSec = 2.5 + Math.random() * 4.5;
  private pocketAnimTime = 0;
  private celebrateTimerSec = 0;
  private wobbleTimerSec = 0;
  private wobbleStrength = 1;
  private fxTime = 0;

  constructor(options: {
    id: string;
    speciesKey: SpriteCharacterKey;
    hatId?: HatId;
    floorIndex: number;
    localX?: number;
    walkSpeedPxPerSec?: number;
    pocketItems?: PocketItemId[];
  }) {
    this.id = options.id;
    this.speciesKey = options.speciesKey;
    this.hatId = options.hatId ?? "none";
    this.floorIndex = options.floorIndex;
    this.pocketItems = options.pocketItems ? [...options.pocketItems] : [];
    this.localX =
      options.localX ??
      FLOOR_WALK_MIN_X + Math.random() * (FLOOR_WALK_MAX_X - FLOOR_WALK_MIN_X);
    this.targetX = this.localX;
    this.walkSpeedPxPerSec = options.walkSpeedPxPerSec ?? 14 + Math.random() * 6;
    this.bounce = new ProceduralBounce(Math.random() * Math.PI * 2);
    this.pauseRemainingSec = 0.8 + Math.random() * 2.0;
  }

  public syncAppearance(
    speciesKey: SpriteCharacterKey,
    hatId: HatId,
    floorIndex: number,
    pocketItems?: PocketItemId[],
  ): void {
    this.speciesKey = speciesKey;
    this.hatId = hatId;
    this.floorIndex = floorIndex;
    if (pocketItems) {
      this.pocketItems = [...pocketItems];
      if (this.activePocketItem && !this.pocketItems.includes(this.activePocketItem)) {
        this.activePocketItem = null;
        this.pocketItemRemainingSec = 0;
      }
    }
  }

  public triggerRainbowCelebration(durationSec = 2.0): void {
    this.celebrateTimerSec = Math.max(this.celebrateTimerSec, durationSec);
    this.wobbleTimerSec = 0;
    this.activePocketItem = null;
    this.pocketItemRemainingSec = 0;
    this.fxTime = 0;
  }

  public triggerFunnyWobble(durationSec = 1.4, strong = false): void {
    this.wobbleTimerSec = Math.max(this.wobbleTimerSec, durationSec);
    this.wobbleStrength = strong ? 1.45 : 1.0;
    this.celebrateTimerSec = 0;
    this.activePocketItem = null;
    this.pocketItemRemainingSec = 0;
    this.fxTime = 0;
  }

  public previewPocketItem(itemId: PocketItemId, durationSec = 3.2): void {
    this.walking = false;
    this.pauseRemainingSec = Math.max(this.pauseRemainingSec, durationSec + 0.4);
    this.activePocketItem = itemId;
    this.pocketItemRemainingSec = durationSec;
    this.pocketAnimTime = 0;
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
    this.activePocketItem = null;
    this.pocketItemRemainingSec = 0;
  }

  public setWalkTarget(targetLocalX: number): void {
    this.targetX = targetLocalX;
    this.facingLeft = targetLocalX < this.localX;
    this.walking = true;
    this.activePocketItem = null;
    this.pocketItemRemainingSec = 0;
  }

  public advanceBounce(dtSec: number, walking: boolean, speedPxPerSec = this.walkSpeedPxPerSec): void {
    this.walking = walking;
    this.bounce.advance(dtSec, walking, speedPxPerSec);
  }

  private advanceFx(dtSec: number): void {
    this.fxTime += dtSec;
    if (this.celebrateTimerSec > 0) {
      this.celebrateTimerSec = Math.max(0, this.celebrateTimerSec - dtSec);
    }
    if (this.wobbleTimerSec > 0) {
      this.wobbleTimerSec = Math.max(0, this.wobbleTimerSec - dtSec);
    }
  }

  public updatePacing(dtSec: number): void {
    this.advanceFx(dtSec);

    if (this.walking) {
      this.activePocketItem = null;
      this.pocketItemRemainingSec = 0;
      const dx = this.targetX - this.localX;
      const step = this.walkSpeedPxPerSec * dtSec;
      if (Math.abs(dx) <= step) {
        this.localX = this.targetX;
        this.walking = false;
        this.enteringRoom = false;
        this.pauseRemainingSec = 1.6 + Math.random() * 2.8;
      } else {
        this.localX += Math.sign(dx) * step;
        this.facingLeft = dx < 0;
      }
    } else {
      // Periodic Pocket Item showcase during idle pauses!
      if (this.activePocketItem) {
        this.pocketAnimTime += dtSec;
        this.pocketItemRemainingSec -= dtSec;
        if (this.pocketItemRemainingSec <= 0) {
          this.activePocketItem = null;
          this.pocketItemRemainingSec = 0;
          this.pocketItemCooldownSec = 4.5 + Math.random() * 6.0;
        }
      } else if (this.pocketItems.length > 0 && this.celebrateTimerSec <= 0 && this.wobbleTimerSec <= 0) {
        this.pocketItemCooldownSec -= dtSec;
        if (this.pocketItemCooldownSec <= 0) {
          const idx = Math.floor(Math.random() * this.pocketItems.length);
          this.activePocketItem = this.pocketItems[idx];
          this.pocketItemRemainingSec = 2.8 + Math.random() * 1.4;
          this.pocketAnimTime = 0;
          this.pauseRemainingSec = Math.max(this.pauseRemainingSec, this.pocketItemRemainingSec + 0.35);
        }
      }

      if (!this.activePocketItem && this.celebrateTimerSec <= 0 && this.wobbleTimerSec <= 0) {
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
    }

    if (!this.enteringRoom) {
      this.localX = Math.max(FLOOR_WALK_MIN_X, Math.min(FLOOR_WALK_MAX_X, this.localX));
    }
    this.bounce.advance(dtSec, this.walking, this.walkSpeedPxPerSec);
  }

  public updateIdleOnly(dtSec: number): void {
    this.advanceFx(dtSec);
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
   * applying ProceduralBounce squash-and-stretch + hop, equipped hat, optional
   * Step 13A Pocket Item showcase, 2s rainbow celebration, or funny wobble.
   */
  public renderAtFoot(
    ctx: CanvasRenderingContext2D,
    assets: AssetLoader,
    footX: number,
    footY: number,
    reducedMotion: boolean,
  ): void {
    const transform = this.bounce.sample(this.walking, reducedMotion);
    let scaleX = transform.scaleX;
    let scaleY = transform.scaleY;
    let hopY = Math.round(transform.hopOffsetY);
    let offsetX = 0;

    // Step 13A: 2s Rainbow celebration hops & joyful squash-and-stretch
    const celebrating = this.celebrateTimerSec > 0;
    if (celebrating && !reducedMotion) {
      const s = Math.abs(Math.sin(this.fxTime * 11));
      hopY = -Math.round(s * 5);
      scaleX = 1 + (0.5 - s) * 0.14;
      scaleY = 1 - (0.5 - s) * 0.14;
    }

    // Step 13A: Funny wobble on Dislike / Worst snack (zero penalty, pure comedy!)
    const wobbling = this.wobbleTimerSec > 0;
    if (wobbling && !reducedMotion) {
      const decay = Math.min(1, this.wobbleTimerSec / 1.0);
      const osc = Math.sin(this.fxTime * 22);
      offsetX = Math.round(osc * 2.5 * this.wobbleStrength * decay);
      scaleX = 1 + Math.abs(osc) * 0.12 * this.wobbleStrength * decay;
      scaleY = 1 - Math.abs(osc) * 0.1 * this.wobbleStrength * decay;
    }

    // Step 13A: Custom squash-and-stretch per Pocket Item during idle pause
    let itemOffsetX = this.facingLeft ? -9 : 9;
    let itemOffsetY = -12;
    let itemScaleX = 1;
    let itemScaleY = 1;
    if (this.activePocketItem && !reducedMotion) {
      const t = this.pocketAnimTime;
      switch (this.activePocketItem) {
        case "item_skateboard": {
          const kick = Math.abs(Math.sin(t * 7));
          hopY = Math.min(hopY, -Math.round(kick * 3));
          scaleX *= 1.06 - kick * 0.08;
          scaleY *= 0.94 + kick * 0.08;
          itemOffsetX = Math.round(Math.sin(t * 4) * 3);
          itemOffsetY = -4;
          break;
        }
        case "item_comic": {
          const flip = Math.sin(t * 5);
          itemOffsetY = -13 + Math.round(flip * 1.2);
          itemScaleX = 0.85 + Math.abs(flip) * 0.25;
          scaleY *= 1 + Math.sin(t * 2.5) * 0.04;
          break;
        }
        case "item_harmonica": {
          const sway = Math.sin(t * 8);
          offsetX += Math.round(sway * 1.2);
          itemOffsetX = (this.facingLeft ? -6 : 6) + Math.round(sway * 1.2);
          itemOffsetY = -14 + (Math.abs(sway) > 0.6 ? -1 : 0);
          scaleY *= 1 + Math.abs(sway) * 0.06;
          break;
        }
        case "item_handheld": {
          const mash = Math.abs(Math.sin(t * 14));
          scaleX *= 1 + (mash - 0.5) * 0.08;
          scaleY *= 1 - (mash - 0.5) * 0.08;
          itemOffsetY = -12 - Math.round(mash * 1.5);
          break;
        }
        case "item_sketchbook": {
          const draw = Math.sin(t * 9);
          itemOffsetY = -13 + Math.round(Math.sin(t * 3) * 1.2);
          itemOffsetX += Math.round(draw * 1);
          itemScaleY = 0.92 + Math.abs(draw) * 0.12;
          break;
        }
      }
    }

    const drawW = Math.max(1, Math.round(SPRITE_W * scaleX));
    const drawH = Math.max(1, Math.round(SPRITE_H * scaleY));
    const centerX = Math.round(footX + offsetX);
    const drawX = Math.round(centerX - drawW / 2);
    const drawY = Math.round(footY - drawH + hopY);

    // Rainbow halo behind celebrating Neighbor for 2 seconds
    if (celebrating) {
      const auraAlpha = Math.min(1, this.celebrateTimerSec / 0.4) * 0.78;
      ctx.save();
      ctx.globalAlpha = auraAlpha;
      const archY = Math.round(footY - 12);
      for (let i = 0; i < RAINBOW_BANDS.length; i++) {
        ctx.fillStyle = RAINBOW_BANDS[i];
        const r = 16 - i * 1.5;
        const bandPhase = this.fxTime * 10 + i * 0.8;
        const px = Math.round(centerX + Math.cos(Math.PI + (i / 5) * Math.PI) * r);
        const py = Math.round(archY - Math.sin((i / 5) * Math.PI) * (10 + Math.sin(bandPhase) * 2));
        ctx.fillRect(px - 1, py - 1, 3, 3);
      }
      // Rising shimmering rainbow bars above head
      for (let b = 0; b < 6; b++) {
        const idx = (b + Math.floor(this.fxTime * 10)) % RAINBOW_BANDS.length;
        ctx.fillStyle = RAINBOW_BANDS[idx];
        const bx = centerX - 9 + b * 3;
        const by = drawY - 7 - Math.round(Math.abs(Math.sin(this.fxTime * 8 + b)) * 4);
        ctx.fillRect(bx, by, 3, 2);
      }
      ctx.restore();
    }

    // Subtle soft ground shadow directly on floorboard (never floats with hop!)
    ctx.fillStyle = "rgba(26,22,36,0.28)";
    ctx.fillRect(Math.round(centerX - 5), Math.round(footY - 1), 10, 2);

    // Source animal sprites face LEFT natively, so flip horizontally when walking RIGHT
    const flipX = !this.facingLeft;
    assets.drawSprite(ctx, this.speciesKey, drawX, drawY, drawW, drawH, { flipX });

    // Equipped cosmetic hat sits crisply atop the head, tracking squash/hop and head height
    if (this.hatId && this.hatId !== "none") {
      const hatW = Math.max(1, Math.round(HAT_W * scaleX));
      const hatH = Math.max(1, Math.round(HAT_H * scaleY));
      const hatX = Math.round(centerX - hatW / 2);
      const headOffset = Math.round(getHeadTopOffset(this.speciesKey) * scaleY);
      const headTopY = drawY + headOffset;
      // Tuck bottom brim slightly onto crown of head so seam looks natural
      const hatY = Math.round(headTopY - hatH + 4);
      assets.drawSprite(ctx, this.hatId, hatX, hatY, hatW, hatH, { flipX });
    }

    // Active Pocket Item sprite (10x10) rendered with custom squash-and-stretch
    if (this.activePocketItem) {
      const iw = Math.max(6, Math.round(10 * itemScaleX));
      const ih = Math.max(6, Math.round(10 * itemScaleY));
      const ix = Math.round(centerX + itemOffsetX - iw / 2);
      const iy = Math.round(footY + itemOffsetY + hopY - ih / 2);
      assets.drawSprite(ctx, this.activePocketItem, ix, iy, iw, ih, { flipX });
      if (this.activePocketItem === "item_harmonica" && !reducedMotion) {
        // Tiny cozy music note pixel glint
        const noteY = iy - 4 - Math.round((this.pocketAnimTime * 8) % 6);
        ctx.fillStyle = PALETTE.goldHighlight;
        ctx.fillRect(ix + 3, noteY, 2, 2);
        ctx.fillRect(ix + 5, noteY - 2, 1, 3);
      }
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
