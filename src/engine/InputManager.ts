import type { Camera } from "./Camera";
import type { CanvasStage, LogicalPoint } from "./CanvasStage";

export type HitLayer = "minigame" | "hud" | "elevator" | "world_button" | "floor";

/** Strict Z-order hit-testing priority: highest priority first. */
const HIT_LAYER_ORDER: readonly HitLayer[] = [
  "minigame",
  "hud",
  "elevator",
  "world_button",
  "floor",
] as const;

export type TapHandler = (point: LogicalPoint) => boolean;

export interface PointerInterceptor {
  onDown?: (point: LogicalPoint, pointerId: number) => boolean;
  onMove?: (point: LogicalPoint, pointerId: number) => void;
  onUp?: (point: LogicalPoint, pointerId: number) => void;
}

/**
 * Tap threshold in logical pixels (216x384 space):
 * Pointer movement < 6px resolves as a tap; >= 6px engages vertical drag scrolling.
 */
export const TAP_VS_DRAG_THRESHOLD_PX = 6;

/**
 * Unified PointerEvent manager with `setPointerCapture(e.pointerId)`,
 * dynamic `screenToLogical()` mapping on every event, `< 6px` tap-vs-drag detection,
 * and strict Z-order hit-testing across game layers.
 */
export class InputManager {
  private readonly stage: CanvasStage;
  private readonly camera: Camera;
  private readonly handlers = new Map<HitLayer, Set<TapHandler>>();
  private minigameInterceptor: PointerInterceptor | null = null;
  private elevatorInterceptor: PointerInterceptor | null = null;
  private activeInterceptor: PointerInterceptor | null = null;
  private hudRectChecker: ((pt: LogicalPoint) => boolean) | null = null;

  private activePointerId: number | null = null;
  private startPoint: LogicalPoint = { x: 0, y: 0 };
  private lastPoint: LogicalPoint = { x: 0, y: 0 };
  private lastTimeMs = 0;
  private isDragging = false;
  private intercepted = false;
  private startedOnHud = false;
  private pendingHudTouchEnd = false;

  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onTouchEndBound: (e: TouchEvent) => void;
  private readonly onWheelBound: (e: WheelEvent) => void;

