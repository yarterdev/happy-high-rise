/**
 * Step 10.5: Silent, memory-only Developer Combo Tracker (Option 2 Touch Combo).
 * Zero visible hints, zero localStorage persistence.
 *
 * Sequence:
 *   1. Settings Mayor Cat portrait: tap 3x (<= 2.0s apart)
 *   2. Persistent Top Utility Bar Floor Count: tap 2x (within 2.5s)
 *   3. Settings APP_VERSION footer label: press & hold for 2.0s
 *
 * Any stray tap, pointer cancel/leave, timeout expiry, or menu close silently resets.
 */

let devSessionUnlocked = false;

export function isDevCheatsUnlocked(): boolean {
  return devSessionUnlocked;
}

export function unlockDevCheats(): void {
  devSessionUnlocked = true;
}

export type ComboStage = "portrait" | "floors" | "version_hold";

const PORTRAIT_TAPS_REQUIRED = 3;
const PORTRAIT_TAP_WINDOW_MS = 2000;
const FLOOR_TAPS_REQUIRED = 2;
const FLOOR_WINDOW_MS = 2500;
const VERSION_HOLD_MS = 2000;

export class DevComboTracker {
  private readonly onUnlock: () => void;
  private stage: ComboStage = "portrait";
  private portraitCount = 0;
  private floorCount = 0;
  private lastStepMs = 0;
  private holdTimer: number | null = null;
  private holdStarted = false;

  constructor(onUnlock: () => void) {
    this.onUnlock = onUnlock;
  }

  public getStage(): ComboStage {
    return this.stage;
  }

  public handlePortraitTap(): void {
    const now = performance.now();
    this.clearHoldTimer();

    if (this.stage === "portrait") {
      if (this.portraitCount === 0 || now - this.lastStepMs <= PORTRAIT_TAP_WINDOW_MS) {
        this.portraitCount += 1;
        this.lastStepMs = now;
        if (this.portraitCount >= PORTRAIT_TAPS_REQUIRED) {
          this.stage = "floors";
          this.floorCount = 0;
        }
      } else {
        // Expired gap: restart count from this tap
        this.portraitCount = 1;
        this.lastStepMs = now;
      }
      return;
    }

    // Wrong element during stage 2/3 -> silently reset, treating this tap as potential new start
    this.reset();
    this.portraitCount = 1;
    this.lastStepMs = now;
  }

  public handleFloorCountTap(): void {
    const now = performance.now();
    this.clearHoldTimer();

    if (this.stage !== "floors") {
      this.reset();
      return;
    }
    if (now - this.lastStepMs > FLOOR_WINDOW_MS) {
      this.reset();
      return;
    }

    this.floorCount += 1;
    this.lastStepMs = now;
    if (this.floorCount >= FLOOR_TAPS_REQUIRED) {
      this.stage = "version_hold";
    }
  }

  public startVersionHold(): void {
    const now = performance.now();
    this.clearHoldTimer();

    if (this.stage !== "version_hold") {
      this.reset();
      return;
    }
    // Give generous window after finishing Stage 2 to scroll down to APP_VERSION footer
    if (now - this.lastStepMs > 8000) {
      this.reset();
      return;
    }

    this.holdStarted = true;
    this.holdTimer = window.setTimeout(() => {
      this.holdTimer = null;
      this.holdStarted = false;
      this.reset();
      devSessionUnlocked = true;
      this.onUnlock();
    }, VERSION_HOLD_MS);
  }

  public cancelVersionHold(): void {
    if (!this.holdStarted && this.holdTimer === null) return;
    this.clearHoldTimer();
    this.reset();
  }

  public handleStrayTap(): void {
    // Any unrelated tap while mid-sequence silently resets the combo
    if (this.portraitCount > 0 || this.stage !== "portrait" || this.holdStarted) {
      this.reset();
    }
  }

  public reset(): void {
    this.clearHoldTimer();
    this.stage = "portrait";
    this.portraitCount = 0;
    this.floorCount = 0;
    this.lastStepMs = 0;
    this.holdStarted = false;
  }

  private clearHoldTimer(): void {
    if (this.holdTimer !== null) {
      window.clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    this.holdStarted = false;
  }

  public destroy(): void {
    this.reset();
  }
}
