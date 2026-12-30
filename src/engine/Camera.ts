import { BOTTOM_HUD_HEIGHT, FLOOR_HEIGHT, TOP_HUD_HEIGHT, VIEWPORT_H } from "../config/ThemeConstants";
import { GameManager } from "../systems/GameManager";

/** Space left above the top built floor so the floating gold ADD LEVEL button sits cleanly in open sky. */
export const ADD_LEVEL_HEADROOM = FLOOR_HEIGHT; // 68px

/**
 * Vertical touch-drag tower camera with dynamic floor-bounds clamping,
 * smooth velocity inertia, `panToFloor()`, and automatic modal pause.
 */
export class Camera {
  private y = 0;
  private frameY = 0;
  private velocityY = 0;
  private targetY: number | null = null;
  private paused = false;
  private scrollLocked = false;
  private userScrollLocked = false;
  private isDragging = false;
  private shakeTimerSec = 0;
  private shakeDurationSec = 0;
  private shakeIntensityPx = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private isModalOpenFn: () => boolean;
  private getReducedMotionFn: () => boolean;

  constructor(
    options: {
      isModalOpen?: () => boolean;
      getReducedMotion?: () => boolean;
    } = {},
  ) {
    this.isModalOpenFn = options.isModalOpen ?? (() => false);
    this.getReducedMotionFn = options.getReducedMotion ?? (() => false);
    // Start cleanly showing sub-level (-1), Arrivals (0), Cozy Paw Apts (1), Whisker Cafe (2) & ADD LEVEL slot
    const { maxY } = this.getBounds();
    this.y = maxY;
    this.frameY = Math.round(maxY);
  }

  /**
   * Snap camera scrollY once per rendered frame so floors, shaft, elevator cab,
   * and NPCs never split across sub-pixel rounding boundaries during motion.
   */
  public beginFrame(): number {
    this.frameY = Math.round(this.y);
    return this.frameY;
  }

  /** Triggers a subtle pixel-snapped camera shake (default 2px); silently skipped if reducedMotion is enabled. */
  public shake(intensityPx = 2, durationSec = 0.16): void {
    if (this.getReducedMotionFn()) return;
    this.shakeIntensityPx = Math.max(0, Math.min(3, Math.round(intensityPx)));
    this.shakeDurationSec = Math.max(0.05, durationSec);
    this.shakeTimerSec = this.shakeDurationSec;
  }

