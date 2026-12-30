import {
  BOTTOM_HUD_HEIGHT,
  PALETTE,
  TOP_HUD_HEIGHT,
  VIEWPORT_H,
  VIEWPORT_W,
} from "../config/ThemeConstants";
import type { AssetLoader } from "../engine/AssetLoader";
import type { LogicalPoint } from "../engine/CanvasStage";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { t } from "../systems/I18n";
import { COZY_PALETTE, drawBevelButton, drawParchmentPanel } from "./CozyCanvasUI";

export interface TutorialRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TutorialTargetContext {
  addLevelRect: TutorialRect | null;
  liftRect: TutorialRect | null;
  hasCommercialFloor: boolean;
  commercialFloorRect: TutorialRect | null;
  stockBoxRect: TutorialRect | null;
  subOrVipRect: TutorialRect | null;
  menuBtnRect: TutorialRect;
}

function pointInRect(pt: LogicalPoint, r: TutorialRect, pad = 0): boolean {
  return (
    pt.x >= r.x - pad &&
    pt.x <= r.x + r.w + pad &&
    pt.y >= r.y - pad &&
    pt.y <= r.y + r.h + pad
  );
}

/**
 * Step 14.5 Mandatory 6-Step Spotlight Tutorial:
 * - Dims viewport around a live cutout target with pulsing honey-gold frame.
 * - Zero Skip button during mandatory first-time onboarding.
 * - Supports exitable Replay mode launched from the Help & FAQ modal.
 */
export class TutorialOverlay {
  private readonly assets: AssetLoader;
  private pulseSec = 0;
  private nudgeSec = 0;
  private nextBtnRect: TutorialRect | null = null;
  private exitBtnRect: TutorialRect | null = null;

  constructor(assets: AssetLoader) {
    this.assets = assets;
  }

  public isVisible(): boolean {
    return GameManager.getInstance().isTutorialActive();
  }

  public update(dtSec: number): void {
    this.pulseSec += dtSec;
    if (this.nudgeSec > 0) {
      this.nudgeSec = Math.max(0, this.nudgeSec - dtSec);
    }
  }

  public getTargetRect(step: number, ctx: TutorialTargetContext): TutorialRect | null {
    switch (step) {
      case 0:
        return ctx.addLevelRect;
      case 1:
        return ctx.liftRect;
      case 2:
        return ctx.hasCommercialFloor ? ctx.commercialFloorRect : ctx.addLevelRect;
      case 3:
        return ctx.stockBoxRect ?? ctx.commercialFloorRect;
      case 4:
        return ctx.subOrVipRect;
      case 5:
        return ctx.menuBtnRect;
      default:
        return null;
    }
  }

  private getPromptKey(step: number, ctx: TutorialTargetContext): Parameters<typeof t>[0] {
    switch (step) {
      case 0:
        return "tut.step.0";
      case 1:
        return "tut.step.1";
      case 2:
        return ctx.hasCommercialFloor ? "tut.step.2.staff" : "tut.step.2.build";
      case 3:
        return "tut.step.3";
      case 4:
        return "tut.step.4";
      default:
        return "tut.step.5.menu";
    }
  }

  /**
   * Returns true if the tutorial consumed the tap (blocked outside spotlight in mandatory mode,
   * or hit NEXT/EXIT in Replay mode). Returns false to let the tap hit the live target control.
   */
  public handleTap(
    pt: LogicalPoint,
    targetCtx: TutorialTargetContext,
    suppressDim = false,
  ): boolean {
    const gm = GameManager.getInstance();
    if (!gm.isTutorialActive()) return false;

    if (gm.isTutorialReplay()) {
      if (this.exitBtnRect && pointInRect(pt, this.exitBtnRect, 2)) {
        AudioManager.getInstance().playTap();
        gm.exitTutorialReplay();
        return true;
      }
      if (this.nextBtnRect && pointInRect(pt, this.nextBtnRect, 2)) {
        AudioManager.getInstance().playTap();
        gm.advanceReplayStep();
        return true;
      }
      return false;
    }

    // While actively riding the elevator / escorting a VIP, never block any tap
    if (suppressDim) return false;

    const step = gm.getActiveTutorialStep();
    const target = this.getTargetRect(step, targetCtx);
    // If target is currently off-screen/unavailable, never soft-lock the player
    if (!target) return false;
    if (pointInRect(pt, target, 4)) {
      return false;
    }
    // Gentle feedback pulse when tapping outside the spotlight during mandatory onboarding
    this.nudgeSec = 0.25;
    AudioManager.getInstance().playTap();
    return true;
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
    return lines.slice(0, 3);
  }

