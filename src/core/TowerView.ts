import {
  BOTTOM_HUD_HEIGHT,
  FLOOR_WIDTH,
  NPC_FOOT_Y,
  PALETTE,
  SHAFT_WIDTH,
  TOP_HUD_HEIGHT,
  VIEWPORT_H,
  VIEWPORT_W,
} from "../config/ThemeConstants";
import { DECOR_ANCHORS } from "../config/CosmeticCatalog";
import type { AssetLoader } from "../engine/AssetLoader";
import { Camera } from "../engine/Camera";
import type { LogicalPoint } from "../engine/CanvasStage";
import type { InputManager } from "../engine/InputManager";
import {
  getHeadTopOffset,
  NPCEntity,
  renderFloatingPopups,
  updateFloatingPopups,
  type FloatingPopup,
} from "../entities/NPCEntity";
import { CommercialFloor } from "../floors/CommercialFloor";
import { FloorRenderer } from "../floors/FloorRenderer";
import { CleanMinigame } from "../minigames/CleanMinigame";
import {
  getMinigameIdForCategory,
  type ActiveMinigame,
  type MinigameResult,
} from "../minigames/MinigameTypes";
import { PourMinigame } from "../minigames/PourMinigame";
import { SortMinigame } from "../minigames/SortMinigame";
import { BigNumber } from "../models/BigNumber";
import { ALL_SPECIES, type CommercialCategory } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { consumeGuestFromUrl } from "../systems/GuestCodeSystem";
import { t } from "../systems/I18n";
import { SkyWeatherSystem } from "../systems/SkyWeatherSystem";
import { getActiveSynergyLinks } from "../systems/SynergySystem";
import { openAddLevelModal } from "../ui/AddLevelModal";
import { openCommercialInspectModal } from "../ui/CommercialInspectModal";
import { COZY_PALETTE, drawParchmentPanel } from "../ui/CozyCanvasUI";
import { openFloorRenameModal } from "../ui/FloorRenameModal";
import { HUDRenderer } from "../ui/HUDRenderer";
import { openMainMenuGrid } from "../ui/MainMenuGrid";
import { openNeighborDirectoryModal } from "../ui/NeighborDirectoryModal";
import { openNeighborProfileModal } from "../ui/NeighborProfileModal";
import { openPhotoBoothModal } from "../ui/PhotoBoothModal";
import type { ModalManager } from "../ui/ModalManager";
import { openMoveLevelModal } from "../ui/MoveLevelModal";
import { openNewsFlashModal } from "../ui/NewsFlashModal";
import { openProblemBubbleModal } from "../ui/ProblemBubbleModal";
import {
  HOTSPRING_HARMONY_INTERVAL_SEC,
  SUBWAY_RUSH_INTERVAL_SEC,
  SUBWAY_RUSH_WAVE_COUNT,
} from "../systems/SubLevelSystem";
import { openResidentialInspectModal } from "../ui/ResidentialInspectModal";
import { openRooftopModal } from "../ui/RooftopModal";
import { openStoreSubMenu } from "../ui/StoreSubMenu";
import { TutorialOverlay, type TutorialTargetContext } from "../ui/TutorialOverlay";
import { openVipChoiceModal, openVipDropConfirmModal } from "../ui/VipChoiceModal";
import { ElevatorSystem, MAX_VIP_QUEUE_SIZE } from "./ElevatorSystem";
import { RooftopView } from "./RooftopView";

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

interface AmbientCustomer {
  entity: NPCEntity;
  floorIndex: number;
  phase: "entering" | "buying" | "leaving";
  buyWaitSec: number;
}

/**
 * Coordinates rendering and hit-testing for the vertical tower cross-section,
 * left 36px shaft, pacing animal Neighbors, delivered floor visitors, ambient
 * shoppers, manual ElevatorSystem, floating gold ADD LEVEL button, popups,
 * active restocking minigames (top Z-order), and lightweight HUD shell.
 */
export class TowerView {
  private readonly assets: AssetLoader;
  private readonly camera: Camera;
  private readonly input: InputManager;
  private readonly modalManager: ModalManager;
  private readonly floorRenderer: FloorRenderer;
  private readonly elevatorSystem: ElevatorSystem;
  private readonly rooftopView: RooftopView;
  private readonly hud: HUDRenderer;
  private readonly tutorial: TutorialOverlay;
  private readonly npcEntities = new Map<string, NPCEntity>();
  private readonly floorVisitors: FloorVisitor[] = [];
  private readonly ambientCustomers: AmbientCustomer[] = [];
  private readonly popups: FloatingPopup[] = [];
  private readonly cleanups: Array<() => void> = [];

  private activeMinigame: ActiveMinigame | null = null;
  private onMinigameActiveChange: ((active: boolean) => void) | null = null;
  private lastRenderCtx: CanvasRenderingContext2D | null = null;
  private bountyTimerSec = 180 + Math.random() * 120; // 3-5 min
  private bountyPulseSec = 0;
  private problemBubbleTimerSec = 60 + Math.random() * 60; // Step 13B: 60-120s (max 2 active, zero penalty)
  private bubblePulseSec = 0;
  private subwayRushTimerSec = SUBWAY_RUSH_INTERVAL_SEC;
  private hotSpringTimerSec = HOTSPRING_HARMONY_INTERVAL_SEC;
  private subAmbientSec = 0;

  private flashFloorIndex: number | null = null;
  private flashTimerSec = 0;
  private toastText: string | null = null;
  private toastTimerSec = 0;
  private toastRect: Rect | null = null;
  private coupleHeartTimerSec = 2.5;
  private ambientShopTimerSec = 4.5;
  private ambientSeq = 1;
  private newsFlashTimerSec = 480; // ~8 min active play between automatic broadcasts
  private newsMilestonePending = false;
  private lastBuiltMilestone = 0;
  private lastTutorialStep = -1;
  private tutorialVipSpawned = false;
  /** Step 16: Per-apartment companion follower state (trails at 0.5x walk speed, hops for Coins/Crystals). */
  private readonly companionStates = new Map<
    number,
    { localX: number; flipX: boolean; animSec: number; pickupTimerSec: number; hopSec: number }
  >();

