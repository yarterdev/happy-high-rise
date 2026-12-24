import {
  FLOOR_HEIGHT,
  FLOOR_WIDTH,
  HEADER_HEIGHT,
  PALETTE,
  ROOM_HEIGHT,
  SHAFT_WIDTH,
  VIEWPORT_H,
} from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { LogicalPoint } from "../engine/CanvasStage";
import { NPCEntity } from "../entities/NPCEntity";
import type { NeighborData } from "../models/GameTypes";
import { GameManager } from "../systems/GameManager";
import { t } from "../systems/I18n";
import { SkyWeatherSystem } from "../systems/SkyWeatherSystem";
import { ROOFTOP_PROP_CATALOG } from "../systems/SubLevelSystem";
import { COZY_PALETTE, drawBevelButton } from "../ui/CozyCanvasUI";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MAX_ROOFTOP_STROLLERS = 4;

/**
 * Step 14 Living Rooftop Terrace:
 * - Permanently mounted directly above `getMaxFloorIndex()` (shifts up automatically on ADD LEVEL)
 * - Uses transparent upper sky in `rooftop_terrace.png` so live `SkyWeatherSystem` shows behind it
 * - Renders 4 Crystal-unlockable props with subtle cozy animations
 * - Up to 4 off-duty Neighbors / Couples stroll across the terrace using equipped hats & pocket items
 */
export class RooftopView {
  private readonly assets: AssetLoader;
  private readonly strollers = new Map<string, NPCEntity>();
  private timeSec = 0;

  constructor(assets: AssetLoader) {
    this.assets = assets;
  }

  public getTerraceBounds(roofTopScreenY: number): Rect {
    return {
      x: SHAFT_WIDTH,
      y: Math.round(roofTopScreenY + HEADER_HEIGHT),
      w: FLOOR_WIDTH,
      h: ROOM_HEIGHT,
    };
  }

  public getBadgeRect(roofTopScreenY: number): Rect {
    return {
      x: SHAFT_WIDTH + FLOOR_WIDTH - 52,
      y: Math.round(roofTopScreenY + 2),
      w: 50,
      h: 12,
    };
  }

  public hitTest(pt: LogicalPoint, roofTopScreenY: number): boolean {
    const body = this.getTerraceBounds(roofTopScreenY);
    const badge = this.getBadgeRect(roofTopScreenY);
    const inBody = pt.x >= body.x && pt.x <= body.x + body.w && pt.y >= body.y && pt.y <= body.y + body.h;
    const inBadge = pt.x >= badge.x && pt.x <= badge.x + badge.w && pt.y >= badge.y && pt.y <= badge.y + badge.h;
    return inBody || inBadge;
  }

  public getStrollerNames(): string[] {
    const gm = GameManager.getInstance();
    const names: string[] = [];
    for (const id of this.strollers.keys()) {
      const n = gm.getNeighbor(id);
      if (n) names.push(n.name);
    }
    return names;
  }

  private syncStrollers(): void {
    const gm = GameManager.getInstance();
    const all = gm.getState().neighbors;
    // Prioritize off-duty Neighbors first, then Couples so the terrace always feels warm & lively
    const prioritized: NeighborData[] = [
      ...all.filter((n) => n.workFloorIndex === null),
      ...all.filter((n) => n.workFloorIndex !== null && n.relationshipStatus === "couple"),
      ...all.filter((n) => n.workFloorIndex !== null && n.relationshipStatus !== "couple"),
    ];
    const picked = prioritized.slice(0, Math.min(MAX_ROOFTOP_STROLLERS, all.length));
    const keepIds = new Set(picked.map((n) => n.id));

    for (const id of this.strollers.keys()) {
      if (!keepIds.has(id)) {
        this.strollers.delete(id);
      }
    }

    for (let i = 0; i < picked.length; i++) {
      const n = picked[i];
      const existing = this.strollers.get(n.id);
      if (existing) {
        existing.syncAppearance(n.species, n.hatId, 999, n.pocketItems);
      } else {
        this.strollers.set(
          n.id,
          new NPCEntity({
            id: n.id,
            speciesKey: n.species,
            hatId: n.hatId,
            floorIndex: 999,
            localX: 38 + i * 32,
            walkSpeedPxPerSec: 11 + Math.random() * 5,
            pocketItems: n.pocketItems,
          }),
        );
      }
    }
  }

