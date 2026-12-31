import { SAVE_STORAGE_KEY } from "../config/ThemeConstants";
import { BigNumber } from "../models/BigNumber";
import {
  ALL_CABS,
  ALL_COMPANIONS,
  ALL_DECOR,
  ALL_HATS,
  ALL_ROOFTOP_PROPS,
  ALL_SNACKS,
  ALL_SPECIES,
  ALL_SUBLEVELS,
  createStarterAchievements,
  pickRandomSublevelName,
  type CabId,
  type CompanionId,
  type RooftopPropId,
  type SaveState,
  type SnackId,
  type SpeciesId,
  type SubLevelId,
  type UserSettings,
} from "../models/GameTypes";
import { detectBrowserLanguage } from "./I18n";
import { createEmptySnackPantry, ensureNeighborSocialFields } from "./SocialSystem";

export const SCHEMA_VERSION = 4;
export const AUTO_SAVE_INTERVAL_MS = 15_000;

export type DefaultStateFactory = () => SaveState;

function clamp01(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function sanitizeSettings(raw: unknown): UserSettings {
  const obj = raw && typeof raw === "object" ? (raw as Partial<UserSettings>) : {};
  const lang = obj.language === "es" || obj.language === "fr" || obj.language === "en"
    ? obj.language
    : detectBrowserLanguage();
  const validStations = ["rainy_rhodes", "cafe_bossa", "midnight_jazz", "chiptune_arcade"] as const;
  const radioStation =
    typeof obj.radioStation === "string" && (validStations as readonly string[]).includes(obj.radioStation)
      ? (obj.radioStation as UserSettings["radioStation"])
      : "rainy_rhodes";
  const validSeasons = ["spring", "summer", "autumn", "winter"] as const;
  const seasonPreview =
    typeof obj.seasonPreview === "string" && (validSeasons as readonly string[]).includes(obj.seasonPreview)
      ? (obj.seasonPreview as UserSettings["seasonPreview"])
      : null;
  return {
    bgmVolume: clamp01(obj.bgmVolume, 0.55),
    sfxVolume: clamp01(obj.sfxVolume, 0.7),
    language: lang,
    hapticsEnabled: typeof obj.hapticsEnabled === "boolean" ? obj.hapticsEnabled : true,
    reducedMotion: typeof obj.reducedMotion === "boolean" ? obj.reducedMotion : false,
    batterySaver30Fps: typeof obj.batterySaver30Fps === "boolean" ? obj.batterySaver30Fps : false,
    largeModalText: typeof obj.largeModalText === "boolean" ? obj.largeModalText : false,
    newsFlashEnabled: typeof obj.newsFlashEnabled === "boolean" ? obj.newsFlashEnabled : true,
    radioStation,
    seasonPreview,
  };
}

/**
 * Validates and migrates raw parsed save data (versions 1..3 -> 4) into a strict SaveState.
 * Zero lost Coins, Crystals, floors, or Neighbors. Returns null if structurally corrupt.
 */
export function migrateSave(raw: unknown, createDefaultState: DefaultStateFactory): SaveState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const src = raw as Record<string, unknown>;
  if (!Array.isArray(src.floors) || !Array.isArray(src.neighbors)) {
    return null;
  }
  if (src.floors.length === 0) {
    return null;
  }

  const base = createDefaultState();
  const migratedFloors = (src.floors as SaveState["floors"]).map((floor) => {
    const nextFloor = {
      ...floor,
      variantId:
        typeof floor.variantId === "number" && Number.isFinite(floor.variantId) && floor.variantId >= 0
          ? Math.floor(floor.variantId)
          : 0,
      companionId:
        floor.companionId && ALL_COMPANIONS.includes(floor.companionId)
          ? floor.companionId
          : null,
    };
    if (
      nextFloor &&
      (nextFloor.floorIndex === -1 || nextFloor.type === "cargo_bay") &&
      typeof nextFloor.name === "string" &&
      nextFloor.name.trim().toUpperCase() === "CARGO BAY"
    ) {
      return { ...nextFloor, name: pickRandomSublevelName() };
    }
    return nextFloor;
  });
  const coins = BigNumber.fromJSON(src.coins ?? base.coins);
  const totalCoins = BigNumber.fromJSON(src.totalCoinsEarned ?? coins.toJSON());

  const crystals =
    typeof src.crystals === "number" && Number.isFinite(src.crystals) && src.crystals >= 0
      ? Math.floor(src.crystals)
      : base.crystals;

  const unlockedHats = Array.isArray(src.unlockedHats)
    ? src.unlockedHats.filter((h): h is SaveState["unlockedHats"][number] =>
        ALL_HATS.includes(h as SaveState["unlockedHats"][number]),
      )
    : base.unlockedHats;

  const unlockedDecor = Array.isArray(src.unlockedDecor)
    ? src.unlockedDecor.filter((d): d is SaveState["unlockedDecor"][number] =>
        ALL_DECOR.includes(d as SaveState["unlockedDecor"][number]),
      )
    : base.unlockedDecor;

  const unlockedCompanions = Array.isArray(src.unlockedCompanions)
    ? Array.from(
        new Set(
          src.unlockedCompanions.filter((c): c is CompanionId =>
            ALL_COMPANIONS.includes(c as CompanionId),
          ),
        ),
      )
    : [];

  const rawCabs = Array.isArray(src.unlockedCabs)
    ? src.unlockedCabs.filter((c): c is CabId => ALL_CABS.includes(c as CabId))
    : [];
  const unlockedCabs: CabId[] = Array.from(new Set<CabId>(["cab_default", ...rawCabs]));
  const equippedCabId: CabId =
    typeof src.equippedCabId === "string" &&
    unlockedCabs.includes(src.equippedCabId as CabId)
      ? (src.equippedCabId as CabId)
      : "cab_default";

  const seenTips = Array.isArray(src.seenTips)
    ? Array.from(new Set(src.seenTips.filter((t): t is string => typeof t === "string")))
    : [];

  const towerTalk = Array.isArray(src.towerTalk)
    ? (src.towerTalk as SaveState["towerTalk"]).slice(0, 50)
    : base.towerTalk;

  const migratedNeighbors = (src.neighbors as SaveState["neighbors"]).map((n) => {
    const social = ensureNeighborSocialFields(n);
    return {
      ...social,
      companionId:
        social.companionId && ALL_COMPANIONS.includes(social.companionId)
          ? social.companionId
          : null,
    };
  });

  const snackPantry = createEmptySnackPantry();
  if (src.snackPantry && typeof src.snackPantry === "object" && !Array.isArray(src.snackPantry)) {
    const rawPantry = src.snackPantry as Record<string, unknown>;
    for (const sId of ALL_SNACKS) {
      const val = rawPantry[sId as SnackId];
      if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
        snackPantry[sId] = Math.floor(val);
      }
    }
  }

  const rawRooftop =
    src.rooftop && typeof src.rooftop === "object"
      ? (src.rooftop as { unlockedProps?: unknown })
      : null;
  const unlockedProps = Array.isArray(rawRooftop?.unlockedProps)
    ? Array.from(
        new Set(
          rawRooftop.unlockedProps.filter((p): p is RooftopPropId =>
            ALL_ROOFTOP_PROPS.includes(p as RooftopPropId),
          ),
        ),
      )
    : [];

  const rawSubs =
    src.subLevels && typeof src.subLevels === "object"
      ? (src.subLevels as {
          unlockedSubLevels?: unknown;
          vaultLastClaimDateStr?: unknown;
          hotSpringHarmonyUntilMs?: unknown;
        })
      : null;
  const unlockedSubLevels = Array.isArray(rawSubs?.unlockedSubLevels)
    ? Array.from(
        new Set(
          rawSubs.unlockedSubLevels.filter((s): s is SubLevelId =>
            ALL_SUBLEVELS.includes(s as SubLevelId),
          ),
        ),
      )
    : [];
  const vaultLastClaimDateStr =
    typeof rawSubs?.vaultLastClaimDateStr === "string"
      ? rawSubs.vaultLastClaimDateStr
      : null;
  const hotSpringHarmonyUntilMs =
    typeof rawSubs?.hotSpringHarmonyUntilMs === "number" &&
    Number.isFinite(rawSubs.hotSpringHarmonyUntilMs)
      ? Math.max(0, rawSubs.hotSpringHarmonyUntilMs)
      : 0;

  return {
    schemaVersion: SCHEMA_VERSION,
    savedAtMs:
      typeof src.savedAtMs === "number" && Number.isFinite(src.savedAtMs) ? src.savedAtMs : Date.now(),
    coins: coins.toJSON(),
    crystals,
    totalCoinsEarned: totalCoins.toJSON(),
    elevatorSpeedLevel:
      typeof src.elevatorSpeedLevel === "number" && src.elevatorSpeedLevel >= 1
        ? Math.floor(src.elevatorSpeedLevel)
        : base.elevatorSpeedLevel,
    elevatorDeliveries:
      typeof src.elevatorDeliveries === "number" && src.elevatorDeliveries >= 0
        ? Math.floor(src.elevatorDeliveries)
        : 0,
    minigamesCompleted:
      typeof src.minigamesCompleted === "number" && src.minigamesCompleted >= 0
        ? Math.floor(src.minigamesCompleted)
        : 0,
    vipsDelivered:
      typeof src.vipsDelivered === "number" && src.vipsDelivered >= 0
        ? Math.floor(src.vipsDelivered)
        : 0,
    tutorialStep:
      typeof src.tutorialStep === "number" && Number.isFinite(src.tutorialStep)
        ? Math.max(0, Math.min(6, Math.floor(src.tutorialStep)))
        : 0,
    tutorialCompleted:
      typeof src.tutorialCompleted === "boolean"
        ? src.tutorialCompleted
        : migratedFloors.some((f) => f.floorIndex >= 1) ||
          (typeof src.tutorialStep === "number" && src.tutorialStep >= 3),
    unlockedHats: unlockedHats.length > 0 ? unlockedHats : base.unlockedHats,
    unlockedDecor,
    floors: migratedFloors,
    neighbors: migratedNeighbors,
    settings: sanitizeSettings(src.settings),
    missions: Array.isArray(src.missions) ? (src.missions as SaveState["missions"]) : base.missions,
    achievements:
      Array.isArray(src.achievements) && src.achievements.length > 0
        ? (src.achievements as SaveState["achievements"])
        : createStarterAchievements(),
    dailyLogin:
      src.dailyLogin && typeof src.dailyLogin === "object"
        ? {
            lastClaimDateStr:
              typeof (src.dailyLogin as { lastClaimDateStr?: unknown }).lastClaimDateStr === "string"
                ? (src.dailyLogin as { lastClaimDateStr: string }).lastClaimDateStr
                : null,
            streakDay: Math.max(
              1,
              Math.min(
                7,
                Math.floor(
                  typeof (src.dailyLogin as { streakDay?: unknown }).streakDay === "number"
                    ? (src.dailyLogin as { streakDay: number }).streakDay
                    : 1,
                ),
              ),
            ),
          }
        : base.dailyLogin,
    seekBounty:
      src.seekBounty && typeof src.seekBounty === "object"
        ? (src.seekBounty as SaveState["seekBounty"])
        : base.seekBounty,
    towerTalk,
    unreadTowerTalkCount:
      typeof src.unreadTowerTalkCount === "number" && src.unreadTowerTalkCount >= 0
        ? Math.floor(src.unreadTowerTalkCount)
        : towerTalk.filter((p) => !p.read).length,
    snackPantry,
    rooftop: { unlockedProps },
    subLevels: {
      unlockedSubLevels,
      vaultLastClaimDateStr,
      hotSpringHarmonyUntilMs,
    },
    unlockedCompanions,
    unlockedCabs,
    equippedCabId,
    seenTips,
    souvenirStamps: Array.isArray(src.souvenirStamps)
      ? src.souvenirStamps
          .filter(
            (st): st is NonNullable<SaveState["souvenirStamps"]>[number] =>
              Boolean(st) &&
              typeof st === "object" &&
              typeof (st as { guestName?: unknown }).guestName === "string" &&
              ALL_SPECIES.includes((st as { species?: unknown }).species as SpeciesId),
          )
          .slice(0, 32)
          .map((st) => ({
            id: typeof st.id === "string" ? st.id.slice(0, 48) : `stamp_${Date.now()}`,
            guestName: st.guestName.trim().slice(0, 16) || "Guest",
            species: st.species,
            hatId: ALL_HATS.includes(st.hatId) ? st.hatId : "none",
            phrase: typeof st.phrase === "string" ? st.phrase.trim().slice(0, 48) : "",
            floorName: typeof st.floorName === "string" ? st.floorName.trim().slice(0, 24) : "",
            visitedAtMs:
              typeof st.visitedAtMs === "number" && Number.isFinite(st.visitedAtMs)
                ? st.visitedAtMs
                : Date.now(),
          }))
      : [],
    towerName:
      typeof src.towerName === "string" && src.towerName.trim().length > 0
        ? src.towerName.trim().slice(0, 24)
        : "HAPPY HIGH-RISE",
  };
}

