import {
  APP_VERSION,
  BOTTOM_HUD_HEIGHT,
  FLOOR_WIDTH,
  PALETTE,
  SHAFT_WIDTH,
  TOP_HUD_HEIGHT,
  VIEWPORT_H,
  VIEWPORT_W,
} from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import { ADD_LEVEL_HEADROOM, Camera } from "../engine/Camera";
import type { LogicalPoint } from "../engine/CanvasStage";
import type { InputManager } from "../engine/InputManager";
import {
  NPCEntity,
  renderFloatingPopups,
  updateFloatingPopups,
  type FloatingPopup,
} from "../entities/NPCEntity";
import { FloorRenderer } from "../floors/FloorRenderer";
import { ResidentialFloor } from "../floors/ResidentialFloor";
import { BigNumber } from "../models/BigNumber";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { t } from "../systems/I18n";
import { openAddLevelModal } from "../ui/AddLevelModal";
import { openFloorRenameModal } from "../ui/FloorRenameModal";
import type { ModalManager } from "../ui/ModalManager";
import { openResidentialInspectModal } from "../ui/ResidentialInspectModal";
import { openVipChoiceModal, openVipDropConfirmModal } from "../ui/VipChoiceModal";
import { ElevatorSystem, MAX_VIP_QUEUE_SIZE } from "./ElevatorSystem";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function pointInRect(pt: LogicalPoint, r: Rect): boolean {
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

interface FloorVisitor {
  entity: NPCEntity;
  floorIndex: number;
  phase: "browsing" | "leaving";
  browseRemainingSec: number;
}

/**
 * Coordinates rendering and hit-testing for the vertical tower cross-section,
 * left 36px shaft, pacing animal Neighbors, delivered floor visitors, manual
 * ElevatorSystem, floating gold ADD LEVEL button, popups, and lightweight HUD shell.
 */
export class TowerView {
  private readonly assets: AssetLoader;
  private readonly camera: Camera;
  private readonly input: InputManager;
  private readonly modalManager: ModalManager;
  private readonly floorRenderer: FloorRenderer;
  private readonly elevatorSystem: ElevatorSystem;
  private readonly npcEntities = new Map<string, NPCEntity>();
  private readonly floorVisitors: FloorVisitor[] = [];
  private readonly popups: FloatingPopup[] = [];
  private readonly cleanups: Array<() => void> = [];

  private flashFloorIndex: number | null = null;
  private flashTimerSec = 0;
  private toastText: string | null = null;
  private toastTimerSec = 0;
  private coupleHeartTimerSec = 2.5;

  // Dynamic rect for floating ADD LEVEL button (matching Tiny Death Star top-center slot)
  private readonly addLevelRect: Rect = { x: 56, y: TOP_HUD_HEIGHT + 6, w: 140, h: 30 };

  constructor(
    assets: AssetLoader,
    camera: Camera,
    input: InputManager,
    modalManager: ModalManager,
  ) {
    this.assets = assets;
    this.camera = camera;
    this.input = input;
    this.modalManager = modalManager;
    this.floorRenderer = new FloorRenderer(assets);

    this.elevatorSystem = new ElevatorSystem({
      assets,
      camera,
      input,
      spawnPopup: (popup) => this.spawnPopup(popup),
      isModalOpen: () => this.modalManager.isOpen(),
      onToast: (msg) => this.showToast(msg),
      onVipArrived: (vip) => {
        if (!vip.vipType) return;
        openVipChoiceModal({
          modalManager: this.modalManager,
          vipType: vip.vipType,
          vipCountInLobby: this.elevatorSystem.getVipQueue().length,
          maxVipLobby: MAX_VIP_QUEUE_SIZE,
          onUseNow: () => this.elevatorSystem.resolvePendingVip("use_now"),
          onKeepInLobby: () => this.elevatorSystem.resolvePendingVip("keep"),
        });
      },
      onVipDropConfirm: ({ vip, floorIndex, floorName }) => {
        if (!vip.vipType) return;
        openVipDropConfirmModal({
          modalManager: this.modalManager,
          vipType: vip.vipType,
          floorIndex,
          floorName,
          vipCountInLobby: this.elevatorSystem.getVipQueue().length,
          maxVipLobby: MAX_VIP_QUEUE_SIZE,
          onUseHere: () => this.elevatorSystem.resolveVipDropConfirm("use"),
          onKeepRiding: () => this.elevatorSystem.resolveVipDropConfirm("keep_riding"),
          onReturnToLobby: () => this.elevatorSystem.resolveVipDropConfirm("return_lobby"),
        });
      },
      onPassengerDelivered: ({ entity, floorIndex, movedInNeighbor }) => {
        if (movedInNeighbor && movedInNeighbor.homeFloorIndex === floorIndex) {
          // Permanent apartment resident walks directly out of the cab doorway and stays!
          this.syncNpcEntities();
          const residentNpc = this.npcEntities.get(movedInNeighbor.id);
          if (residentNpc) {
            residentNpc.startWalkingFromDoorway(-6, 48 + Math.random() * 96);
          }
          return;
        }
        // Visiting passenger or VIP walks onto the destination floor to browse before leaving
        entity.floorIndex = floorIndex;
        entity.startWalkingFromDoorway(-6, 44 + Math.random() * 100);
        this.floorVisitors.push({
          entity,
          floorIndex,
          phase: "browsing",
          browseRemainingSec: 8 + Math.random() * 5,
        });
      },
    });

    this.syncNpcEntities();
    this.cleanups.push(
      GameManager.getInstance().on("stateChanged", () => this.syncNpcEntities()),
    );

    // Z-order layer: Floating World Buttons (above Floor Interiors)
    this.cleanups.push(
      this.input.registerHitLayer("world_button", (pt) => {
        if (pointInRect(pt, this.addLevelRect)) {
          AudioManager.getInstance().playTap();
          AudioManager.getInstance().haptic(10);
          this.openBuildModal();
          return true;
        }
        return false;
      }),
    );

    // Z-order layer: Floor Interiors
    this.cleanups.push(
      this.input.registerHitLayer("floor", (pt) => {
        if (pt.y < TOP_HUD_HEIGHT || pt.y > VIEWPORT_H - BOTTOM_HUD_HEIGHT) return false;
        if (pt.x < SHAFT_WIDTH) return false;
        const gm = GameManager.getInstance();
        const worldY = this.camera.screenToWorldY(pt.y);
        const tappedIndex = -Math.floor(worldY / 68);
        const floor = gm.getFloor(tappedIndex);
        if (!floor) return false;

        AudioManager.getInstance().playTap();
        this.flashFloorIndex = floor.floorIndex;
        this.flashTimerSec = 0.22;

        if (floor.type === "residential" && floor.constructionRemainingSec <= 0) {
          this.openResidentialModal(floor.floorIndex);
          return true;
        }

        if (floor.type !== "cargo_bay" && floor.type !== "lobby") {
          openFloorRenameModal({
            modalManager: this.modalManager,
            floorIndex: floor.floorIndex,
            onRenamed: (newName) => this.showToast(`F${floor.floorIndex} - ${newName}`),
          });
          return true;
        }

        this.showToast(`F${floor.floorIndex} - ${floor.name}`);
        return true;
      }),
    );
  }

  public openResidentialModal(floorIndex: number, initialTab: "neighbors" | "decorate" = "neighbors"): void {
    openResidentialInspectModal({
      modalManager: this.modalManager,
      floorIndex,
      initialTab,
      onToast: (msg) => this.showToast(msg),
    });
  }

  public getElevatorSystem(): ElevatorSystem {
    return this.elevatorSystem;
  }

  public getNpcEntities(): ReadonlyMap<string, NPCEntity> {
    return this.npcEntities;
  }

  public getFloorVisitors(): ReadonlyArray<{ id: string; floorIndex: number; localX: number; phase: string }> {
    return this.floorVisitors.map((v) => ({
      id: v.entity.id,
      floorIndex: v.floorIndex,
      localX: Math.round(v.entity.localX),
      phase: v.phase,
    }));
  }

  public spawnPopup(popup: Omit<FloatingPopup, "ageSec">): void {
    this.popups.push({ ...popup, ageSec: 0 });
  }

  private syncNpcEntities(): void {
    const gm = GameManager.getInstance();
    const neighbors = gm.getState().neighbors;
    const liveIds = new Set<string>();

    for (const neighbor of neighbors) {
      liveIds.add(neighbor.id);

      // Assigned workers pace inside their built workplace; unemployed Neighbors pace at home
      let displayFloor = neighbor.homeFloorIndex;
      if (neighbor.workFloorIndex !== null) {
        const workFloor = gm.getFloor(neighbor.workFloorIndex);
        if (workFloor && workFloor.constructionRemainingSec <= 0) {
          displayFloor = neighbor.workFloorIndex;
        }
      }

      const existing = this.npcEntities.get(neighbor.id);
      if (existing) {
        existing.syncAppearance(neighbor.species, neighbor.hatId, displayFloor);
      } else {
        this.npcEntities.set(
          neighbor.id,
          new NPCEntity({
            id: neighbor.id,
            speciesKey: neighbor.species,
            hatId: neighbor.hatId,
            floorIndex: displayFloor,
          }),
        );
      }
    }

    for (const id of this.npcEntities.keys()) {
      if (!liveIds.has(id)) {
        this.npcEntities.delete(id);
      }
    }
  }

  public openBuildModal(): void {
    openAddLevelModal({
      modalManager: this.modalManager,
      onBuilt: (newFloor) => {
        this.camera.panToFloor(newFloor.floorIndex);
        this.flashFloorIndex = newFloor.floorIndex;
        this.flashTimerSec = 0.35;
        this.showToast(`F${newFloor.floorIndex} - ${newFloor.name}`);
      },
    });
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimerSec = 1.6;
  }

  public update(dtSec: number): void {
    if (this.flashTimerSec > 0) {
      this.flashTimerSec = Math.max(0, this.flashTimerSec - dtSec);
      if (this.flashTimerSec === 0) {
        this.flashFloorIndex = null;
      }
    }
    if (this.toastTimerSec > 0) {
      this.toastTimerSec = Math.max(0, this.toastTimerSec - dtSec);
      if (this.toastTimerSec === 0) {
        this.toastText = null;
      }
    }

    for (const npc of this.npcEntities.values()) {
      npc.updatePacing(dtSec);
    }

    // Update delivered floor visitors browsing before returning to the elevator doorway
    for (let i = this.floorVisitors.length - 1; i >= 0; i--) {
      const visitor = this.floorVisitors[i];
      if (visitor.phase === "browsing") {
        visitor.entity.updatePacing(dtSec);
        visitor.browseRemainingSec -= dtSec;
        if (visitor.browseRemainingSec <= 0) {
          visitor.phase = "leaving";
          visitor.entity.setWalkTarget(-12);
        }
      } else {
        const leaveSpeed = 16;
        visitor.entity.localX -= leaveSpeed * dtSec;
        visitor.entity.facingLeft = true;
        visitor.entity.advanceBounce(dtSec, true, leaveSpeed);
        if (visitor.entity.localX <= -10) {
          this.floorVisitors.splice(i, 1);
        }
      }
    }

    updateFloatingPopups(this.popups, dtSec);

    // Gentle periodic floating hearts on residential floors housing a Couple
    const gm = GameManager.getInstance();
    this.coupleHeartTimerSec -= dtSec;
    if (this.coupleHeartTimerSec <= 0) {
      this.coupleHeartTimerSec = gm.getState().settings.reducedMotion ? 5.5 : 3.2;
      for (const floor of gm.getState().floors) {
        if (!ResidentialFloor.isCoupleFloor(floor)) continue;
        const floorTopWorldY = Camera.getFloorTopWorldY(floor.floorIndex);
        this.spawnPopup({
          kind: "heart",
          x: SHAFT_WIDTH + 64 + Math.random() * 64,
          y: floorTopWorldY + 34,
          durationSec: 1.5,
          worldSpace: true,
        });
      }
    }

    if (!this.camera.isPaused()) {
      this.elevatorSystem.update(dtSec);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const gm = GameManager.getInstance();
    const state = gm.getState();
    const reducedMotion = state.settings.reducedMotion;
    const minFloor = gm.getMinFloorIndex();
    const maxFloor = gm.getMaxFloorIndex();

    ctx.imageSmoothingEnabled = false;

    // 1. Cozy sky / ground backdrop behind the tower
    const groundScreenY = this.camera.worldToScreenY(68);
    // Warm cozy daytime sky gradient above ground
    ctx.fillStyle = "#4d7bb5";
    ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);
    ctx.fillStyle = "#6ca0d9";
    ctx.fillRect(0, 0, VIEWPORT_W, Math.max(0, Math.min(VIEWPORT_H, groundScreenY - 130)));
    ctx.fillStyle = "#98ccf5";
    ctx.fillRect(0, Math.max(0, groundScreenY - 130), VIEWPORT_W, 80);

    // Subtle crisp pixel cloud tufts in the roof sky region
    const roofWorldY = Camera.getFloorTopWorldY(maxFloor);
    const roofScreenY = this.camera.worldToScreenY(roofWorldY);
    if (roofScreenY > TOP_HUD_HEIGHT) {
      ctx.fillStyle = "rgba(255,246,229,0.55)";
      const cloudY = Math.round(roofScreenY - ADD_LEVEL_HEADROOM + 26);
      ctx.fillRect(50, cloudY + 4, 24, 5);
      ctx.fillRect(56, cloudY, 12, 4);
      ctx.fillRect(156, cloudY + 12, 28, 5);
      ctx.fillRect(162, cloudY + 8, 16, 4);
    }

    // Dark warm earth below Floor 0
    if (groundScreenY < VIEWPORT_H) {
      ctx.fillStyle = "#1d2233";
      ctx.fillRect(0, Math.max(0, groundScreenY), VIEWPORT_W, VIEWPORT_H);
    }

    // 2. Render left 36px tileable elevator shaft covering all floors + ADD LEVEL headroom
    for (let idx = minFloor; idx <= maxFloor + 1; idx++) {
      const sy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(idx));
      this.floorRenderer.renderShaftSegment(ctx, idx, sy, idx <= maxFloor);
    }

    // 3. Render roof cornice cap above the highest built floor
    if (roofScreenY > -12 && roofScreenY < VIEWPORT_H + 12) {
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(SHAFT_WIDTH, roofScreenY - 4, 180, 4);
      ctx.fillStyle = "#4c4257";
      ctx.fillRect(SHAFT_WIDTH, roofScreenY - 3, 180, 2);
      ctx.fillStyle = "#746a7d";
      ctx.fillRect(SHAFT_WIDTH, roofScreenY - 3, 180, 1);
    }

    // 4. Render all visible floors (zero gap at x = 36, culled outside [-68, 384+68])
    const sortedFloors = [...state.floors].sort((a, b) => a.floorIndex - b.floorIndex);
    const builtVisibleFloors = new Map<number, number>();
    const allVisibleFloors = new Map<number, number>();
    for (const floor of sortedFloors) {
      const sy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(floor.floorIndex));
      this.floorRenderer.renderFloor(ctx, floor, sy, this.flashFloorIndex === floor.floorIndex);
      if (this.floorRenderer.isVisible(sy)) {
        allVisibleFloors.set(floor.floorIndex, sy);
        if (floor.constructionRemainingSec <= 0) {
          builtVisibleFloors.set(floor.floorIndex, sy);
        }
      }
    }

    // 5. Render pacing animal Neighbors & delivered visitors strictly clipped to room interiors (never in shaft)
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHAFT_WIDTH, 0, FLOOR_WIDTH, VIEWPORT_H);
    ctx.clip();

    for (const npc of this.npcEntities.values()) {
      const floorSy = builtVisibleFloors.get(npc.floorIndex);
      if (floorSy === undefined) continue;
      npc.renderOnFloor(ctx, this.assets, floorSy, reducedMotion);
    }

    // 5b. Render delivered visitors/VIPs visibly walking & browsing on destination floors
    for (const visitor of this.floorVisitors) {
      const floorSy = allVisibleFloors.get(visitor.floorIndex);
      if (floorSy === undefined) continue;
      visitor.entity.renderOnFloor(ctx, this.assets, floorSy, reducedMotion);
    }

    ctx.restore();

    // 6. Render waiting Lobby VIPs, 30x46px cab + sliding doors, and riding passenger
    this.elevatorSystem.renderWorld(ctx, reducedMotion);

    // 7. Floating Gold ADD LEVEL Button (pinned at top-center like 5888/5889.png)
    this.renderAddLevelButton(ctx, gm.getBuiltFloorCount());

    // 8. Beveled Up/Down elevator controls (hidden until cab or alert button tapped)
    this.elevatorSystem.renderControls(ctx);

    // 9. Compact Elevator Alert Action-Tray button (above bottom HUD bar when passenger aboard)
    this.elevatorSystem.renderAlertButton(ctx);

    // 10. Floating world/screen popups (heart_pink, +Coins, -1 MIN!)
    renderFloatingPopups(
      ctx,
      this.assets,
      this.popups,
      (worldY) => this.camera.worldToScreenY(worldY),
      reducedMotion,
    );

    // 11. Lightweight HUD shell bars (Top 20px / Bottom 24px — full Action Tray in Step 9A)
    this.renderHudShell(ctx);

    // 11. Subtle transient tap feedback toast
    if (this.toastText && this.toastTimerSec > 0) {
      const tw = Math.min(180, this.assets.measurePixelText(this.toastText) + 14);
      const th = 16;
      const tx = Math.round((VIEWPORT_W - tw) / 2);
      const ty = VIEWPORT_H - BOTTOM_HUD_HEIGHT - 22;
      this.assets.drawNineSlice(ctx, "panel_hud_bar", tx, ty, tw, th, 4);
      this.assets.drawPixelText(ctx, this.toastText, tx + tw / 2, ty + th / 2 + 1, PALETTE.goldHighlight, {
        align: "center",
        baseline: "middle",
        maxWidth: tw - 8,
      });
    }
  }

  private renderAddLevelButton(ctx: CanvasRenderingContext2D, builtFloorCount: number): void {
    const r = this.addLevelRect;
    const costStr = BigNumber.floorCost(builtFloorCount).toFormattedString();

    this.assets.drawNineSlice(ctx, "btn_gold_frame", r.x, r.y, r.w, r.h, 4);
    this.assets.drawSprite(ctx, "building", r.x + 8, r.y + 9, 12, 12);

    // Crisp "+" micro badge beside building icon
    ctx.fillStyle = PALETTE.emeraldButton;
    ctx.fillRect(r.x + 17, r.y + 6, 7, 7);
    ctx.fillStyle = "#fff6e5";
    ctx.fillRect(r.x + 20, r.y + 7, 1, 5);
    ctx.fillRect(r.x + 18, r.y + 9, 5, 1);

    this.assets.drawPixelText(ctx, t("hud.add_level"), r.x + 30, r.y + 6, "#fff6e5", {
      shadowColor: PALETTE.inkOutline,
      maxWidth: r.w - 36,
    });
    this.assets.drawSprite(ctx, "coin", r.x + 29, r.y + 15, 12, 12);
    this.assets.drawPixelText(ctx, costStr, r.x + 44, r.y + 21, PALETTE.goldHighlight, {
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });
  }

  private renderHudShell(ctx: CanvasRenderingContext2D): void {
    const gm = GameManager.getInstance();
    const state = gm.getState();

    // Top HUD Bar (y: 0..20)
    this.assets.drawNineSlice(ctx, "panel_hud_bar", 0, 0, VIEWPORT_W, TOP_HUD_HEIGHT, 4);
    this.assets.drawSprite(ctx, "person", 5, 4, 12, 12);
    this.assets.drawPixelText(ctx, String(state.neighbors.length), 19, 10, "#fff6e5", {
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });

    this.assets.drawPixelText(ctx, t("app.title").toUpperCase(), VIEWPORT_W / 2, 10, PALETTE.goldHighlight, {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });

    const floorCountStr = String(gm.getBuiltFloorCount());
    this.assets.drawPixelText(ctx, floorCountStr, VIEWPORT_W - 19, 10, "#fff6e5", {
      align: "right",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });
    this.assets.drawSprite(ctx, "building", VIEWPORT_W - 17, 4, 12, 12);

    // Bottom HUD Bar (y: 360..384)
    const by = VIEWPORT_H - BOTTOM_HUD_HEIGHT;
    this.assets.drawNineSlice(ctx, "panel_hud_bar", 0, by, VIEWPORT_W, BOTTOM_HUD_HEIGHT, 4);

    // Coins pill
    this.assets.drawSprite(ctx, "coin", 6, by + 6, 12, 12);
    this.assets.drawPixelText(ctx, gm.getCoins().toFormattedString(), 20, by + 12, PALETTE.goldHighlight, {
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });

    // Crystals pill
    this.assets.drawSprite(ctx, "crystal", 84, by + 6, 12, 12);
    this.assets.drawPixelText(ctx, String(gm.getCrystals()), 98, by + 12, "#9ed4ff", {
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });

    // Right version badge (MENU button wired in Step 9A/9B)
    this.assets.drawPixelText(ctx, APP_VERSION.toUpperCase(), VIEWPORT_W - 8, by + 12, "#7ed1c8", {
      align: "right",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });
  }

  public destroy(): void {
    this.elevatorSystem.destroy();
    this.npcEntities.clear();
    this.floorVisitors.length = 0;
    this.popups.length = 0;
    for (const off of this.cleanups) off();
    this.cleanups.length = 0;
  }
}
