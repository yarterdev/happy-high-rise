import {
  FLOOR_HEIGHT,
  NPC_FOOT_Y,
  PALETTE,
  SHAFT_WIDTH,
} from "../config/ThemeConstants";
import { getCabVisualSpec } from "../data/visualCatalog";
import type { AssetLoader } from "../engine/AssetLoader";
import { Camera } from "../engine/Camera";
import type { LogicalPoint } from "../engine/CanvasStage";
import type { InputManager } from "../engine/InputManager";
import {
  getHeadTopOffset,
  NPCEntity,
  type FloatingPopup,
  type SpriteCharacterKey,
} from "../entities/NPCEntity";
import {
  ALL_SPECIES,
  type HatId,
  type NeighborData,
  type SpeciesId,
  type VipType,
} from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { SkyWeatherSystem } from "../systems/SkyWeatherSystem";
import { getFloorTipMultiplier } from "../systems/SynergySystem";
import { t } from "../systems/I18n";
import { COZY_PALETTE, drawBevelButton, drawOakFrame } from "../ui/CozyCanvasUI";

export const CAB_X = 3;
export const CAB_W = 30;
export const CAB_H = 46;
/** Top Y of the 46px cab relative to a 68px floor's top (solid base row 43 rests flush on slab at y=66). */
export const CAB_FLOOR_OFFSET_Y = 23;
/** Doorway inner clip box inside elevator_cab.png (x: 4..26, y: 13..41 -> 22x28px = two 11px panels). */
const DOOR_INNER_X = 4;
const DOOR_INNER_Y = 13;
const DOOR_INNER_W = 22;
const DOOR_INNER_H = 28;
const DOOR_PANEL_W = 11;
const DOOR_SPEED = 4.2; // ~0.24s full open/close

export const MAX_VIP_QUEUE_SIZE = 5;
const VIP_QUEUE_LOCAL_X: readonly number[] = [46, 72, 98, 124, 150];
const REGULAR_WAIT_LOCAL_X = 20;
const RETURN_DELAY_SEC = 1.5;

const BOARD_WALK_SPEED = 24;

const VIP_TYPES: readonly VipType[] = ["big_spender", "level_mover", "celebrity"];
const RANDOM_HATS: readonly HatId[] = [
  "none",
  "none",
  "none",
  "hat_leaf",
  "hat_beanie",
  "hat_beret",
  "hat_chef",
];

export type ElevatorState =
  | "idle"
  | "boarding_walk"
  | "boarded_waiting"
  | "doors_closing"
  | "riding"
  | "settling"
  | "doors_opening"
  | "vip_confirm"
  | "returning_wait"
  | "returning_closing"
  | "returning";

export interface QueuePassenger {
  id: string;
  entity: NPCEntity;
  species: SpeciesId;
  hatId: HatId;
  isVip: boolean;
  vipType: VipType | null;
  /** Target floor 1..maxBuiltFloor (includes under-construction floors); null for VIP. */
  targetFloor: number | null;
  /** Step 14 Subway Platform Rush Hour wave passenger (2x tip). */
  isRushHour?: boolean;
  /** Step 18 Shareable Tourist VIP visiting via ?guest= link or pasted code. */
  tourist?: import("../models/GameTypes").TouristGuestPayload;
}

export interface DeliveredPassengerEvent {
  entity: NPCEntity;
  floorIndex: number;
  movedInNeighbor: NeighborData | null;
  isVip: boolean;
}