export class SaveManager {
  private readonly createDefaultState: DefaultStateFactory;
  private readonly getState: () => SaveState;
  private readonly applyState: (next: SaveState) => void;
  private autoSaveTimer: number | null = null;
  private cleanupListeners: Array<() => void> = [];

  constructor(
    createDefaultState: DefaultStateFactory,
    getState: () => SaveState,
    applyState: (next: SaveState) => void,
  ) {
    this.createDefaultState = createDefaultState;
    this.getState = getState;
    this.applyState = applyState;
  }

  public startAutoSave(): void {
    this.stopAutoSave();
    if (typeof window === "undefined") return;

    this.autoSaveTimer = window.setInterval(() => {
      this.saveNow();
    }, AUTO_SAVE_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        this.saveNow();
      }
    };
    const onPageHide = () => {
      this.saveNow();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    this.cleanupListeners.push(() => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    });
  }

  public stopAutoSave(): void {
    if (this.autoSaveTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    for (const off of this.cleanupListeners) off();
    this.cleanupListeners = [];
  }

  public load(): SaveState {
    if (typeof localStorage === "undefined") {
      return this.createDefaultState();
    }
    try {
      const rawStr = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!rawStr) return this.createDefaultState();
      const parsed: unknown = JSON.parse(rawStr);
      return migrateSave(parsed, this.createDefaultState) ?? this.createDefaultState();
    } catch {
      return this.createDefaultState();
    }
  }

  public saveNow(): boolean {
    if (typeof localStorage === "undefined") return false;
    try {
      const snapshot = this.getState();
      snapshot.schemaVersion = SCHEMA_VERSION;
      snapshot.savedAtMs = Date.now();
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(snapshot));
      return true;
    } catch {
      return false;
    }
  }

  public exportSaveString(): string {
    const snapshot = this.getState();
    snapshot.schemaVersion = SCHEMA_VERSION;
    snapshot.savedAtMs = Date.now();
    return JSON.stringify(snapshot, null, 2);
  }

  public importSaveString(jsonStr: string): { ok: boolean; error?: string } {
    try {
      const parsed: unknown = JSON.parse(jsonStr);
      const migrated = migrateSave(parsed, this.createDefaultState);
      if (!migrated) {
        return { ok: false, error: "Invalid save structure." };
      }
      this.applyState(migrated);
      this.saveNow();
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not parse JSON save." };
    }
  }

  public resetSave(): SaveState {
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.removeItem(SAVE_STORAGE_KEY);
      } catch {
        // Ignore storage restrictions
      }
    }
    const fresh = this.createDefaultState();
    this.applyState(fresh);
    this.saveNow();
    return fresh;
  }
}
