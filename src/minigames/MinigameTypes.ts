import type { CommercialCategory } from "../models/GameTypes";

export type MinigameId = "pour" | "clean" | "sort";

export interface MinigameResult {
  floorIndex: number;
  floorName: string;
  tier: 1 | 2 | 3;
  tierName: string;
  qualityMultiplier: number; // 1.0, 1.5, or 2.0
  bonusCrystals: number; // 0 or 1
  bannerText: string;
  accentColor: string;
  perfect: boolean;
}

export interface MinigameInit {
  floorIndex: number;
  floorName: string;
  tier: 1 | 2 | 3;
  tierName: string;
  reducedMotion: boolean;
  onFinish: (result: MinigameResult) => void;
}

export interface ActiveMinigame {
  readonly id: MinigameId;
  readonly floorIndex: number;
  readonly tier: 1 | 2 | 3;
  update(dtSec: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  getDebugState(): Record<string, unknown>;
  destroy(): void;
}

export function getMinigameIdForCategory(category: CommercialCategory): MinigameId {
  switch (category) {
    case "food":
    case "entertainment":
      return "pour";
    case "service":
    case "recreation":
      return "clean";
    case "retail":
      return "sort";
  }
}

export const MINIGAME_CARD = {
  x: 16,
  y: 56,
  w: 184,
  h: 272,
} as const;

export const RESULT_BANNER_DURATION_SEC = 1.0;
