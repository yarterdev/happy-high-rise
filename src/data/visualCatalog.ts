import { getHeadTopOffset } from "../entities/NPCEntity";
import type { CabId, CompanionId, FloorData, FloorType, SpeciesId } from "../models/GameTypes";

export interface SpeciesVisualSpec {
  id: SpeciesId;
  spriteKey: string;
  spritePath: string;
  headTopOffset: number;
}

export interface CompanionVisualSpec {
  id: CompanionId;
  spriteKey: string;
  spritePath: string;
  nameKey: "pet.duckling" | "pet.tabby_kitten" | "pet.tortoise" | "pet.paper_lantern";
  unlockCostCoins: number;
  frameW: number;
  frameH: number;
  frameCount: number;
}

export interface CabVisualSpec {
  id: CabId;
  spriteKey: string;
  spritePath: string;
  nameKey: "cab.default" | "cab.glass_scenic" | "cab.gold_artdeco" | "cab.wooden_vintage";
  unlockCostCrystals: number;
  isPanoramic: boolean;
}

/**
 * Centralized v2.0 visual registry for floor variants, species, companions, and themed cabs.
 * Steps 17, 20, 21, and Phase 5 art packs plug straight into this catalog with zero throwaway refactors.
 */
export const FLOOR_VISUAL_CATALOG: Readonly<Record<FloorType, readonly string[]>> = {
  lobby: ["floor_lobby"],
  cargo_bay: ["floor_cargo_bay"],
  residential: ["floor_apt_pastel", "floor_apt_wood"],
  food: ["floor_food"],
  service: ["floor_service"],
  recreation: ["floor_recreation"],
  retail: ["floor_retail"],
  entertainment: ["floor_entertainment"],
};

export const SPECIES_CATALOG: readonly SpeciesVisualSpec[] = (
  [
    "cat_orange",
    "shiba",
    "frog_green",
    "bear_brown",
    "fox_red",
    "penguin",
    "capybara",
    "rabbit_cream",
    "otter",
    "red_panda",
    "owl",
    "axolotl_pink",
  ] as const
).map((id) => ({
  id,
  spriteKey: id,
  spritePath: `assets/sprites/animals/${id}.png`,
  headTopOffset: getHeadTopOffset(id),
}));

export const COMPANION_CATALOG: readonly CompanionVisualSpec[] = [
  {
    id: "pet_duckling",
    spriteKey: "pet_duckling",
    spritePath: "assets/sprites/companions/pet_duckling.png",
    nameKey: "pet.duckling",
    unlockCostCoins: 180,
    frameW: 8,
    frameH: 8,
    frameCount: 2,
  },
  {
    id: "pet_tabby_kitten",
    spriteKey: "pet_tabby_kitten",
    spritePath: "assets/sprites/companions/pet_tabby_kitten.png",
    nameKey: "pet.tabby_kitten",
    unlockCostCoins: 240,
    frameW: 8,
    frameH: 8,
    frameCount: 2,
  },
  {
    id: "pet_tortoise",
    spriteKey: "pet_tortoise",
    spritePath: "assets/sprites/companions/pet_tortoise.png",
    nameKey: "pet.tortoise",
    unlockCostCoins: 200,
    frameW: 8,
    frameH: 8,
    frameCount: 2,
  },
  {
    id: "pet_paper_lantern",
    spriteKey: "pet_paper_lantern",
    spritePath: "assets/sprites/companions/pet_paper_lantern.png",
    nameKey: "pet.paper_lantern",
    unlockCostCoins: 280,
    frameW: 8,
    frameH: 8,
    frameCount: 2,
  },
];

export const CAB_CATALOG: readonly CabVisualSpec[] = [
  {
    id: "cab_default",
    spriteKey: "elevator_cab",
    spritePath: "assets/sprites/elevator/elevator_cab.png",
    nameKey: "cab.default",
    unlockCostCrystals: 0,
    isPanoramic: false,
  },
  {
    id: "cab_glass_scenic",
    spriteKey: "cab_glass_scenic",
    spritePath: "assets/sprites/elevator/cab_glass_scenic.png",
    nameKey: "cab.glass_scenic",
    unlockCostCrystals: 12,
    isPanoramic: true,
  },
  {
    id: "cab_gold_artdeco",
    spriteKey: "cab_gold_artdeco",
    spritePath: "assets/sprites/elevator/cab_gold_artdeco.png",
    nameKey: "cab.gold_artdeco",
    unlockCostCrystals: 15,
    isPanoramic: false,
  },
  {
    id: "cab_wooden_vintage",
    spriteKey: "cab_wooden_vintage",
    spritePath: "assets/sprites/elevator/cab_wooden_vintage.png",
    nameKey: "cab.wooden_vintage",
    unlockCostCrystals: 10,
    isPanoramic: false,
  },
];

export const VISUAL_CATALOG = {
  floors: FLOOR_VISUAL_CATALOG,
  species: SPECIES_CATALOG,
  companions: COMPANION_CATALOG,
  cabs: CAB_CATALOG,
} as const;

export function resolveFloorSpriteKey(floor: Pick<FloorData, "type" | "spriteKey" | "variantId">): string {
  if (floor.spriteKey && (floor.variantId === undefined || floor.variantId === 0)) {
    return floor.spriteKey;
  }
  const variants = FLOOR_VISUAL_CATALOG[floor.type] ?? [floor.spriteKey];
  const idx = Math.max(0, Math.min(variants.length - 1, Math.floor(floor.variantId ?? 0)));
  return variants[idx] ?? floor.spriteKey;
}

export function getCabVisualSpec(cabId: CabId): CabVisualSpec {
  return CAB_CATALOG.find((c) => c.id === cabId) ?? CAB_CATALOG[0];
}

export function getCompanionVisualSpec(companionId: CompanionId) {
  return COMPANION_CATALOG.find((c) => c.id === companionId);
}
