import { PALETTE, VIEWPORT_W } from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { LogicalPoint } from "../engine/CanvasStage";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { t } from "../systems/I18n";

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
 * Non-intrusive 3-step Mayor Cat onboarding banner for new saves:
 *  - Step 0: Board a Neighbor & ride the elevator!
 *  - Step 1: Hire staff or restock a shop!
 *  - Step 2: Tap ADD LEVEL to grow your tower!
 * Includes an instant SKIP button and never blocks tower gameplay.
 */
export class TutorialOverlay {
  private readonly assets: AssetLoader;
  private readonly bannerRect: Rect = { x: 4, y: 294, w: VIEWPORT_W - 8, h: 36 };
  private readonly skipRect: Rect = { x: VIEWPORT_W - 38, y: 303, w: 30, h: 18 };

  constructor(assets: AssetLoader) {
    this.assets = assets;
  }

  public isVisible(): boolean {
    return GameManager.getInstance().getState().tutorialStep < 3;
  }

  public getSkipRect(): Rect {
    return { ...this.skipRect };
  }

  public handleTap(pt: LogicalPoint): boolean {
    if (!this.isVisible()) return false;
    if (pointInRect(pt, this.skipRect)) {
      AudioManager.getInstance().playTap();
      GameManager.getInstance().setTutorialStep(3);
      return true;
    }
    return false;
  }

  private wrapLines(text: string, maxWidth: number): string[] {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (this.assets.measurePixelText(candidate) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.slice(0, 2);
  }

  public render(ctx: CanvasRenderingContext2D, hidden = false): void {
    if (hidden || !this.isVisible()) return;
    const step = GameManager.getInstance().getState().tutorialStep;
    const r = this.bannerRect;

    this.assets.drawNineSlice(ctx, "panel_hud_bar", r.x, r.y, r.w, r.h, 4);
    ctx.strokeStyle = PALETTE.goldHighlight;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);

    const key = step === 0 ? "tut.step0" : step === 1 ? "tut.step1" : "tut.step2";
    const textX = r.x + 6;
    const maxTextW = r.w - 46;
    this.assets.drawPixelText(ctx, `${step + 1}/3 MAYOR CAT`, textX, r.y + 8, PALETTE.goldHighlight, {
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
    });
    const lines = this.wrapLines(t(key), maxTextW);
    lines.forEach((line, idx) => {
      this.assets.drawPixelText(ctx, line, textX, r.y + 19 + idx * 9, "#fff6e5", {
        baseline: "middle",
        shadowColor: PALETTE.inkOutline,
        maxWidth: maxTextW,
      });
    });

    const sr = this.skipRect;
    this.assets.drawNineSlice(ctx, "btn_red_x", sr.x, sr.y, sr.w, sr.h, 3);
    this.assets.drawPixelText(ctx, t("tut.skip"), sr.x + sr.w / 2, sr.y + sr.h / 2, "#fff6e5", {
      align: "center",
      baseline: "middle",
      shadowColor: PALETTE.inkOutline,
      maxWidth: sr.w - 4,
    });
  }
}