export interface VipDropConfirmEvent {
  vip: QueuePassenger;
  floorIndex: number;
  floorName: string;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function pointInRect(pt: LogicalPoint, r: Rect): boolean {
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

/**
 * Manual left-shaft elevator with authentic TDS-style Lobby & physics:
 * - 30x46px cab at x = 3 with two-panel pixel-art sliding doors
 * - Regular arriving passengers automatically walk into the open cab at Lobby (Floor 0)
 * - Two-button choice ("Use Now" vs "Keep in Lobby") is strictly reserved for VIPs
 * - Lobby VIP waiting queue cap: 5 VIPs max
 * - Blue Up/Down controls stay hidden by default while browsing; revealed only on tapping
 *   the Elevator Alert HUD button or the cab itself (or pressing Arrow/WASD), and auto-hide
 *   on delivery or tapping away
 * - While a VIP is in the cab, a compact "LOBBY" button lets players return them anytime,
 *   and settling on any floor >= 1 opens a confirmation popup before consuming the VIP
 * - TDS-style physics: smooth acceleration when holding Up/Down, brief coasting deceleration
 *   on release, and gentle float/ease to the nearest floor so the cab always rests flush
 * - Arrival opens doors, plays ding + haptic(15), awards scaling Coins tip, applies -1 MIN!,
 *   transfers the delivered sprite onto the destination floor's active entity list,
 *   waits 1.5s, closes doors, and glides smoothly back to Floor 0
 */
export class ElevatorSystem {
  private readonly assets: AssetLoader;
  private readonly camera: Camera;
  private readonly input: InputManager;
  private readonly spawnPopup: (popup: Omit<FloatingPopup, "ageSec">) => void;
  private readonly onVipArrived?: (vip: QueuePassenger) => void;
  private readonly onVipDropConfirm?: (event: VipDropConfirmEvent) => void;
  private readonly onLevelMoverRelocate?: (floorIndex: number) => void;
  private readonly onPassengerDelivered?: (event: DeliveredPassengerEvent) => void;
  private readonly onToast?: (message: string) => void;
  private readonly isModalOpen?: () => boolean;
  private readonly cleanups: Array<() => void> = [];

  private state: ElevatorState = "idle";
  private cabWorldY = Camera.getFloorTopWorldY(0) + CAB_FLOOR_OFFSET_Y;
  private velocityY = 0; // world px/s (- = UP, + = DOWN)
  private settleFloor = 0;
  private doorOpen = 1; // 0 = closed, 1 = open
  private controlsOpen = false;
  private returningVipToLobby = false;
  private pulseTimeSec = 0;

  private vipQueue: QueuePassenger[] = [];
  private regularWaiting: QueuePassenger | null = null;
  private activePassenger: QueuePassenger | null = null;
  private boardingFootX = SHAFT_WIDTH + REGULAR_WAIT_LOCAL_X;
  private pendingVipChoice: QueuePassenger | null = null;

  private spawnTimerSec = 10;
  private returnWaitSec = 0;
  private returnCruiseActive = false;

  private touchDir: -1 | 0 | 1 = 0; // -1 = UP, +1 = DOWN
  private keysHeld = new Set<string>();
  private seq = 1;

  // Step 11: Elevator Combo Streaks (30s window once next passenger waits/boards; 3+ = HOT STREAK!)
  private streakCount = 0;
  private streakTimerSec = 0;
  private overshotCurrentRide = false;
  private passedTargetDuringRide = false;

  // Cozy oak/parchment Up/Down control panel positioned clear of the tutorial banner (y=294)
  private readonly panelRect: Rect = { x: 42, y: 178, w: 46, h: 86 };
  private readonly upBtnRect: Rect = { x: 49, y: 185, w: 32, h: 32 };
  private readonly downBtnRect: Rect = { x: 49, y: 225, w: 32, h: 32 };
  // Compact "LOBBY" button right beneath Up/Down panel (shown strictly while riding a VIP)
  private readonly returnLobbyRect: Rect = { x: 42, y: 267, w: 46, h: 24 };

  constructor(options: {
    assets: AssetLoader;
    camera: Camera;
    input: InputManager;
    spawnPopup: (popup: Omit<FloatingPopup, "ageSec">) => void;
    onVipArrived?: (vip: QueuePassenger) => void;
    onVipDropConfirm?: (event: VipDropConfirmEvent) => void;
    onLevelMoverRelocate?: (floorIndex: number) => void;
    onPassengerDelivered?: (event: DeliveredPassengerEvent) => void;
    onToast?: (message: string) => void;
    isModalOpen?: () => boolean;
  }) {
    this.assets = options.assets;
    this.camera = options.camera;
    this.input = options.input;
    this.spawnPopup = options.spawnPopup;
    this.onVipArrived = options.onVipArrived;
    this.onVipDropConfirm = options.onVipDropConfirm;
    this.onLevelMoverRelocate = options.onLevelMoverRelocate;
    this.onPassengerDelivered = options.onPassengerDelivered;
    this.onToast = options.onToast;
    this.isModalOpen = options.isModalOpen;

    // Seed 1 immediate regular passenger who walks straight into the open cab at Lobby
    this.spawnRegularPassenger(REGULAR_WAIT_LOCAL_X + 6);
    this.resetSpawnTimer();

    // High-priority tap layer for boarding waiting VIPs, tapping cab, and tap-away dismissal
    this.cleanups.push(
      this.input.registerHitLayer("elevator", (pt) => this.handleTap(pt)),
    );

    // Continuous hold-to-drive pointer interceptor for Up/Down controls
    this.input.setPointerInterceptor(
      {
        onDown: (pt) => this.handleControlDown(pt),
        onMove: (pt) => this.handleControlMove(pt),
        onUp: () => this.handleControlUp(),
      },
      "elevator",
    );

    // Desktop keyboard shortcuts: ArrowUp / ArrowDown / W / S
    const onKeyDown = (e: KeyboardEvent) => {
      if (this.camera.isPaused()) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (
        e.code === "ArrowUp" ||
        e.code === "ArrowDown" ||
        e.code === "KeyW" ||
        e.code === "KeyS"
      ) {
        if (this.canDriveActivePassenger()) {
          e.preventDefault();
          this.keysHeld.add(e.code);
          this.onDriveInputEngaged();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!this.keysHeld.has(e.code)) return;
      this.keysHeld.delete(e.code);
    };
    const onBlur = () => {
      this.keysHeld.clear();
      this.touchDir = 0;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    this.cleanups.push(() => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    });
  }

  public getState(): ElevatorState {
    return this.state;
  }

  public getCabWorldY(): number {
    return this.cabWorldY;
  }

  public getVelocityY(): number {
    return this.velocityY;
  }

  public getDoorOpenAmount(): number {
    return this.doorOpen;
  }

  /** Returns waiting VIPs stored in Arrivals Lobby (max 5). */
  public getVipQueue(): readonly QueuePassenger[] {
    return this.vipQueue;
  }

  /** Compatibility alias returning waiting VIPs + any unboarded regular passenger. */
  public getQueue(): readonly QueuePassenger[] {
    return this.regularWaiting ? [this.regularWaiting, ...this.vipQueue] : [...this.vipQueue];
  }

  public getRegularWaiting(): QueuePassenger | null {
    return this.regularWaiting;
  }

  public getPendingVip(): QueuePassenger | null {
    return this.pendingVipChoice;
  }

  public getActivePassenger(): QueuePassenger | null {
    return this.activePassenger;
  }

  public getStreakCount(): number {
    return this.streakCount;
  }

  public isHotStreak(): boolean {
    return this.streakCount >= 3;
  }

  /** True when a passenger is aboard or cab is moving away from Lobby (disables SWAP FLOORS). */
  public isRideActive(): boolean {
    return this.activePassenger !== null && this.state !== "idle";
  }

  /** True strictly while the cab is actively closing doors, moving, settling, or unloading (not parked waiting at Lobby). */
  public isActivelyRiding(): boolean {
    return (
      this.state === "doors_closing" ||
      this.state === "riding" ||
      this.state === "settling" ||
      this.state === "doors_opening" ||
      this.state === "vip_confirm" ||
      this.state === "returning_wait" ||
      this.state === "returning_closing" ||
      this.state === "returning"
    );
  }

  public getSpeedPxPerSec(): number {
    const level = Math.max(1, GameManager.getInstance().getState().elevatorSpeedLevel);
    const streakBoost = this.isHotStreak() ? 1.15 : 1.0;
    return FLOOR_HEIGHT * (1.2 + 0.3 * level) * streakBoost;
  }

  public getNearestFloorIndex(worldY = this.cabWorldY): number {
    const maxFloor = Math.max(1, GameManager.getInstance().getMaxFloorIndex());
    const raw = -((worldY - CAB_FLOOR_OFFSET_Y) / FLOOR_HEIGHT);
    return Math.max(0, Math.min(maxFloor, Math.round(raw)));
  }

  private getReducedMotion(): boolean {
    return GameManager.getInstance().getState().settings.reducedMotion;
  }

  private resetSpawnTimer(): void {
    this.spawnTimerSec = 8 + Math.random() * 6; // 8–14s
  }

  private getActiveDirection(): -1 | 0 | 1 {
    if (this.touchDir !== 0) return this.touchDir;
    const up = this.keysHeld.has("ArrowUp") || this.keysHeld.has("KeyW");
    const down = this.keysHeld.has("ArrowDown") || this.keysHeld.has("KeyS");
    if (up && !down) return -1;
    if (down && !up) return 1;
    return 0;
  }

  private canDriveActivePassenger(): boolean {
    if (!this.activePassenger) return false;
    return (
      this.state === "boarding_walk" ||
      this.state === "boarded_waiting" ||
      this.state === "doors_closing" ||
      this.state === "riding" ||
      this.state === "settling"
    );
  }

  public canDriveFromHud(): boolean {
    return this.canDriveActivePassenger();
  }

  public toggleControlsFromHud(): void {
    if (!this.activePassenger || !this.canDriveActivePassenger()) return;
    const nextOpen = !this.controlsOpen;
    this.setControlsOpen(nextOpen);
    if (nextOpen) {
      const floorIdx = this.getNearestFloorIndex(this.cabWorldY);
      this.camera.panToFloor(floorIdx);
    }
    AudioManager.getInstance().playTap();
    AudioManager.getInstance().haptic(10);
  }

  public isControlsOpen(): boolean {
    return this.controlsOpen;
  }

  public setControlsOpen(open: boolean): void {
    if (open && !this.activePassenger) return;
    this.controlsOpen = open;
    if (!open) {
      this.touchDir = 0;
      this.keysHeld.clear();
      if (this.isCabUnstartedAtLobby()) {
        this.camera.setScrollLocked(false);
      }
    }
  }

  public isControlsVisible(): boolean {
    return this.controlsOpen && this.activePassenger !== null && this.canDriveActivePassenger();
  }

  private isCabAtLobbyOpen(): boolean {
    const lobbyCabY = Camera.getFloorTopWorldY(0) + CAB_FLOOR_OFFSET_Y;
    return (
      this.state === "idle" &&
      this.activePassenger === null &&
      Math.abs(this.cabWorldY - lobbyCabY) < 0.5
    );
  }

  private isCabUnstartedAtLobby(): boolean {
    const lobbyCabY = Camera.getFloorTopWorldY(0) + CAB_FLOOR_OFFSET_Y;
    return (
      (this.state === "boarded_waiting" || this.state === "boarding_walk") &&
      Math.abs(this.cabWorldY - lobbyCabY) < 0.5
    );
  }

  private makePassenger(isVip: boolean, localX: number, forcedVipType?: VipType): QueuePassenger {
    const gm = GameManager.getInstance();
    const maxBuilt = Math.max(1, gm.getMaxFloorIndex());
    const vipType = isVip
      ? forcedVipType ?? VIP_TYPES[Math.floor(Math.random() * VIP_TYPES.length)]
      : null;
    const species = ALL_SPECIES[Math.floor(Math.random() * ALL_SPECIES.length)];
    const hatId = isVip ? "none" : RANDOM_HATS[Math.floor(Math.random() * RANDOM_HATS.length)];

    // Whenever any Residential floor has open slots (< 4), include prospective move-ins
    // in the Lobby elevator spawn pool specifically requesting that apartment floor
    let targetFloor: number | null = null;
    if (!isVip) {
      const openApts = gm.getOpenApartmentFloors();
      if (openApts.length > 0 && Math.random() < 0.55) {
        targetFloor = openApts[Math.floor(Math.random() * openApts.length)].floorIndex;
      } else {
        targetFloor = 1 + Math.floor(Math.random() * maxBuilt);
      }
    }
    const spriteKey: SpriteCharacterKey = isVip && vipType ? `vip_${vipType}` : species;

    const entity = new NPCEntity({
      id: `pass_${this.seq++}`,
      speciesKey: spriteKey,
      hatId,
      floorIndex: 0,
      localX,
      walkSpeedPxPerSec: BOARD_WALK_SPEED,
    });
    // Arrivals passengers face LEFT toward the elevator shaft
    entity.facingLeft = true;

    return {
      id: entity.id,
      entity,
      species,
      hatId,
      isVip,
      vipType,
      targetFloor,
    };
  }

  private spawnRegularPassenger(startLocalX = REGULAR_WAIT_LOCAL_X): QueuePassenger {
    const p = this.makePassenger(false, startLocalX);
    this.regularWaiting = p;
    return p;
  }

  private rushWaveRemaining = 0;

  public spawnRushWave(count = 3): void {
    this.rushWaveRemaining += Math.max(1, Math.floor(count));
    if (!this.regularWaiting && !(this.activePassenger && !this.activePassenger.isVip)) {
      const p = this.spawnRegularPassenger(REGULAR_WAIT_LOCAL_X);
      if (p) {
        p.isRushHour = true;
        this.rushWaveRemaining = Math.max(0, this.rushWaveRemaining - 1);
      }
    }
  }

  public getRushWaveRemaining(): number {
    return this.rushWaveRemaining;
  }

  /**
   * Step 18: Spawns a visiting Tourist Neighbor from a `?guest=` URL or pasted Base64URL code.
   * Rides the elevator as a VIP; delivering awards a Souvenir Stamp + custom Tower Bulletin review.
   */
  public spawnTouristGuest(guest: import("../models/GameTypes").TouristGuestPayload): QueuePassenger | null {
    const gm = GameManager.getInstance();
    const maxBuilt = Math.max(1, gm.getMaxFloorIndex());
    const localX = VIP_QUEUE_LOCAL_X[Math.min(this.vipQueue.length, VIP_QUEUE_LOCAL_X.length - 1)] ?? 124;

    const entity = new NPCEntity({
      id: `tourist_${this.seq++}`,
      speciesKey: guest.species,
      hatId: guest.hat,
      floorIndex: 0,
      localX,
      walkSpeedPxPerSec: BOARD_WALK_SPEED,
    });
    entity.facingLeft = true;

    const passenger: QueuePassenger = {
      id: entity.id,
      entity,
      species: guest.species,
      hatId: guest.hat,
      isVip: true,
      vipType: "celebrity",
      targetFloor: 1 + Math.floor(Math.random() * maxBuilt),
      tourist: guest,
    };

    if (this.vipQueue.length < MAX_VIP_QUEUE_SIZE) {
      this.vipQueue.push(passenger);
    } else {
      // Never drop a friend's invite — swap onto the front of the Lobby waiting queue
      this.vipQueue.unshift(passenger);
      if (this.vipQueue.length > MAX_VIP_QUEUE_SIZE) {
        this.vipQueue.pop();
      }
    }
    this.vipQueue.forEach((p, idx) => {
      if (p.entity.localX > 20) {
        p.entity.localX = VIP_QUEUE_LOCAL_X[idx] ?? 150;
      }
    });
    this.onToast?.(`${guest.name} arrived! Ride them up to any floor!`);
    return passenger;
  }

  /**
   * Spawns a new arrival:
   * - Regular passengers arrive without any prompt and auto-walk into the open cab at Lobby.
   * - VIPs respect the 5-VIP Lobby cap and trigger the two-button choice modal (Use Now / Keep in Lobby)
   *   when the cab is idle/unstarted at Lobby and no other modal is open.
   */
  public spawnPassenger(forceVip = false, forcedVipType?: VipType): QueuePassenger | null {
    const gmState = GameManager.getInstance().getState();
    const vipQuiet = !gmState.tutorialCompleted;
    const vipMult = GameManager.getInstance().getRooftopVipRateMultiplier();
    const vipChance = (this.isHotStreak() ? 0.3 : 0.15) * vipMult;
    const wantsVip = forceVip || (!vipQuiet && Math.random() < vipChance);

    if (wantsVip) {
      if (this.vipQueue.length >= MAX_VIP_QUEUE_SIZE) {
        if (forceVip && (this.isCabAtLobbyOpen() || this.isCabUnstartedAtLobby())) {
          const vip = this.makePassenger(true, REGULAR_WAIT_LOCAL_X, forcedVipType);
          this.pendingVipChoice = vip;
          this.onVipArrived?.(vip);
          return vip;
        }
        return null;
      }

      const vip = this.makePassenger(true, VIP_QUEUE_LOCAL_X[this.vipQueue.length] ?? 150, forcedVipType);
      const canShowModal =
        (this.isCabAtLobbyOpen() || this.isCabUnstartedAtLobby()) &&
        !this.isModalOpen?.() &&
        this.pendingVipChoice === null &&
        Boolean(this.onVipArrived);

      if (canShowModal) {
        this.pendingVipChoice = vip;
        this.onVipArrived?.(vip);
      } else {
        this.addVipToLobby(vip);
        this.onToast?.(t("vip.arrived_title"));
      }
      return vip;
    }

    // Regular passenger: only spawn if no regular passenger is already waiting or aboard
    if (this.regularWaiting || (this.activePassenger && !this.activePassenger.isVip)) {
      return null;
    }
    const regular = this.spawnRegularPassenger(REGULAR_WAIT_LOCAL_X);
    if (regular && this.rushWaveRemaining > 0) {
      regular.isRushHour = true;
      this.rushWaveRemaining -= 1;
    }
    return regular;
  }

  /**
   * Deterministically spawns a guaranteed VIP into the Lobby queue (no popup interruption)
   * for Tutorial Step 5 so players never wait on RNG or get deadlocked on Basement costs.
   */
  public spawnTutorialVip(vipType: VipType = "big_spender"): QueuePassenger | null {
    if (this.activePassenger?.isVip) return this.activePassenger;
    if (this.vipQueue.length > 0) return this.vipQueue[0];
    const vip = this.makePassenger(true, VIP_QUEUE_LOCAL_X[0] ?? 96, vipType);
    this.addVipToLobby(vip);
    this.onToast?.(t("tut.vip_spawned_toast"));
    return vip;
  }

  public hasActiveVipAboard(): boolean {
    return this.activePassenger?.isVip === true;
  }

  private addVipToLobby(vip: QueuePassenger): boolean {
    if (this.vipQueue.length >= MAX_VIP_QUEUE_SIZE) {
      this.onToast?.(t("vip.lobby_full"));
      return false;
    }
    vip.entity.facingLeft = true;
    vip.entity.localX = VIP_QUEUE_LOCAL_X[this.vipQueue.length] ?? 150;
    this.vipQueue.push(vip);
    return true;
  }

  private compactVipQueue(): void {
    this.vipQueue.forEach((p, idx) => {
      p.entity.localX = VIP_QUEUE_LOCAL_X[idx] ?? 150;
    });
  }

  /**
   * Resolves the two-button VIP choice modal ("Use Now" vs "Keep in Lobby").
   */
  public resolvePendingVip(choice: "use_now" | "keep"): boolean {
    const vip = this.pendingVipChoice;
    this.pendingVipChoice = null;
    if (!vip) return false;

    if (choice === "keep") {
      return this.addVipToLobby(vip);
    }

    // Use Now: board VIP immediately onto cab (moving any unstarted regular passenger aside)
    if (this.isCabAtLobbyOpen() || this.isCabUnstartedAtLobby()) {
      if (this.activePassenger && !this.activePassenger.isVip && !this.regularWaiting) {
        this.activePassenger.entity.localX = REGULAR_WAIT_LOCAL_X;
        this.activePassenger.entity.facingLeft = true;
        this.regularWaiting = this.activePassenger;
      }
      this.startPassengerWalkIn(vip, REGULAR_WAIT_LOCAL_X);
      return true;
    }

    // Fallback if cab left Lobby before click
    this.onToast?.(t("elevator.busy"));
    return this.addVipToLobby(vip);
  }

  /**
   * Boards a waiting VIP from the Lobby queue directly onto the cab (index in vipQueue).
   */
  public boardVip(index = 0): boolean {
    if (index < 0 || index >= this.vipQueue.length) return false;
    if (!this.isCabAtLobbyOpen() && !this.isCabUnstartedAtLobby()) {
      this.onToast?.(t("elevator.busy"));
      return false;
    }
    const [vip] = this.vipQueue.splice(index, 1);
    this.compactVipQueue();

    // If a regular passenger was sitting unstarted at Lobby, have them step right back outside
    if (this.activePassenger && !this.activePassenger.isVip && !this.regularWaiting) {
      this.activePassenger.entity.localX = REGULAR_WAIT_LOCAL_X;
      this.activePassenger.entity.facingLeft = true;
      this.regularWaiting = this.activePassenger;
    }

    this.startPassengerWalkIn(vip, vip.entity.localX);
    AudioManager.getInstance().playTap();
    AudioManager.getInstance().haptic(10);
    return true;
  }

  /** Compatibility helper for boarding either a queued VIP or starting waiting regular passenger. */
  public boardPassenger(index = 0): boolean {
    if (this.vipQueue.length > index) {
      return this.boardVip(index);
    }
    if (this.regularWaiting && this.isCabAtLobbyOpen()) {
      const reg = this.regularWaiting;
      this.regularWaiting = null;
      this.startPassengerWalkIn(reg, reg.entity.localX);
      return true;
    }
    return false;
  }

  private startPassengerWalkIn(passenger: QueuePassenger, fromLocalX: number): void {
    this.activePassenger = passenger;
    this.activePassenger.entity.facingLeft = true; // Walking LEFT into elevator cab
    this.activePassenger.entity.walking = true;
    this.boardingFootX = SHAFT_WIDTH + fromLocalX;
    this.cabWorldY = Camera.getFloorTopWorldY(0) + CAB_FLOOR_OFFSET_Y;
    this.velocityY = 0;
    this.state = "boarding_walk";
  }

  private onDriveInputEngaged(): void {
    if (!this.activePassenger) return;
    this.controlsOpen = true;

    // If player grabs Up/Down while passenger is still walking onto the cab, seat them cleanly
    if (this.state === "boarding_walk") {
      this.boardingFootX = CAB_X + CAB_W / 2;
      this.activePassenger.entity.facingLeft = false;
      this.activePassenger.entity.walking = false;
      this.state = "boarded_waiting";
    }

    if (this.state === "boarded_waiting") {
      this.camera.setScrollLocked(true);
      if (this.doorOpen > 0.01) {
        this.state = "doors_closing";
      } else {
        this.doorOpen = 0;
        this.state = "riding";
      }
      return;
    }

    if (this.state === "settling") {
      this.camera.setScrollLocked(true);
      this.state = "riding";
    }
  }

  /**
   * Resolves the VIP drop-off confirmation modal shown when a VIP stops on a floor >= 1.
   * For vip_level_mover on any built Residential/Commercial floor, opens the free Move Level
   * picker without consuming the VIP until a destination swap is picked.
   */
  public resolveVipDropConfirm(choice: "use" | "keep_riding" | "return_lobby"): void {
    if (this.state !== "vip_confirm" || !this.activePassenger?.isVip) return;
    if (choice === "use") {
      if (this.activePassenger.vipType === "level_mover") {
        const gm = GameManager.getInstance();
        const dest = gm.getFloor(this.settleFloor);
        if (!dest || dest.floorIndex < 1 || dest.type === "lobby" || dest.type === "cargo_bay") {
          // Non-movable floor: show clear hint WITHOUT consuming VIP
          this.onToast?.(t("vip.mover_invalid_floor"));
          this.controlsOpen = true;
          this.touchDir = 0;
          this.keysHeld.clear();
          this.camera.setScrollLocked(true);
          this.state = "boarded_waiting";
          return;
        }
        // Built Residential or Commercial floor -> let player pick a free swap position
        if (gm.canRelocateFloor(this.settleFloor) && this.onLevelMoverRelocate) {
          this.onLevelMoverRelocate(this.settleFloor);
          return;
        }
      }
      this.completeDelivery(this.activePassenger, this.settleFloor);
      return;
    }
    if (choice === "return_lobby") {
      this.returnActiveVipToLobby();
      return;
    }
    // Keep riding: keep VIP aboard, close doors upstairs, keep Up/Down ready
    this.controlsOpen = true;
    this.touchDir = 0;
    this.keysHeld.clear();
    this.camera.setScrollLocked(true);
    this.state = "boarded_waiting";
  }

  /** Called by TowerView after MoveLevelModal successfully swaps two floors. */
  public finishLevelMoverRelocation(newFloorIndex: number, floorName: string, targetName?: string): void {
    if (this.state !== "vip_confirm" || !this.activePassenger?.isVip) return;
    const gm = GameManager.getInstance();
    const audio = AudioManager.getInstance();
    const passenger = this.activePassenger;

    audio.playBuild();
    audio.playDing();
    audio.haptic(18);

    const floorTopY = Camera.getFloorTopWorldY(newFloorIndex);
    const tip = Math.round(
      (20 + newFloorIndex * 12) * 2.5 * (1 + gm.getBuiltFloorCount() * 0.1),
    );
    gm.recordElevatorDelivery(true, tip);

    this.spawnPopup({
      kind: "text",
      x: SHAFT_WIDTH + 92,
      y: floorTopY + 24,
      text: "MOVED!",
      color: PALETTE.emeraldButton,
      durationSec: 1.6,
      worldSpace: true,
    });
    this.spawnPopup({
      kind: "heart",
      x: SHAFT_WIDTH + 54,
      y: floorTopY + 30,
      durationSec: 1.4,
      worldSpace: true,
    });
    this.spawnPopup({
      kind: "text",
      x: SHAFT_WIDTH + 128,
      y: floorTopY + 36,
      text: `+${tip}`,
      color: PALETTE.goldHighlight,
      durationSec: 1.4,
      worldSpace: true,
    });

    if (targetName) {
      this.onToast?.(t("vip.mover_done", { source: floorName, target: targetName }));
    }

    this.onPassengerDelivered?.({
      entity: passenger.entity,
      floorIndex: newFloorIndex,
      movedInNeighbor: null,
      isVip: true,
    });

    this.activePassenger = null;
    this.returningVipToLobby = false;
    this.controlsOpen = false;
    this.touchDir = 0;
    this.keysHeld.clear();
    this.camera.setScrollLocked(false);
    gm.evaluateTutorialProgress();
    this.state = "returning_wait";
    this.returnWaitSec = RETURN_DELAY_SEC;
  }

  /** Called when the player cancels MoveLevelModal — keeps the VIP unconsumed! */
  public cancelLevelMoverRelocation(): void {
    if (this.state !== "vip_confirm" || !this.activePassenger?.isVip) return;
    this.controlsOpen = true;
    this.touchDir = 0;
    this.keysHeld.clear();
    this.camera.setScrollLocked(true);
    this.state = "boarded_waiting";
  }

  /**
   * Returns the VIP currently inside the elevator back to the Arrivals Lobby VIP queue.
   */
  public returnActiveVipToLobby(): boolean {
    const vip = this.activePassenger;
    if (!vip || !vip.isVip) return false;
    if (this.vipQueue.length >= MAX_VIP_QUEUE_SIZE) {
      this.onToast?.(t("vip.lobby_full"));
      return false;
    }

    const lobbyCabY = Camera.getFloorTopWorldY(0) + CAB_FLOOR_OFFSET_Y;
    this.controlsOpen = false;
    this.touchDir = 0;
    this.keysHeld.clear();
    this.camera.setScrollLocked(false);

    if (Math.abs(this.cabWorldY - lobbyCabY) < 0.5) {
      this.activePassenger = null;
      this.returningVipToLobby = false;
      this.addVipToLobby(vip);
      this.onToast?.(t("vip.returned_toast"));
      this.state = "idle";
      return true;
    }

    // Upstairs: close sliding doors and ride smoothly back down to Floor 0 with VIP aboard
    this.returningVipToLobby = true;
    this.state = "returning_closing";
    return true;
  }

  private handleTap(pt: LogicalPoint): boolean {
    // 0. Check compact "LOBBY" return button beneath Up/Down panel when riding a VIP
    if (this.isControlsVisible() && this.activePassenger?.isVip && pointInRect(pt, this.returnLobbyRect)) {
      AudioManager.getInstance().playTap();
      AudioManager.getInstance().haptic(8);
      this.returnActiveVipToLobby();
      return true;
    }

    // 1. Consume taps over visible Up/Down control panel so it stays open
    if (this.isControlsVisible() && pointInRect(pt, this.panelRect)) {
      return true;
    }

    // 2. Check elevator cab hit box (generous padding for thumbs)
    const cabScreenY = this.camera.worldToScreenY(this.cabWorldY);
    const cabHitRect: Rect = { x: CAB_X - 2, y: cabScreenY - 4, w: CAB_W + 4, h: CAB_H + 6 };
    if (pointInRect(pt, cabHitRect)) {
      if (this.activePassenger && this.canDriveActivePassenger()) {
        this.controlsOpen = true;
        AudioManager.getInstance().playTap();
        AudioManager.getInstance().haptic(10);
        return true;
      }
      this.camera.panToFloor(0);
      AudioManager.getInstance().playTap();
      return true;
    }

    // 3. Check waiting VIPs in the 5-slot Lobby queue
    const lobbyScreenY = this.camera.worldToScreenY(Camera.getFloorTopWorldY(0));
    for (let i = 0; i < this.vipQueue.length; i++) {
      const px = SHAFT_WIDTH + this.vipQueue[i].entity.localX;
      const footY = lobbyScreenY + NPC_FOOT_Y;
      const hitRect: Rect = { x: px - 10, y: footY - 40, w: 20, h: 42 };
      if (pointInRect(pt, hitRect)) {
        this.controlsOpen = false;
        return this.boardVip(i);
      }
    }

    // 4. Tap away: hide the Up/Down overlay cleanly when tapping outside panel/cab/alert button
    if (this.controlsOpen) {
      this.setControlsOpen(false);
      AudioManager.getInstance().playTap();
      return true;
    }

    return false;
  }

  private handleControlDown(pt: LogicalPoint): boolean {
    if (!this.isControlsVisible()) return false;
    if (this.activePassenger?.isVip && pointInRect(pt, this.returnLobbyRect)) {
      // Let handleTap trigger return-to-lobby cleanly (don't start drag)
      return false;
    }
    if (pointInRect(pt, this.upBtnRect)) {
      this.touchDir = -1;
      AudioManager.getInstance().playTap();
      this.onDriveInputEngaged();
      return true;
    }
    if (pointInRect(pt, this.downBtnRect)) {
      this.touchDir = 1;
      AudioManager.getInstance().playTap();
      this.onDriveInputEngaged();
      return true;
    }
    return pointInRect(pt, this.panelRect);
  }

  private handleControlMove(pt: LogicalPoint): void {
    if (!this.isControlsVisible()) {
      this.touchDir = 0;
      return;
    }
    if (pointInRect(pt, this.upBtnRect)) {
      this.touchDir = -1;
      this.onDriveInputEngaged();
    } else if (pointInRect(pt, this.downBtnRect)) {
      this.touchDir = 1;
      this.onDriveInputEngaged();
    } else {
      this.touchDir = 0;
    }
  }

  private handleControlUp(): void {
    this.touchDir = 0;
  }

  private isValidDropFloor(passenger: QueuePassenger, floorIndex: number): boolean {
    if (passenger.isVip) {
      return floorIndex >= 1;
    }
    return floorIndex === passenger.targetFloor;
  }

  private completeDelivery(passenger: QueuePassenger, floorIndex: number): void {
    const gm = GameManager.getInstance();
    const audio = AudioManager.getInstance();

    audio.playDing();
    audio.haptic(15);

    const floorTopWorldY = Camera.getFloorTopWorldY(floorIndex);
    const tipMult = getFloorTipMultiplier(gm.getState().floors, floorIndex);
    const rushMult = passenger.isRushHour ? 2.0 : 1.0;
    const tip = Math.round(
      (20 + floorIndex * 12) *
        (passenger.isVip ? 2.5 : 1) *
        (1 + gm.getBuiltFloorCount() * 0.1) *
        tipMult *
        rushMult,
    );
    gm.recordElevatorDelivery(passenger.isVip, tip);

    // Step 11 / 15B: Update Elevator Combo Streak (non-overshoot deliveries within 55s idle window)
    if (this.overshotCurrentRide) {
      this.streakCount = 1;
      this.streakTimerSec = 55;
    } else {
      this.streakCount += 1;
      this.streakTimerSec = 55;
      if (this.streakCount >= 3) {
        this.spawnPopup({
          kind: "text",
          x: SHAFT_WIDTH + 64,
          y: floorTopWorldY + 18,
          text: `${t("streak.hot")} ${this.streakCount}x`,
          color: PALETTE.goldHighlight,
          durationSec: 1.5,
          worldSpace: true,
        });
        if (this.streakCount === 3) {
          this.onToast?.(t("streak.hot_toast", { count: this.streakCount }));
        }
      }
    }
    this.overshotCurrentRide = false;
    this.passedTargetDuringRide = false;

    this.spawnPopup({
      kind: "text",
      x: SHAFT_WIDTH + 34,
      y: floorTopWorldY + 34,
      text: `+${tip}`,
      color: PALETTE.goldHighlight,
      durationSec: 1.25,
      worldSpace: true,
    });

    // Step 18: Shareable Tourist VIP delivery -> Souvenir Stamp + tips + custom Tower Bulletin review
    if (passenger.tourist) {
      const floorName = gm.getFloor(floorIndex)?.name ?? `F${floorIndex + 1}`;
      gm.awardSouvenirStamp(passenger.tourist, floorName);
      audio.playPerfect();
      this.spawnPopup({
        kind: "text",
        x: SHAFT_WIDTH + 90,
        y: floorTopWorldY + 24,
        text: "STAMP +2C!",
        color: PALETTE.goldHighlight,
        durationSec: 1.8,
        worldSpace: true,
      });
      this.onToast?.(`${passenger.tourist.name} left a Souvenir Stamp & review! (+150, +2C)`);
    } else if (passenger.isVip && passenger.vipType) {
      // Execute VIP Powers on arrival (Step 9A)
      const power = gm.applyVipPower(passenger.vipType, floorIndex);
      if (power.kind === "big_spender") {
        const extra = power.coinsEarned ?? 0;
        if (extra > 0) {
          this.spawnPopup({
            kind: "text",
            x: SHAFT_WIDTH + 96,
            y: floorTopWorldY + 26,
            text: `+${extra}`,
            color: PALETTE.goldHighlight,
            durationSec: 1.5,
            worldSpace: true,
          });
        }
        this.onToast?.(
          power.tierName
            ? t("vip.power.big_spender", { tier: power.tierName, coins: extra })
            : t("vip.power.big_spender_empty", { coins: extra }),
        );
      } else if (power.kind === "level_mover") {
        if (power.finishedConstruction) {
          audio.playBuild();
          this.spawnPopup({
            kind: "text",
            x: SHAFT_WIDTH + 90,
            y: floorTopWorldY + 24,
            text: "BUILT!",
            color: PALETTE.emeraldButton,
            durationSec: 1.5,
            worldSpace: true,
          });
          this.onToast?.(t("vip.power.level_mover_build", { floor: power.floorName }));
        } else if ((power.restockedCount ?? 0) > 0) {
          audio.playPerfect();
          this.spawnPopup({
            kind: "text",
            x: SHAFT_WIDTH + 90,
            y: floorTopWorldY + 24,
            text: `2.0x x${power.restockedCount}`,
            color: PALETTE.goldHighlight,
            durationSec: 1.5,
            worldSpace: true,
          });
          this.onToast?.(t("vip.power.level_mover_stock", { count: power.restockedCount ?? 0 }));
        } else {
          this.onToast?.(t("vip.power.level_mover_none", { floor: power.floorName }));
        }
      } else if (power.kind === "celebrity") {
        if (power.convertedNeighborName && (power.crystalsAwarded ?? 0) > 0) {
          audio.playPerfect();
          this.spawnPopup({
            kind: "text",
            x: SHAFT_WIDTH + 90,
            y: floorTopWorldY + 24,
            text: "+2C DREAM!",
            color: PALETTE.cyanBevel,
            durationSec: 1.5,
            worldSpace: true,
          });
          this.onToast?.(t("vip.power.celebrity", { name: power.convertedNeighborName }));
        } else {
          this.onToast?.(t("vip.power.celebrity_none", { floor: power.floorName }));
        }
      }
    }

    // Reduce active construction timer by 60s ("-1 MIN!")
    const reduced = gm.applyElevatorTimerReduction(floorIndex, 60);
    if (reduced > 0) {
      this.spawnPopup({
        kind: "text",
        x: SHAFT_WIDTH + 108,
        y: floorTopWorldY + 38,
        text: t("hud.one_min"),
        color: PALETTE.cyanBevel,
        durationSec: 1.35,
        worldSpace: true,
      });
    }

    // Auto-move non-VIP passengers ONLY when delivered to an open built Residential floor
    let movedInNeighbor: NeighborData | null = null;
    const destFloor = gm.getFloor(floorIndex);
    if (
      !passenger.isVip &&
      destFloor &&
      destFloor.type === "residential" &&
      destFloor.constructionRemainingSec <= 0 &&
      destFloor.residentIds.length < 4
    ) {
      movedInNeighbor = gm.moveInNewNeighbor(passenger.species, passenger.hatId, floorIndex);
      if (movedInNeighbor) {
        const homeTopY = Camera.getFloorTopWorldY(movedInNeighbor.homeFloorIndex);
        this.spawnPopup({
          kind: "heart",
          x: SHAFT_WIDTH + 54,
          y: homeTopY + 30,
          durationSec: 1.35,
          worldSpace: true,
        });
      }
    }

    // Transfer the delivered sprite directly onto the destination floor's active entity list
    this.onPassengerDelivered?.({
      entity: passenger.entity,
      floorIndex,
      movedInNeighbor,
      isVip: passenger.isVip,
    });

    this.activePassenger = null;
    this.returningVipToLobby = false;
    this.controlsOpen = false;
    this.touchDir = 0;
    this.keysHeld.clear();
    this.camera.setScrollLocked(false);
    gm.evaluateTutorialProgress();
    this.state = "returning_wait";
    this.returnWaitSec = RETURN_DELAY_SEC;
  }

  private stepDoors(dtSec: number, target: 0 | 1): boolean {
    if (this.getReducedMotion()) {
      this.doorOpen = target;
      return true;
    }
    const delta = DOOR_SPEED * dtSec;
    if (target > this.doorOpen) {
      this.doorOpen = Math.min(1, this.doorOpen + delta);
    } else if (target < this.doorOpen) {
      this.doorOpen = Math.max(0, this.doorOpen - delta);
    }
    return Math.abs(this.doorOpen - target) <= 0.001;
  }

  public update(dtSec: number): void {
    const gm = GameManager.getInstance();
    const reducedMotion = this.getReducedMotion();
    this.pulseTimeSec += dtSec;

    // Step 11 / 15B: 55s idle streak countdown between rides (paused while actively riding)
    const passengerWaitingOrAboard =
      this.activePassenger !== null ||
      this.regularWaiting !== null ||
      this.vipQueue.length > 0;
    if (this.streakCount > 0 && passengerWaitingOrAboard && !this.isActivelyRiding()) {
      this.streakTimerSec = Math.max(0, this.streakTimerSec - dtSec);
      if (this.streakTimerSec <= 0) {
        this.streakCount = 0;
        this.overshotCurrentRide = false;
        this.passedTargetDuringRide = false;
      }
    }

    // Animate waiting VIPs in Lobby (gentle calm idle breathing)
    for (const p of this.vipQueue) {
      p.entity.updateIdleOnly(dtSec);
    }
    if (this.regularWaiting) {
      this.regularWaiting.entity.updateIdleOnly(dtSec);
    }

    // Spawn timer (8–14s): VIPs fill up to 5 Lobby slots; regular spawns when none waiting/aboard
    const canSpawnRegular = !this.regularWaiting && !(this.activePassenger && !this.activePassenger.isVip);
    const canSpawnVip =
      gm.getState().tutorialCompleted &&
      this.vipQueue.length < MAX_VIP_QUEUE_SIZE;
    if (canSpawnRegular || canSpawnVip) {
      this.spawnTimerSec -= dtSec;
      if (this.spawnTimerSec <= 0) {
        if (!canSpawnRegular && canSpawnVip) {
          // Regular passenger already waiting/riding; roll strictly for a VIP arrival
          if (Math.random() < 0.3 * gm.getRooftopVipRateMultiplier()) {
            this.spawnPassenger(true);
          }
        } else {
          this.spawnPassenger(false);
        }
        this.resetSpawnTimer();
      }
    }

    const maxFloor = Math.max(1, gm.getMaxFloorIndex());
    const minCabY = Camera.getFloorTopWorldY(maxFloor) + CAB_FLOOR_OFFSET_Y;
    const maxCabY = Camera.getFloorTopWorldY(0) + CAB_FLOOR_OFFSET_Y;
    const maxSpeed = this.getSpeedPxPerSec();

    switch (this.state) {
      case "idle": {
        this.cabWorldY = maxCabY;
        this.velocityY = 0;
        const doorsOpened = this.stepDoors(dtSec, 1);
        // Authentic TDS auto-boarding: regular arriving passenger walks straight on when doors open
        if (doorsOpened && this.regularWaiting && !this.activePassenger) {
          const reg = this.regularWaiting;
          this.regularWaiting = null;
          this.startPassengerWalkIn(reg, reg.entity.localX);
        }
        return;
      }

      case "boarding_walk": {
        this.stepDoors(dtSec, 1);
        if (!this.activePassenger) {
          this.state = "idle";
          return;
        }
        const cabCenterX = CAB_X + CAB_W / 2;
        this.activePassenger.entity.facingLeft = true;
        this.activePassenger.entity.advanceBounce(dtSec, true, BOARD_WALK_SPEED);
        this.boardingFootX -= BOARD_WALK_SPEED * dtSec;
        if (this.boardingFootX <= cabCenterX) {
          this.boardingFootX = cabCenterX;
          this.activePassenger.entity.facingLeft = false; // Face doorway (right)
          this.activePassenger.entity.walking = false;
          this.state = "boarded_waiting";
        }
        return;
      }

      case "boarded_waiting": {
        if (!this.activePassenger) {
          this.state = "idle";
          return;
        }
        this.activePassenger.entity.updateIdleOnly(dtSec);
        const atLobby = Math.abs(this.cabWorldY - maxCabY) < 0.5;
        this.stepDoors(dtSec, atLobby ? 1 : 0);
        if (this.getActiveDirection() !== 0) {
          this.onDriveInputEngaged();
        }
        return;
      }

      case "doors_closing": {
        if (!this.activePassenger) {
          this.state = "returning_closing";
          return;
        }
        this.activePassenger.entity.updateIdleOnly(dtSec);
        const closed = this.stepDoors(dtSec, 0);
        if (closed) {
          if (this.getActiveDirection() !== 0) {
            this.state = "riding";
          } else {
            // Player released early before doors finished closing — stay ready with closed doors
            this.state = "boarded_waiting";
          }
        }
        return;
      }

      case "riding": {
        if (!this.activePassenger) {
          this.state = "returning_closing";
          return;
        }
        this.doorOpen = 0;
        this.activePassenger.entity.updateIdleOnly(dtSec);
        const dir = this.getActiveDirection();

        if (dir !== 0) {
          // Smooth TDS acceleration (slightly crisper when reversing direction)
          const reversing = this.velocityY !== 0 && Math.sign(this.velocityY) !== dir;
          const accel = maxSpeed * (reversing ? 6.0 : 3.8);
          this.velocityY += dir * accel * dtSec;
          this.velocityY = Math.max(-maxSpeed, Math.min(maxSpeed, this.velocityY));
        } else {
          // Brief smooth coasting deceleration on release
          const decel = maxSpeed * 3.6;
          if (Math.abs(this.velocityY) <= decel * dtSec) {
            this.velocityY = 0;
          } else {
            this.velocityY -= Math.sign(this.velocityY) * decel * dtSec;
          }
        }

        const nextY = this.cabWorldY + this.velocityY * dtSec;
        if (nextY <= minCabY) {
          this.cabWorldY = minCabY;
          this.velocityY = 0;
        } else if (nextY >= maxCabY) {
          this.cabWorldY = maxCabY;
          this.velocityY = 0;
        } else {
          this.cabWorldY = nextY;
        }

        // Detect overshoot on regular passenger rides (passed above target floor doorway by > 16px)
        if (!this.activePassenger.isVip && this.activePassenger.targetFloor !== null) {
          const targetCabY = Camera.getFloorTopWorldY(this.activePassenger.targetFloor) + CAB_FLOOR_OFFSET_Y;
          if (this.cabWorldY < targetCabY - 16) {
            this.passedTargetDuringRide = true;
            this.overshotCurrentRide = true;
          } else if (this.passedTargetDuringRide && this.cabWorldY > targetCabY + 16) {
            this.overshotCurrentRide = true;
          }
        }

        // Once coasting settles down (or hits shaft end), float gently to the closest floor stop
        if (dir === 0 && Math.abs(this.velocityY) <= 12) {
          this.settleFloor = this.getNearestFloorIndex(this.cabWorldY);
          this.state = "settling";
        }

        this.camera.followWorldY(this.cabWorldY + CAB_H / 2, dtSec);
        return;
      }

      case "settling": {
        if (!this.activePassenger) {
          this.state = "returning_closing";
          return;
        }
        this.doorOpen = 0;
        this.activePassenger.entity.updateIdleOnly(dtSec);

        // Player can grab Up/Down at any moment during settle to resume riding immediately
        if (this.getActiveDirection() !== 0) {
          this.state = "riding";
          return;
        }

        const targetY = Camera.getFloorTopWorldY(this.settleFloor) + CAB_FLOOR_OFFSET_Y;
        const diff = targetY - this.cabWorldY;
        if (Math.abs(diff) <= 0.35 || reducedMotion) {
          this.cabWorldY = targetY;
          this.velocityY = 0;
          if (this.isValidDropFloor(this.activePassenger, this.settleFloor)) {
            this.state = "doors_opening";
          } else {
            AudioManager.getInstance().playTap();
            if (this.activePassenger.isVip && this.activePassenger.vipType === "level_mover" && this.settleFloor <= 0) {
              this.onToast?.(t("vip.mover_invalid_floor"));
            }
            if (this.settleFloor === 0) {
              this.camera.setScrollLocked(false);
            }
            this.state = "boarded_waiting";
          }
        } else {
          // Gentle float/ease back to the nearest floor doorway (never faster than ~55% cruise speed)
          const dt = Math.min(0.05, Math.max(0.001, dtSec));
          const maxSettleSpeed = Math.max(36, maxSpeed * 0.55);
          const easedStep = diff * (1 - Math.exp(-5.2 * dt));
          const maxStep = maxSettleSpeed * dt;
          const step = Math.abs(easedStep) > maxStep ? Math.sign(easedStep) * maxStep : easedStep;
          this.cabWorldY += step;
          this.velocityY = step / dt;
        }

        this.camera.followWorldY(this.cabWorldY + CAB_H / 2, dtSec);
        return;
      }

      case "doors_opening": {
        if (!this.activePassenger) {
          this.state = "returning_wait";
          this.returnWaitSec = RETURN_DELAY_SEC;
          return;
        }
        this.activePassenger.entity.updateIdleOnly(dtSec);
        const opened = this.stepDoors(dtSec, 1);
        if (opened) {
          if (this.activePassenger.isVip && this.onVipDropConfirm) {
            const floor = gm.getFloor(this.settleFloor);
            const floorName = floor?.name ?? `Floor ${this.settleFloor}`;
            this.state = "vip_confirm";
            this.onVipDropConfirm({
              vip: this.activePassenger,
              floorIndex: this.settleFloor,
              floorName,
            });
          } else {
            this.completeDelivery(this.activePassenger, this.settleFloor);
          }
        }
        return;
      }

      case "vip_confirm": {
        this.doorOpen = 1;
        if (this.activePassenger) {
          this.activePassenger.entity.updateIdleOnly(dtSec);
        }
        return;
      }

      case "returning_wait": {
        this.stepDoors(dtSec, 1);
        this.returnWaitSec -= dtSec;
        if (this.returnWaitSec <= 0) {
          this.state = "returning_closing";
        }
        return;
      }

      case "returning_closing": {
        const closed = this.stepDoors(dtSec, 0);
        if (closed) {
          this.returnCruiseActive = true;
          this.state = "returning";
        }
        return;
      }

      case "returning": {
        this.doorOpen = 0;
        const diff = maxCabY - this.cabWorldY;
        const returnMax = maxSpeed * 1.15;
        const finishReturn = () => {
          this.cabWorldY = maxCabY;
          this.velocityY = 0;
          this.returnCruiseActive = false;
          if (this.returningVipToLobby && this.activePassenger?.isVip) {
            const vip = this.activePassenger;
            this.activePassenger = null;
            this.returningVipToLobby = false;
            this.addVipToLobby(vip);
            this.onToast?.(t("vip.returned_toast"));
          }
          this.state = "idle";
        };
        if (Math.abs(diff) <= 0.5 || (reducedMotion && this.returnCruiseActive)) {
          finishReturn();
        } else {
          // Smooth accelerate then gently ease into Floor 0
          const desiredVel = Math.sign(diff) * Math.min(returnMax, Math.max(18, Math.abs(diff) * 4.5));
          const accel = returnMax * 4.2;
          const dv = desiredVel - this.velocityY;
          if (Math.abs(dv) <= accel * dtSec) {
            this.velocityY = desiredVel;
          } else {
            this.velocityY += Math.sign(dv) * accel * dtSec;
          }
          const nextY = this.cabWorldY + this.velocityY * dtSec;
          if ((diff > 0 && nextY >= maxCabY) || (diff < 0 && nextY <= maxCabY)) {
            finishReturn();
          } else {
            this.cabWorldY = nextY;
          }
        }
        return;
      }
    }
  }

  public renderWorld(ctx: CanvasRenderingContext2D, reducedMotion: boolean): void {
    const lobbyScreenY = this.camera.worldToScreenY(Camera.getFloorTopWorldY(0));
    const isRaining = SkyWeatherSystem.getInstance().isCozyRain();

    // 1. Render up to 5 waiting VIPs inside Floor 0 (Arrivals)
    for (const p of this.vipQueue) {
      const footX = Math.round(SHAFT_WIDTH + p.entity.localX);
      const footY = Math.round(lobbyScreenY + NPC_FOOT_Y);
      p.entity.renderAtFoot(ctx, this.assets, footX, footY, reducedMotion);
      const headTopY = footY - 22 + getHeadTopOffset(p.entity.speciesKey);
      if (isRaining) {
        this.assets.drawSprite(ctx, "umbrella_tiny", footX - 6, headTopY - 10, 12, 12);
      }
      this.renderPassengerBubble(ctx, p, footX, headTopY - (isRaining ? 16 : 8));
    }

    // 2. Render any unboarded regular passenger waiting at Arrivals doorway
    if (this.regularWaiting) {
      const footX = Math.round(SHAFT_WIDTH + this.regularWaiting.entity.localX);
      const footY = Math.round(lobbyScreenY + NPC_FOOT_Y);
      this.regularWaiting.entity.renderAtFoot(ctx, this.assets, footX, footY, reducedMotion);
      const headTopY = footY - 22 + getHeadTopOffset(this.regularWaiting.entity.speciesKey);
      const hatOffset = this.regularWaiting.hatId !== "none" ? 4 : 0;
      if (isRaining) {
        this.assets.drawSprite(ctx, "umbrella_tiny", footX - 6, headTopY - 10 - hatOffset, 12, 12);
      }
      const bubbleY = headTopY - (isRaining ? 16 : 8) - hatOffset;
      this.renderPassengerBubble(ctx, this.regularWaiting, footX, bubbleY);
    }

    // 3. Render 30x46px elevator cab interior at x = 3
    const cabScreenY = Math.round(this.camera.worldToScreenY(this.cabWorldY));
    const alignedValid =
      this.activePassenger !== null &&
      this.state === "settling" &&
      this.isValidDropFloor(this.activePassenger, this.settleFloor);
    const waitingPulse =
      this.activePassenger !== null &&
      !this.controlsOpen &&
      this.canDriveActivePassenger() &&
      (reducedMotion || Math.sin(this.pulseTimeSec * 4.5) > -0.2);

    if (alignedValid || waitingPulse) {
      ctx.save();
      ctx.globalAlpha = alignedValid ? 0.95 : 0.72;
      ctx.fillStyle = PALETTE.goldHighlight;
      ctx.fillRect(CAB_X - 1, cabScreenY - 1, CAB_W + 2, CAB_H + 2);
      ctx.restore();
    }

    const cabKey = getCabVisualSpec(GameManager.getInstance().getEquippedCabId()).spriteKey;
    this.assets.drawSprite(ctx, cabKey, CAB_X, cabScreenY, CAB_W, CAB_H);

    // 3b. Step 11 HOT STREAK gold sparkles around the cab
    if (this.isHotStreak()) {
      const sparkleCount = reducedMotion ? 2 : 5;
      for (let i = 0; i < sparkleCount; i++) {
        const phase = this.pulseTimeSec * 4.2 + i * 1.4;
        const sx = Math.round(CAB_X + (i % 2 === 0 ? -1 : CAB_W + 1) + Math.sin(phase) * 2);
        const sy = Math.round(cabScreenY + 8 + ((i * 9 + this.pulseTimeSec * 18) % 34));
        ctx.fillStyle = i % 2 === 0 ? "#ffe484" : "#fff9d6";
        ctx.fillRect(sx, sy, 2, 2);
      }
      // Compact honey-gold streak badge pinned near bottom-right of cab frame
      const badgeLabel = t("streak.badge", { count: this.streakCount });
      const bw = Math.max(14, this.assets.measurePixelText(badgeLabel) + 6);
      const bx = CAB_X + CAB_W - bw + 2;
      const by = cabScreenY + CAB_H - 9;
      ctx.fillStyle = PALETTE.inkOutline;
      ctx.fillRect(bx, by, bw, 10);
      ctx.fillStyle = COZY_PALETTE.honeyGold;
      ctx.fillRect(bx + 1, by + 1, bw - 2, 8);
      this.assets.drawPixelText(ctx, badgeLabel, bx + bw / 2, by + 5, COZY_PALETTE.espressoInk, {
        align: "center",
        baseline: "middle",
      });
    }

    // 4. Render passenger inside cab (clipped cleanly to doorway when riding / doors sliding)
    if (this.activePassenger && this.state !== "boarding_walk") {
      const passFootX = Math.round(CAB_X + CAB_W / 2);
      const passFootY = Math.round(cabScreenY + 41);
      ctx.save();
      ctx.beginPath();
      ctx.rect(CAB_X + DOOR_INNER_X, cabScreenY + DOOR_INNER_Y, DOOR_INNER_W, DOOR_INNER_H);
      ctx.clip();
      this.activePassenger.entity.renderAtFoot(ctx, this.assets, passFootX, passFootY, reducedMotion);
      ctx.restore();
    }

    // 5. Render crisp two-panel pixel-art sliding doors clipped strictly to cab doorway
    this.renderSlidingDoors(ctx, cabScreenY);

    // 6. Render walking-in passenger (on top of floor/shaft seam so walk-in looks continuous)
    if (this.activePassenger && this.state === "boarding_walk") {
      const footX = Math.round(this.boardingFootX);
      const footY = Math.round(lobbyScreenY + NPC_FOOT_Y);
      this.activePassenger.entity.renderAtFoot(ctx, this.assets, footX, footY, reducedMotion);
      const headTopY = footY - 22 + getHeadTopOffset(this.activePassenger.entity.speciesKey);
      const bubbleY = this.activePassenger.hatId !== "none" ? headTopY - 12 : headTopY - 8;
      this.renderPassengerBubble(ctx, this.activePassenger, footX, bubbleY);
    }

    // 7. Render bubble above cab dome while passenger is aboard
    if (this.activePassenger && this.state !== "boarding_walk") {
      const passFootX = Math.round(CAB_X + CAB_W / 2);
      this.renderPassengerBubble(ctx, this.activePassenger, passFootX, cabScreenY - 4);
    }
  }

  private renderSlidingDoors(ctx: CanvasRenderingContext2D, cabScreenY: number): void {
    if (this.doorOpen >= 0.999) return;

    const innerX = CAB_X + DOOR_INNER_X;
    const innerY = cabScreenY + DOOR_INNER_Y;
    const slideOffset = Math.round(this.doorOpen * DOOR_PANEL_W);
    const leftX = innerX - slideOffset;
    const rightX = innerX + DOOR_PANEL_W + slideOffset;

    ctx.save();
    ctx.beginPath();
    ctx.rect(innerX, innerY, DOOR_INNER_W, DOOR_INNER_H);
    ctx.clip();

    // Subtle bright doorway crack highlight as doors glide apart
    if (this.doorOpen > 0.04 && this.doorOpen < 0.85) {
      ctx.fillStyle = "rgba(255, 240, 200, 0.22)";
      ctx.fillRect(innerX + DOOR_PANEL_W - slideOffset, innerY, slideOffset * 2, DOOR_INNER_H);
    }

    this.drawDoorPanel(ctx, leftX, innerY, DOOR_PANEL_W, DOOR_INNER_H, "left");
    this.drawDoorPanel(ctx, rightX, innerY, DOOR_PANEL_W, DOOR_INNER_H, "right");
    ctx.restore();
  }

  private drawDoorPanel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    side: "left" | "right",
  ): void {
    // Dark outline base
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(x, y, w, h);

    // Warm mahogany wood panel matching elevator_cab.png
    ctx.fillStyle = "#824e32";
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

    // Top/edge warm highlight bevel
    ctx.fillStyle = "#a86b3e";
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
    if (side === "left") {
      ctx.fillRect(x + 1, y + 1, 1, h - 2);
    } else {
      ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
    }

    // Recessed lower wainscoting
    ctx.fillStyle = "#593629";
    ctx.fillRect(x + 2, y + 15, w - 4, 10);
    ctx.fillStyle = "#6e432e";
    ctx.fillRect(x + 3, y + 16, w - 6, 8);

    // Narrow frosted brass-trimmed upper window slit
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(x + 3, y + 4, w - 6, 9);
    ctx.fillStyle = "#3e3547";
    ctx.fillRect(x + 4, y + 5, w - 8, 7);
    ctx.fillStyle = "#d4b27a";
    ctx.fillRect(x + 4, y + 5, 1, 7);

    // Center brass handle near meeting seam
    const handleX = side === "left" ? x + w - 2 : x + 1;
    ctx.fillStyle = PALETTE.goldHighlight;
    ctx.fillRect(handleX, y + 15, 1, 4);
  }

  public renderControls(ctx: CanvasRenderingContext2D): void {
    if (!this.isControlsVisible()) return;

    const p = this.panelRect;
    // Cozy oak/walnut beveled elevator control frame matching main screen HUD
    drawOakFrame(ctx, p.x, p.y, p.w, p.h);

    const dir = this.getActiveDirection();
    const upOffset = dir === -1 ? 1 : 0;
    drawBevelButton(
      ctx,
      this.upBtnRect.x,
      this.upBtnRect.y + upOffset,
      this.upBtnRect.w,
      this.upBtnRect.h,
      dir === -1 ? "honey" : "parchment",
    );
    this.drawCozyArrow(
      ctx,
      this.upBtnRect.x + this.upBtnRect.w / 2,
      this.upBtnRect.y + this.upBtnRect.h / 2 + upOffset,
      "up",
    );

    const downOffset = dir === 1 ? 1 : 0;
    drawBevelButton(
      ctx,
      this.downBtnRect.x,
      this.downBtnRect.y + downOffset,
      this.downBtnRect.w,
      this.downBtnRect.h,
      dir === 1 ? "honey" : "parchment",
    );
    this.drawCozyArrow(
      ctx,
      this.downBtnRect.x + this.downBtnRect.w / 2,
      this.downBtnRect.y + this.downBtnRect.h / 2 + downOffset,
      "down",
    );

    // Compact "LOBBY" return button strictly when riding a VIP
    if (this.activePassenger?.isVip) {
      const r = this.returnLobbyRect;
      const lobbyFull = this.vipQueue.length >= MAX_VIP_QUEUE_SIZE;
      drawBevelButton(ctx, r.x, r.y, r.w, r.h, lobbyFull ? "parchment" : "honey");
      this.assets.drawPixelText(
        ctx,
        t("vip.to_lobby_btn"),
        r.x + r.w / 2,
        r.y + r.h / 2,
        lobbyFull ? COZY_PALETTE.espressoMuted : COZY_PALETTE.espressoInk,
        {
          align: "center",
          baseline: "middle",
          maxWidth: r.w - 6,
        },
      );
    }
  }

  private drawCozyArrow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    direction: "up" | "down",
  ): void {
    const x = Math.round(cx);
    const y = Math.round(cy);
    ctx.fillStyle = COZY_PALETTE.walnutWood;
    if (direction === "up") {
      ctx.fillRect(x - 1, y - 6, 2, 2);
      ctx.fillRect(x - 3, y - 4, 6, 2);
      ctx.fillRect(x - 5, y - 2, 10, 2);
      ctx.fillRect(x - 7, y, 14, 2);
      ctx.fillRect(x - 3, y + 2, 6, 5);
    } else {
      ctx.fillRect(x - 3, y - 7, 6, 5);
      ctx.fillRect(x - 7, y - 2, 14, 2);
      ctx.fillRect(x - 5, y, 10, 2);
      ctx.fillRect(x - 3, y + 2, 6, 2);
      ctx.fillRect(x - 1, y + 4, 2, 2);
    }
  }

  /**
   * Action-Tray Elevator Alert button is rendered by HUDRenderer at y = 334 (Step 9A).
   * Kept as a no-op stub for compatibility with external callers.
   */
  public renderAlertButton(_ctx: CanvasRenderingContext2D): void {
    // Owned by HUDRenderer.render()
  }

  private renderPassengerBubble(
    ctx: CanvasRenderingContext2D,
    passenger: QueuePassenger,
    centerX: number,
    centerY: number,
  ): void {
    const label = passenger.isVip ? t("hud.vip") : String(passenger.targetFloor ?? 1);
    const w = Math.max(14, this.assets.measurePixelText(label) + 6);
    const h = 11;
    const x = Math.round(centerX - w / 2);
    const y = Math.round(centerY - h / 2);

    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = passenger.isVip ? PALETTE.goldHighlight : "#fff6e5";
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(Math.round(centerX - 1), y + h, 3, 2);
    ctx.fillStyle = passenger.isVip ? PALETTE.goldHighlight : "#fff6e5";
    ctx.fillRect(Math.round(centerX), y + h - 1, 1, 2);

    this.assets.drawPixelText(
      ctx,
      label,
      centerX,
      y + h / 2,
      PALETTE.inkOutline,
      {
        align: "center",
        baseline: "middle",
      },
    );
  }

  public destroy(): void {
    this.input.setPointerInterceptor(null, "elevator");
    for (const off of this.cleanups) off();
    this.cleanups.length = 0;
  }
}
