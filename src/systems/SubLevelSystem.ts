import type { RooftopPropId, SubLevelId } from "../models/GameTypes";

export interface RooftopPropSpec {
  id: RooftopPropId;
  nameKey: string;
  descKey: string;
  costCrystals: number;
  spritePath: string;
  /** Terrace-local pixel position inside the 180x54 rooftop sprite. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ROOFTOP_PROP_CATALOG: readonly RooftopPropSpec[] = [
  {
    id: "roof_lights",
    nameKey: "rooftop.prop.lights.name",
    descKey: "rooftop.prop.lights.desc",
    costCrystals: 10,
    spritePath: "assets/sprites/rooftop/roof_lights.png",
    x: 10,
    y: 4,
    w: 160,
    h: 20,
  },
  {
    id: "roof_telescope",
    nameKey: "rooftop.prop.telescope.name",
    descKey: "rooftop.prop.telescope.desc",
    costCrystals: 15,
    spritePath: "assets/sprites/rooftop/roof_telescope.png",
    x: 38,
    y: 26,
    w: 20,
    h: 24,
  },
  {
    id: "roof_koi_fountain",
    nameKey: "rooftop.prop.fountain.name",
    descKey: "rooftop.prop.fountain.desc",
    costCrystals: 20,
    spritePath: "assets/sprites/rooftop/roof_koi_fountain.png",
    x: 78,
    y: 29,
    w: 34,
    h: 22,
  },
  {
    id: "roof_greenhouse",
    nameKey: "rooftop.prop.greenhouse.name",
    descKey: "rooftop.prop.greenhouse.desc",
    costCrystals: 25,
    spritePath: "assets/sprites/rooftop/roof_greenhouse.png",
    x: 126,
    y: 19,
    w: 44,
    h: 32,
  },
] as const;

export function getRooftopPropSpec(id: RooftopPropId): RooftopPropSpec {
  return ROOFTOP_PROP_CATALOG.find((p) => p.id === id) ?? ROOFTOP_PROP_CATALOG[0];
}

export interface SubLevelSpec {
  id: SubLevelId;
  floorIndex: -2 | -3 | -4 | -5;
  name: string;
  nameKey: string;
  descKey: string;
  costCoins: number;
  spriteKey: SubLevelId;
  headerColor: string;
}

export const SUBLEVEL_CATALOG: readonly SubLevelSpec[] = [
  {
    id: "sub_subway",
    floorIndex: -2,
    name: "SUBWAY PLATFORM",
    nameKey: "sublevel.subway.name",
    descKey: "sublevel.subway.desc",
    costCoins: 1500,
    spriteKey: "sub_subway",
    headerColor: "#4b6587",
  },
  {
    id: "sub_hotspring",
    floorIndex: -3,
    name: "HOT SPRING",
    nameKey: "sublevel.hotspring.name",
    descKey: "sublevel.hotspring.desc",
    costCoins: 4500,
    spriteKey: "sub_hotspring",
    headerColor: "#3b8c87",
  },
  {
    id: "sub_jazz",
    floorIndex: -4,
    name: "JAZZ CELLAR",
    nameKey: "sublevel.jazz.name",
    descKey: "sublevel.jazz.desc",
    costCoins: 12000,
    spriteKey: "sub_jazz",
    headerColor: "#78496a",
  },
  {
    id: "sub_vault",
    floorIndex: -5,
    name: "LOST & FOUND VAULT",
    nameKey: "sublevel.vault.name",
    descKey: "sublevel.vault.desc",
    costCoins: 30000,
    spriteKey: "sub_vault",
    headerColor: "#8c6b32",
  },
] as const;

export function getSubLevelSpec(id: SubLevelId): SubLevelSpec {
  return SUBLEVEL_CATALOG.find((s) => s.id === id) ?? SUBLEVEL_CATALOG[0];
}

export function getSubLevelByFloorIndex(floorIndex: number): SubLevelSpec | undefined {
  return SUBLEVEL_CATALOG.find((s) => s.floorIndex === floorIndex);
}

export function getNextSubLevelSpec(unlocked: readonly SubLevelId[]): SubLevelSpec | null {
  return SUBLEVEL_CATALOG.find((s) => !unlocked.includes(s.id)) ?? null;
}

export function getLocalDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const SUBWAY_RUSH_INTERVAL_SEC = 180; // Every 3 minutes
export const SUBWAY_RUSH_WAVE_COUNT = 3; // 3 high-tipping passengers
export const HOTSPRING_HARMONY_INTERVAL_SEC = 360; // Every 6 minutes -> 5-min Harmony Boost
export const HOTSPRING_HARMONY_DURATION_MS = 5 * 60 * 1000;