  public update(dtSec: number): void {
    this.timeSec += dtSec;
    this.syncStrollers();
    for (const npc of this.strollers.values()) {
      npc.updatePacing(dtSec);
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    roofTopScreenY: number,
    reducedMotion: boolean,
    showBadge: boolean,
  ): void {
    const sy = Math.round(roofTopScreenY);
    if (sy < -FLOOR_HEIGHT || sy > VIEWPORT_H + FLOOR_HEIGHT) return;

    const gm = GameManager.getInstance();
    const unlocked = gm.getState().rooftop?.unlockedProps ?? [];
    const fx = SHAFT_WIDTH;
    const roomY = sy + HEADER_HEIGHT;

    // 1. Terrace base sprite (upper sky is alpha = 0 so live SkyWeatherSystem shines right through!)
    this.assets.drawSprite(ctx, "rooftop_terrace", fx, roomY, FLOOR_WIDTH, ROOM_HEIGHT);

    // 2. Unlocked Crystal props drawn cleanly over the terrace
    const skyPhase = SkyWeatherSystem.getInstance().getSkyPhase();
    const isDark = skyPhase === "night" || skyPhase === "golden";

    for (const spec of ROOFTOP_PROP_CATALOG) {
      if (!unlocked.includes(spec.id)) continue;
      this.assets.drawSprite(ctx, spec.id, fx + spec.x, roomY + spec.y, spec.w, spec.h);

      if (spec.id === "roof_lights" && isDark) {
        // Warm shimmering glow under fairy bulbs during golden hour / night
        const pulse = reducedMotion ? 0.25 : 0.18 + 0.1 * Math.sin(this.timeSec * 3.5);
        ctx.save();
        ctx.fillStyle = `rgba(255, 226, 130, ${pulse.toFixed(2)})`;
        for (let lx = 22; lx <= 156; lx += 16) {
          ctx.fillRect(fx + lx, roomY + 12, 6, 6);
        }
        ctx.restore();
      }

      if (spec.id === "roof_koi_fountain" && !reducedMotion) {
        // Gentle fountain sparkle pixels
        const tick = Math.floor(this.timeSec * 5) % 4;
        ctx.fillStyle = "#fff6e5";
        ctx.fillRect(fx + spec.x + 12 + tick * 2, roomY + spec.y + 8 + (tick % 2), 1, 1);
        ctx.fillRect(fx + spec.x + 20 - tick, roomY + spec.y + 10, 1, 1);
      }
    }

    // 3. Off-duty Neighbors & Couples strolling across the terrace with hats & pocket items
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, roomY - 8, FLOOR_WIDTH, ROOM_HEIGHT + 8);
    ctx.clip();
    const footY = roomY + 50;
    for (const npc of this.strollers.values()) {
      npc.renderAtFoot(ctx, this.assets, fx + npc.localX, footY, reducedMotion);
    }
    ctx.restore();

    // 4. Compact cozy "ROOFTOP" tappable badge on upper-right edge
    if (showBadge) {
      const br = this.getBadgeRect(sy);
      drawBevelButton(ctx, br.x, br.y, br.w, br.h, "parchment");
      this.assets.drawPixelText(ctx, t("rooftop.badge"), br.x + br.w / 2, br.y + br.h / 2, COZY_PALETTE.espressoInk, {
        align: "center",
        baseline: "middle",
        maxWidth: br.w - 4,
      });
    }

    // Subtle crisp wooden base line uniting terrace with floor cornice below
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(fx, roomY + ROOM_HEIGHT, FLOOR_WIDTH, 1);
  }
}
