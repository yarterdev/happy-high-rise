import { VIEWPORT_H, VIEWPORT_W } from "../config/ThemeConstants";

export interface LogicalPoint {
  x: number;
  y: number;
}

/**
 * Manages the fixed 216x384 HTML5 Canvas, integer-pixel crisp rendering,
 * sibling #modal-root scaling (--ui-scale), and dynamic screenToLogical mapping.
 */
export class CanvasStage {
  public readonly container: HTMLElement;
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly modalRoot: HTMLElement;
  public readonly width = VIEWPORT_W;
  public readonly height = VIEWPORT_H;

  private readonly resizeObserver: ResizeObserver;
  private readonly onWindowResize: () => void;

  constructor(container: HTMLElement) {
    this.container = container;

    const canvas = document.createElement("canvas");
    canvas.width = VIEWPORT_W;
    canvas.height = VIEWPORT_H;
    canvas.className = "game-canvas";
    canvas.setAttribute("aria-label", "Happy High-Rise game canvas");

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      throw new Error("Could not initialize 2D canvas context.");
    }

    const modalRoot = document.createElement("div");
    modalRoot.id = "modal-root";
    modalRoot.setAttribute("aria-live", "polite");

    this.container.append(canvas, modalRoot);
    this.canvas = canvas;
    this.ctx = ctx;
    this.modalRoot = modalRoot;

    this.disableSmoothing();

    this.onWindowResize = () => this.syncScale();
    this.resizeObserver = new ResizeObserver(() => this.syncScale());
    this.resizeObserver.observe(this.container);
    window.addEventListener("resize", this.onWindowResize);

    // Sync once layout attaches
    this.syncScale();
    requestAnimationFrame(() => this.syncScale());
  }

  public disableSmoothing(): void {
    this.ctx.imageSmoothingEnabled = false;
  }

  /**
   * Computes logical 216x384 coordinates dynamically from the live bounding rect
   * on every event so layout shifts, rotation, or safe-area changes stay exact.
   */
  public screenToLogical(clientX: number, clientY: number): LogicalPoint {
    const rect = this.canvas.getBoundingClientRect();
    const safeW = rect.width > 0 ? rect.width : VIEWPORT_W;
    const safeH = rect.height > 0 ? rect.height : VIEWPORT_H;
    return {
      x: ((clientX - rect.left) / safeW) * VIEWPORT_W,
      y: ((clientY - rect.top) / safeH) * VIEWPORT_H,
    };
  }

  public syncScale(): void {
    const rect = this.canvas.getBoundingClientRect();
    const renderedWidth = rect.width > 0 ? rect.width : VIEWPORT_W;
    const scale = renderedWidth / VIEWPORT_W;
    document.documentElement.style.setProperty("--ui-scale", scale.toFixed(6));
    this.modalRoot.style.width = `${rect.width}px`;
    this.modalRoot.style.height = `${rect.height}px`;
    this.modalRoot.style.left = `${rect.left}px`;
    this.modalRoot.style.top = `${rect.top}px`;
  }

  public destroy(): void {
    this.resizeObserver.disconnect();
    window.removeEventListener("resize", this.onWindowResize);
    this.canvas.remove();
    this.modalRoot.remove();
  }
}