  public getShakeOffset(): { x: number; y: number } {
    if (this.getReducedMotionFn() || this.shakeTimerSec <= 0) {
      return { x: 0, y: 0 };
    }
    return { x: this.shakeOffsetX, y: this.shakeOffsetY };
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.velocityY = 0;
      this.isDragging = false;
      this.shakeTimerSec = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  public setScrollLocked(locked: boolean): void {
    this.scrollLocked = locked;
    if (locked) {
      this.velocityY = 0;
      this.isDragging = false;
      this.targetY = null;
    }
  }

  public isScrollLocked(): boolean {
    return this.scrollLocked;
  }

  /** Blocks manual drag/wheel input during tutorial spotlight without cancelling auto-pan. */
  public setUserScrollLocked(locked: boolean): void {
    this.userScrollLocked = locked;
    if (locked) {
      this.velocityY = 0;
      this.isDragging = false;
    }
  }

  public isUserScrollLocked(): boolean {
    return this.userScrollLocked;
  }

  public isPaused(): boolean {
    return this.paused || this.isModalOpenFn();
  }

  public followWorldY(worldCenterY: number, dtSec: number): void {
    const { minY, maxY } = this.getBounds();
    const playCenter = (TOP_HUD_HEIGHT + (VIEWPORT_H - BOTTOM_HUD_HEIGHT)) / 2;
    const target = Math.max(minY, Math.min(maxY, worldCenterY - playCenter));
    if (this.getReducedMotionFn()) {
      this.y = target;
    } else {
      const k = 1 - Math.exp(-12 * Math.min(0.05, Math.max(0, dtSec)));
      this.y += (target - this.y) * k;
    }
    this.velocityY = 0;
  }

  public getY(): number {
    return this.y;
  }

  /**
   * Logical world Y of a floor's top edge (header bar).
   * Floor 0 (Arrivals) = 0, Floor 1 = -68, Floor 2 = -136, Floor -1 = +68.
   */
  public static getFloorTopWorldY(floorIndex: number): number {
    return -floorIndex * FLOOR_HEIGHT;
  }

  public worldToScreenY(worldY: number): number {
    return Math.round(worldY - this.frameY);
  }

  public screenToWorldY(screenY: number): number {
    return screenY + this.frameY;
  }

  /**
   * Dynamic vertical scroll bounds derived directly from GameManager's
   * getMinFloorIndex() and getMaxFloorIndex().
   */
  public getBounds(): { minY: number; maxY: number } {
    const gm = GameManager.getInstance();
    const minFloor = gm.getMinFloorIndex();
    const maxFloor = gm.getMaxFloorIndex();
    const playTop = TOP_HUD_HEIGHT;
    const playBottom = VIEWPORT_H - BOTTOM_HUD_HEIGHT;

    // Lowest floor + optional EXCAVATE SUB-LEVEL button space below (clears the floating Action Tray)
    const excavateSpace = minFloor > -5 ? 72 : 0;
    const lowestBottomWorldY = (-minFloor + 1) * FLOOR_HEIGHT + excavateSpace;
    const maxY = lowestBottomWorldY - playBottom;

    // Permanent Living Rooftop Terrace sits at maxFloor + 1, with sky headroom above it for ADD LEVEL
    const highestTopWorldY = -(maxFloor + 1) * FLOOR_HEIGHT - ADD_LEVEL_HEADROOM;
    const minY = highestTopWorldY - playTop;

    if (minY > maxY) {
      return { minY: maxY, maxY };
    }
    return { minY, maxY };
  }

  public clamp(): void {
    const { minY, maxY } = this.getBounds();
    if (this.y < minY) {
      this.y = minY;
      this.velocityY = 0;
    } else if (this.y > maxY) {
      this.y = maxY;
      this.velocityY = 0;
    }
  }

  public beginDrag(): void {
    if (this.isPaused() || this.scrollLocked || this.userScrollLocked) return;
    this.isDragging = true;
    this.velocityY = 0;
    this.targetY = null;
  }

  /**
   * Scroll vertically by logical pointer deltaY (finger dragging DOWN moves view UP -> subtract dy).
   */
  public dragBy(deltaScreenY: number, dtSec: number): void {
    if (this.isPaused() || this.scrollLocked || this.userScrollLocked) return;
    const { minY, maxY } = this.getBounds();
    this.targetY = null;
    this.y = Math.max(minY, Math.min(maxY, this.y - deltaScreenY));

    if (dtSec > 0.001 && !this.getReducedMotionFn()) {
      const instantVel = -deltaScreenY / dtSec;
      // Exponential velocity smoothing for responsive thumb fling inertia
      this.velocityY = this.velocityY * 0.45 + instantVel * 0.55;
      const maxSpeed = 1400;
      this.velocityY = Math.max(-maxSpeed, Math.min(maxSpeed, this.velocityY));
    } else {
      this.velocityY = 0;
    }
  }

  public endDrag(): void {
    this.isDragging = false;
    if (this.getReducedMotionFn()) {
      this.velocityY = 0;
    }
  }

  /**
   * Smoothly scrolls so `floorIndex` is centered nicely inside the visible playfield.
   */
  public panToFloor(floorIndex: number, immediate = false): void {
    const { minY, maxY } = this.getBounds();
    const playCenter = (TOP_HUD_HEIGHT + (VIEWPORT_H - BOTTOM_HUD_HEIGHT)) / 2;
    const floorCenterWorldY = Camera.getFloorTopWorldY(floorIndex) + FLOOR_HEIGHT / 2;
    const clampedTarget = Math.max(minY, Math.min(maxY, floorCenterWorldY - playCenter));
    this.velocityY = 0;
    if (immediate || this.getReducedMotionFn()) {
      this.y = clampedTarget;
      this.targetY = null;
    } else {
      this.targetY = clampedTarget;
    }
  }

  public panToRooftop(immediate = false): void {
    const maxFloor = GameManager.getInstance().getMaxFloorIndex();
    this.panToFloor(maxFloor + 1, immediate);
  }

  public scrollByWheel(deltaYLogical: number): void {
    if (this.isPaused() || this.scrollLocked || this.userScrollLocked) return;
    const { minY, maxY } = this.getBounds();
    this.targetY = null;
    this.velocityY = 0;
    this.y = Math.max(minY, Math.min(maxY, this.y + deltaYLogical));
  }

  public update(dtSec: number): void {
    if (this.isPaused() || this.scrollLocked) {
      this.velocityY = 0;
      this.shakeTimerSec = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      return;
    }

    const { minY, maxY } = this.getBounds();
    const clampedDt = Math.min(0.05, Math.max(0, dtSec));

    if (this.shakeTimerSec > 0 && !this.getReducedMotionFn()) {
      this.shakeTimerSec = Math.max(0, this.shakeTimerSec - clampedDt);
      const decay = this.shakeDurationSec > 0 ? this.shakeTimerSec / this.shakeDurationSec : 0;
      const amp = this.shakeIntensityPx * decay;
      this.shakeOffsetX = Math.round((Math.random() * 2 - 1) * amp);
      this.shakeOffsetY = Math.round((Math.random() * 2 - 1) * amp);
    } else {
      this.shakeTimerSec = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    if (this.targetY !== null) {
      const target = Math.max(minY, Math.min(maxY, this.targetY));
      const diff = target - this.y;
      if (Math.abs(diff) < 0.5 || this.getReducedMotionFn()) {
        this.y = target;
        this.targetY = null;
      } else {
        // Frame-rate-independent smooth cubic-like ease
        const k = 1 - Math.exp(-10 * clampedDt);
        this.y += diff * k;
      }
      return;
    }

    if (!this.isDragging && Math.abs(this.velocityY) > 1) {
      this.y += this.velocityY * clampedDt;
      // Smooth inertia damping
      const damping = Math.exp(-6.5 * clampedDt);
      this.velocityY *= damping;

      if (this.y < minY) {
        this.y = minY;
        this.velocityY = 0;
      } else if (this.y > maxY) {
        this.y = maxY;
        this.velocityY = 0;
      }
    } else if (!this.isDragging) {
      this.velocityY = 0;
      this.clamp();
    }
  }
}