  public render(
    ctx: CanvasRenderingContext2D,
    targetCtx: TutorialTargetContext,
    hidden = false,
    suppressDim = false,
  ): void {
    const gm = GameManager.getInstance();
    if (hidden || !gm.isTutorialActive()) {
      this.nextBtnRect = null;
      this.exitBtnRect = null;
      return;
    }

    const step = gm.getActiveTutorialStep();
    const isReplay = gm.isTutorialReplay();
    const target = suppressDim ? null : this.getTargetRect(step, targetCtx);
    const reducedMotion = gm.getState().settings.reducedMotion;

    // 1. 4-rect spotlight cutout scrim around live target control (never shown while riding)
    if (target) {
      const pad = 2;
      const x1 = Math.max(0, Math.floor(target.x - pad));
      const y1 = Math.max(0, Math.floor(target.y - pad));
      const x2 = Math.min(VIEWPORT_W, Math.ceil(target.x + target.w + pad));
      const y2 = Math.min(VIEWPORT_H, Math.ceil(target.y + target.h + pad));

      ctx.save();
      ctx.fillStyle = "rgba(26, 22, 36, 0.54)";
      // Top, bottom, left, right strips
      ctx.fillRect(0, 0, VIEWPORT_W, y1);
      ctx.fillRect(0, y2, VIEWPORT_W, VIEWPORT_H - y2);
      ctx.fillRect(0, y1, x1, y2 - y1);
      ctx.fillRect(x2, y1, VIEWPORT_W - x2, y2 - y1);

      // Pulsing honey-gold pixel highlight border
      const bright = reducedMotion || Math.sin(this.pulseSec * 6) > 0;
      ctx.strokeStyle = bright ? "#f7c948" : "#fff6e5";
      ctx.lineWidth = 2;
      ctx.strokeRect(x1 - 0.5, y1 - 0.5, x2 - x1 + 1, y2 - y1 + 1);
      ctx.strokeStyle = PALETTE.inkOutline;
      ctx.lineWidth = 1;
      ctx.strokeRect(x1 - 1.5, y1 - 1.5, x2 - x1 + 3, y2 - y1 + 3);

      // Little bouncing arrow pointer toward target cutout
      const bob = reducedMotion ? 0 : Math.round(Math.abs(Math.sin(this.pulseSec * 5.5)) * 3);
      const ax = Math.round((x1 + x2) / 2);
      ctx.fillStyle = "#f7c948";
      if (y1 > 64) {
        const ay = y1 - 6 - bob;
        ctx.fillRect(ax - 1, ay - 3, 2, 4);
        ctx.fillRect(ax - 3, ay - 1, 6, 1);
        ctx.fillRect(ax - 2, ay, 4, 1);
        ctx.fillRect(ax - 1, ay + 1, 2, 1);
      } else {
        const ay = y2 + 6 + bob;
        ctx.fillRect(ax - 1, ay - 1, 2, 1);
        ctx.fillRect(ax - 2, ay, 4, 1);
        ctx.fillRect(ax - 3, ay + 1, 6, 1);
        ctx.fillRect(ax - 1, ay + 2, 2, 4);
      }
      ctx.restore();
    }

    // 2. Cozy Mayor Cat spotlight speech card positioned safely away from the target cutout
    const text = t(this.getPromptKey(step, targetCtx));
    const cardW = VIEWPORT_W - 12;
    const textMaxW = cardW - 38;
    const lines = this.wrapLines(text, textMaxW);
    const cardH = Math.max(40, 16 + lines.length * 9 + (isReplay ? 18 : 6));
    const cardX = 6 + (this.nudgeSec > 0 && !reducedMotion ? Math.round(Math.sin(this.nudgeSec * 50) * 2) : 0);

    let cardY: number;
    if (target && target.y + target.h / 2 > VIEWPORT_H * 0.52) {
      // Target is in the lower half -> park card neatly near top below top HUD
      cardY = TOP_HUD_HEIGHT + 8;
    } else {
      // Target is in the upper half -> park card neatly above the Action Tray & bottom HUD
      cardY = Math.min(286 - (isReplay ? 12 : 0), VIEWPORT_H - BOTTOM_HUD_HEIGHT - 30 - cardH);
    }
    cardY = Math.max(TOP_HUD_HEIGHT + 4, cardY);

    drawParchmentPanel(ctx, cardX, cardY, cardW, cardH, "oak");

    // Crisp Mayor Cat portrait inside warm walnut frame
    ctx.fillStyle = COZY_PALETTE.inkOutline;
    ctx.fillRect(cardX + 5, cardY + 6, 24, 24);
    this.assets.drawSprite(ctx, "mission_portrait", cardX + 6, cardY + 7, 22, 22);

    const headerLabel = isReplay
      ? `${t("tut.replay_label")} ${step + 1}/6`
      : `${step + 1}/6 MAYOR CAT`;
    const tx = cardX + 33;
    this.assets.drawPixelText(ctx, headerLabel, tx, cardY + 9, COZY_PALETTE.oakWood, {
      baseline: "middle",
    });

    lines.forEach((line, i) => {
      this.assets.drawPixelText(ctx, line, tx, cardY + 20 + i * 9, COZY_PALETTE.espressoInk, {
        baseline: "middle",
        maxWidth: textMaxW,
      });
    });

    // Zero Skip button in mandatory mode! Only Replay mode shows NEXT + EXIT.
    if (isReplay) {
      const btnY = cardY + cardH - 18;
      const exitRect: TutorialRect = { x: cardX + cardW - 42, y: btnY, w: 36, h: 14 };
      const nextRect: TutorialRect = { x: exitRect.x - 42, y: btnY, w: 38, h: 14 };
      this.exitBtnRect = exitRect;
      this.nextBtnRect = nextRect;

      drawBevelButton(ctx, nextRect.x, nextRect.y, nextRect.w, nextRect.h, "sage");
      this.assets.drawPixelText(
        ctx,
        t("tut.next"),
        nextRect.x + nextRect.w / 2,
        nextRect.y + nextRect.h / 2,
        COZY_PALETTE.creamText,
        { align: "center", baseline: "middle", shadowColor: PALETTE.inkOutline },
      );

      drawBevelButton(ctx, exitRect.x, exitRect.y, exitRect.w, exitRect.h, "terracotta");
      this.assets.drawPixelText(
        ctx,
        t("tut.exit"),
        exitRect.x + exitRect.w / 2,
        exitRect.y + exitRect.h / 2,
        COZY_PALETTE.creamText,
        { align: "center", baseline: "middle", shadowColor: PALETTE.inkOutline },
      );
    } else {
      this.nextBtnRect = null;
      this.exitBtnRect = null;
    }
  }
}
