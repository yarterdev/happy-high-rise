import type { DecorId, DecorSlot, HatId } from "../models/GameTypes";

export interface HatCatalogItem {
  id: HatId;
  nameKey:
    | "hat.none"
    | "hat.chef"
    | "hat.beanie"
    | "hat.leaf"
    | "hat.crown"
    | "hat.beret"
    | "hat.frog_hood"
    | "hat.flower_crown"
    | "hat.round_glasses"
    | "hat.cat_ears"
    | "hat.sprout";
  unlockCostCoins: number;
  /** Optional milestone unlock (Happiness level or Album count) wired in Step 16. */
  unlockMilestone?:
    | { kind: "happiness"; level: number; labelKey: "hat.ms.happy_2" | "hat.ms.happy_3" | "hat.ms.happy_5" }
    | { kind: "album"; speciesCount: number; labelKey: "hat.ms.album_3" | "hat.ms.album_6" };
}

export interface DecorCatalogItem {
  id: DecorId;
  slot: DecorSlot;
  width: number;
  height: number;
  nameKey:
    | "decor.poster_retro"
    | "decor.wall_clock"
    | "decor.hanging_vines"
    | "decor.double_bed"
    | "decor.tatami_futon"
    | "decor.woven_rug"
    | "decor.floor_lamp"
    | "decor.monstera_plant"
    | "decor.record_player";
  unlockCostCoins: number;
}

/** Exact 3-slot decor anchor positions inside each 180x54px Residential room interior. */
export const DECOR_ANCHORS: Readonly<Record<DecorSlot, { x: number; y: number }>> = {
  wall: { x: 92, y: 24 }, // Center of 20x18 wall item between apartment windows
  floor: { x: 128, y: 52 }, // Bottom-center of 36x24 floor furniture
  accent: { x: 56, y: 48 }, // Bottom-center of 16x26 left accent item
};

export const HAT_CATALOG: readonly HatCatalogItem[] = [
  { id: "none", nameKey: "hat.none", unlockCostCoins: 0 },
  { id: "hat_leaf", nameKey: "hat.leaf", unlockCostCoins: 0 },
  { id: "hat_beanie", nameKey: "hat.beanie", unlockCostCoins: 100 },
  { id: "hat_beret", nameKey: "hat.beret", unlockCostCoins: 120 },
  { id: "hat_chef", nameKey: "hat.chef", unlockCostCoins: 150 },
  { id: "hat_crown", nameKey: "hat.crown", unlockCostCoins: 250 },
  // Step 16: 5 new universal hats & accessories (milestone OR coin unlock)
  {
    id: "hat_sprout",
    nameKey: "hat.sprout",
    unlockCostCoins: 140,
    unlockMilestone: { kind: "happiness", level: 2, labelKey: "hat.ms.happy_2" },
  },
  {
    id: "hat_cat_ears",
    nameKey: "hat.cat_ears",
    unlockCostCoins: 180,
    unlockMilestone: { kind: "album", speciesCount: 3, labelKey: "hat.ms.album_3" },
  },
  {
    id: "hat_flower_crown",
    nameKey: "hat.flower_crown",
    unlockCostCoins: 220,
    unlockMilestone: { kind: "happiness", level: 3, labelKey: "hat.ms.happy_3" },
  },
  {
    id: "acc_round_glasses",
    nameKey: "hat.round_glasses",
    unlockCostCoins: 200,
    unlockMilestone: { kind: "album", speciesCount: 6, labelKey: "hat.ms.album_6" },
  },
  {
    id: "hat_frog_hood",
    nameKey: "hat.frog_hood",
    unlockCostCoins: 260,
    unlockMilestone: { kind: "happiness", level: 5, labelKey: "hat.ms.happy_5" },
  },
];

export const DECOR_CATALOG: readonly DecorCatalogItem[] = [
  // Wall slot (20x18)
  { id: "poster_retro", slot: "wall", width: 20, height: 18, nameKey: "decor.poster_retro", unlockCostCoins: 0 },
  { id: "wall_clock", slot: "wall", width: 20, height: 18, nameKey: "decor.wall_clock", unlockCostCoins: 120 },
  { id: "hanging_vines", slot: "wall", width: 20, height: 18, nameKey: "decor.hanging_vines", unlockCostCoins: 150 },
  // Floor slot (36x24)
  { id: "woven_rug", slot: "floor", width: 36, height: 24, nameKey: "decor.woven_rug", unlockCostCoins: 140 },
  { id: "tatami_futon", slot: "floor", width: 36, height: 24, nameKey: "decor.tatami_futon", unlockCostCoins: 180 },
  { id: "double_bed", slot: "floor", width: 36, height: 24, nameKey: "decor.double_bed", unlockCostCoins: 220 },
  // Accent slot (16x26)
  { id: "floor_lamp", slot: "accent", width: 16, height: 26, nameKey: "decor.floor_lamp", unlockCostCoins: 110 },
  { id: "monstera_plant", slot: "accent", width: 16, height: 26, nameKey: "decor.monstera_plant", unlockCostCoins: 130 },
  { id: "record_player", slot: "accent", width: 16, height: 26, nameKey: "decor.record_player", unlockCostCoins: 180 },
];

export function getHatCatalogItem(hatId: HatId): HatCatalogItem {
  return HAT_CATALOG.find((h) => h.id === hatId) ?? HAT_CATALOG[0];
}

export function getDecorCatalogItem(decorId: DecorId): DecorCatalogItem | undefined {
  return DECOR_CATALOG.find((d) => d.id === decorId);
}
