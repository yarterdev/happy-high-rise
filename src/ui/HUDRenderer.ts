import {
  BOTTOM_HUD_HEIGHT,
  PALETTE,
  TOP_HUD_HEIGHT,
  VIEWPORT_H,
  VIEWPORT_W,
} from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { LogicalPoint } from "../engine/CanvasStage";
import type { ElevatorSystem } from "../core/ElevatorSystem";
import { CommercialFloor } from "../floors/CommercialFloor";
import { GameManager } from "../systems/GameManager";
import { t } from "../systems/I18n";
import { SkyWeatherSystem } from "../systems/SkyWeatherSystem";
import {
  COZY_PALETTE,
  drawBevelButton,
  drawOakFrame,
  drawWoodBar,
} from "./CozyCanvasUI";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function pointInRect(pt: LogicalPoint, r: Rect): boolean {
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

export type ActionTrayKind = "vip" | "social" | "alert" | "build" | "stock" | "elevator";

interface ActionTrayItem {
  kind: ActionTrayKind;
  rect: Rect;
  badge: string;
  floorIndex: number | null;
  socialKind?: "orange" | "blue" | "pink";
}

export interface HUDCallbacks {
  onPanToFloor: (floorIndex: number) => void;
  onOpenCommercial: (floorIndex: number) => void;
  onStartRestock: (floorIndex: number, tier: 1 | 2 | 3) => void;
  onToggleElevatorControls: () => void;
  onBoardVip: () => void;
  onOpenMenu: () => void;
  onOpenStore: () => void;
  onOpenDailyGift?: () => void;
  onOpenNeighborDirectory?: () => void;
  onOpenPhotoHub?: () => void;
  onMissionPortraitTap: () => void;
  onToast: (msg: string) => void;
  onPhotoModeChange?: (active: boolean) => void;
}

export const ACTION_TRAY_Y = 334;
const TRAY_BTN_SIZE = 24;
const TRAY_BTN_GAP = 4;
const DOUBLE_TAP_WINDOW_MS = 340;

/**
 * 1:1 Canvas HUD:
 * - Top bar (y: 0..20): Tappable Neighbor counter (Directory), camera.png Photo Mode button, Floor Count (double-tap pans to Arrivals)
 * - Upper-left Mayor Cat Mission Portrait (24x24 inside oak/walnut beveled frame)
 * - Bottom bar (y: 360..384): Coins + [+] (Store), Crystals + [+] (Daily Gift), green MENU button
 * - Dynamic 5-button Action Tray at y = 334 (VIP, Social Bubble, CLOSED alert, Construction, Restock, Elevator)
 * - Photo Mode: hides HUD/buttons for 1 tap and exports a 4x PNG (happy-high-rise-photo.png)
 */
export class HUDRenderer {
  private readonly assets: AssetLoader;
  private readonly callbacks: HUDCallbacks;

  private photoMode = false;
  private lastTopBarTapMs = 0;
  private lastTrayItems: ActionTrayItem[] = [];

  // Fixed logical rects
  private readonly topBarRect: Rect = { x: 0, y: 0, w: VIEWPORT_W, h: TOP_HUD_HEIGHT };
  private readonly popPillRect: Rect = { x: 2, y: 2, w: 48, h: 16 };
  private readonly cameraBtnRect: Rect = { x: 94, y: 1, w: 28, h: 18 };
  private readonly portraitRect: Rect = { x: 2, y: TOP_HUD_HEIGHT + 4, w: 32, h: 32 };
  private readonly coinPlusRect: Rect = { x: 64, y: VIEWPORT_H - BOTTOM_HUD_HEIGHT + 5, w: 14, h: 14 };
  private readonly crystalPlusRect: Rect = { x: 132, y: VIEWPORT_H - BOTTOM_HUD_HEIGHT + 5, w: 14, h: 14 };
  private readonly menuBtnRect: Rect = { x: 152, y: VIEWPORT_H - BOTTOM_HUD_HEIGHT + 2, w: 62, h: 20 };
  private readonly menuHitRect: Rect = { x: 150, y: VIEWPORT_H - BOTTOM_HUD_HEIGHT, w: 66, h: BOTTOM_HUD_HEIGHT };

  constructor(assets: AssetLoader, callbacks: HUDCallbacks) {
    this.assets = assets;
    this.callbacks = callbacks;
  }

  public isPhotoMode(): boolean {
    return this.photoMode;
  }

  public setPhotoMode(active: boolean): void {
    if (this.photoMode === active) return;
    this.photoMode = active;
    this.callbacks.onPhotoModeChange?.(active);
    if (active) {
      this.callbacks.onToast(t("hud.photo_hint"));
    }
  }

  public getActionTrayItems(): ReadonlyArray<{ kind: ActionTrayKind; badge: string; floorIndex: number | null; rect: Rect }> {
    return this.lastTrayItems.map((item) => ({
      kind: item.kind,
      badge: item.badge,
      floorIndex: item.floorIndex,
      rect: { ...item.rect },
    }));
  }

  public getRects(): {
    popPill: Rect;
    cameraBtn: Rect;
    portrait: Rect;
    coinPlus: Rect;
    crystalPlus: Rect;
    menuBtn: Rect;
  } {
    return {
      popPill: { ...this.popPillRect },
      cameraBtn: { ...this.cameraBtnRect },
      portrait: { ...this.portraitRect },
      coinPlus: { ...this.coinPlusRect },
      crystalPlus: { ...this.crystalPlusRect },
      menuBtn: { ...this.menuBtnRect },
    };
  }

  /**
   * Computes current dynamic Action Tray buttons at y = 334 (max 5).
   */
  public computeActionTray(elevator: ElevatorSystem): ActionTrayItem[] {
    const gm = GameManager.getInstance();
    const floors = gm.getState().floors;

    const vipCount = elevator.getVipQueue().length;
    const bubbles = gm.getActiveProblemBubbles();
    const closedFloors = floors.filter(
      (f) => gm.isCommercialFloor(f) && CommercialFloor.getActionType(f) === "alert",
    );
    const buildFloors = floors.filter((f) => f.constructionRemainingSec > 0);
    const stockFloors = floors.filter(
      (f) => gm.isCommercialFloor(f) && CommercialFloor.getActionType(f) === "stock",
    );
    const activePass = elevator.getActivePassenger();
    const hasDrivableElev = activePass !== null && elevator.canDriveFromHud();

    const raw: Array<{
      kind: ActionTrayKind;
      badge: string;
      floorIndex: number | null;
      socialKind?: "orange" | "blue" | "pink";
    }> = [];
    if (vipCount > 0) {
      raw.push({ kind: "vip", badge: String(vipCount), floorIndex: 0 });
    }
    if (bubbles.length > 0) {
      raw.push({
        kind: "social",
        badge: bubbles.length > 1 ? String(bubbles.length) : "",
        floorIndex: bubbles[0].floorIndex,
        socialKind: bubbles[0].problem.kind,
      });
    }
    if (closedFloors.length > 0) {
      raw.push({
        kind: "alert",
        badge: closedFloors.length > 1 ? String(closedFloors.length) : "",
        floorIndex: closedFloors[0].floorIndex,
      });
    }
    if (buildFloors.length > 0) {
      raw.push({
        kind: "build",
        badge: buildFloors.length > 1 ? String(buildFloors.length) : "",
        floorIndex: buildFloors[0].floorIndex,
      });
    }
    if (stockFloors.length > 0) {
      raw.push({
        kind: "stock",
        badge: stockFloors.length > 1 ? String(stockFloors.length) : "",
        floorIndex: stockFloors[0].floorIndex,
      });
    }
    if (hasDrivableElev && activePass) {
      raw.push({
        kind: "elevator",
        badge: activePass.isVip ? "V" : String(activePass.targetFloor ?? 1),
        floorIndex: activePass.targetFloor,
      });
    }

    const items: ActionTrayItem[] = raw.slice(0, 5).map((entry, idx) => ({
      ...entry,
      rect: {
        x: 4 + idx * (TRAY_BTN_SIZE + TRAY_BTN_GAP),
        y: ACTION_TRAY_Y,
        w: TRAY_BTN_SIZE,
        h: TRAY_BTN_SIZE,
      },
    }));
    this.lastTrayItems = items;
    return items;
  }

  /**
   * Exports a crisp 4x nearest-neighbor PNG (`864x1536`, `happy-high-rise-photo.png`)
   * from the currently rendered HUD-free canvas.
   */
  public exportPhotoPng(sourceCanvas: HTMLCanvasElement, triggerDownload = true): {
    width: number;
    height: number;
    filename: string;
    dataUrl: string;
  } {
    const scale = 4;
    const width = sourceCanvas.width * scale;
    const height = sourceCanvas.height * scale;
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    const octx = out.getContext("2d");
    if (octx) {
      octx.imageSmoothingEnabled = false;
      octx.drawImage(sourceCanvas, 0, 0, width, height);
    }
    const filename = "happy-high-rise-photo.png";
    const dataUrl = out.toDataURL("image/png");
    if (triggerDownload) {
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = filename;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    return { width, height, filename, dataUrl };
  }

  /**
   * Handles HUD taps (highest priority after minigames).
   * In Photo Mode, 1 tap anywhere snaps & exits cleanly.
   */
  public handleTap(
    pt: LogicalPoint,
    elevator: ElevatorSystem,
    onSnapPhoto: () => void,
  ): boolean {
    if (this.photoMode) {
      onSnapPhoto();
      return true;
    }

    // 1. Camera button -> Step 18 Photo & Share Hub (falls back to bare Photo Mode)
    if (pointInRect(pt, this.cameraBtnRect)) {
      if (this.callbacks.onOpenPhotoHub) {
        this.callbacks.onOpenPhotoHub();
      } else {
        this.setPhotoMode(true);
      }
      return true;
    }

    // 1b. Top-left Neighbor counter pill -> Neighbor Directory
    if (pointInRect(pt, this.popPillRect) && this.callbacks.onOpenNeighborDirectory) {
      this.callbacks.onOpenNeighborDirectory();
      return true;
    }

    // 2. Top bar double-tap -> pan to Arrivals (Floor 0)
    if (pointInRect(pt, this.topBarRect)) {
      const now = performance.now();
      if (now - this.lastTopBarTapMs <= DOUBLE_TAP_WINDOW_MS) {
        this.lastTopBarTapMs = 0;
        this.callbacks.onPanToFloor(0);
        this.callbacks.onToast(t("hud.arrivals_pan"));
      } else {
        this.lastTopBarTapMs = now;
      }
      return true;
    }

    // 3. Upper-left Mayor Cat Mission Portrait
    if (pointInRect(pt, this.portraitRect)) {
      this.callbacks.onMissionPortraitTap();
      return true;
    }

    // 4. Bottom bar buttons: Coins [+] -> Store, Crystals [+] -> Daily Gift, green MENU
    if (pointInRect(pt, this.coinPlusRect)) {
      this.callbacks.onOpenStore();
      return true;
    }
    if (pointInRect(pt, this.crystalPlusRect)) {
      if (this.callbacks.onOpenDailyGift) {
        this.callbacks.onOpenDailyGift();
      } else {
        this.callbacks.onOpenStore();
      }
      return true;
    }
    if (pointInRect(pt, this.menuHitRect)) {
      this.callbacks.onOpenMenu();
      return true;
    }
    if (pt.y >= VIEWPORT_H - BOTTOM_HUD_HEIGHT) {
      return true;
    }

    // 5. Dynamic 5-button Action Tray at y = 334
    const items = this.computeActionTray(elevator);
    for (const item of items) {
      if (!pointInRect(pt, item.rect)) continue;
      if (item.kind === "vip") {
        this.callbacks.onPanToFloor(0);
        this.callbacks.onBoardVip();
      } else if (item.kind === "social" && item.floorIndex !== null) {
        this.callbacks.onPanToFloor(item.floorIndex);
        const gm = GameManager.getInstance();
        const bubble = gm.getActiveProblemBubbles().find((b) => b.floorIndex === item.floorIndex);
        const nbr = bubble ? gm.getNeighbor(bubble.neighborId) : null;
        this.callbacks.onToast(
          nbr
            ? t("bubble.tray_pan", { name: nbr.name, floor: item.floorIndex })
            : t("bubble.tray_pan_floor", { floor: item.floorIndex }),
        );
      } else if (item.kind === "alert" && item.floorIndex !== null) {
        this.callbacks.onPanToFloor(item.floorIndex);
        this.callbacks.onOpenCommercial(item.floorIndex);
      } else if (item.kind === "build" && item.floorIndex !== null) {
        this.callbacks.onPanToFloor(item.floorIndex);
      } else if (item.kind === "stock" && item.floorIndex !== null) {
        this.callbacks.onPanToFloor(item.floorIndex);
        const gm = GameManager.getInstance();
        const floor = gm.getFloor(item.floorIndex);
        if (floor) {
          const emptyIdx = floor.stockTiers.findIndex(
            (st, idx) => gm.isTierUnlocked(floor, idx as 0 | 1 | 2) && st.currentQuantity <= 0 && !st.restocking,
          );
          if (emptyIdx >= 0) {
            this.callbacks.onStartRestock(floor.floorIndex, floor.stockTiers[emptyIdx].tier);
          } else {
            this.callbacks.onOpenCommercial(floor.floorIndex);
          }
        }
      } else if (item.kind === "elevator") {
        this.callbacks.onToggleElevatorControls();
      }
      return true;
    }

    return false;
  }

  public render(ctx: CanvasRenderingContext2D, elevator: ElevatorSystem): void {
    if (this.photoMode) return;

    const gm = GameManager.getInstance();
    const state = gm.getState();

    // 1. Top Oak/Walnut Utility Bar (y: 0..20)
    drawWoodBar(ctx, 0, 0, VIEWPORT_W, TOP_HUD_HEIGHT, true);

    // Left Population pill (cream parchment + espresso text)
    drawBevelButton(ctx, 2, 2, 48, 16, "parchment");
    this.assets.drawSprite(ctx, "person", 6, 4, 12, 12);
    this.assets.drawPixelText(ctx, String(state.neighbors.length), 21, 10, COZY_PALETTE.espressoInk, {
      baseline: "middle",
    });

    // Center Camera / Photo Mode button
    const cr = this.cameraBtnRect;
    drawBevelButton(ctx, cr.x, cr.y, cr.w, cr.h, "parchment");
    this.assets.drawSprite(ctx, "camera", cr.x + 8, cr.y + 3, 12, 12);

    // Right Floor Count pill
    drawBevelButton(ctx, VIEWPORT_W - 50, 2, 48, 16, "parchment");
    this.assets.drawPixelText(
      ctx,
      String(gm.getBuiltFloorCount()),
      VIEWPORT_W - 21,
      10,
      COZY_PALETTE.espressoInk,
      {
        align: "right",
        baseline: "middle",
      },
    );
    this.assets.drawSprite(ctx, "building", VIEWPORT_W - 18, 4, 12, 12);

    // Compact cozy weather badge in Top HUD (raindrop.png during Cozy Rain)
    const weather = SkyWeatherSystem.getInstance().getWeather();
    if (weather === "rain") {
      drawBevelButton(ctx, 52, 2, 16, 16, "parchment");
      this.assets.drawSprite(ctx, "raindrop", 54, 4, 12, 12);
    } else if (weather === "snow") {
      drawBevelButton(ctx, 52, 2, 16, 16, "parchment");
      ctx.fillStyle = "#8ab4e8";
      ctx.fillRect(59, 6, 2, 8);
      ctx.fillRect(56, 9, 8, 2);
      ctx.fillRect(57, 7, 6, 6);
      ctx.fillStyle = "#fffaf4";
      ctx.fillRect(59, 9, 2, 2);
    }

    // 2. Upper-left Mayor Cat Mission Portrait inside cozy oak/walnut frame
    const pr = this.portraitRect;
    drawOakFrame(ctx, pr.x, pr.y, pr.w, pr.h);
    this.assets.drawSprite(ctx, "mission_portrait", pr.x + 4, pr.y + 4, 24, 24);
    const activeBounty = gm.getActiveBountyTarget();
    const hasCompletedMission = state.missions.some((m) => m.completed && !m.claimed);
    if (activeBounty) {
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(pr.x + pr.w - 11, pr.y + pr.h - 11, 12, 12);
      ctx.fillStyle = COZY_PALETTE.honeyGold;
      ctx.fillRect(pr.x + pr.w - 10, pr.y + pr.h - 10, 10, 10);
      this.assets.drawSprite(ctx, "magnifying_glass", pr.x + pr.w - 11, pr.y + pr.h - 11, 12, 12);
    } else if (hasCompletedMission) {
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(pr.x + pr.w - 8, pr.y - 1, 9, 9);
      ctx.fillStyle = COZY_PALETTE.sageBtn;
      ctx.fillRect(pr.x + pr.w - 7, pr.y, 7, 7);
    }

    // 3. Dynamic 5-button Action Tray at y = 334 (cozy matching palette)
    const trayItems = this.computeActionTray(elevator);
    for (const item of trayItems) {
      const r = item.rect;
      let variant: "sage" | "honey" | "terracotta" | "parchment" = "honey";
      let iconKey = "alert_excl";
      if (item.kind === "vip") {
        variant = "sage";
        iconKey = "vip_crown";
      } else if (item.kind === "social") {
        variant = "parchment";
        iconKey = `bubble_${item.socialKind ?? "orange"}`;
      } else if (item.kind === "alert") {
        variant = "honey";
        iconKey = "alert_excl";
      } else if (item.kind === "build") {
        variant = "terracotta";
        iconKey = "hammer";
      } else if (item.kind === "stock") {
        variant = "honey";
        iconKey = "stock_box";
      } else if (item.kind === "elevator") {
        variant = elevator.isControlsOpen() ? "honey" : "terracotta";
        iconKey = "elev_arrows";
      }

      drawBevelButton(ctx, r.x, r.y, r.w, r.h, variant);
      this.assets.drawSprite(ctx, iconKey, r.x + 6, r.y + 6, 12, 12);

      if (item.badge) {
        const bw = Math.max(9, this.assets.measurePixelText(item.badge) + 4);
        const bh = 9;
        const bx = Math.round(r.x + r.w - bw + 2);
        const by = Math.round(r.y - 3);
        ctx.fillStyle = PALETTE.inkOutline;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = item.kind === "vip" || item.badge === "V" ? COZY_PALETTE.honeyHi : COZY_PALETTE.parchmentCard;
        ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
        this.assets.drawPixelText(ctx, item.badge, bx + bw / 2, by + bh / 2, COZY_PALETTE.espressoInk, {
          align: "center",
          baseline: "middle",
        });
      }
    }

    // 4. Bottom Oak/Walnut HUD Bar (y: 360..384)
    const by = VIEWPORT_H - BOTTOM_HUD_HEIGHT;
    drawWoodBar(ctx, 0, by, VIEWPORT_W, BOTTOM_HUD_HEIGHT, false);

    // Coins pill + honey [+]
    drawBevelButton(ctx, 2, by + 3, 76, 18, "parchment");
    this.assets.drawSprite(ctx, "coin", 5, by + 6, 12, 12);
    this.assets.drawPixelText(ctx, gm.getCoins().toFormattedString(), 19, by + 12, COZY_PALETTE.espressoInk, {
      baseline: "middle",
      maxWidth: 42,
    });
    this.drawPlusTile(ctx, this.coinPlusRect);

    // Crystals pill + honey [+]
    drawBevelButton(ctx, 82, by + 3, 66, 18, "parchment");
    this.assets.drawSprite(ctx, "crystal", 85, by + 6, 12, 12);
    this.assets.drawPixelText(ctx, String(gm.getCrystals()), 99, by + 12, COZY_PALETTE.espressoInk, {
      baseline: "middle",
      maxWidth: 32,
    });
    this.drawPlusTile(ctx, this.crystalPlusRect);

    // Sage-green MENU button
    const mr = this.menuBtnRect;
    drawBevelButton(ctx, mr.x, mr.y, mr.w, mr.h, "sage");
    this.assets.drawPixelText(ctx, t("hud.menu"), mr.x + mr.w / 2, mr.y + mr.h / 2, COZY_PALETTE.creamText, {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });
  }

  private drawPlusTile(ctx: CanvasRenderingContext2D, r: Rect): void {
    drawBevelButton(ctx, r.x, r.y, r.w, r.h, "honey");
    ctx.fillStyle = COZY_PALETTE.espressoInk;
    ctx.fillRect(r.x + 6, r.y + 4, 2, 6);
    ctx.fillRect(r.x + 4, r.y + 6, 6, 2);
  }
}