  constructor(stage: CanvasStage, camera: Camera) {
    this.stage = stage;
    this.camera = camera;

    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onTouchEndBound = (e) => {
      if (this.startedOnHud || this.pendingHudTouchEnd) {
        this.pendingHudTouchEnd = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };
    this.onWheelBound = (e) => this.handleWheel(e);

    const canvas = this.stage.canvas;
    canvas.addEventListener("pointerdown", this.onPointerDownBound);
    canvas.addEventListener("pointermove", this.onPointerMoveBound);
    canvas.addEventListener("pointerup", this.onPointerUpBound);
    canvas.addEventListener("pointercancel", this.onPointerUpBound);
    canvas.addEventListener("touchend", this.onTouchEndBound, { passive: false });
    canvas.addEventListener("wheel", this.onWheelBound, { passive: false });
  }

  /**
   * Registers a predicate for fixed HUD zones (top/bottom bar, MENU button)
   * so canvas drag/scroll and elevator controls never hijack HUD taps.
   */
  public setHudRectChecker(checker: ((pt: LogicalPoint) => boolean) | null): void {
    this.hudRectChecker = checker;
  }

  /**
   * Registers a tap hit-test handler in a strict Z-order layer.
   * Returns an unsubscribe() cleanup function.
   */
  public registerHitLayer(layer: HitLayer, handler: TapHandler): () => void {
    let set = this.handlers.get(layer);
    if (!set) {
      set = new Set();
      this.handlers.set(layer, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  /**
   * Sets an active pointer stream interceptor (defaults to highest-priority "minigame").
   */
  public setPointerInterceptor(
    interceptor: PointerInterceptor | null,
    layer: "minigame" | "elevator" = "minigame",
  ): void {
    if (layer === "elevator") {
      this.elevatorInterceptor = interceptor;
    } else {
      this.minigameInterceptor = interceptor;
    }
  }

  public isCurrentlyDragging(): boolean {
    return this.isDragging;
  }

  private handlePointerDown(e: PointerEvent): void {
    const hasMinigame = this.minigameInterceptor !== null;
    if (!hasMinigame && this.camera.isPaused()) return;
    if (this.activePointerId !== null) return;

    const pt = this.stage.screenToLogical(e.clientX, e.clientY);
    this.activePointerId = e.pointerId;
    this.startPoint = pt;
    this.lastPoint = pt;
    this.lastTimeMs = performance.now();
    this.isDragging = false;
    this.intercepted = false;
    this.activeInterceptor = null;
    this.startedOnHud = !hasMinigame && Boolean(this.hudRectChecker?.(pt));

    if (this.startedOnHud) {
      if (e.pointerType === "touch") {
        this.pendingHudTouchEnd = true;
      }
      // Never call setPointerCapture on HUD taps; stop bubbling/ghost-clicks cleanly
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    this.pendingHudTouchEnd = false;

    try {
      this.stage.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer
    }

    if (this.minigameInterceptor?.onDown?.(pt, e.pointerId)) {
      this.intercepted = true;
      this.activeInterceptor = this.minigameInterceptor;
    } else if (hasMinigame) {
      // Swallow stray taps while a minigame owns top Z-order
      this.intercepted = true;
    } else if (this.elevatorInterceptor?.onDown?.(pt, e.pointerId)) {
      this.intercepted = true;
      this.activeInterceptor = this.elevatorInterceptor;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.activePointerId !== e.pointerId) return;
    const isMinigame = this.activeInterceptor !== null && this.activeInterceptor === this.minigameInterceptor;
    if (!isMinigame && this.camera.isPaused()) {
      const active = this.activeInterceptor;
      const pt = this.stage.screenToLogical(e.clientX, e.clientY);
      this.releasePointer(e.pointerId);
      active?.onUp?.(pt, e.pointerId);
      return;
    }

    // Never turn a slight thumb drift on the fixed HUD / MENU bar into a tower drag
    if (this.startedOnHud) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    const pt = this.stage.screenToLogical(e.clientX, e.clientY);
    const now = performance.now();
    const dtSec = Math.max(0.001, (now - this.lastTimeMs) / 1000);

    if (this.intercepted) {
      this.activeInterceptor?.onMove?.(pt, e.pointerId);
      this.lastPoint = pt;
      this.lastTimeMs = now;
      return;
    }

    const dxTotal = pt.x - this.startPoint.x;
    const dyTotal = pt.y - this.startPoint.y;
    const dist = Math.hypot(dxTotal, dyTotal);

    if (!this.isDragging && dist >= TAP_VS_DRAG_THRESHOLD_PX) {
      this.isDragging = true;
      this.camera.beginDrag();
    }

    if (this.isDragging) {
      const dy = pt.y - this.lastPoint.y;
      this.camera.dragBy(dy, dtSec);
    }

    this.lastPoint = pt;
    this.lastTimeMs = now;
  }

  private handlePointerUp(e: PointerEvent): void {
    if (this.activePointerId !== e.pointerId) return;

    const pt = this.stage.screenToLogical(e.clientX, e.clientY);
    const wasDragging = this.isDragging;
    const wasIntercepted = this.intercepted;
    const wasHud = this.startedOnHud;
    const active = this.activeInterceptor;
    const dist = Math.hypot(pt.x - this.startPoint.x, pt.y - this.startPoint.y);

    this.releasePointer(e.pointerId);

    if (wasHud) {
      e.preventDefault();
      e.stopPropagation();
      if (!this.camera.isPaused() && e.type !== "pointercancel" && dist < 16) {
        this.dispatchTap(this.startPoint);
      }
      return;
    }

    if (wasIntercepted) {
      active?.onUp?.(pt, e.pointerId);
      return;
    }

    if (wasDragging) {
      this.camera.endDrag();
      return;
    }

    if (!this.camera.isPaused() && dist < TAP_VS_DRAG_THRESHOLD_PX) {
      this.dispatchTap(pt);
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (this.minigameInterceptor !== null || this.camera.isPaused()) return;
    e.preventDefault();
    const rect = this.stage.canvas.getBoundingClientRect();
    const scale = rect.height > 0 ? rect.height / 384 : 1;
    this.camera.scrollByWheel(e.deltaY / Math.max(0.5, scale));
  }

  private releasePointer(pointerId: number): void {
    try {
      if (this.stage.canvas.hasPointerCapture(pointerId)) {
        this.stage.canvas.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore already released capture
    }
    this.activePointerId = null;
    this.isDragging = false;
    this.intercepted = false;
    this.startedOnHud = false;
  }

  private dispatchTap(pt: LogicalPoint): void {
    for (const layer of HIT_LAYER_ORDER) {
      const set = this.handlers.get(layer);
      if (!set || set.size === 0) continue;
      for (const handler of set) {
        if (handler(pt)) {
          return;
        }
      }
    }
  }

  public destroy(): void {
    const canvas = this.stage.canvas;
    canvas.removeEventListener("pointerdown", this.onPointerDownBound);
    canvas.removeEventListener("pointermove", this.onPointerMoveBound);
    canvas.removeEventListener("pointerup", this.onPointerUpBound);
    canvas.removeEventListener("pointercancel", this.onPointerUpBound);
    canvas.removeEventListener("touchend", this.onTouchEndBound);
    canvas.removeEventListener("wheel", this.onWheelBound);
    this.handlers.clear();
  }
}