  // World-space floating ADD LEVEL button sits above the Living Rooftop Terrace (see getAddLevelButtonRect)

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
    this.rooftopView = new RooftopView(assets);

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
      onLevelMoverRelocate: (sourceFloorIndex) => {
        openMoveLevelModal({
          modalManager: this.modalManager,
          sourceFloorIndex,
          onMoved: ({ targetIndex, floorName, targetName }) => {
            this.camera.panToFloor(targetIndex);
            this.flashFloorIndex = targetIndex;
            this.flashTimerSec = 0.55;
            this.syncNpcEntities();
            this.elevatorSystem.finishLevelMoverRelocation(targetIndex, floorName, targetName);
          },
          onCancel: () => {
            this.elevatorSystem.cancelLevelMoverRelocation();
          },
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

    this.hud = new HUDRenderer(assets, {
      onPanToFloor: (floorIndex) => this.camera.panToFloor(floorIndex),
      onOpenCommercial: (floorIndex) => this.openCommercialModal(floorIndex),
      onStartRestock: (floorIndex, tier) => this.startRestockMinigame(floorIndex, tier),
      onToggleElevatorControls: () => this.elevatorSystem.toggleControlsFromHud(),
      onBoardVip: () => {
        if (!this.elevatorSystem.boardVip(0)) {
          this.showToast(t("hud.arrivals_pan"));
        }
      },
      onOpenMenu: () => {
        AudioManager.getInstance().playTap();
        openMainMenuGrid({
          modalManager: this.modalManager,
          onPanToFloor: (fi) => this.camera.panToFloor(fi),
          onPanToRooftop: () => this.camera.panToRooftop(),
          onOpenResidential: (fi) => this.openResidentialModal(fi),
          onOpenCommercial: (fi) => this.openCommercialModal(fi),
          onSpawnVip: () => {
            if (this.elevatorSystem.getVipQueue().length >= MAX_VIP_QUEUE_SIZE) {
              return false;
            }
            return this.elevatorSystem.spawnPassenger(true) !== null;
          },
          onSpawnVipType: (vipType) => {
            if (this.elevatorSystem.getVipQueue().length >= MAX_VIP_QUEUE_SIZE) {
              return false;
            }
            return this.elevatorSystem.spawnPassenger(true, vipType) !== null;
          },
          isElevatorRideActive: () => this.elevatorSystem.isRideActive(),
          onCycleSkyWeather: () => {
            const next = SkyWeatherSystem.getInstance().cycleSkyWeather();
            this.showToast(
              t("weather.cycle_toast", {
                sky: t(`sky.${next.sky}` as Parameters<typeof t>[0]),
                weather: t(`weather.${next.weather}` as Parameters<typeof t>[0]),
              }),
            );
          },
          onTriggerNewsFlash: () => {
            openNewsFlashModal({ modalManager: this.modalManager });
          },
          onSpawnProblemBubble: (kind) => {
            const spawned = GameManager.getInstance().spawnProblemBubble(kind, true);
            if (spawned) {
              this.camera.panToFloor(spawned.floorIndex);
              this.showToast(
                t("bubble.spawned_toast", {
                  kind: t(`bubble.${kind}.title` as Parameters<typeof t>[0]),
                  floor: spawned.floorIndex,
                }),
              );
            } else {
              AudioManager.getInstance().playError();
              this.showToast(t("bubble.spawn_unavailable"));
            }
          },
          onToast: (msg) => this.showToast(msg),
        });
      },
      onOpenStore: () => {
        AudioManager.getInstance().playTap();
        openStoreSubMenu({
          modalManager: this.modalManager,
          onSpawnVip: () => {
            if (this.elevatorSystem.getVipQueue().length >= MAX_VIP_QUEUE_SIZE) {
              return false;
            }
            return this.elevatorSystem.spawnPassenger(true) !== null;
          },
          onOpenDailyGift: () => {
            openMainMenuGrid({
              modalManager: this.modalManager,
              initialView: "daily_gift",
              onPanToFloor: (fi) => this.camera.panToFloor(fi),
              onPanToRooftop: () => this.camera.panToRooftop(),
              onOpenResidential: (fi) => this.openResidentialModal(fi),
              onOpenCommercial: (fi) => this.openCommercialModal(fi),
              onToast: (msg) => this.showToast(msg),
            });
          },
          onToast: (msg) => this.showToast(msg),
        });
      },
      onOpenDailyGift: () => {
        AudioManager.getInstance().playTap();
        openMainMenuGrid({
          modalManager: this.modalManager,
          initialView: "daily_gift",
          onPanToFloor: (fi) => this.camera.panToFloor(fi),
          onPanToRooftop: () => this.camera.panToRooftop(),
          onOpenResidential: (fi) => this.openResidentialModal(fi),
          onOpenCommercial: (fi) => this.openCommercialModal(fi),
          onToast: (msg) => this.showToast(msg),
        });
      },
      onOpenNeighborDirectory: () => {
        AudioManager.getInstance().playTap();
        openNeighborDirectoryModal({
          modalManager: this.modalManager,
          onPanToFloor: (fi) => this.camera.panToFloor(fi),
          onOpenApartment: (fi) => this.openResidentialModal(fi),
          onOpenWorkplace: (fi) => this.openCommercialModal(fi),
        });
      },
      onOpenPhotoHub: () => {
        AudioManager.getInstance().playTap();
        openPhotoBoothModal({
          modalManager: this.modalManager,
          assets: this.assets,
          onSpawnTourist: (guest) => {
            this.elevatorSystem.spawnTouristGuest(guest);
          },
          onPanToLobby: () => this.camera.panToFloor(0),
          onToast: (msg) => this.showToast(msg),
        });
      },
      onMissionPortraitTap: () => {
        AudioManager.getInstance().playTap();
        const gm = GameManager.getInstance();
        const bounty = gm.getActiveBountyTarget();
        if (bounty) {
          const theme = t(`bounty.theme.${gm.getSeekEventTheme()}`);
          this.showToast(t("bounty.offer", { theme, name: bounty.name }));
          return;
        }
        const m = gm.getState().missions[0];
        if (m) {
          this.showToast(
            m.completed && !m.claimed
              ? t("hud.mission_ready")
              : `${t(m.titleKey as Parameters<typeof t>[0])} (${m.progress}/${m.targetCount})`,
          );
        } else {
          this.showToast(t("hud.arrivals_pan"));
        }
      },
      onToast: (msg) => this.showToast(msg),
    });
    this.tutorial = new TutorialOverlay(assets);
    // Step 17: Seed the current local-clock seasonal festival post on the Tower Bulletin
    GameManager.getInstance().ensureSeasonalBulletinPost(SkyWeatherSystem.getInstance().getSeason());
    // Step 18: Consume any validated ?guest=<payload> Tourist invite from the URL on boot
    const urlGuest = consumeGuestFromUrl();
    if (urlGuest) {
      this.elevatorSystem.spawnTouristGuest(urlGuest);
      this.camera.panToFloor(0);
    }

    // Protect fixed HUD bars (including bottom-right MENU) from canvas drag/elevator hijacking
    this.input.setHudRectChecker(
      (pt) => pt.y < TOP_HUD_HEIGHT || pt.y >= VIEWPORT_H - BOTTOM_HUD_HEIGHT,
    );

    this.syncNpcEntities();
    this.cleanups.push(
      GameManager.getInstance().on("stateChanged", () => {
        this.syncNpcEntities();
        GameManager.getInstance().evaluateTutorialProgress();
      }),
      GameManager.getInstance().on("floorCompleted", () => {
        this.camera.shake(2, 0.16);
      }),
      GameManager.getInstance().on("neighborFed", (outcome) => {
        const npc = this.npcEntities.get(outcome.neighborId);
        if (!npc) return;
        const popX = SHAFT_WIDTH + npc.localX;
        const popY = Camera.getFloorTopWorldY(npc.floorIndex) + 18;
        if (outcome.tier === "favorite") {
          npc.triggerRainbowCelebration(2.0);
          this.camera.shake(1.5, 0.14);
          this.spawnPopup({
            kind: "text",
            x: popX,
            y: popY,
            text: outcome.levelsGained > 0 ? `★ +${outcome.levelsGained} LV!` : "★ YUM!",
            color: PALETTE.goldHighlight,
            durationSec: 2.0,
            worldSpace: true,
          });
        } else if (outcome.tier === "like") {
          this.spawnPopup({
            kind: "heart",
            x: popX,
            y: popY + 4,
            durationSec: 1.2,
            worldSpace: true,
          });
          this.spawnPopup({
            kind: "text",
            x: popX,
            y: popY - 6,
            text: outcome.levelsGained > 0 ? `LV UP!` : `+${outcome.xpGained} XP`,
            color: "#b4db8c",
            durationSec: 1.5,
            worldSpace: true,
          });
        } else {
          npc.triggerFunnyWobble(1.4, outcome.tier === "worst");
          this.spawnPopup({
            kind: "text",
            x: popX,
            y: popY,
            text: outcome.tier === "worst" ? "BLEH!" : "HMM?",
            color: "#f5a95d",
            durationSec: 1.4,
            worldSpace: true,
          });
        }
      }),
    );

    // Z-order layer: HUD, Photo Mode 1-tap snap, toast tap-to-dismiss, Action Tray & Tutorial SKIP
    this.cleanups.push(
      this.input.registerHitLayer("hud", (pt) => {
        if (this.toastText && this.toastTimerSec > 0 && this.toastRect && pointInRect(pt, this.toastRect)) {
          this.toastText = null;
          this.toastTimerSec = 0;
          this.toastRect = null;
          AudioManager.getInstance().playTap();
          return true;
        }
        // Step 14.5: Let TutorialOverlay gate taps outside the live spotlight cutout
        if (!this.hud.isPhotoMode() && this.activeMinigame === null) {
          if (
            this.tutorial.handleTap(
              pt,
              this.getTutorialTargetContext(),
              this.isTutorialDimSuppressed(),
            )
          ) {
            return true;
          }
        }
        return this.hud.handleTap(pt, this.elevatorSystem, () => this.snapAndExitPhotoMode());
      }),
    );

    // Z-order layer: Floating World Buttons (above Floor Interiors)
    this.cleanups.push(
      this.input.registerHitLayer("world_button", (pt) => {
        if (pointInRect(pt, this.getAddLevelButtonRect())) {
          AudioManager.getInstance().playTap();
          AudioManager.getInstance().haptic(10);
          this.openBuildModal();
          return true;
        }

        // Step 14: Living Rooftop Terrace tap -> open RooftopModal
        const gmTop = GameManager.getInstance();
        const roofTopSy = this.camera.worldToScreenY(
          Camera.getFloorTopWorldY(gmTop.getMaxFloorIndex() + 1),
        );
        if (this.rooftopView.hitTest(pt, roofTopSy)) {
          AudioManager.getInstance().playTap();
          AudioManager.getInstance().haptic(10);
          openRooftopModal({
            modalManager: this.modalManager,
            strollerNames: this.rooftopView.getStrollerNames(),
            onToast: (msg) => this.showToast(msg),
          });
          return true;
        }

        // Step 14: EXCAVATE SUB-LEVEL plaque below getMinFloorIndex()
        const nextSub = gmTop.getNextExcavateSubLevel();
        if (nextSub) {
          const excRect = this.getExcavateButtonRect(gmTop.getMinFloorIndex());
          if (pointInRect(pt, excRect)) {
            const unlocked = gmTop.excavateNextSubLevel();
            if (unlocked) {
              AudioManager.getInstance().playPerfect();
              AudioManager.getInstance().haptic(18);
              this.camera.shake(3, 0.24);
              this.camera.panToFloor(unlocked.floorIndex);
              this.showToast(
                t("sublevel.unlocked_toast", {
                  floor: unlocked.floorIndex,
                  name: unlocked.name,
                }),
              );
            } else {
              AudioManager.getInstance().playError();
              this.showToast(t("res.not_enough_coins", { cost: nextSub.costCoins }));
            }
            return true;
          }
        }

        // Step 13B: Check floating 12x12 bobbing Problem Bubbles above Residential headers
        const gm = gmTop;
        const activeBubbles = gm.getActiveProblemBubbles();
        const perFloorCount = new Map<number, number>();
        const reducedMotion = gm.getState().settings.reducedMotion;
        for (const b of activeBubbles) {
          const sy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(b.floorIndex));
          if (!this.floorRenderer.isVisible(sy)) continue;
          const slotIdx = perFloorCount.get(b.floorIndex) ?? 0;
          perFloorCount.set(b.floorIndex, slotIdx + 1);
          const bob = reducedMotion ? 0 : Math.round(Math.sin(this.bubblePulseSec * 4.2 + slotIdx * 1.3) * 1.5);
          // Generous 18x18 touch hit area centered on the 12x12 bobbing sprite
          const hitRect: Rect = {
            x: SHAFT_WIDTH + FLOOR_WIDTH - 16 - slotIdx * 15 - 3,
            y: Math.round(sy - 5 + bob) - 3,
            w: 18,
            h: 18,
          };
          if (pointInRect(pt, hitRect)) {
            AudioManager.getInstance().playTap();
            AudioManager.getInstance().haptic(10);
            openProblemBubbleModal({
              modalManager: this.modalManager,
              bubble: b,
              onToast: (msg) => this.showToast(msg),
              onMovedInTogether: (fi) => {
                this.camera.panToFloor(fi);
                this.flashFloorIndex = fi;
                this.flashTimerSec = 0.55;
                this.syncNpcEntities();
              },
            });
            return true;
          }
        }

        // Check visible scaffolding HURRY buttons & commercial yellow action buttons
        for (const floor of gm.getState().floors) {
          const sy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(floor.floorIndex));
          if (!this.floorRenderer.isVisible(sy)) continue;

          if (floor.constructionRemainingSec > 0) {
            const hr = CommercialFloor.getHurryButtonRect(sy);
            if (pointInRect(pt, hr)) {
              const cost = GameManager.getHurryCrystalCost(floor.constructionRemainingSec);
              if (gm.hurryConstruction(floor.floorIndex)) {
                AudioManager.getInstance().playPerfect();
                AudioManager.getInstance().haptic(14);
                this.showToast(`F${floor.floorIndex} - ${floor.name}`);
              } else {
                AudioManager.getInstance().playError();
                this.showToast(t("com.need_crystals", { cost }));
              }
              return true;
            }
          } else if (gm.isCommercialFloor(floor)) {
            const actionType = CommercialFloor.getActionType(floor);
            if (!actionType) continue;
            const ar = CommercialFloor.getActionButtonRect(sy);
            if (pointInRect(pt, ar)) {
              AudioManager.getInstance().playTap();
              AudioManager.getInstance().haptic(10);
              if (actionType === "stock") {
                const emptyIdx = floor.stockTiers.findIndex(
                  (st, i) => gm.isTierUnlocked(floor, i as 0 | 1 | 2) && st.currentQuantity <= 0 && !st.restocking,
                );
                if (emptyIdx >= 0) {
                  this.startRestockMinigame(floor.floorIndex, floor.stockTiers[emptyIdx].tier);
                  return true;
                }
              }
              this.openCommercialModal(floor.floorIndex);
              return true;
            }
          }
        }
        return false;
      }),
    );

    // Z-order layer: Floor Interiors & Seek-and-Find Event target taps
    this.cleanups.push(
      this.input.registerHitLayer("floor", (pt) => {
        if (pt.y < TOP_HUD_HEIGHT || pt.y > VIEWPORT_H - BOTTOM_HUD_HEIGHT) return false;
        if (pt.x < SHAFT_WIDTH) return false;
        const gm = GameManager.getInstance();

        // Check Seek-and-Find event target hit before opening floor inspect modal
        const bountyTarget = gm.getActiveBountyTarget();
        if (bountyTarget) {
          const npc = this.npcEntities.get(bountyTarget.id);
          if (npc) {
            const floorSy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(npc.floorIndex));
            const footX = SHAFT_WIDTH + npc.localX;
            const footY = floorSy + NPC_FOOT_Y;
            if (Math.abs(pt.x - footX) <= 16 && pt.y >= footY - 40 && pt.y <= footY + 6) {
              const theme = t(`bounty.theme.${gm.getSeekEventTheme()}`);
              const claimed = gm.claimSeekBounty(bountyTarget.id);
              if (claimed) {
                AudioManager.getInstance().playPerfect();
                AudioManager.getInstance().haptic(18);
                this.spawnPopup({
                  kind: "text",
                  x: footX,
                  y: Camera.getFloorTopWorldY(npc.floorIndex) + 28,
                  text: "+1C!",
                  color: PALETTE.goldHighlight,
                  durationSec: 1.4,
                  worldSpace: true,
                });
                this.showToast(t("bounty.claimed", { theme, name: claimed.name }));
                this.bountyTimerSec = 180 + Math.random() * 120;
                return true;
              }
            }
          }
        }

        const worldY = this.camera.screenToWorldY(pt.y);
        const tappedIndex = -Math.floor(worldY / 68);
        const floor = gm.getFloor(tappedIndex);
        if (!floor) return false;

        // Step 15B: Hit-test active Neighbor sprites inside the tapped floor (comfortable mobile hitbox)
        if (floor.constructionRemainingSec <= 0) {
          for (const npc of this.npcEntities.values()) {
            if (npc.floorIndex !== floor.floorIndex) continue;
            const floorSy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(npc.floorIndex));
            const footX = SHAFT_WIDTH + npc.localX;
            const footY = floorSy + NPC_FOOT_Y;
            if (Math.abs(pt.x - footX) <= 13 && pt.y >= footY - 26 && pt.y <= footY + 4) {
              AudioManager.getInstance().playTap();
              AudioManager.getInstance().haptic(8);
              openNeighborProfileModal({
                modalManager: this.modalManager,
                neighborId: npc.id,
                onPanToFloor: (fi) => this.camera.panToFloor(fi),
                onOpenApartment: (fi) => this.openResidentialModal(fi),
                onOpenWorkplace: (fi) => this.openCommercialModal(fi),
                onShareNeighbor: (nid) => {
                  openPhotoBoothModal({
                    modalManager: this.modalManager,
                    assets: this.assets,
                    initialTab: "tourist",
                    initialNeighborId: nid,
                    onSpawnTourist: (guest) => this.elevatorSystem.spawnTouristGuest(guest),
                    onPanToLobby: () => this.camera.panToFloor(0),
                    onToast: (msg) => this.showToast(msg),
                  });
                },
              });
              return true;
            }
          }

          // Step 17: Tapping any equipped record_player prop cycles Tower Radio station!
          if (floor.type === "residential" && floor.decor.accent === "record_player") {
            const floorSy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(floor.floorIndex));
            const roomY = floorSy + 14;
            const rpX = SHAFT_WIDTH + DECOR_ANCHORS.accent.x;
            const rpBottomY = roomY + DECOR_ANCHORS.accent.y;
            if (Math.abs(pt.x - rpX) <= 13 && pt.y >= rpBottomY - 30 && pt.y <= rpBottomY + 4) {
              const nextStation = AudioManager.getInstance().cycleRadioStation();
              gm.updateSettings({ radioStation: nextStation });
              AudioManager.getInstance().playDing();
              AudioManager.getInstance().haptic(10);
              const stationLabel = t(`radio.${nextStation}`);
              this.spawnPopup({
                kind: "text",
                x: rpX,
                y: Camera.getFloorTopWorldY(floor.floorIndex) + 14 + DECOR_ANCHORS.accent.y - 24,
                text: "♪",
                color: PALETTE.goldHighlight,
                durationSec: 1.5,
                worldSpace: true,
              });
              this.showToast(t("radio.now_playing", { station: stationLabel }));
              return true;
            }
          }
        }

        AudioManager.getInstance().playTap();
        this.flashFloorIndex = floor.floorIndex;
        this.flashTimerSec = 0.22;

        if (floor.floorIndex === -5) {
          gm.notifySubLevelOrVipTried();
          const claim = gm.claimVaultDaily();
          if (claim) {
            AudioManager.getInstance().playPerfect();
            AudioManager.getInstance().haptic(18);
            const bonusText =
              claim.bonusKind === "pocket_item"
                ? t("sublevel.vault_bonus_item", { name: claim.neighborName ?? "" })
                : claim.bonusKind === "hat"
                  ? t("sublevel.vault_bonus_hat")
                  : claim.bonusKind === "decor"
                    ? t("sublevel.vault_bonus_decor")
                    : t("sublevel.vault_bonus_fallback");
            this.showToast(
              t("sublevel.vault_claimed", {
                crystals: claim.crystals,
                bonus: bonusText,
              }),
            );
          } else {
            this.showToast(t("sublevel.vault_already"));
          }
          return true;
        }
        if (floor.floorIndex < -1) {
          gm.notifySubLevelOrVipTried();
          const key =
            floor.floorIndex === -2
              ? "sublevel.subway.desc"
              : floor.floorIndex === -3
                ? "sublevel.hotspring.desc"
                : "sublevel.jazz.desc";
          this.showToast(`${floor.name}: ${t(key as Parameters<typeof t>[0])}`);
          return true;
        }
        if (floor.type === "cargo_bay") {
          gm.notifySubLevelOrVipTried();
          this.showToast(`${floor.name}: ${t("sublevel.jump_tag")}`);
          return true;
        }

        if (floor.type === "residential" && floor.constructionRemainingSec <= 0) {
          this.openResidentialModal(floor.floorIndex);
          return true;
        }

        if (gm.isCommercialFloor(floor) && floor.constructionRemainingSec <= 0) {
          this.openCommercialModal(floor.floorIndex);
          return true;
        }

        if (floor.type !== "lobby") {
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

  public getHud(): HUDRenderer {
    return this.hud;
  }

  public getTutorial(): TutorialOverlay {
    return this.tutorial;
  }

  public snapAndExitPhotoMode(triggerDownload = true): {
    width: number;
    height: number;
    filename: string;
    dataUrl: string;
  } | null {
    this.hud.setPhotoMode(false);
    if (!this.lastRenderCtx) return null;
    // Render a pristine HUD-free frame strictly for the 4x photo export
    this.hud.setPhotoMode(true);
    this.render(this.lastRenderCtx);
    const result = this.hud.exportPhotoPng(this.lastRenderCtx.canvas, triggerDownload);
    this.hud.setPhotoMode(false);
    AudioManager.getInstance().playPerfect();
    this.showToast(t("hud.photo_saved"));
    return result;
  }

  public setMinigameActiveHook(fn: (active: boolean) => void): void {
    this.onMinigameActiveChange = fn;
  }

  public isMinigameActive(): boolean {
    return this.activeMinigame !== null;
  }

  public getActiveMinigameTarget(): { floorIndex: number; tier: number } | null {
    if (!this.activeMinigame) return null;
    return {
      floorIndex: this.activeMinigame.floorIndex,
      tier: this.activeMinigame.tier,
    };
  }

  public getActiveMinigameDebugState(): Record<string, unknown> | null {
    return this.activeMinigame ? this.activeMinigame.getDebugState() : null;
  }

  public startRestockMinigame(floorIndex: number, tier: 1 | 2 | 3): boolean {
    if (this.activeMinigame) return false;
    const gm = GameManager.getInstance();
    const floor = gm.getFloor(floorIndex);
    if (!floor || !gm.isCommercialFloor(floor) || floor.constructionRemainingSec > 0) {
      return false;
    }
    const idx = (tier - 1) as 0 | 1 | 2;
    const stockTier = floor.stockTiers[idx];
    if (!stockTier || stockTier.currentQuantity > 0 || stockTier.restocking) return false;
    if (!gm.isTierUnlocked(floor, idx)) return false;
    if (!gm.spendCoins(stockTier.restockCost)) {
      AudioManager.getInstance().playError();
      this.showToast(t("res.not_enough_coins", { cost: stockTier.restockCost }));
      return false;
    }

    const mgId = getMinigameIdForCategory(floor.type as CommercialCategory);
    const init = {
      floorIndex: floor.floorIndex,
      floorName: floor.name,
      tier: stockTier.tier,
      tierName: stockTier.name,
      reducedMotion: gm.getState().settings.reducedMotion,
      onFinish: (result: MinigameResult) => this.handleMinigameFinish(result),
    };

    if (mgId === "pour") {
      this.activeMinigame = new PourMinigame(this.assets, this.input, init);
    } else if (mgId === "clean") {
      this.activeMinigame = new CleanMinigame(this.assets, this.input, init);
    } else {
      this.activeMinigame = new SortMinigame(this.assets, this.input, init);
    }

    // Close any open modal AFTER setting activeMinigame so camera pause & audio duck never drop
    this.modalManager.closeAll();
    this.onMinigameActiveChange?.(true);
    return true;
  }

  private handleMinigameFinish(result: MinigameResult): void {
    const active = this.activeMinigame;
    this.activeMinigame = null;
    active?.destroy();

    const gm = GameManager.getInstance();
    gm.completeRestockMinigame(
      result.floorIndex,
      result.tier,
      result.qualityMultiplier,
      result.bonusCrystals,
    );

    const floorTopY = Camera.getFloorTopWorldY(result.floorIndex);
    const multLabel = result.qualityMultiplier > 1 ? ` ${result.qualityMultiplier.toFixed(1)}x` : "";
    const crystalLabel = result.bonusCrystals > 0 ? ` +${result.bonusCrystals}C` : "";
    this.spawnPopup({
      kind: "text",
      x: SHAFT_WIDTH + FLOOR_WIDTH / 2,
      y: floorTopY + 34,
      text: `STOCKED${multLabel}${crystalLabel}`,
      color: result.accentColor,
      durationSec: 1.5,
      worldSpace: true,
    });
    if (result.qualityMultiplier >= 1.5) {
      this.camera.shake(2, 0.14);
    }
    this.showToast(result.bannerText);
    this.onMinigameActiveChange?.(false);
  }

  public openResidentialModal(floorIndex: number, initialTab: "neighbors" | "decorate" = "neighbors"): void {
    openResidentialInspectModal({
      modalManager: this.modalManager,
      floorIndex,
      initialTab,
      onToast: (msg) => this.showToast(msg),
    });
  }

  public openCommercialModal(floorIndex: number): void {
    openCommercialInspectModal({
      modalManager: this.modalManager,
      floorIndex,
      onStartRestock: (fi, tier) => {
        this.startRestockMinigame(fi, tier);
      },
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

      // Assigned workers pace inside their built workplace; Neighbors on break pace at home
      let displayFloor = neighbor.homeFloorIndex;
      if (neighbor.workFloorIndex !== null) {
        const workFloor = gm.getFloor(neighbor.workFloorIndex);
        if (workFloor && workFloor.constructionRemainingSec <= 0) {
          displayFloor = neighbor.workFloorIndex;
        }
      }

      const existing = this.npcEntities.get(neighbor.id);
      if (existing) {
        existing.syncAppearance(neighbor.species, neighbor.hatId, displayFloor, neighbor.pocketItems);
      } else {
        this.npcEntities.set(
          neighbor.id,
          new NPCEntity({
            id: neighbor.id,
            speciesKey: neighbor.species,
            hatId: neighbor.hatId,
            floorIndex: displayFloor,
            pocketItems: neighbor.pocketItems,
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

  public showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimerSec = 5.5;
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
        this.toastRect = null;
      }
    }

    if (this.activeMinigame) {
      this.activeMinigame.update(dtSec);
      return;
    }

    this.bountyPulseSec += dtSec;
    this.bubblePulseSec += dtSec;
    this.tutorial.update(dtSec);
    const gmCheck = GameManager.getInstance();
    if (gmCheck.isTutorialActive() && !gmCheck.isTutorialReplay()) {
      const curStep = gmCheck.getActiveTutorialStep();
      if (curStep < 4) {
        this.tutorialVipSpawned = false;
      }
      if (curStep !== this.lastTutorialStep) {
        this.lastTutorialStep = curStep;
        if (curStep === 0) {
          this.camera.panToRooftop();
        } else if (curStep === 1) {
          this.camera.panToFloor(0);
        } else if (curStep === 2) {
          const com = gmCheck.getState().floors.find((f) => gmCheck.isCommercialFloor(f));
          if (com) this.camera.panToFloor(com.floorIndex);
          else this.camera.panToRooftop();
        } else if (curStep === 3) {
          const com = gmCheck.getState().floors.find((f) => gmCheck.isCommercialFloor(f));
          if (com) this.camera.panToFloor(com.floorIndex);
        } else if (curStep === 4) {
          // Deterministic Step 5: auto-pan to Lobby & spawn guaranteed Tutorial VIP immediately
          this.camera.panToFloor(0);
          if (!this.tutorialVipSpawned) {
            this.tutorialVipSpawned = true;
            this.elevatorSystem.spawnTutorialVip("big_spender");
          }
        }
      } else if (
        curStep === 2 &&
        gmCheck.getState().floors.some((f) => gmCheck.isCommercialFloor(f))
      ) {
        // After building Commercial floor in Step 3, keep the newly built shop centered
        const com = gmCheck.getState().floors.find((f) => gmCheck.isCommercialFloor(f));
        if (com) this.camera.panToFloor(com.floorIndex);
      } else if (curStep === 4 && !this.tutorialVipSpawned) {
        this.tutorialVipSpawned = true;
        this.camera.panToFloor(0);
        this.elevatorSystem.spawnTutorialVip("big_spender");
      }

      const dimVisible =
        !this.hud.isPhotoMode() &&
        this.activeMinigame === null &&
        !this.modalManager.isOpen() &&
        !this.isTutorialDimSuppressed();
      this.camera.setUserScrollLocked(dimVisible);
    } else {
      this.lastTutorialStep = -1;
      this.tutorialVipSpawned = false;
      this.camera.setUserScrollLocked(false);
    }
    if (!gmCheck.getActiveBountyTarget() && gmCheck.getState().neighbors.length >= 3) {
      this.bountyTimerSec -= dtSec;
      if (this.bountyTimerSec <= 0) {
        const started = gmCheck.startSeekBounty();
        if (started) {
          const theme = t(`bounty.theme.${gmCheck.getSeekEventTheme()}`);
          this.showToast(t("bounty.offer", { theme, name: started.name }));
        }
        this.bountyTimerSec = 180 + Math.random() * 120;
      }
    }

    // Step 13B: Pure-reward Problem Bubbles spawn every 60-120s (max 2 active, zero penalty if ignored)
    if (gmCheck.getActiveProblemBubbles().length < 2) {
      this.problemBubbleTimerSec -= dtSec;
      if (this.problemBubbleTimerSec <= 0) {
        gmCheck.spawnProblemBubble();
        this.problemBubbleTimerSec = 60 + Math.random() * 60;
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

    // Ambient customers buying stock on built & stocked commercial floors
    const gm = GameManager.getInstance();
    this.ambientShopTimerSec -= dtSec;
    if (this.ambientShopTimerSec <= 0) {
      this.ambientShopTimerSec = 5.0 + Math.random() * 4.0;
      const openStocked = gm.getState().floors.filter(
        (f) =>
          gm.isCommercialFloor(f) &&
          f.constructionRemainingSec <= 0 &&
          f.stockTiers.some((st, idx) => st.currentQuantity > 0 && (f.workerIds[idx] !== null || f.hasManager)),
      );
      if (openStocked.length > 0 && this.ambientCustomers.length < 4) {
        const target = openStocked[Math.floor(Math.random() * openStocked.length)];
        const species = ALL_SPECIES[Math.floor(Math.random() * ALL_SPECIES.length)];
        const shopper = new NPCEntity({
          id: `shop_${this.ambientSeq++}`,
          speciesKey: species,
          floorIndex: target.floorIndex,
          localX: -6,
          walkSpeedPxPerSec: 17,
        });
        shopper.startWalkingFromDoorway(-6, 54 + Math.random() * 76);
        this.ambientCustomers.push({
          entity: shopper,
          floorIndex: target.floorIndex,
          phase: "entering",
          buyWaitSec: 1.0,
        });
      }
    }

    for (let i = this.ambientCustomers.length - 1; i >= 0; i--) {
      const cust = this.ambientCustomers[i];
      if (cust.phase === "entering") {
        cust.entity.updatePacing(dtSec);
        if (!cust.entity.walking) {
          cust.phase = "buying";
          cust.buyWaitSec = 0.8 + Math.random() * 0.6;
        }
      } else if (cust.phase === "buying") {
        cust.entity.updateIdleOnly(dtSec);
        cust.buyWaitSec -= dtSec;
        if (cust.buyWaitSec <= 0) {
          const sale = gm.processAmbientSale(cust.floorIndex);
          if (sale) {
            const topY = Camera.getFloorTopWorldY(cust.floorIndex);
            this.spawnPopup({
              kind: "text",
              x: SHAFT_WIDTH + Math.round(cust.entity.localX),
              y: topY + 34,
              text: `+${sale.coinsEarned}`,
              color: PALETTE.goldHighlight,
              durationSec: 1.15,
              worldSpace: true,
            });
          }
          cust.phase = "leaving";
          cust.entity.setWalkTarget(-12);
        }
      } else {
        const leaveSpeed = 16;
        cust.entity.localX -= leaveSpeed * dtSec;
        cust.entity.facingLeft = true;
        cust.entity.advanceBounce(dtSec, true, leaveSpeed);
        if (cust.entity.localX <= -10) {
          this.ambientCustomers.splice(i, 1);
        }
      }
    }

    updateFloatingPopups(this.popups, dtSec);
    SkyWeatherSystem.getInstance().update(dtSec);

    // Step 11: Safe News Flash scheduler (milestones every 3 built floors or ~8 min active play)
    const builtCount = gm.getBuiltFloorCount();
    if (this.lastBuiltMilestone === 0) {
      this.lastBuiltMilestone = builtCount;
    } else if (builtCount >= this.lastBuiltMilestone + 3) {
      this.lastBuiltMilestone = builtCount;
      this.newsMilestonePending = true;
    }
    this.newsFlashTimerSec -= dtSec;
    const canShowNews =
      gm.getState().tutorialCompleted &&
      gm.getState().settings.newsFlashEnabled &&
      !this.modalManager.isOpen() &&
      this.activeMinigame === null &&
      !this.elevatorSystem.isRideActive();
    if (canShowNews && (this.newsMilestonePending || this.newsFlashTimerSec <= 0)) {
      this.newsMilestonePending = false;
      this.newsFlashTimerSec = 480;
      openNewsFlashModal({ modalManager: this.modalManager });
    }

    // Gentle periodic floating hearts on residential floors only when BOTH partners of a Couple are present
    this.coupleHeartTimerSec -= dtSec;
    if (this.coupleHeartTimerSec <= 0) {
      this.coupleHeartTimerSec = gm.getState().settings.reducedMotion ? 5.5 : 3.2;
      for (const floor of gm.getState().floors) {
        if (floor.type !== "residential" || floor.residentIds.length < 2) continue;
        let pairPresent = false;
        const seen = new Set<string>();
        for (const id of floor.residentIds) {
          if (seen.has(id)) continue;
          const a = gm.getNeighbor(id);
          if (!a || a.relationshipStatus !== "couple" || !a.partnerId) continue;
          const b = gm.getNeighbor(a.partnerId);
          if (!b || b.relationshipStatus !== "couple" || b.partnerId !== a.id) continue;
          seen.add(a.id);
          seen.add(b.id);
          const npcA = this.npcEntities.get(a.id);
          const npcB = this.npcEntities.get(b.id);
          if (npcA?.floorIndex === floor.floorIndex && npcB?.floorIndex === floor.floorIndex) {
            pairPresent = true;
            break;
          }
        }
        if (!pairPresent) continue;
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

    // Step 16: Update tiny 8x8px Apartment Companions (trail resident at 0.5x walk speed, periodic Coin/Crystal hop!)
    for (const floor of gm.getState().floors) {
      if (floor.type !== "residential" || floor.constructionRemainingSec > 0 || !floor.companionId) {
        this.companionStates.delete(floor.floorIndex);
        continue;
      }
      let cs = this.companionStates.get(floor.floorIndex);
      if (!cs) {
        cs = { localX: 88, flipX: false, animSec: 0, pickupTimerSec: 18 + Math.random() * 14, hopSec: 0 };
        this.companionStates.set(floor.floorIndex, cs);
      }
      cs.animSec += dtSec;
      if (cs.hopSec > 0) cs.hopSec = Math.max(0, cs.hopSec - dtSec);

      // Follow first resident currently on this apartment floor, else gently patrol center
      let targetX = 90 + Math.sin(cs.animSec * 0.4) * 32;
      for (const rId of floor.residentIds) {
        const npc = this.npcEntities.get(rId);
        if (npc && npc.floorIndex === floor.floorIndex) {
          targetX = npc.localX + (npc.localX > 90 ? -14 : 14);
          break;
        }
      }
      const dx = targetX - cs.localX;
      if (Math.abs(dx) > 2) {
        const speed = 10; // ~0.5x Neighbor walk speed
        const step = Math.sign(dx) * Math.min(Math.abs(dx), speed * dtSec);
        cs.localX += step;
        cs.flipX = step < 0;
      }

      cs.pickupTimerSec -= dtSec;
      if (cs.pickupTimerSec <= 0) {
        cs.pickupTimerSec = 24 + Math.random() * 18;
        cs.hopSec = 0.7;
        const reward = gm.claimCompanionPickup(floor.floorIndex);
        if (reward) {
          const topY = Camera.getFloorTopWorldY(floor.floorIndex);
          this.spawnPopup({
            kind: "text",
            x: SHAFT_WIDTH + cs.localX,
            y: topY + 46,
            text: reward.crystal > 0 ? "+1" : `+${reward.coins}`,
            color: reward.crystal > 0 ? "#8cd6ff" : PALETTE.goldHighlight,
            durationSec: 1.5,
            worldSpace: true,
          });
        }
      }
    }

    if (!this.camera.isPaused()) {
      this.elevatorSystem.update(dtSec);
    }

    // Step 14: Living Rooftop strollers & downward sub-level periodic perks
    this.subAmbientSec += dtSec;
    this.rooftopView.update(dtSec);

    if (gm.hasSubLevel("sub_subway")) {
      this.subwayRushTimerSec -= dtSec;
      if (this.subwayRushTimerSec <= 0) {
        this.elevatorSystem.spawnRushWave(SUBWAY_RUSH_WAVE_COUNT);
        this.showToast(t("sublevel.subway.rush_toast"));
        this.subwayRushTimerSec = SUBWAY_RUSH_INTERVAL_SEC;
      }
    }

    if (gm.hasSubLevel("sub_hotspring")) {
      this.hotSpringTimerSec -= dtSec;
      if (this.hotSpringTimerSec <= 0) {
        gm.triggerHotSpringHarmonyBoost();
        this.showToast(t("sublevel.hotspring.boost_toast"));
        this.hotSpringTimerSec = HOTSPRING_HARMONY_INTERVAL_SEC;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const gm = GameManager.getInstance();
    const state = gm.getState();
    const reducedMotion = state.settings.reducedMotion;
    const minFloor = gm.getMinFloorIndex();
    const maxFloor = gm.getMaxFloorIndex();

    // Step 15B: Lock rounded scrollY once per frame so floors, shaft, cab & NPCs never jitter
    this.camera.beginFrame();

    ctx.imageSmoothingEnabled = false;

    const shake = this.camera.getShakeOffset();
    ctx.save();
    if (shake.x !== 0 || shake.y !== 0) {
      ctx.translate(shake.x, shake.y);
    }

    // 1. Live local-clock skybox behind tower AND visible through transparent apartment windows & Rooftop sky
    const groundScreenY = this.camera.worldToScreenY(68);
    const roofWorldY = Camera.getFloorTopWorldY(maxFloor + 1);
    const roofScreenY = this.camera.worldToScreenY(roofWorldY);
    SkyWeatherSystem.getInstance().renderSkyBackdrop(ctx, groundScreenY, roofScreenY, reducedMotion);

    // Dark warm earth below Floor 0
    if (groundScreenY < VIEWPORT_H) {
      ctx.fillStyle = "#2b1b12";
      ctx.fillRect(0, Math.max(0, groundScreenY), VIEWPORT_W, VIEWPORT_H);
    }

    // 2. Render left 36px tileable elevator shaft covering all sub-levels (-5..maxFloor+2)
    for (let idx = minFloor; idx <= maxFloor + 2; idx++) {
      const sy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(idx));
      this.floorRenderer.renderShaftSegment(ctx, idx, sy, idx <= maxFloor);
    }

    // 3. Render roof cornice cap below the Living Rooftop Terrace
    const corniceSy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(maxFloor));
    if (corniceSy > -12 && corniceSy < VIEWPORT_H + 12) {
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(SHAFT_WIDTH, corniceSy - 4, 180, 4);
      ctx.fillStyle = "#4c4257";
      ctx.fillRect(SHAFT_WIDTH, corniceSy - 3, 180, 2);
      ctx.fillStyle = "#746a7d";
      ctx.fillRect(SHAFT_WIDTH, corniceSy - 3, 180, 1);
    }

    // 3b. Step 14 Living Rooftop Terrace permanently mounted above getMaxFloorIndex()
    this.rooftopView.render(ctx, roofScreenY, reducedMotion, !this.hud.isPhotoMode());

    // 4. Render all visible floors (zero gap at x = 36, culled outside [-68, 384+68])
    const synergyLinks = getActiveSynergyLinks(state.floors);
    const slabColorByUpperFloor = new Map<number, string>();
    for (const link of synergyLinks) {
      slabColorByUpperFloor.set(link.upperFloorIndex, link.rule.color);
    }
    const sortedFloors = [...state.floors].sort((a, b) => a.floorIndex - b.floorIndex);
    const builtVisibleFloors = new Map<number, number>();
    const allVisibleFloors = new Map<number, number>();
    for (const floor of sortedFloors) {
      const sy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(floor.floorIndex));
      this.floorRenderer.renderFloor(
        ctx,
        floor,
        sy,
        this.flashFloorIndex === floor.floorIndex,
        slabColorByUpperFloor.get(floor.floorIndex),
      );
      if (this.floorRenderer.isVisible(sy)) {
        allVisibleFloors.set(floor.floorIndex, sy);
        if (floor.constructionRemainingSec <= 0) {
          builtVisibleFloors.set(floor.floorIndex, sy);
        }
      }
    }

    // 5. Render pacing animal Neighbors, visitors, ambient shoppers & Step 16 Companions clipped to room interiors
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHAFT_WIDTH, 0, FLOOR_WIDTH, VIEWPORT_H);
    ctx.clip();

    // Render tiny 8x8px two-frame Apartment Companions behind/alongside residents
    for (const floor of sortedFloors) {
      if (floor.type !== "residential" || !floor.companionId) continue;
      const floorSy = builtVisibleFloors.get(floor.floorIndex);
      if (floorSy === undefined) continue;
      const cs = this.companionStates.get(floor.floorIndex);
      if (!cs) continue;
      const frame = reducedMotion ? 0 : Math.floor(cs.animSec * 3) % 2;
      const hopY = !reducedMotion && cs.hopSec > 0 ? Math.round(-Math.abs(Math.sin(cs.hopSec * 12)) * 3) : 0;
      const drawX = SHAFT_WIDTH + cs.localX - 4;
      const drawY = floorSy + NPC_FOOT_Y - 8 + hopY;
      this.assets.drawSpriteFrame(ctx, floor.companionId, frame * 8, 0, 8, 8, drawX, drawY, 8, 8, cs.flipX);
    }

    const bountyTarget = gm.getActiveBountyTarget();
    for (const npc of this.npcEntities.values()) {
      const floorSy = builtVisibleFloors.get(npc.floorIndex);
      if (floorSy === undefined) continue;
      npc.renderOnFloor(ctx, this.assets, floorSy, reducedMotion);
      if (bountyTarget && bountyTarget.id === npc.id && !this.hud.isPhotoMode()) {
        const bx = Math.round(SHAFT_WIDTH + npc.localX);
        const bob = reducedMotion ? 0 : Math.round(Math.sin(this.bountyPulseSec * 5.5) * 1.5);
        const headTop = floorSy + NPC_FOOT_Y - 22 + getHeadTopOffset(npc.speciesKey);
        const by = Math.round(headTop - (npc.hatId !== "none" ? 18 : 13) + bob);
        ctx.fillStyle = PALETTE.inkOutline;
        ctx.fillRect(bx - 7, by - 7, 14, 14);
        ctx.fillStyle = PALETTE.goldHighlight;
        ctx.fillRect(bx - 6, by - 6, 12, 12);
        this.assets.drawSprite(ctx, "magnifying_glass", bx - 6, by - 6, 12, 12);
      }
    }

    // 5b. Render delivered visitors/VIPs visibly walking & browsing on destination floors
    for (const visitor of this.floorVisitors) {
      const floorSy = allVisibleFloors.get(visitor.floorIndex);
      if (floorSy === undefined) continue;
      visitor.entity.renderOnFloor(ctx, this.assets, floorSy, reducedMotion);
    }

    // 5c. Render ambient customers buying stock inside open commercial shops
    for (const cust of this.ambientCustomers) {
      const floorSy = builtVisibleFloors.get(cust.floorIndex);
      if (floorSy === undefined) continue;
      cust.entity.renderOnFloor(ctx, this.assets, floorSy, reducedMotion);
    }

    ctx.restore();

    // 5d. Render yellow right-side Commercial action buttons (alert_excl / stock_box) above NPCs
    if (!this.hud.isPhotoMode()) {
      for (const floor of sortedFloors) {
        const sy = builtVisibleFloors.get(floor.floorIndex);
        if (sy === undefined) continue;
        this.floorRenderer.renderCommercialActionButton(ctx, floor, sy);
      }

      // 5e. Step 13B: Render floating 12x12 bobbing Problem Bubbles above Residential headers
      const perFloorCount = new Map<number, number>();
      for (const b of gm.getActiveProblemBubbles()) {
        const sy = builtVisibleFloors.get(b.floorIndex);
        if (sy === undefined) continue;
        const slotIdx = perFloorCount.get(b.floorIndex) ?? 0;
        perFloorCount.set(b.floorIndex, slotIdx + 1);
        const bob = reducedMotion
          ? 0
          : Math.round(Math.sin(this.bubblePulseSec * 4.2 + slotIdx * 1.3) * 1.5);
        const bx = Math.round(SHAFT_WIDTH + FLOOR_WIDTH - 16 - slotIdx * 15);
        const by = Math.round(sy - 5 + bob);
        // Subtle soft shadow outline underneath bobbing bubble
        ctx.fillStyle = "rgba(26,22,36,0.28)";
        ctx.fillRect(bx + 2, by + 12, 8, 2);
        this.assets.drawSprite(ctx, `bubble_${b.problem.kind}`, bx, by, 12, 12);
      }
    }

    // 6. Render waiting Lobby VIPs, 30x46px cab + sliding doors, and riding passenger
    this.elevatorSystem.renderWorld(ctx, reducedMotion);

    const photoActive = this.hud.isPhotoMode();
    this.lastRenderCtx = ctx;

    // 7. Floating Gold ADD LEVEL Button & EXCAVATE SUB-LEVEL plaque
    if (!photoActive) {
      this.renderSubLevelAmbience(ctx, allVisibleFloors, reducedMotion);
      this.renderExcavateButton(ctx, minFloor);
      this.renderAddLevelButton(ctx, gm.getBuiltFloorCount());
    }

    // 8. Beveled Up/Down elevator controls (hidden until cab or Action-Tray elevator button tapped)
    if (!photoActive) {
      this.elevatorSystem.renderControls(ctx);
    }

    // 9. Floating world/screen popups (heart_pink, +Coins, -1 MIN!)
    if (!photoActive) {
      renderFloatingPopups(
        ctx,
        this.assets,
        this.popups,
        (worldY) => this.camera.worldToScreenY(worldY),
        reducedMotion,
      );
    }

    // Weather overlay (Cozy Rain streaks / Light Snow flakes) over tower playfield
    SkyWeatherSystem.getInstance().renderWeatherOverlay(ctx, reducedMotion);

    // End world shake transform so HUD bars remain steady
    ctx.restore();

    // 10. 1:1 Canvas HUD (Top bar, Mayor Cat portrait, 5-button Action Tray at y=334, Bottom bar)
    this.hud.render(ctx, this.elevatorSystem);

    // 11. Step 14.5 Mandatory 6-step Mayor Cat spotlight tutorial (or Help Replay)
    this.tutorial.render(
      ctx,
      this.getTutorialTargetContext(),
      photoActive || this.activeMinigame !== null || this.modalManager.isOpen(),
      this.isTutorialDimSuppressed(),
    );

    // 12. Wrapped transient toast banner (5.5s, tap-to-dismiss, zero truncation)
    if (this.toastText && this.toastTimerSec > 0 && !photoActive) {
      const maxTextW = 186;
      const lines: string[] = [];
      for (const rawWord of this.toastText.split(/\s+/)) {
        if (!rawWord) continue;
        if (lines.length === 0) {
          lines.push(rawWord);
          continue;
        }
        const candidate = `${lines[lines.length - 1]} ${rawWord}`;
        if (this.assets.measurePixelText(candidate) <= maxTextW) {
          lines[lines.length - 1] = candidate;
        } else {
          lines.push(rawWord);
        }
      }
      const lineH = 9;
      const maxMeasured = Math.max(
        60,
        ...lines.map((l) => this.assets.measurePixelText(l)),
      );
      const tw = Math.min(204, maxMeasured + 16);
      const th = Math.max(18, lines.length * lineH + 10);
      const tx = Math.round((VIEWPORT_W - tw) / 2);
      const tutorialShowing = !photoActive && this.activeMinigame === null && this.tutorial.isVisible();
      const ty = tutorialShowing
        ? Math.round(290 - th)
        : Math.round(VIEWPORT_H - BOTTOM_HUD_HEIGHT - 30 - th);
      this.toastRect = { x: tx, y: ty, w: tw, h: th };
      drawParchmentPanel(ctx, tx, ty, tw, th, "oak");
      for (let i = 0; i < lines.length; i++) {
        this.assets.drawPixelText(
          ctx,
          lines[i],
          tx + tw / 2,
          ty + 5 + lineH * i + lineH / 2,
          COZY_PALETTE.espressoInk,
          {
            align: "center",
            baseline: "middle",
          },
        );
      }
    } else {
      this.toastRect = null;
    }

    // 13. Subtle Photo Mode snap hint (only briefly before 1-tap snap)
    if (this.activeMinigame) {
      this.activeMinigame.render(ctx);
    }
  }

  private isTutorialDimSuppressed(): boolean {
    const step = GameManager.getInstance().getActiveTutorialStep();
    if (this.elevatorSystem.isActivelyRiding() || this.elevatorSystem.isControlsVisible()) {
      return true;
    }
    if (step === 4 && this.elevatorSystem.hasActiveVipAboard()) {
      return true;
    }
    return false;
  }

  private getTutorialTargetContext(): TutorialTargetContext {
    const gm = GameManager.getInstance();
    const isOnScreen = (r: Rect): boolean =>
      r.y + r.h >= TOP_HUD_HEIGHT && r.y <= VIEWPORT_H - BOTTOM_HUD_HEIGHT;

    const addRect = this.getAddLevelButtonRect();
    const addLevelRect = isOnScreen(addRect) ? addRect : null;

    // Step 1: Elevator Lift button on Action Tray, OR revealed Up/Down controls panel + cab
    const trayItems = this.hud.getActionTrayItems();
    const liftTray = trayItems.find((i) => i.kind === "elevator");
    const vipTray = trayItems.find((i) => i.kind === "vip");
    let liftRect: Rect | null = null;
    if (this.elevatorSystem.isControlsVisible()) {
      liftRect = { x: 2, y: 174, w: 88, h: 120 };
    } else if (liftTray) {
      liftRect = liftTray.rect;
    } else {
      const lobbySy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(0));
      const cabRect: Rect = { x: 2, y: Math.round(lobbySy + 18), w: 32, h: 48 };
      if (isOnScreen(cabRect)) liftRect = cabRect;
    }

    // Step 2 & 3: First built Commercial floor + exact yellow stock box button rect
    const comFloor = gm.getState().floors.find(
      (f) => gm.isCommercialFloor(f) && f.constructionRemainingSec <= 0,
    );
    let commercialFloorRect: Rect | null = null;
    let stockBoxRect: Rect | null = null;
    if (comFloor) {
      const sy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(comFloor.floorIndex));
      const fr: Rect = { x: SHAFT_WIDTH, y: sy, w: FLOOR_WIDTH, h: 68 };
      if (isOnScreen(fr)) {
        commercialFloorRect = fr;
        stockBoxRect = CommercialFloor.getActionButtonRect(sy);
      }
    }

    // Step 4: Guaranteed Tutorial VIP Crown button in Action Tray (never lock onto unaffordable Basement)
    let subOrVipRect: Rect | null = null;
    if (vipTray) {
      subOrVipRect = vipTray.rect;
    } else if (this.elevatorSystem.getVipQueue().length > 0) {
      const lobbySy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(0));
      const lobbyR: Rect = { x: SHAFT_WIDTH, y: lobbySy, w: FLOOR_WIDTH, h: 68 };
      if (isOnScreen(lobbyR)) subOrVipRect = lobbyR;
    } else {
      const nextSub = gm.getNextExcavateSubLevel();
      if (nextSub && gm.getCoins().gte(BigNumber.fromNumber(nextSub.costCoins))) {
        const exc = this.getExcavateButtonRect(gm.getMinFloorIndex());
        if (isOnScreen(exc)) subOrVipRect = exc;
      }
    }

    return {
      addLevelRect,
      liftRect,
      hasCommercialFloor: Boolean(comFloor),
      commercialFloorRect,
      stockBoxRect,
      subOrVipRect,
      menuBtnRect: this.hud.getRects().menuBtn,
    };
  }

  private getAddLevelButtonRect(): Rect {
    const maxFloor = GameManager.getInstance().getMaxFloorIndex();
    const roofTopSy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(maxFloor + 1));
    return {
      x: SHAFT_WIDTH + Math.round((FLOOR_WIDTH - 140) / 2),
      y: Math.round(roofTopSy - 34),
      w: 140,
      h: 30,
    };
  }

  private renderAddLevelButton(ctx: CanvasRenderingContext2D, builtFloorCount: number): void {
    const r = this.getAddLevelButtonRect();
    if (r.y + r.h < 0 || r.y > VIEWPORT_H) return;
    const costStr = BigNumber.floorCost(builtFloorCount).toFormattedString();

    drawParchmentPanel(ctx, r.x, r.y, r.w, r.h, "honey");
    this.assets.drawSprite(ctx, "building", r.x + 8, r.y + 9, 12, 12);

    // Crisp sage-green "+" micro badge beside building icon
    ctx.fillStyle = COZY_PALETTE.inkOutline;
    ctx.fillRect(r.x + 16, r.y + 5, 9, 9);
    ctx.fillStyle = COZY_PALETTE.sageBtn;
    ctx.fillRect(r.x + 17, r.y + 6, 7, 7);
    ctx.fillStyle = COZY_PALETTE.creamText;
    ctx.fillRect(r.x + 20, r.y + 7, 1, 5);
    ctx.fillRect(r.x + 18, r.y + 9, 5, 1);

    this.assets.drawPixelText(ctx, t("hud.add_level"), r.x + 30, r.y + 6, COZY_PALETTE.walnutWood, {
      maxWidth: r.w - 36,
    });
    this.assets.drawSprite(ctx, "coin", r.x + 29, r.y + 15, 12, 12);
    this.assets.drawPixelText(ctx, costStr, r.x + 44, r.y + 21, COZY_PALETTE.espressoInk, {
      baseline: "middle",
    });
  }

  private getExcavateButtonRect(minFloor: number): Rect {
    const sy = this.camera.worldToScreenY(Camera.getFloorTopWorldY(minFloor - 1));
    return {
      x: SHAFT_WIDTH + 12,
      y: Math.round(sy + 7),
      w: FLOOR_WIDTH - 24,
      h: 32,
    };
  }

  private renderExcavateButton(ctx: CanvasRenderingContext2D, minFloor: number): void {
    const gm = GameManager.getInstance();
    const nextSub = gm.getNextExcavateSubLevel();
    if (!nextSub) return;

    const r = this.getExcavateButtonRect(minFloor);
    if (r.y + r.h < 0 || r.y > VIEWPORT_H) return;

    drawParchmentPanel(ctx, r.x, r.y, r.w, r.h, "oak");
    this.assets.drawSprite(ctx, "hammer", r.x + 8, r.y + 10, 12, 12);
    this.assets.drawPixelText(
      ctx,
      t("sublevel.excavate_btn"),
      r.x + 24,
      r.y + 6,
      COZY_PALETTE.walnutWood,
      { maxWidth: r.w - 30 },
    );
    this.assets.drawSprite(ctx, "coin", r.x + 24, r.y + 16, 12, 12);
    this.assets.drawPixelText(
      ctx,
      `${BigNumber.fromNumber(nextSub.costCoins).toFormattedString()} · F${nextSub.floorIndex}`,
      r.x + 39,
      r.y + 22,
      COZY_PALETTE.espressoInk,
      { baseline: "middle", maxWidth: r.w - 44 },
    );
  }

  private renderSubLevelAmbience(
    ctx: CanvasRenderingContext2D,
    visibleFloors: Map<number, number>,
    reducedMotion: boolean,
  ): void {
    const gm = GameManager.getInstance();
    // F-3 Geothermal Hot Spring: soft rising pixel steam puffs
    const hotSy = visibleFloors.get(-3);
    if (hotSy !== undefined) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 246, 229, 0.45)";
      for (let i = 0; i < 4; i++) {
        const lift = reducedMotion ? 0 : Math.round(((this.subAmbientSec * 8 + i * 7) % 16));
        const sx = SHAFT_WIDTH + 46 + i * 28;
        const sy = Math.round(hotSy + 48 - lift);
        ctx.fillRect(sx, sy, 4, 2);
      }
      ctx.restore();
    }

    // F-4 Underground Jazz Cellar: gentle rising golden & aqua music notes
    const jazzSy = visibleFloors.get(-4);
    if (jazzSy !== undefined) {
      const noteColors = ["#f7c948", "#7ed1c8", "#ffcf86"] as const;
      for (let i = 0; i < 3; i++) {
        const lift = reducedMotion ? 0 : Math.round(((this.subAmbientSec * 11 + i * 9) % 24));
        const nx = SHAFT_WIDTH + 34 + i * 44 + (reducedMotion ? 0 : Math.round(Math.sin(this.subAmbientSec * 2 + i) * 3));
        const ny = Math.round(jazzSy + 46 - lift);
        ctx.fillStyle = noteColors[i];
        ctx.fillRect(nx, ny, 2, 2);
        ctx.fillRect(nx + 2, ny - 3, 1, 4);
        ctx.fillRect(nx + 2, ny - 3, 2, 1);
      }
    }

    // F-5 Lost & Found Vault: glowing golden sparkle badge when daily cache is ready
    const vaultSy = visibleFloors.get(-5);
    if (vaultSy !== undefined && gm.canClaimVaultDaily()) {
      const pulse = reducedMotion ? 0 : Math.round(Math.sin(this.subAmbientSec * 5) * 1.5);
      const bx = SHAFT_WIDTH + FLOOR_WIDTH - 46;
      const by = Math.round(vaultSy + 18 + pulse);
      drawParchmentPanel(ctx, bx, by, 40, 14, "honey");
      this.assets.drawPixelText(ctx, t("sublevel.vault_ready"), bx + 20, by + 7, COZY_PALETTE.espressoInk, {
        align: "center",
        baseline: "middle",
        maxWidth: 36,
      });
    }
  }

  public destroy(): void {
    this.activeMinigame?.destroy();
    this.activeMinigame = null;
    this.elevatorSystem.destroy();
    this.npcEntities.clear();
    this.floorVisitors.length = 0;
    this.ambientCustomers.length = 0;
    this.popups.length = 0;
    for (const off of this.cleanups) off();
    this.cleanups.length = 0;
  }
}
