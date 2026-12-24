import type { FloorData, FloorType } from "../models/GameTypes";

export type SynergyId = "food_ent" | "rec_res" | "ret_food" | "svc_res";

export interface SynergyRule {
  id: SynergyId;
  a: FloorType;
  b: FloorType;
  labelKey:
    | "synergy.food_ent"
    | "synergy.rec_res"
    | "synergy.ret_food"
    | "synergy.svc_res";
  color: string;
  salesBonus: number;
  stockValueBonus: number;
  tipBonus: number;
  bonusPct: number;
}

export const SYNERGY_RULES: readonly SynergyRule[] = [
  {
    id: "food_ent",
    a: "food",
    b: "entertainment",
    labelKey: "synergy.food_ent",
    color: "#e5a93b",
    salesBonus: 0.15,
    stockValueBonus: 0,
    tipBonus: 0,
    bonusPct: 15,
  },
  {
    id: "rec_res",
    a: "recreation",
    b: "residential",
    labelKey: "synergy.rec_res",
    color: "#69c9b8",
    salesBonus: 0,
    stockValueBonus: 0.1,
    tipBonus: 0,
    bonusPct: 10,
  },
  {
    id: "ret_food",
    a: "retail",
    b: "food",
    labelKey: "synergy.ret_food",
    color: "#e88a5d",
    salesBonus: 0.1,
    stockValueBonus: 0,
    tipBonus: 0,
    bonusPct: 10,
  },
  {
    id: "svc_res",
    a: "service",
    b: "residential",
    labelKey: "synergy.svc_res",
    color: "#8cc99c",
    salesBonus: 0,
    stockValueBonus: 0,
    tipBonus: 0.15,
    bonusPct: 15,
  },
] as const;

export interface ActiveSynergyBadge {
  rule: SynergyRule;
  direction: "above" | "below";
  partnerFloorIndex: number;
  partnerName: string;
}

export interface SynergyLink {
  upperFloorIndex: number;
  lowerFloorIndex: number;
  rule: SynergyRule;
}

function matchRule(typeA: FloorType, typeB: FloorType): SynergyRule | null {
  for (const r of SYNERGY_RULES) {
    if ((r.a === typeA && r.b === typeB) || (r.a === typeB && r.b === typeA)) {
      return r;
    }
  }
  return null;
}

function isBuiltFloor(floor: FloorData | undefined): floor is FloorData {
  return Boolean(floor && floor.floorIndex >= 1 && floor.constructionRemainingSec <= 0);
}

/** Returns all active adjacent synergy badges affecting `floorIndex`. */
export function getFloorSynergies(
  floors: ReadonlyArray<FloorData>,
  floorIndex: number,
): ActiveSynergyBadge[] {
  const self = floors.find((f) => f.floorIndex === floorIndex);
  if (!isBuiltFloor(self)) return [];

  const out: ActiveSynergyBadge[] = [];
  for (const dir of ["above", "below"] as const) {
    const targetIdx = dir === "above" ? floorIndex + 1 : floorIndex - 1;
    const neighbor = floors.find((f) => f.floorIndex === targetIdx);
    if (!isBuiltFloor(neighbor)) continue;
    const rule = matchRule(self.type, neighbor.type);
    if (rule) {
      out.push({
        rule,
        direction: dir,
        partnerFloorIndex: neighbor.floorIndex,
        partnerName: neighbor.name,
      });
    }
  }
  return out;
}

/** Returns all unique adjacent synergy slab links for rendering glowing pips between floors. */
export function getActiveSynergyLinks(floors: ReadonlyArray<FloorData>): SynergyLink[] {
  const links: SynergyLink[] = [];
  const byIndex = new Map<number, FloorData>();
  for (const f of floors) {
    if (isBuiltFloor(f)) byIndex.set(f.floorIndex, f);
  }
  for (const f of byIndex.values()) {
    const above = byIndex.get(f.floorIndex + 1);
    if (!above) continue;
    const rule = matchRule(f.type, above.type);
    if (rule) {
      links.push({ upperFloorIndex: above.floorIndex, lowerFloorIndex: f.floorIndex, rule });
    }
  }
  return links;
}

export function getFloorSalesMultiplier(
  floors: ReadonlyArray<FloorData>,
  floorIndex: number,
): number {
  let bonus = 0;
  for (const s of getFloorSynergies(floors, floorIndex)) {
    bonus += s.rule.salesBonus;
  }
  return 1 + bonus;
}

export function getFloorStockValueMultiplier(
  floors: ReadonlyArray<FloorData>,
  floorIndex: number,
): number {
  let bonus = 0;
  for (const s of getFloorSynergies(floors, floorIndex)) {
    bonus += s.rule.stockValueBonus;
  }
  return 1 + bonus;
}

export function getFloorTipMultiplier(
  floors: ReadonlyArray<FloorData>,
  floorIndex: number,
): number {
  let bonus = 0;
  for (const s of getFloorSynergies(floors, floorIndex)) {
    bonus += s.rule.tipBonus;
  }
  return 1 + bonus;
}
